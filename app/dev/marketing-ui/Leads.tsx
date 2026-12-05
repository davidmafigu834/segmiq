"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { Bones, Head } from "../solar-ui/primitives";
import { ACTIVITY_LABELS, csvEscape, dayLabel, daysBetween, DISQUALIFY_REASONS, LEAD_FLOW, money, PRIORITY_LABELS, QUAL_LABELS, shortDay, SOURCE_LABELS, SOURCES } from "./labels";
import type { Screen } from "./nav";
import { canAssign, companyName, contactName, nextActivity, qualificationGap } from "./rules";
import { TODAY, type Activity, type ActivityType, type Lead, type LeadInput, type LeadStage, type Priority, type Source } from "./types";
import { ActivityForm, Denied, download, Empty, Field, field, inkBtn, limeBtn, lineBtn, Sheet, useView, who } from "./ui";

const PAGE = 12;
type Queue = "open" | "first" | "overdue" | "qualified" | "nurture" | "unassigned" | "closed";
type SortKey = "attention" | "newest" | "follow" | "company";

export function Leads({ loading, focus, onOpen }: { loading: boolean; focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [mode, setMode] = useState<"list" | "board">("list");
  const [queue, setQueue] = useState<Queue>("open");
  const [sort, setSort] = useState<SortKey>("attention");
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<LeadStage | "">("");
  const [source, setSource] = useState<Source | "">("");
  const [owner, setOwner] = useState("");
  const [priority, setPriority] = useState<Priority | "">("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [importing, setImporting] = useState(false);
  const canBulk = view.user ? canAssign(view.user) : false;
  const narrowed = useMemo(() => view.leads.filter((lead) => {
    const blob = `${lead.name} ${companyName(view.ws, lead.companyId)} ${contactName(view.ws, lead.contactId)} ${lead.services.map((id) => view.ws.services.find((service) => service.id === id)?.name ?? "").join(" ")}`.toLowerCase();
    if (q && !blob.includes(q.toLowerCase())) return false;
    if (source && lead.source !== source) return false;
    if (owner && lead.ownerId !== owner) return false;
    if (priority && lead.priority !== priority) return false;
    return true;
  }), [view.leads, view.ws, q, source, owner, priority]);
  const counts = useMemo(() => {
    const tally = { open: 0, first: 0, overdue: 0, qualified: 0, nurture: 0, unassigned: 0, closed: 0 };
    for (const lead of narrowed) {
      if (inQueue(lead, "open", view.activities)) tally.open += 1;
      if (inQueue(lead, "first", view.activities)) tally.first += 1;
      if (inQueue(lead, "overdue", view.activities)) tally.overdue += 1;
      if (inQueue(lead, "qualified", view.activities)) tally.qualified += 1;
      if (inQueue(lead, "nurture", view.activities)) tally.nurture += 1;
      if (inQueue(lead, "unassigned", view.activities)) tally.unassigned += 1;
      if (inQueue(lead, "closed", view.activities)) tally.closed += 1;
    }
    return tally;
  }, [narrowed, view.activities]);
  const rows = useMemo(() => {
    const matched = narrowed.filter((lead) => inQueue(lead, queue, view.activities) && (!stage || lead.stage === stage));
    return [...matched].sort((a, b) => compareLeads(a, b, sort, view));
  }, [narrowed, queue, stage, sort, view]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = rows.slice(safePage * PAGE, safePage * PAGE + PAGE);
  const pageIds = pageRows.map((lead) => lead.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const filterCount = [source, owner, priority, stage].filter(Boolean).length;
  const queues: { id: Queue; label: string }[] = [
    { id: "open", label: "Open" },
    { id: "first", label: "First call" },
    { id: "overdue", label: "Overdue" },
    { id: "qualified", label: "Ready to convert" },
    ...(canBulk ? [{ id: "unassigned" as const, label: "Unassigned" }] : []),
    { id: "nurture", label: "Nurture" },
    { id: "closed", label: "Closed" },
  ];
  const columns = boardColumns(queue, stage).filter((id) => queue === "open" || rows.some((lead) => lead.stage === id));
  if (view.user?.role === "account") return <Denied detail="Account managers work from clients, not the lead register." />;

  function pickQueue(next: Queue) {
    setQueue(next);
    setStage("");
    setPage(0);
    setSelected([]);
  }

  return (
    <div className="space-y-4">
      <Head kicker="Lead register" title="Leads" detail="Open is the working queue. Switch views when you need a first call, an overdue follow-up, or a lead ready to become a deal." action="New lead" onAction={() => onOpen("leads", "new")} />
      <div className="mk-views" role="toolbar" aria-label="Lead views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => pickQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => { setQ(event.target.value); setPage(0); }} placeholder="Search company, contact, or service" aria-label="Search leads" />
        <div className="mk-seg" role="group" aria-label="Layout">
          <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>List</button>
          <button type="button" aria-pressed={mode === "board"} onClick={() => setMode("board")}>Board</button>
        </div>
        <button type="button" className={filtersOpen || filterCount > 0 ? inkBtn : lineBtn} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
          {filterCount > 0 ? `Filters ${filterCount}` : "Filters"}
        </button>
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as SortKey)}>
            <option value="attention">Needs attention</option>
            <option value="follow">Next follow-up</option>
            <option value="newest">Newest</option>
            <option value="company">Company</option>
          </select>
        </label>
        <button type="button" className={lineBtn} onClick={() => setImporting(true)}>Import</button>
        <button type="button" className={lineBtn} onClick={() => exportLeads(rows, view)}>Export</button>
      </div>
      {filtersOpen ? (
        <div className="mk-filters">
          <select className={field} value={stage} onChange={(event) => { setStage(event.target.value as LeadStage | ""); setPage(0); }} aria-label="Stage">
            <option value="">All stages</option>
            {Object.entries(view.ws.settings.leadLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select className={field} value={source} onChange={(event) => { setSource(event.target.value as Source | ""); setPage(0); }} aria-label="Source">
            <option value="">All sources</option>
            {SOURCES.map((id) => <option key={id} value={id}>{SOURCE_LABELS[id]}</option>)}
          </select>
          <select className={field} value={owner} onChange={(event) => { setOwner(event.target.value); setPage(0); }} aria-label="Salesperson">
            <option value="">All salespeople</option>
            {view.ws.users.filter((person) => person.role === "salesperson" || person.role === "manager").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
          <select className={field} value={priority} onChange={(event) => { setPriority(event.target.value as Priority | ""); setPage(0); }} aria-label="Priority">
            <option value="">All priorities</option>
            {Object.entries(PRIORITY_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          {filterCount > 0 ? <button type="button" className={lineBtn} onClick={() => { setStage(""); setSource(""); setOwner(""); setPriority(""); setPage(0); }}>Clear filters</button> : null}
        </div>
      ) : null}
      {canBulk && selected.length > 0 ? (
        <div className="mk-bulk">
          <span className="text-[13px] font-semibold">{selected.length} selected</span>
          <select className={field} aria-label="Assign to" defaultValue="" onChange={(event) => { if (event.target.value) { view.run({ type: "bulkAssign", ids: selected, ownerId: event.target.value }); setSelected([]); } }}>
            <option value="">Assign to…</option>
            {view.ws.users.filter((person) => person.role === "salesperson").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
          <button type="button" className={lineBtn} onClick={() => setSelected([])}>Clear</button>
        </div>
      ) : null}
      {loading ? <Bones /> : view.leads.length === 0 ? (
        <Empty title="Your lead pipeline is ready." detail="Start by adding the first potential client." action="Add lead" onAction={() => onOpen("leads", "new")} />
      ) : rows.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search and filters." action="Show open leads" onAction={() => { pickQueue("open"); setQ(""); setSource(""); setOwner(""); setPriority(""); }} />
      ) : mode === "board" ? (
        <div className="so-board mk-board">
          {columns.map((id) => {
            const cards = rows.filter((lead) => lead.stage === id);
            return (
              <section key={id} className="so-col" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const leadId = event.dataTransfer.getData("text/plain"); if (leadId) view.run({ type: "moveLead", id: leadId, stage: id }); }}>
                <header className="so-col-head">
                  <h2 className="text-[14px] font-semibold">{view.ws.settings.leadLabels[id]}</h2>
                  <span className="tabular-nums text-[12px] text-sales-text-muted">{cards.length}</span>
                </header>
                <ul className="so-col-list">
                  {cards.length === 0 ? <li className="px-2 py-6 text-center text-[13px] text-sales-text-muted">None</li> : cards.map((lead) => <LeadCard key={lead.id} lead={lead} onOpen={() => onOpen("lead", lead.id)} />)}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <>
        <ul className="mk-stack">
          {pageRows.map((lead) => <LeadCard key={lead.id} lead={lead} showStage onOpen={() => onOpen("lead", lead.id)} />)}
        </ul>
        <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
          <table className="mk-table">
            <thead>
              <tr>
                {canBulk ? (
                  <th>
                    <input type="checkbox" checked={allOnPage} onChange={() => setSelected((current) => allOnPage ? current.filter((id) => !pageIds.includes(id)) : [...new Set([...current, ...pageIds])])} aria-label="Select leads on this page" />
                  </th>
                ) : null}
                <th><SortButton label="Company" active={sort === "company"} onClick={() => setSort("company")} /></th>
                <th>Stage</th>
                <th>Source</th>
                <th>Owner</th>
                <th><SortButton label="Next" active={sort === "follow"} onClick={() => setSort(sort === "follow" ? "attention" : "follow")} /></th>
                <th>Budget</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((lead) => {
                const next = nextActivity(view.activities, "lead", lead.id);
                const due = followLabel(next?.due);
                const service = lead.services.map((id) => view.ws.services.find((item) => item.id === id)?.name).filter(Boolean)[0];
                return (
                  <tr key={lead.id} className="mk-row" onClick={() => onOpen("lead", lead.id)}>
                    {canBulk ? (
                      <td data-label="" onClick={(event) => event.stopPropagation()}>
                        <input type="checkbox" checked={selected.includes(lead.id)} onChange={() => setSelected((current) => current.includes(lead.id) ? current.filter((id) => id !== lead.id) : [...current, lead.id])} aria-label={`Select ${companyName(view.ws, lead.companyId)}`} />
                      </td>
                    ) : null}
                    <td data-label="Company">
                      <span className="mk-lead">
                        <strong>{companyName(view.ws, lead.companyId)}</strong>
                        <span>{contactName(view.ws, lead.contactId)}{service ? ` · ${service}` : ""}{lead.priority === "high" ? " · High" : ""}</span>
                      </span>
                    </td>
                    <td data-label="Stage"><span className={stageClass(lead.stage)}>{view.ws.settings.leadLabels[lead.stage]}</span></td>
                    <td data-label="Source">{SOURCE_LABELS[lead.source]}</td>
                    <td data-label="Owner">{who(view, lead.ownerId)}</td>
                    <td data-label="Next"><span className={due.tone === "over" ? "mk-due is-over" : due.tone === "today" ? "mk-due is-today" : "mk-due"}>{due.text}</span></td>
                    <td data-label="Budget" className="tabular-nums">{lead.budgetMax != null ? money(lead.budgetMax, lead.currency) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 text-[13px] text-sales-text-secondary">
          <span>{rows.length} {rows.length === 1 ? "lead" : "leads"}{pageCount > 1 ? ` · page ${safePage + 1} of ${pageCount}` : ""}</span>
          {pageCount > 1 ? (
            <span className="flex gap-2">
              <button type="button" className={lineBtn} disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button>
              <button type="button" className={lineBtn} disabled={safePage + 1 >= pageCount} onClick={() => setPage(safePage + 1)}>Next</button>
            </span>
          ) : null}
        </div>
        </>
      )}
      {focus === "new" ? <NewLead onClose={() => onOpen("leads")} /> : null}
      {importing ? <ImportLeads onClose={() => setImporting(false)} /> : null}
    </div>
  );
}

function SortButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return <button type="button" className="mk-sort" aria-pressed={active} onClick={onClick}>{label}</button>;
}

function LeadCard({ lead, onOpen, showStage = false }: { lead: Lead; onOpen: () => void; showStage?: boolean }) {
  const view = useView();
  const next = nextActivity(view.activities, "lead", lead.id);
  const due = followLabel(next?.due);
  const picked = lead.services.map((id) => view.ws.services.find((item) => item.id === id)).filter((item) => item != null);
  const owner = who(view, lead.ownerId);
  const tone = due.tone === "over" ? "is-over" : due.tone === "today" ? "is-today" : "";
  return (
    <li>
      <button type="button" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", lead.id)} className={`mk-card ${tone}`} onClick={onOpen}>
        <span className="mk-card-top">
          <span className="mk-card-who">
            <span className="mk-card-co">{companyName(view.ws, lead.companyId)}</span>
            <span className="mk-card-person">{contactName(view.ws, lead.contactId)}</span>
          </span>
          {lead.budgetMax != null ? <span className="mk-card-money">{money(lead.budgetMax, lead.currency)}</span> : null}
        </span>
        <span className="mk-card-meta">
          {lead.priority === "high" ? <span className="mk-card-flag">High</span> : null}
          {showStage ? <span>{view.ws.settings.leadLabels[lead.stage]}</span> : null}
          <span>{SOURCE_LABELS[lead.source]}</span>
          {picked[0] ? <span>{picked.length > 1 ? `${picked[0].category} +${picked.length - 1}` : picked[0].category}</span> : null}
        </span>
        <span className="mk-card-foot">
          <span className="min-w-0">
            <span className={`mk-card-when ${due.tone === "over" ? "is-over" : ""}`}>{next ? due.text : "No follow-up"}</span>
            {next ? <span className="mk-card-what">{next.title}</span> : null}
          </span>
          <span className="mk-card-owner" title={owner}>{owner === "Unassigned" ? "—" : initials(owner)}</span>
        </span>
      </button>
    </li>
  );
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function inQueue(lead: Lead, queue: Queue, activities: Activity[]) {
  const next = nextActivity(activities, "lead", lead.id);
  if (queue === "open") return LEAD_FLOW.includes(lead.stage);
  if (queue === "first") return lead.stage === "new";
  if (queue === "overdue") return LEAD_FLOW.includes(lead.stage) && Boolean(next && next.due < TODAY);
  if (queue === "qualified") return lead.stage === "qualified";
  if (queue === "nurture") return lead.stage === "nurture";
  if (queue === "unassigned") return !lead.ownerId && lead.stage !== "converted" && lead.stage !== "disqualified";
  return lead.stage === "disqualified" || lead.stage === "converted";
}

function boardColumns(queue: Queue, stage: LeadStage | ""): LeadStage[] {
  if (stage) return [stage];
  if (queue === "first") return ["new"];
  if (queue === "qualified") return ["qualified"];
  if (queue === "nurture") return ["nurture"];
  if (queue === "closed") return ["disqualified", "converted"];
  return LEAD_FLOW;
}

function compareLeads(a: Lead, b: Lead, sort: SortKey, view: ReturnType<typeof useView>) {
  if (sort === "company") return companyName(view.ws, a.companyId).localeCompare(companyName(view.ws, b.companyId));
  if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
  if (sort === "follow") {
    const ad = nextActivity(view.activities, "lead", a.id)?.due ?? "9999-99-99";
    const bd = nextActivity(view.activities, "lead", b.id)?.due ?? "9999-99-99";
    if (ad !== bd) return ad.localeCompare(bd);
  }
  const follow = followRank(a, view.activities) - followRank(b, view.activities);
  if (follow !== 0) return follow;
  return a.createdAt.localeCompare(b.createdAt);
}

function followRank(lead: Lead, activities: Activity[]) {
  const next = nextActivity(activities, "lead", lead.id);
  if (next && next.due < TODAY) return daysBetween(next.due) * -1;
  if (next && next.due === TODAY) return 100;
  if (!next && lead.stage === "new") return 200;
  if (next) return 300 + daysBetween(TODAY, next.due);
  return 900;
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

function stageClass(stage: LeadStage) {
  if (stage === "qualified") return "mk-stage is-ready";
  if (stage === "disqualified") return "mk-stage is-stop";
  if (stage === "converted") return "mk-stage is-done";
  if (stage === "nurture") return "mk-stage is-wait";
  return "mk-stage";
}

export function LeadRecord({ id, onOpen }: { id: string; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [sheet, setSheet] = useState<null | "edit" | "activity" | "disqualify" | "nurture" | "convert" | "note">(null);
  const [activity, setActivity] = useState<ActivityType>("call");
  const lead = view.leads.find((row) => row.id === id);
  if (!lead) return <Empty title="This lead is not on your desk." detail="It may belong to someone else, or to another company." action="Back to leads" onAction={() => onOpen("leads")} />;
  const company = view.ws.companies.find((row) => row.id === lead.companyId);
  const contact = view.ws.contacts.find((row) => row.id === lead.contactId);
  const timeline = view.ws.activities.filter((row) => row.recordKind === "lead" && row.recordId === lead.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const next = nextActivity(view.activities, "lead", lead.id);
  const gap = qualificationGap(lead, view.ws.settings);
  const openActivity = (preset: ActivityType) => { setActivity(preset); setSheet("activity"); };
  const stageIndex = LEAD_FLOW.indexOf(lead.stage as (typeof LEAD_FLOW)[number]);
  const due = followLabel(next?.due);
  const services = lead.services.map((serviceId) => view.ws.services.find((service) => service.id === serviceId)?.name ?? serviceId);
  const needs = [lead.challenges, lead.currentSetup, lead.outcomes, lead.timeline, lead.requirements].some(Boolean);
  const ready = lead.stage === "qualified" && gap.length === 0 && !lead.convertedDealId;
  const website = company?.website ? (company.website.startsWith("http") ? company.website : `https://${company.website}`) : "";

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={() => onOpen("leads")}>Leads</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{SOURCE_LABELS[lead.source]} · {dayLabel(lead.createdAt)} · {who(view, lead.ownerId)}</p>
          <h1 className="mk-rec-title">{company?.name || lead.name}</h1>
          <p className="mk-rec-sub">
            {contact?.name ? `${contact.name}${contact.title ? `, ${contact.title}` : ""}` : "No contact yet"}
            {lead.priority === "high" ? " · High priority" : ""}
          </p>
        </div>
        <div className="mk-rec-actions">
          <button type="button" className={lineBtn} onClick={() => setSheet("edit")}>Edit</button>
          {lead.convertedDealId ? (
            <button type="button" className={limeBtn} onClick={() => onOpen("deal", lead.convertedDealId ?? undefined)}>Open deal</button>
          ) : ready ? (
            <button type="button" className={limeBtn} onClick={() => setSheet("convert")}>Convert to deal</button>
          ) : (
            <button type="button" className={limeBtn} onClick={() => openActivity("call")}>Log a call</button>
          )}
        </div>
      </header>
      {lead.stage === "disqualified" || lead.stage === "nurture" ? (
        <p className="mk-rec-banner">
          {lead.stage === "disqualified" ? `Disqualified. ${lead.disqualifyReason}` : `Nurture until ${dayLabel(lead.nurtureDate)}. ${lead.nurtureReason}`}
        </p>
      ) : null}
      <div className="mk-steps" role="tablist" aria-label="Lead stage">
        {LEAD_FLOW.map((stage, index) => (
          <button key={stage} type="button" className={`mk-step${stageIndex > index ? " is-past" : ""}`} aria-current={lead.stage === stage ? "step" : undefined} onClick={() => view.run({ type: "moveLead", id: lead.id, stage })}>
            {view.ws.settings.leadLabels[stage]}
          </button>
        ))}
      </div>
      <div className="mk-quiet">
        {lead.stage !== "converted" ? <button type="button" onClick={() => setSheet("disqualify")}>Disqualify</button> : null}
        {lead.stage !== "converted" && lead.stage !== "nurture" ? <button type="button" onClick={() => setSheet("nurture")}>Move to nurture</button> : null}
        {!ready && !lead.convertedDealId ? <button type="button" onClick={() => setSheet("convert")}>Convert to deal</button> : null}
      </div>
      <div className="mk-rec-grid">
        <aside className={`mk-next${due.tone === "over" ? " is-over" : due.tone === "today" ? " is-today" : ""}`}>
          <h2>Next</h2>
          {next ? (
            <>
              <p className="mk-next-title">{next.title}</p>
              <p className={due.tone === "over" ? "mk-due is-over" : "mk-next-when"}>{due.text}{next.start ? ` · ${next.start}` : ""}</p>
              <button type="button" className={`${inkBtn} mt-3`} onClick={() => view.run({ type: "completeActivity", id: next.id, outcome: "Done." })}>Mark done</button>
            </>
          ) : (
            <>
              <p className="mk-next-when">No follow-up is scheduled.</p>
              <button type="button" className={`${limeBtn} mt-3`} onClick={() => openActivity("followup")}>Schedule follow-up</button>
            </>
          )}
          {ready ? <p className="mk-next-when mt-3">Qualification is complete. This lead can become a deal.</p> : null}
        </aside>
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Contact</h2>
            <p className="mk-person-name">{contact?.name ?? "No contact"}</p>
            {contact?.title || contact?.decisionMaker ? <p className="mk-person-role">{[contact?.title, contact?.decisionMaker ? "Decision maker" : ""].filter(Boolean).join(" · ")}</p> : null}
            <div className="mk-person-links">
              {contact?.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
              {contact?.phone ? <a href={`tel:${contact.phone}`}>{contact.phone}</a> : null}
              {contact?.whatsapp ? <span>WhatsApp {contact.whatsapp}</span> : null}
            </div>
          </section>
          <section className="mk-panel">
            <h2>Business</h2>
            <dl className="mk-facts">
              <div><dt>Company</dt><dd>{company?.name || "—"}</dd></div>
              <div><dt>Industry</dt><dd>{company?.industry || "—"}</dd></div>
              <div><dt>Location</dt><dd>{company?.location || "—"}</dd></div>
              <div><dt>Size</dt><dd>{company?.size ? `${company.size} people` : "—"}</dd></div>
              {website ? <div><dt>Website</dt><dd><a href={website} target="_blank" rel="noreferrer">{company?.website}</a></dd></div> : null}
              {lead.budgetMax != null ? <div><dt>Budget</dt><dd>{lead.budgetMin != null ? `${money(lead.budgetMin, lead.currency)} – ` : "Up to "}{money(lead.budgetMax, lead.currency)}</dd></div> : null}
            </dl>
            {company?.description ? <p className="mk-note">{company.description}</p> : null}
          </section>
          <section className="mk-panel">
            <h2>What they need</h2>
            {services.length ? <div className="mk-log-types">{services.map((name) => <span key={name} className="mk-stage">{name}</span>)}</div> : <p className="mk-next-when">No service selected.</p>}
            {needs ? (
              <div className="mk-need-list">
                {lead.challenges ? <p><span>Challenges. </span>{lead.challenges}</p> : null}
                {lead.currentSetup ? <p><span>Current marketing. </span>{lead.currentSetup}</p> : null}
                {lead.outcomes ? <p><span>Outcomes. </span>{lead.outcomes}</p> : null}
                {lead.timeline ? <p><span>Timeline. </span>{lead.timeline}</p> : null}
                {lead.requirements ? <p><span>Other. </span>{lead.requirements}</p> : null}
              </div>
            ) : <button type="button" className={`${lineBtn} mt-3`} onClick={() => setSheet("edit")}>Add what they need</button>}
          </section>
          <section className="mk-panel">
            <h2>Qualification</h2>
            <p className="mk-next-when">{gap.length ? `Still needed: ${gap.map((key) => QUAL_LABELS[key]).join(", ")}.` : "The required answers are filled."}</p>
            <div className="mt-2">
              {(Object.keys(QUAL_LABELS) as Array<keyof typeof QUAL_LABELS>).map((key) => (
                <button key={key} type="button" className="mk-check" aria-pressed={lead.qualification[key]} onClick={() => view.run({ type: "updateLead", id: lead.id, patch: { qualification: { ...lead.qualification, [key]: !lead.qualification[key] } } })}>
                  <span className="mk-check-box" aria-hidden>{lead.qualification[key] ? "✓" : ""}</span>
                  {QUAL_LABELS[key]}
                </button>
              ))}
            </div>
          </section>
          <section className="mk-panel">
            <h2>Activity</h2>
            <div className="mk-log-types">
              {(["call", "whatsapp", "email", "meeting", "task", "note"] as ActivityType[]).map((type) => (
                <button key={type} type="button" className="mk-log-type" onClick={() => openActivity(type)}>{ACTIVITY_LABELS[type]}</button>
              ))}
            </div>
            <p className="mk-log-aside">Logging WhatsApp or email keeps it on this lead. Nothing is sent.</p>
            {timeline.length === 0 ? <p className="mk-next-when mt-3">No activity yet.</p> : (
              <ul className="mt-3">
                {timeline.map((item) => (
                  <li key={item.id} className="mk-time">
                    <div className="mk-time-top">
                      <span className="mk-time-kind">{ACTIVITY_LABELS[item.type]}</span>
                      <span className="mk-time-when">{dayLabel(item.createdAt)} · {item.status}</span>
                    </div>
                    <p className="mk-time-title">{item.title}</p>
                    {item.outcome || item.description ? <p className="mk-time-note">{item.outcome || item.description}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      {sheet === "activity" || sheet === "note" ? <ActivityForm recordKind="lead" recordId={lead.id} preset={activity} onClose={() => setSheet(null)} /> : null}
      {sheet === "edit" ? <EditLead lead={lead} onClose={() => setSheet(null)} /> : null}
      {sheet === "disqualify" ? <ReasonSheet title="Disqualify" reasons={DISQUALIFY_REASONS} onClose={() => setSheet(null)} onSave={(reason) => { view.run({ type: "moveLead", id: lead.id, stage: "disqualified", reason }); setSheet(null); }} /> : null}
      {sheet === "nurture" ? <NurtureSheet onClose={() => setSheet(null)} onSave={(reason, date) => { view.run({ type: "moveLead", id: lead.id, stage: "nurture", reason, nurtureDate: date }); setSheet(null); }} /> : null}
      {sheet === "convert" ? <ConvertSheet lead={lead} onClose={() => setSheet(null)} /> : null}
    </div>
  );
}

function NewLead({ onClose }: { onClose: () => void }) {
  const view = useView();
  const [form, setForm] = useState<LeadInput>({
    name: "", companyName: "", industry: "", website: "", location: "Harare", contactName: "", contactTitle: "", email: "", phone: "", whatsapp: "", source: "website", services: [], ownerId: view.user?.role === "salesperson" ? view.user.id : null, priority: "normal", budgetMin: null, budgetMax: null, notes: "",
  });
  const set = (patch: Partial<LeadInput>) => setForm((current) => ({ ...current, ...patch }));
  return (
    <Sheet title="New lead" onClose={onClose}>
      <Field label="Lead name"><input className={field} value={form.name} onChange={(event) => set({ name: event.target.value })} /></Field>
      <Field label="Company" hint="A matching company name is refused, so you do not create a duplicate."><input className={field} value={form.companyName} onChange={(event) => set({ companyName: event.target.value })} /></Field>
      <Field label="Industry"><input className={field} value={form.industry} onChange={(event) => set({ industry: event.target.value })} /></Field>
      <Field label="Contact"><input className={field} value={form.contactName} onChange={(event) => set({ contactName: event.target.value })} /></Field>
      <Field label="Email"><input className={field} value={form.email} onChange={(event) => set({ email: event.target.value })} /></Field>
      <Field label="Phone"><input className={field} value={form.phone} onChange={(event) => set({ phone: event.target.value })} /></Field>
      <Field label="WhatsApp number" hint="Stored for the live hub. Nothing is sent from this studio."><input className={field} value={form.whatsapp} onChange={(event) => set({ whatsapp: event.target.value })} /></Field>
      <Field label="Source">
        <select className={field} value={form.source} onChange={(event) => set({ source: event.target.value as Source })}>
          {SOURCES.map((id) => <option key={id} value={id}>{SOURCE_LABELS[id]}</option>)}
        </select>
      </Field>
      <Field label="Priority">
        <select className={field} value={form.priority} onChange={(event) => set({ priority: event.target.value as Priority })}>
          {Object.entries(PRIORITY_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </Field>
      <Field label="Budget max"><input className={field} type="number" value={form.budgetMax ?? ""} onChange={(event) => set({ budgetMax: event.target.value ? Number(event.target.value) : null })} /></Field>
      <div className="flex flex-wrap gap-2">
        {view.ws.services.filter((service) => service.active).map((service) => (
          <button key={service.id} type="button" className={form.services.includes(service.id) ? inkBtn : lineBtn} onClick={() => set({ services: form.services.includes(service.id) ? form.services.filter((id) => id !== service.id) : [...form.services, service.id] })}>{service.name}</button>
        ))}
      </div>
      <button type="button" className={limeBtn} onClick={() => view.run({ type: "createLead", input: form })}>Add lead</button>
    </Sheet>
  );
}

function EditLead({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const view = useView();
  const company = view.ws.companies.find((row) => row.id === lead.companyId);
  const contact = view.ws.contacts.find((row) => row.id === lead.contactId);
  const [industry, setIndustry] = useState(company?.industry ?? "");
  const [website, setWebsite] = useState(company?.website ?? "");
  const [source, setSource] = useState(lead.source);
  const [person, setPerson] = useState(contact?.name ?? "");
  const [job, setJob] = useState(contact?.title ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [challenges, setChallenges] = useState(lead.challenges);
  const [currentSetup, setCurrent] = useState(lead.currentSetup);
  const [outcomes, setOutcomes] = useState(lead.outcomes);
  const [timeline, setTimeline] = useState(lead.timeline);
  const [requirements, setRequirements] = useState(lead.requirements);
  const [budgetMax, setBudget] = useState(lead.budgetMax ?? "");
  const [priority, setPriority] = useState(lead.priority);
  const [services, setServices] = useState(lead.services);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function save() {
    if (company) view.run({ type: "updateCompany", id: company.id, patch: { industry, website } });
    if (contact) view.run({ type: "updateContact", id: contact.id, patch: { name: person, title: job, email, phone } });
    view.run({
      type: "updateLead",
      id: lead.id,
      patch: {
        challenges,
        currentSetup,
        outcomes,
        timeline,
        requirements,
        budgetMax: budgetMax === "" ? null : Number(budgetMax),
        priority,
        source,
        services,
      },
    });
    onClose();
  }

  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close" onClick={onClose} />
      <aside className="mk-log mk-edit" role="dialog" aria-modal="true" aria-labelledby="mk-edit-title">
        <header className="mk-log-head">
          <div className="min-w-0">
            <p className="mk-log-kicker">{company?.name ?? lead.name}</p>
            <h2 id="mk-edit-title">Edit lead</h2>
          </div>
          <button type="button" className="mk-log-x" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </header>
        <div className="mk-log-body">
          <p className="mk-edit-section">Business</p>
          <div className="so-add-pair">
            <Field label="Industry"><input className={field} value={industry} onChange={(event) => setIndustry(event.target.value)} /></Field>
            <Field label="Website"><input className={field} value={website} onChange={(event) => setWebsite(event.target.value)} /></Field>
          </div>
          <Field label="Source">
            <select className={field} value={source} onChange={(event) => setSource(event.target.value as Source)}>
              {SOURCES.map((id) => <option key={id} value={id}>{SOURCE_LABELS[id]}</option>)}
            </select>
          </Field>
          <p className="mk-edit-section">Contact</p>
          <div className="so-add-pair">
            <Field label="Name"><input className={field} value={person} onChange={(event) => setPerson(event.target.value)} /></Field>
            <Field label="Job title"><input className={field} value={job} onChange={(event) => setJob(event.target.value)} /></Field>
          </div>
          <div className="so-add-pair">
            <Field label="Email"><input className={field} value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
            <Field label="Phone"><input className={field} value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
          </div>
          <p className="mk-edit-section">What they need</p>
          <Field label="Challenges"><textarea className={field} value={challenges} onChange={(event) => setChallenges(event.target.value)} /></Field>
          <Field label="Current marketing"><textarea className={field} value={currentSetup} onChange={(event) => setCurrent(event.target.value)} /></Field>
          <Field label="Desired outcomes"><textarea className={field} value={outcomes} onChange={(event) => setOutcomes(event.target.value)} /></Field>
          <div className="so-add-pair">
            <Field label="Buying timeline"><input className={field} value={timeline} onChange={(event) => setTimeline(event.target.value)} /></Field>
            <Field label="Budget up to"><input className={field} type="number" value={budgetMax} onChange={(event) => setBudget(event.target.value)} /></Field>
          </div>
          <Field label="Other requirements"><textarea className={field} value={requirements} onChange={(event) => setRequirements(event.target.value)} /></Field>
          <p className="mk-edit-section">Interested services</p>
          <div className="mk-log-types">
            {view.ws.services.filter((service) => service.active || services.includes(service.id)).map((service) => (
              <button key={service.id} type="button" className="mk-log-type" aria-pressed={services.includes(service.id)} onClick={() => setServices((current) => current.includes(service.id) ? current.filter((id) => id !== service.id) : [...current, service.id])}>
                {service.name}
              </button>
            ))}
          </div>
          <p className="mk-edit-section">Priority</p>
          <div className="mk-log-types" role="group" aria-label="Priority">
            {(Object.keys(PRIORITY_LABELS) as Priority[]).map((id) => (
              <button key={id} type="button" className="mk-log-type" aria-pressed={priority === id} onClick={() => setPriority(id)}>{PRIORITY_LABELS[id]}</button>
            ))}
          </div>
        </div>
        <footer className="mk-log-foot">
          <button type="button" className={lineBtn} onClick={onClose}>Cancel</button>
          <button type="button" className={limeBtn} onClick={save}>Save</button>
        </footer>
      </aside>
    </>
  );
}

function ReasonSheet({ title, reasons, onClose, onSave }: { title: string; reasons: string[]; onClose: () => void; onSave: (reason: string) => void }) {
  const [reason, setReason] = useState(reasons[0]);
  return (
    <Sheet title={title} onClose={onClose}>
      <Field label="Reason">
        <select className={field} value={reason} onChange={(event) => setReason(event.target.value)}>
          {reasons.map((item) => <option key={item}>{item}</option>)}
        </select>
      </Field>
      <button type="button" className={limeBtn} onClick={() => onSave(reason)}>Save</button>
    </Sheet>
  );
}

function NurtureSheet({ onClose, onSave }: { onClose: () => void; onSave: (reason: string, date: string) => void }) {
  const [reason, setReason] = useState("");
  const [date, setDate] = useState("2027-02-02");
  return (
    <Sheet title="Move to nurture" onClose={onClose}>
      <Field label="Why this is waiting"><input className={field} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
      <Field label="Follow-up date"><input className={field} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <button type="button" className={limeBtn} onClick={() => onSave(reason, date)}>Save nurture</button>
    </Sheet>
  );
}

function ConvertSheet({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const view = useView();
  const [close, setClose] = useState("2026-12-20");
  return (
    <Sheet title="Convert to deal" onClose={onClose}>
      <p className="text-[14px] text-sales-text-secondary">The lead, company, contact and owner stay linked. A second conversion is refused.</p>
      <Field label="Expected close"><input className={field} type="date" value={close} onChange={(event) => setClose(event.target.value)} /></Field>
      <button type="button" className={limeBtn} onClick={() => view.run({ type: "convertLead", id: lead.id, expectedClose: close })}>Create deal</button>
    </Sheet>
  );
}

function ImportLeads({ onClose }: { onClose: () => void }) {
  const view = useView();
  const [text, setText] = useState("name,company,contact,email,phone,source\nAda Moyo,Ada Stores,Ada Moyo,ada@adastore.test,+263 77 111,referral");
  const rows = parseCsv(text);
  return (
    <Sheet title="Import leads" onClose={onClose}>
      <Field label="CSV" hint="Columns: name, company, contact, email, phone, source. Existing company names are skipped.">
        <textarea className={field} value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <p className="text-[13px] text-sales-text-secondary">{rows.length} row{rows.length === 1 ? "" : "s"} ready.</p>
      <ul className="text-[13px]">
        {rows.map((row) => {
          const dup = view.ws.companies.some((company) => company.name.toLowerCase() === row.companyName.toLowerCase());
          return <li key={`${row.companyName}-${row.email}`}>{row.name || row.companyName} · {row.companyName}{dup ? " · company already exists, this row will be skipped" : ""}</li>;
        })}
      </ul>
      <button type="button" className={limeBtn} onClick={() => { view.run({ type: "importLeads", rows }); onClose(); }}>Import</button>
    </Sheet>
  );
}

function parseCsv(text: string): LeadInput[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = split(lines[0]).map((cell) => cell.toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = split(line);
    const get = (name: string) => cells[headers.indexOf(name)] ?? "";
    const source = (SOURCES as string[]).includes(get("source")) ? get("source") as Source : "other";
    return {
      name: get("name"),
      companyName: get("company"),
      industry: "",
      website: "",
      location: "",
      contactName: get("contact") || get("name"),
      contactTitle: "",
      email: get("email"),
      phone: get("phone"),
      whatsapp: "",
      source,
      services: [],
      ownerId: null,
      priority: "normal",
      budgetMin: null,
      budgetMax: null,
      notes: "",
    };
  });
}

function split(line: string) {
  return line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
}

function exportLeads(rows: Lead[], view: ReturnType<typeof useView>) {
  const header = ["name", "company", "contact", "source", "stage", "owner", "budget"];
  const body = rows.map((lead) => [lead.name, companyName(view.ws, lead.companyId), contactName(view.ws, lead.contactId), lead.source, lead.stage, who(view, lead.ownerId), lead.budgetMax ?? ""].map(csvEscape).join(","));
  download("northline-leads.csv", [header.join(","), ...body].join("\n"));
}
