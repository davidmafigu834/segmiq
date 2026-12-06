"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarDays,
  FileText,
  Phone,
  UserPlus,
} from "lucide-react";
import { BrandIcon } from "@/components/sales/ui/BrandIcon";
import { NotificationBell } from "@/components/NotificationBell";
import { DemoWorkspaceChip } from "@/components/demo/DemoWorkspaceChip";
import { GlobalSearch } from "@/components/shell/GlobalSearch";
import { SalesSidebar } from "@/components/sales/navigation/SalesSidebar";
import { SalesBreadcrumbs } from "@/components/sales/navigation/SalesBreadcrumbs";
import { SalesProfileMenu } from "@/components/sales/navigation/SalesProfileMenu";
import { SalesThemeToggle } from "@/components/sales/navigation/SalesThemeToggle";
import { SalesMobileTopBar } from "@/components/sales/navigation/SalesMobileTopBar";
import { SalesBottomNav } from "@/components/sales/navigation/SalesBottomNav";
import {
  SalesMoreSheet,
  SalesMobileQuickActionsSheet,
} from "@/components/sales/navigation/SalesMoreSheet";
import {
  SalesMobileChromeProvider,
  useSalesMobileChrome,
} from "@/components/sales/navigation/SalesMobileChromeContext";
import { useAddHubSheet } from "@/components/sales/AddToHubSheet";
import { ToastProvider } from "@/components/sales/ui/Toast";
import { GuidedCourseMount } from "@/components/sales/training/GuidedCourseMount";
import { useVisualViewportFrame } from "@/lib/shell/use-visual-viewport-frame";
import { SalesHeaderQuickActions } from "@/components/sales/navigation/SalesHeaderQuickActions";
import { PresenceHeartbeat } from "@/components/sales/PresenceHeartbeat";
import { SegmiQDotWave } from "@/components/dashboard/company/SegmiQDotWave";
import { useSalesSidebarCollapsed } from "@/lib/sales/navigation/use-sales-sidebar-collapsed";
import { cn } from "@/lib/ui/cn";
import { useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { RealEstateTopBar } from "@/components/real-estate/navigation/RealEstateTopBar";
import { SolarWorkspaceBar } from "@/components/sales/solar/SolarWorkspaceBar";
import { MarketingWorkspaceBar } from "@/components/sales/marketing/MarketingWorkspaceBar";
import { Head } from "@/components/sales/solar/desk";
import "@/components/sales/solar/solar-workspace.css";
import type { UserRole } from "@/types";

export function SalesPageHeader({
  breadcrumb,
  title,
  description,
  note,
  actions,
  titleActions,
  toolbar = false,
}: {
  breadcrumb?: string;
  title: string;
  description?: string;
  note?: string;
  actions?: ReactNode;
  titleActions?: ReactNode;
  /** Desktop breadcrumb and actions only. The page supplies its own heading. */
  toolbar?: boolean;
}) {
  return (
    <header className="sales-page-header w-full min-w-0 text-left">
      <div className="hidden items-center gap-3 layout:flex">
        {breadcrumb ? <SalesBreadcrumbs value={breadcrumb} /> : <span className="min-w-0" />}
        {actions ? (
          <div className="ml-auto flex min-w-0 shrink-0 items-center justify-end gap-2">{actions}</div>
        ) : null}
      </div>

      {toolbar ? null : <div className="min-w-0 layout:mt-3.5 layout:border-t layout:border-sales-border-subtle layout:pt-4">
        <div className="flex min-w-0 flex-col gap-3 layout:flex-row layout:items-start layout:justify-between">
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.03em] text-sales-text-primary sm:text-[24px] layout:text-[26px]">
              {title}
            </h1>
            {description ? (
              <p className="mt-1 max-w-[42rem] text-[13px] leading-snug text-sales-text-secondary sm:mt-1.5 sm:text-[14px]">
                {description}
              </p>
            ) : null}
            {note ? (
              <p className="mt-1 text-[12px] leading-snug text-sales-text-muted">{note}</p>
            ) : null}
          </div>
          {titleActions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2 layout:justify-end">{titleActions}</div>
          ) : null}
        </div>
      </div>}
    </header>
  );
}

