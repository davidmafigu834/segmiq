import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchSalesNavBadges } from "@/lib/sales/nav-badges";
import { AppShell } from "@/components/shell/AppShell";
import { CompanyWorkspaceShell } from "@/components/dashboard/company/CompanyWorkspaceShell";
import { CompanyDashboardHeader } from "@/components/dashboard/company/CompanyDashboardHeader";
import { CompanyWorkspaceProvider } from "@/components/company/CompanyWorkspaceContext";
import { loadWorkspacePlanBadge } from "@/lib/billing/workspace-plan";
import { getTerminology, isRealEstate, normalizeBusinessType } from "@/lib/terminology";
import { isSalesWorkflowPreset } from "@/lib/sales/solar-workflow/types";

export async function ClientManagerLayout({
  children,
  breadcrumbPage,
  breadcrumbOverride,
  pageTitle,
  actions,
  hideShellHeader = false,
  hideShellSidebar = false,
  contentFlush,
  /** Wrap content in the premium company workspace (sidebar, dot-wave canvas, mobile chrome). */
  workspaceShell = false,
  immersive = false,
  /** When agency admin previews a client, pass that client id for sidebar brand + breadcrumb data. */
  navClientId,
  workspaceTitle,
  workspaceDescription,
  workspaceNote,
  workspaceTitleActions,
  workspaceCanAddLead = false,
}: {
  children: React.ReactNode;
  breadcrumbPage?: string;
  breadcrumbOverride?: string | null;
  pageTitle: string;
  actions?: React.ReactNode;
  hideShellHeader?: boolean;
  hideShellSidebar?: boolean;
  contentFlush?: boolean;
  workspaceShell?: boolean;
  immersive?: boolean;
  navClientId?: string | null;
  /** Company dashboard title block (same chrome as Team / Leads). */
  workspaceTitle?: string;
  workspaceDescription?: string;
  /** Muted context line under the description. Not a second title. */
  workspaceNote?: string;
  /** Secondary actions beside the title. The shell does not repeat the title in the page body. */
  workspaceTitleActions?: React.ReactNode;
  workspaceCanAddLead?: boolean;
}) {
  const session = await getServerSession(authOptions);
  const supabase = createAdminClient();
  let unread = 0;
  if (session?.userId) {
    const { count } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", session.userId)
      .eq("read", false);
    unread = count ?? 0;
  }

  const cid = navClientId ?? session?.clientId ?? null;
  let clientName: string | null = null;
  let logoUrl: string | null = null;
  let businessType: string = "trades";
  let solarWorkflow = false;
  let marketingWorkflow = false;
  if (cid) {
    const { data: c } = await supabase
      .from("clients")
      .select("name, logo_url, business_type, sales_workflow_preset")
      .eq("id", cid)
      .maybeSingle();
    clientName = (c?.name as string) ?? null;
    logoUrl = (c?.logo_url as string | null) ?? null;
    businessType = (c?.business_type as string) ?? "trades";
    const preset = (c as { sales_workflow_preset?: string | null } | null)?.sales_workflow_preset;
    solarWorkflow = isSalesWorkflowPreset(preset) && preset === "SOLAR_INSTALLATION";
    marketingWorkflow = isSalesWorkflowPreset(preset) && preset === "MARKETING_AGENCY";
  }

    const breadcrumb =
    breadcrumbOverride ??
    (breadcrumbPage
      ? `COMPANY / ${breadcrumbPage}`
      : clientName
        ? `COMPANY / ${clientName}`
        : "COMPANY");

  const isRE = isRealEstate(businessType);
  const terms = getTerminology(businessType);

  const resolvedHideHeader = workspaceShell || hideShellHeader;
  const resolvedHideSidebar = workspaceShell || hideShellSidebar;
  const resolvedContentFlush = contentFlush ?? (workspaceShell || resolvedHideSidebar);

  let avatarUrl: string | null = null;
  let whatsappBadge = 0;

  if (workspaceShell && session?.userId && cid) {
    const [userRes, navBadges] = await Promise.all([
      supabase.from("users").select("avatar_url").eq("id", session.userId).maybeSingle(),
      fetchSalesNavBadges(session.userId, cid),
    ]);
    avatarUrl = (userRes.data?.avatar_url as string | null) ?? null;
    whatsappBadge =
      (navBadges.hotLeads || 0) + (navBadges.needsReply || 0) + (navBadges.followUpDue || 0);
  }

  const primaryNav = isRE
    ? [
        { href: "/client/dashboard", label: "Overview", icon: "home" as const },
        { href: "/client/leads", label: terms.lead.plural, icon: "users" as const },
        { href: "/client/leads/pipeline", label: "Pipeline", icon: "bar-chart-3" as const },
        { href: "/client/offers", label: "Offers", icon: "file-text" as const },
        { href: "/client/viewings", label: terms.siteVisit.plural, icon: "calendar" as const },
        { href: "/client/inbox", label: "WhatsApp", icon: "inbox" as const },
        { href: "/client/listings", label: "Listings", icon: "building2" as const },
        { href: "/client/developments", label: "Developments", icon: "building2" as const },
        { href: "/client/team", label: terms.salesperson.plural, icon: "users" as const },
        { href: "/client/calendar", label: "Calendar", icon: "calendar" as const },
        { href: "/client/feedback", label: "Feedback", icon: "file-text" as const },
        { href: "/client/marketing", label: "Marketing", icon: "megaphone" as const },
        { href: "/client/reports", label: "Reports", icon: "bar-chart-3" as const },
        { href: "/client/billing", label: "Billing", icon: "receipt" as const },
      ]
    : [
        { href: "/client/dashboard", label: "Dashboard", icon: "home" as const },
        { href: "/client/team", label: "Team", icon: "users" as const },
        { href: "/client/leads/pipeline", label: "Pipeline", icon: "bar-chart-3" as const },
        { href: "/client/leads", label: "Leads", icon: "users" as const },
        { href: "/client/inbox", label: "WhatsApp Sales Hub", icon: "inbox" as const },
        { href: "/client/quotations", label: "Quotations", icon: "file-text" as const },
        ...(solarWorkflow
          ? [
              { href: "/client/projects", label: "Projects", icon: "workflow" as const },
              { href: "/client/work", label: "My work", icon: "workflow" as const },
            ]
          : []),
        { href: "/client/calendar", label: "Calendar", icon: "calendar" as const },
        { href: "/client/customers", label: "Customers", icon: "users" as const },
        { href: "/client/event-capture", label: "Event Capture", icon: "calendar" as const },
        { href: "/client/marketing", label: "Marketing", icon: "megaphone" as const },
        { href: "/client/reports", label: "Reports", icon: "bar-chart-3" as const },
        { href: "/client/ai", label: "Intelligence", icon: "file-text" as const },
        { href: "/client/billing", label: "Billing", icon: "receipt" as const },
        ...(session?.alsoSells
          ? [{ href: "/sales/dashboard", label: "My sales", icon: "phone" as const }]
          : []),
      ];

  const navGroups = isRE
    ? undefined
    : [
        {
          label: "Sales",
          items: primaryNav.filter((item) =>
            ["/client/leads/pipeline", "/client/leads", "/client/inbox", "/client/quotations"].includes(item.href)
          ),
        },
        ...(solarWorkflow
          ? [
              {
                label: "Delivery",
                items: primaryNav.filter((item) => ["/client/projects", "/client/work"].includes(item.href)),
              },
            ]
          : []),
        {
          label: "Customers",
          items: primaryNav.filter((item) => item.href === "/client/customers"),
        },
        {
          label: "Company",
          items: primaryNav.filter((item) =>
            ["/client/dashboard", "/client/team", "/client/calendar", "/client/event-capture", "/client/marketing", "/client/reports", "/client/ai", "/client/billing", "/sales/dashboard"].includes(item.href)
          ),
        },
      ];

  const secondaryNav = [
    { href: "/upload", label: "Upload Photos", icon: "camera" as const },
    { href: "/client/settings/company", label: "Company", icon: "building2" as const },
    { href: "/client/settings", label: "Settings", icon: "settings" as const },
  ];

  const planBadge = await loadWorkspacePlanBadge(session?.clientId ?? navClientId ?? null);
  const pageContent = workspaceShell ? (
    <CompanyWorkspaceProvider businessType={normalizeBusinessType(businessType)} solarWorkflow={solarWorkflow} marketingWorkflow={marketingWorkflow} clientId={session?.clientId ?? navClientId ?? null} userId={session?.userId ?? null} planBadge={planBadge}>
      <CompanyWorkspaceShell
      companyName={clientName ?? undefined}
      companyLogoUrl={logoUrl}
      userName={session?.user?.name ?? "User"}
      avatarUrl={avatarUrl}
      unreadNotifications={unread}
      notificationRole={session?.role ?? "CLIENT_MANAGER"}
      whatsappBadge={whatsappBadge}
      immersive={immersive}
      solarWorkflow={solarWorkflow}
      marketingWorkflow={marketingWorkflow}
    >
      {workspaceTitle ? (
        <CompanyDashboardHeader
          unreadNotifications={unread}
          notificationRole={session?.role ?? "CLIENT_MANAGER"}
          userName={session?.user?.name ?? "User"}
          avatarUrl={avatarUrl}
          canAddLead={workspaceCanAddLead}
          breadcrumb={`Company / ${workspaceTitle}`}
          title={workspaceTitle}
          description={workspaceDescription}
          note={workspaceNote}
          titleActions={workspaceTitleActions}
          primaryAction={null}
        />
      ) : null}
      {children}
    </CompanyWorkspaceShell>
    </CompanyWorkspaceProvider>
  ) : (
    children
  );

  return (
    <AppShell
      homeHref="/client/dashboard"
      roleLabel="Company"
      primaryNav={primaryNav}
      secondaryNav={secondaryNav}
      navGroups={navGroups}
      userName={session?.user?.name ?? "User"}
      userRoleLabel="Company Manager"
      breadcrumb={breadcrumb}
      pageTitle={pageTitle}
      actions={actions}
      unreadNotifications={unread}
      notificationRole={session?.role ?? "CLIENT_MANAGER"}
      sidebarBrand={clientName ? { name: clientName, logoUrl } : null}
      hideHeader={resolvedHideHeader}
      hideSidebar={resolvedHideSidebar}
      contentFlush={resolvedContentFlush}
      profileHref="/client/settings/profile"
    >
      {pageContent}
    </AppShell>
  );
}
