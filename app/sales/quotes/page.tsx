import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SoloLayout } from "@/components/layouts/SoloLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SalesQuotesClient } from "@/components/sales/quotes/SalesQuotesClient";
import { Skeleton } from "@/components/sales/ui";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import { SolarPageBones } from "@/components/sales/solar/desk";
import { SolarQuotesDesk } from "@/components/sales/solar/SolarQuotesDesk";
import { MarketingProposals } from "@/components/sales/marketing/MarketingScreens";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

function QuotesFallback({ solar = false, marketing = false }: { solar?: boolean; marketing?: boolean }) {
  if (solar || marketing) return <SolarPageBones label={marketing ? "Loading proposals" : "Loading quotations"} />;
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Skeleton className="h-10 w-36 rounded-[10px]" />
      </div>
      <Skeleton className="h-10 w-full max-w-3xl rounded-sales-md" />
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-sales-md" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-x-6 border-t border-sales-border-subtle pt-3">
          <Skeleton className="h-12 rounded-[6px]" />
          <Skeleton className="h-12 rounded-[6px]" />
        </div>
      </div>
      <div className="space-y-6">
        <Skeleton className="h-[420px] rounded-sales-md" />
        <div className="space-y-3">
          <div className="space-y-2">
            <Skeleton className="h-5 w-36 rounded-[6px]" />
            <Skeleton className="h-4 w-80 max-w-full rounded-[6px]" />
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
            <Skeleton className="h-[260px] rounded-sales-md" />
            <Skeleton className="h-[260px] rounded-sales-md" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function SalesQuotesPage() {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");

  const Layout = session.clientMode === "solo" ? SoloLayout : SalesLayout;
  const shell = await loadSalesShellProps(session);
  const preset = session.clientId ? await readSalesWorkflowPreset(session.clientId) : null;
  const solar = preset === "SOLAR_INSTALLATION";
  const marketing = preset === "MARKETING_AGENCY";

  return (
    <Layout
      breadcrumb={marketing ? "Marketing / PROPOSALS" : "Sales / QUOTATIONS"}
      pageTitle={marketing ? "Proposals" : "Quotations"}
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <SalesAppShell
        {...shell}
        dense
        breadcrumb={marketing ? "Marketing / Proposals" : "Sales / Quotations"}
        title={marketing ? "Proposals" : "Quotations"}
        description={marketing ? "Create and follow up on proposals for open deals." : solar ? "Open the quotation for a lead. Sending it is what moves that lead to Quote sent." : "Create, send and follow up on commercial offers for active Deals."}
        showDefaultHeader={!solar && !marketing}
        searchPlaceholder="Search leads, customers, quotes..."
      >
        <Suspense fallback={<QuotesFallback solar={solar} marketing={marketing} />}>
          {marketing ? <MarketingProposals /> : solar ? <SolarQuotesDesk /> : <SalesQuotesClient />}
        </Suspense>
      </SalesAppShell>
    </Layout>
  );
}
