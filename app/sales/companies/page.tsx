import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesCompaniesPage() {
  const { shell, clientId } = await loadPresetSalesPage(["MARKETING_AGENCY"]);
  const data = await getCompanyCustomersPageData({ clientId }).catch(() => null);
  const rows = (data?.rows ?? [])
    .filter((row) => row.customerType === "company")
    .map((row) => ({
      id: row.id,
      name: row.name,
      meta: [row.industry, row.location].filter(Boolean).join(" · ") || "No industry yet",
      fact: row.primaryContactName || row.phone || "No contact yet",
    }));

  return (
    <SolarSalesFrame shell={shell} title="Companies" breadcrumb="Marketing / Companies">
      <div className="space-y-8">
        <Head
          kicker="Overview"
          title="Companies"
          detail="Organisations you sell to. People at those companies stay on Contacts."
        />
        <RegisterList
          title="Companies"
          rows={rows}
          emptyTitle="No companies yet"
          emptyDetail="A company record appears here when the customer type is a company."
        />
      </div>
    </SolarSalesFrame>
  );
}
