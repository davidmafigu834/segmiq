"use client";

import { useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { RealEstatePageBones } from "@/components/real-estate/ui/RealEstatePageBones";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SolarPageBones } from "@/components/sales/solar/desk";

export default function SalesDashboardSkeleton() {
  const { isRealEstate, solarWorkflow, marketingWorkflow } = useCompanyWorkspace();
  if ((solarWorkflow || marketingWorkflow) && !isRealEstate) {
    return (
      <SalesAppShell
        userName=""
        unreadNotifications={0}
        notificationRole="SALESPERSON"
        whatsappBadge={0}
        tasksBadge={0}
        isSolo={false}
        showDefaultHeader={false}
      >
        <SolarPageBones label="Loading today" />
      </SalesAppShell>
    );
  }
  if (!isRealEstate) return <TradesDashboardSkeleton />;
  return (
    <SalesAppShell
      userName=""
      unreadNotifications={0}
      notificationRole="SALESPERSON"
      whatsappBadge={0}
      tasksBadge={0}
      isSolo={false}
      showDefaultHeader={false}
      realEstate
    >
      <RealEstatePageBones label="Loading today" />
    </SalesAppShell>
  );
}

function TradesDashboardSkeleton() {
  return (
    <div className="sales-dashboard-premium min-h-[100dvh] bg-sales-bg p-4 layout:pl-[228px] layout:p-6">
      <div className="shimmer mb-5 h-20 rounded-[14px]" />
      <div className="mb-4 grid grid-cols-2 gap-3 min-[900px]:grid-cols-3 xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="shimmer h-[118px] rounded-[14px]" />
        ))}
      </div>
      <div className="shimmer mb-4 h-[120px] rounded-[14px]" />
      <div className="mb-4 space-y-4">
        <div className="shimmer h-[220px] rounded-[14px]" />
        <div className="shimmer h-[280px] rounded-[14px]" />
        <div className="shimmer h-[140px] rounded-[14px]" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="shimmer h-[240px] rounded-[14px]" />
        ))}
      </div>
    </div>
  );
}
