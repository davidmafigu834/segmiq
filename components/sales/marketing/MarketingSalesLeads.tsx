"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AddToHubSheet } from "@/components/sales/AddToHubSheet";
import { Bones, Head, inkBtn, lineBtn } from "@/components/sales/solar/desk";
import { MarketingLeadRecord } from "@/components/sales/marketing/MarketingLeadRecord";
import type { LeadsDirectoryPayload, LeadDirectoryRow } from "@/lib/sales/leads-directory/types";
import type { LeadStatus } from "@/types";
import "./marketing-desk.css";

type Queue = "open" | "first" | "overdue" | "qualified" | "closed";

const QUEUES: { id: Queue; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "first", label: "First call" },
  { id: "overdue", label: "Overdue" },
  { id: "qualified", label: "Ready to convert" },
  { id: "closed", label: "Closed" },
];

const STATUS_LABEL: Partial<Record<LeadStatus, string>> = {
  NEW: "New lead",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  CONVERTED_TO_DEAL: "Converted",
  NOT_QUALIFIED: "Disqualified",
  WON: "Won",
  LOST: "Lost",
};

const PAGE = 12;

function closed(status: LeadStatus) {
  return status === "CONVERTED_TO_DEAL" || status === "NOT_QUALIFIED" || status === "WON" || status === "LOST";
}

function inQueue(row: LeadDirectoryRow, queue: Queue) {
  if (queue === "closed") return closed(row.status);
  if (closed(row.status)) return false;
  if (queue === "first") return row.neverContacted;
  if (queue === "overdue") return row.followUpOverdue;
  if (queue === "qualified") return row.status === "QUALIFIED";
  return true;
}

function stageClass(status: LeadStatus) {
  if (status === "QUALIFIED") return "mk-stage is-ready";
  if (status === "NOT_QUALIFIED" || status === "LOST") return "mk-stage is-stop";
  return "mk-stage";
}

function followText(row: LeadDirectoryRow) {
  if (!row.followUpDate) return { text: "None scheduled", tone: "" };
  if (row.followUpOverdue) return { text: "Overdue", tone: "is-over" };
  const day = row.followUpDate.slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  if (day === today) return { text: "Today", tone: "is-today" };
  return { text: day, tone: "" };
}

