"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DeskProvider, useDesk } from "@/app/dev/marketing-ui/store";
import { MockFrame } from "@/app/dev/marketing-ui/MockFrame";
import { ScreenBody } from "@/app/dev/marketing-ui/body";
import { asScreen, type Screen } from "@/app/dev/marketing-ui/nav";
import type { Desk } from "@/app/dev/marketing-ui/types";
import "@/app/dev/real-estate-ui/mock.css";
import "@/app/dev/solar-ui/studio.css";
import "@/app/dev/marketing-ui/studio.css";

const SALES_PATH: Record<Screen, string> = {
  dashboard: "/sales/dashboard",
  leads: "/sales/leads",
  lead: "/sales/leads",
  deals: "/sales/pipeline",
  deal: "/sales/pipeline",
  companies: "/sales/companies",
  company: "/sales/companies",
  contacts: "/sales/contacts",
  contact: "/sales/contacts",
  activities: "/sales/tasks",
  calendar: "/sales/calendar",
  documents: "/sales/documents",
  clients: "/sales/customers",
  client: "/sales/customers",
  onboarding: "/sales/onboarding",
  reports: "/sales/reports",
  services: "/sales/products",
  workflows: "/sales/profile",
  team: "/sales/team",
  settings: "/sales/profile",
  copilot: "/sales/agent",
  guide: "/sales/dashboard",
  states: "/sales/dashboard",
  signin: "/sales/dashboard",
};

const COMPANY_PATH: Record<Screen, string> = {
  dashboard: "/client/dashboard",
  leads: "/client/leads",
  lead: "/client/leads",
  deals: "/client/leads/pipeline",
  deal: "/client/leads/pipeline",
  companies: "/client/companies",
  company: "/client/companies",
  contacts: "/client/contacts",
  contact: "/client/contacts",
  activities: "/client/calendar",
  calendar: "/client/calendar",
  documents: "/client/documents",
  clients: "/client/customers",
  client: "/client/customers",
  onboarding: "/client/onboarding",
  reports: "/client/reports",
  services: "/client/products",
  workflows: "/client/settings/company/sales-workflow",
  team: "/client/team",
  settings: "/client/settings",
  copilot: "/client/agent",
  guide: "/client/dashboard",
  states: "/client/dashboard",
  signin: "/client/dashboard",
};

const FOCUS_KEY: Partial<Record<Screen, string>> = {
  lead: "lead",
  deal: "deal",
  company: "company",
  contact: "contact",
  client: "client",
  activities: "activity",
};

function hrefFor(base: "sales" | "company", screen: Screen, id?: string) {
  const path = (base === "sales" ? SALES_PATH : COMPANY_PATH)[screen];
  const key = FOCUS_KEY[screen];
  if (!id || !key) return path;
  return `${path}?${key}=${encodeURIComponent(id)}`;
}

