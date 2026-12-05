"use client";

import { useMemo, useState } from "react";
import { DealDetailDrawer } from "@/components/sales/deals/DealDetailDrawer";
import { Head } from "@/components/sales/solar/desk";
import type { DealBoardItem } from "@/components/sales/pipeline/DealsBoard";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import { DEAL_ACTIVE_STAGES } from "@/lib/sales/deals";
import type { DealRow, DealStage } from "@/types";
import "./marketing-desk.css";

type Queue = "open" | "follow" | "closing" | "won" | "lost";

const QUEUES: { id: Queue; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "follow", label: "Follow-up" },
  { id: "closing", label: "Closing" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
];

function moneyAmount(item: DealBoardItem) {
  if (item.commercial.kind === "amount") return item.commercial.amount;
  if (item.commercial.kind === "range") return item.commercial.max;
  return 0;
}

function openStage(stage: DealStage) {
  return stage !== "WON" && stage !== "LOST";
}

function inQueue(item: DealBoardItem, queue: Queue) {
  const stage = item.deal.stage;
  if (queue === "won") return stage === "WON";
  if (queue === "lost") return stage === "LOST";
  if (!openStage(stage)) return false;
  if (queue === "closing") return stage === "NEGOTIATING";
  if (queue === "follow") {
    const next = item.deal.next_action_at;
    return Boolean(next && next.slice(0, 10) <= new Date().toISOString().slice(0, 10));
  }
  return true;
}

function nextText(deal: DealRow) {
  if (!deal.next_action_at) return { text: deal.next_action_label || "None scheduled", tone: "" };
  const day = deal.next_action_at.slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  if (day < today) return { text: "Overdue", tone: "is-over" };
  if (day === today) return { text: "Today", tone: "is-today" };
  return { text: deal.next_action_label || day, tone: "" };
}

export function MarketingSalesDeals({
  initialItems,
  repName,
}: {
  initialItems: DealBoardItem[];
  repName: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [queue, setQueue] = useState<Queue>("open");
  const [mode, setMode] = useState<"board" | "list">("board");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const narrowed = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) => {
      const blob = `${item.deal.name} ${item.customerCompany ?? ""} ${item.customerName ?? ""}`.toLowerCase();
      return blob.includes(needle);
    });
  }, [items, query]);

  const counts = useMemo(() => {
    const tally: Record<Queue, number> = { open: 0, follow: 0, closing: 0, won: 0, lost: 0 };
    for (const item of narrowed) {
      (Object.keys(tally) as Queue[]).forEach((id) => {
        if (inQueue(item, id)) tally[id] += 1;
      });
    }
    return tally;
  }, [narrowed]);

  const rows = narrowed.filter((item) => inQueue(item, queue));
  const estimated = rows.reduce((sum, item) => sum + moneyAmount(item), 0);
  const columns: DealStage[] =
    queue === "won" ? ["WON"] : queue === "lost" ? ["LOST"] : [...DEAL_ACTIVE_STAGES];
  const selectedItem = items.find((item) => item.deal.id === selected) ?? null;

  return (
    <div className="space-y-4">
      <Head
        kicker="Pipeline"
        title="Deals"
        detail="Open is the working pipeline. Follow-up and closing pull the deals that need a next step."
      />
      <div className="mk-views" role="toolbar" aria-label="Deal views">
        {QUEUES.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => setQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="text-[13px] text-sales-text-secondary">
        <b className="font-semibold text-sales-text-primary">{rows.length}</b> {rows.length === 1 ? "deal" : "deals"}
        {estimated > 0 ? <> · <b className="font-semibold text-sales-text-primary">{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(estimated)}</b> estimated</> : null}
      </p>
      <div className="mk-tools">
        <input className="mk-field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search deal, company, or contact" aria-label="Search deals" />
        <div className="mk-seg" role="group" aria-label="Layout">
          <button type="button" aria-pressed={mode === "board"} onClick={() => setMode("board")}>Board</button>
          <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>List</button>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-[12px] border border-sales-border bg-sales-surface px-4 py-8">
          <p className="text-[15px] font-semibold">Nothing in this view.</p>
          <p className="mt-1 text-[14px] text-sales-text-secondary">Try another view, or clear the search.</p>
        </div>
      ) : mode === "list" ? (
        <div className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Deal</th>
                <th>Stage</th>
                <th>Next</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const due = nextText(item.deal);
                return (
                  <tr key={item.deal.id} className="mk-row" onClick={() => setSelected(item.deal.id)}>
                    <td>
                      <span className="mk-lead">
                        <strong>{item.customerCompany || item.deal.name}</strong>
                        <span>{[item.deal.name, item.customerName].filter(Boolean).join(" · ")}</span>
                      </span>
                    </td>
                    <td><span className="mk-stage">{MARKETING_DEAL_STAGE_LABEL[item.deal.stage]}</span></td>
                    <td><span className={due.tone ? `mk-due ${due.tone}` : "mk-due"}>{due.text}</span></td>
                    <td className="tabular-nums">{item.commercial.display}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mk-board">
          {columns.map((stage) => {
            const cards = rows.filter((item) => item.deal.stage === stage);
            if (columns.length > 1 && cards.length === 0) return null;
            return (
              <section key={stage} className="mk-col">
                <header className="mb-2 flex items-center justify-between gap-2">
                  <h2>{MARKETING_DEAL_STAGE_LABEL[stage]}</h2>
                  <span className="text-[12px] font-semibold text-sales-text-muted">{cards.length}</span>
                </header>
                <ul className="space-y-2">
                  {cards.map((item) => (
                    <li key={item.deal.id}>
                      <button type="button" className="mk-card" onClick={() => setSelected(item.deal.id)}>
                        <strong>{item.customerCompany || item.deal.name}</strong>
                        <span>{item.customerName || item.deal.name}</span>
                        <span>{item.commercial.display}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <DealDetailDrawer
        dealId={selected}
        open={Boolean(selected)}
        seed={selectedItem}
        repName={repName}
        onClose={() => setSelected(null)}
        onDealUpdated={(deal) => setItems((current) => current.map((item) => (item.deal.id === deal.id ? { ...item, deal } : item)))}
      />
    </div>
  );
}
