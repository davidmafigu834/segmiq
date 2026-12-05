import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { MarketingRegister, type MarketingRow } from "@/components/sales/marketing/MarketingScreens";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesCustomersPage() {
  const { shell, clientId, preset } = await loadPresetSalesPage(["SOLAR_INSTALLATION", "MARKETING_AGENCY"]);
  const marketing = preset === "MARKETING_AGENCY";
  const data = await getCompanyCustomersPageData({ clientId }).catch(() => null);
  if (!marketing) {
    const rows = (data?.rows ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      meta: [row.phone, row.location].filter(Boolean).join(" · ") || "No phone yet",
      fact: row.wonDeals > 0 ? `${row.wonDeals} won` : row.activeDeals > 0 ? `${row.activeDeals} open` : row.customerTypeLabel,
    }));
    return (
      <SolarSalesFrame shell={shell} title="Customers" breadcrumb="Sales / Customers">
        <div className="space-y-8">
          <Head kicker="Customers" title="Customers" detail="People who already bought, or whose deal is still open. Open a lead from Sales when you need the stage, the visit, or the quotation." />
          <RegisterList title="Customers" rows={rows} emptyTitle="No customers yet" emptyDetail="A lead becomes a customer when the deal is won." />
        </div>
      </SolarSalesFrame>
    );
  }

  const source = (data?.rows ?? []).filter((row) => row.wonDeals > 0 || row.activeDeals > 0);
  const rows: MarketingRow[] = source.map((row) => ({
    id: row.id,
    title: row.name,
    meta: [row.primaryContactName, row.phone].filter(Boolean).join(" · ") || "No contact",
    stage: row.wonDeals > 0 ? "Active" : "Starting",
    values: [row.ownerName || "—", row.customerValueLabel || "—"],
    queues: ["all", row.wonDeals > 0 ? "active" : "starting"],
  }));

  return (
    <SolarSalesFrame shell={shell} title="Clients" breadcrumb="Marketing / Clients">
      <MarketingRegister
        kicker="Accounts"
        title="Clients"
        detail="Companies with a won deal, and the ones still in an open deal."
        columns={["Client", "Status", "Owner", "Value"]}
        rows={rows}
        views={[
          { id: "all", label: "All" },
          { id: "active", label: "Active" },
          { id: "starting", label: "Onboarding" },
        ]}
        searchPlaceholder="Search company, person, or owner"
        noun="client"
        emptyTitle="No clients yet."
        emptyDetail="A client is created when a deal is won."
      />
    </SolarSalesFrame>
  );
}
