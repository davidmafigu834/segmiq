import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { createAdminClient } from "@/lib/supabase/admin";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { PipelinePageShell } from "@/components/sales/pipeline/PipelinePageShell";
import { fetchSalesNavBadges } from "@/lib/sales/nav-badges";
import { fetchLatestScheduledCallbacksByLeadId } from "@/lib/convert-later-picks";
import { adaptDealToCalendarEvent, adaptLeadsToCalendarEvents } from "@/lib/sales/calendar/adapters";
import { locationFromFormData } from "@/lib/sales/calendar/location";
import type { CalendarDealOption, CalendarLeadRow } from "@/lib/sales/calendar/types";
import { SalesCalendarPage } from "@/components/sales/calendar/SalesCalendarPage";
import { MarketingCalendar, type CalendarEvent } from "@/components/sales/marketing/MarketingScreens";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SolarCalendarDesk, type SolarCalendarVisit } from "@/components/sales/solar/SolarCalendarDesk";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import type { PriorityLead } from "@/lib/sales-priority-lead";
import { headers } from "next/headers";
import { isRealEstate } from "@/lib/terminology";
import { resolveClientSalesTimezone } from "@/lib/sales/intelligence/daily-plan-service";
import { planDateInTimezone } from "@/lib/sales/intelligence/timezone";
import { parseISO } from "date-fns";
import {
  appendViewingEvents,
  calendarViewingBounds,
  salesCalendarViewingWindow,
} from "@/lib/real-estate/viewing-calendar";
import { loadRealEstateCalendarViewings } from "@/lib/real-estate/viewing-calendar-load";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const LEAD_SELECT =
  "id, name, phone, follow_up_date, status, source, project_type, form_data, client_id, created_at, email, budget, timeline, is_stale, score, contact_id";

type DbLead = {
  id: string;
  name: string | null;
  phone: string | null;
  follow_up_date: string | null;
  status: string | null;
  source: string | null;
  project_type: string | null;
  form_data: Record<string, unknown> | null;
  client_id: string;
  created_at: string;
  email?: string | null;
  budget?: string | null;
  timeline?: string | null;
  is_stale?: boolean | null;
  score?: number | null;
  contact_id?: string | null;
};

