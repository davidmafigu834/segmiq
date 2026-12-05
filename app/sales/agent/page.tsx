import { Suspense } from "react";
import { SalesCommandWorkspace } from "@/components/sales/command/SalesCommandWorkspace";
import { Head, SolarPageBones } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { MarketingCopilot } from "@/components/sales/marketing/MarketingScreens";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesAgentPage() {
  const { shell, preset } = await loadPresetSalesPage(["SOLAR_INSTALLATION", "MARKETING_AGENCY"]);
  const marketing = preset === "MARKETING_AGENCY";
  return (
    <SolarSalesFrame shell={shell} title={marketing ? "Sales Copilot" : "SegmiQ Agent"} breadcrumb={marketing ? "Marketing / Sales Copilot" : "Sales / SegmiQ Agent"}>
      {marketing ? <MarketingCopilot /> : (
        <div className="space-y-8">
          <Head
            kicker="Intelligence"
            title="SegmiQ Agent"
            detail="Ask for the next lead, a follow-up, or a quotation. The stage still comes from the visit, the quotation, and the deal."
          />
          <Suspense fallback={<SolarPageBones label="Loading SegmiQ Agent" />}>
            <SalesCommandWorkspace />
          </Suspense>
        </div>
      )}
    </SolarSalesFrame>
  );
}
