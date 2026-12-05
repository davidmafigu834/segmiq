import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesOnboardingPage() {
  const { shell, clientId } = await loadPresetSalesPage(["MARKETING_AGENCY"]);
  const data = await getCompanyCustomersPageData({ clientId }).catch(() => null);
  const rows = (data?.rows ?? [])
    .filter((row) => row.wonDeals > 0)
    .map((row) => ({
      id: row.id,
      name: row.name,
      meta: [row.primaryContactName, row.phone].filter(Boolean).join(" · ") || "No contact yet",
      fact: `${row.wonDeals} won`,
    }));

  return (
    <SolarSalesFrame shell={shell} title="Onboarding" breadcrumb="Marketing / Onboarding">
      <div className="space-y-8">
        <Head
          kicker="Client relationships"
          title="Onboarding"
          detail="Won deals that are ready to start as clients."
        />
        <RegisterList
          title="Ready to start"
          rows={rows}
          emptyTitle="Nothing to onboard"
          emptyDetail="A client appears here after a deal is won."
        />
      </div>
    </SolarSalesFrame>
  );
}
