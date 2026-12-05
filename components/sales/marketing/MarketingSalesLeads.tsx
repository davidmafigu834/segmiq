"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AddToHubSheet } from "@/components/sales/AddToHubSheet";
import { LeadDetailPanel } from "@/app/sales/leads/LeadDetailPanel";
import { EmptyNote, Head, Panel, WorkRow, inkBtn, lineBtn } from "@/components/sales/solar/desk";
import type { LeadsDirectoryPayload, LeadDirectoryRow } from "@/lib/sales/leads-directory/types";
import { openLeadPanel } from "@/store/uiStore";
import type { LeadRow, LeadStatus } from "@/types";

type Queue = "open" | "first" | "overdue" | "qualified" | "closed";

const QUEUE_LABEL: Record<Queue, string> = {
  open: "Open",
  first: "First call",
  overdue: "Overdue",
  qualified: "Ready to convert",
  closed: "Closed",
};

const STATUS_LABEL: Partial<Record<LeadStatus, string>> = {
  NEW: "New lead",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  CONVERTED_TO_DEAL: "Converted",
  NOT_QUALIFIED: "Disqualified",
  WON: "Won",
  LOST: "Lost",
};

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

export function MarketingSalesLeads({
  assignmentMode = "direct",
}: {
  assignmentMode?: "direct" | "pool" | "round_robin";
}) {
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<LeadDirectoryRow[]>([]);
  const [queue, setQueue] = useState<Queue>("open");
  const [query, setQuery] = useState("");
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
    const blob = `${row.name ?? ""} ${row.company ?? ""} ${row.phone ?? ""} ${row.email ?? ""}`.toLowerCase();
    return !query || blob.includes(query.toLowerCase());
  });

  return (
    <div className="space-y-4">
      <Head
        kicker="Lead register"
        title="Leads"
        detail="Open is the working queue. Switch views when you need a first call, an overdue follow-up, or a lead ready to become a deal."
        action="New lead"
        onAction={() => setAddOpen(true)}
      />
      <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Lead views">
        {(Object.keys(QUEUE_LABEL) as Queue[]).map((id) => (
          <button key={id} type="button" className={queue === id ? inkBtn : lineBtn} aria-pressed={queue === id} onClick={() => setQueue(id)}>
            {QUEUE_LABEL[id]} {counts[id]}
          </button>
        ))}
      </div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search company, contact, or phone"
        aria-label="Search leads"
        className="h-10 w-full max-w-xl rounded-[8px] border border-sales-border bg-sales-bg px-3 text-[14px] text-sales-text-primary"
      />
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      <Panel title="Leads" count={loading ? undefined : visible.length}>
        {loading ? <p className="px-4 py-6 text-[14px] text-sales-text-secondary">Loading leads</p> : visible.length === 0 ? (
          <EmptyNote title="No leads in this view" detail="Add a lead, or choose another queue." />
        ) : (
          <ul>
            {visible.map((row) => (
              <WorkRow
                key={row.id}
                name={row.company || row.name || "Lead"}
                meta={STATUS_LABEL[row.status] ?? row.status}
                detail={[row.name, row.phone, row.followUpOverdue ? "Follow-up overdue" : null].filter(Boolean).join(" · ")}
                mark={row.followUpOverdue ? "overdue" : row.neverContacted ? "today" : "waiting"}
                action="Open"
                onAction={() => void open(row.id)}
              />
            ))}
          </ul>
        )}
      </Panel>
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
