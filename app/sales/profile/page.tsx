import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { createAdminClient } from "@/lib/supabase/admin";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SoloLayout } from "@/components/layouts/SoloLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { SalesProfileClient } from "@/components/sales/SalesProfileClient";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import { Head } from "@/components/sales/solar/desk";
import "@/components/sales/marketing/marketing-desk.css";

export const dynamic = "force-dynamic";

export default async function SalesProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !session.userId) redirect("/login");
  if (!canActAsSalesperson(session)) redirect("/login");

  const Layout = session.clientMode === "solo" ? SoloLayout : SalesLayout;
  const shell = await loadSalesShellProps(session);
  const { data: client } = session.clientId
    ? await createAdminClient().from("clients").select("business_type").eq("id", session.clientId).maybeSingle()
    : { data: null };
  const realEstate = client?.business_type === "real_estate";
  const marketing = session.clientId ? (await readSalesWorkflowPreset(session.clientId)) === "MARKETING_AGENCY" : false;
  const roleLabel = session.role === "CLIENT_MANAGER" ? "Manager" : session.role === "SUPER_ADMIN" ? "Admin" : "Agent";

  return (
    <Layout
      breadcrumb={marketing ? "Marketing / Settings" : "Sales / PROFILE"}
      pageTitle={marketing ? "Settings" : "Profile"}
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <SalesAppShell
        {...shell}
        breadcrumb={marketing ? "Marketing / Settings" : "Sales / Profile"}
        title={realEstate || marketing ? undefined : "My profile"}
        description={realEstate || marketing ? undefined : "Manage your personal details and sales preferences."}
        showDefaultHeader={!marketing}
        toolbar={realEstate}
        showQuickActions={false}
        searchPlaceholder={realEstate ? undefined : "Search leads, customers, quotes..."}
      >
        {marketing ? (
          <div className="space-y-4">
            <Head kicker={shell.userName} title="Settings" detail="Your account on this desk. Company workflow rules stay with the manager." />
            <section className="mk-panel">
              <h2>Your account</h2>
              <SalesProfileClient initialEmail={session.user.email} realEstate={realEstate} roleLabel={roleLabel} />
            </section>
            <p className="text-[13px] text-sales-text-muted">WhatsApp, email and Google Calendar stay in the integrations that already exist for this company.</p>
          </div>
        ) : (
          <SalesProfileClient initialEmail={session.user.email} realEstate={realEstate} roleLabel={roleLabel} />
        )}
      </SalesAppShell>
    </Layout>
  );
}