export default async function SalesCalendarRoutePage({
  searchParams,
}: {
  searchParams?: { deal?: string; lead?: string };
}) {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");

  if (session.clientId && (await readSalesWorkflowPreset(session.clientId)) === "SOLAR_INSTALLATION") {
    const shell = await loadSalesShellProps(session);
    let visits: SolarCalendarVisit[] = [];
    if (!session.demoGuest) {
      const supabase = createAdminClient();
      const { data } = await supabase
        .from("work_project_visits")
        .select("id, title, visit_type, status, scheduled_start_at, site_address, project_id")
        .eq("client_id", session.clientId)
        .not("scheduled_start_at", "is", null)
        .limit(120);
      visits = (data ?? [])
        .filter((row) => row.scheduled_start_at && row.status !== "CANCELLED" && row.project_id)
        .map((row) => ({
          id: String(row.id),
          title: row.title ? String(row.title) : null,
          visitType: String(row.visit_type ?? ""),
          status: String(row.status ?? ""),
          startAt: String(row.scheduled_start_at),
          place: row.site_address ? String(row.site_address) : null,
          projectId: String(row.project_id),
        }));
    }
    return (
      <SalesLayout breadcrumb="Sales / CALENDAR" pageTitle="Calendar" hideShellHeader hideShellSidebar contentFlush>
        <SalesAppShell
          {...shell}
          breadcrumb="Sales / Calendar"
          title="Calendar"
          showDefaultHeader={false}
          searchPlaceholder="Search leads, customers, quotes..."
        >
          <SolarCalendarDesk visits={visits} />
        </SalesAppShell>
      </SalesLayout>
    );
  }

  if (session.clientId && (await readSalesWorkflowPreset(session.clientId)) === "MARKETING_AGENCY") {
    const shell = await loadSalesShellProps(session);
    const events: CalendarEvent[] = [];
    if (!session.demoGuest) {
      const supabase = createAdminClient();
      const [leadsRes, dealsRes] = await Promise.all([
        supabase.from("leads").select("id, name, follow_up_date").eq("assigned_to_id", session.userId).not("follow_up_date", "is", null).limit(200),
        supabase.from("deals").select("id, name, next_action_at, next_action_label").eq("owner_id", session.userId).not("next_action_at", "is", null).limit(200),
      ]);
      for (const lead of leadsRes.data ?? []) {
        if (!lead.follow_up_date) continue;
        events.push({
          id: `lead-${lead.id}`,
          title: lead.name || "Lead follow-up",
          meta: "Lead",
          day: String(lead.follow_up_date).slice(0, 10),
          href: `/sales/leads?lead=${lead.id}`,
        });
      }
      for (const deal of dealsRes.data ?? []) {
        if (!deal.next_action_at) continue;
        events.push({
          id: `deal-${deal.id}`,
          title: deal.name || "Deal",
          meta: deal.next_action_label || "Next step",
          day: String(deal.next_action_at).slice(0, 10),
          href: `/sales/pipeline?deal=${deal.id}`,
        });
      }
    }
    return (
      <SalesLayout breadcrumb="Marketing / Calendar" pageTitle="Calendar" hideShellHeader hideShellSidebar contentFlush>
        <SalesAppShell {...shell} breadcrumb="Marketing / Calendar" title="Calendar" showDefaultHeader={false} searchPlaceholder="Search leads, customers, quotes...">
          <MarketingCalendar events={events} />
        </SalesAppShell>
      </SalesLayout>
    );
  }

  if (session.demoGuest && session.clientId) {
    const { loadDemoDatasetForClient } = await import("@/lib/demo/provider");
    const demo = await loadDemoDatasetForClient(session.clientId);
    if (demo) {
      const { buildDemoCalendar } = await import("@/lib/demo/adapters/experience");
      const calendar = buildDemoCalendar(demo, session.userId, session.role);
      const navBadges = await fetchSalesNavBadges(session.userId, session.clientId);
      const whatsappBadge = (navBadges.hotLeads || 0) + (navBadges.needsReply || 0) + (navBadges.followUpDue || 0);
      const tasksBadge = navBadges.followUpsToday || navBadges.callNow || 0;
      return (
        <SalesLayout
          breadcrumb="Sales / CALENDAR"
          pageTitle="Calendar"
          hideShellHeader
          hideShellSidebar
          contentFlush
        >
          <PipelinePageShell
            userName={session.user?.name ?? "Sales"}
            avatarUrl={null}
            unreadNotifications={0}
            notificationRole={session.role}
            whatsappBadge={whatsappBadge}
            tasksBadge={tasksBadge}
            isSolo={false}
            breadcrumb="Sales / Calendar"
            title="Calendar"
            description="Fictional follow-ups and deal next steps. Adding an event does not create a live reminder."
            dense
          >
            <SalesCalendarPage
              initialEvents={calendar.events}
              scheduleableLeads={calendar.scheduleableLeads}
              scheduleableDeals={calendar.scheduleableDeals}
              presetDealId={searchParams?.deal}
              presetLeadId={searchParams?.lead}
            />
          </PipelinePageShell>
        </SalesLayout>
      );
    }
  }

  const supabase = createAdminClient();

  const [scheduledRes, allLeadsRes, dealsRes, navBadges, clientRes, timezone] = await Promise.all([
    supabase
      .from("leads")
      .select(LEAD_SELECT)
      .eq("assigned_to_id", session.userId)
      .not("follow_up_date", "is", null)
      .or("is_archived.is.null,is_archived.eq.false")
      .order("follow_up_date", { ascending: true }),
    supabase
      .from("leads")
      .select(LEAD_SELECT)
      .eq("assigned_to_id", session.userId)
      .or("is_archived.is.null,is_archived.eq.false")
      .in("status", ["NEW", "CONTACTED", "NEGOTIATING", "PROPOSAL_SENT"])
      .order("updated_at", { ascending: false })
      .limit(200),
    supabase
      .from("deals")
      .select("id, name, originating_lead_id, owner_id, stage, next_action_at, next_action_label, contact_id")
      .eq("owner_id", session.userId)
      .not("stage", "in", '("WON","LOST")')
      .order("updated_at", { ascending: false })
      .limit(200),
    fetchSalesNavBadges(session.userId, session.clientId ?? null),
    session.clientId
      ? supabase.from("clients").select("business_type").eq("id", session.clientId).maybeSingle()
      : Promise.resolve({ data: null }),
    session.clientId ? resolveClientSalesTimezone(session.clientId) : Promise.resolve("UTC"),
  ]);

  let scheduledLeads = (scheduledRes.data ?? []) as DbLead[];
  if (
    scheduledRes.error &&
    String(scheduledRes.error.message || "").includes("column leads.is_archived does not exist")
  ) {
    const retry = await supabase
      .from("leads")
      .select(LEAD_SELECT)
      .eq("assigned_to_id", session.userId)
      .not("follow_up_date", "is", null)
      .order("follow_up_date", { ascending: true });
    scheduledLeads = (retry.data ?? []) as DbLead[];
  }

  let allLeads = (allLeadsRes.data ?? []) as DbLead[];
  if (
    allLeadsRes.error &&
    String(allLeadsRes.error.message || "").includes("column leads.is_archived does not exist")
  ) {
    const retry = await supabase
      .from("leads")
      .select(LEAD_SELECT)
      .eq("assigned_to_id", session.userId)
      .in("status", ["NEW", "CONTACTED", "NEGOTIATING", "PROPOSAL_SENT"])
      .order("updated_at", { ascending: false })
      .limit(200);
    allLeads = (retry.data ?? []) as DbLead[];
  }

  type DbDeal = {
    id: string;
    name: string;
    originating_lead_id: string;
    owner_id: string | null;
    stage: string | null;
    next_action_at: string | null;
    next_action_label: string | null;
    contact_id: string | null;
  };
  let ownedDeals = (dealsRes.data ?? []) as DbDeal[];
  const presetDealId = searchParams?.deal?.trim() || null;
  const presetLeadId = searchParams?.lead?.trim() || null;
  if (presetDealId && !ownedDeals.some((deal) => deal.id === presetDealId)) {
    const extra = await supabase
      .from("deals")
      .select("id, name, originating_lead_id, owner_id, stage, next_action_at, next_action_label, contact_id")
      .eq("id", presetDealId)
      .eq("owner_id", session.userId)
      .maybeSingle();
    if (extra.data) ownedDeals = [extra.data as DbDeal, ...ownedDeals];
  }

  const leadIds = scheduledLeads.map((l) => l.id);
  const contactIds = Array.from(
    new Set(
      scheduledLeads.map((l) => l.contact_id).filter((id): id is string => Boolean(id))
    )
  );

  const [callbackAtByLeadId, quoteRows, contactRows] = await Promise.all([
    fetchLatestScheduledCallbacksByLeadId(supabase, leadIds),
    leadIds.length
      ? supabase
          .from("quotations")
          .select("lead_id, quote_number, status, total, created_at")
          .in("lead_id", leadIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    contactIds.length
      ? supabase.from("contacts").select("id, location").in("id", contactIds)
      : Promise.resolve({ data: [] as Array<{ id: string; location: string | null }> }),
  ]);

  const contactLocationById = new Map<string, string | null>();
  for (const c of contactRows.data ?? []) {
    contactLocationById.set(c.id as string, (c.location as string | null) ?? null);
  }

  const latestQuoteByLead = new Map<
    string,
    { quote_number: string | null; status: string | null; total: number | null }
  >();
  for (const q of quoteRows.data ?? []) {
    const lid = q.lead_id as string;
    if (latestQuoteByLead.has(lid)) continue;
    latestQuoteByLead.set(lid, {
      quote_number: (q.quote_number as string | null) ?? null,
      status: (q.status as string | null) ?? null,
      total: typeof q.total === "number" ? q.total : Number(q.total) || null,
    });
  }

  const calendarLeads: CalendarLeadRow[] = scheduledLeads.map((lead) => {
    const quote = latestQuoteByLead.get(lead.id);
    const contactLoc = lead.contact_id
      ? contactLocationById.get(lead.contact_id)?.trim() || null
      : null;
    return {
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      location: contactLoc || locationFromFormData(lead.form_data),
      follow_up_date: lead.follow_up_date,
      status: lead.status,
      source: lead.source,
      project_type: lead.project_type,
      form_data: lead.form_data,
      score: typeof lead.score === "number" ? lead.score : null,
      latestQuoteNumber: quote?.quote_number ?? null,
      latestQuoteStatus: quote?.status ?? null,
      latestQuoteTotal: quote?.total ?? null,
    };
  });

  const initialLeadEvents = adaptLeadsToCalendarEvents(calendarLeads, callbackAtByLeadId);

  const phoneByLeadId = new Map<string, string | null>();
  for (const lead of [...scheduledLeads, ...allLeads]) {
    phoneByLeadId.set(lead.id, lead.phone);
  }
  const missingDealLeadIds = Array.from(
    new Set(
      ownedDeals
        .map((deal) => deal.originating_lead_id)
        .filter((id) => id && !phoneByLeadId.has(id))
    )
  );
  if (missingDealLeadIds.length) {
    const extraLeadPhones = await supabase
      .from("leads")
      .select("id, phone")
      .in("id", missingDealLeadIds);
    for (const row of extraLeadPhones.data ?? []) {
      phoneByLeadId.set(row.id as string, (row.phone as string | null) ?? null);
    }
  }

  const scheduleableDeals: CalendarDealOption[] = ownedDeals.map((deal) => ({
    id: deal.id,
    name: deal.name,
    originatingLeadId: deal.originating_lead_id,
    phone: phoneByLeadId.get(deal.originating_lead_id) ?? null,
    nextActionAt: deal.next_action_at,
    nextActionLabel: deal.next_action_label,
    stage: deal.stage,
  }));
  const dealLeadIdsWithAction = new Set(
    scheduleableDeals.filter((deal) => deal.nextActionAt).map((deal) => deal.originatingLeadId)
  );
  const dealEvents = scheduleableDeals
    .map((deal) => adaptDealToCalendarEvent(deal))
    .filter((event): event is NonNullable<typeof event> => Boolean(event));
  const leadAndDealEvents = [...initialLeadEvents.filter((event) => !dealLeadIdsWithAction.has(event.leadId)), ...dealEvents]
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const realEstateCalendar = Boolean(session.clientId) && isRealEstate((clientRes.data as { business_type?: string | null } | null)?.business_type);
  const viewingWindow = salesCalendarViewingWindow(parseISO(`${planDateInTimezone(new Date(), timezone)}T12:00:00`));
  const viewingBounds = calendarViewingBounds(viewingWindow.startKey, viewingWindow.endKeyExclusive, timezone);
  const viewingLoad = realEstateCalendar && session.clientId && viewingBounds
    ? await loadRealEstateCalendarViewings({
        requestHeaders: headers(),
        clientId: session.clientId,
        actor: { userId: session.userId, role: session.role, clientId: session.clientId },
        surface: "sales",
        timezone,
        fromIso: viewingBounds.fromIso,
        toIsoExclusive: viewingBounds.toIsoExclusive,
      })
    : null;
  const viewingMerge = !realEstateCalendar
    ? { events: leadAndDealEvents, partial: false }
    : viewingLoad
      ? appendViewingEvents(leadAndDealEvents, viewingLoad.failed
          ? { ok: false }
          : { ok: true, events: viewingLoad.salesEvents, incomplete: viewingLoad.incomplete })
      : { events: leadAndDealEvents, partial: true };
  const initialEvents = viewingMerge.events;
  const viewingsPartial = viewingMerge.partial;

  const scheduleableLeads: PriorityLead[] = allLeads.map((lead) => ({
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    email: lead.email ?? null,
    status: lead.status ?? "NEW",
    score: lead.score ?? null,
    is_stale: lead.is_stale ?? null,
    budget: lead.budget ?? null,
    project_type: lead.project_type,
    timeline: lead.timeline ?? null,
    form_data: lead.form_data,
    created_at: lead.created_at,
    follow_up_date: lead.follow_up_date,
    followUpDue: false,
    priorityLabel: "",
    priorityColor: "",
    priorityOrder: 0,
    client_id: lead.client_id,
    source: lead.source,
  }));

  let unread = 0;
  let avatarUrl: string | null = null;
  try {
    const [unreadRes, userRes] = await Promise.all([
      supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", session.userId)
        .eq("read", false),
      supabase.from("users").select("avatar_url").eq("id", session.userId).maybeSingle(),
    ]);
    unread = unreadRes.count ?? 0;
    avatarUrl = (userRes.data?.avatar_url as string | null) ?? null;
  } catch {
    unread = 0;
  }

  const whatsappBadge =
    (navBadges.hotLeads || 0) +
    (navBadges.needsReply || 0) +
    (navBadges.followUpDue || 0);
  const tasksBadge = navBadges.followUpsToday || navBadges.callNow || 0;

  return (
    <SalesLayout
      breadcrumb="Sales / CALENDAR"
      pageTitle="Calendar"
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <PipelinePageShell
        userName={session.user?.name ?? "Sales"}
        avatarUrl={avatarUrl}
        unreadNotifications={unread}
        notificationRole={session.role}
        whatsappBadge={whatsappBadge}
        tasksBadge={tasksBadge}
        isSolo={session.clientMode === "solo"}
        breadcrumb="Sales / Calendar"
        title="Calendar"
        description={realEstateCalendar ? "Plan follow-ups, viewings, calls, and quote meetings." : "Plan follow-ups, site visits, calls, and quote meetings."}
        dense
        toolbar={realEstateCalendar}
      >
        <SalesCalendarPage
          initialEvents={initialEvents}
          scheduleableLeads={scheduleableLeads}
          scheduleableDeals={scheduleableDeals}
          presetDealId={presetDealId}
          presetLeadId={presetLeadId}
          includeViewings={realEstateCalendar}
          viewingsPartial={viewingsPartial}
          clientId={session.clientId}
          timezone={timezone}
          viewingWindow={viewingWindow}
        />
      </PipelinePageShell>
    </SalesLayout>
  );
}
