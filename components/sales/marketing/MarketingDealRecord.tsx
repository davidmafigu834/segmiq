"use client";

import { useState } from "react";
import { inkBtn, limeBtn, lineBtn } from "@/components/sales/solar/desk";
import type { DealBoardItem } from "@/components/sales/pipeline/DealsBoard";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import type { DealRow, DealStage } from "@/types";
import "./marketing-desk.css";

const STEPS: DealStage[] = ["QUALIFIED", "SCOPING", "PROPOSAL_SENT", "NEGOTIATING"];

export function MarketingDealRecord({
  item,
  repName,
  onBack,
  onDealUpdated,
}: {
  item: DealBoardItem;
  repName: string;
  onBack: () => void;
  onDealUpdated: (deal: DealRow) => void;
}) {
  const deal = item.deal;
  const [stage, setStage] = useState<DealStage>(deal.stage);
  const [followUp, setFollowUp] = useState(deal.next_action_at?.slice(0, 10) ?? "");
  const [label, setLabel] = useState(deal.next_action_label ?? "");
  const [lostReason, setLostReason] = useState("");
  const [losing, setLosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = stage !== "WON" && stage !== "LOST";
  const index = STEPS.indexOf(stage);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/deals/${deal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; deal?: DealRow };
    setBusy(false);
    if (!res.ok || !json.deal) {
      setError(json.error || "Could not save this deal.");
      return null;
    }
    onDealUpdated(json.deal);
    setStage(json.deal.stage);
    return json.deal;
  }

  async function move(next: DealStage) {
    if (!STEPS.includes(next)) return;
    const saved = await patch({ stage: next });
    if (saved) setLosing(false);
  }

  async function saveFollowUp(day: string) {
    setFollowUp(day);
    await patch({
      next_action_at: day ? new Date(`${day}T09:00:00`).toISOString() : null,
      next_action_label: label.trim() || null,
    });
  }

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={onBack}>Deals</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{[item.customerCompany, repName].filter(Boolean).join(" · ") || "Deal"}</p>
          <h1 className="mk-rec-title">{deal.name}</h1>
          <p className="mk-rec-sub">
            {[item.customerName, deal.expected_decision_at ? `close ${deal.expected_decision_at}` : "close not set", item.commercial.display].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="mk-rec-actions">
          {open ? <button type="button" className={limeBtn} disabled={busy} onClick={() => void patch({ close: { outcome: "WON" } })}>Mark won</button> : null}
        </div>
      </header>
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {stage === "LOST" ? <p className="mk-rec-banner">Lost. {deal.lost_reason || "No reason recorded."}</p> : null}
      {stage === "WON" ? <p className="mk-rec-banner">Won. {item.commercial.display}</p> : null}
      <div className="mk-steps" role="tablist" aria-label="Deal stage">
        {STEPS.map((step, stepIndex) => (
          <button
            key={step}
            type="button"
            className={index > stepIndex ? "mk-step is-past" : "mk-step"}
            aria-current={stage === step ? "step" : undefined}
            disabled={busy || !open}
            onClick={() => void move(step)}
          >
            {MARKETING_DEAL_STAGE_LABEL[step]}
          </button>
        ))}
      </div>
      {open ? (
        <div className="mk-quiet">
          <button type="button" onClick={() => setLosing((current) => !current)}>{losing ? "Keep this deal" : "Mark lost"}</button>
        </div>
      ) : null}
      {losing && open ? (
        <div className="flex flex-wrap gap-2">
          <input className="mk-field" value={lostReason} onChange={(event) => setLostReason(event.target.value)} placeholder="Why it was lost" aria-label="Lost reason" />
          <button type="button" className={lineBtn} disabled={busy || !lostReason.trim()} onClick={() => void patch({ close: { outcome: "LOST", lostReason: lostReason.trim() } })}>Mark lost</button>
        </div>
      ) : null}
      <div className="mk-dash">
        <aside className="mk-panel">
          <h2>Next</h2>
          {open ? (
            <>
              <label className="mk-next-when" htmlFor="deal-follow">Follow-up</label>
              <input id="deal-follow" className="mk-field mt-2" type="date" value={followUp} onChange={(event) => void saveFollowUp(event.target.value)} />
              <input className="mk-field mt-2" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="What happens next" aria-label="Next step" onBlur={() => void saveFollowUp(followUp)} />
            </>
          ) : (
            <p className="mk-next-title">{stage === "WON" ? "Won" : "Lost"}</p>
          )}
        </aside>
        <div className="mk-dash-main">
          <section className="mk-panel">
            <h2>Value</h2>
            <p className="text-[28px] font-semibold tracking-tight">{item.commercial.display}</p>
            <dl className="mk-facts mt-3">
              <div><dt>Service</dt><dd>{deal.service_summary || "—"}</dd></div>
              <div><dt>Proposal</dt><dd>{item.latestQuote?.quote_number || (item.quoteCount ? `${item.quoteCount} on file` : "None")}</dd></div>
              <div><dt>Decision</dt><dd>{deal.decision_maker_name || deal.decision_maker_status || "—"}</dd></div>
              <div><dt>Location</dt><dd>{deal.location || "—"}</dd></div>
            </dl>
          </section>
          <section className="mk-panel">
            <h2>Contact</h2>
            <p className="text-[16px] font-semibold">{item.customerName || "No contact"}</p>
            <p className="mk-next-when">{item.customerCompany || "No company"}</p>
            {item.customerPhone ? <a className="mt-2 inline-block text-[14px]" href={`tel:${item.customerPhone}`}>{item.customerPhone}</a> : null}
          </section>
        </div>
      </div>
      {item.latestQuote ? (
        <section className="mk-panel">
          <h2>Proposal</h2>
          <p className="mk-next-when">The saved quotation on this deal. Opening it uses the existing quote page.</p>
          <a className={`${inkBtn} mt-3 inline-flex`} href={`/sales/quotes/${item.latestQuote.id}`}>{item.latestQuote.quote_number || "Open proposal"}</a>
        </section>
      ) : null}
    </div>
  );
}
