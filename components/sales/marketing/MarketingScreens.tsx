"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bones, Head, inkBtn, limeBtn, lineBtn } from "@/components/sales/solar/desk";
import { MarketingSheet, SheetActions } from "@/components/sales/marketing/MarketingSheet";
import type { SalesDashboardData } from "@/lib/sales/get-sales-dashboard-data";
import type { QuoteListRow, QuotesPayload } from "@/lib/sales/quotes/types";
import type { LeadsDirectoryPayload, LeadDirectoryRow } from "@/lib/sales/leads-directory/types";
import type { SalesTaskItem, SalesTasksPayload } from "@/lib/sales/tasks/types";
import "./marketing-desk.css";

export type MarketingRow = {
  id: string;
  href?: string;
  title: string;
  meta: string;
  stage?: string;
  values: string[];
  queues: string[];
};

export function MarketingRegister({
  kicker,
  title,
  detail,
  columns,
  rows,
  views,
  searchPlaceholder,
  noun,
  nounPlural,
  emptyTitle,
  emptyDetail,
}: {
  kicker: string;
  title: string;
  detail: string;
  columns: string[];
  rows: MarketingRow[];
  views: { id: string; label: string }[];
  searchPlaceholder: string;
  noun: string;
  nounPlural?: string;
  emptyTitle: string;
  emptyDetail: string;
}) {
  const [queue, setQueue] = useState(views[0]?.id ?? "all");
  const [query, setQuery] = useState("");
  const counts = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const view of views) tally[view.id] = rows.filter((row) => row.queues.includes(view.id)).length;
    return tally;
  }, [rows, views]);
  const visible = rows.filter((row) => {
    if (!row.queues.includes(queue)) return false;
    const blob = `${row.title} ${row.meta} ${row.stage ?? ""} ${row.values.join(" ")}`.toLowerCase();
    return !query || blob.includes(query.toLowerCase());
  });

  return (
    <div className="space-y-4">
      <Head kicker={kicker} title={title} detail={detail} />
      <div className="mk-views" role="toolbar" aria-label={`${title} views`}>
        {views.map((view) => (
          <button key={view.id} type="button" className="mk-view" aria-pressed={queue === view.id} onClick={() => setQueue(view.id)}>
            {view.label}
            <b>{counts[view.id] ?? 0}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum"><span><b>{visible.length}</b> {visible.length === 1 ? noun : nounPlural ?? `${noun}s`}</span></p>
      <div className="mk-tools">
        <input className="mk-field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label={`Search ${title}`} />
      </div>
      {visible.length === 0 ? (
        <div className="mk-panel">
          <p className="text-[15px] font-semibold">{rows.length === 0 ? emptyTitle : "Nothing in this view."}</p>
          <p className="mk-next-when">{rows.length === 0 ? emptyDetail : "Try another view, or clear the search."}</p>
        </div>
      ) : (
        <>
          <ul className="mk-stack">
            {visible.map((row) => (
              <li key={row.id}>
                <RowLink row={row} className="mk-card">
                  <span className="mk-card-top">
                    <span className="mk-card-who">
                      <span className="mk-card-co">{row.title}</span>
                      <span className="mk-card-person">{row.meta}</span>
                    </span>
                    {row.values[0] ? <span className="mk-card-money">{row.values[0]}</span> : null}
                  </span>
                  <span className="mk-card-meta">
                    {row.stage ? <span>{row.stage}</span> : null}
                    {row.values.slice(1).filter(Boolean).map((value) => <span key={value}>{value}</span>)}
                  </span>
                </RowLink>
              </li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  {columns.map((column) => <th key={column}>{column}</th>)}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id} className="mk-row">
                    <td>
                      <RowLink row={row} className="mk-lead">
                        <strong>{row.title}</strong>
                        <span>{row.meta}</span>
                      </RowLink>
                    </td>
                    {row.stage != null ? <td><span className="mk-stage">{row.stage}</span></td> : null}
                    {row.values.map((value, index) => <td key={`${row.id}-${index}`}>{value || "—"}</td>)}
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

function RowLink({ row, className, children }: { row: MarketingRow; className: string; children: ReactNode }) {
  if (!row.href) return <span className={className}>{children}</span>;
  return <Link href={row.href} className={className}>{children}</Link>;
}

function hello(name: string) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${part}, ${name}`;
}

export function MarketingToday({
  firstName,
  data,
  onNewLead,
}: {
  firstName: string;
  data: SalesDashboardData;
  onNewLead?: () => void;
}) {
  const open = data.pipelineSnapshot.reduce((sum, stage) => sum + stage.dealCount, 0);
  const overdue = data.kpis.find((item) => item.id === "followups");
  const metrics = data.kpis.slice(0, 4);
  const stages = data.pipelineSnapshot.filter((stage) => stage.dealCount > 0);
  return (
    <div className="space-y-4">
      <Head
        kicker="Today"
        title={hello(firstName)}
        detail={overdue ? `${overdue.value} follow-ups on the desk. ${open} open deal${open === 1 ? "" : "s"}.` : `${open} open deal${open === 1 ? "" : "s"}.`}
        action={onNewLead ? "New lead" : undefined}
        onAction={onNewLead}
      />
      <section className="mk-panel">
        <h2>Today</h2>
        {data.recentActivity.length === 0 ? <p className="mk-next-when">Nothing scheduled for you today.</p> : data.recentActivity.slice(0, 6).map((item) => (
          <Link key={item.id} href={item.href || "/sales/tasks"} className="mk-line">
            <span>
              <span className="mk-line-name">{item.title}</span>
              <span className="mk-line-meta">{[item.detail, item.timeLabel].filter(Boolean).join(" · ")}</span>
            </span>
          </Link>
        ))}
      </section>
      <div className="mk-metrics">
        {metrics.map((item) => (
          <Link key={item.id} href={item.href || "/sales/pipeline"} className="mk-metric">
            <em>{item.label}</em>
            <strong>{item.value}</strong>
          </Link>
        ))}
      </div>
      <div className="mk-dash">
        <div className="mk-dash-main">
          <section className="mk-panel">
            <h2>Needs a move</h2>
            {data.priorityDeals.length === 0 ? <p className="mk-next-when">No stalled deals.</p> : data.priorityDeals.slice(0, 5).map((deal) => (
              <Link key={deal.id} href={deal.href || `/sales/pipeline?deal=${deal.dealId}`} className="mk-line">
                <span>
                  <span className="mk-line-name">{deal.name}</span>
                  <span className="mk-line-meta">{[deal.stageLabel, deal.attentionReason].filter(Boolean).join(" · ")}</span>
                </span>
                {deal.atRisk ? <span className="mk-card-when is-over">Overdue</span> : <span className="mk-line-money">{deal.valueLabel}</span>}
              </Link>
            ))}
          </section>
          <section className="mk-panel">
            <h2>Pipeline</h2>
            {stages.length === 0 ? <p className="mk-next-when">No open deals.</p> : stages.map((stage) => (
              <Link key={stage.id} href={stage.href || "/sales/pipeline"} className="mk-line">
                <span>
                  <span className="mk-line-name">{stage.label}</span>
                  <span className="mk-line-meta">{stage.dealCount} {stage.dealCount === 1 ? "deal" : "deals"}</span>
                </span>
                <span className="mk-line-money">{stage.valueLabel}</span>
              </Link>
            ))}
          </section>
        </div>
        <div className="mk-dash-side">
          <section className="mk-panel">
            <h2>My results</h2>
            <dl className="mk-facts">
              {data.funnel.map((stage) => (
                <div key={stage.id}><dt>{stage.label}</dt><dd>{stage.count}</dd></div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

const ACTIVITY_VIEWS = [
  { id: "all", label: "All" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "completed", label: "Completed" },
] as const;

function taskQueue(task: SalesTaskItem, today: string) {
  const day = (task.dueAt || task.deadlineAt || "").slice(0, 10);
  if (task.completed || task.status === "completed") return "completed";
  if (task.schedule.overdue || task.status === "overdue" || (day && day < today)) return "overdue";
  if (day === today) return "today";
  if (day && day > today) return "upcoming";
  return "all";
}

export function MarketingActivities() {
  const [tasks, setTasks] = useState<SalesTaskItem[]>([]);
  const [filter, setFilter] = useState<(typeof ACTIVITY_VIEWS)[number]["id"]>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [leadId, setLeadId] = useState("");
  const [note, setNote] = useState("");
  const [leadChoices, setLeadChoices] = useState<LeadDirectoryRow[]>([]);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/sales/tasks?view=mine")
      .then((res) => res.json())
      .then((json: SalesTasksPayload & { error?: string }) => {
        if (cancelled) return;
        setTasks(json.tasks ?? []);
        setError(json.error ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load activities.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!creating || leadChoices.length > 0) return;
    const params = new URLSearchParams({ period: "all", page: "1", pageSize: "100", stage: "all", source: "all", intent: "all", attention: "none" });
    void fetch(`/api/sales/leads?${params}`).then((res) => res.json()).then((json: LeadsDirectoryPayload) => {
      setLeadChoices(json.leads ?? []);
      setLeadId((current) => current || json.leads?.[0]?.id || "");
    }).catch(() => undefined);
  }, [creating, leadChoices.length]);

  const rows = tasks.filter((task) => filter === "all" || taskQueue(task, today) === filter);

  async function complete(task: SalesTaskItem) {
    const res = await fetch(`/api/leads/${task.leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ follow_up_date: null }),
    });
    if (!res.ok) {
      setError("Could not complete that activity.");
      return;
    }
    setTasks((current) => current.map((row) => (row.id === task.id ? { ...row, completed: true, status: "completed" } : row)));
  }

  async function reschedule(task: SalesTaskItem, due: string) {
    const res = await fetch(`/api/leads/${task.leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ follow_up_date: due }),
    });
    if (!res.ok) {
      setError("Could not reschedule that activity.");
      return;
    }
    setTasks((current) => current.map((row) => (row.id === task.id ? { ...row, dueAt: due, deadlineAt: due, status: "pending" } : row)));
  }

  async function logActivity() {
    if (!leadId) return;
    const callbackAt = new Date(Date.now() + 86400000).toISOString();
    const res = await fetch(`/api/leads/${leadId}/log-call`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reachOutcome: "reached", result: "follow_up", reason: note.trim() || "Follow up", callbackAt, notes: note.trim() || undefined }),
    });
    if (!res.ok) {
      setError("Could not log that activity.");
      return;
    }
    setCreating(false);
    setNote("");
    window.location.assign("/sales/tasks");
  }

  return (
    <div className="space-y-4">
      <Head kicker={String(tasks.length)} title="Activities" detail="Calls, meetings, follow-ups and notes. Completing one clears the follow-up date on the lead." action="Log activity" onAction={() => setCreating(true)} />
      <div className="mk-views" role="toolbar" aria-label="Activity views">
        {ACTIVITY_VIEWS.map((view) => (
          <button key={view.id} type="button" className="mk-view" aria-pressed={filter === view.id} onClick={() => setFilter(view.id)}>
            {view.label}
            <b>{view.id === "all" ? tasks.length : tasks.filter((task) => taskQueue(task, today) === view.id).length}</b>
          </button>
        ))}
      </div>
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {loading ? <section className="overflow-hidden rounded-[6px] border border-sales-border bg-sales-surface"><Bones /></section> : rows.length === 0 ? (
        <div className="mk-panel">
          <p className="text-[15px] font-semibold">Nothing in this view.</p>
          <p className="mk-next-when">Log a call or a follow-up against a lead.</p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
          {rows.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
              <Link href={task.leadHref || `/sales/leads?lead=${task.leadId}`} className="min-w-0">
                <span className="mk-line-name">{task.title}</span>
                <span className="mk-line-meta">{[task.typeLabel, task.relatedName, task.schedule.label].filter(Boolean).join(" · ")}</span>
              </Link>
              {task.status !== "completed" && !task.completed ? (
                <span className="flex flex-wrap gap-2">
                  <button type="button" className={inkBtn} onClick={() => void complete(task)}>Complete</button>
                  <label className="sr-only" htmlFor={`due-${task.id}`}>Reschedule</label>
                  <input id={`due-${task.id}`} className="mk-field" type="date" aria-label={`Reschedule ${task.title}`} onChange={(event) => { if (event.target.value) void reschedule(task, event.target.value); }} />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {creating ? (
        <MarketingSheet title="Log a call" kicker="Activities" detail="This stays on the lead. Nothing is sent." onClose={() => setCreating(false)}>
          <form className="so-form" onSubmit={(event) => { event.preventDefault(); void logActivity(); }}>
            <label className="so-label">
              On this record
              <select className="so-field" value={leadId} aria-label="Lead" onChange={(event) => setLeadId(event.target.value)}>
                {leadChoices.map((lead) => <option key={lead.id} value={lead.id}>{lead.company || lead.name || "Lead"}</option>)}
              </select>
            </label>
            <label className="so-label">
              Notes
              <textarea className="so-field" value={note} onChange={(event) => setNote(event.target.value)} placeholder="What they said, and what you agreed." />
            </label>
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <SheetActions submitLabel="Save" onClose={() => setCreating(false)} />
          </form>
        </MarketingSheet>
      ) : null}
    </div>
  );
}

export type CalendarEvent = {
  id: string;
  title: string;
  meta: string;
  day: string;
  href: string;
};

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthCells(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const first = new Date(year, mon - 1, 1);
  const pad = (first.getDay() + 6) % 7;
  const days = new Date(year, mon, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(`${month}-${String(day).padStart(2, "0")}`);
  return cells;
}

function addMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(year, mon - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
}

function shift(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function MarketingCalendar({ events }: { events: CalendarEvent[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [cursor, setCursor] = useState(today);
  const [mode, setMode] = useState<"month" | "week" | "day">("month");
  const month = cursor.slice(0, 7);
  const cells = monthCells(month);
  const onDay = (day: string) => events.filter((event) => event.day === day);
  const overdue = events.filter((event) => event.day < today);
  const start = shift(cursor, -((new Date(`${cursor}T12:00:00`).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, index) => shift(start, index));
  const monthName = new Date(`${month}-01T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <div className="space-y-4">
      <Head kicker={monthName} title="Calendar" detail="Follow-ups and next steps on your desk." />
      <div className="mk-views" role="toolbar" aria-label="Calendar views">
        {(["month", "week", "day"] as const).map((id) => (
          <button key={id} type="button" className="mk-view" aria-pressed={mode === id} onClick={() => setMode(id)}>{id[0].toUpperCase() + id.slice(1)}</button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{onDay(today).length}</b> today</span>
        <span><b>{overdue.length}</b> overdue</span>
      </p>
      {mode === "month" ? (
        <div className="mk-cal">
          <div className="mk-cal-nav">
            <button type="button" onClick={() => setCursor(addMonth(month, -1))}>Previous</button>
            <span>{monthName}</span>
            <button type="button" onClick={() => setCursor(addMonth(month, 1))}>Next</button>
          </div>
          <div className="mk-cal-grid" aria-label={monthName}>
            {DOW.map((day) => <span key={day} className="mk-cal-dow">{day}</span>)}
            {cells.map((cell, index) => cell ? (
              <button key={cell} type="button" className={cell === today ? "mk-cal-day is-today" : "mk-cal-day"} aria-pressed={cursor === cell} onClick={() => setCursor(cell)}>
                <span className="mk-cal-num">{Number(cell.slice(8))}</span>
                <span className="mk-cal-dots" aria-hidden>
                  {onDay(cell).slice(0, 3).map((event) => <span key={event.id} className={event.day < today ? "mk-cal-dot is-over" : "mk-cal-dot"} />)}
                </span>
                <span className="mk-cal-pills">
                  {onDay(cell).slice(0, 2).map((event) => <span key={event.id} className={event.day < today ? "mk-cal-pill is-over" : "mk-cal-pill"}>{event.title}</span>)}
                  {onDay(cell).length > 2 ? <span className="mk-cal-more">+{onDay(cell).length - 2}</span> : null}
                </span>
              </button>
            ) : <span key={`pad-${index}`} />)}
          </div>
          <Agenda day={cursor} rows={onDay(cursor)} today={today} />
        </div>
      ) : null}
      {mode === "week" ? (
        <div className="space-y-3">
          <div className="mk-cal-nav">
            <button type="button" onClick={() => setCursor(shift(week[0], -7))}>Previous</button>
            <span>{week[0]} – {week[6]}</span>
            <button type="button" onClick={() => setCursor(shift(week[6], 1))}>Next</button>
          </div>
          {week.map((day) => <Agenda key={day} day={day} rows={onDay(day)} today={today} />)}
        </div>
      ) : null}
      {mode === "day" ? (
        <div className="space-y-3">
          <div className="mk-cal-nav">
            <button type="button" onClick={() => setCursor(shift(cursor, -1))}>Previous</button>
            <span>{cursor === today ? `Today · ${cursor}` : cursor}</span>
            <button type="button" onClick={() => setCursor(shift(cursor, 1))}>Next</button>
          </div>
          <Agenda day={cursor} rows={onDay(cursor)} today={today} />
        </div>
      ) : null}
    </div>
  );
}

function Agenda({ day, rows, today }: { day: string; rows: CalendarEvent[]; today: string }) {
  return (
    <section className="mk-panel">
      <div className="mk-cal-agenda-head"><h2>{day === today ? `Today · ${day}` : day}</h2></div>
      {rows.length === 0 ? <p className="mk-next-when">Nothing on {day}.</p> : rows.map((event) => (
        <Link key={event.id} href={event.href} className="mk-line">
          <span>
            <span className="mk-line-name">{event.title}</span>
            <span className="mk-line-meta">{event.meta}</span>
          </span>
          {event.day < today ? <span className="mk-card-when is-over">Overdue</span> : null}
        </Link>
      ))}
    </section>
  );
}

const PROPOSAL_VIEWS = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "sent", label: "Sent" },
  { id: "accepted", label: "Accepted" },
] as const;

function proposalQueue(status: string) {
  const value = status.toLowerCase();
  if (value === "draft" || value === "pending_approval" || value === "approved") return "draft";
  if (value === "accepted") return "accepted";
  if (value === "sent" || value === "viewed") return "sent";
  return "all";
}

export function MarketingProposals() {
  const router = useRouter();
  const [quotes, setQuotes] = useState<QuoteListRow[]>([]);
  const [queue, setQueue] = useState<(typeof PROPOSAL_VIEWS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"company" | "value">("company");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams({ period: "this_year", source: "all", status: "all" });
    void fetch(`/api/sales/quotes?${params}`)
      .then((res) => res.json())
      .then((json: QuotesPayload & { error?: string }) => {
        setQuotes(json.quotes ?? []);
        setError(json.quotes ? null : json.error || "Could not load proposals.");
        setLoading(false);
      })
      .catch(() => {
        setError("Could not load proposals.");
        setLoading(false);
      });
  }, []);

  const visible = quotes.filter((quote) => {
    const bucket = proposalQueue(quote.effectiveStatus);
    if (queue !== "all" && bucket !== queue) return false;
    const blob = `${quote.quoteNumber ?? ""} ${quote.customerName ?? ""} ${quote.customerSecondary ?? ""}`.toLowerCase();
    return !query || blob.includes(query.toLowerCase());
  }).sort((a, b) => {
    if (sort === "value") return (b.total ?? 0) - (a.total ?? 0);
    return (a.customerSecondary || a.customerName || "").localeCompare(b.customerSecondary || b.customerName || "");
  });
  const listed = visible.reduce((sum, quote) => sum + (quote.total ?? 0), 0);

  return (
    <div className="space-y-4">
      <Head kicker="Sales activities" title="Proposals & contracts" detail="Draft, sent, and accepted proposals for the deals on your desk." />
      <div className="mk-views" role="toolbar" aria-label="Proposal views">
        {PROPOSAL_VIEWS.map((view) => (
          <button key={view.id} type="button" className="mk-view" aria-pressed={queue === view.id} onClick={() => setQueue(view.id)}>
            {view.label}
            <b>{view.id === "all" ? quotes.length : quotes.filter((quote) => proposalQueue(quote.effectiveStatus) === view.id).length}</b>
          </button>
        ))}
      </div>
      <div className="mk-tools">
        <input className="mk-field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search proposal or company" aria-label="Search proposals" />
        <label>
          <span className="sr-only">Sort</span>
          <select className="mk-field" value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "company" | "value")}>
            <option value="company">Company</option>
            <option value="value">Highest value</option>
          </select>
        </label>
      </div>
      <p className="mk-deal-sum">
        <span><b>{visible.length}</b> {visible.length === 1 ? "proposal" : "proposals"}</span>
        {listed > 0 ? <span><b>{new Intl.NumberFormat("en-US", { style: "currency", currency: visible.find((quote) => quote.currency)?.currency || "USD", maximumFractionDigits: 0 }).format(listed)}</b></span> : null}
      </p>
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {loading ? <section className="overflow-hidden rounded-[6px] border border-sales-border bg-sales-surface"><Bones /></section> : visible.length === 0 ? (
        <div className="mk-panel">
          <p className="text-[15px] font-semibold">Nothing in this view.</p>
          <p className="mk-next-when">A proposal appears here after it is created on a deal.</p>
        </div>
      ) : (
        <>
        <ul className="mk-stack">
          {visible.map((quote) => (
            <li key={quote.id}>
              <button type="button" className="mk-card" onClick={() => router.push(`/sales/quotes/${quote.id}`)}>
                <span className="mk-card-top">
                  <span className="mk-card-who">
                    <span className="mk-card-co">{quote.customerSecondary || quote.customerName || "Proposal"}</span>
                    <span className="mk-card-person">{quote.quoteNumber || "No number"}</span>
                  </span>
                  <span className="mk-card-money">{quote.total == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: quote.currency || "USD", maximumFractionDigits: 0 }).format(quote.total)}</span>
                </span>
                <span className="mk-card-meta"><span>{quote.effectiveStatus.replaceAll("_", " ").toLowerCase()}</span></span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Proposal</th>
                <th>Stage</th>
                <th>Company</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((quote) => (
                <tr key={quote.id} className="mk-row" onClick={() => router.push(`/sales/quotes/${quote.id}`)}>
                  <td>
                    <span className="mk-lead">
                      <strong>{quote.quoteNumber || "Proposal"}</strong>
                      <span>{quote.customerName || "No contact"}</span>
                    </span>
                  </td>
                  <td><span className="mk-stage">{quote.effectiveStatus.replaceAll("_", " ").toLowerCase()}</span></td>
                  <td>{quote.customerSecondary || "—"}</td>
                  <td className="tabular-nums">{quote.total == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: quote.currency || "USD", maximumFractionDigits: 0 }).format(quote.total)}</td>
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

export function MarketingReports({
  leads,
  qualified,
  converted,
  won,
  lost,
  open,
  sources,
  stages,
}: {
  leads: number;
  qualified: number;
  converted: number;
  won: number;
  lost: number;
  open: number;
  sources: { label: string; value: number }[];
  stages: { label: string; value: number }[];
}) {
  const rate = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
  return (
    <div className="space-y-6">
      <Head kicker="From the records on this desk" title="Reports" detail="Lead movement and the open pipeline, counted from the live records." />
      <div className="mk-metrics">
        <div className="mk-metric"><em>Leads received</em><strong>{leads}</strong></div>
        <div className="mk-metric"><em>Qualification rate</em><strong>{rate(qualified, leads)}</strong></div>
        <div className="mk-metric"><em>Lead to deal</em><strong>{rate(converted, leads)}</strong></div>
        <div className="mk-metric"><em>Win rate</em><strong>{rate(won, won + lost)}</strong></div>
      </div>
      <section className="mk-panel">
        <h2>Leads by source</h2>
        <Bars rows={sources} />
      </section>
      <section className="mk-panel">
        <h2>Open deals by stage</h2>
        <Bars rows={stages} />
        <p className="mk-next-when">{open} open · {won} won · {lost} lost</p>
      </section>
    </div>
  );
}

const COPILOT_PROMPTS = [
  { q: "What should I focus on today?", hint: "Overdue follow-ups, new leads, and deals that need a move." },
  { q: "Which proposals need a follow-up?", hint: "Sent proposals with no completed follow-up." },
  { q: "Which leads are still new?", hint: "New leads with no stage movement." },
  { q: "Which leads are ready to convert?", hint: "Qualified leads that can become deals." },
];

export function MarketingCopilot() {
  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState<string[]>([]);
  const [leads, setLeads] = useState<LeadDirectoryRow[]>([]);
  const [tasks, setTasks] = useState<SalesTaskItem[]>([]);
  const [quotes, setQuotes] = useState<QuoteListRow[]>([]);

  useEffect(() => {
    const leadParams = new URLSearchParams({ period: "all", page: "1", pageSize: "100", stage: "all", source: "all", intent: "all", attention: "none" });
    void fetch(`/api/sales/leads?${leadParams}`).then((res) => res.json()).then((json: LeadsDirectoryPayload) => setLeads(json.leads ?? [])).catch(() => undefined);
    void fetch("/api/sales/tasks?view=mine").then((res) => res.json()).then((json: SalesTasksPayload) => setTasks(json.tasks ?? [])).catch(() => undefined);
    void fetch("/api/sales/quotes?period=this_year&source=all&status=all").then((res) => res.json()).then((json: QuotesPayload) => setQuotes(json.quotes ?? [])).catch(() => undefined);
  }, []);

  function ask(text: string) {
    const needle = text.toLowerCase();
    const overdue = tasks.filter((task) => task.status === "overdue" || task.schedule.overdue);
    const fresh = leads.filter((lead) => lead.status === "NEW");
    const ready = leads.filter((lead) => lead.status === "QUALIFIED");
    const sent = quotes.filter((quote) => proposalQueue(quote.effectiveStatus) === "sent" || quote.needsFollowUp);
    setDraft(text);
    setAsked(text.trim());
    if (needle.includes("proposal")) {
      setAnswer(sent.length ? sent.slice(0, 6).map((quote) => `${quote.quoteNumber || "Proposal"}: ${quote.customerName || "No contact"} is still out.`) : ["Nothing is waiting on a sent proposal."]);
      return;
    }
    if (needle.includes("new")) {
      setAnswer(fresh.length ? [`${fresh.length} new lead${fresh.length === 1 ? "" : "s"} with no stage movement: ${fresh.slice(0, 6).map((lead) => lead.company || lead.name || "Lead").join(", ")}.`] : ["No untouched new leads."]);
      return;
    }
    if (needle.includes("convert") || needle.includes("qualified")) {
      setAnswer(ready.length ? [`${ready.length} qualified lead${ready.length === 1 ? "" : "s"} ready to convert: ${ready.slice(0, 6).map((lead) => lead.company || lead.name || "Lead").join(", ")}.`] : ["No qualified lead is waiting to convert."]);
      return;
    }
    setAnswer([
      overdue.length ? `${overdue.length} follow-up${overdue.length === 1 ? "" : "s"} overdue, starting with ${overdue[0].title}.` : "No overdue follow-ups.",
      fresh.length ? `${fresh.length} new lead${fresh.length === 1 ? "" : "s"} still at New lead.` : "No untouched new leads.",
      ready.length ? `${ready.length} qualified lead${ready.length === 1 ? "" : "s"} can become a deal.` : "No qualified lead is waiting to convert.",
      sent.length ? `${sent.length} proposal${sent.length === 1 ? "" : "s"} still out.` : "No sent proposal is waiting.",
    ]);
  }

  return (
    <div className="space-y-4">
      <Head kicker="From the records, not a model" title="Sales Copilot" detail="Answers come from the leads, follow-ups, and proposals on your desk. It will not change a price, sign a contract, or mark a deal won." />
      <section className="mk-panel">
        <h2>Ask</h2>
        <form className="mk-ask" onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
          <input className="mk-field" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about this desk" aria-label="Ask the copilot" />
          <button type="submit" className={limeBtn}>Ask</button>
        </form>
      </section>
      {answer.length > 0 ? (
        <section className="mk-panel" aria-live="polite">
          <h2>Answer</h2>
          <p className="text-[16px] font-semibold">{asked || "This desk"}</p>
          {answer.map((line) => <p key={line} className="mk-line"><span className="mk-line-name">{line}</span></p>)}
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

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const visible = rows.filter((row) => row.value > 0);
  const max = Math.max(1, ...visible.map((row) => row.value));
  if (visible.length === 0) return <p className="mk-next-when">Nothing in this range.</p>;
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
