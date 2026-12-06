"use client";

import { useEffect, useState } from "react";
import { limeBtn, lineBtn } from "@/components/sales/solar/desk";
import { MarketingSheet, SheetActions } from "@/components/sales/marketing/MarketingSheet";
import type { DealBoardItem } from "@/components/sales/pipeline/DealsBoard";
import type { DealRow, DealStage } from "@/types";
import "./marketing-desk.css";

const STEPS: DealStage[] = ["QUALIFIED", "SCOPING", "PROPOSAL_SENT", "NEGOTIATING"];
const STEP_LABEL: Record<DealStage, string> = {
  QUALIFIED: "Discovery",
  SCOPING: "Solution",
  PROPOSAL_SENT: "Proposal",
  NEGOTIATING: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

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
            {STEP_LABEL[step]}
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
      <div className="mk-rec-grid">
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Value</h2>
            <p className="mk-money">{item.commercial.display}</p>
            <dl className="mk-facts mt-3">
              <div><dt>Service</dt><dd>{deal.service_summary || "—"}</dd></div>
              <div><dt>Proposal</dt><dd>{item.latestQuote?.quote_number || (item.quoteCount ? `${item.quoteCount} on file` : "None")}</dd></div>
              <div><dt>Decision</dt><dd>{deal.decision_maker_name || deal.decision_maker_status || "—"}</dd></div>
              <div><dt>Location</dt><dd>{deal.location || "—"}</dd></div>
            </dl>
          </section>
          <DealCommercial dealId={deal.id} />
          <section className="mk-panel">
            <h2>People</h2>
            <p className="mk-line-name">{item.customerName || "No contact"}</p>
            <p className="mk-line-meta">{item.customerCompany || "No company"}</p>
            {item.customerPhone ? <a className="mk-text" href={`tel:${item.customerPhone}`}>{item.customerPhone}</a> : null}
          </section>
        </div>
        <aside className={`mk-next${open && followUp && followUp < new Date().toISOString().slice(0, 10) ? " is-over" : open && followUp === new Date().toISOString().slice(0, 10) ? " is-today" : ""}`}>
          <h2>Next</h2>
          {open ? (
            <>
              <p className="mk-next-title">{label.trim() || "No follow-up is scheduled."}</p>
              <label className="mk-next-when" htmlFor="deal-follow">Follow-up</label>
              <input id="deal-follow" className="mk-field mt-2" type="date" value={followUp} onChange={(event) => void saveFollowUp(event.target.value)} />
              <input className="mk-field mt-2" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="What happens next" aria-label="Next step" onBlur={() => void saveFollowUp(followUp)} />
            </>
          ) : (
            <p className="mk-next-title">{stage === "WON" ? "Won" : "Lost"}</p>
          )}
        </aside>
      </div>
    </div>
  );
}

type Commercial = {
  lines: { id: string; name: string; billing: string; price: number; quantity: number; discount_pct: number; currency: string }[];
  contract: { status: string; starts_on: string | null; ends_on: string | null; terms: string | null; cancellation: string | null; file_name: string | null } | null;
  payments: { id: string; amount: number; currency: string; kind: string; recorded_on: string; note: string | null }[];
  proposals: { id: string; quote_number: string | null; revision_number: number | null; status: string; total: number | null; currency: string | null; revision_note: string | null }[];
  contractValue: number | null;
};