export function SalesQuickActions({
  onAddLead,
  onLogCall,
  realEstate = false,
}: {
  onAddLead?: () => void;
  onLogCall?: () => void;
  realEstate?: boolean;
}) {
  const router = useRouter();
  const { solarWorkflow } = useCompanyWorkspace();
  const items = [
    onAddLead
      ? {
          key: "add-lead",
          label: realEstate ? "Add inquiry" : "Add lead",
          icon: <UserPlus size={16} strokeWidth={1.8} aria-hidden />,
          onSelect: onAddLead,
        }
      : null,
    onLogCall
      ? {
          key: "log-call",
          label: "Log call",
          icon: <Phone size={16} strokeWidth={1.8} aria-hidden />,
          onSelect: onLogCall,
        }
      : null,
    {
      key: "sales-hub",
      label: solarWorkflow ? "WhatsApp" : "Open Sales Hub",
      icon: <BrandIcon brand="whatsapp" size={16} />,
      onSelect: () => router.push("/sales/inbox"),
    },
    solarWorkflow || realEstate
      ? null
      : {
          key: "quotes",
          label: "View quotations",
          icon: <FileText size={16} strokeWidth={1.8} aria-hidden />,
          onSelect: () => router.push("/sales/quotes"),
        },
    realEstate
      ? {
          key: "quotes",
          label: "View listings",
          icon: <Building2 size={16} strokeWidth={1.8} aria-hidden />,
          onSelect: () => router.push("/sales/listings"),
        }
      : null,
    solarWorkflow
      ? null
      : {
          key: "calendar",
          label: "View calendar",
          icon: <CalendarDays size={16} strokeWidth={1.8} aria-hidden />,
          onSelect: () => router.push("/sales/calendar"),
        },
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <SalesHeaderQuickActions
      items={items}
      courseTarget="dashboard-quick-actions"
    />
  );
}

