"use client";

import { useEffect, useMemo, useState } from "react";
import { Head } from "../solar-ui/primitives";
import { ACTIVITY_LABELS, dayLabel, money, PROPOSAL_LABELS, shortDay, weekday } from "./labels";
import type { Screen } from "./nav";
import { sumEconomics } from "./money";
import { companyName } from "./rules";
import { TODAY, type ActivityType, type Contract, type Proposal, type ProposalStatus } from "./types";
import { ActivityForm, Empty, field, inkBtn, lineBtn, recordTitle, useView } from "./ui";

const VIEWS = ["all", "mine", "today", "upcoming", "overdue", "completed"] as const;

export function Activities({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [filter, setFilter] = useState<(typeof VIEWS)[number]>(focus ? "all" : "all");
  const [creating, setCreating] = useState(focus === "log" || focus === "task" || focus === "meeting");
  useEffect(() => {
    if (focus === "log" || focus === "task" || focus === "meeting") setCreating(true);
  }, [focus]);
  const preset: ActivityType = focus === "task" ? "task" : focus === "meeting" ? "meeting" : "call";
  const rows = view.activities.filter((activity) => {
    if (filter === "mine") return activity.ownerId === view.user?.id;
    if (filter === "today") return activity.due === TODAY && activity.status === "pending";
    if (filter === "upcoming") return activity.status === "pending" && activity.due > TODAY;
    if (filter === "overdue") return activity.status === "pending" && activity.due && activity.due < TODAY;
    if (filter === "completed") return activity.status === "completed";
    return true;
  });
  const open = view.activities.find((activity) => activity.id === focus);
  return (
    <div className="space-y-5">
      <Head kicker={`${view.activities.length}`} title="Activities" detail="Calls, meetings, follow-ups and notes. Completing one does not move a lead or a deal." action="Log activity" onAction={() => setCreating(true)} />
      <div className="flex gap-2 overflow-x-auto">
        {VIEWS.map((id) => <button key={id} type="button" className={filter === id ? inkBtn : lineBtn} onClick={() => setFilter(id)}>{id === "mine" ? "Mine" : id[0].toUpperCase() + id.slice(1)}</button>)}
      </div>
      {rows.length === 0 ? <Empty title="Nothing in this view." detail="Log a call, a meeting or a follow-up against a lead or deal." action="Log activity" onAction={() => setCreating(true)} /> : (
        <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
          {rows.map((activity) => (
            <li key={activity.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
              <button type="button" className="min-w-0 text-left" onClick={() => onOpen(activity.recordKind === "lead" ? "lead" : activity.recordKind === "deal" ? "deal" : activity.recordKind === "client" ? "client" : "companies", activity.recordId)}>
                <span className="block text-[14px] font-semibold">{activity.title}</span>
                <span className="block text-[13px] text-sales-text-secondary">{ACTIVITY_LABELS[activity.type]} · {recordTitle(activity.recordKind, activity.recordId, view)} · {activity.due ? shortDay(activity.due) : "No date"} · {activity.status}</span>
              </button>
              {activity.status === "pending" ? (
                <span className="flex gap-2">
                  <button type="button" className={inkBtn} onClick={() => view.run({ type: "completeActivity", id: activity.id, outcome: "Done." })}>Complete</button>
                  <button type="button" className={lineBtn} onClick={() => view.run({ type: "rescheduleActivity", id: activity.id, due: "2026-12-08" })}>Reschedule</button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {open ? <p className="text-[13px] text-sales-text-secondary">Selected: {open.title}. {open.description} {open.outcome}</p> : null}
      {creating ? <PickRecord preset={preset} onClose={() => { setCreating(false); onOpen("activities"); }} /> : null}
    </div>
  );
}

function PickRecord({ preset, due, onClose }: { preset: ActivityType; due?: string; onClose: () => void }) {
  const view = useView();
  const choices = [
    ...view.leads.filter((lead) => lead.stage !== "converted").map((lead) => ({ kind: "lead" as const, id: lead.id, label: lead.name })),
    ...view.deals.map((deal) => ({ kind: "deal" as const, id: deal.id, label: deal.name })),
  ];
  const first = choices[0];
  if (!first) return null;
  return <ActivityForm recordKind={first.kind} recordId={first.id} preset={preset} dueDefault={due} choices={choices} onClose={onClose} />;
}

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarPage({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [cursor, setCursor] = useState(TODAY);
  const [mode, setMode] = useState<"month" | "week" | "day">("month");
  const [adding, setAdding] = useState<string | null>(null);
  const cells = useMemo(() => monthCells("2026-12"), []);
  const week = weekOf(cursor);
  const items = view.activities.filter((activity) => activity.status !== "cancelled");
  const onDay = (day: string) => items.filter((activity) => activity.due === day).sort(byStart);
  const todayCount = onDay(TODAY).filter((activity) => activity.status === "pending").length;
  const overdue = items.filter((activity) => activity.status === "pending" && activity.due && activity.due < TODAY).sort((a, b) => a.due.localeCompare(b.due));
  const modes = [
    { id: "month" as const, label: "Month" },
    { id: "week" as const, label: "Week" },
    { id: "day" as const, label: "Day" },
  ];

  return (
    <div className="space-y-4">
      <Head kicker="December 2026" title="Calendar" detail="Follow-ups on your desk. Google Calendar is not connected." action="Log activity" onAction={() => setAdding(cursor)} />
      <div className="mk-views" role="toolbar" aria-label="Calendar views">
        {modes.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>{item.label}</button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{todayCount}</b> today</span>
        {overdue.length > 0 ? (
          <button type="button" onClick={() => setCursor(overdue[0].due)}><b>{overdue.length}</b> overdue</button>
        ) : <span><b>0</b> overdue</span>}
      </p>
      {mode === "month" ? (
        <div className="mk-cal">
          <div className="mk-cal-grid" aria-label="December 2026">
            {DOW.map((day) => <span key={day} className="mk-cal-dow">{day}</span>)}
            {cells.map((cell, index) => cell ? (
              <button
                key={cell}
                type="button"
                className={cell === TODAY ? "mk-cal-day is-today" : "mk-cal-day"}
                aria-pressed={cursor === cell}
                aria-label={onDay(cell).length ? `${weekday(cell)} ${shortDay(cell)}, ${onDay(cell).length} scheduled` : `${weekday(cell)} ${shortDay(cell)}`}
                onClick={() => setCursor(cell)}
              >
                <span className="mk-cal-num">{Number(cell.slice(8))}</span>
                <span className="mk-cal-dots" aria-hidden>
                  {onDay(cell).slice(0, 3).map((activity) => <span key={activity.id} className={activity.status === "pending" && activity.due < TODAY ? "mk-cal-dot is-over" : "mk-cal-dot"} />)}
                </span>
                <span className="mk-cal-pills">
                  {onDay(cell).slice(0, 2).map((activity) => <span key={activity.id} className={activity.status === "pending" && activity.due < TODAY ? "mk-cal-pill is-over" : "mk-cal-pill"}>{activity.title}</span>)}
                  {onDay(cell).length > 2 ? <span className="mk-cal-more">+{onDay(cell).length - 2}</span> : null}
                </span>
              </button>
            ) : <span key={`pad-${index}`} className="mk-cal-pad" />)}
          </div>
          <Agenda day={cursor} rows={onDay(cursor)} onOpen={onOpen} onAdd={() => setAdding(cursor)} />
        </div>
      ) : null}
      {mode === "week" ? (
        <div className="space-y-3">
          <StepNav label={`${shortDay(week[0])} – ${shortDay(week[6])}`} onPrev={() => setCursor(shift(week[0], -7))} onNext={() => setCursor(shift(week[6], 1))} />
          {week.map((day) => <Agenda key={day} day={day} rows={onDay(day)} onOpen={onOpen} onAdd={() => setAdding(day)} />)}
        </div>
      ) : null}
      {mode === "day" ? (
        <div className="space-y-3">
          <StepNav label={dayTitle(cursor)} onPrev={() => setCursor(shift(cursor, -1))} onNext={() => setCursor(shift(cursor, 1))} />
          <Agenda day={cursor} rows={onDay(cursor)} onOpen={onOpen} onAdd={() => setAdding(cursor)} />
        </div>
      ) : null}
      {adding ? <PickRecord preset="meeting" due={adding} onClose={() => setAdding(null)} /> : null}
    </div>
  );
}

function Agenda({ day, rows, onOpen, onAdd }: { day: string; rows: ReturnType<typeof useView>["activities"]; onOpen: (screen: Screen, id?: string) => void; onAdd: () => void }) {
  const view = useView();
  return (
    <section className="mk-panel mk-cal-agenda">
      <div className="mk-cal-agenda-head">
        <h2>{dayTitle(day)}</h2>
        <button type="button" onClick={onAdd}>Log on this day</button>
      </div>
      {rows.length === 0 ? <p className="mk-next-when">Nothing on {shortDay(day)}.</p> : (
        <div className="mk-cal-list">
          {rows.map((activity) => {
            const late = activity.status === "pending" && activity.due < TODAY;
            return (
              <button key={activity.id} type="button" className="mk-line" onClick={() => onOpen(recordScreen(activity.recordKind), activity.recordId)}>
                <span>
                  <span className="mk-line-name">{activity.title}</span>
                  <span className="mk-line-meta">{ACTIVITY_LABELS[activity.type]} · {recordTitle(activity.recordKind, activity.recordId, view)}{activity.status === "completed" ? " · Done" : ""}</span>
                </span>
                <span className={late ? "mk-card-when is-over" : "mk-card-when"}>{activity.start || "All day"}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function StepNav({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="mk-cal-nav">
      <button type="button" onClick={onPrev}>Previous</button>
      <span>{label}</span>
      <button type="button" onClick={onNext}>Next</button>
    </div>
  );
}

function dayTitle(day: string) {
  return day === TODAY ? `Today · ${shortDay(day)}` : `${weekday(day)} ${shortDay(day)}`;
}

function recordScreen(kind: string): Screen {
  if (kind === "lead") return "lead";
  if (kind === "deal") return "deal";
  if (kind === "client") return "client";
  if (kind === "company") return "company";
  return "activities";
}

function byStart(a: { start: string }, b: { start: string }) {
  if (a.start && !b.start) return -1;
  if (!a.start && b.start) return 1;
  return a.start.localeCompare(b.start);
}

function weekOf(iso: string) {
  const start = shift(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => shift(start, index));
}

function monthCells(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const first = new Date(year, mon - 1, 1);
  const pad = (first.getDay() + 6) % 7;
  const days = new Date(year, mon, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(`${month}-${String(day).padStart(2, "0")}`);
  return cells;
}

function shift(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

type DocQueue = "all" | "draft" | "sent" | "accepted" | "contracts";

export function Documents({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [queue, setQueue] = useState<DocQueue>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"company" | "value">("company");
  const dealIds = new Set(view.deals.map((deal) => deal.id));
  const papers = view.ws.proposals.filter((row) => dealIds.has(row.dealId)).map((row) => proposalPaper(row, view));
  const files = view.ws.contracts.filter((row) => dealIds.has(row.dealId)).map((row) => contractPaper(row, view));
  const query = q.trim().toLowerCase();
  const matchedPapers = papers.filter((row) => !query || `${row.number} ${row.company} ${row.deal} ${row.status}`.toLowerCase().includes(query));
  const matchedFiles = files.filter((row) => !query || `${row.company} ${row.deal} ${row.status} ${row.file}`.toLowerCase().includes(query));
  const counts = {
    all: matchedPapers.length,
    draft: matchedPapers.filter((row) => row.bucket === "draft").length,
    sent: matchedPapers.filter((row) => row.bucket === "sent").length,
    accepted: matchedPapers.filter((row) => row.bucket === "accepted").length,
    contracts: matchedFiles.length,
  };
  const queues: { id: DocQueue; label: string }[] = [
    { id: "all", label: "All" },
    { id: "draft", label: "Draft" },
    { id: "sent", label: "Sent" },
    { id: "accepted", label: "Accepted" },
    { id: "contracts", label: "Contracts" },
  ];
  const shownPapers = matchedPapers.filter((row) => queue === "all" || row.bucket === queue).sort((a, b) => {
    if (sort === "value" && b.value !== a.value) return b.value - a.value;
    return a.company.localeCompare(b.company) || a.number.localeCompare(b.number);
  });
  const shownFiles = [...matchedFiles].sort((a, b) => {
    if (sort === "value" && b.value !== a.value) return b.value - a.value;
    return a.company.localeCompare(b.company);
  });
  const showingContracts = queue === "contracts";
  const total = showingContracts ? shownFiles.reduce((sum, row) => sum + row.value, 0) : shownPapers.reduce((sum, row) => sum + row.value, 0);
  const waiting = shownFiles.filter((row) => row.raw.status !== "signed").length;

  return (
    <div className="space-y-4">
      <Head kicker="Files" title="Proposals & contracts" detail="Versions stay. A revision does not replace the copy that was sent. PDF export is not connected." />
      <div className="mk-views" role="toolbar" aria-label="Document views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => setQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{showingContracts ? shownFiles.length : shownPapers.length}</b> {showingContracts ? (shownFiles.length === 1 ? "contract" : "contracts") : (shownPapers.length === 1 ? "proposal" : "proposals")}</span>
        <span><b>{money(total)}</b></span>
        {showingContracts ? <span><b>{waiting}</b> awaiting signature</span> : null}
      </p>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search number, company, or deal" aria-label="Search documents" />
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "company" | "value")}>
            <option value="company">Company</option>
            <option value="value">Value</option>
          </select>
        </label>
      </div>
      {papers.length === 0 && files.length === 0 ? (
        <Empty title="No proposals yet." detail="Create a proposal from an open deal." action="View deals" onAction={() => onOpen("deals")} />
      ) : showingContracts && shownFiles.length === 0 ? (
        <Empty title="No contracts in this view." detail="A contract is recorded from the deal, after the proposal is accepted." action="Show all proposals" onAction={() => { setQueue("all"); setQ(""); }} />
      ) : !showingContracts && shownPapers.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search." action="Show all proposals" onAction={() => { setQueue("all"); setQ(""); }} />
      ) : showingContracts ? (
        <>
          <ul className="mk-stack">
            {shownFiles.map((row) => (
              <li key={row.raw.id}>
                <button type="button" className="mk-card" onClick={() => onOpen("deal", row.raw.dealId)}>
                  <span className="mk-card-top">
                    <span className="mk-card-who">
                      <span className="mk-card-co">{row.company}</span>
                      <span className="mk-card-person">{row.deal}</span>
                    </span>
                    <span className="mk-card-money">{money(row.value)}</span>
                  </span>
                  <span className="mk-card-meta"><span className={row.tone}>{row.status}</span></span>
                  <span className="mk-card-foot">
                    <span className="mk-card-when">{row.when}</span>
                    <span className="mk-card-what">{row.file}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "company"} onClick={() => setSort("company")}>Company</button></th>
                  <th>Status</th>
                  <th>Dates</th>
                  <th>File</th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "value"} onClick={() => setSort("value")}>Value</button></th>
                </tr>
              </thead>
              <tbody>
                {shownFiles.map((row) => (
                  <tr key={row.raw.id} className="mk-row" onClick={() => onOpen("deal", row.raw.dealId)}>
                    <td data-label="Company">
                      <span className="mk-lead">
                        <strong>{row.company}</strong>
                        <span>{row.deal}</span>
                      </span>
                    </td>
                    <td data-label="Status"><span className={row.tone}>{row.status}</span></td>
                    <td data-label="Dates">{row.when}</td>
                    <td data-label="File">{row.file}</td>
                    <td data-label="Value" className="tabular-nums">{money(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <ul className="mk-stack">
            {shownPapers.map((row) => (
              <li key={row.raw.id}>
                <button type="button" className={row.late ? "mk-card is-over" : "mk-card"} onClick={() => onOpen("deal", row.raw.dealId)}>
                  <span className="mk-card-top">
                    <span className="mk-card-who">
                      <span className="mk-card-co">{row.number}</span>
                      <span className="mk-card-person">{row.company} · {row.deal}</span>
                    </span>
                    <span className="mk-card-money">{money(row.value)}</span>
                  </span>
                  <span className="mk-card-meta">
                    <span className={row.tone}>{row.status}</span>
                    <span>v{row.raw.version}</span>
                  </span>
                  <span className="mk-card-foot">
                    <span className={row.late ? "mk-card-when is-over" : "mk-card-when"}>{row.when}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th>Proposal</th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "company"} onClick={() => setSort("company")}>Company</button></th>
                  <th>Status</th>
                  <th>When</th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "value"} onClick={() => setSort("value")}>Value</button></th>
                </tr>
              </thead>
              <tbody>
                {shownPapers.map((row) => (
                  <tr key={row.raw.id} className="mk-row" onClick={() => onOpen("deal", row.raw.dealId)}>
                    <td data-label="Proposal">
                      <span className="mk-lead">
                        <strong>{row.number}</strong>
                        <span>{row.deal} · v{row.raw.version}</span>
                      </span>
                    </td>
                    <td data-label="Company">{row.company}</td>
                    <td data-label="Status"><span className={row.tone}>{row.status}</span></td>
                    <td data-label="When">{row.when}</td>
                    <td data-label="Value" className="tabular-nums">{money(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function proposalPaper(row: Proposal, view: ReturnType<typeof useView>) {
  const deal = view.ws.deals.find((item) => item.id === row.dealId);
  const company = companyName(view.ws, deal?.companyId ?? "");
  const open = row.status === "sent" || row.status === "viewed";
  const late = open && Boolean(row.validUntil) && row.validUntil < TODAY;
  return {
    raw: row,
    number: row.number,
    deal: deal?.name ?? "Deal",
    company,
    value: sumEconomics(row.lines).tcv,
    status: PROPOSAL_LABELS[row.status],
    tone: proposalTone(row.status),
    bucket: proposalBucket(row.status),
    when: late ? `Validity ended ${shortDay(row.validUntil)}` : open && row.validUntil ? `Valid until ${shortDay(row.validUntil)}` : row.issuedOn ? `Issued ${shortDay(row.issuedOn)}` : "Not issued",
    late,
  };
}

function proposalBucket(status: ProposalStatus): Exclude<DocQueue, "all" | "contracts"> | "closed" {
  if (status === "accepted") return "accepted";
  if (status === "sent" || status === "viewed") return "sent";
  if (status === "rejected" || status === "expired") return "closed";
  return "draft";
}

function proposalTone(status: ProposalStatus) {
  if (status === "accepted") return "mk-stage is-done";
  if (status === "sent" || status === "viewed") return "mk-stage is-ready";
  if (status === "rejected" || status === "expired") return "mk-stage is-stop";
  return "mk-stage";
}

function contractPaper(row: Contract, view: ReturnType<typeof useView>) {
  const deal = view.ws.deals.find((item) => item.id === row.dealId);
  const dates = [row.start ? dayLabel(row.start) : "", row.end ? dayLabel(row.end) : ""].filter(Boolean).join(" – ");
  return {
    raw: row,
    deal: deal?.name ?? "Deal",
    company: companyName(view.ws, deal?.companyId ?? ""),
    value: deal ? sumEconomics(deal.lines).tcv : 0,
    status: row.status === "signed" ? "Signed" : row.status === "issued" ? "Awaiting signature" : "Preparing",
    tone: row.status === "signed" ? "mk-stage is-done" : row.status === "issued" ? "mk-stage is-ready" : "mk-stage",
    when: dates || "No dates",
    file: row.fileName || "No file on record",
  };
}
