"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { CompanySidebar } from "@/components/company/navigation/CompanySidebar";
import { CompanyMobileTopBar } from "@/components/company/navigation/CompanyMobileTopBar";
import { CompanyBottomNav } from "@/components/company/navigation/CompanyBottomNav";
import { SegmiQDotWave } from "@/components/dashboard/company/SegmiQDotWave";
import { DemoWorkspaceChip } from "@/components/demo/DemoWorkspaceChip";
import { useCompanySidebarCollapsed } from "@/lib/sales/navigation/use-company-sidebar-collapsed";
import { PresenceHeartbeat } from "@/components/sales/PresenceHeartbeat";
import { ImportantMessagesProvider, ImportantMessagesTrigger } from "@/components/important-messages/ImportantMessagesDock";
import { CompanyWorkspaceProvider, useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { RealEstateTopBar } from "@/components/real-estate/navigation/RealEstateTopBar";
import { RealEstateWorkspaceLinks } from "@/components/real-estate/navigation/RealEstateWorkspaceLinks";
import { isRealEstate, normalizeBusinessType, type BusinessType } from "@/lib/terminology";
import type { UserRole } from "@/types";

export function CompanyWorkspaceShell({
  children,
  companyName,
  companyLogoUrl,
  userName,
  avatarUrl,
  unreadNotifications,
  notificationRole,
  whatsappBadge = 0,
  immersive = false,
  hideMobileChrome = false,
  preferCollapsedSidebar = false,
  businessType,
  solarWorkflow,
}: {
  children: ReactNode;
  companyName?: string;
  companyLogoUrl?: string | null;
  userName: string;
  avatarUrl?: string | null;
  unreadNotifications: number;
  notificationRole: UserRole;
  whatsappBadge?: number;
  /** Full-height workspaces manage their own inner padding and scrolling. */
  immersive?: boolean;
  /** Used by single-pane mobile workspaces while a detail pane is open. */
  hideMobileChrome?: boolean;
  /** Workspace routes may prefer the compact sidebar only when no user preference exists yet. */
  preferCollapsedSidebar?: boolean;
  businessType?: BusinessType | string | null;
  solarWorkflow?: boolean;
}) {
  const parentWorkspace = useCompanyWorkspace();
  const resolvedSolarWorkflow = solarWorkflow ?? parentWorkspace.solarWorkflow;
  const { collapsed, toggleCollapsed, width } = useCompanySidebarCollapsed({
    preferCollapsedOnFirstVisit: preferCollapsedSidebar,
  });
  const realEstateShell = isRealEstate(businessType ?? parentWorkspace.businessType);
  const sidebarWidth = realEstateShell ? 272 : width;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const shell = (
    <ImportantMessagesProvider>
    <div
      className="sales-dashboard-premium dashboard-shell flex h-full max-h-[100dvh] min-h-0 flex-col overflow-hidden bg-sales-bg text-sales-text-primary"
      data-sidebar-collapsed={collapsed ? "true" : "false"}
      data-hide-mobile-nav={hideMobileChrome ? "true" : "false"}
      data-re-workspace={realEstateShell ? "true" : undefined}
      style={{ ["--sales-sidebar-current-width" as string]: `${sidebarWidth}px` } as CSSProperties}
    >
      <PresenceHeartbeat />
      <div className="contents">
        <CompanySidebar
          companyName={companyName}
          companyLogoUrl={companyLogoUrl}
          userName={userName}
          userRoleLabel="Company Manager"
          avatarUrl={avatarUrl}
          whatsappBadge={whatsappBadge}
          collapsed={realEstateShell ? false : collapsed}
          onToggleCollapsed={toggleCollapsed}
          mobileOpen={realEstateShell && mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          unreadNotifications={unreadNotifications}
          notificationRole={notificationRole}
        />
      </div>

      {!hideMobileChrome && !realEstateShell ? (
        <CompanyMobileTopBar
          userName={userName}
          userRoleLabel="Company Manager"
          avatarUrl={avatarUrl}
          unreadNotifications={unreadNotifications}
          notificationRole={notificationRole}
          onOpenMenu={() => setMobileNavOpen(true)}
        />
      ) : null}

      <div className="dashboard-canvas min-h-0 min-w-0 flex-1 transition-[padding] duration-200 ease-out layout:pl-[var(--sales-sidebar-current-width)]">
        {realEstateShell ? (
          <RealEstateTopBar
            scope="manager"
            unreadNotifications={unreadNotifications}
            notificationRole={notificationRole}
          />
        ) : null}
        <div
          className={
            immersive
              ? "relative flex h-full min-h-0 min-w-0 w-full max-w-none flex-1 flex-col overflow-hidden sales-mobile-scroll"
              : "relative min-h-0 min-w-0 w-full max-w-none flex-1 overflow-y-auto overscroll-contain sales-mobile-scroll px-4 pb-4 pt-3 sm:px-6 layout:px-8 layout:py-6"
          }
        >
          <SegmiQDotWave />
          <div className="relative z-20 mb-2 layout:hidden">
            <DemoWorkspaceChip />
          </div>
          <div className="pointer-events-none absolute right-4 top-3 z-20 hidden layout:block">
            <div className="pointer-events-auto">
              <DemoWorkspaceChip />
            </div>
          </div>
          <div className={immersive ? "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" : "relative space-y-3 layout:space-y-3"}>
            {isRealEstate(businessType ?? parentWorkspace.businessType) && !immersive ? (
              <RealEstateWorkspaceLinks scope="manager" />
            ) : null}
            {children}
          </div>
        </div>
      </div>

      {!hideMobileChrome ? <ImportantMessagesTrigger floating /> : null}
      {!hideMobileChrome ? (
        <CompanyBottomNav
          whatsappBadge={whatsappBadge}
          onOpenMenu={realEstateShell ? () => setMobileNavOpen(true) : undefined}
          menuOpen={mobileNavOpen}
        />
      ) : null}
    </div>
    </ImportantMessagesProvider>
  );

  if (businessType == null) return shell;
  return (
    <CompanyWorkspaceProvider businessType={normalizeBusinessType(businessType)} solarWorkflow={resolvedSolarWorkflow} clientId={parentWorkspace.clientId} userId={parentWorkspace.userId} planBadge={parentWorkspace.planBadge}>
      {shell}
    </CompanyWorkspaceProvider>
  );
}
