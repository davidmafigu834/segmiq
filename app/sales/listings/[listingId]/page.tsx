import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { createAdminClient } from "@/lib/supabase/admin";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { ListingDetailView } from "@/components/real-estate/ListingDetailView";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { shouldRedirectFromRealEstateRoute } from "@/lib/real-estate/gating";
import { canApproveListings } from "@/lib/real-estate/listings";

export const dynamic = "force-dynamic";

export default async function SalesListingDetailPage({ params }: { params: { listingId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.userId || !canActAsSalesperson(session) || !session.clientId) redirect("/login");
  const { data: client } = await createAdminClient().from("clients").select("business_type").eq("id", session.clientId).maybeSingle();
  if (shouldRedirectFromRealEstateRoute(client?.business_type)) redirect("/sales/dashboard");
  const shell = await loadSalesShellProps(session);
  return (
    <SalesLayout breadcrumb="Sales / PROPERTY" pageTitle="Property" hideShellHeader hideShellSidebar contentFlush>
      <SalesAppShell {...shell} breadcrumb="Sales / Properties" title="Property" description="The seller, the viewing form, and the offers on this property.">
        <ListingDetailView clientId={session.clientId} listingId={params.listingId} analyticsBase="/sales/shared-listings" surface="sales" canApprove={canApproveListings(session.role)} />
      </SalesAppShell>
    </SalesLayout>
  );
}
