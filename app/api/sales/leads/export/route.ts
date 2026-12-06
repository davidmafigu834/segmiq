import { NextResponse } from "next/server";
import { requireSalesActorFromRequest } from "@/lib/api-guards";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function cell(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(req: Request) {
  const guard = await requireSalesActorFromRequest(req);
  if (guard.error) return guard.error;
  const { data, error } = await createAdminClient()
    .from("leads")
    .select("name, phone, email, source, status, budget, form_data, qualification_need, qualification_decision, qualification_budget, qualification_interest, qualification_timeline")
    .eq("assigned_to_id", guard.session.userId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) return NextResponse.json({ error: "Could not export leads" }, { status: 500 });

  const header = ["name", "company", "phone", "email", "source", "status", "budget", "need", "decision", "budget_confirmed", "interest", "timeline"];
  const rows = (data ?? []).map((lead) => {
    const form = (lead.form_data ?? {}) as Record<string, unknown>;
    const company = form.company || form.company_name || "";
    return [
      lead.name,
      company,
      lead.phone,
      lead.email,
      lead.source,
      lead.status,
      lead.budget,
      lead.qualification_need,
      lead.qualification_decision,
      lead.qualification_budget,
      lead.qualification_interest,
      lead.qualification_timeline,
    ].map(cell).join(",");
  });
  const csv = [header.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"leads.csv\"",
    },
  });
}
