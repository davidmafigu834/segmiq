import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SoloLayout } from "@/components/layouts/SoloLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SalesReportsClient } from "@/components/sales/SalesReportsClient";
import { Skeleton } from "@/components/sales/ui";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { createAdminClient } from "@/lib/supabase/admin";
import { companyUsesMarketingWorkflow } from "@/lib/sales/solar-workflow/service";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import { MarketingReports } from "@/components/sales/marketing/MarketingScreens";
import type { DealStage } from "@/types";
export const dynamic = "force-dynamic";

export default async function SalesReportsPage() {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");

  const Layout = session.clientMode === "solo" ? SoloLayout : SalesLayout;
  const shell = await loadSalesShellProps(session);
  const marketing = session.clientId ? await companyUsesMarketingWorkflow(session.clientId) : false;

  if (marketing && session.clientId) {
    const supabase = createAdminClient();
    const [leadsRes, dealsRes] = await Promise.all([
      supabase.from("leads").select("id, status, source").eq("assigned_to_id", session.userId).limit(500),
      supabase.from("deals").select("id, stage").eq("owner_id", session.userId).limit(500),
    ]);
    const leads = leadsRes.data ?? [];
    const deals = dealsRes.data ?? [];
    const sourceCounts = new Map<string, number>();
    for (const lead of leads) {
      const label = lead.source ? String(lead.source) : "Other";
      sourceCounts.set(label, (sourceCounts.get(label) ?? 0) + 1);
    }
    const stageCounts = new Map<string, number>();
    for (const deal of deals) {
      if (deal.stage === "WON" || deal.stage === "LOST") continue;
      const label = MARKETING_DEAL_STAGE_LABEL[deal.stage as DealStage] ?? String(deal.stage);
      stageCounts.set(label, (stageCounts.get(label) ?? 0) + 1);
    }
    return (
      <Layout breadcrumb="Marketing / Reports" pageTitle="Reports" hideShellHeader hideShellSidebar contentFlush>
        <SalesAppShell {...shell} breadcrumb="Marketing / Reports" title="Reports" showDefaultHeader={false} searchPlaceholder="Search leads, customers, quotes...">
          <MarketingReports
            leads={leads.length}
            qualified={leads.filter((lead) => lead.status === "QUALIFIED" || lead.status === "CONVERTED_TO_DEAL").length}
            converted={leads.filter((lead) => lead.status === "CONVERTED_TO_DEAL").length}
            won={deals.filter((deal) => deal.stage === "WON").length}
            lost={deals.filter((deal) => deal.stage === "LOST").length}
            open={deals.filter((deal) => deal.stage !== "WON" && deal.stage !== "LOST").length}
            sources={[...sourceCounts].map(([label, value]) => ({ label, value }))}
            stages={[...stageCounts].map(([label, value]) => ({ label, value }))}
          />
        </SalesAppShell>
      </Layout>
    );
  }

  return (
    <Layout
      breadcrumb="Sales / Reports"
      pageTitle="Reports"
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <SalesAppShell
        {...shell}
        breadcrumb="Sales / Reports"
        title="Reports"
        description="Track your performance, pipeline health, conversions, and sales activity."
      >
        <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-sales-xl" />}>
          <SalesReportsClient />
        </Suspense>
      </SalesAppShell>
    </Layout>
  );
}
