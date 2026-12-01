import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { createAdminClient } from "@/lib/supabase/admin";
import { SalesLayout } from "@/components/layouts/SalesLayout";
import { SalesAppShell } from "@/components/sales/shell/SalesAppShell";
import { ListingWorkList } from "@/components/real-estate/listings/ListingWorkList";
import { ManualPropertyButton } from "@/components/real-estate/properties/ManualPropertyButton";
import { RePageHeader } from "@/components/real-estate/ui";
import Link from "next/link";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { shouldRedirectFromRealEstateRoute } from "@/lib/real-estate/gating";

export const dynamic = "force-dynamic";

export default async function SalesListingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.userId || !canActAsSalesperson(session) || !session.clientId) {
    redirect("/login");
  }

  const supabase = createAdminClient();
  const { data: client } = await supabase
    .from("clients")
    .select("business_type")
    .eq("id", session.clientId)
    .maybeSingle();
  if (shouldRedirectFromRealEstateRoute(client?.business_type)) {
    redirect("/sales/dashboard");
  }

  const shell = await loadSalesShellProps(session);

  return (
    <SalesLayout
      breadcrumb="Sales / PROPERTIES"
      pageTitle="Properties"
      hideShellHeader
      hideShellSidebar
      contentFlush
    >
      <SalesAppShell
        {...shell}
        breadcrumb="Sales / Properties"
        title="Properties"
        toolbar
        showQuickActions={false}
      >
        <div className="space-y-5">
          <RePageHeader
            mobileTitle
            title="Properties"
            description="In preparation, on the market, and under offer."
            actions={
              <>
                <Link href="/sales/mandates" className="re-focus inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text">
                  + New seller form
                </Link>
                <ManualPropertyButton clientId={session.clientId} label="+ Add a property" />
              </>
            }
          />
          <ListingWorkList clientId={session.clientId} surface="sales" />
        </div>
      </SalesAppShell>
    </SalesLayout>
  );
}
