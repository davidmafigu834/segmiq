import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { MarketingRegister, type MarketingRow } from "@/components/sales/marketing/MarketingScreens";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesCompaniesPage() {
  const { shell, clientId } = await loadPresetSalesPage(["MARKETING_AGENCY"]);
  const data = await getCompanyCustomersPageData({ clientId }).catch(() => null);
  const rows: MarketingRow[] = (data?.rows ?? [])
    .filter((row) => row.customerType === "company")
    .map((row) => ({
      id: row.id,
      title: row.name,
      meta: [row.location, row.primaryContactName].filter(Boolean).join(" · ") || "No location",
      stage: row.wonDeals > 0 ? "Client" : row.activeDeals > 0 ? "Open deal" : "On file",
      values: [row.industry || "—", row.primaryContactName ? "1" : "—", row.activePipelineKnown > 0 ? row.customerValueLabel : "—"],
      queues: ["all", row.activeDeals > 0 ? "deal" : "", row.wonDeals > 0 ? "client" : "", row.activeDeals === 0 && row.wonDeals === 0 ? "lead" : ""].filter(Boolean),
    }));

  return (
    <SolarSalesFrame shell={shell} title="Companies" breadcrumb="Marketing / Companies">
      <MarketingRegister
        kicker="Accounts"
        title="Companies"
        detail="All is every business on your desk. Open deal and Client separate the ones you are selling from the ones you already serve."
        columns={["Company", "Status", "Industry", "People", "Open"]}
        rows={rows}
        views={[
          { id: "all", label: "All" },
          { id: "deal", label: "Open deal" },
          { id: "client", label: "Client" },
          { id: "lead", label: "Lead only" },
        ]}
        searchPlaceholder="Search name, industry, or place"
        noun="company"
        nounPlural="companies"
        emptyTitle="No companies yet."
        emptyDetail="A company record appears here when the customer type is a company."
      />
    </SolarSalesFrame>
  );
}
