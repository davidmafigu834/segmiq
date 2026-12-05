"use client";

import { useMemo, useState } from "react";
import { Bones, Head } from "../solar-ui/primitives";
import { ACTIVITY_LABELS, BILLING_LABELS, dayLabel, daysBetween, DEAL_FLOW, LOST_REASONS, money, PROPOSAL_LABELS, shortDay } from "./labels";
import type { Screen } from "./nav";
import { closingGaps, companyName, contactName, dealAttention, finance, latestProposal, nextActivity } from "./rules";
import { TODAY, type ActivityType, type Deal, type DealStage, type ProposalStatus } from "./types";
import { ActivityForm, Empty, Field, field, inkBtn, limeBtn, lineBtn, Sheet, useView, who } from "./ui";
import { sumEconomics } from "./money";

const OPEN_STAGES: DealStage[] = ["discovery", "solution", "proposal", "review", "negotiation", "contract"];
const STAGE_SHORT: Record<DealStage, string> = {
  discovery: "Discovery",
  solution: "Solution",
  proposal: "Proposal",
  review: "Review",
  negotiation: "Negotiation",
  contract: "Contract",
  won: "Won",
  lost: "Lost",
};
type Queue = "open" | "follow" | "closing" | "won" | "lost";
type SortKey = "attention" | "value" | "close" | "newest";

