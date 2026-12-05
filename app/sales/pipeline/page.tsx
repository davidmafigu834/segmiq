import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { readPinnedDemoWorkspace } from "@/lib/demo/workspace-lookup";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { createAdminClient } from "@/lib/supabase/admin";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { PipelinePageShell } from "@/components/sales/pipeline/PipelinePageShell";
import { DealsBoard, type DealBoardItem } from "@/components/sales/pipeline/DealsBoard";
import { fetchSalesNavBadges } from "@/lib/sales/nav-badges";
import {
  getDealCommercialValue,
  latestQuoteTotal,
} from "@/lib/sales/deals";
import { RealEstatePipelineBoard } from "@/components/real-estate/RealEstatePipelineBoard";
import { getRealEstatePipelineData } from "@/lib/sales/get-real-estate-pipeline-data";
import { isRealEstate } from "@/lib/terminology";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SolarPipelineDesk } from "@/components/sales/solar/SolarPipelineDesk";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import type { DealRow, QuotationRow } from "@/types";
import { demoStageLabels } from "@/lib/demo/stage-labels";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import { MarketingSalesDeals } from "@/components/sales/marketing/MarketingSalesDeals";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

function PipelineSkeleton() {
  return (
    <div className="space-y-4" aria-busy aria-label="Loading pipeline">
      <div className="flex gap-3">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-sales-border/40" />
        <div className="ml-auto h-9 w-56 animate-pulse rounded-lg bg-sales-border/40" />
      </div>
      <div className="grid grid-cols-1 gap-3 layout:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="min-h-[16rem] rounded-[10px] border border-sales-border bg-sales-surface p-3"
          >
            <div className="mb-3 h-4 w-24 animate-pulse rounded bg-sales-neutral-100" />
            <div className="space-y-2">
              <div className="h-28 animate-pulse rounded-[12px] bg-sales-surface-subtle" />
              <div className="h-28 animate-pulse rounded-[12px] bg-sales-surface-subtle" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function SalesPipelinePage() {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");

  const workflowPreset = session.clientId ? await readSalesWorkflowPreset(session.clientId) : "GENERAL_TRADES";
  if (workflowPreset === "SOLAR_INSTALLATION") {
    const shell = await loadSalesShellProps(session);
    return (
      <SalesLayout breadcrumb="Sales / SOLAR PIPELINE" pageTitle="Solar Pipeline" hideShellHeader hideShellSidebar contentFlush>
        <SalesAppShell
          {...shell}
          breadcrumb="Sales / Solar Pipeline"
          title="Solar Pipeline"
          showDefaultHeader={false}
          searchPlaceholder="Search leads, customers, quotes..."
        >
          <SolarPipelineDesk />
        </SalesAppShell>
      </SalesLayout>
    );
  }

  const supabase = createAdminClient();
  const { data: clientRow } = session.demoGuest
    ? await readPinnedDemoWorkspace(session.clientId ?? "").then((pinned) => ({
        data: pinned ? { name: pinned.name, business_type: pinned.businessType } : null,
      }))
    : session.clientId
      ? await supabase.from("clients").select("name, business_type").eq("id", session.clientId).maybeSingle()
      : { data: null };

  if (!session.demoGuest && session.clientId && isRealEstate(clientRow?.business_type)) {
    const [reData, navBadges, unreadRes, userRes] = await Promise.all([
      getRealEstatePipelineData({ clientId: session.clientId, assignedToId: session.userId }),
      fetchSalesNavBadges(session.userId, session.clientId),
      supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", session.userId)
        .eq("read", false),
      supabase.from("users").select("avatar_url").eq("id", session.userId).maybeSingle(),
    ]);
    const whatsappBadge =
      (navBadges.hotLeads || 0) + (navBadges.needsReply || 0) + (navBadges.followUpDue || 0);
    const tasksBadge = navBadges.followUpsToday || navBadges.callNow || 0;
    return (
      <SalesLayout
        breadcrumb="Sales / PIPELINE"
        pageTitle="My pipeline"
        hideShellHeader
        hideShellSidebar
        contentFlush
      >
        <PipelinePageShell
          userName={session.user?.name ?? "Sales"}
          userRoleLabel="Agent"
          avatarUrl={(userRes.data as { avatar_url?: string | null } | null)?.avatar_url ?? null}
          unreadNotifications={unreadRes.count ?? 0}
          notificationRole={session.role}
          whatsappBadge={whatsappBadge}
          tasksBadge={tasksBadge}
          isSolo={session.clientMode === "solo"}
          breadcrumb="Sales / Pipeline"
          title="My pipeline"
          description="Your inquiries by stage — who to contact, who to take viewing, who has an offer."
          searchPlaceholder="Search inquiries..."
        >
          <RealEstatePipelineBoard
            data={reData}
            clientId={session.clientId}
            clientName={(clientRow?.name as string) ?? "Company"}
            unreadNotifications={unreadRes.count ?? 0}
            notificationRole={session.role}
            userName={session.user?.name ?? "Sales"}
            embedded
            inquiryBaseHref="/sales/leads"
          />
        </PipelinePageShell>
      </SalesLayout>
    );
  }

  const navBadges = await fetchSalesNavBadges(session.userId, session.clientId ?? null);
  const { loadDemoDatasetForClient } = await import("@/lib/demo/provider");
  const demo = session.clientId ? await loadDemoDatasetForClient(session.clientId) : null;

  let dealRows: DealRow[];
  let quotes: QuotationRow[] | null;
  let leads: unknown[] | null;
  if (session.demoGuest && !demo) {
    const { DemoAccessDenied } = await import("@/lib/demo/errors");
    throw new DemoAccessDenied();
  }

  if (demo) {
    dealRows = demo.deals
      .filter((deal) => deal.owner_id === session.userId)
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
    const dealIds = new Set(dealRows.map((deal) => deal.id));
    const leadIds = new Set(dealRows.map((deal) => deal.originating_lead_id));
    quotes = demo.quotations.filter((quote) => quote.deal_id && dealIds.has(quote.deal_id));
    leads = demo.leads.filter((lead) => leadIds.has(lead.id));
  } else {
    const dealsRes = await supabase
      .from("deals")
      .select("*")
      .eq("owner_id", session.userId)
      .order("updated_at", { ascending: false });
    dealRows = (dealsRes.data ?? []) as DealRow[];
    const dealIds = dealRows.map((d) => d.id);
    const leadIds = [...new Set(dealRows.map((d) => d.originating_lead_id))];
    const [quotesRes, leadsRes] = await Promise.all([
      dealIds.length
        ? supabase
            .from("quotations")
            .select("id, deal_id, lead_id, quote_number, total, status, sent_at, created_at, updated_at")
            .in("deal_id", dealIds)
        : Promise.resolve({ data: [] as unknown[] }),
      leadIds.length
        ? supabase
            .from("leads")
            .select("id, name, phone, score, source, manual_priority, form_data")
            .in("id", leadIds)
        : Promise.resolve({ data: [] as unknown[] }),
    ]);
    quotes = (quotesRes.data ?? []) as QuotationRow[];
    leads = leadsRes.data ?? [];
  }

  const quotesByDeal = new Map<string, QuotationRow[]>();
  for (const q of quotes ?? []) {
    if (!q.deal_id) continue;
    const list = quotesByDeal.get(q.deal_id) ?? [];
    list.push(q);
    quotesByDeal.set(q.deal_id, list);
  }

  const leadById = new Map(
    (
      (leads ?? []) as {
        id: string;
        name: string | null;
        phone: string | null;
        score: number | null;
        source: string;
        manual_priority: "hot" | "warm" | "cold" | null;
        form_data: Record<string, unknown> | null;
      }[]
    ).map((l) => [l.id, l])
  );

  function companyFromForm(form: Record<string, unknown> | null | undefined): string | null {
    if (!form) return null;
    for (const key of ["company", "business", "organisation", "organization", "company_name"]) {
      const v = form[key];
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    return null;
  }

  const boardItems: DealBoardItem[] = dealRows.map((deal) => {
    const dealQuotes = [...(quotesByDeal.get(deal.id) ?? [])].sort((a, b) => {
      const aT = Date.parse(a.sent_at || a.updated_at || a.created_at);
      const bT = Date.parse(b.sent_at || b.updated_at || b.created_at);
      return bT - aT;
    });
    const lead = leadById.get(deal.originating_lead_id);
    const latest = dealQuotes[0];
    return {
      deal,
      commercial: getDealCommercialValue(deal, {
        latestQuoteTotal: latestQuoteTotal(dealQuotes),
      }),
      customerName: lead?.name ?? null,
      customerPhone: lead?.phone ?? null,
      customerCompany: companyFromForm(lead?.form_data) ?? deal.location ?? null,
      leadScore: lead?.score ?? null,
      leadSource: lead?.source ?? null,
      leadManualPriority: lead?.manual_priority ?? null,
      quoteCount: dealQuotes.length,
      latestQuote: latest
        ? {
            id: latest.id,
            quote_number: latest.quote_number ?? null,
            total: latest.total ?? null,
            status: latest.status,
          }
        : null,
    };
  });

  let unread = 0;
  let avatarUrl: string | null = null;
  try {
    if (session.demoGuest) throw new Error("demo");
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

  if (workflowPreset === "MARKETING_AGENCY") {
    const shell = await loadSalesShellProps(session);
    return (
      <SalesLayout breadcrumb="Sales / DEALS" pageTitle="Deals" hideShellHeader hideShellSidebar contentFlush>
        <SalesAppShell
          {...shell}
          breadcrumb="Marketing / Deals"
          title="Deals"
          showDefaultHeader={false}
          searchPlaceholder="Search deal, company, or contact"
        >
          <MarketingSalesDeals initialItems={boardItems} repName={session.user?.name ?? "Sales"} />
        </SalesAppShell>
      </SalesLayout>
    );
  }

  return (
    <SalesLayout
      breadcrumb="Sales / PIPELINE"
      pageTitle="My pipeline"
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
        breadcrumb="Sales / Pipeline"
        title={workflowPreset === "MARKETING_AGENCY" ? "Deals" : demo?.industry === "vehicle_hire" ? "Booking pipeline" : "My pipeline"}
        description={
          workflowPreset === "MARKETING_AGENCY"
            ? "Your company's opportunities, from discovery through proposal, negotiation, and close."
            : demo?.industry === "vehicle_hire"
            ? "Fictional booking enquiries by stage. Vehicle availability in this demonstration is not a live calendar."
            : "Track and manage the Deals you're actively working to win."
        }
        shellClassName="sales-pipeline-phone"
        demoGuest={Boolean(session.demoGuest)}
      >
        <Suspense fallback={<PipelineSkeleton />}>
          <DealsBoard
            initialItems={boardItems}
            repName={session.user?.name ?? "Sales"}
            stageLabels={workflowPreset === "MARKETING_AGENCY" ? MARKETING_DEAL_STAGE_LABEL : demoStageLabels(demo?.industry)}
          />
        </Suspense>
      </PipelinePageShell>
    </SalesLayout>
  );
}