function SalesAppShellInner({
  children,
  userName,
  userRoleLabel = "Sales Executive",
  avatarUrl,
  unreadNotifications,
  notificationRole,
  whatsappBadge,
  tasksBadge,
  isSolo,
  assignmentMode = "direct",
  breadcrumb,
  title,
  description,
  note,
  dense = false,
  headerActions,
  titleActions,
  showDefaultHeader = true,
  toolbar = false,
  showSearch = true,
  showQuickActions = true,
  onLogCall,
  className = "",
  searchPlaceholder,
  hideMobileChrome = false,
  contentFlush = false,
  mobileFullBleed = false,
  realEstate = false,
  demoGuest = false,
}: {
  children: ReactNode;
  userName: string;
  userRoleLabel?: string;
  avatarUrl?: string | null;
  unreadNotifications: number;
  notificationRole: UserRole;
  whatsappBadge: number;
  tasksBadge: number;
  isSolo: boolean;
  assignmentMode?: "direct" | "pool" | "round_robin";
  breadcrumb?: string;
  title?: string;
  description?: string;
  note?: string;
  dense?: boolean;
  headerActions?: ReactNode;
  titleActions?: ReactNode;
  showDefaultHeader?: boolean;
  /** Breadcrumb row only. The page draws its own title. */
  toolbar?: boolean;
  showSearch?: boolean;
  showQuickActions?: boolean;
  onLogCall?: () => void;
  className?: string;
  searchPlaceholder?: string;
  hideMobileChrome?: boolean;
  /** Full-height workspace (WhatsApp hub) — no page padding, column flex scroll */
  contentFlush?: boolean;
  /** Below the mobile shell breakpoint, drop the centered page column. */
  mobileFullBleed?: boolean;
  realEstate?: boolean;
  /** Guest demonstrations do not call live search, notifications, or quick actions. */
  demoGuest?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const shellRef = useRef<HTMLDivElement>(null);
  useVisualViewportFrame(shellRef);
  const { collapsed, toggleCollapsed, width } = useSalesSidebarCollapsed();
  const { openAddHubSheet, addHubSheetProps } = useAddHubSheet();
  const { hubSheet } = addHubSheetProps(assignmentMode);
  const { quickActionsOpen, setQuickActionsOpen, hideBottomNav } = useSalesMobileChrome();
  const workspace = useCompanyWorkspace();
  const realEstateWorkspace = realEstate || workspace.isRealEstate;
  const solarWorkspace = Boolean(workspace.solarWorkflow) && !realEstateWorkspace;
  const marketingWorkspace = Boolean(workspace.marketingWorkflow) && !realEstateWorkspace;
  const studioWorkspace = realEstateWorkspace || solarWorkspace || marketingWorkspace;
  const sidebarWidth = studioWorkspace ? 272 : width;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("sales-main-content")?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  const desktopActions = (
    <>
      {showSearch && !demoGuest ? (
        <div className="sd-search-wrap hidden min-w-0 shrink layout:inline-flex">
          <GlobalSearch role={notificationRole} placeholder={searchPlaceholder} />
        </div>
      ) : null}
      {headerActions}
      <div className="hidden shrink-0 items-center gap-2 layout:flex">
        <div className="flex items-center gap-1">
          <DemoWorkspaceChip />
          {demoGuest ? null : <NotificationBell initialUnread={unreadNotifications} role={notificationRole} />}
          <SalesThemeToggle />
        </div>
        {showQuickActions && !demoGuest ? (
          <SalesQuickActions onAddLead={solarWorkspace || marketingWorkspace ? () => router.push("/sales/leads?add=1") : openAddHubSheet} onLogCall={onLogCall} realEstate={realEstate} />
        ) : null}
        <SalesProfileMenu
          userName={userName}
          userRoleLabel={userRoleLabel}
          avatarUrl={avatarUrl}
          compact
        />
      </div>
    </>
  );

  return (
    <div
      ref={shellRef}
      className={cn(
        "sales-dashboard-premium dashboard-shell flex h-[100dvh] max-h-[100dvh] min-h-0 w-full min-w-0 max-w-[100vw] flex-col overflow-hidden bg-sales-bg text-sales-text-primary",
        (solarWorkspace || marketingWorkspace) && "solar-workspace",
        className
      )}
      data-sidebar-collapsed={collapsed ? "true" : "false"}
      data-hide-mobile-nav={hideBottomNav ? "true" : "false"}
      data-content-flush={contentFlush ? "true" : "false"}
      data-mobile-full-bleed={mobileFullBleed || studioWorkspace ? "true" : "false"}
      data-sales-portal="true"
      data-re-workspace={realEstateWorkspace ? "true" : undefined}
      style={{ ["--sales-sidebar-current-width" as string]: `${sidebarWidth}px` } as CSSProperties}
    >
      <a
        href="#sales-main-content"
        className="fixed left-3 top-3 z-[1000] -translate-y-20 rounded-[8px] bg-sales-brand px-4 py-2 text-[13px] font-semibold text-sales-brand-text shadow-sales-raised transition-transform focus:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sales-brand focus-visible:ring-offset-2"
      >
        Skip to main content
      </a>
      <PresenceHeartbeat />
      <div className="contents">
        <SalesSidebar
          userName={userName}
          userRoleLabel={userRoleLabel}
          avatarUrl={avatarUrl}
          isSolo={isSolo}
          whatsappBadge={whatsappBadge}
          tasksBadge={tasksBadge}
          collapsed={studioWorkspace ? false : collapsed}
          onToggleCollapsed={toggleCollapsed}
          mobileOpen={studioWorkspace && mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          unreadNotifications={unreadNotifications}
          notificationRole={notificationRole}
        />
      </div>

      {!hideMobileChrome && !hideBottomNav && !studioWorkspace ? (
        <SalesMobileTopBar
          isSolo={isSolo}
          userName={userName}
          userRoleLabel={userRoleLabel}
          avatarUrl={avatarUrl}
          unreadNotifications={unreadNotifications}
          notificationRole={notificationRole}
          demoGuest={demoGuest}
          onOpenMenu={() => setMobileNavOpen(true)}
        />
      ) : null}

      <div className="dashboard-canvas flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden transition-[padding] duration-200 ease-out layout:pl-[var(--sales-sidebar-current-width)]">
        {realEstateWorkspace ? (
          <RealEstateTopBar
            scope="agent"
            unreadNotifications={unreadNotifications}
            notificationRole={notificationRole}
          />
        ) : solarWorkspace ? (
          <SolarWorkspaceBar
            name={userName}
            unreadNotifications={unreadNotifications}
            notificationRole={notificationRole}
          />
        ) : marketingWorkspace ? (
          <MarketingWorkspaceBar
            unreadNotifications={unreadNotifications}
            notificationRole={notificationRole}
          />
        ) : null}
        <main
          id="sales-main-content"
          tabIndex={-1}
          className={cn(
            "focus:outline-none",
            contentFlush
              ? "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden sales-mobile-scroll"
              : "sales-page-content relative min-h-0 min-w-0 flex-1 w-full max-w-none overflow-y-auto overscroll-contain sales-mobile-scroll",
            !contentFlush && dense && "sales-page-content--dense"
          )}
        >
          {solarWorkspace || marketingWorkspace ? null : <SegmiQDotWave />}
          <div
            className={
              contentFlush
                ? "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
                : dense
                  ? "sales-page-stack relative space-y-3"
                  : "sales-page-stack relative space-y-4 layout:space-y-5"
            }
          >
            {solarWorkspace && showDefaultHeader && title ? (
              <Head kicker="Solar installation" title={title} detail={description ?? ""} />
            ) : showDefaultHeader && (toolbar || title) && !realEstateWorkspace && !marketingWorkspace ? (
              <SalesPageHeader
                breadcrumb={breadcrumb}
                title={title ?? ""}
                description={description}
                note={note}
                actions={desktopActions}
                titleActions={titleActions}
                toolbar={toolbar}
              />
            ) : null}
            {children}
          </div>
        </main>
      </div>

      {!hideMobileChrome ? (
        <>
          <SalesBottomNav
            isSolo={isSolo}
            whatsappBadge={whatsappBadge}
            tasksBadge={tasksBadge}
            onOpenMenu={studioWorkspace ? () => setMobileNavOpen(true) : undefined}
            menuOpen={mobileNavOpen}
          />
          <SalesMoreSheet
            isSolo={isSolo}
            onQuickActions={() => setQuickActionsOpen(true)}
          />
          <SalesMobileQuickActionsSheet
            open={quickActionsOpen}
            onClose={() => setQuickActionsOpen(false)}
            onAddLead={() => (solarWorkspace ? router.push("/sales/leads?add=1") : openAddHubSheet())}
            onLogCall={() => {
              if (onLogCall) onLogCall();
              else router.push("/sales/leads");
            }}
            onCreateQuote={() => router.push(realEstate ? "/sales/listings" : "/sales/quotes")}
            onSchedule={() => router.push("/sales/calendar")}
            realEstate={realEstate}
          />
        </>
      ) : null}

      {hubSheet}
    </div>
  );
}

export function SalesAppShell(props: Parameters<typeof SalesAppShellInner>[0]) {
  return (
    <ToastProvider>
      <SalesMobileChromeProvider>
        <GuidedCourseMount isSolo={props.isSolo}>
          <SalesAppShellInner {...props} />
        </GuidedCourseMount>
      </SalesMobileChromeProvider>
    </ToastProvider>
  );
}
