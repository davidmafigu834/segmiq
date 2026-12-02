"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { EmptyNote, Head, Panel, QuietRow, field, inkBtn, limeBtn, lineBtn } from "./primitives";

type Answers = {
  need: string;
  product: string;
  budget: string;
  when: string;
  decision: string;
  serious: string;
};

type Lane = "new" | "contacted" | "nurture" | "closed";

type Lead = {
  id: string;
  name: string;
  place: string;
  phone: string;
  lane: Lane;
  answers: Answers;
};

const EMPTY: Answers = { need: "", product: "", budget: "", when: "", decision: "", serious: "" };

const QUESTIONS: Array<{ key: keyof Answers; label: string; hint: string; options: string[] }> = [
  {
    key: "need",
    label: "What does the customer need?",
    hint: "The problem they want solved.",
    options: ["Backup during outages", "Cut the monthly bill", "New build", "Not sure yet"],
  },
  {
    key: "product",
    label: "Which product or service?",
    hint: "What they asked about.",
    options: ["Backup", "Grid-tie", "Hybrid", "Not sure"],
  },
  {
    key: "budget",
    label: "What is their budget?",
    hint: "Not discussed yet is a complete answer.",
    options: ["Not discussed yet", "Under US$2,000", "US$2,000–5,000", "Over US$5,000"],
  },
  {
    key: "when",
    label: "When are they planning to buy?",
    hint: "This sets the nurture timing.",
    options: ["This month", "This quarter", "Later", "Just looking"],
  },
  {
    key: "decision",
    label: "Are they the decision-maker?",
    hint: "Who can say yes.",
    options: ["Yes", "They influence", "Not yet"],
  },
  {
    key: "serious",
    label: "How serious is their intention?",
    hint: "How ready the conversation is.",
    options: ["Ready to move", "Comparing", "Browsing"],
  },
];

const COLUMNS: Array<{ id: Lane; label: string; hint: string }> = [
  { id: "new", label: "New", hint: "Name and phone. Write the answers if you already know them." },
  { id: "contacted", label: "Contacted", hint: "You have spoken. The qualification is still open." },
  { id: "nurture", label: "Nurture", hint: "Qualified. Stay in touch until the timing is right." },
];

function blankAnswers(): Answers {
  return { ...EMPTY };
}

const STARTER: Lead[] = [
  {
    id: "amina",
    name: "Amina Cruz",
    place: "Newlands",
    phone: "077 411 2208",
    lane: "new",
    answers: blankAnswers(),
  },
  {
    id: "kuda",
    name: "Kuda Sibanda",
    place: "Borrowdale",
    phone: "077 220 1184",
    lane: "contacted",
    answers: { ...blankAnswers(), need: "Backup during outages", product: "Hybrid" },
  },
  {
    id: "farai",
    name: "Farai Dube",
    place: "Avondale",
    phone: "077 903 4410",
    lane: "nurture",
    answers: {
      need: "Cut the monthly bill",
      product: "Grid-tie",
      budget: "Not discussed yet",
      when: "Later",
      decision: "Not yet",
      serious: "Comparing",
    },
  },
  {
    id: "tapiwa",
    name: "Tapiwa Gumbo",
    place: "Mabelreign",
    phone: "077 615 0091",
    lane: "closed",
    answers: {
      need: "A generator only",
      product: "Not sure",
      budget: "Under US$2,000",
      when: "Just looking",
      decision: "Yes",
      serious: "Browsing",
    },
  },
];

function missing(answers: Answers) {
  return QUESTIONS.filter((question) => !answers[question.key]);
}

function ready(answers: Answers) {
  return missing(answers).length === 0;
}

function nurturePlan(answers: Answers) {
  if (answers.decision === "Not yet") {
    return { when: "This Friday", focus: "Ask who makes the decision." };
  }
  if (answers.when === "Later" || answers.when === "Just looking" || answers.serious === "Browsing") {
    return { when: "Next month", focus: "Check whether the timing has moved." };
  }
  if (answers.serious === "Comparing") {
    return { when: "In two weeks", focus: "Ask what they still need before they decide." };
  }
  if (answers.budget === "Not discussed yet") {
    return { when: "This Friday", focus: "Ask what they can spend." };
  }
  return { when: "This Friday", focus: "Confirm the package and book the next conversation." };
}

function fact(lead: Lead) {
  const parts = [lead.answers.product, lead.answers.when].filter(Boolean);
  if (lead.lane === "nurture") return parts.join(" · ") || "Qualified";
  if (parts.length === 0) return lead.lane === "contacted" ? "Qualification started" : "No answers yet";
  return parts.join(" · ");
}

function nextLine(lead: Lead) {
  if (lead.lane === "nurture") {
    const plan = nurturePlan(lead.answers);
    return `${plan.when} · ${plan.focus}`;
  }
  if (lead.lane === "closed") return "Closed as not qualified";
  const open = missing(lead.answers);
  if (open.length === 0) return "Ready to move into nurture";
  if (lead.lane === "contacted") return `Still need ${open.length === 1 ? open[0].label.replace(/\?$/, "").toLowerCase() : `${open.length} answers`}`;
  return "Write what you know";
}

