"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, Home, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import { Avatar } from "@/components/sales/ui/Avatar";
import { useCrmThemeOptional } from "@/components/CrmThemeProvider";
import { SalesNavItem, SalesNavSection } from "@/components/sales/navigation/SalesNavItem";
import {
  displaySalesName,
  resolveSalesNavItems,
  salesNavIsActive,
  salesNavSectionLabel,
  salesNavItemsBySection,
  salesNavSectionOrder,
  type SalesNavBadgeKey,
  type SalesNavSectionId,
} from "@/lib/sales/navigation/sales-nav-config";
import { isRealEstate } from "@/lib/terminology";
import { cn } from "@/lib/ui/cn";
import { useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { Tooltip } from "@/components/sales/ui/Tooltip";
import { ReSidebarSections } from "@/components/real-estate/navigation/ReSidebarSections";
import { RealEstateSidebarChrome } from "@/components/real-estate/navigation/RealEstateSidebarChrome";
import type { UserRole } from "@/types";
export function SalesSidebar({
  userName,
  userRoleLabel = "Sales Executive",
  avatarUrl,
  isSolo,
  whatsappBadge,
  tasksBadge,
  mobileOpen,
  onCloseMobile,
  collapsed = false,
  onToggleCollapsed,
  unreadNotifications = 0,
  notificationRole = "SALESPERSON",
}: {
  userName: string;
  userRoleLabel?: string;
  avatarUrl?: string | null;
  isSolo: boolean;
  whatsappBadge: number;
  tasksBadge: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  unreadNotifications?: number;
  notificationRole?: UserRole;
}) {
  const { businessType, solarWorkflow, marketingWorkflow, userId, planBadge } = useCompanyWorkspace();
  const pathname = usePathname();
  const crmTheme = useCrmThemeOptional();
  const wordmarkSrc =
    crmTheme?.theme === "light" ? "/segmiq-wordmark-black.png" : "/segmiq-wordmark.png";
  const items = resolveSalesNavItems(isSolo, businessType, { solarWorkflow, marketingWorkflow });
  const realEstate = isRealEstate(businessType);
  const solarGrouped = Boolean(solarWorkflow) && !realEstate;
  const marketing = Boolean(marketingWorkflow) && !realEstate;
  const groups: Array<{ id: SalesNavSectionId; label: string; items: ReturnType<typeof salesNavItemsBySection> }> =
    salesNavSectionOrder(businessType, { solarWorkflow, marketingWorkflow }).map((id) => ({
      id,
      label: salesNavSectionLabel(id, { solarWorkflow, marketingWorkflow }),
      items: salesNavItemsBySection(items, id),
    })).filter((group) => group.items.length > 0);
  const dashboardHref = isSolo ? "/solo/dashboard" : "/sales/dashboard";
  const studio = realEstate || solarGrouped || marketing;
  const marketingGuide = [
    { title: "Today", body: "Leads and deals that need a move today.", action: "Open Today", href: dashboardHref },
    { title: "Leads", body: "New enquiries before they become deals.", action: "Open leads", href: "/sales/leads" },
    { title: "Deals", body: "Discovery through proposal, negotiation, and close.", action: "Open deals", href: "/sales/pipeline" },
    { title: "Companies", body: "The businesses behind the leads and deals.", action: "Open companies", href: "/sales/companies" },
  ];
  const solarGuide = [
    { title: "Find a screen", body: "Press F, then type the page you need.", action: "Try Find", focusSearch: true },
    { title: "Today", body: "Overdue reminders, then reminders due today.", action: "Open Today", href: dashboardHref },
    { title: "Solar Pipeline", body: "The stage comes from the visit, the quotation, and the deal.", action: "Open pipeline", href: "/sales/pipeline" },
    { title: "WhatsApp", body: "A conversation opens the same lead.", action: "Open WhatsApp", href: "/sales/inbox" },
  ];

  const badges: Partial<Record<SalesNavBadgeKey, number>> = {
    whatsapp: whatsappBadge,
    tasks: tasksBadge,
  };
  const [find, setFind] = useState("");
  const findQuery = find.trim().toLowerCase();
  const visibleGroups = studio && findQuery
    ? groups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => item.label.toLowerCase().includes(findQuery)),
        }))
        .filter((group) => group.items.length > 0)
    : groups;

  function body(opts: { drawer: boolean; collapsedMode: boolean }) {
    const { drawer, collapsedMode } = opts;
    if (studio) {
      return (
        <RealEstateSidebarChrome
          name={userName}
          personName={userName}
          userId={userId}
          planBadge={planBadge ?? (marketing ? { label: "Marketing", overdue: false } : solarGrouped ? { label: "Solar", overdue: false } : null)}
          role={userRoleLabel}
          homeHref={dashboardHref}
          helpHref="/sales/training"
          notificationRole={notificationRole}
          unread={unreadNotifications}
          attention={tasksBadge}
          drawer={drawer}
          onClose={onCloseMobile}
          query={find}
          onQuery={setFind}
          guide={marketing ? marketingGuide : solarGrouped ? solarGuide : undefined}
          attentionBody={marketing || solarGrouped ? "A reminder is waiting on Today." : undefined}
          status={marketing ? "Marketing agency" : solarGrouped ? "Solar installation" : undefined}
        >
          {visibleGroups.length === 0 ? <p className="re-sb-soon-block">No matches.</p> : (
            <ReSidebarSections
              appearance="studio"
              groups={visibleGroups}
              isActive={(item) => salesNavIsActive(item, pathname)}
              collapsedMode={false}
              storageKey={drawer ? "segmiq-re-nav-groups-sales-drawer" : "segmiq-re-nav-groups-sales"}
              ariaLabel="Sales navigation"
              renderItem={(item) => (
                <SalesNavItem
                  key={item.id}
                  item={item}
                  active={salesNavIsActive(item, pathname)}
                  badge={item.badgeKey ? badges[item.badgeKey] : undefined}
                  studio
                  onNavigate={onCloseMobile}
                />
              )}
            />
          )}
        </RealEstateSidebarChrome>
      );
    }
    return (
      <div className="relative flex h-full min-h-0 flex-col bg-[var(--sales-sidebar-bg)]">
        <div
          className={cn(
            "relative flex shrink-0",
            collapsedMode
              ? "flex-col items-center gap-1 px-2 pb-2 pt-3"
              : "h-[72px] items-center justify-between gap-2 px-5"
          )}
        >
          {realEstate && !collapsedMode ? (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sales-brand text-sales-brand-text" aria-hidden>
                <Home size={14} strokeWidth={2} />
              </span>
              <span className="truncate text-[14px] font-medium text-[var(--sales-sidebar-text)]">{userName}</span>
            </div>
          ) : (
          <Link
            href={dashboardHref}
            onClick={onCloseMobile}
            className="flex min-w-0 items-center focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
          >
            {collapsedMode ? (
              realEstate ? (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-sales-brand text-sales-brand-text" aria-hidden>
                  <Home size={14} strokeWidth={2} />
                </span>
              ) : (
              <Image
                src="/brand/segmiq-q.png"
                alt="SegmiQ"
                width={28}
                height={28}
                priority
                className="h-7 w-7 object-contain"
              />
              )
            ) : (
              <Image
                src={wordmarkSrc}
                alt="SegmiQ"
                width={100}
                height={24}
                priority
                className="h-6 w-auto max-w-[100px] object-contain object-left"
              />
            )}
          </Link>
          )}

          {drawer ? (
            <button
              type="button"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] text-[var(--sales-sidebar-icon)] hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
              aria-label="Close menu"
              onClick={onCloseMobile}
            >
              <X size={18} strokeWidth={1.8} />
            </button>
          ) : onToggleCollapsed && !collapsedMode ? (
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-[var(--sales-sidebar-icon)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              onClick={onToggleCollapsed}
            >
              <PanelLeftClose size={16} strokeWidth={1.8} />
            </button>
          ) : onToggleCollapsed && collapsedMode ? (
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--sales-sidebar-icon)] hover:bg-[var(--sales-sidebar-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
              aria-label="Expand sidebar"
              title="Expand sidebar"
              onClick={onToggleCollapsed}
            >
              <PanelLeftOpen size={14} strokeWidth={1.8} />
            </button>
          ) : null}
        </div>

        {realEstate ? (
          <>
            {collapsedMode ? null : (
              <label className="mx-3 mb-2 flex h-9 items-center gap-2 rounded-[8px] border border-[var(--sales-sidebar-border)] px-2 text-[var(--sales-sidebar-muted)]">
                <Search size={16} strokeWidth={1.75} aria-hidden />
                <input
                  value={find}
                  onChange={(event) => setFind(event.target.value)}
                  placeholder="Find"
                  aria-label="Find a screen"
                  className="min-w-0 flex-1 bg-transparent text-[14px] font-normal text-[var(--sales-sidebar-text)] outline-none placeholder:text-[var(--sales-sidebar-muted)]"
                />
              </label>
            )}
            <ReSidebarSections
              groups={visibleGroups}
              isActive={(item) => salesNavIsActive(item, pathname)}
              collapsedMode={collapsedMode}
              storageKey={drawer ? "segmiq-re-nav-groups-sales-drawer" : "segmiq-re-nav-groups-sales"}
              ariaLabel="Sales navigation"
              renderItem={(item) => (
                <SalesNavItem
                  key={item.id}
                  item={item}
                  active={item.match(pathname)}
                  badge={item.badgeKey ? badges[item.badgeKey] : undefined}
                  collapsed={collapsedMode}
                  onNavigate={onCloseMobile}
                />
              )}
            />
            <div className={cn("shrink-0 border-t border-[var(--sales-sidebar-border)] py-2", collapsedMode ? "px-2" : "px-3")}>
              {collapsedMode ? (
                <Tooltip label="Help & Support" side="right">
                  <Link
                    href="/sales/training"
                    aria-label="Help & Support"
                    data-course-target="sales-nav-training"
                    className="mx-auto flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--sales-sidebar-icon)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
                    onClick={onCloseMobile}
                  >
                    <CircleHelp size={17} strokeWidth={1.75} aria-hidden />
                  </Link>
                </Tooltip>
              ) : (
                <Link
                  href="/sales/training"
                  data-course-target="sales-nav-training"
                  className="flex h-10 items-center gap-2.5 rounded-[8px] px-3 text-[13px] font-medium text-[var(--sales-sidebar-text)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
                  onClick={onCloseMobile}
                >
                  <CircleHelp size={17} strokeWidth={1.75} className="shrink-0 text-current" aria-hidden />
                  Help & Support
                  <span className="sr-only"> — Training</span>
                </Link>
              )}
            </div>
          </>
        ) : (
        <nav
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden pb-3"
          aria-label="Sales navigation"
        >
          {groups.map((group, index) => (
            <div key={group.id} className={index === 0 ? undefined : collapsedMode ? "mt-3" : "mt-3.5"}>
              <SalesNavSection label={solarGrouped && group.id === "overview" ? "" : group.label} collapsed={collapsedMode}>
                {group.items.map((item) => (
                  <SalesNavItem
                    key={item.id}
                    item={item}
                    active={item.match(pathname)}
                    badge={item.badgeKey ? badges[item.badgeKey] : undefined}
                    collapsed={collapsedMode}
                    onNavigate={onCloseMobile}
                  />
                ))}
                {index === groups.length - 1 && !solarGrouped ? (
                  collapsedMode ? (
                    <Link
                      href="/sales/training"
                      title="Help & Support"
                      aria-label="Help & Support"
                      data-course-target="sales-nav-training"
                      className="mx-auto flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--sales-sidebar-icon)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)]"
                      onClick={onCloseMobile}
                    >
                      <CircleHelp size={17} strokeWidth={1.75} aria-hidden />
                    </Link>
                  ) : (
                    <Link
                      href="/sales/training"
                      data-course-target="sales-nav-training"
                      className="flex h-10 items-center gap-2.5 rounded-[8px] px-3 text-[13px] font-medium text-[var(--sales-sidebar-text)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
                      onClick={onCloseMobile}
                    >
                      <CircleHelp
                        size={17}
                        strokeWidth={1.75}
                        className="shrink-0 text-current"
                        aria-hidden
                      />
                      Help & Support
                      <span className="sr-only"> — Training</span>
                    </Link>
                  )
                ) : null}
              </SalesNavSection>
            </div>
          ))}
        </nav>
        )}

        {solarGrouped ? (
          <div className={cn("shrink-0 border-t border-[var(--sales-sidebar-border)]", collapsedMode ? "px-1 py-2" : "px-3 py-2")}>
            {collapsedMode ? (
              <Link
                href="/sales/training"
                title="Help & Support"
                aria-label="Help & Support"
                data-course-target="sales-nav-training"
                className="mx-auto flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--sales-sidebar-icon)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)]"
                onClick={onCloseMobile}
              >
                <CircleHelp size={17} strokeWidth={1.75} aria-hidden />
              </Link>
            ) : (
              <Link
                href="/sales/training"
                data-course-target="sales-nav-training"
                className="flex h-10 items-center gap-2.5 rounded-[8px] px-3 text-[13px] font-medium text-[var(--sales-sidebar-text)] transition-colors duration-150 hover:bg-[var(--sales-sidebar-hover)] hover:text-[var(--sales-sidebar-text-hover)] focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
                onClick={onCloseMobile}
              >
                <CircleHelp size={17} strokeWidth={1.75} className="shrink-0 text-current" aria-hidden />
                Help & Support
                <span className="sr-only"> — Training</span>
              </Link>
            )}
          </div>
        ) : null}

        {drawer ? (
          <Link
            href="/sales/profile"
            onClick={onCloseMobile}
            className="mx-3 mb-4 flex items-center gap-3 rounded-[10px] border border-[var(--sales-sidebar-border)] px-3 py-2.5 transition-colors hover:bg-[var(--sales-sidebar-hover)]"
          >
            <Avatar name={displaySalesName(userName)} src={avatarUrl} size="sm" alt="" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-sales-text-primary">
                {displaySalesName(userName)}
              </span>
              <span className="block truncate text-[11px] text-[var(--sales-sidebar-muted)]">
                {userRoleLabel}
              </span>
            </span>
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-[var(--sales-sidebar-border)] bg-[var(--sales-sidebar-bg)] transition-[width] duration-200 ease-out layout:block",
          studio && "re-sb-frame",
          collapsed && !studio ? "w-[68px]" : studio ? "w-[272px]" : "w-[228px]"
        )}
        data-collapsed={collapsed ? "true" : "false"}
      >
        {body({ drawer: false, collapsedMode: studio ? false : collapsed })}
      </aside>

      {mobileOpen ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/40 layout:hidden"
            aria-label="Close menu"
            onClick={onCloseMobile}
          />
          <aside className={cn("fixed inset-y-0 left-0 z-50 w-[min(88vw,280px)] border-r border-[var(--sales-sidebar-border)] bg-[var(--sales-sidebar-bg)] shadow-[0_8px_30px_rgba(17,19,24,0.12)] layout:hidden", studio && "re-sb-frame w-[272px]")}>
            {body({ drawer: true, collapsedMode: false })}
          </aside>
        </>
      ) : null}
    </>
  );
}