function screenFromLocation(base: "sales" | "company", pathname: string, params: { get: (key: string) => string | null }): { screen: Screen; focus: string | null } {
  const lead = params.get("lead");
  const deal = params.get("deal");
  const company = params.get("company");
  const contact = params.get("contact");
  const client = params.get("client");
  if (base === "sales") {
    if (pathname.startsWith("/sales/leads")) return { screen: lead ? "lead" : "leads", focus: lead };
    if (pathname.startsWith("/sales/pipeline") || pathname.startsWith("/sales/deals")) return { screen: deal ? "deal" : "deals", focus: deal };
    if (pathname.startsWith("/sales/companies")) return { screen: company ? "company" : "companies", focus: company };
    if (pathname.startsWith("/sales/contacts")) return { screen: contact ? "contact" : "contacts", focus: contact };
    if (pathname.startsWith("/sales/tasks") || pathname.startsWith("/sales/followups")) return { screen: "activities", focus: params.get("activity") };
    if (pathname.startsWith("/sales/calendar")) return { screen: "calendar", focus: null };
    if (pathname.startsWith("/sales/documents") || pathname.startsWith("/sales/quotes")) return { screen: "documents", focus: deal };
    if (pathname.startsWith("/sales/customers")) return { screen: client ? "client" : "clients", focus: client };
    if (pathname.startsWith("/sales/onboarding")) return { screen: "onboarding", focus: client };
    if (pathname.startsWith("/sales/reports")) return { screen: "reports", focus: null };
    if (pathname.startsWith("/sales/products")) return { screen: "services", focus: null };
    if (pathname.startsWith("/sales/team")) return { screen: "team", focus: null };
    if (pathname.startsWith("/sales/agent")) return { screen: "copilot", focus: null };
    if (pathname.startsWith("/sales/profile")) return { screen: "settings", focus: null };
    return { screen: "dashboard", focus: null };
  }
  if (pathname.startsWith("/client/leads/pipeline")) return { screen: deal ? "deal" : "deals", focus: deal };
  if (pathname.startsWith("/client/leads")) return { screen: lead ? "lead" : "leads", focus: lead };
  if (pathname.startsWith("/client/companies")) return { screen: company ? "company" : "companies", focus: company };
  if (pathname.startsWith("/client/contacts")) return { screen: contact ? "contact" : "contacts", focus: contact };
  if (pathname.startsWith("/client/calendar") || pathname.startsWith("/client/inbox")) return { screen: "calendar", focus: null };
  if (pathname.startsWith("/client/documents") || pathname.startsWith("/client/quotations")) return { screen: "documents", focus: deal };
  if (pathname.startsWith("/client/onboarding")) return { screen: "onboarding", focus: client };
  if (pathname.startsWith("/client/customers")) return { screen: client ? "client" : "clients", focus: client };
  if (pathname.startsWith("/client/reports")) return { screen: "reports", focus: null };
  if (pathname.startsWith("/client/products")) return { screen: "services", focus: null };
  if (pathname.includes("/sales-workflow")) return { screen: "workflows", focus: null };
  if (pathname.startsWith("/client/team")) return { screen: "team", focus: null };
  if (pathname.startsWith("/client/agent")) return { screen: "copilot", focus: null };
  if (pathname.startsWith("/client/settings")) return { screen: "settings", focus: null };
  return { screen: "dashboard", focus: null };
}

function Frame({
  base,
}: {
  base: "sales" | "company";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const located = screenFromLocation(base, pathname, params);
  const [dark, setDark] = useState(false);
  const { pending, clearPending, toast, dismiss, ready } = useDesk();

  function open(next: Screen, id?: string) {
    router.push(hrefFor(base, next, id));
  }

  useEffect(() => {
    setDark(window.localStorage.getItem("mkt-mock-theme") === "dark");
  }, []);

  useEffect(() => {
    if (!pending) return;
    router.push(hrefFor(base, asScreen(pending.screen), pending.id));
    clearPending();
  }, [pending, clearPending, router, base]);

  return (
    <MockFrame
      screen={located.screen}
      dark={dark}
      onNavigate={open}
      onToggleDark={() => setDark((value) => {
        const next = !value;
        window.localStorage.setItem("mkt-mock-theme", next ? "dark" : "light");
        return next;
      })}
      onReplay={() => router.refresh()}
    >
      <ScreenBody screen={located.screen} focus={located.focus} loading={!ready} onOpen={open} />
      {toast ? (
        <p className={toast.tone === "err" ? "mk-toast is-err" : "mk-toast"} role="status">
          <span>{toast.text}</span>
          <button type="button" className="so-btn h-9 shrink-0 border border-sales-border bg-sales-bg px-3 text-[13px] font-semibold" onClick={dismiss}>Dismiss</button>
        </p>
      ) : null}
    </MockFrame>
  );
}

export function MarketingProductionDesk({ desk, base }: { desk: Desk; base: "sales" | "company" }) {
  return (
    <DeskProvider initial={desk} persist={false}>
      <Suspense fallback={null}>
        <Frame base={base} />
      </Suspense>
    </DeskProvider>
  );
}
