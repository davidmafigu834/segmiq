import { listDocuments } from "@/lib/documents/service";
import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { MarketingRegister } from "@/components/sales/marketing/MarketingScreens";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

export default async function SalesDocumentsPage() {
  const { session, shell, clientId, preset } = await loadPresetSalesPage(["SOLAR_INSTALLATION", "MARKETING_AGENCY"]);
  const marketing = preset === "MARKETING_AGENCY";
  const listed = await listDocuments({
    clientId,
    actor: { userId: session.userId, role: String(session.role ?? "SALESPERSON"), clientId },
    limit: 40,
  }).catch(() => ({ documents: [], total: 0 }));
  const rows = listed.documents.map((doc) => ({
    id: doc.id,
    name: doc.title || "Document",
    meta: doc.original_file_name || "File",
    fact: String(doc.lifecycle_status || "").replace(/_/g, " ").toLowerCase() || null,
  }));

  if (marketing) {
    return (
      <SolarSalesFrame shell={shell} title="Proposals & contracts" breadcrumb="Marketing / Proposals & contracts">
        <MarketingRegister
          kicker="Sales activities"
          title="Proposals & contracts"
          detail="Files stored for this company. Proposal drafts and sent offers stay on Proposals."
          columns={["File", "Status"]}
          rows={rows.map((row) => ({
            id: row.id,
            title: row.name,
            meta: row.meta,
            values: [row.fact || "—"],
            queues: ["all"],
          }))}
          views={[{ id: "all", label: "All" }]}
          searchPlaceholder="Search a file"
          noun="file"
          emptyTitle="No documents yet."
          emptyDetail="Uploaded company files show here."
        />
      </SolarSalesFrame>
    );
  }

  return (
    <SolarSalesFrame shell={shell} title="Documents" breadcrumb="Sales / Documents">
      <div className="space-y-8">
        <Head kicker="Management" title="Documents" detail="Files you are allowed to see for this company." />
        <RegisterList title="Files" rows={rows} emptyTitle="No documents yet" emptyDetail="Uploaded company files show here." />
      </div>
    </SolarSalesFrame>
  );
}
