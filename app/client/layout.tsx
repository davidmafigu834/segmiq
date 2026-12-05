import { getOperationalSession } from "@/lib/auth/operational-session";
import { readPinnedDemoWorkspace } from "@/lib/demo/workspace-lookup";
import { createAdminClient } from "@/lib/supabase/admin";
import { CompanyWorkspaceProvider } from "@/components/company/CompanyWorkspaceContext";
import { loadWorkspacePlanBadge } from "@/lib/billing/workspace-plan";
import { CompanyClientProviders } from "@/components/dashboard/company/CompanyClientProviders";
import { normalizeBusinessType } from "@/lib/terminology";
import { isSalesWorkflowPreset } from "@/lib/sales/solar-workflow/types";
import { loadMarketingDesk } from "@/lib/sales/marketing-desk";
import { MarketingProductionDesk } from "@/components/sales/marketing/MarketingProductionDesk";

export const dynamic = "force-dynamic";

export default async function ClientRootLayout({ children }: { children: React.ReactNode }) {
  const session = await getOperationalSession();
  let businessType: string = "trades";
  let solarWorkflow = false;
  let marketingWorkflow = false;
  if (session?.demoGuest && session.clientId) {
    const pinned = await readPinnedDemoWorkspace(session.clientId);
    businessType = pinned?.businessType ?? "trades";
    solarWorkflow = isSalesWorkflowPreset(pinned?.salesWorkflowPreset) && pinned?.salesWorkflowPreset === "SOLAR_INSTALLATION";
    marketingWorkflow = isSalesWorkflowPreset(pinned?.salesWorkflowPreset) && pinned?.salesWorkflowPreset === "MARKETING_AGENCY";
  } else if (session?.clientId) {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("clients")
      .select("business_type, sales_workflow_preset")
      .eq("id", session.clientId)
      .maybeSingle();
    businessType = (data?.business_type as string) ?? "trades";
    const preset = (data as { sales_workflow_preset?: string | null } | null)?.sales_workflow_preset;
    solarWorkflow = isSalesWorkflowPreset(preset) && preset === "SOLAR_INSTALLATION";
    marketingWorkflow = isSalesWorkflowPreset(preset) && preset === "MARKETING_AGENCY";
  }

  const planBadge = await loadWorkspacePlanBadge(session?.clientId);
  const marketingDesk = marketingWorkflow && session?.clientId && session.userId
    ? await loadMarketingDesk({
        clientId: session.clientId,
        userId: session.userId,
        userName: session.user?.name ?? "Manager",
        role: session.role ?? "CLIENT_MANAGER",
      }).catch(() => null)
    : null;
  return (
    <CompanyWorkspaceProvider businessType={normalizeBusinessType(businessType)} solarWorkflow={solarWorkflow} marketingWorkflow={marketingWorkflow} clientId={session?.clientId ?? null} userId={session?.userId ?? null} planBadge={planBadge}>
      <CompanyClientProviders>
        {marketingDesk ? <MarketingProductionDesk desk={marketingDesk} base="company" /> : children}
      </CompanyClientProviders>
    </CompanyWorkspaceProvider>
  );
}
