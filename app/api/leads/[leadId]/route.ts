import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@/lib/auth/getAuthFromRequest";
import { canModifyLead, canReadLead } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { background } from "@/lib/background";
import { logStatusChanged, logLeadReassigned, logFollowUpSet, logFollowUpCompleted } from "@/lib/lead-events";
import { recordWinAnalysis } from "@/lib/win-analysis";
import {
  canSetManualDealValue,
  manualDealValueUpdate,
  type DealValueSource,
} from "@/lib/deal-value";
import type { LeadStatus } from "@/types";
import { z } from "zod";
import { isRoundRobinEligibleUserId } from "@/lib/auth/sales-capabilities";
import { assertComplianceProgressAllowed } from "@/lib/real-estate/compliance-service";
import {
  FOLLOW_UP_UNCHANGED,
  missingFollowUpMessage,
  validateActiveLeadFollowUp,
} from "@/lib/real-estate/follow-up-discipline";

export async function GET(req: Request, { params }: { params: { leadId: string } }) {
  const access = await canReadLead(params.leadId, req);
  if (!access.ok) {
    return NextResponse.json({ error: "Not found" }, { status: access.status === 401 ? 401 : 404 });
  }

  const auth = await getAuthFromRequest(req);
  if (auth?.demoGuest) {
    const { lookupDemoLead } = await import("@/lib/demo/acl");
    const demoLead = await lookupDemoLead(auth.clientId, params.leadId);
    if (demoLead.mode !== "demo" || !demoLead.row) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ lead: demoLead.row });
  }

  const supabase = createAdminClient();
  const { data: lead } = await supabase
    .from("leads")
    .select("*, clients!leads_client_id_fkey ( name, industry )")
    .eq("id", params.leadId)
    .maybeSingle();
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ lead });
}

