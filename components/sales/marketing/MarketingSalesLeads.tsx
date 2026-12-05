"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AddToHubSheet } from "@/components/sales/AddToHubSheet";
import { LeadDetailPanel } from "@/app/sales/leads/LeadDetailPanel";
import { Head, lineBtn } from "@/components/sales/solar/desk";
import type { LeadsDirectoryPayload, LeadDirectoryRow } from "@/lib/sales/leads-directory/types";
import { openLeadPanel } from "@/store/uiStore";
import type { LeadRow, LeadStatus } from "@/types";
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
  const [leads, setLeads] = useState<LeadRow[]>([]);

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
    if (leadId) void open(leadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function open(leadId: string) {
    const res = await fetch(`/api/leads/${leadId}`);
    const json = (await res.json().catch(() => ({}))) as { lead?: LeadRow };
    if (!json.lead) return;
    setLeads((current) => [json.lead!, ...current.filter((row) => row.id !== json.lead!.id)]);
    openLeadPanel(leadId);
  }

  const counts = useMemo(() => {
    const tally: Record<Queue, number> = { open: 0, first: 0, overdue: 0, qualified: 0, closed: 0 };
    for (const row of rows) {
      (Object.keys(tally) as Queue[]).forEach((id) => {
        if (inQueue(row, id)) tally[id] += 1;
      });
    }
    return tally;
  }, [rows]);

  const visible = rows.filter((row) => {
    if (!inQueue(row, queue)) return false;
    const blob = `${row.name ?? ""} ${row.company ?? ""} ${row.phone ?? ""} ${row.email ?? ""} ${row.sourceLabel ?? ""}`.toLowerCase();
    return !query || blob.includes(query.toLowerCase());
  });
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = visible.slice(safePage * PAGE, safePage * PAGE + PAGE);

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
      </div>
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {loading ? <p className="text-[14px] text-sales-text-secondary">Loading leads</p> : visible.length === 0 ? (
        <div className="rounded-[12px] border border-sales-border bg-sales-surface px-4 py-8">
          <p className="text-[15px] font-semibold">Nothing in this view.</p>
          <p className="mt-1 text-[14px] text-sales-text-secondary">Try another view, or clear the search.</p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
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
                    <tr key={row.id} className="mk-row" onClick={() => void open(row.id)}>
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
      <LeadDetailPanel leads={leads} onLeadUpdated={(lead) => setLeads((current) => current.map((row) => (row.id === lead.id ? lead : row)))} />
    </div>
  );
}
