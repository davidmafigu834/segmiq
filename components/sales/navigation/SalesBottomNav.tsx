"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, Menu } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { useSalesMobileChrome } from "@/components/sales/navigation/SalesMobileChromeContext";
import {
  resolveSalesNavItems,
  salesMobilePrimaryItems,
  salesNavIsActive,
  SALES_NAV_LUCIDE,
  type SalesNavBadgeKey,
  type SalesNavIconId,
} from "@/lib/sales/navigation/sales-nav-config";
import { cn } from "@/lib/ui/cn";
import { useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { isRealEstate } from "@/lib/terminology";

function NavIcon({
  icon,
  active,
  emphasized,
}: {
  icon: SalesNavIconId;
  active: boolean;
  emphasized?: boolean;
}) {
  if (icon === "whatsapp") {
    if (emphasized) {
      return (
        <span
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-sales-md text-sales-brand-text",
            active ? "bg-sales-brand" : "bg-sales-brand-soft text-[var(--sales-sidebar-icon-active)]"
          )}
        >
          <SiWhatsapp size={18} color="currentColor" aria-hidden />
        </span>
      );
    }
    return (
      <SiWhatsapp
        size={18}
        color="currentColor"
        className={active ? "text-[var(--sales-sidebar-icon-active)]" : "text-sales-text-secondary"}
        aria-hidden
      />
    );
  }
  const Icon = SALES_NAV_LUCIDE[icon];
  return (
    <Icon
      size={20}
      strokeWidth={active ? 2 : 1.75}
      className={active ? "text-[var(--sales-sidebar-icon-active)]" : "text-sales-text-secondary"}
      aria-hidden
    />
  );
}

export function SalesBottomNav({
  isSolo,
  whatsappBadge,
  tasksBadge,
  onOpenMenu,
  menuOpen = false,
}: {
  isSolo: boolean;
  whatsappBadge: number;
  tasksBadge: number;
  onOpenMenu?: () => void;
  menuOpen?: boolean;
}) {
  const pathname = usePathname();
  const { setMoreOpen, moreOpen } = useSalesMobileChrome();
  const { businessType, solarWorkflow, marketingWorkflow } = useCompanyWorkspace();
  const items = salesMobilePrimaryItems(
    resolveSalesNavItems(isSolo, businessType, { solarWorkflow, marketingWorkflow }),
    businessType,
    { solarWorkflow, marketingWorkflow }
  );
  const realEstate = isRealEstate(businessType);
  const solar = Boolean(solarWorkflow) && !realEstate;
  const badges: Partial<Record<SalesNavBadgeKey, number>> = {
    whatsapp: whatsappBadge,
    tasks: tasksBadge,
  };

  return (
    <nav
      className="sales-mobile-bottom-nav fixed inset-x-0 bottom-0 z-[40] border-t border-sales-border-subtle bg-sales-surface pb-[env(safe-area-inset-bottom,0px)] layout:hidden"
      aria-label="Sales mobile navigation"
      style={{ height: "calc(var(--sales-mobile-nav-height) + env(safe-area-inset-bottom, 0px))" }}
    >
      <div
        className="mx-auto grid h-[var(--sales-mobile-nav-height)] max-w-lg items-stretch px-1"
        style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active = salesNavIsActive(item, pathname);
          const badge = item.badgeKey ? badges[item.badgeKey] : undefined;
          const showBadge = badge != null && badge > 0;
          const isWa = item.id === "whatsapp" && !realEstate && !solar;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              data-course-target={`sales-mobile-nav-${item.id}`}
              className={cn(
                "relative flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 font-medium transition-colors",
                items.length > 4 ? "gap-1 text-[10px]" : realEstate ? "gap-1 text-[11px]" : "text-[10px]",
                active ? "text-sales-text-primary" : "text-sales-text-secondary"
              )}
              title={item.label}
            >
              <span
                className={cn(
                  "relative flex h-8 items-center justify-center rounded-[10px] transition-colors",
                  !isWa && "w-11",
                  !isWa && active && "bg-[var(--sales-sidebar-active)]"
                )}
              >
                <NavIcon icon={item.icon} active={active} emphasized={isWa} />
                {showBadge ? (
                  <span
                    className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-sales-sm bg-sales-brand px-1 text-[9px] font-semibold text-sales-brand-text"
                    aria-hidden="true"
                  >
                    {badge! > 99 ? "99+" : badge}
                  </span>
                ) : null}
              </span>
              <span className="max-w-full truncate leading-none">{item.mobileLabel ?? item.label}</span>
              {showBadge ? (
                <span className="sr-only">{`${badge! > 99 ? "More than 99" : badge} pending`}</span>
              ) : null}
            </Link>
          );
        })}

        <button
          type="button"
          className={cn(
            "relative flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 font-medium transition-colors",
            items.length > 4 ? "gap-1 text-[10px]" : realEstate ? "gap-1 text-[11px]" : "text-[10px]",
            (onOpenMenu ? menuOpen : moreOpen) ? "text-sales-text-primary" : "text-sales-text-secondary"
          )}
            aria-label="More"
            aria-haspopup="dialog"
            aria-expanded={onOpenMenu ? menuOpen : moreOpen}
            data-course-target="sales-mobile-nav-more"
            onClick={() => {
              if (onOpenMenu) {
                onOpenMenu();
                return;
              }
              setMoreOpen(true);
              void import("@/lib/sales/training/course-events").then(({ emitCourseEvent }) => {
                emitCourseEvent("MOBILE_MORE_OPENED");
              });
            }}
          >
            <span
              className={cn(
                "flex h-8 w-11 items-center justify-center rounded-[10px] transition-colors",
                (onOpenMenu ? menuOpen : moreOpen) && "bg-[var(--sales-sidebar-active)]"
              )}
            >
              {realEstate || solar ? (
                <Menu
                  size={20}
                  strokeWidth={(onOpenMenu ? menuOpen : moreOpen) ? 2 : 1.75}
                  className={(onOpenMenu ? menuOpen : moreOpen) ? "text-[var(--sales-sidebar-icon-active)]" : "text-sales-text-secondary"}
                  aria-hidden
                />
              ) : (
              <Ellipsis
                size={20}
                strokeWidth={moreOpen ? 2 : 1.75}
                className={moreOpen ? "text-[var(--sales-sidebar-icon-active)]" : "text-sales-text-secondary"}
                aria-hidden
              />
              )}
            </span>
            <span className="leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