const patchSchema = z.object({
  status: z
    .enum([
      "NEW",
      "CONTACTED",
      "QUALIFIED",
      "CONVERTED_TO_DEAL",
      "NOT_QUALIFIED",
      // Legacy commercial (compat)
      "NEGOTIATING",
      "PROPOSAL_SENT",
      "WON",
      "LOST",
    ])
    .optional(),
  follow_up_date: z.string().nullable().optional(),
  expected_close_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "expected_close_date must be YYYY-MM-DD")
    .nullable()
    .optional(),
  deal_value: z.number().nonnegative().nullable().optional(),
  assigned_to_id: z.string().uuid().nullable().optional(),
  is_archived: z.boolean().optional(),
  handover_notes: z.string().max(2000).nullable().optional(),
  is_convert_later_pick: z.boolean().optional(),
  not_qualified_reason: z.string().max(2000).nullable().optional(),
  qualification_need: z.boolean().optional(),
  qualification_decision: z.boolean().optional(),
  qualification_budget: z.boolean().optional(),
  qualification_interest: z.boolean().optional(),
  qualification_timeline: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: { leadId: string } }) {
  const check = await canModifyLead(params.leadId, req);
  if (!check.allowed) {
    return NextResponse.json({ error: check.reason }, { status: check.status });
  }

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const auth = await getAuthFromRequest(req);
  if (!auth?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const isAgency = auth.role === "SUPER_ADMIN";

  if ((parsed.data.assigned_to_id !== undefined || parsed.data.is_archived !== undefined) && !isAgency) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = createAdminClient();

  // Fetch previous lead state for event logging (+ client business type for RE discipline)
  const { data: previousLead } = await supabase
    .from("leads")
    .select(
      "client_id, status, assigned_to_id, follow_up_date, deal_value_source, clients!leads_client_id_fkey(business_type)"
    )
    .eq("id", params.leadId)
    .maybeSingle();

  if (!previousLead) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const clientJoin = previousLead.clients as
    | { business_type?: string | null }
    | { business_type?: string | null }[]
    | null;
  const businessType = Array.isArray(clientJoin)
    ? clientJoin[0]?.business_type
    : clientJoin?.business_type;

  const clearingFollowUp =
    parsed.data.follow_up_date !== undefined && parsed.data.follow_up_date === null;
  const followUpCheck = validateActiveLeadFollowUp({
    businessType,
    previousStatus: previousLead.status as string | null,
    nextStatus: parsed.data.status,
    previousFollowUpDate: previousLead.follow_up_date as string | null,
    nextFollowUpDate:
      parsed.data.follow_up_date === undefined ? FOLLOW_UP_UNCHANGED : parsed.data.follow_up_date,
    clearingFollowUp,
  });
  if (!followUpCheck.ok) {
    return NextResponse.json(
      { error: followUpCheck.error || missingFollowUpMessage() },
      { status: 400 }
    );
  }

  if (parsed.data.deal_value !== undefined) {
    const source = previousLead?.deal_value_source as DealValueSource | null | undefined;
    if (!canSetManualDealValue(source)) {
      return NextResponse.json(
        { error: "Deal value is locked — set from a sent quotation and cannot be overridden manually." },
        { status: 409 }
      );
    }
  }

  if (parsed.data.status === "WON" && previousLead?.client_id) {
    const gate = await assertComplianceProgressAllowed({
      clientId: previousLead.client_id as string,
      leadId: params.leadId,
      checkpoint: "lead_won",
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.message, code: gate.code }, { status: 409 });
    }
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsed.data.status) updates.status = parsed.data.status as LeadStatus;
  if (parsed.data.follow_up_date !== undefined) {
    updates.follow_up_date = parsed.data.follow_up_date;
    updates.follow_up_source = parsed.data.follow_up_date ? "HUMAN_CREATED" : null;
  }
  if (parsed.data.expected_close_date !== undefined) {
    updates.expected_close_date = parsed.data.expected_close_date;
  }
  if (parsed.data.deal_value !== undefined) {
    Object.assign(updates, manualDealValueUpdate(parsed.data.deal_value));
  }
  if (parsed.data.assigned_to_id !== undefined && isAgency) {
    if (parsed.data.assigned_to_id === null) {
      updates.assigned_to_id = null;
    } else {
      const eligible = await isRoundRobinEligibleUserId(
        supabase,
        previousLead?.client_id as string,
        parsed.data.assigned_to_id
      );
      if (!eligible) {
        return NextResponse.json({ error: "Invalid assignee for this client" }, { status: 400 });
      }
      updates.assigned_to_id = parsed.data.assigned_to_id;
    }
  }
  if (parsed.data.is_archived !== undefined && isAgency) {
    updates.is_archived = parsed.data.is_archived;
  }
  if (parsed.data.is_convert_later_pick !== undefined) {
    updates.is_convert_later_pick = parsed.data.is_convert_later_pick;
  }
  if (parsed.data.not_qualified_reason !== undefined) {
    updates.not_qualified_reason = parsed.data.not_qualified_reason;
  }
  for (const key of [
    "qualification_need",
    "qualification_decision",
    "qualification_budget",
    "qualification_interest",
    "qualification_timeline",
  ] as const) {
    if (parsed.data[key] !== undefined) updates[key] = parsed.data[key];
  }

  const { data: updated } = await supabase.from("leads").update(updates).eq("id", params.leadId).select("*").single();

  // Event logging (fire-and-forget — never blocks the response)
  if (updated && previousLead) {
    const clientId = previousLead.client_id as string;
    const actorId = auth.userId;
    const actorRole = auth.role || "UNKNOWN";
    const { data: actorUser } = await supabase
      .from("users")
      .select("name")
      .eq("id", actorId)
      .maybeSingle();
    const actorName = (actorUser as { name: string } | null)?.name || "Unknown";
    const actor = { id: actorId, name: actorName, role: actorRole };

    if (parsed.data.status && parsed.data.status !== previousLead.status) {
      background("logStatusChanged", () =>
        logStatusChanged({
          leadId: params.leadId,
          clientId,
          actor,
          fromStatus: previousLead.status as string,
          toStatus: parsed.data.status as string,
        })
      );

      if (parsed.data.status === "WON" && previousLead.status !== "WON") {
        background("recordWinAnalysis", () => recordWinAnalysis(params.leadId));
      }
    }

    if (
      isAgency &&
      parsed.data.assigned_to_id !== undefined &&
      parsed.data.assigned_to_id !== previousLead.assigned_to_id
    ) {
      background("logLeadReassigned", async () => {
        const prevAssigneeId = previousLead.assigned_to_id as string | null;
        const newAssigneeId = parsed.data.assigned_to_id ?? null;
        let fromName = "Unassigned";
        let toName = "Unassigned";
        if (prevAssigneeId) {
          const { data: u } = await supabase.from("users").select("name").eq("id", prevAssigneeId).maybeSingle();
          if (u) fromName = (u as { name: string }).name;
        }
        if (newAssigneeId) {
          const { data: u } = await supabase.from("users").select("name").eq("id", newAssigneeId).maybeSingle();
          if (u) toName = (u as { name: string }).name;
        }
        await logLeadReassigned({
          leadId: params.leadId,
          clientId,
          actor,
          fromId: prevAssigneeId,
          fromName,
          toId: newAssigneeId,
          toName,
          handoverNotes: parsed.data.handover_notes ?? null,
        });
      });
    }

    if (
      parsed.data.follow_up_date &&
      parsed.data.follow_up_date !== previousLead.follow_up_date
    ) {
      background("logFollowUpSet", () =>
        logFollowUpSet({
          leadId: params.leadId,
          clientId,
          actor,
          followUpDate: parsed.data.follow_up_date as string,
        })
      );
      background("proactiveFollowUp", async () => {
        const { hookFollowUpSet } = await import("@/lib/agent/proactive");
        await hookFollowUpSet({
          clientId,
          leadId: params.leadId,
          dueDate: parsed.data.follow_up_date as string,
          source: "HUMAN_CREATED",
          actorType: "HUMAN",
          actorId: actor.id,
        });
      });
    }

    if (
      parsed.data.follow_up_date === null &&
      previousLead.follow_up_date != null
    ) {
      background("logFollowUpCompleted", () =>
        logFollowUpCompleted({
          leadId: params.leadId,
          clientId,
          actor,
          previousFollowUpDate: previousLead.follow_up_date as string,
        })
      );
    }
  }

  return NextResponse.json({ lead: updated });
}
