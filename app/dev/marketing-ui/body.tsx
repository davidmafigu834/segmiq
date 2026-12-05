"use client";

import { Dashboard } from "./Dashboard";
import { DealRecord, Deals } from "./Deals";
import { LeadRecord, Leads } from "./Leads";
import { Copilot, Guide, Reports, Services, SettingsPage, SignIn, States, Team, Workflows } from "./Manage";
import type { Screen } from "./nav";
import { ClientRecord, Clients, Companies, CompanyRecord, ContactRecord, Contacts, Onboarding } from "./People";
import { useView } from "./ui";
import { Activities, CalendarPage, Documents } from "./Work";

export function ScreenBody({
  screen,
  focus,
  loading,
  onOpen,
}: {
  screen: Screen;
  focus: string | null;
  loading: boolean;
  onOpen: (screen: Screen, id?: string) => void;
}) {
  const view = useView();
  if (screen === "signin") return <SignIn onEnter={() => onOpen("dashboard")} />;
  if (!view.user) {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-[32px] font-semibold">You are not a member of {view.ws.name}.</h1>
        <p className="max-w-[52ch] text-[14px] text-sales-text-secondary">Their leads, deals and clients stay hidden. This is the other company in the studio, not yours.</p>
        <button type="button" className="so-btn h-9 border border-sales-border bg-sales-bg px-3 text-[13px] font-semibold" onClick={() => view.run({ type: "setUser", userId: "u-tatenda", workspaceId: "northline" })}>Return to Northline</button>
      </div>
    );
  }
  if (screen === "dashboard") return <Dashboard loading={loading} onOpen={onOpen} />;
  if (screen === "leads") return <Leads loading={loading} focus={focus} onOpen={onOpen} />;
  if (screen === "lead") return <LeadRecord id={focus ?? ""} onOpen={onOpen} />;
  if (screen === "deals") return <Deals loading={loading} focus={focus} onOpen={onOpen} />;
  if (screen === "deal") return <DealRecord id={focus ?? ""} onOpen={onOpen} />;
  if (screen === "companies") return <Companies focus={focus} onOpen={onOpen} />;
  if (screen === "company") return <CompanyRecord id={focus ?? ""} onOpen={onOpen} />;
  if (screen === "contacts") return <Contacts focus={focus} onOpen={onOpen} />;
  if (screen === "contact") return <ContactRecord id={focus ?? ""} onOpen={onOpen} />;
  if (screen === "activities") return <Activities focus={focus} onOpen={onOpen} />;
  if (screen === "calendar") return <CalendarPage onOpen={onOpen} />;
  if (screen === "documents") return <Documents onOpen={onOpen} />;
  if (screen === "clients") return <Clients onOpen={onOpen} />;
  if (screen === "client") return <ClientRecord id={focus ?? ""} onOpen={onOpen} />;
  if (screen === "onboarding") return <Onboarding focus={focus} onOpen={onOpen} />;
  if (screen === "reports") return <Reports onOpen={onOpen} />;
  if (screen === "services") return <Services focus={focus} />;
  if (screen === "workflows") return <Workflows />;
  if (screen === "team") return <Team />;
  if (screen === "settings") return <SettingsPage />;
  if (screen === "copilot") return <Copilot onOpen={onOpen} />;
  if (screen === "guide") return <Guide />;
  if (screen === "states") return <States loading={loading} />;
  return null;
}
