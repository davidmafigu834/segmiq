import { Suspense } from "react";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SoloLayout } from "@/components/layouts/SoloLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SalesLeadsClient } from "@/components/sales/leads-directory/SalesLeadsClient";
import { SolarSalesLeads } from "@/components/sales/solar/SolarSalesLeads";
import { Skeleton } from "@/components/sales/ui";
import { SolarPageBones } from "@/components/sales/solar/desk";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { MarketingSalesLeads } from "@/components/sales/marketing/MarketingSalesLeads";
import { companyUsesMarketingWorkflow, companyUsesSolarWorkflow } from "@/lib/sales/solar-workflow/service";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

function LeadsFallback({ solar = false, marketing = false }: { solar?: boolean; marketing?: boolean }) {
  if (solar || marketing) return <SolarPageBones label="Loading leads" />;
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Skeleton className="h-10 w-28 rounded-[10px]" />
      </div>
      <Skeleton className="h-10 w-full max-w-3xl rounded-sales-md" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-[96px] rounded-[10px]" />
        ))}
      </div>
      <div className="space-y-6">
        <Skeleton className="h-[420px] rounded-[10px]" />
        <div className="grid gap-4 layout:grid-cols-12">
          <Skeleton className="h-[260px] rounded-[10px] layout:col-span-5" />
          <Skeleton className="h-[260px] rounded-[10px] layout:col-span-4" />
          <Skeleton className="h-[260px] rounded-[10px] layout:col-span-3" />
        </div>
      </div>
    </div>
  );
}

export default async function SalesLeadsDirectoryPage() {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");

  const Layout = session.clientMode === "solo" ? SoloLayout : SalesLayout;
  const shell = await loadSalesShellProps(session);
  const solar = session.clientId ? await companyUsesSolarWorkflow(session.clientId) : false;
  const marketing = session.clientId ? await companyUsesMarketingWorkflow(session.clientId) : false;

  let assignmentMode: "direct" | "pool" | "round_robin" = "direct";
  if (session.clientId && !session.demoGuest) {
    const supabase = createAdminClient();
    const { data: client } = await supabase
      .from("clients")
      .select("assignment_mode")
      .eq("id", session.clientId)
      .maybeSingle();
    const raw = client?.assignment_mode as string | null | undefined;
    if (raw === "pool" || raw === "round_robin" || raw === "direct") assignmentMode = raw;
  }

  return (
    <Layout
      breadcrumb="Sales / LEADS"
      pageTitle="Leads"
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <SalesAppShell
        {...shell}
        assignmentMode={assignmentMode}
        breadcrumb="Sales / Leads"
        title="Leads"
        description={marketing ? "Open is the working queue. A first call, an overdue follow-up, and a lead ready to convert stay on this register." : solar ? "New, contacted, and qualified stay on those stages until a visit or a quotation exists." : "All your inbound and captured leads in one place. Engage, qualify and convert."}
        showDefaultHeader={!solar && !marketing}
        searchPlaceholder="Search leads, customers, quotes..."
      >
        <Suspense fallback={<LeadsFallback solar={solar} marketing={marketing} />}>
          {marketing ? (
            <MarketingSalesLeads assignmentMode={assignmentMode} />
          ) : solar ? (
            <SolarSalesLeads assignmentMode={assignmentMode} />
          ) : (
            <SalesLeadsClient
              assignmentMode={assignmentMode}
              repName={session.user?.name ?? ""}
            />
          )}
        </Suspense>
      </SalesAppShell>
    </Layout>
  );
}
