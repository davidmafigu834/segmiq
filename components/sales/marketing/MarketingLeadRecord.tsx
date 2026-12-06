"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { limeBtn } from "@/components/sales/solar/desk";
import { MarketingSheet, SheetActions } from "@/components/sales/marketing/MarketingSheet";
import type { LeadDirectoryRow } from "@/lib/sales/leads-directory/types";
import type { LeadStatus } from "@/types";
import "./marketing-desk.css";

const QUALIFICATION = [
  ["qualification_need", "Need"],
  ["qualification_decision", "Decision maker"],
  ["qualification_budget", "Budget"],
  ["qualification_interest", "Interest"],
  ["qualification_timeline", "Timeline"],
] as const;

const STEPS: { id: LeadStatus; label: string }[] = [
  { id: "NEW", label: "New lead" },
  { id: "CONTACTED", label: "Contacted" },
  { id: "QUALIFIED", label: "Qualified" },
  { id: "CONVERTED_TO_DEAL", label: "Converted" },
];

export function MarketingLeadRecord({
  row,
  onBack,
}: {
  row: LeadDirectoryRow;
  onBack: () => void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<LeadStatus>(row.status);
  const [followUp, setFollowUp] = useState(row.followUpDate?.slice(0, 10) ?? "");
  const [note, setNote] = useState("");
  const [closeOn, setCloseOn] = useState("");
  const [sheet, setSheet] = useState<null | "call" | "convert">(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<Record<(typeof QUALIFICATION)[number][0], boolean>>({
    qualification_need: false,
    qualification_decision: false,
    qualification_budget: false,
    qualification_interest: false,
    qualification_timeline: false,
  });
  const index = STEPS.findIndex((step) => step.id === status);

  useEffect(() => {
    void fetch(`/api/leads/${row.id}`)
      .then((res) => res.json())
      .then((json: { lead?: Record<string, boolean> }) => {
        const lead = json.lead;
        if (!lead) return;
        setChecks({
          qualification_need: Boolean(lead.qualification_need),
          qualification_decision: Boolean(lead.qualification_decision),
          qualification_budget: Boolean(lead.qualification_budget),
          qualification_interest: Boolean(lead.qualification_interest),
          qualification_timeline: Boolean(lead.qualification_timeline),
        });
      })
      .catch(() => undefined);
  }, [row.id]);

  async function toggleCheck(key: (typeof QUALIFICATION)[number][0], value: boolean) {
    setChecks((current) => ({ ...current, [key]: value }));
    const res = await fetch(`/api/leads/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: value }),
    });
    if (!res.ok) setError("Could not save qualification.");
  }

  async function move(next: LeadStatus) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/leads/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error || "Could not move this lead.");
      return;
    }
    setStatus(next);
  }

  async function saveFollowUp(day: string) {
    setFollowUp(day);
    const res = await fetch(`/api/leads/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ follow_up_date: day || null }),
    });
    if (!res.ok) setError("Could not save the follow-up.");
  }

  async function logCall() {
    const callbackAt = followUp ? new Date(`${followUp}T09:00:00`).toISOString() : new Date(Date.now() + 86400000).toISOString();
    setBusy(true);
    const res = await fetch(`/api/leads/${row.id}/log-call`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reachOutcome: "reached",
        result: "follow_up",
        reason: note.trim() || "Follow up",
        callbackAt,
        notes: note.trim() || undefined,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not log the call.");
      return;
    }
    setStatus((current) => (current === "NEW" ? "CONTACTED" : current));
    setSheet(null);
    setNote("");
  }

  async function convert() {
    setBusy(true);
    const res = await fetch(`/api/leads/${row.id}/create-deal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: row.company || row.name || "Deal",
        stage: "QUALIFIED",
        expectedDecisionAt: closeOn || null,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setError(json.error || "Could not convert this lead.");
      return;
    }
    const json = (await res.json().catch(() => ({}))) as { deal?: { id?: string } };
    if (json.deal?.id) router.push(`/sales/pipeline?deal=${json.deal.id}`);
    else router.push("/sales/pipeline");
  }

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={onBack}>Leads</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{row.sourceLabel || "Lead"}</p>
          <h1 className="mk-rec-title">{row.company || row.name || "Lead"}</h1>
          <p className="mk-rec-sub">{[row.name, row.phone].filter(Boolean).join(" · ") || "No contact yet"}</p>
        </div>
        <div className="mk-rec-actions">
          {status === "QUALIFIED" ? (
            <button type="button" className={limeBtn} disabled={busy} onClick={() => setSheet("convert")}>Convert to deal</button>
          ) : (
            <button type="button" className={limeBtn} disabled={busy} onClick={() => setSheet("call")}>Log a call</button>
          )}
        </div>
      </header>
      {error ? <p className="text-[14px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {status === "NOT_QUALIFIED" ? <p className="mk-rec-banner">Disqualified.</p> : null}
      <div className="mk-steps" role="tablist" aria-label="Lead stage">
        {STEPS.map((step, stepIndex) => (
          <button key={step.id} type="button" className={index > stepIndex ? "mk-step is-past" : "mk-step"} aria-current={status === step.id ? "step" : undefined} disabled={busy || step.id === "CONVERTED_TO_DEAL"} onClick={() => void move(step.id)}>
            {step.label}
          </button>
        ))}
      </div>
      <div className="mk-quiet">
        {status !== "CONVERTED_TO_DEAL" && status !== "NOT_QUALIFIED" ? <button type="button" onClick={() => void move("NOT_QUALIFIED")}>Disqualify</button> : null}
        {status !== "QUALIFIED" && status !== "CONVERTED_TO_DEAL" ? <button type="button" onClick={() => void move("QUALIFIED")}>Mark qualified</button> : null}
      </div>
      <div className="mk-rec-grid">
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Contact</h2>
            <p className="mk-person-name">{row.name || "No contact"}</p>
            <div className="mk-person-links">
              {row.email ? <a href={`mailto:${row.email}`}>{row.email}</a> : null}
              {row.phone ? <a href={`tel:${row.phone}`}>{row.phone}</a> : null}
            </div>
          </section>
          <section className="mk-panel">
            <h2>Qualification</h2>
            {QUALIFICATION.map(([key, label]) => (
              <button key={key} type="button" className="mk-check" aria-pressed={checks[key]} onClick={() => void toggleCheck(key, !checks[key])}>
                <span className="mk-check-box" aria-hidden>{checks[key] ? "✓" : ""}</span>
                {label}
              </button>
            ))}
          </section>
          <section className="mk-panel">
            <h2>Business</h2>
            <dl className="mk-facts">
              <div><dt>Company</dt><dd>{row.company || "—"}</dd></div>
              <div><dt>Source</dt><dd>{row.sourceLabel || "—"}</dd></div>
              <div><dt>Location</dt><dd>{row.location || "—"}</dd></div>
              <div><dt>Budget</dt><dd>{row.budget || "—"}</dd></div>
            </dl>
          </section>
        </div>
        <aside className={`mk-next${followUp && followUp < new Date().toISOString().slice(0, 10) ? " is-over" : followUp === new Date().toISOString().slice(0, 10) ? " is-today" : ""}`}>
          <h2>Next</h2>
          <p className="mk-next-title">{!followUp ? "No follow-up is scheduled." : followUp < new Date().toISOString().slice(0, 10) ? "Overdue" : followUp === new Date().toISOString().slice(0, 10) ? "Today" : followUp}</p>
          <label className="mk-next-when" htmlFor="lead-follow">Follow-up</label>
          <input id="lead-follow" className="mk-field mt-2" type="date" value={followUp} onChange={(event) => void saveFollowUp(event.target.value)} />
        </aside>
      </div>
      {sheet === "call" ? (
        <MarketingSheet title="Log a call" kicker={row.company || row.name || "Lead"} detail="This stays on the lead. Nothing is sent." onClose={() => setSheet(null)}>
          <form className="so-form" onSubmit={(event) => { event.preventDefault(); void logCall(); }}>
            <label className="so-label">
              What was said
              <textarea className="so-field" value={note} onChange={(event) => setNote(event.target.value)} placeholder="What they said, and what you agreed." />
            </label>
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <SheetActions submitLabel="Save call" busy={busy} onClose={() => setSheet(null)} />
          </form>
        </MarketingSheet>
      ) : null}
      {sheet === "convert" ? (
        <MarketingSheet title="Convert to deal" kicker={row.company || row.name || "Lead"} detail="The lead, company, contact and owner stay linked. A second conversion is refused." onClose={() => setSheet(null)}>
          <form className="so-form" onSubmit={(event) => { event.preventDefault(); void convert(); }}>
            <label className="so-label">
              Expected close
              <input className="so-field" type="date" value={closeOn} onChange={(event) => setCloseOn(event.target.value)} />
            </label>
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <SheetActions submitLabel="Create deal" busy={busy} onClose={() => setSheet(null)} />
          </form>
        </MarketingSheet>
      ) : null}
    </div>
  );
}
