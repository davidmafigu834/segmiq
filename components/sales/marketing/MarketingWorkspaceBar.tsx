"use client";

import { useEffect, useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import type { UserRole } from "@/types";
import "@/components/real-estate/navigation/real-estate-sidebar.css";

const STARTS = [
  { label: "Lead", href: "/sales/leads?add=1" },
  { label: "Activity", href: "/sales/tasks" },
  { label: "Proposal", href: "/sales/quotes" },
] as const;

const TITLES: { prefix: string; label: string }[] = [
  { prefix: "/sales/dashboard", label: "Overview" },
  { prefix: "/sales/leads", label: "Leads" },
  { prefix: "/sales/pipeline", label: "Deals" },
  { prefix: "/sales/companies", label: "Companies" },
  { prefix: "/sales/contacts", label: "Contacts" },
  { prefix: "/sales/tasks", label: "Activities" },
  { prefix: "/sales/calendar", label: "Calendar" },
  { prefix: "/sales/quotes", label: "Proposals & contracts" },
  { prefix: "/sales/documents", label: "Proposals & contracts" },
  { prefix: "/sales/customers", label: "Clients" },
  { prefix: "/sales/onboarding", label: "Onboarding" },
  { prefix: "/sales/reports", label: "Reports" },
  { prefix: "/sales/agent", label: "Sales Copilot" },
  { prefix: "/sales/products", label: "Service catalogue" },
  { prefix: "/sales/team", label: "Team & permissions" },
  { prefix: "/sales/profile", label: "Settings" },
];

export function MarketingWorkspaceBar({
  unreadNotifications,
  notificationRole,
}: {
  unreadNotifications: number;
  notificationRole: UserRole;
}) {
  const router = useRouter();
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  const createId = useId();
  const title = TITLES.find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`))?.label ?? "Marketing";

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-mk-create], [data-mk-create-trigger]")) return;
      setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <header className="re-top">
      <span className="re-top-btn re-top-property">
        <span className="re-top-screen">{title}</span>
      </span>
      <span className="re-top-gap" />
      <button
        type="button"
        className="re-top-btn"
        data-mk-create-trigger="true"
        aria-expanded={open}
        aria-controls={createId}
        onClick={() => setOpen((value) => !value)}
      >
        <Plus size={15} strokeWidth={2} aria-hidden />
        Create
      </button>
      {open ? (
        <div id={createId} role="dialog" aria-label="Create" data-mk-create="true" className="re-top-pop re-top-pop-end">
          {STARTS.map((item) => (
            <button key={item.label} type="button" className="re-prop" onClick={() => { setOpen(false); router.push(item.href); }}>
              <span className="re-prop-name">{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
      <NotificationBell initialUnread={unreadNotifications} role={notificationRole} />
    </header>
  );
}