export function Deals({ loading, focus, onOpen }: { loading: boolean; focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [mode, setMode] = useState<"board" | "list">("board");
  const [queue, setQueue] = useState<Queue>("open");
  const [sort, setSort] = useState<SortKey>("attention");
  const [stage, setStage] = useState<DealStage | "">(focus && OPEN_STAGES.includes(focus as DealStage) ? focus as DealStage : "");
  const [owner, setOwner] = useState("");
  const [q, setQ] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const narrowed = useMemo(() => view.deals.filter((deal) => {
    const blob = `${deal.name} ${companyName(view.ws, deal.companyId)} ${contactName(view.ws, deal.contactId)}`.toLowerCase();
    if (q && !blob.includes(q.toLowerCase())) return false;
    if (owner && deal.ownerId !== owner) return false;
    return true;
  }), [view.deals, view.ws, q, owner]);
  const counts = useMemo(() => {
    const tally = { open: 0, follow: 0, closing: 0, won: 0, lost: 0 };
    for (const deal of narrowed) {
      if (inQueue(deal, "open", view.ws)) tally.open += 1;
      if (inQueue(deal, "follow", view.ws)) tally.follow += 1;
      if (inQueue(deal, "closing", view.ws)) tally.closing += 1;
      if (inQueue(deal, "won", view.ws)) tally.won += 1;
      if (inQueue(deal, "lost", view.ws)) tally.lost += 1;
    }
    return tally;
  }, [narrowed, view.ws]);
  const rows = useMemo(() => {
    const matched = narrowed.filter((deal) => inQueue(deal, queue, view.ws) && (!stage || deal.stage === stage));
    return [...matched].sort((a, b) => compareDeals(a, b, sort, view.ws, view.activities));
  }, [narrowed, queue, stage, sort, view.ws, view.activities]);
  const figures = rows.reduce((sum, deal) => {
    const next = finance(deal, view.ws.payments);
    return { tcv: sum.tcv + next.tcv, mrr: sum.mrr + next.mrr };
  }, { tcv: 0, mrr: 0 });
  const filterCount = [stage, owner].filter(Boolean).length;
  const stageChoices: DealStage[] = queue === "won" ? ["won"] : queue === "lost" ? ["lost"] : OPEN_STAGES;
  const columns = boardColumns(queue, stage, rows);
  const queues: { id: Queue; label: string }[] = [
    { id: "open", label: "Open" },
    { id: "follow", label: "Follow-up" },
    { id: "closing", label: "Closing" },
    { id: "won", label: "Won" },
    { id: "lost", label: "Lost" },
  ];

  function pickQueue(next: Queue) {
    setQueue(next);
    setStage("");
  }

  return (
    <div className="space-y-4">
      <Head kicker="Pipeline" title="Deals" detail="Open is the working pipeline. Follow-up and closing pull the deals that need a next step or a date." action={view.user?.role === "account" ? undefined : "New deal"} onAction={() => onOpen("deals", "new")} />
      <div className="mk-views" role="toolbar" aria-label="Deal views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => pickQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{rows.length}</b> {rows.length === 1 ? "deal" : "deals"}</span>
        <span><b>{money(figures.tcv)}</b> estimated</span>
        {figures.mrr > 0 ? <span><b>{money(figures.mrr)}</b> / month</span> : null}
      </p>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search deal, company, or contact" aria-label="Search deals" />
        <div className="mk-seg" role="group" aria-label="Layout">
          <button type="button" aria-pressed={mode === "board"} onClick={() => setMode("board")}>Board</button>
          <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>List</button>
        </div>
        <button type="button" className={filtersOpen || filterCount > 0 ? inkBtn : lineBtn} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
          {filterCount > 0 ? `Filters ${filterCount}` : "Filters"}
        </button>
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as SortKey)}>
            <option value="attention">Needs attention</option>
            <option value="value">Highest value</option>
            <option value="close">Close date</option>
            <option value="newest">Newest</option>
          </select>
        </label>
      </div>
      {filtersOpen ? (
        <div className="mk-filters is-short">
          <select className={field} value={stage} aria-label="Stage" onChange={(event) => setStage(event.target.value as DealStage | "")}>
            <option value="">All stages</option>
            {stageChoices.map((id) => <option key={id} value={id}>{view.ws.settings.dealLabels[id]}</option>)}
          </select>
          <select className={field} value={owner} aria-label="Owner" onChange={(event) => setOwner(event.target.value)}>
            <option value="">All owners</option>
            {view.ws.users.filter((person) => person.role === "salesperson" || person.role === "manager").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
          {filterCount > 0 ? <button type="button" className={lineBtn} onClick={() => { setStage(""); setOwner(""); }}>Clear filters</button> : null}
        </div>
      ) : null}
      {loading ? <Bones /> : view.deals.length === 0 ? (
        <Empty title="Your pipeline is ready." detail="Convert a qualified lead, or create a deal for a company you already know." action="View leads" onAction={() => onOpen("leads")} />
      ) : rows.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search and filters." action="Show open deals" onAction={() => { pickQueue("open"); setQ(""); setOwner(""); }} />
      ) : mode === "board" ? (
        <>
          <div className={`so-board mk-board mk-pipe ${columns.length === 1 ? "is-one" : ""}`}>
            {columns.map((id) => {
              const cards = rows.filter((deal) => deal.stage === id);
              const value = cards.reduce((sum, deal) => sum + finance(deal, view.ws.payments).tcv, 0);
              return (
                <section key={id} className={cards.length === 0 && columns.length > 1 ? "so-col is-empty" : "so-col"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                  const dealId = event.dataTransfer.getData("text/plain");
                  if (dealId && id !== "lost") view.run({ type: "moveDeal", id: dealId, stage: id });
                }}>
                  <header className="so-col-head">
                    <h2 className="text-[14px] font-semibold">{cards.length === 0 && columns.length > 1 ? STAGE_SHORT[id] : view.ws.settings.dealLabels[id]}</h2>
                    <span className="mk-col-count">{cards.length}</span>
                  </header>
                  {value > 0 ? <p className="so-col-hint">{money(value)}</p> : null}
                  <ul className="so-col-list">
                    {cards.map((deal) => <DealCard key={deal.id} deal={deal} draggable onOpen={() => onOpen("deal", deal.id)} />)}
                  </ul>
                </section>
              );
            })}
          </div>
          <div className="mk-stack">
            {columns.map((id) => {
              const cards = rows.filter((deal) => deal.stage === id);
              if (cards.length === 0) return null;
              const value = cards.reduce((sum, deal) => sum + finance(deal, view.ws.payments).tcv, 0);
              return (
                <section key={id} className="mk-stage-block">
                  <p className="mk-stage-label"><span>{view.ws.settings.dealLabels[id]}</span><span>{cards.length} · {money(value)}</span></p>
                  <ul>
                    {cards.map((deal) => <li key={deal.id}><DealCard deal={deal} onOpen={() => onOpen("deal", deal.id)} /></li>)}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <ul className="mk-stack">
            {rows.map((deal) => <li key={deal.id}><DealCard deal={deal} showStage onOpen={() => onOpen("deal", deal.id)} /></li>)}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th>Deal</th>
                  <th>Stage</th>
                  <th><SortButton label="Value" active={sort === "value"} onClick={() => setSort("value")} /></th>
                  <th>Next</th>
                  <th><SortButton label="Close" active={sort === "close"} onClick={() => setSort("close")} /></th>
                  <th>Owner</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((deal) => {
                  const next = nextActivity(view.activities, "deal", deal.id);
                  const due = followLabel(next?.due);
                  const priced = finance(deal, view.ws.payments);
                  return (
                    <tr key={deal.id} className="mk-row" onClick={() => onOpen("deal", deal.id)}>
                      <td data-label="Deal">
                        <span className="mk-lead">
                          <strong>{deal.name}</strong>
                          <span>{companyName(view.ws, deal.companyId)} · {contactName(view.ws, deal.contactId)}</span>
                        </span>
                      </td>
                      <td data-label="Stage"><span className={dealStageClass(deal.stage)}>{view.ws.settings.dealLabels[deal.stage]}</span></td>
                      <td data-label="Value" className="tabular-nums">
                        <span className="mk-lead">
                          <strong>{money(priced.tcv)}</strong>
                          <span>{shapeLabel(priced)}</span>
                        </span>
                      </td>
                      <td data-label="Next"><span className={due.tone === "over" ? "mk-due is-over" : due.tone === "today" ? "mk-due is-today" : "mk-due"}>{deal.stage === "won" || deal.stage === "lost" ? "—" : due.text}</span></td>
                      <td data-label="Close">{deal.expectedClose ? shortDay(deal.expectedClose) : "—"}</td>
                      <td data-label="Owner">{who(view, deal.ownerId)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {focus === "new" ? <NewDeal onClose={() => onOpen("deals")} /> : null}
    </div>
  );
}

function SortButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return <button type="button" className="mk-sort" aria-pressed={active} onClick={onClick}>{label}</button>;
}

function DealCard({ deal, onOpen, showStage = false, draggable = false }: { deal: Deal; onOpen: () => void; showStage?: boolean; draggable?: boolean }) {
  const view = useView();
  const priced = finance(deal, view.ws.payments);
  const next = nextActivity(view.activities, "deal", deal.id);
  const due = followLabel(next?.due);
  const proposal = latestProposal(view.ws.proposals, deal.id);
  const notes = dealAttention(deal, view.ws);
  const owner = who(view, deal.ownerId);
  const open = deal.stage !== "won" && deal.stage !== "lost";
  const closeDays = deal.expectedClose ? daysBetween(deal.expectedClose) : null;
  const closeSoon = open && closeDays != null && closeDays >= -7;
  const overdue = open && (notes.some((note) => note.tone === "overdue") || due.tone === "over");
  const tone = overdue ? "is-over" : due.tone === "today" && open ? "is-today" : "";
  const shape = shapeLabel(priced);
  return (
    <button type="button" draggable={draggable} className={`mk-card ${tone}`} onDragStart={(event) => event.dataTransfer.setData("text/plain", deal.id)} onClick={onOpen}>
      <span className="mk-card-top">
        <span className="mk-card-who">
          <span className="mk-card-co">{deal.name}</span>
          <span className="mk-card-person">{companyName(view.ws, deal.companyId)} · {contactName(view.ws, deal.contactId)}</span>
        </span>
        <span className="mk-card-money">{money(priced.tcv)}</span>
      </span>
      <span className="mk-card-meta">
        {showStage ? <span>{view.ws.settings.dealLabels[deal.stage]}</span> : null}
        {shape !== "Unset" ? <span>{shape === "Recurring" ? `${money(priced.mrr)} / mo` : shape}</span> : null}
        {proposal ? <span>{PROPOSAL_LABELS[proposal.status]}</span> : null}
        {closeSoon ? <span className={closeDays != null && closeDays > 0 ? "mk-card-flag" : ""}>{closeDays != null && closeDays > 0 ? "Close passed" : `Close ${shortDay(deal.expectedClose)}`}</span> : null}
      </span>
      <span className="mk-card-foot">
        <span>
          {deal.stage === "won" ? <span className="mk-card-when">{deal.wonAt ? `Won ${shortDay(deal.wonAt)}` : "Won"}</span> : null}
          {deal.stage === "lost" ? <span className="mk-card-when">{deal.lostReason || "Lost"}</span> : null}
          {open ? <span className={`mk-card-when ${due.tone === "over" ? "is-over" : ""}`}>{next ? due.text : "No follow-up"}</span> : null}
          {open && next ? <span className="mk-card-what">{next.title}</span> : null}
        </span>
        <span className="mk-card-owner" title={owner}>{initials(owner)}</span>
      </span>
    </button>
  );
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "—";
}

function shapeLabel(priced: { mrr: number; oneOff: number }) {
  if (priced.mrr > 0 && priced.oneOff > 0) return "Mixed";
  if (priced.mrr > 0) return "Recurring";
  if (priced.oneOff > 0) return "Project";
  return "Unset";
}

function inQueue(deal: Deal, queue: Queue, ws: Parameters<typeof dealAttention>[1]) {
  const open = deal.stage !== "won" && deal.stage !== "lost";
  if (queue === "open") return open;
  if (queue === "won") return deal.stage === "won";
  if (queue === "lost") return deal.stage === "lost";
  if (queue === "closing") return open && Boolean(deal.expectedClose) && daysBetween(deal.expectedClose) >= -14;
  const notes = dealAttention(deal, ws);
  return open && notes.some((note) => note.id === "overdue" || note.id === "none" || note.id === "proposal" || note.id === "expired" || note.id === "close");
}

function boardColumns(queue: Queue, stage: DealStage | "", rows: Deal[]): DealStage[] {
  if (stage) return [stage];
  if (queue === "won") return ["won"];
  if (queue === "lost") return ["lost"];
  if (queue === "open") return OPEN_STAGES;
  const present = OPEN_STAGES.filter((id) => rows.some((deal) => deal.stage === id));
  return present.length > 0 ? present : OPEN_STAGES;
}

function compareDeals(a: Deal, b: Deal, sort: SortKey, ws: Parameters<typeof dealAttention>[1], activities: Parameters<typeof nextActivity>[0]) {
  if (sort === "value") return finance(b, ws.payments).tcv - finance(a, ws.payments).tcv;
  if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
  if (sort === "close") return (a.expectedClose || "9999-99-99").localeCompare(b.expectedClose || "9999-99-99");
  const rank = attentionRank(a, ws, activities) - attentionRank(b, ws, activities);
  if (rank !== 0) return rank;
  return (a.expectedClose || "9999-99-99").localeCompare(b.expectedClose || "9999-99-99");
}

function attentionRank(deal: Deal, ws: Parameters<typeof dealAttention>[1], activities: Parameters<typeof nextActivity>[0]) {
  if (deal.stage === "won" || deal.stage === "lost") return 800;
  const notes = dealAttention(deal, ws);
  if (notes.some((note) => note.tone === "overdue")) return 0;
  const next = nextActivity(activities, "deal", deal.id);
  if (next?.due === TODAY) return 100;
  if (!next) return 200;
  return 300 + Math.max(0, -daysBetween(next.due));
}

function followLabel(due?: string) {
  if (!due) return { text: "None scheduled", tone: "none" as const };
  const days = daysBetween(due);
  if (days > 1) return { text: `Overdue ${days} days`, tone: "over" as const };
  if (days === 1) return { text: "Overdue 1 day", tone: "over" as const };
  if (days === 0) return { text: "Today", tone: "today" as const };
  if (days === -1) return { text: "Tomorrow", tone: "soon" as const };
  return { text: shortDay(due), tone: "later" as const };
}

function dealStageClass(stage: DealStage) {
  if (stage === "won") return "mk-stage is-done";
  if (stage === "lost") return "mk-stage is-stop";
  if (stage === "contract" || stage === "negotiation") return "mk-stage is-ready";
  return "mk-stage";
}

function contractWord(status: string) {
  if (status === "preparing") return "Preparing";
  if (status === "issued") return "Issued";
  if (status === "signed") return "Signed";
  return status;
}

function NewDeal({ onClose }: { onClose: () => void }) {
  const view = useView();
  const [companyId, setCompanyId] = useState(view.companies[0]?.id ?? "");
  const contacts = view.contacts.filter((contact) => contact.companyId === companyId);
  const [contactId, setContactId] = useState(contacts[0]?.id ?? "");
  const [name, setName] = useState("");
  return (
    <Sheet title="New deal" onClose={onClose}>
      <Field label="Company">
        <select className={field} value={companyId} onChange={(event) => { setCompanyId(event.target.value); const next = view.contacts.find((contact) => contact.companyId === event.target.value); setContactId(next?.id ?? ""); }}>
          {view.companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
      </Field>
      <Field label="Contact">
        <select className={field} value={contactId} onChange={(event) => setContactId(event.target.value)}>
          {contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
        </select>
      </Field>
      <Field label="Deal name"><input className={field} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <button type="button" className={limeBtn} onClick={() => view.run({ type: "createDeal", companyId, contactId, name })}>Create deal</button>
    </Sheet>
  );
}

export function DealRecord({ id, onOpen }: { id: string; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const deal = view.deals.find((row) => row.id === id);
  const [sheet, setSheet] = useState<null | "activity" | "contract" | "payment" | "service">(null);
  const [activity, setActivity] = useState<ActivityType>("call");
  const [override, setOverride] = useState("");
  const [reason, setReason] = useState(LOST_REASONS[0]);
  const [losing, setLosing] = useState(false);
  const [reviseId, setReviseId] = useState<string | null>(null);
  const [reviseNote, setReviseNote] = useState("");
  if (!deal) return <Empty title="This deal is not on your desk." detail="It may belong to someone else." action="Back to deals" onAction={() => onOpen("deals")} />;
  const figures = finance(deal, view.ws.payments);
  const notes = dealAttention(deal, view.ws).filter((note) => note.id === "expired" || note.id === "close" || note.id === "renewal");
  const gaps = closingGaps(deal, view.ws);
  const proposal = latestProposal(view.ws.proposals, deal.id);
  const proposals = view.ws.proposals.filter((row) => row.dealId === deal.id).sort((a, b) => b.version - a.version);
  const contract = view.ws.contracts.find((row) => row.dealId === deal.id);
  const contact = view.ws.contacts.find((row) => row.id === deal.contactId);
  const people = view.ws.contacts.filter((row) => row.companyId === deal.companyId);
  const history = view.ws.audits.filter((row) => row.recordId === deal.id || view.ws.proposals.some((item) => item.id === row.recordId && item.dealId === deal.id));
  const timeline = view.ws.activities.filter((row) => row.recordKind === "deal" && row.recordId === deal.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const next = nextActivity(view.activities, "deal", deal.id);
  const due = followLabel(next?.due);
  const canManage = view.user?.role === "administrator" || view.user?.role === "manager";
  const open = deal.stage !== "won" && deal.stage !== "lost";
  const stageIndex = DEAL_FLOW.indexOf(deal.stage);
  const age = daysBetween(deal.stageEnteredAt);
  const discovery = [
    ["Met", /^\d{4}-\d{2}-\d{2}/.test(deal.discovery.meetingDate) ? dayLabel(deal.discovery.meetingDate) : deal.discovery.meetingDate],
    ["Objective", deal.discovery.objectives],
    ["Problem", deal.discovery.problems],
    ["Audience", deal.discovery.audience],
    ["Outcome", deal.discovery.outcomes],
    ["Current marketing", deal.discovery.existing],
    ["Who decides", deal.discovery.stakeholders],
    ["How they buy", deal.discovery.process],
    ["Budget", deal.discovery.budget],
    ["Start", /^\d{4}-\d{2}-\d{2}/.test(deal.discovery.start) ? dayLabel(deal.discovery.start) : deal.discovery.start],
  ].filter((row) => row[1]);
  const openActivity = (preset: ActivityType) => { setActivity(preset); setSheet("activity"); };

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={() => onOpen("deals")}>Deals</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{companyName(view.ws, deal.companyId)} · {who(view, deal.ownerId)} · {age === 1 ? "1 day in stage" : `${age} days in stage`}</p>
          <h1 className="mk-rec-title">{deal.name}</h1>
          <p className="mk-rec-sub">{contact?.name ? `${contact.name}${contact.title ? `, ${contact.title}` : ""}` : "No contact"} · close {deal.expectedClose ? dayLabel(deal.expectedClose) : "not set"} · {money(figures.tcv)}</p>
        </div>
        <div className="mk-rec-actions">
          <button type="button" className={limeBtn} onClick={() => openActivity("call")}>Log a call</button>
        </div>
      </header>
      {deal.stage === "lost" ? (
        <div className="mk-rec-banner">
          <p>Lost. {deal.lostReason || "No reason recorded."}{deal.competitor ? ` · ${deal.competitor}` : ""}{deal.objection ? ` · ${deal.objection}` : ""}</p>
          {canManage ? (
            <div className="mk-lost">
              <input className={field} value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Reopen reason" placeholder="Why it is coming back" />
              <button type="button" className={inkBtn} onClick={() => view.run({ type: "reopenDeal", id: deal.id, reason })}>Reopen</button>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mk-steps" role="tablist" aria-label="Deal stage">
        {DEAL_FLOW.map((stage, index) => (
          <button key={stage} type="button" className={`mk-step${stageIndex > index ? " is-past" : ""}`} aria-current={deal.stage === stage ? "step" : undefined} title={view.ws.settings.dealLabels[stage]} onClick={() => view.run({ type: "moveDeal", id: deal.id, stage, override: stage === "won" ? override : undefined })}>{STAGE_SHORT[stage]}</button>
        ))}
      </div>
      {open ? (
        <div className="mk-quiet">
          <button type="button" onClick={() => setLosing((current) => !current)}>{losing ? "Keep this deal" : "Mark lost"}</button>
        </div>
      ) : null}
      {losing && open ? (
        <div className="mk-lost">
          <select className={field} value={reason} aria-label="Lost reason" onChange={(event) => setReason(event.target.value)}>{LOST_REASONS.map((item) => <option key={item}>{item}</option>)}</select>
          <button type="button" className={lineBtn} onClick={() => view.run({ type: "moveDeal", id: deal.id, stage: "lost", reason })}>Mark lost</button>
        </div>
      ) : null}
      <div className="mk-rec-grid">
        <aside className={`mk-next${open && due.tone === "over" ? " is-over" : open && due.tone === "today" ? " is-today" : ""}`}>
          <h2>Next</h2>
          {open && next ? (
            <>
              <p className="mk-next-title">{next.title}</p>
              <p className={due.tone === "over" ? "mk-due is-over" : "mk-next-when"}>{due.text}{next.start ? ` · ${next.start}` : ""}</p>
              <button type="button" className={`${inkBtn} mt-3`} onClick={() => view.run({ type: "completeActivity", id: next.id, outcome: "Done." })}>Mark done</button>
            </>
          ) : open ? (
            <>
              <p className="mk-next-when">No follow-up is scheduled.</p>
              <button type="button" className={`${limeBtn} mt-3`} onClick={() => openActivity("followup")}>Schedule follow-up</button>
            </>
          ) : (
            <p className="mk-next-title">{deal.stage === "won" ? (deal.wonAt ? `Won ${dayLabel(deal.wonAt)}` : "Won") : "Lost"}</p>
          )}
          {notes.map((note) => <p key={note.id} className="mk-next-when">{note.text}</p>)}
          {open && gaps.length > 0 ? (
            <>
              <p className="mk-next-when">Still required before this can be won.</p>
              <ul className="mk-gap">{gaps.map((gap) => <li key={gap}>{gap}</li>)}</ul>
              {canManage ? (
                <input className={`${field} mt-3`} value={override} onChange={(event) => setOverride(event.target.value)} placeholder="Override reason" aria-label="Override reason" />
              ) : <p className="mk-next-when">A manager can override, and the reason is kept.</p>}
            </>
          ) : null}
        </aside>
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Value</h2>
            <p className="mk-money">{money(figures.tcv)}</p>
            <p className="mk-next-when">{shapeLabel(figures)}{figures.mrr > 0 ? ` · ${money(figures.mrr)} / month` : ""}</p>
            <dl className="mk-facts mt-3">
              <div><dt>Once-off</dt><dd>{money(figures.oneOff)}</dd></div>
              <div><dt>Annual</dt><dd>{money(figures.arr)}</dd></div>
              <div><dt>Contracted</dt><dd>{figures.contracted == null ? "Not set" : money(figures.contracted)}</dd></div>
              <div><dt>Invoiced</dt><dd>{money(figures.invoiced)}</dd></div>
              <div><dt>Received</dt><dd>{money(figures.received)}</dd></div>
              <div><dt>Outstanding</dt><dd>{figures.outstanding == null ? "No contract value yet" : money(figures.outstanding)}</dd></div>
              <div><dt>Proposal</dt><dd>{proposal ? PROPOSAL_LABELS[proposal.status] : "None"}</dd></div>
              <div><dt>Contract</dt><dd>{contract ? contractWord(contract.status) : "None"}</dd></div>
            </dl>
          </section>
          <section className="mk-panel">
            <h2>Services</h2>
            {deal.lines.length === 0 ? <p className="mk-next-when">No service yet.</p> : deal.lines.map((line) => {
              const economics = sumEconomics([line]);
              return (
                <div key={line.id} className="mk-line">
                  <div>
                    <p className="mk-line-name">{line.name}</p>
                    <p className="mk-line-meta">{BILLING_LABELS[line.billing]}{economics.tcv !== line.price ? ` · ${money(economics.tcv)} over the term` : ""}{line.discountPct > 0 ? ` · ${line.discountPct}% off` : ""}</p>
                    {open ? (
                      <div className="mk-line-edit">
                        <input className={field} type="number" defaultValue={line.price} aria-label={`${line.name} price`} onBlur={(event) => view.run({ type: "updateLine", dealId: deal.id, lineId: line.id, patch: { price: Number(event.target.value) } })} />
                        <input className={field} type="number" defaultValue={line.discountPct} aria-label={`${line.name} discount percent`} onBlur={(event) => view.run({ type: "updateLine", dealId: deal.id, lineId: line.id, patch: { discountPct: Number(event.target.value) } })} />
                        <button type="button" className="mk-text" onClick={() => view.run({ type: "removeLine", dealId: deal.id, lineId: line.id })}>Remove</button>
                      </div>
                    ) : null}
                  </div>
                  <p className="mk-line-money">{money(line.price, line.currency)}</p>
                </div>
              );
            })}
            {open ? <button type="button" className={`${lineBtn} mt-3`} onClick={() => setSheet("service")}>Add service</button> : null}
            {maxDiscount(deal) > view.ws.settings.discountApprovalPct ? (
              <p className="mk-next-when">Discount is above {view.ws.settings.discountApprovalPct}%. {deal.discountApproval === "approved" ? "Approved." : deal.discountApproval === "requested" ? "Waiting on a manager." : "Not requested."}</p>
            ) : null}
            {open && deal.discountApproval !== "approved" && maxDiscount(deal) > view.ws.settings.discountApprovalPct ? (
              canManage ? <button type="button" className={`${inkBtn} mt-3`} onClick={() => view.run({ type: "approveDiscount", id: deal.id })}>Approve discount</button> : <button type="button" className={`${lineBtn} mt-3`} onClick={() => view.run({ type: "requestDiscount", id: deal.id })}>Request approval</button>
            ) : null}
          </section>
          <section className="mk-panel">
            <h2>Proposal</h2>
            <p className="mk-log-aside">PDF generation is not connected. This is the saved proposal, not a file.</p>
            {proposals.length === 0 ? <p className="mk-next-when mt-3">No proposal yet.</p> : proposals.map((row) => (
              <article key={row.id} className="mk-line">
                <div>
                  <p className="mk-line-name">{row.number} · version {row.version}</p>
                  <p className="mk-line-meta">{PROPOSAL_LABELS[row.status]} · issued {dayLabel(row.issuedOn)} · valid {row.validUntil ? dayLabel(row.validUntil) : "—"} · {money(sumEconomics(row.lines).tcv)}</p>
                  {row.changeNote ? <p className="mk-time-note">{row.changeNote}</p> : null}
                  <div className="mk-log-types mt-2">
                    {(row.status === "draft" || row.status === "ready" ? (["ready", "sent"] as ProposalStatus[]) : (["viewed", "accepted", "rejected", "expired"] as ProposalStatus[])).map((status) => (
                      <button key={status} type="button" className="mk-log-type" onClick={() => view.run({ type: "setProposalStatus", id: row.id, status })}>{PROPOSAL_LABELS[status]}</button>
                    ))}
                    {row.status !== "draft" && row.status !== "ready" ? <button type="button" className="mk-log-type" onClick={() => setReviseId(row.id)}>Revise</button> : null}
                  </div>
                  {reviseId === row.id ? (
                    <div className="mk-lost">
                      <input className={field} value={reviseNote} onChange={(event) => setReviseNote(event.target.value)} placeholder="What changed" aria-label="What changed" />
                      <button type="button" className={inkBtn} onClick={() => { view.run({ type: "reviseProposal", id: row.id, changeNote: reviseNote }); setReviseId(null); setReviseNote(""); }}>Save revision</button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
            <button type="button" className={`${lineBtn} mt-3`} onClick={() => view.run({ type: "saveProposal", dealId: deal.id })}>New proposal draft</button>
          </section>
          <section className="mk-panel">
            <h2>Contract</h2>
            <p className="mk-log-aside">Electronic signature is not connected. Record the status and the file name you already have.</p>
            {contract ? (
              <dl className="mk-facts mt-3">
                <div><dt>Status</dt><dd>{contractWord(contract.status)}</dd></div>
                <div><dt>File</dt><dd>{contract.fileName || "No file name"}</dd></div>
                {contract.start ? <div><dt>Start</dt><dd>{dayLabel(contract.start)}</dd></div> : null}
                {contract.end ? <div><dt>End</dt><dd>{dayLabel(contract.end)}</dd></div> : null}
                {contract.terms ? <div><dt>Payment</dt><dd>{contract.terms}</dd></div> : null}
                {contract.cancellation ? <div><dt>Cancellation</dt><dd>{contract.cancellation}</dd></div> : null}
              </dl>
            ) : <p className="mk-next-when mt-3">No contract yet.</p>}
            <div className="mk-rec-actions mt-3">
              <button type="button" className={lineBtn} onClick={() => setSheet("contract")}>{contract ? "Update contract" : "Create contract"}</button>
              <button type="button" className={lineBtn} onClick={() => setSheet("payment")}>Record invoice or payment</button>
            </div>
          </section>
          <section className="mk-panel">
            <h2>People</h2>
            {people.length === 0 ? <p className="mk-next-when">No contacts on this company.</p> : people.map((person) => (
              <div key={person.id} className="mk-line">
                <div>
                  <p className="mk-line-name">{person.name}</p>
                  <p className="mk-line-meta">{[person.title, person.decisionMaker ? "Decision maker" : "", person.finance ? "Finance" : ""].filter(Boolean).join(" · ") || "Contact"}</p>
                  <button type="button" className="mk-text" onClick={() => view.run({ type: "updateContact", id: person.id, patch: { decisionMaker: !person.decisionMaker } })}>{person.decisionMaker ? "Unset decision maker" : "Mark decision maker"}</button>
                </div>
              </div>
            ))}
            {deal.leadId ? <button type="button" className="mk-text" onClick={() => onOpen("lead", deal.leadId ?? undefined)}>Open the lead this came from</button> : <p className="mk-next-when">{deal.expansion ? "Expansion. No new lead was created." : deal.renewal ? "Renewal. The previous contract is unchanged." : "Created directly on the company."}</p>}
          </section>
          <section className="mk-panel">
            <h2>Discovery</h2>
            {discovery.length === 0 ? <p className="mk-next-when">No discovery notes yet.</p> : (
              <div className="mk-need-list">
                {discovery.map(([label, value]) => <p key={label}><span>{label}. </span>{value}</p>)}
              </div>
            )}
          </section>
          <section className="mk-panel">
            <h2>Activity</h2>
            <div className="mk-log-types">
              {(["call", "whatsapp", "email", "meeting", "task", "note"] as ActivityType[]).map((type) => (
                <button key={type} type="button" className="mk-log-type" onClick={() => openActivity(type)}>{ACTIVITY_LABELS[type]}</button>
              ))}
            </div>
            <p className="mk-log-aside">Logging WhatsApp or email keeps it on this deal. Nothing is sent.</p>
            {timeline.length === 0 ? <p className="mk-next-when mt-3">No activity yet.</p> : (
              <ul className="mt-3">
                {timeline.map((item) => (
                  <li key={item.id} className="mk-time">
                    <div className="mk-time-top">
                      <span className="mk-time-kind">{ACTIVITY_LABELS[item.type]}</span>
                      <span className="mk-time-when">{dayLabel(item.due || item.createdAt)} · {item.status}</span>
                    </div>
                    <p className="mk-time-title">{item.title}</p>
                    {item.outcome || item.description ? <p className="mk-time-note">{item.outcome || item.description}</p> : null}
                    {item.status === "pending" && item.id !== next?.id ? <button type="button" className="mk-text" onClick={() => view.run({ type: "completeActivity", id: item.id, outcome: "Done." })}>Mark done</button> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="mk-panel">
            <h2>History</h2>
            {history.length === 0 ? <p className="mk-next-when">No history yet.</p> : (
              <ul>
                {history.map((row) => (
                  <li key={row.id} className="mk-time">
                    <div className="mk-time-top">
                      <span className="mk-time-kind">{row.action}</span>
                      <span className="mk-time-when">{dayLabel(row.at)} · {who(view, row.userId)}</span>
                    </div>
                    <p className="mk-time-title">{row.previous ? `${row.previous} → ` : ""}{row.next}{row.reason ? ` · ${row.reason}` : ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      {sheet === "activity" ? <ActivityForm recordKind="deal" recordId={deal.id} preset={activity} onClose={() => setSheet(null)} /> : null}
      {sheet === "service" ? <ServiceSheet dealId={deal.id} onClose={() => setSheet(null)} /> : null}
      {sheet === "contract" ? <ContractSheet dealId={deal.id} onClose={() => setSheet(null)} /> : null}
      {sheet === "payment" ? <PaymentSheet dealId={deal.id} onClose={() => setSheet(null)} /> : null}
    </div>
  );
}

function maxDiscount(deal: { lines: { discountPct: number }[] }) {
  return deal.lines.reduce((max, line) => Math.max(max, line.discountPct), 0);
}

function ServiceSheet({ dealId, onClose }: { dealId: string; onClose: () => void }) {
  const view = useView();
  return (
    <Sheet title="Add to the deal" onClose={onClose}>
      <p className="text-[13px] text-sales-text-secondary">The price is copied now. A later catalogue change does not rewrite this deal.</p>
      <div className="flex flex-col gap-2">
        {view.ws.services.filter((service) => service.active).map((service) => (
          <button key={service.id} type="button" className={lineBtn} onClick={() => { view.run({ type: "addService", dealId, serviceId: service.id }); onClose(); }}>{service.name} · {money(service.price)}</button>
        ))}
        {view.ws.packages.filter((pack) => pack.active).map((pack) => (
          <button key={pack.id} type="button" className={inkBtn} onClick={() => { view.run({ type: "addPackage", dealId, packageId: pack.id }); onClose(); }}>{pack.name} · {money(pack.price)}</button>
        ))}
      </div>
    </Sheet>
  );
}

function ContractSheet({ dealId, onClose }: { dealId: string; onClose: () => void }) {
  const view = useView();
  const current = view.ws.contracts.find((row) => row.dealId === dealId);
  const [status, setStatus] = useState(current?.status ?? "preparing");
  const [start, setStart] = useState(current?.start ?? "");
  const [end, setEnd] = useState(current?.end ?? "");
  const [terms, setTerms] = useState(current?.terms ?? "");
  const [cancellation, setCancellation] = useState(current?.cancellation ?? "");
  const [fileName, setFileName] = useState(current?.fileName ?? "");
  return (
    <Sheet title="Contract" onClose={onClose}>
      <Field label="Status">
        <select className={field} value={status} onChange={(event) => setStatus(event.target.value as "preparing" | "issued" | "signed")}>
          <option value="preparing">Preparing</option>
          <option value="issued">Issued</option>
          <option value="signed">Signed</option>
        </select>
      </Field>
      <Field label="Start"><input className={field} type="date" value={start} onChange={(event) => setStart(event.target.value)} /></Field>
      <Field label="End"><input className={field} type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
      <Field label="Payment terms"><input className={field} value={terms} onChange={(event) => setTerms(event.target.value)} /></Field>
      <Field label="Cancellation"><input className={field} value={cancellation} onChange={(event) => setCancellation(event.target.value)} /></Field>
      <Field label="Signed file name" hint="The name is stored. The file is not uploaded."><input className={field} value={fileName} onChange={(event) => setFileName(event.target.value)} /></Field>
      <button type="button" className={limeBtn} onClick={() => { view.run({ type: "saveContract", dealId, patch: { status, start, end, terms, cancellation, fileName } }); onClose(); }}>Save contract</button>
    </Sheet>
  );
}

function PaymentSheet({ dealId, onClose }: { dealId: string; onClose: () => void }) {
  const view = useView();
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<"invoice" | "received">("invoice");
  const [note, setNote] = useState("");
  return (
    <Sheet title="Invoice or payment" onClose={onClose}>
      <p className="text-[13px] text-sales-text-secondary">An invoice is not a payment. Received money is recorded on its own line.</p>
      <Field label="Kind">
        <select className={field} value={kind} onChange={(event) => setKind(event.target.value as "invoice" | "received")}>
          <option value="invoice">Invoice issued</option>
          <option value="received">Payment received</option>
        </select>
      </Field>
      <Field label="Amount"><input className={field} type="number" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
      <Field label="Note"><input className={field} value={note} onChange={(event) => setNote(event.target.value)} /></Field>
      <button type="button" className={limeBtn} onClick={() => { view.run({ type: "recordPayment", dealId, amount: Number(amount), kind, note }); onClose(); }}>Save</button>
    </Sheet>
  );
}
