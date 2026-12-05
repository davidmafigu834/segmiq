"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { backBtn, field, inkBtn, limeBtn, lineBtn } from "../solar-ui/primitives";
import { ACTIVITY_LABELS } from "./labels";
import { actor, companyName, contactName, userName, visibleActivities, visibleClients, visibleCompanies, visibleContacts, visibleDeals, visibleLeads, workspace } from "./rules";
import { useDesk } from "./store";
import { TODAY, type ActivityType, type RecordKind } from "./types";

export { backBtn, field, inkBtn, limeBtn, lineBtn };

export function useView() {
  const api = useDesk();
  const ws = workspace(api.desk);
  const user = actor(api.desk);
  return {
    ...api,
    ws,
    user,
    leads: visibleLeads(api.desk),
    deals: visibleDeals(api.desk),
    clients: visibleClients(api.desk),
    companies: visibleCompanies(api.desk),
    contacts: visibleContacts(api.desk),
    activities: visibleActivities(api.desk),
  };
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close" onClick={onClose} />
      <aside className="so-lead" role="dialog" aria-label={title}>
        <div className="so-lead-scroll">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-[20px] font-semibold leading-tight">{title}</h2>
            <button type="button" onClick={onClose} className={lineBtn}>Close</button>
          </div>
          <div className="mt-5 space-y-4">{children}</div>
        </div>
      </aside>
    </>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="so-label">{label}</span>
      {hint ? <span className="so-hint">{hint}</span> : null}
      {children}
    </label>
  );
}

export function Empty({ title, detail, action, onAction }: { title: string; detail: string; action?: string; onAction?: () => void }) {
  return (
    <div className="rounded-[12px] border border-sales-border bg-sales-surface px-4 py-8">
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="mt-1 max-w-[52ch] text-[14px] text-sales-text-secondary">{detail}</p>
      {action ? (
        <button type="button" onClick={onAction} className={`${limeBtn} mt-4`}>
          {action}
        </button>
      ) : null}
    </div>
  );
}

export function Denied({ detail = "You do not have permission to perform this action." }: { detail?: string }) {
  return <Empty title="Not available to you" detail={detail} />;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-[12px] border border-sales-border bg-sales-surface px-4 py-3 text-[13px] text-sales-text-secondary">{children}</p>;
}

