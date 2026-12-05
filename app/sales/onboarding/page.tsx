import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { MarketingRegister, type MarketingRow } from "@/components/sales/marketing/MarketingScreens";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesOnboardingPage() {
  const { shell, clientId } = await loadPresetSalesPage(["MARKETING_AGENCY"]);
  const data = await getCompanyCustomersPageData({ clientId }).catch(() => null);
  const rows: MarketingRow[] = (data?.rows ?? [])
    .filter((row) => row.wonDeals > 0)
    .map((row) => ({
      id: row.id,
      title: row.name,
      meta: [row.primaryContactName, row.phone].filter(Boolean).join(" · ") || "No contact",
      stage: "Ready to start",
      values: [`${row.wonDeals} won`, row.customerValueLabel || "—"],
      queues: ["all", "open"],
    }));

  return (
    <SolarSalesFrame shell={shell} title="Onboarding" breadcrumb="Marketing / Onboarding">
      <MarketingRegister
        kicker="Handover"
        title="Onboarding"
        detail="The handover from a won sale. This is not a delivery project."
        columns={["Company", "Stage", "Deals", "Value"]}
        rows={rows}
        views={[
          { id: "all", label: "All" },
          { id: "open", label: "In progress" },
        ]}
        searchPlaceholder="Search company or contact"
        noun="handover"
        emptyTitle="Nothing to hand over."
        emptyDetail="Winning a deal opens onboarding."
      />
    </SolarSalesFrame>
  );
}
