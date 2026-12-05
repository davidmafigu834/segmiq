"use client";

import { useState } from "react";
import { Bones, Head } from "../solar-ui/primitives";
import { BILLING_LABELS, DEAL_FLOW, LEAD_FLOW, LOST_REASONS, MODEL_LABELS, money, QUAL_LABELS, SOURCE_LABELS, SOURCES } from "./labels";
import type { Screen } from "./nav";
import { dealAttention, finance } from "./rules";
import { TODAY, type PricingModel, type QualKey, type Service } from "./types";
import { Denied, Empty, Field, field, inkBtn, limeBtn, lineBtn, useView } from "./ui";

export function Reports({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  if (view.user?.role === "salesperson" || view.user?.role === "account") return <Denied detail="Reports are for managers and administrators." />;
  const [from, setFrom] = useState("2026-11-01");
  const [to, setTo] = useState(TODAY);
  const [owner, setOwner] = useState("");
  const inRange = (iso: string) => iso >= from && iso <= to;
  const leads = view.leads.filter((lead) => inRange(lead.createdAt) && (!owner || lead.ownerId === owner));
  const deals = view.deals.filter((deal) => (!owner || deal.ownerId === owner));
  const created = deals.filter((deal) => inRange(deal.createdAt));
  const won = deals.filter((deal) => deal.stage === "won" && inRange(deal.wonAt));
  const lost = deals.filter((deal) => deal.stage === "lost" && inRange(deal.lostAt));
  const open = deals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost");
  const wonMoney = won.map((deal) => finance(deal, view.ws.payments));
  const mrr = wonMoney.reduce((sum, row) => sum + row.mrr, 0);
  const project = wonMoney.reduce((sum, row) => sum + row.oneOff, 0);
  const recurringTcv = wonMoney.reduce((sum, row) => sum + (row.mrr > 0 ? row.contracted ?? row.tcv : 0), 0);
  const contracted = wonMoney.reduce((sum, row) => sum + (row.contracted ?? 0), 0);
  const outstanding = wonMoney.reduce((sum, row) => sum + (row.outstanding ?? 0), 0);
  const qualified = leads.filter((lead) => lead.stage === "qualified" || lead.stage === "converted").length;
  const converted = leads.filter((lead) => lead.stage === "converted").length;
  const proposals = view.ws.proposals.filter((row) => deals.some((deal) => deal.id === row.dealId) && inRange(row.createdAt));
  const accepted = proposals.filter((row) => row.status === "accepted").length;
  const sent = proposals.filter((row) => row.status !== "draft").length;

  return (
    <div className="space-y-6">
      <Head kicker="From the records on this desk" title="Reports" detail="Recurring revenue, project revenue and contracted value are kept apart." />
      <div className="grid gap-2 md:grid-cols-3">
        <Field label="From"><input className={field} type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="To"><input className={field} type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
        <Field label="Salesperson">
          <select className={field} value={owner} onChange={(event) => setOwner(event.target.value)}>
            <option value="">Everyone</option>
            {view.ws.users.filter((person) => person.role === "salesperson").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="mk-metrics">
        <Stat label="Leads received" value={String(leads.length)} />
        <Stat label="Qualification rate" value={leads.length ? `${Math.round((qualified / leads.length) * 100)}%` : "—"} />
        <Stat label="Lead to deal" value={leads.length ? `${Math.round((converted / leads.length) * 100)}%` : "—"} />
        <Stat label="Win rate" value={won.length + lost.length ? `${Math.round((won.length / (won.length + lost.length)) * 100)}%` : "—"} />
        <Stat label="MRR won in range" value={money(mrr)} />
        <Stat label="ARR of that MRR" value={money(mrr * 12)} />
        <Stat label="Project revenue" value={money(project)} />
        <Stat label="Outstanding" value={money(outstanding)} />
      </div>
      <section>
        <h2 className="mb-2 text-[16px] font-semibold">Leads by source</h2>
        <Bars rows={SOURCES.map((source) => ({ label: SOURCE_LABELS[source], value: leads.filter((lead) => lead.source === source).length }))} />
      </section>
      <section>
        <h2 className="mb-2 text-[16px] font-semibold">Open deals by stage</h2>
        <Bars rows={DEAL_FLOW.filter((stage) => stage !== "won").map((stage) => ({ label: view.ws.settings.dealLabels[stage], value: open.filter((deal) => deal.stage === stage).length }))} />
      </section>
      <section className="text-[14px]">
        <h2 className="mb-2 text-[16px] font-semibold">Revenue</h2>
        <p>Won recurring contract value {money(recurringTcv)}. Once-off project revenue {money(project)}. Total contracted {money(contracted)}. These are not the pipeline estimate of {money(open.reduce((sum, deal) => sum + finance(deal, view.ws.payments).tcv, 0))}.</p>
        <p className="mt-2">Proposals in range {proposals.length}. Sent or beyond {sent}. Accepted {accepted}. Conversion {sent ? `${Math.round((accepted / sent) * 100)}%` : "—"}.</p>
      </section>
      <section>
        <h2 className="mb-2 text-[16px] font-semibold">Lost reasons</h2>
        <ul>{LOST_REASONS.map((reason) => {
          const count = lost.filter((deal) => deal.lostReason === reason).length;
          return count ? <li key={reason} className="text-[14px]">{reason} · {count}</li> : null;
        })}</ul>
      </section>
      <section>
        <h2 className="mb-2 text-[16px] font-semibold">Deals created in range · {created.length}</h2>
        <button type="button" className={lineBtn} onClick={() => onOpen("deals")}>Open the deal register</button>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="mk-metric"><em>{label}</em><strong>{value}</strong></div>;
}

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  const visible = rows.filter((row) => row.value > 0);
  if (visible.length === 0) return <p className="text-[14px] text-sales-text-secondary">Nothing in this range.</p>;
  return (
    <ul>
      {visible.map((row) => (
        <li key={row.label} className="mb-2">
          <span className="flex justify-between text-[13px]"><span>{row.label}</span><span>{row.value}</span></span>
          <span className="mk-bar mt-1 block"><span style={{ width: `${Math.round((row.value / max) * 100)}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

export function Services({ focus }: { focus: string | null }) {
  const view = useView();
  const [editing, setEditing] = useState<Service | null>(focus === "new" ? blankService(view.ws.settings.currency) : null);
  if (view.user?.role !== "administrator") return <Denied detail="The catalogue is edited by an administrator. Salespeople use the prices already copied onto deals." />;
  return (
    <div className="space-y-5">
      <Head kicker="Prices for new proposals" title="Service catalogue" detail="Changing a price does not rewrite an open deal or an old proposal." action="New service" onAction={() => setEditing(blankService(view.ws.settings.currency))} />
      <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
        {view.ws.services.map((service) => (
          <li key={service.id} className="flex items-center justify-between gap-3 border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
            <span>
              <span className="block font-semibold">{service.name}{service.active ? "" : " · inactive"}</span>
              <span className="block text-[13px] text-sales-text-secondary">{MODEL_LABELS[service.model]} · {money(service.price, service.currency)}{service.setupFee ? ` · setup ${money(service.setupFee)}` : ""}</span>
            </span>
            <button type="button" className={lineBtn} onClick={() => setEditing(service)}>Edit</button>
          </li>
        ))}
      </ul>
      <h2 className="text-[16px] font-semibold">Packages</h2>
      <ul>
        {view.ws.packages.map((pack) => (
          <li key={pack.id} className="py-2 text-[14px]">{pack.name} · {money(pack.price)} · {BILLING_LABELS[pack.billing]} · {pack.serviceIds.length} services</li>
        ))}
      </ul>
      {editing ? (
        <ServiceEditor service={editing} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}

function blankService(currency: string): Service {
  return { id: "", name: "", description: "", category: "Other", active: true, model: "monthly", price: 0, currency, billing: "monthly", durationMonths: 12, intervalMonths: 1, setupFee: 0, scope: "", notes: "" };
}

function ServiceEditor({ service, onClose }: { service: Service; onClose: () => void }) {
  const view = useView();
  const [draft, setDraft] = useState(service);
  const set = (patch: Partial<Service>) => setDraft((current) => ({ ...current, ...patch }));
  return (
    <div className="rounded-[12px] border border-sales-border bg-sales-surface p-4">
      <Field label="Name"><input className={field} value={draft.name} onChange={(event) => set({ name: event.target.value })} /></Field>
      <Field label="Description"><textarea className={field} value={draft.description} onChange={(event) => set({ description: event.target.value })} /></Field>
      <Field label="Pricing">
        <select className={field} value={draft.model} onChange={(event) => {
          const model = event.target.value as PricingModel;
          const billing = model === "custom_quote" ? "once" : model;
          set({ model, billing });
        }}>
          {Object.entries(MODEL_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </Field>
      <Field label="Default price"><input className={field} type="number" value={draft.price} onChange={(event) => set({ price: Number(event.target.value) })} /></Field>
      <Field label="Setup fee"><input className={field} type="number" value={draft.setupFee} onChange={(event) => set({ setupFee: Number(event.target.value) })} /></Field>
      <Field label="Default duration, months"><input className={field} type="number" value={draft.durationMonths} onChange={(event) => set({ durationMonths: Number(event.target.value) })} /></Field>
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={draft.active} onChange={(event) => set({ active: event.target.checked })} /> Active for new deals</label>
      <div className="mt-3 flex gap-2">
        <button type="button" className={limeBtn} onClick={() => { view.run({ type: "saveService", service: draft.id ? draft : { ...draft, id: `s-${Date.now().toString(36)}` } }); onClose(); }}>Save service</button>
        <button type="button" className={lineBtn} onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

export function Workflows() {
  const view = useView();
  if (view.user?.role !== "administrator") return <Denied detail="Workflow rules are set by an administrator." />;
  const settings = view.ws.settings;
  return (
    <div className="space-y-5">
      <Head kicker="Northline defaults" title="Workflow settings" detail="These rules are what the stage buttons enforce." />
      <section className="space-y-3 rounded-[12px] border border-sales-border bg-sales-surface p-4">
        <h2 className="text-[16px] font-semibold">Required to qualify</h2>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(QUAL_LABELS) as QualKey[]).map((key) => {
            const on = settings.qualificationRequired.includes(key);
            return <button key={key} type="button" className={on ? inkBtn : lineBtn} onClick={() => view.run({ type: "updateSettings", patch: { qualificationRequired: on ? settings.qualificationRequired.filter((item) => item !== key) : [...settings.qualificationRequired, key] } })}>{QUAL_LABELS[key]}</button>;
          })}
        </div>
        <h2 className="text-[16px] font-semibold">Closing a won deal requires</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={settings.closingTerms ? inkBtn : lineBtn} onClick={() => view.run({ type: "updateSettings", patch: { closingTerms: !settings.closingTerms } })}>Accepted terms</button>
          <button type="button" className={settings.closingSigned ? inkBtn : lineBtn} onClick={() => view.run({ type: "updateSettings", patch: { closingSigned: !settings.closingSigned } })}>Signed contract</button>
          <button type="button" className={settings.closingPayment ? inkBtn : lineBtn} onClick={() => view.run({ type: "updateSettings", patch: { closingPayment: !settings.closingPayment } })}>Payment received</button>
        </div>
        <Field label="Discount approval above">
          <input className={field} type="number" defaultValue={settings.discountApprovalPct} onBlur={(event) => view.run({ type: "updateSettings", patch: { discountApprovalPct: Number(event.target.value) } })} />
        </Field>
        <Field label="Days before a stage is called stale">
          <input className={field} type="number" defaultValue={settings.staleDays} onBlur={(event) => view.run({ type: "updateSettings", patch: { staleDays: Number(event.target.value) } })} />
        </Field>
        <Field label="Lead assignment">
          <select className={field} value={settings.assignment} onChange={(event) => view.run({ type: "updateSettings", patch: { assignment: event.target.value as "manual" | "round_robin" } })}>
            <option value="manual">Manual</option>
            <option value="round_robin">Round robin across salespeople</option>
          </select>
        </Field>
        <p className="text-[13px] text-sales-text-muted">Lead stages: {LEAD_FLOW.map((stage) => settings.leadLabels[stage]).join(" → ")}. Deal stages follow the same buttons you use on a deal.</p>
      </section>
    </div>
  );
}

export function Team() {
  const view = useView();
  if (view.user?.role !== "administrator" && view.user?.role !== "manager") return <Denied />;
  return (
    <div className="space-y-4">
      <Head kicker={view.ws.name} title="Team & permissions" detail="Roles use the people already in this company. Inviting a new login is not connected in the studio." />
      <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
        {view.ws.users.map((person) => (
          <li key={person.id} className="border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
            <p className="font-semibold">{person.name}</p>
            <p className="text-[13px] text-sales-text-secondary">{person.title} · {person.role}</p>
          </li>
        ))}
      </ul>
      <ul className="space-y-2 text-[14px] text-sales-text-secondary">
        <li>Administrator. All records, catalogue, workflow rules, overrides.</li>
        <li>Sales manager. The team’s leads and deals, assignment, discount approval, reopening a lost deal.</li>
        <li>Salesperson. Records they own. Cannot approve a discount or override a close.</li>
        <li>Account manager. Clients they own, onboarding, expansion and renewal deals.</li>
      </ul>
    </div>
  );
}

export function SettingsPage() {
  const view = useView();
  if (view.user?.role !== "administrator") return <Denied detail="Company settings are for an administrator. Your own view is the account menu." />;
  const settings = view.ws.settings;
  return (
    <div className="space-y-4">
      <Head kicker={view.ws.name} title="Settings" detail="Currency and the renewal window. Notifications in this studio are the bell, calculated from overdue work." />
      <Field label="Currency"><input className={field} defaultValue={settings.currency} onBlur={(event) => view.run({ type: "updateSettings", patch: { currency: event.target.value || "USD" } })} /></Field>
      <Field label="Renewal highlight, days before the end">
        <input className={field} type="number" defaultValue={settings.renewalWindowDays} onBlur={(event) => view.run({ type: "updateSettings", patch: { renewalWindowDays: Number(event.target.value) } })} />
      </Field>
      <p className="text-[13px] text-sales-text-muted">WhatsApp, email and Google Calendar are not connected here. The live SegmiQ integrations stay where they already are.</p>
    </div>
  );
}

const COPILOT_PROMPTS = [
  { q: "What should I focus on today?", hint: "Overdue follow-ups, new leads, and deals that need a move." },
  { q: "Which proposals need a follow-up?", hint: "Sent proposals with no completed follow-up." },
  { q: "Which contracts are waiting?", hint: "Signatures and payments still open." },
  { q: "What is renewing?", hint: "Won work inside the renewal window." },
];

export function Copilot({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState<string[]>([]);
  const ask = (text: string) => {
    setDraft(text);
    setAsked(text.trim());
    setAnswer(answerFor(text, view));
  };
  const deals = [...view.deals].sort((a, b) => b.name.length - a.name.length);
  return (
    <div className="space-y-4">
      <Head kicker="From the records, not a model" title="Sales Copilot" detail="This studio answers from the desk in front of you. It will not change a price, sign a contract, or mark a deal won." />
      <section className="mk-panel">
        <h2>Ask</h2>
        <form className="mk-ask" onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
          <input className={field} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about this desk" aria-label="Ask the copilot" />
          <button type="submit" className={limeBtn}>Ask</button>
        </form>
      </section>
      {answer.length > 0 ? (
        <section className="mk-panel" aria-live="polite">
          <h2>Answer</h2>
          <p className="mk-person-name">{asked || "This desk"}</p>
          {answer.map((line, index) => {
            const deal = deals.find((row) => line.startsWith(`${row.name}: `));
            if (!deal) return <p key={`${line}-${index}`} className="mk-line"><span className="mk-line-name">{line}</span></p>;
            return (
              <button key={`${deal.id}-${index}`} type="button" className="mk-line" onClick={() => onOpen("deal", deal.id)}>
                <span>
                  <span className="mk-line-name">{line}</span>
                  <span className="mk-line-meta">Open the deal</span>
                </span>
              </button>
            );
          })}
        </section>
      ) : null}
      <section className="mk-panel">
        <h2>Suggested</h2>
        {COPILOT_PROMPTS.map((prompt) => (
          <button key={prompt.q} type="button" className={asked === prompt.q ? "mk-line is-on" : "mk-line"} aria-pressed={asked === prompt.q} onClick={() => ask(prompt.q)}>
            <span>
              <span className="mk-line-name">{prompt.q}</span>
              <span className="mk-line-meta">{prompt.hint}</span>
            </span>
          </button>
        ))}
      </section>
    </div>
  );
}

function answerFor(text: string, view: ReturnType<typeof useView>) {
  const needle = text.toLowerCase();
  const overdue = view.activities.filter((activity) => activity.status === "pending" && activity.due && activity.due < TODAY);
  const untouched = view.leads.filter((lead) => lead.stage === "new");
  const qualified = view.leads.filter((lead) => lead.stage === "qualified");
  const notes = view.deals.flatMap((deal) => dealAttention(deal, view.ws).map((note) => `${deal.name}: ${note.text}`));
  if (needle.includes("renew")) return notes.filter((line) => line.toLowerCase().includes("renewal")).concat(notes.length ? [] : ["No renewal is inside the window."]);
  if (needle.includes("proposal")) return notes.filter((line) => line.toLowerCase().includes("proposal")).concat(["Nothing else is waiting on a proposal."]).slice(0, 6);
  if (needle.includes("contract") || needle.includes("sign")) return notes.filter((line) => line.toLowerCase().includes("contract") || line.toLowerCase().includes("signature")).concat(["Checked the open deals."]).slice(0, 6);
  const lines = [
    overdue.length ? `${overdue.length} follow-up${overdue.length === 1 ? "" : "s"} overdue, starting with ${overdue[0].title}.` : "No overdue follow-ups.",
    untouched.length ? `${untouched.length} new lead${untouched.length === 1 ? "" : "s"} with no stage movement: ${untouched.map((lead) => lead.name).join(", ")}.` : "No untouched new leads.",
    qualified.length ? `${qualified.length} qualified lead${qualified.length === 1 ? "" : "s"} without a conversion: ${qualified.map((lead) => lead.name).join(", ")}.` : "No qualified lead is waiting to convert.",
    ...notes.slice(0, 4),
  ];
  if (!needle.trim()) return ["Ask about today’s work, proposals, contracts or renewals."];
  return lines;
}

export function Guide() {
  return (
    <div className="space-y-4">
      <Head kicker="Local only" title="How this studio works" detail="Nothing on this desk is written to SegmiQ. When the flow feels right, the same screens can be wired to the live CRM." />
      <ol className="list-decimal space-y-2 pl-5 text-[14px] text-sales-text-secondary">
        <li>Add a lead, or open The Pantry and convert it. A second conversion is refused.</li>
        <li>Move a deal only when the rule allows it. Westgate cannot be won until the contract is signed and a payment is received, unless a manager records an override.</li>
        <li>Stonechat’s discount waits for a manager.</li>
        <li>Winning opens a client and an onboarding record without asking you to type the commercial terms again.</li>
        <li>Switch to Harbour Media. Tatenda sees none of its records. Sign in as Lee Moyo to see that company alone.</li>
      </ol>
      <p className="text-[13px] text-sales-text-muted">WhatsApp, email, PDF and e-sign are named where they would connect. This studio does not pretend those calls succeeded.</p>
    </div>
  );
}

export function States({ loading }: { loading: boolean }) {
  return (
    <div className="space-y-6">
      <Head kicker="Reference" title="Screen states" detail="Empty, loading and a refused action, using the same components as the desk." />
      {loading ? <Bones /> : null}
      <Empty title="Your lead pipeline is ready." detail="Start by adding the first potential client." action="Add lead" />
      <Denied />
    </div>
  );
}

export function SignIn({ onEnter }: { onEnter: () => void }) {
  const view = useView();
  const northline = view.desk.workspaces.find((item) => item.id === "northline");
  const harbour = view.desk.workspaces.find((item) => item.id === "harbour");
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col justify-center px-5 py-10">
      <p className="text-[13px] text-sales-text-muted">Northline · marketing studio</p>
      <h1 className="mt-2 font-display text-[32px] font-semibold leading-none">Open the desk</h1>
      <p className="mt-3 text-[14px] text-sales-text-secondary">Pick who you are. This does not sign you into production SegmiQ.</p>
      <div className="mt-6 flex flex-col gap-2">
        {northline?.users.map((person) => (
          <button key={person.id} type="button" className={lineBtn} onClick={() => { view.run({ type: "setUser", userId: person.id, workspaceId: "northline" }); onEnter(); }}>{person.name} · {person.title}</button>
        ))}
        {harbour?.users.map((person) => (
          <button key={person.id} type="button" className={lineBtn} onClick={() => { view.run({ type: "setUser", userId: person.id, workspaceId: "harbour" }); onEnter(); }}>{person.name} · {harbour.name}</button>
        ))}
      </div>
    </div>
  );
}