function Sheet({ title, detail, onClose, children }: { title: string; detail: string; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close form" onClick={onClose} />
      <aside className="so-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="so-sheet-scroll">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-sales-text-muted">Solar installation</p>
              <h2 className="mt-1 font-display text-[28px] font-semibold leading-none tracking-[-0.03em]">{title}</h2>
              <p className="mt-2 text-[14px] text-sales-text-secondary">{detail}</p>
            </div>
            <button type="button" className={`${lineBtn} inline-flex w-9 items-center justify-center px-0`} onClick={onClose} aria-label="Close">
              <X size={16} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          {children}
        </div>
      </aside>
    </>
  );
}

function Choices({ label, hint, value, options, onPick }: { label: string; hint: string; value: string; options: string[]; onPick: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="so-label">
        {label}
        <span className="so-hint">{hint}</span>
      </legend>
      <div className="so-choices">
        {options.map((option) => (
          <button key={option} type="button" className={`so-choice ${value === option ? "is-on" : ""}`} aria-pressed={value === option} onClick={() => onPick(option)}>
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function QualifyFlow({ loading }: { loading: boolean }) {
  const [leads, setLeads] = useState<Lead[]>(STARTER);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", phone: "", place: "", answers: blankAnswers() });
  const [error, setError] = useState<string | null>(null);

  const open = leads.find((lead) => lead.id === openId) ?? null;

  function patchLead(id: string, answers: Answers) {
    setLeads((rows) => rows.map((lead) => (lead.id === id ? { ...lead, answers } : lead)));
  }

  function move(id: string, lane: Lane, message: string) {
    setLeads((rows) => rows.map((lead) => (lead.id === id ? { ...lead, lane } : lead)));
    setOpenId(null);
    setNote(message);
  }

  function saveNew(lane: Lane) {
    const name = draft.name.trim();
    const phone = draft.phone.trim();
    if (name.length < 2) {
      setError("Enter a name.");
      return;
    }
    if (phone.length < 6) {
      setError("Enter a phone number.");
      return;
    }
    if (lane === "nurture" && !ready(draft.answers)) {
      setError("Answer all six questions to qualify.");
      return;
    }
    const id = name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "") || "lead";
    const partial = Object.values(draft.answers).some(Boolean);
    const placed: Lane = lane === "nurture" ? "nurture" : partial ? "contacted" : "new";
    setLeads((rows) => [
      {
        id: `${id}-${rows.length + 1}`,
        name,
        phone,
        place: draft.place.trim() || "Harare",
        lane: placed,
        answers: draft.answers,
      },
      ...rows,
    ]);
    setAdding(false);
    setDraft({ name: "", phone: "", place: "", answers: blankAnswers() });
    setError(null);
    setNote(
      placed === "nurture"
        ? `${name} is qualified and in nurture.`
        : placed === "contacted"
          ? `${name} is contacted. Finish the answers to nurture.`
          : `${name} is on the board. The answers can wait.`
    );
  }

  function onAdd(event: FormEvent) {
    event.preventDefault();
    saveNew(ready(draft.answers) ? "nurture" : "new");
  }

  const plan = open && ready(open.answers) ? nurturePlan(open.answers) : null;
  const draftPlan = ready(draft.answers) ? nurturePlan(draft.answers) : null;
  const closed = leads.filter((lead) => lead.lane === "closed");

  return (
    <div className="space-y-8">
      <Head
        kicker="Sales"
        title="Qualification"
        detail="A lead starts with a name and a phone. The six answers qualify it, and a qualified lead goes into nurture."
        action="New lead"
        onAction={() => {
          setAdding(true);
          setOpenId(null);
          setError(null);
        }}
      />
      <ol className="so-path" aria-label="Qualification flow">
        <li>New lead</li>
        <li>Write the answers</li>
        <li>Qualified</li>
        <li>Nurture</li>
      </ol>
      {note ? <p className="text-[14px] text-sales-text-secondary" role="status">{note}</p> : null}
      {loading ? (
        <div className="so-board" aria-hidden>
          {COLUMNS.map((column) => (
            <div key={column.id} className="so-col">
              <span className="re-bone m-3 block h-24" />
            </div>
          ))}
        </div>
      ) : (
        <div className="so-board">
          {COLUMNS.map((column) => {
            const cards = leads.filter((lead) => lead.lane === column.id);
            return (
              <section key={column.id} className={`so-col ${column.id === "nurture" ? "so-hold" : ""}`} aria-label={column.label}>
                <header className="so-col-head">
                  <h2 className="text-[14px] font-semibold">{column.label}</h2>
                  <span className="text-[12px] tabular-nums text-sales-text-muted">{cards.length}</span>
                </header>
                <p className="so-col-hint">{column.hint}</p>
                {cards.length === 0 ? (
                  <p className="px-3 py-4 text-[13px] text-sales-text-secondary">None here.</p>
                ) : (
                  <ul className="so-col-list">
                    {cards.map((card) => (
                      <li key={card.id}>
                        <button type="button" className="so-card" onClick={() => { setOpenId(card.id); setAdding(false); }}>
                          <span className="so-card-top">
                            <span className="so-card-name">{card.name}</span>
                          </span>
                          <span className="so-card-place">{card.place}</span>
                          <span className="so-card-fact">{fact(card)}</span>
                          <span className="so-card-next">{nextLine(card)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      <Panel title="Not qualified" count={closed.length}>
        {closed.length === 0 ? (
          <EmptyNote title="No closed leads" detail="A lead lands here when the answers say there is nothing to nurture." />
        ) : (
          <ul>
            {closed.map((lead) => (
              <QuietRow
                key={lead.id}
                name={lead.name}
                detail={`${lead.place} · ${lead.answers.need || "No need recorded"}`}
                action="Open"
                onAction={() => { setOpenId(lead.id); setAdding(false); }}
              />
            ))}
          </ul>
        )}
      </Panel>

      {adding ? (
        <Sheet title="New lead" detail="Name and phone save the lead. Fill the answers now if you already know them." onClose={() => setAdding(false)}>
          <form className="so-form" onSubmit={onAdd}>
            <label className="so-label">
              Name
              <input className={field} value={draft.name} autoFocus onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label className="so-label">
              Phone
              <input className={field} inputMode="tel" placeholder="077 000 0000" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
            </label>
            <label className="so-label">
              Area
              <span className="so-hint">Optional.</span>
              <input className={field} value={draft.place} onChange={(event) => setDraft({ ...draft, place: event.target.value })} />
            </label>
            {QUESTIONS.map((question) => (
              <Choices
                key={question.key}
                label={question.label}
                hint={question.hint}
                value={draft.answers[question.key]}
                options={question.options}
                onPick={(value) => setDraft({ ...draft, answers: { ...draft.answers, [question.key]: value } })}
              />
            ))}
            {draftPlan ? (
              <p className="text-[14px] text-sales-text-secondary">
                Qualified. Nurture starts {draftPlan.when.toLowerCase()}. {draftPlan.focus}
              </p>
            ) : (
              <p className="text-[14px] text-sales-text-secondary">Leave the answers blank and the lead stays new.</p>
            )}
            {error ? <p className="so-alert" role="alert">{error}</p> : null}
            <div className="so-form-actions">
              <button type="submit" className={limeBtn}>{draftPlan ? "Add into nurture" : "Add lead"}</button>
              {draftPlan ? (
                <button type="button" className={lineBtn} onClick={() => saveNew("new")}>Add without qualifying</button>
              ) : null}
              <button type="button" className={lineBtn} onClick={() => setAdding(false)}>Close</button>
            </div>
          </form>
        </Sheet>
      ) : null}

      {open ? (
        <Sheet
          title={open.name}
          detail={open.lane === "nurture" ? "Qualified. This is the nurture plan." : open.lane === "closed" ? "Closed as not qualified." : "Write the answers, then move the lead into nurture."}
          onClose={() => setOpenId(null)}
        >
          <div className="so-form">
            <p className="text-[13px] text-sales-text-muted">{open.place} · {open.phone}</p>
            {QUESTIONS.map((question) => (
              <Choices
                key={question.key}
                label={question.label}
                hint={question.hint}
                value={open.answers[question.key]}
                options={question.options}
                onPick={(value) => patchLead(open.id, { ...open.answers, [question.key]: value })}
              />
            ))}
            {plan && open.lane !== "closed" ? (
              <p className="text-[14px] text-sales-text-secondary">
                Nurture: {plan.when}. {plan.focus}
              </p>
            ) : open.lane !== "closed" ? (
              <p className="text-[14px] text-sales-text-secondary">
                Still open: {missing(open.answers).map((question) => question.label.replace(/\?$/, "").toLowerCase()).join(", ")}.
              </p>
            ) : (
              <p className="text-[14px] text-sales-text-secondary">The answers stay on the lead. Reopen it to put it back into nurture.</p>
            )}
            <div className="so-form-actions">
              {open.lane === "closed" ? (
                <button
                  type="button"
                  className={`${limeBtn} disabled:opacity-40`}
                  disabled={!ready(open.answers)}
                  onClick={() => move(open.id, "nurture", `${open.name} is back in nurture.`)}
                >
                  Put into nurture
                </button>
              ) : open.lane === "nurture" ? (
                <button type="button" className={inkBtn} onClick={() => { setOpenId(null); setNote(`${open.name} stays in nurture. Next contact is ${plan?.when.toLowerCase() ?? "set"}.`); }}>
                  Keep nurturing
                </button>
              ) : (
                <button
                  type="button"
                  className={`${limeBtn} disabled:opacity-40`}
                  disabled={!plan}
                  onClick={() => plan && move(open.id, "nurture", `${open.name} is qualified. Next contact is ${plan.when.toLowerCase()}.`)}
                >
                  Move into nurture
                </button>
              )}
              {open.lane !== "closed" ? (
                <button type="button" className={lineBtn} onClick={() => move(open.id, "closed", `${open.name} is closed as not qualified.`)}>
                  Not qualified
                </button>
              ) : null}
              <button type="button" className={lineBtn} onClick={() => setOpenId(null)}>Close</button>
            </div>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