export function download(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const ACTIVITY_TYPES = Object.keys(ACTIVITY_LABELS) as ActivityType[];
const SCHEDULED: ActivityType[] = ["meeting", "followup", "task"];

const LOG_HEADING: Record<ActivityType, string> = {
  call: "Log a call",
  whatsapp: "Log WhatsApp",
  email: "Log an email",
  meeting: "Schedule a meeting",
  followup: "Schedule a follow-up",
  task: "Create a task",
  note: "Add a note",
  other: "Log activity",
};

const LOG_NOTE: Record<ActivityType, string> = {
  call: "What they said, and what you agreed.",
  whatsapp: "What was discussed. Nothing is sent from here.",
  email: "What the email covered. Nothing is sent from here.",
  meeting: "Who is coming, and what you need to cover.",
  followup: "Why you are coming back.",
  task: "What needs to be done.",
  note: "Something worth keeping on this record.",
  other: "What should stay on the record.",
};

function suggestedTitle(type: ActivityType, about: string) {
  if (type === "note") return "";
  if (type === "call") return `Call with ${about}`;
  if (type === "whatsapp") return `WhatsApp with ${about}`;
  if (type === "email") return `Email to ${about}`;
  if (type === "meeting") return `Meeting with ${about}`;
  if (type === "followup") return `Follow up with ${about}`;
  if (type === "task") return `Task for ${about}`;
  return about;
}

export function ActivityForm({
  recordKind,
  recordId,
  preset = "call",
  dueDefault,
  choices,
  onClose,
}: {
  recordKind: RecordKind;
  recordId: string;
  preset?: ActivityType;
  dueDefault?: string;
  choices?: { id: string; kind: RecordKind; label: string }[];
  onClose: () => void;
}) {
  const view = useView();
  const about = recordTitle(recordKind, recordId, view);
  const [type, setType] = useState<ActivityType>(preset);
  const [title, setTitle] = useState(suggestedTitle(preset, about));
  const [dirty, setDirty] = useState(false);
  const [due, setDue] = useState(dueDefault || TODAY);
  const [target, setTarget] = useState(`${recordKind}:${recordId}`);
  const [start, setStart] = useState(preset === "meeting" ? "10:00" : "");
  const [description, setDescription] = useState("");
  const chosen = choices?.find((choice) => `${choice.kind}:${choice.id}` === target);
  const kind = chosen?.kind ?? recordKind;
  const relatedId = chosen?.id ?? recordId;
  const subject = chosen?.label ?? about;
  const scheduled = SCHEDULED.includes(type);
  const canSave = title.trim().length > 0 || (type === "note" && description.trim().length > 0);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function pickType(next: ActivityType) {
    setType(next);
    if (!dirty) setTitle(suggestedTitle(next, subject));
    if (next === "meeting" && !start) setStart("10:00");
  }

  function save() {
    if (!canSave) return;
    view.run({
      type: "createActivity",
      input: {
        type,
        title: type === "note" ? description.trim().slice(0, 80) : title.trim(),
        recordKind: kind,
        recordId: relatedId,
        ownerId: view.user?.id ?? "",
        due: type === "note" ? TODAY : due,
        start: type === "note" ? "" : start,
        end: "",
        description,
        status: type === "note" ? "completed" : "pending",
        reminder: type !== "note",
      },
    });
    onClose();
  }

  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close" onClick={onClose} />
      <aside className="mk-log" role="dialog" aria-modal="true" aria-labelledby="mk-log-title">
        <header className="mk-log-head">
          <div className="min-w-0">
            <p className="mk-log-kicker">{subject}</p>
            <h2 id="mk-log-title">{LOG_HEADING[type]}</h2>
          </div>
          <button type="button" className="mk-log-x" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </header>
        <div className="mk-log-body">
          <div className="mk-log-types" role="group" aria-label="Activity type">
            {ACTIVITY_TYPES.map((id) => (
              <button key={id} type="button" className="mk-log-type" aria-pressed={type === id} onClick={() => pickType(id)}>
                {ACTIVITY_LABELS[id]}
              </button>
            ))}
          </div>
          {choices && choices.length > 0 ? (
            <Field label="On this record">
              <select className={field} value={target} onChange={(event) => setTarget(event.target.value)}>
                {choices.map((choice) => <option key={`${choice.kind}:${choice.id}`} value={`${choice.kind}:${choice.id}`}>{choice.label}</option>)}
              </select>
            </Field>
          ) : null}
          <Field label={type === "note" ? "Note" : "Summary"}>
            {type === "note" ? (
              <textarea className={`${field} mk-log-note`} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={LOG_NOTE.note} />
            ) : (
              <input className={`${field} mk-log-summary`} value={title} onChange={(event) => { setTitle(event.target.value); setDirty(true); }} placeholder={suggestedTitle(type, subject)} />
            )}
          </Field>
          {type === "note" ? null : (
            <>
              <div className="so-add-pair">
                <Field label={scheduled ? "Date" : "When"}>
                  <input className={field} type="date" value={due} onChange={(event) => setDue(event.target.value)} />
                </Field>
                <Field label="Time">
                  <input className={field} type="time" value={start} onChange={(event) => setStart(event.target.value)} />
                </Field>
              </div>
              <Field label="Notes">
                <textarea className={field} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={LOG_NOTE[type]} />
              </Field>
            </>
          )}
          {type === "whatsapp" || type === "email" ? (
            <p className="mk-log-aside">{type === "whatsapp" ? "WhatsApp is not connected. This stays on the record and does not send a message." : "Email is not connected. This stays on the record and does not send an email."}</p>
          ) : null}
        </div>
        <footer className="mk-log-foot">
          <button type="button" className={lineBtn} onClick={onClose}>Cancel</button>
          <button type="button" className={limeBtn} disabled={!canSave} onClick={save}>{type === "note" ? "Save note" : scheduled ? "Schedule" : "Save"}</button>
        </footer>
      </aside>
    </>
  );
}

export function recordTitle(kind: RecordKind, id: string, view: ReturnType<typeof useView>) {
  if (kind === "lead") return view.leads.find((row) => row.id === id)?.name ?? "Lead";
  if (kind === "deal") return view.deals.find((row) => row.id === id)?.name ?? "Deal";
  if (kind === "company") return companyName(view.ws, id);
  if (kind === "contact") return contactName(view.ws, id);
  return companyName(view.ws, view.clients.find((row) => row.id === id)?.companyId ?? "");
}

export function ownerOptions(view: ReturnType<typeof useView>) {
  return view.ws.users.filter((person) => person.role === "salesperson" || person.role === "manager");
}

export function who(view: ReturnType<typeof useView>, id: string | null) {
  return userName(view.ws, id);
}
