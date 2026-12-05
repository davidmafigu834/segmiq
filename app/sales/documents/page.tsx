import { listDocuments } from "@/lib/documents/service";
import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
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
        <div className="space-y-4">
          <Head kicker="Files" title="Proposals & contracts" detail="Proposal drafts and sent offers stay on the proposals register. Files stored for the company are listed here." />
          {rows.length === 0 ? (
            <p className="text-[14px] text-sales-text-secondary">Uploaded company files show here.</p>
          ) : (
            <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
              {rows.map((row) => (
                <li key={row.id} className="border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
                  <p className="font-semibold">{row.name}</p>
                  <p className="text-[13px] text-sales-text-secondary">{row.meta} · {row.fact || "file"}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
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
