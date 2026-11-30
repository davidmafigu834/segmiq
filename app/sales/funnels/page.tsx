import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { FunnelsHome } from "@/components/real-estate/funnels/agent/FunnelsHome";
import { funnelsPageContext } from "@/lib/real-estate/funnels/page-guard";
import { loadAgentFunnelsHome } from "@/lib/real-estate/funnels/service";
import { loadAgencyListingLink } from "@/lib/real-estate/funnels/website-link";

export const dynamic = "force-dynamic";

export default async function FunnelsPage() {
  const { db, actor, shell, me } = await funnelsPageContext();
  const [data, link] = await Promise.all([
    loadAgentFunnelsHome(db, actor),
    loadAgencyListingLink(db, actor.clientId),
  ]);
  return (
    <SalesLayout breadcrumb="Sales / FUNNELS" pageTitle="Funnels" hideShellHeader hideShellSidebar contentFlush>
      <SalesAppShell {...shell} breadcrumb="Sales / Funnels" title="Funnels" description="Your links to every property page, with visits and enquiries.">
        <FunnelsHome baseUrl={link.baseUrl} onAgencySite={link.onAgencySite} me={me} {...data} />
      </SalesAppShell>
    </SalesLayout>
  );
}
