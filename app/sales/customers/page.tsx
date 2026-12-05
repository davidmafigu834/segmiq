import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesCustomersPage() {
  const { shell, clientId, preset } = await loadPresetSalesPage(["SOLAR_INSTALLATION", "MARKETING_AGENCY"]);
  const marketing = preset === "MARKETING_AGENCY";
  const data = await getCompanyCustomersPageData({ clientId }).catch(() => null);
  const rows = (data?.rows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    meta: [row.phone, row.location].filter(Boolean).join(" · ") || "No phone yet",
    fact: row.wonDeals > 0 ? `${row.wonDeals} won` : row.activeDeals > 0 ? `${row.activeDeals} open` : row.customerTypeLabel,
  }));

  return (
    <SolarSalesFrame shell={shell} title={marketing ? "Clients" : "Customers"} breadcrumb={marketing ? "Marketing / Clients" : "Sales / Customers"}>
      <div className="space-y-8">
        <Head
          kicker={marketing ? "Client relationships" : "Customers"}
          title={marketing ? "Clients" : "Customers"}
          detail={marketing ? "Companies with an open deal or a won contract." : "People who already bought, or whose deal is still open. Open a lead from Sales when you need the stage, the visit, or the quotation."}
        />
        <RegisterList
          title={marketing ? "Clients" : "Customers"}
          rows={rows}
          emptyTitle={marketing ? "No clients yet" : "No customers yet"}
          emptyDetail={marketing ? "A company becomes a client when a deal is open or won." : "A lead becomes a customer when the deal is won."}
        />
      </div>
    </SolarSalesFrame>
  );
}
