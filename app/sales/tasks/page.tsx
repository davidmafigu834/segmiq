import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SoloLayout } from "@/components/layouts/SoloLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SalesTasksClient } from "@/components/sales/tasks/SalesTasksClient";
import { Skeleton } from "@/components/sales/ui";
import { SolarPageBones } from "@/components/sales/solar/desk";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { redirectSolarSalesperson } from "@/lib/sales/solar-workflow/salesperson-home";
import { companyUsesMarketingWorkflow } from "@/lib/sales/solar-workflow/service";
import { MarketingActivities } from "@/components/sales/marketing/MarketingScreens";

export const dynamic = "force-dynamic";

function TasksFallback({ marketing = false }: { marketing?: boolean }) {
  if (marketing) return <SolarPageBones label="Loading activities" />;
  return (
    <div className="space-y-3 px-4">
      <Skeleton className="h-10 w-full max-w-xl rounded-sales-md" />
      <div className="space-y-3 layout:hidden">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-sales-md" />
        ))}
      </div>
      <Skeleton className="hidden h-[420px] rounded-sales-xl layout:block" />
    </div>
  );
}

export default async function SalesTasksPage() {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");
  await redirectSolarSalesperson(session.clientId, "/sales/dashboard");

  const Layout = session.clientMode === "solo" ? SoloLayout : SalesLayout;
  const shell = await loadSalesShellProps(session);
  const marketing = session.clientId ? await companyUsesMarketingWorkflow(session.clientId) : false;

  return (
    <Layout
      breadcrumb={marketing ? "Marketing / Activities" : "Sales / Tasks"}
      pageTitle={marketing ? "Activities" : "Tasks"}
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <SalesAppShell
        {...shell}
        className="sales-tasks-page"
        breadcrumb={marketing ? "Marketing / Activities" : "Sales / Tasks"}
        title={marketing ? "Activities" : "Tasks"}
        description="Calls, meetings, and follow-ups on the leads you own."
        showDefaultHeader={!marketing}
        searchPlaceholder="Search leads, customers, tasks..."
        mobileFullBleed
      >
        <Suspense fallback={<TasksFallback marketing={marketing} />}>
          {marketing ? <MarketingActivities /> : <SalesTasksClient />}
        </Suspense>
      </SalesAppShell>
    </Layout>
  );
}
