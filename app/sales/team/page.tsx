import { createAdminClient } from "@/lib/supabase/admin";
import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

const ROLE: Record<string, string> = {
  CLIENT_MANAGER: "Manager",
  SALESPERSON: "Sales",
};

export default async function SalesTeamPage() {
  const { shell, clientId, preset } = await loadPresetSalesPage(["SOLAR_INSTALLATION", "MARKETING_AGENCY"]);
  const marketing = preset === "MARKETING_AGENCY";
  const { data } = await createAdminClient()
    .from("users")
    .select("id, name, role, is_active")
    .eq("client_id", clientId)
    .order("name", { ascending: true });
  const rows = (data ?? []).map((member) => ({
    id: String(member.id),
    name: member.name || "Teammate",
    meta: ROLE[String(member.role)] || String(member.role || "Team"),
    fact: member.is_active === false ? "Inactive" : "Active",
  }));

  if (marketing) {
    return (
      <SolarSalesFrame shell={shell} title="Team & permissions" breadcrumb="Marketing / Team">
        <div className="space-y-4">
          <Head kicker={shell.userName} title="Team & permissions" detail="Roles use the people already in this company." />
          <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            {rows.map((person) => (
              <li key={person.id} className="border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
                <p className="font-semibold">{person.name}</p>
                <p className="text-[13px] text-sales-text-secondary">{person.meta} · {person.fact}</p>
              </li>
            ))}
          </ul>
          <ul className="space-y-2 text-[14px] text-sales-text-secondary">
            <li>Administrator. All records, catalogue, workflow rules, overrides.</li>
            <li>Sales manager. The team’s leads and deals, assignment, and reopening a lost deal.</li>
            <li>Salesperson. Records they own.</li>
            <li>Account manager. Clients they own, onboarding, and renewal deals.</li>
          </ul>
        </div>
      </SolarSalesFrame>
    );
  }

  return (
    <SolarSalesFrame shell={shell} title="Team" breadcrumb="Sales / Team">
      <div className="space-y-8">
        <Head kicker="Management" title="Team" detail="Everyone on this solar company." />
        <RegisterList title="People" rows={rows} emptyTitle="No teammates yet" emptyDetail="People invited to the company show here." />
      </div>
    </SolarSalesFrame>
  );
}