function DealCommercial({ dealId }: { dealId: string }) {
  const [data, setData] = useState<Commercial | null>(null);
  const [sheet, setSheet] = useState<null | "service" | "contract" | "payment">(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<"invoice" | "received">("invoice");
  const [note, setNote] = useState("");
  const [contractStatus, setContractStatus] = useState<"preparing" | "issued" | "signed">("preparing");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [terms, setTerms] = useState("");
  const [cancellation, setCancellation] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const res = await fetch(`/api/deals/${dealId}/commercial`);
    if (!res.ok) return;
    const next = await res.json() as Commercial;
    setData(next);
    if (next.contract) {
      setContractStatus(next.contract.status as "preparing" | "issued" | "signed");
      setStartsOn(next.contract.starts_on ?? "");
      setEndsOn(next.contract.ends_on ?? "");
      setTerms(next.contract.terms ?? "");
      setCancellation(next.contract.cancellation ?? "");
      setFileName(next.contract.file_name ?? "");
    }
  }

  useEffect(() => {
    void reload();
  }, [dealId]);

  async function save(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/deals/${dealId}/commercial`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError("Could not save that.");
      return;
    }
    setData(await res.json() as Commercial);
  }

  const invoiced = (data?.payments ?? []).filter((row) => row.kind === "invoice").reduce((sum, row) => sum + Number(row.amount), 0);
  const received = (data?.payments ?? []).filter((row) => row.kind === "received").reduce((sum, row) => sum + Number(row.amount), 0);

  return (
    <div className="space-y-4">
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      <section className="mk-panel">
        <h2>Services</h2>
        {(data?.lines ?? []).length === 0 ? <p className="mk-next-when">No service yet.</p> : (data?.lines ?? []).map((line) => (
          <div key={line.id} className="mk-line">
            <div>
              <p className="mk-line-name">{line.name}</p>
              <p className="mk-line-meta">{line.billing} · {line.quantity} × {line.price} {line.currency}{Number(line.discount_pct) > 0 ? ` · ${line.discount_pct}% off` : ""}</p>
              <button type="button" className="mk-text" onClick={() => void fetch(`/api/deals/${dealId}/commercial?kind=line&id=${line.id}`, { method: "DELETE" }).then(() => reload())}>Remove</button>
            </div>
            <p className="mk-line-money">{line.price} {line.currency}</p>
          </div>
        ))}
        <button type="button" className={`${lineBtn} mt-3`} onClick={() => setSheet("service")}>Add service</button>
      </section>
      <section className="mk-panel">
        <h2>Proposal</h2>
        <p className="mk-next-when">Versions are the quotations already saved on this deal.</p>
        {(data?.proposals ?? []).length === 0 ? <p className="mk-next-when mt-2">No proposal yet.</p> : (data?.proposals ?? []).map((proposal) => (
          <article key={proposal.id} className="mk-line">
            <div>
            <p className="mk-line-name">{proposal.quote_number || "Proposal"} · version {proposal.revision_number || 1}</p>
            <p className="mk-line-meta">{proposal.status}{proposal.total != null ? ` · ${proposal.total} ${proposal.currency || ""}` : ""}{proposal.revision_note ? ` · ${proposal.revision_note}` : ""}</p>
            <div className="mt-2 flex gap-2">
              <a className={lineBtn} href={`/sales/quotes/${proposal.id}`}>Open</a>
              {proposal.status !== "draft" && proposal.status !== "accepted" ? (
                <button type="button" className={lineBtn} onClick={() => void fetch(`/api/quotations/${proposal.id}/revise`, { method: "POST" }).then(() => reload())}>Revise</button>
              ) : null}
            </div>
            </div>
          </article>
        ))}
      </section>
      <section className="mk-panel">
        <h2>Contract and payments</h2>
        <p className="mk-next-when">Contracted {data?.contractValue == null ? "not set" : data.contractValue} · invoiced {invoiced} · received {received}</p>
        <p className="mt-2 text-[14px]">Contract {data?.contract?.status || "none"}{data?.contract?.file_name ? ` · ${data.contract.file_name}` : ""}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={lineBtn} onClick={() => setSheet("contract")}>{data?.contract ? "Update contract" : "Create contract"}</button>
          <button type="button" className={lineBtn} onClick={() => setSheet("payment")}>Record invoice or payment</button>
        </div>
      </section>
      {sheet === "service" ? (
        <MarketingSheet title="Add to the deal" detail="The price is copied now. A later catalogue change does not rewrite this deal." onClose={() => setSheet(null)}>
          <form className="so-form" onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return; void save({ record: "line", name: name.trim(), price: Number(price) || 0 }).then(() => { setName(""); setPrice(""); setSheet(null); }); }}>
            <label className="so-label">Service<input className="so-field" value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label className="so-label">Price<input className="so-field" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" /></label>
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <SheetActions submitLabel="Add service" onClose={() => setSheet(null)} />
          </form>
        </MarketingSheet>
      ) : null}
      {sheet === "contract" ? (
        <MarketingSheet title="Contract" detail="Electronic signature is not connected. Record the status and the file name you already have." onClose={() => setSheet(null)}>
          <form className="so-form" onSubmit={(event) => { event.preventDefault(); void save({ record: "contract", status: contractStatus, starts_on: startsOn || null, ends_on: endsOn || null, terms: terms || null, cancellation: cancellation || null, file_name: fileName || null }).then(() => setSheet(null)); }}>
            <label className="so-label">Status
              <select className="so-field" value={contractStatus} onChange={(event) => setContractStatus(event.target.value as "preparing" | "issued" | "signed")}>
                <option value="preparing">Preparing</option>
                <option value="issued">Issued</option>
                <option value="signed">Signed</option>
              </select>
            </label>
            <label className="so-label">Start<input className="so-field" type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} /></label>
            <label className="so-label">End<input className="so-field" type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} /></label>
            <label className="so-label">Payment terms<input className="so-field" value={terms} onChange={(event) => setTerms(event.target.value)} /></label>
            <label className="so-label">Cancellation<input className="so-field" value={cancellation} onChange={(event) => setCancellation(event.target.value)} /></label>
            <label className="so-label">Signed file name<span className="so-hint">The name is stored. The file is not uploaded.</span><input className="so-field" value={fileName} onChange={(event) => setFileName(event.target.value)} /></label>
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <SheetActions submitLabel="Save contract" onClose={() => setSheet(null)} />
          </form>
        </MarketingSheet>
      ) : null}
      {sheet === "payment" ? (
        <MarketingSheet title="Invoice or payment" detail="An invoice is not a payment. Received money is recorded on its own line." onClose={() => setSheet(null)}>
          <form className="so-form" onSubmit={(event) => { event.preventDefault(); void save({ record: "payment", kind, amount: Number(amount) || 0, note: note || null }).then(() => { setAmount(""); setNote(""); setSheet(null); }); }}>
            <label className="so-label">Kind
              <select className="so-field" value={kind} onChange={(event) => setKind(event.target.value as "invoice" | "received")}>
                <option value="invoice">Invoice issued</option>
                <option value="received">Payment received</option>
              </select>
            </label>
            <label className="so-label">Amount<input className="so-field" value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" /></label>
            <label className="so-label">Note<input className="so-field" value={note} onChange={(event) => setNote(event.target.value)} /></label>
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <SheetActions submitLabel="Save" onClose={() => setSheet(null)} />
          </form>
        </MarketingSheet>
      ) : null}
    </div>
  );
}
