import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCompanyPipelinePageData } from "@/lib/sales/get-company-pipeline-page-data";
import { fetchSalesNavBadges } from "@/lib/sales/nav-badges";
import { ClientManagerLayout } from "@/components/layouts/ClientManagerLayout";
import { CompanyPipelinePage } from "@/components/dashboard/company/pipeline/CompanyPipelinePage";
import Link from "next/link";
import { SolarSalesBoard } from "@/components/sales/solar/SolarSalesBoard";
import {
  SOLAR_SALES_PAGE_DESCRIPTION,
  SOLAR_SALES_PAGE_NOTE,
} from "@/components/sales/solar/SolarWorkflowNavigator";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import { CompanyPipelinePageSkeleton } from "@/components/dashboard/company/pipeline/CompanyPipelinePageSkeleton";
import { RealEstatePipelineBoard } from "@/components/real-estate/RealEstatePipelineBoard";
import { getRealEstatePipelineData } from "@/lib/sales/get-real-estate-pipeline-data";
import { isRealEstate } from "@/lib/terminology";

export const dynamic = "force-dynamic";

export default async function ClientPipelinePage({
  searchParams,
}: {
  searchParams: { clientId?: string };
}) {
  const session = await getOperationalSession();
  if (!session?.userId) redirect("/login");

  const role = session.role;
  const previewClientId = searchParams.clientId;

  if (role === "SUPER_ADMIN") {
    if (!previewClientId && !session.clientId) redirect("/dashboard");
  } else if (role === "CLIENT_MANAGER") {
    if (!session.clientId) redirect("/login");
  } else {
    redirect("/sales/pipeline");
  }

  const clientId =
    role === "SUPER_ADMIN" ? previewClientId || session.clientId! : session.clientId!;

  if (session.demoGuest) {
    const [data, navBadges] = await Promise.all([
      getCompanyPipelinePageData({
        clientId,
        actor: {
          userId: session.userId,
          role: session.role,
          clientId: session.clientId,
          alsoSells: Boolean(session.alsoSells),
        },
      }),
      fetchSalesNavBadges(session.userId, clientId),
    ]);
    const whatsappBadge =
      (navBadges.hotLeads || 0) + (navBadges.needsReply || 0) + (navBadges.followUpDue || 0);
    return (
      <ClientManagerLayout
        breadcrumbPage="PIPELINE"
        pageTitle="Pipeline"
        hideShellHeader
        hideShellSidebar
        navClientId={clientId}
      >
        <Suspense fallback={<CompanyPipelinePageSkeleton />}>
          <CompanyPipelinePage
            data={data}
            unreadNotifications={0}
            notificationRole={session.role}
            userName={session.user?.name ?? "User"}
            avatarUrl={null}
            companyLogoUrl={null}
            whatsappBadge={whatsappBadge}
          />
        </Suspense>
      </ClientManagerLayout>
    );
  }

  const supabase = createAdminClient();
  const { data: clientMeta } = await supabase
    .from("clients")
    .select("name, logo_url, business_type")
    .eq("id", clientId)
    .maybeSingle();

  if (isRealEstate(clientMeta?.business_type)) {
    const [reData, unreadRes, userRes, navBadges] = await Promise.all([
      getRealEstatePipelineData({ clientId }),
      session.userId
        ? supabase
            .from("notifications")
            .select("*", { count: "exact", head: true })
            .eq("user_id", session.userId)
            .eq("read", false)
        : Promise.resolve({ count: 0 }),
      session.userId
        ? supabase.from("users").select("avatar_url").eq("id", session.userId).maybeSingle()
        : Promise.resolve({ data: null }),
      session.userId
        ? fetchSalesNavBadges(session.userId, clientId)
        : Promise.resolve({
            hotLeads: 0,
            needsReply: 0,
            followUpDue: 0,
            followUpsToday: 0,
            callNow: 0,
          }),
    ]);
    const whatsappBadge =
      (navBadges.hotLeads || 0) + (navBadges.needsReply || 0) + (navBadges.followUpDue || 0);
    return (
      <ClientManagerLayout
        breadcrumbPage="PIPELINE"
        pageTitle="Pipeline"
        hideShellHeader
        hideShellSidebar
        navClientId={clientId}
      >
        <RealEstatePipelineBoard
          data={reData}
          clientId={clientId}
          clientName={(clientMeta?.name as string) ?? "Company"}
          unreadNotifications={unreadRes.count ?? 0}
          notificationRole={session.role}
          userName={session.user?.name ?? "User"}
          avatarUrl={(userRes.data as { avatar_url?: string | null } | null)?.avatar_url ?? null}
          companyLogoUrl={(clientMeta?.logo_url as string | null) ?? null}
          whatsappBadge={whatsappBadge}
        />
      </ClientManagerLayout>
    );
  }

  if ((await readSalesWorkflowPreset(clientId)) === "SOLAR_INSTALLATION") {
    return (
      <ClientManagerLayout
        breadcrumbPage="PIPELINE"
        pageTitle="Solar Pipeline"
        navClientId={clientId}
        workspaceShell
        workspaceTitle="Solar Pipeline"
        workspaceDescription={SOLAR_SALES_PAGE_DESCRIPTION}
        workspaceNote={SOLAR_SALES_PAGE_NOTE}
        workspaceTitleActions={
          <Link
            href="/client/settings/company/sales-workflow"
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-sales-text-secondary hover:text-sales-text-primary"
          >
            Workflow settings
          </Link>
        }
      >
        <SolarSalesBoard
          scope="team"
          quotesHref="/sales/quotes"
          visitHref="/client/site-visits"
          projectsHref="/client/projects"
        />
      </ClientManagerLayout>
    );
  }

  const [data, unreadRes, userRes, clientRes, navBadges] = await Promise.all([
    getCompanyPipelinePageData({
      clientId,
      actor: {
        userId: session.userId,
        role: session.role,
        clientId: session.clientId,
        alsoSells: Boolean(session.alsoSells),
      },
    }),
    session.userId
      ? supabase
          .from("notifications")
          .select("*", { count: "exact", head: true })
          .eq("user_id", session.userId)
          .eq("read", false)
      : Promise.resolve({ count: 0 }),
    session.userId
      ? supabase.from("users").select("avatar_url").eq("id", session.userId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("clients").select("logo_url").eq("id", clientId).maybeSingle(),
    session.userId
      ? fetchSalesNavBadges(session.userId, clientId)
      : Promise.resolve({
          hotLeads: 0,
          needsReply: 0,
          followUpDue: 0,
          followUpsToday: 0,
          callNow: 0,
        }),
  ]);

  const whatsappBadge =
    (navBadges.hotLeads || 0) + (navBadges.needsReply || 0) + (navBadges.followUpDue || 0);
  const marketing = (await readSalesWorkflowPreset(clientId)) === "MARKETING_AGENCY";
  const pipelineData = marketing
    ? {
        ...data,
        rows: data.rows.map((row) => ({
          ...row,
          stageLabel: MARKETING_DEAL_STAGE_LABEL[row.stage] ?? row.stageLabel,
        })),
      }
    : data;

  return (
    <ClientManagerLayout
      breadcrumbPage="PIPELINE"
      pageTitle={marketing ? "Deals" : "Pipeline"}
      hideShellHeader
      hideShellSidebar
      navClientId={clientId}
    >
      <Suspense fallback={<CompanyPipelinePageSkeleton />}>
        <CompanyPipelinePage
          data={pipelineData}
          unreadNotifications={unreadRes.count ?? 0}
          notificationRole={session.role}
          userName={session.user?.name ?? "User"}
          avatarUrl={(userRes.data as { avatar_url?: string | null } | null)?.avatar_url ?? null}
          companyLogoUrl={(clientRes.data as { logo_url?: string | null } | null)?.logo_url ?? null}
          whatsappBadge={whatsappBadge}
        />
      </Suspense>
    </ClientManagerLayout>
  );
}
