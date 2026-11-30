import { notFound } from "next/navigation";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { FunnelDetail } from "@/components/real-estate/funnels/agent/FunnelDetail";
import { funnelsPageContext } from "@/lib/real-estate/funnels/page-guard";
import { loadAgentFunnelDetail } from "@/lib/real-estate/funnels/service";
import { loadAgencyListingLink } from "@/lib/real-estate/funnels/website-link";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FunnelDetailPage({ params }: { params: { listingId: string } }) {
  if (!UUID.test(params.listingId)) notFound();
  const { db, actor, shell, me } = await funnelsPageContext();
  const [data, link] = await Promise.all([
    loadAgentFunnelDetail(db, actor, params.listingId),
    loadAgencyListingLink(db, actor.clientId),
  ]);
  if (!data) notFound();
  return (
    <SalesLayout breadcrumb="Sales / FUNNELS" pageTitle={data.listing.heading} hideShellHeader hideShellSidebar contentFlush>
      <SalesAppShell {...shell} breadcrumb="Sales / Funnels" title={data.listing.heading} description="Your link, results and leads for this property.">
        <FunnelDetail
          baseUrl={link.baseUrl}
          onAgencySite={link.onAgencySite}
          me={me}
          agencyName={data.agencyName}
          listing={data.listing}
          available={data.available}
          profile={data.profile}
          channels={data.channels}
          leads={data.leads}
        />
      </SalesAppShell>
    </SalesLayout>
  );
}
