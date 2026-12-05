import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCompanyCustomersPageData } from "@/lib/sales/get-company-customers-page-data";
import { fetchSalesNavBadges } from "@/lib/sales/nav-badges";
import { ClientManagerLayout } from "@/components/layouts/ClientManagerLayout";
import { CompanyCustomersPage } from "@/components/dashboard/company/customers/CompanyCustomersPage";
import { MarketingRegister, type MarketingRow } from "@/components/sales/marketing/MarketingScreens";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import { CompanyCustomersPageSkeleton } from "@/components/dashboard/company/customers/CompanyCustomersPageSkeleton";

export const dynamic = "force-dynamic";

export type CustomersPresentation = {
  title: string;
  breadcrumbPage: string;
  breadcrumb: string;
  description: string;
  tab?: "companies";
  wonOnly?: boolean;
};

export default async function ClientCustomersPage({
  searchParams,
  presentation,
}: {
  searchParams: { clientId?: string };
  presentation?: CustomersPresentation;
}) {
  const session = await getOperationalSession();
  if (!session?.userId) redirect("/login");

  const previewClientId = searchParams.clientId;
  if (session.role === "SUPER_ADMIN") {
    if (!previewClientId && !session.clientId) redirect("/dashboard");
  } else if (session.role === "CLIENT_MANAGER") {
    if (!session.clientId) redirect("/login");
  } else {
    redirect("/sales/customers");
  }

  const clientId =
    session.role === "SUPER_ADMIN" ? previewClientId || session.clientId! : session.clientId!;
  const supabase = session.demoGuest ? null : createAdminClient();
  const [data, unreadRes, userRes, clientRes, navBadges] = await Promise.all([
    getCompanyCustomersPageData({ clientId }),
    supabase
      ? supabase
          .from("notifications")
          .select("*", { count: "exact", head: true })
          .eq("user_id", session.userId)
          .eq("read", false)
      : Promise.resolve({ count: 0 }),
    supabase
      ? supabase.from("users").select("avatar_url").eq("id", session.userId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      ? supabase.from("clients").select("logo_url").eq("id", clientId).maybeSingle()
      : Promise.resolve({ data: null }),
    fetchSalesNavBadges(session.userId, clientId),
  ]);
  const whatsappBadge =
    (navBadges.hotLeads || 0) +
    (navBadges.needsReply || 0) +
    (navBadges.followUpDue || 0);
  const pageData = presentation?.wonOnly
    ? { ...data, rows: data.rows.filter((row) => row.wonDeals > 0) }
    : data;
  const marketing = (await readSalesWorkflowPreset(clientId)) === "MARKETING_AGENCY";

  if (marketing) {
    const source = presentation?.tab === "companies"
      ? pageData.rows.filter((row) => row.customerType === "company")
      : presentation?.wonOnly
        ? pageData.rows
        : pageData.rows.filter((row) => row.wonDeals > 0 || row.activeDeals > 0);
    const rows: MarketingRow[] = source.map((row) => ({
      id: row.id,
      title: row.name,
      meta: [row.primaryContactName, row.location].filter(Boolean).join(" · ") || "No contact",
      stage: row.wonDeals > 0 ? "Client" : row.activeDeals > 0 ? "Open deal" : row.customerTypeLabel,
      values: [row.industry || "—", row.customerValueLabel || "—"],
      queues: ["all"],
    }));
    const title = presentation?.title ?? "Clients";
    return (
      <ClientManagerLayout breadcrumbPage={presentation?.breadcrumbPage ?? "CLIENTS"} pageTitle={title} hideShellHeader hideShellSidebar navClientId={clientId}>
        <MarketingRegister
          kicker="Accounts"
          title={title}
          detail={presentation?.description ?? "Companies with a won deal, and the ones still in an open deal."}
          columns={["Company", "Status", "Industry", "Value"]}
          rows={rows}
          views={[{ id: "all", label: "All" }]}
          searchPlaceholder="Search company or person"
          noun="record"
          emptyTitle="Nothing here yet."
          emptyDetail="Records appear when a company or a won deal is on the desk."
        />
      </ClientManagerLayout>
    );
  }

  return (
    <ClientManagerLayout
      breadcrumbPage={presentation?.breadcrumbPage ?? "CUSTOMERS"}
      pageTitle={presentation?.title ?? "Customers"}
      hideShellHeader
      hideShellSidebar
      navClientId={clientId}
    >
      <Suspense fallback={<CompanyCustomersPageSkeleton />}>
        <CompanyCustomersPage
          data={pageData}
          unreadNotifications={unreadRes.count ?? 0}
          notificationRole={session.role}
          userName={session.user?.name ?? "User"}
          avatarUrl={(userRes.data as { avatar_url?: string | null } | null)?.avatar_url ?? null}
          companyLogoUrl={(clientRes.data as { logo_url?: string | null } | null)?.logo_url ?? null}
          whatsappBadge={whatsappBadge}
          forcedTab={presentation?.tab}
          heading={presentation ? { breadcrumb: presentation.breadcrumb, title: presentation.title, description: presentation.description } : undefined}
        />
      </Suspense>
    </ClientManagerLayout>
  );
}