export function MarketingSalesLeads({
  assignmentMode = "direct",
}: {
  assignmentMode?: "direct" | "pool" | "round_robin";
}) {
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<LeadDirectoryRow[]>([]);
  const [queue, setQueue] = useState<Queue>("open");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<LeadDirectoryRow | null>(null);
  const [mode, setMode] = useState<"list" | "board">("list");
  const [stage, setStage] = useState("");
  const [source, setSource] = useState("");
  const [sort, setSort] = useState<"attention" | "newest" | "company">("attention");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      period: "all",
      page: "1",
      pageSize: "100",
      stage: "all",
      source: "all",
      intent: "all",
      attention: "none",
    });
    void fetch(`/api/sales/leads?${params}`)
      .then((res) => res.json())
      .then((json: LeadsDirectoryPayload & { error?: string }) => {
        if (cancelled) return;
        if (!json.leads) {
          setError(json.error || "Could not load leads.");
          setRows([]);
        } else {
          setRows(json.leads);
          setError(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load leads.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const leadId = searchParams.get("lead");
    if (searchParams.get("add") === "1") setAddOpen(true);
    if (leadId) {
      const match = rows.find((row) => row.id === leadId);
      if (match) setSelected(match);
    }
  }, [searchParams, rows]);

  const counts = useMemo(() => {
    const tally: Record<Queue, number> = { open: 0, first: 0, overdue: 0, qualified: 0, closed: 0 };
    for (const row of rows) {
      (Object.keys(tally) as Queue[]).forEach((id) => {
        if (inQueue(row, id)) tally[id] += 1;
      });
    }
    return tally;
  }, [rows]);

  const sources = [...new Set(rows.map((row) => row.sourceLabel).filter(Boolean))];
  const visible = rows.filter((row) => {
    if (!inQueue(row, queue)) return false;
    if (stage && row.status !== stage) return false;
    if (source && row.sourceLabel !== source) return false;
    const blob = `${row.name ?? ""} ${row.company ?? ""} ${row.phone ?? ""} ${row.email ?? ""} ${row.sourceLabel ?? ""}`.toLowerCase();
    return !query || blob.includes(query.toLowerCase());
  }).sort((a, b) => {
    if (sort === "company") return (a.company || a.name || "").localeCompare(b.company || b.name || "");
    if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
    if (a.followUpOverdue !== b.followUpOverdue) return a.followUpOverdue ? -1 : 1;
    return (a.followUpDate || "9999").localeCompare(b.followUpDate || "9999");
  });
  const filterCount = [stage, source].filter(Boolean).length;
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = visible.slice(safePage * PAGE, safePage * PAGE + PAGE);
  const boardStages = [...new Set(visible.map((row) => row.status))];

  if (selected) {
    return <MarketingLeadRecord row={{ ...selected, status: selected.status }} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="space-y-4">
      <Head
        kicker="Lead register"
        title="Leads"
        detail="Open is the working queue. Switch views when you need a first call, an overdue follow-up, or a lead ready to become a deal."
        action="New lead"
        onAction={() => setAddOpen(true)}
      />
      <div className="mk-views" role="toolbar" aria-label="Lead views">
        {QUEUES.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => { setQueue(item.id); setPage(0); }}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <div className="mk-tools">
        <input className="mk-field" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search company, contact, or phone" aria-label="Search leads" />
        <a className={lineBtn} href="/api/sales/leads/export">Export</a>
        <label className={lineBtn}>
          Import
          <input
            className="sr-only"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.text().then(async (text) => {
                const res = await fetch("/api/sales/leads/import", { method: "POST", headers: { "Content-Type": "text/csv" }, body: text });
                if (res.ok) window.location.assign("/sales/leads");
                else setError("Could not import that file.");
              });
            }}
          />
        </label>
        <div className="mk-seg" role="group" aria-label="Layout">
          <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>List</button>
          <button type="button" aria-pressed={mode === "board"} onClick={() => setMode("board")}>Board</button>
        </div>
        <button type="button" className={filtersOpen || filterCount > 0 ? inkBtn : lineBtn} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
          {filterCount > 0 ? `Filters ${filterCount}` : "Filters"}
        </button>
        <label>
          <span className="sr-only">Sort</span>
          <select className="mk-field" value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "attention" | "newest" | "company")}>
            <option value="attention">Needs attention</option>
            <option value="newest">Newest</option>
            <option value="company">Company</option>
          </select>
        </label>
      </div>
      {filtersOpen ? (
        <div className="mk-filters">
          <select className="mk-field" value={stage} aria-label="Stage" onChange={(event) => { setStage(event.target.value); setPage(0); }}>
            <option value="">All stages</option>
            {Object.entries(STATUS_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select className="mk-field" value={source} aria-label="Source" onChange={(event) => { setSource(event.target.value); setPage(0); }}>
            <option value="">All sources</option>
            {sources.map((label) => <option key={label} value={label}>{label}</option>)}
          </select>
          {filterCount > 0 ? <button type="button" className={lineBtn} onClick={() => { setStage(""); setSource(""); setPage(0); }}>Clear filters</button> : null}
        </div>
      ) : null}
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {loading ? <section className="overflow-hidden rounded-[6px] border border-sales-border bg-sales-surface"><Bones /></section> : visible.length === 0 ? (
        <div className="rounded-[12px] border border-sales-border bg-sales-surface px-4 py-8">
          <p className="text-[15px] font-semibold">Nothing in this view.</p>
          <p className="mt-1 text-[14px] text-sales-text-secondary">Try another view, or clear the search.</p>
        </div>
      ) : mode === "board" ? (
        <div className="mk-board">
          {boardStages.map((id) => {
            const cards = visible.filter((row) => row.status === id);
            return (
              <section key={id} className="mk-col">
                <header className="mb-2 flex items-center justify-between gap-2">
                  <h2>{STATUS_LABEL[id] ?? id}</h2>
                  <span className="text-[12px] font-semibold text-sales-text-muted">{cards.length}</span>
                </header>
                <ul className="space-y-2">
                  {cards.map((row) => (
                    <li key={row.id}>
                      <button type="button" className="mk-card" onClick={() => setSelected(row)}>
                        <strong>{row.company || row.name || "Lead"}</strong>
                        <span>{[row.name, row.sourceLabel].filter(Boolean).join(" · ")}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Stage</th>
                  <th>Source</th>
                  <th>Next</th>
                  <th>Budget</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const due = followText(row);
                  return (
                    <tr key={row.id} className="mk-row" onClick={() => setSelected(row)}>
                      <td data-label="Company">
                        <span className="mk-lead">
                          <strong>{row.company || row.name || "Lead"}</strong>
                          <span>{[row.name, row.phone].filter(Boolean).join(" · ")}</span>
                        </span>
                      </td>
                      <td data-label="Stage"><span className={stageClass(row.status)}>{STATUS_LABEL[row.status] ?? row.status}</span></td>
                      <td data-label="Source">{row.sourceLabel || "Other"}</td>
                      <td data-label="Next"><span className={due.tone ? `mk-due ${due.tone}` : "mk-due"}>{due.text}</span></td>
                      <td data-label="Budget" className="tabular-nums">{row.budget || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 text-[13px] text-sales-text-secondary">
            <span>{visible.length} {visible.length === 1 ? "lead" : "leads"}{pageCount > 1 ? ` · page ${safePage + 1} of ${pageCount}` : ""}</span>
            {pageCount > 1 ? (
              <span className="flex gap-2">
                <button type="button" className={lineBtn} disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button>
                <button type="button" className={lineBtn} disabled={safePage + 1 >= pageCount} onClick={() => setPage(safePage + 1)}>Next</button>
              </span>
            ) : null}
          </div>
        </>
      )}
      {addOpen ? (
        <AddToHubSheet
          assignmentMode={assignmentMode}
          mode="salesperson"
          defaultType="lead"
          onClose={() => setAddOpen(false)}
          onSuccess={() => {
            setAddOpen(false);
            window.location.assign("/sales/leads");
          }}
        />
      ) : null}
    </div>
  );
}
