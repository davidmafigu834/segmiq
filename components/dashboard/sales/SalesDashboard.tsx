"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DealStage, UserRole } from "@/types";
import { useSalesLogSheet } from "@/components/sales/SalesLogFab";
import { useAddHubSheet } from "@/components/sales/AddToHubSheet";
import { buildPerformance } from "@/lib/sales/sales-dashboard-view";
import type { SalesDashboardData } from "@/lib/sales/get-sales-dashboard-data";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { DashboardHeader } from "./DashboardHeader";
import { KpiCard } from "./KpiCard";
import { PerformanceCard } from "./PerformanceCard";
import { RecentActivityCard } from "./RecentActivityCard";
import { SourceMixCard } from "./SourceMixCard";
import { LeadDealFunnelCard } from "./LeadDealFunnelCard";
import { ActivityTodayCard } from "./ActivityTodayCard";
import { PipelineSnapshotCard } from "./PipelineSnapshotCard";
import { AgentDailyWorkspace } from "@/components/real-estate/AgentDailyWorkspace";
import { RealEstatePageBones } from "@/components/real-estate/ui/RealEstatePageBones";
import { SalesCopilotDailyWorkspace } from "./SalesCopilotDailyWorkspace";
import { useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { SolarToday } from "@/components/sales/solar/SolarToday";
import { SolarPageBones } from "@/components/sales/solar/desk";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import { MarketingToday } from "@/components/sales/marketing/MarketingScreens";

/** Action-oriented KPIs stay elevated; the rest demote to a dense strip. */
const PRIMARY_KPI_IDS = new Set(["new-enquiries", "followups", "active-deals"]);

export type SalesDashboardProps = {
  data: SalesDashboardData;
  session: unknown;
  unreadNotifications: number;
  whatsappBadge: number;
  tasksBadge: number;
  isSolo: boolean;
  avatarUrl?: string | null;
};

function SalesDashboardInner({
  data,
  session,
  unreadNotifications,
  whatsappBadge,
  tasksBadge,
  isSolo,
  avatarUrl,
}: SalesDashboardProps) {
  const s = session as {
    user?: { name?: string | null };
    role?: UserRole;
    demoGuest?: boolean;
  } | null;
  const demoGuest = Boolean(s?.demoGuest);
  const fullName = s?.user?.name ?? "there";
  const firstName = fullName.split(" ")[0] ?? "there";
  const notificationRole = (s?.role ?? "SALESPERSON") as UserRole;

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const legacy = data.legacy;
  const { openLogSheet, logSheetProps } = useSalesLogSheet();
  const { sheet } = logSheetProps(legacy.allActiveLeads);
  const isRealEstate = Boolean(data.realEstate && data.clientId);
  const { solarWorkflow, marketingWorkflow } = useCompanyWorkspace();
  const solar = solarWorkflow && !isRealEstate;
  const marketing = marketingWorkflow && !isRealEstate;
  const pipelineSnapshot = marketing
    ? data.pipelineSnapshot.map((stage) => ({
        ...stage,
        label: MARKETING_DEAL_STAGE_LABEL[stage.id as DealStage] ?? stage.label,
      }))
    : data.pipelineSnapshot;
  const router = useRouter();
  const { openAddHubSheet, addHubSheetProps } = useAddHubSheet();
  const { hubSheet } = addHubSheetProps(legacy.assignmentMode ?? "direct", { realEstate: isRealEstate });
  const roleLabel = isRealEstate ? "Agent" : "Sales Executive";

  const performance = {
    ...buildPerformance(legacy),
    daysLeftLabel: data.goal?.daysLeftLabel ?? null,
  };

  const matchedPrimary = data.kpis.filter((item) => PRIMARY_KPI_IDS.has(item.id));
  const primaryKpis = matchedPrimary.length > 0 ? matchedPrimary : data.kpis.slice(0, 3);
  const secondaryKpis =
    matchedPrimary.length > 0
      ? data.kpis.filter((item) => !PRIMARY_KPI_IDS.has(item.id))
      : data.kpis.slice(3);

  if (!mounted) {
    if (isRealEstate) {
      return (
        <SalesAppShell
          userName={fullName}
          userRoleLabel={roleLabel}
          avatarUrl={avatarUrl}
          unreadNotifications={unreadNotifications}
          notificationRole={notificationRole}
          whatsappBadge={whatsappBadge}
          tasksBadge={tasksBadge}
          isSolo={isSolo}
          assignmentMode={legacy.assignmentMode ?? "direct"}
          showDefaultHeader={false}
          realEstate
          demoGuest={demoGuest}
        >
          <RealEstatePageBones label="Loading today" />
        </SalesAppShell>
      );
    }
    if (solar || marketing) {
      return (
        <SalesAppShell
          userName={fullName}
          userRoleLabel={roleLabel}
          avatarUrl={avatarUrl}
          unreadNotifications={unreadNotifications}
          notificationRole={notificationRole}
          whatsappBadge={whatsappBadge}
          tasksBadge={tasksBadge}
          isSolo={isSolo}
          assignmentMode={legacy.assignmentMode ?? "direct"}
          showDefaultHeader={false}
          demoGuest={demoGuest}
        >
          <SolarPageBones label="Loading today" />
        </SalesAppShell>
      );
    }
    return <SalesDashboardSkeletonShell />;
  }

  return (
    <SalesAppShell
      userName={fullName}
      userRoleLabel={roleLabel}
      avatarUrl={avatarUrl}
      unreadNotifications={unreadNotifications}
      notificationRole={notificationRole}
      whatsappBadge={whatsappBadge}
      tasksBadge={tasksBadge}
      isSolo={isSolo}
      assignmentMode={legacy.assignmentMode ?? "direct"}
      showDefaultHeader={false}
      onLogCall={() => openLogSheet("")}
      realEstate={isRealEstate}
      demoGuest={demoGuest}
    >
      {isRealEstate ? (
        <AgentDailyWorkspace
            clientId={data.clientId!}
            data={data.realEstate!}
          />
      ) : solar ? (
        <SolarToday onAddLead={demoGuest ? undefined : () => router.push("/sales/leads?add=1")} />
      ) : marketing ? (
        <MarketingToday
          firstName={firstName}
          data={data}
          onNewLead={demoGuest ? undefined : () => router.push("/sales/leads?add=1")}
        />
      ) : (
        <>
          <DashboardHeader
            firstName={firstName}
            userName={fullName}
            avatarUrl={avatarUrl}
            unreadNotifications={unreadNotifications}
            notificationRole={notificationRole}
            onOpenLog={() => openLogSheet("")}
            onAddLead={openAddHubSheet}
            toolbar
            demoGuest={demoGuest}
            title={marketing ? "Today" : undefined}
            breadcrumb={marketing ? "Marketing / Today" : undefined}
          />

          <SalesCopilotDailyWorkspace firstName={firstName} />

          {!data.hasAnyLeads && !data.hasAnyDeals ? (
            <div className="dashboard-panel dashboard-panel--attention overflow-hidden border-0 p-5 shadow-none">
              <p className="text-[15px] font-semibold text-sales-text-primary">
                {marketing ? "No leads or deals yet" : "No enquiries or Deals yet"}
              </p>
              <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-sales-text-secondary">
                {marketing
                  ? "New leads appear here when they are assigned to you. Open a deal once the company is a real opportunity."
                  : "New enquiries will appear here when assigned to you. Qualify them into Deals when a genuine commercial opportunity is confirmed."}
                {s?.role === "CLIENT_MANAGER" ? (
                  <>
                    {" "}
                    <Link href="/client/dashboard" className="font-medium text-sales-brand-fg hover:underline">
                      Return to the manager portal
                    </Link>{" "}
                    for full team visibility.
                  </>
                ) : null}
              </p>
            </div>
          ) : null}

          <div className="dashboard-group relative z-[1] space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {primaryKpis.map((item) => (
                <KpiCard key={item.id} item={item} />
              ))}
            </div>
            {secondaryKpis.length > 0 ? (
              <div className="dashboard-kpi-secondary-strip">
                {secondaryKpis.map((item) => (
                  <KpiCard key={item.id} item={item} variant="secondary" />
                ))}
              </div>
            ) : null}
          </div>

          <PipelineSnapshotCard stages={pipelineSnapshot} />

          {/* Asymmetric analytics: primary funnel + stacked secondary */}
          <div className="grid grid-cols-1 items-start gap-4 layout:grid-cols-12 layout:gap-5">
            <div className="min-w-0 layout:col-span-7">
              <LeadDealFunnelCard stages={data.funnel} />
            </div>
            <div className="flex min-w-0 flex-col gap-4 layout:col-span-5 layout:gap-5">
              <ActivityTodayCard metrics={data.activityToday} />
              <SourceMixCard data={legacy} />
            </div>
            <div className="min-w-0 layout:col-span-12">
              <RecentActivityCard items={data.recentActivity} />
            </div>
          </div>

          {performance.hasTarget ? <PerformanceCard performance={performance} /> : null}
        </>
      )}

      {sheet}
      {hubSheet}
    </SalesAppShell>
  );
}

export function SalesDashboard(props: SalesDashboardProps) {
  return <SalesDashboardInner {...props} />;
}

function SalesDashboardSkeletonShell() {
  return (
    <div className="sales-dashboard-premium min-h-[100dvh] bg-sales-bg p-4 layout:pl-[228px] layout:p-6">
      <div className="shimmer mb-5 h-20 rounded-[10px]" />
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="shimmer h-[96px] rounded-[10px]" />
        ))}
      </div>
      <div className="shimmer mb-4 h-14 rounded-[8px]" />
      <div className="shimmer mb-4 h-[140px] rounded-[10px]" />
      <div className="grid grid-cols-1 gap-4 layout:grid-cols-12">
        <div className="shimmer h-[240px] rounded-[10px] layout:col-span-7" />
        <div className="flex flex-col gap-4 layout:col-span-5">
          <div className="shimmer h-[140px] rounded-[10px]" />
          <div className="shimmer h-[140px] rounded-[10px]" />
        </div>
      </div>
    </div>
  );
}

export default SalesDashboard;
