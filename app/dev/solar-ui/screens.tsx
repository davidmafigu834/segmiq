"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Check, CheckCheck, ChevronDown, ExternalLink, Eye, EyeOff, Mail, MessageSquare, Mic, Moon, MoreVertical, Paperclip, Phone, Plus, Search, Send, Smile, Star, Sun, Video, X } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import {
  CALENDAR_DAYS,
  CALENDAR_EVENTS,
  CALENDAR_TODAY,
  type CalendarKind,
  COMPANIES,
  INSTALL_STEPS,
  MILESTONES,
  OPPORTUNITIES,
  PACKAGES,
  PRODUCTS,
  PROJECTS,
  QUOTES,
  STAGES,
  TEAM,
  WORK,
  companyById,
  type CompanyId,
  type StageId,
} from "./desk";
import type { Screen } from "./nav";
import { QualifyFlow } from "./QualifyFlow";
import { Bones, EmptyNote, Head, Panel, QuietRow, WorkRow, backBtn, field, inkBtn, limeBtn, lineBtn } from "./primitives";

export function ScreenBody({
  screen,
  loading,
  focus,
  dark,
  companyId,
  onToggleDark,
  onOpen,
}: {
  screen: Screen;
  loading: boolean;
  focus: string | null;
  dark: boolean;
  companyId: CompanyId;
  onToggleDark: () => void;
  onOpen: (screen: Screen, id?: string) => void;
}) {
  const company = companyById(companyId);
  const filled = companyId === "sunline";

  if (screen === "signin") return <SignIn dark={dark} onToggleDark={onToggleDark} onEnter={() => onOpen("dashboard")} />;
  if (!filled && screen !== "settings" && screen !== "states" && screen !== "team") {
    return (
      <div className="space-y-8">
        <Head kicker={company.preset} title={company.name} detail={`${company.place}. This desk has no open solar jobs yet. Sunline Solar carries the sample.`} />
        <Panel title="Open work">
          <EmptyNote title="Nothing waiting" detail="Switch back to Sunline Solar to walk a lead through visit, quotation, installation, and handover." />
        </Panel>
      </div>
    );
  }
  if (screen === "dashboard") return <Dashboard loading={loading} onOpen={onOpen} />;
  if (screen === "pipeline") return <Pipeline key={focus ?? "all"} loading={loading} pileId={focus} onOpen={onOpen} />;
  if (screen === "qualify") return <QualifyFlow loading={loading} />;
  if (screen === "opportunity") return <Opportunity focus={focus} onOpen={onOpen} />;
  if (screen === "whatsapp") return <WhatsApp onOpen={onOpen} />;
  if (screen === "visit") return <Visit focus={focus} onOpen={onOpen} />;
  if (screen === "projects") return <Projects key={focus ?? "list"} loading={loading} startAdding={focus === "add"} onOpen={onOpen} />;
  if (screen === "project") return <ProjectRecord focus={focus} onOpen={onOpen} />;
  if (screen === "quote") return <Quote focus={focus} onOpen={onOpen} />;
  if (screen === "customer") return <Customer key={focus ?? "customer"} focus={focus} onOpen={onOpen} />;
  if (screen === "work") return <MyWork loading={loading} onOpen={onOpen} />;
  if (screen === "calendar") return <Calendar loading={loading} onOpen={onOpen} />;
  if (screen === "quotations") return <Quotes key={focus ?? "list"} loading={loading} startAdding={focus === "add"} onOpen={onOpen} />;
  if (screen === "leads") return <Leads key={focus ?? "list"} loading={loading} startAdding={focus === "add"} onOpen={onOpen} />;
  if (screen === "customers") return <Customers loading={loading} onOpen={onOpen} />;
  if (screen === "settings") return <Settings companyName={company.name} />;
  if (screen === "states") return <States />;
  if (screen === "social") return <Social onOpen={onOpen} />;
  if (screen === "products" || screen === "inventory") return <Stock loading={loading} kind={screen} />;
  if (screen === "packages") return <Packages loading={loading} />;
  if (screen === "team") return <TeamPage loading={loading} />;
  if (screen === "reports") return <Reports onOpen={onOpen} />;
  if (screen === "command" || screen === "agent") return <Ask title={screen === "command" ? "Command Center" : "SegmiQ Agent"} />;
  if (screen === "documents") return <Documents />;
  if (screen === "billing") return <Billing />;
  return null;
}

function Dashboard({ loading, onOpen }: { loading: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  const todayEvents = CALENDAR_EVENTS.filter((row) => row.day === CALENDAR_TODAY);
  const ahead = CALENDAR_EVENTS.filter((row) => row.day > CALENDAR_TODAY);
  const tomorrowKey = CALENDAR_DAYS.find((row) => row.key > CALENDAR_TODAY)?.key ?? "";
  const tomorrow = ahead.filter((row) => row.day === tomorrowKey);
  const later = ahead.filter((row) => row.day !== tomorrowKey);
  const cup = cupRows();
  const energy = cup.filter((row) => row.id !== "won").reduce((best, row) => (row.value > best.value || (row.value === best.value && row.count > best.count) ? row : best));
  const forecast = monthForecast();
  const tomorrowLine = tomorrow.length === 1
    ? `Tomorrow is ${tomorrow[0].name}.`
    : tomorrow.length > 1
      ? `Tomorrow has ${tomorrow.length} things to prepare.`
      : "Nothing is booked for tomorrow.";

  return (
    <div className="space-y-8">
      <Head
        kicker="Sunline Solar"
        title="Dashboard"
        detail={`${deskDate(CALENDAR_TODAY)}. ${todayEvents.length} jobs today. ${tomorrowLine}`}
      />
      <div className="so-split">
        <Panel title="Today" count={loading ? undefined : todayEvents.length}>
          {loading ? <Bones /> : todayEvents.length === 0 ? (
            <EmptyNote title="Nothing on today" detail="The next booked work stays under Prepare." />
          ) : (
            <ul>
              {todayEvents.map((row) => (
                <WorkRow
                  key={`${row.day}-${row.time}-${row.id}`}
                  name={row.name}
                  meta={`${row.time} · ${KIND_LABEL[row.kind]}`}
                  detail={row.detail}
                  mark={row.due === "overdue" ? "overdue" : "today"}
                  action={eventAction(row.kind)}
                  onAction={() => onOpen(row.screen, row.id)}
                />
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Prepare" count={loading ? undefined : ahead.length}>
          {loading ? <Bones /> : ahead.length === 0 ? (
            <EmptyNote title="Nothing to prepare" detail="Later bookings will wait here." />
          ) : (
            <ul>
              {tomorrow.length > 0 ? <li className="so-kicker">Tomorrow</li> : null}
              {tomorrow.map((row) => (
                <WorkRow
                  key={`${row.day}-${row.time}-${row.id}`}
                  name={row.name}
                  meta={`${row.time} · ${KIND_LABEL[row.kind]}`}
                  detail={row.detail}
                  action={eventAction(row.kind)}
                  onAction={() => onOpen(row.screen, row.id)}
                />
              ))}
              {later.length > 0 ? <li className="so-kicker">Later this week</li> : null}
              {later.map((row) => (
                <WorkRow
                  key={`${row.day}-${row.time}-${row.id}`}
                  name={row.name}
                  meta={`${whenLabel(row.day)} · ${row.time} · ${KIND_LABEL[row.kind]}`}
                  detail={row.detail}
                  action={eventAction(row.kind)}
                  onAction={() => onOpen(row.screen, row.id)}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section className="so-cup-card" aria-label="Where the deals sit">
        <div className="so-cup-layout">
          <div>
            <h2 className="so-cup-title">Where the deals sit</h2>
            {loading ? <Bones /> : (
              <>
                <div className="so-cup">
                  {cup.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      className={`so-cup-row${row.id === energy.id ? " is-energy" : ""}${row.id === "won" ? " is-won" : ""}`}
                      style={{ ["--cup-top" as string]: row.top, ["--cup-bot" as string]: row.bot }}
                      aria-label={`${row.label}, ${row.count}${row.id === energy.id ? ". Spend energy here" : ""}`}
                      onClick={() => onOpen("pipeline", row.id)}
                    >
                      <span className="so-cup-name">{row.label}</span>
                      <span className="so-cup-shape" aria-hidden />
                      <span className="so-cup-n">{row.count}</span>
                    </button>
                  ))}
                </div>
                <button type="button" className="so-cup-lost" onClick={() => onOpen("pipeline", "lost")}>
                  Lost <span>{OPPORTUNITIES.filter((row) => row.stage === "LOST").length}</span>
                </button>
              </>
            )}
          </div>
          <aside className="so-energy">
            <p>Spend energy</p>
            <h3>{energy.label}</h3>
            <p>{energyLine(energy)}</p>
            <button type="button" className={inkBtn} onClick={() => onOpen("pipeline", energy.id)}>Open {energy.label}</button>
          </aside>
        </div>
      </section>

      <section aria-label="November forecast">
        <h2 className="mb-3 font-display text-[18px] font-semibold leading-tight tracking-[-0.02em]">November</h2>
        {loading ? <Bones /> : (
          <div className="so-forecast">
            <div className="so-forecast-grid">
              <div>
                <p className="text-[12px] font-semibold text-sales-text-muted">By {monthEnd(CALENDAR_TODAY)}</p>
                <p className="so-forecast-sum">{usd(forecast.look)}</p>
                <p className="mt-3 text-[14px] leading-[22px] text-sales-text-secondary">
                  If the priced deals close, on top of {usd(forecast.won)} already won. Moving a stage does not collect the money. The figure counts only if they close.
                </p>
                <dl className="so-facts">
                  <div>
                    <dt>Already won</dt>
                    <dd>{usd(forecast.won)}</dd>
                  </div>
                  <div>
                    <dt>Still in play</dt>
                    <dd>{usd(forecast.play)}</dd>
                  </div>
                  <div>
                    <dt>No price yet</dt>
                    <dd>{forecast.unpriced.length}</dd>
                  </div>
                </dl>
              </div>
              <div>
                <p className="mb-1 text-[14px] text-sales-text-secondary">Focus here and each deal moves one stage.</p>
                <ul>
                  {forecast.moves.map((row) => (
                    <li key={row.id} className="so-move">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold">{row.name}</p>
                        <p className="truncate text-[13px] text-sales-text-secondary">{row.from} to {row.to}</p>
                        <p className="truncate text-[13px] text-sales-text-muted">{row.next}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <p className="text-[14px] font-semibold tabular-nums">{usd(row.value)}</p>
                        <button type="button" className={inkBtn} onClick={() => onOpen("opportunity", row.id)}>Open</button>
                      </div>
                    </li>
                  ))}
                </ul>
                {forecast.unpriced.length > 0 ? (
                  <p className="mt-3 text-[13px] leading-[20px] text-sales-text-muted">
                    {nameList(forecast.unpriced.map((row) => row.name))} {forecast.unpriced.length === 1 ? "has" : "have"} no price, so {forecast.unpriced.length === 1 ? "that deal stays" : "those deals stay"} out of this figure.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const KIND_LABEL: Record<CalendarKind, string> = {
  visit: "Site visit",
  follow: "Follow-up",
  install: "Installation",
};

const WEEKDAY: Record<(typeof CALENDAR_DAYS)[number]["weekday"], string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const NEXT_STAGE: Partial<Record<StageId, StageId>> = {
  NEW_LEAD: "CONTACTED",
  CONTACTED: "QUALIFIED",
  QUALIFIED: "SITE_VISIT_REQUIRED",
  SITE_VISIT_REQUIRED: "SITE_VISIT_COMPLETED",
  SITE_VISIT_COMPLETED: "PROPOSAL_PREPARED",
  PROPOSAL_PREPARED: "QUOTE_SENT",
  QUOTE_SENT: "NEGOTIATION",
  NEGOTIATION: "WON",
};

function eventAction(kind: CalendarKind) {
  if (kind === "visit") return "Open visit";
  if (kind === "install") return "Open project";
  return "Open";
}

function whenLabel(day: string) {
  const known = CALENDAR_DAYS.find((row) => row.key === day);
  return known ? WEEKDAY[known.weekday] : day;
}

function deskDate(iso: string) {
  const [, month, day] = iso.split("-").map(Number);
  const known = CALENDAR_DAYS.find((row) => row.key === iso);
  const week = known ? WEEKDAY[known.weekday] : "";
  return `${week} ${day} ${MONTHS[month - 1]}`.trim();
}

function monthEnd(iso: string) {
  const [year, month] = iso.split("-").map(Number);
  const last = new Date(year, month, 0).getDate();
  return `${last} ${MONTHS[month - 1]}`;
}

function usd(value: number) {
  return `US$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)}`;
}

function quoteValue(name: string) {
  const row = QUOTES.find((item) => item.customer === name);
  if (!row?.amount.startsWith("US$")) return 0;
  const value = Number(row.amount.replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function nameList(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

type CupRow = {
  id: (typeof PILES)[number]["id"];
  label: string;
  count: number;
  value: number;
  names: string[];
  next: string[];
  top: number;
  bot: number;
};

function cupRows(): CupRow[] {
  const edges = [100];
  for (let index = 0; index < PILES.length; index += 1) edges.push(Math.round(edges[index] * 0.88 * 10) / 10);
  return PILES.map((pile, index) => {
    const cards = OPPORTUNITIES.filter((row) => (pile.stages as readonly string[]).includes(row.stage));
    return {
      id: pile.id,
      label: pile.label,
      count: cards.length,
      value: cards.reduce((sum, card) => sum + quoteValue(card.name), 0),
      names: cards.map((card) => card.name),
      next: cards.map((card) => `${card.name} — ${card.next}`),
      top: edges[index],
      bot: edges[index + 1],
    };
  });
}

function energyLine(row: CupRow) {
  const money = row.value > 0 ? `${usd(row.value)} sits here.` : "No price on these yet.";
  const work = row.next.length > 0 ? ` ${row.next.join(". ")}.` : "";
  return `${money}${work}`;
}

function monthForecast() {
  const won = OPPORTUNITIES.filter((row) => row.stage === "WON").reduce((sum, row) => sum + quoteValue(row.name), 0);
  const open = OPPORTUNITIES.filter((row) => row.stage !== "WON" && row.stage !== "LOST");
  const moves = open.flatMap((row) => {
    const value = quoteValue(row.name);
    const to = NEXT_STAGE[row.stage];
    if (value <= 0 || !to) return [];
    return [{
      id: row.id,
      name: row.name,
      from: STAGES.find((stage) => stage.id === row.stage)?.label ?? row.stage,
      to: STAGES.find((stage) => stage.id === to)?.label ?? to,
      next: row.next,
      value,
    }];
  }).sort((a, b) => b.value - a.value);
  const play = moves.reduce((sum, row) => sum + row.value, 0);
  const priced = new Set(moves.map((row) => row.id));
  return {
    won,
    play,
    look: won + play,
    moves,
    unpriced: open.filter((row) => !priced.has(row.id)),
  };
}

const PILES = [
  { id: "new", label: "New", hint: "Not contacted yet", stages: ["NEW_LEAD"] },
  { id: "talking", label: "Talking", hint: "Contacted or qualified", stages: ["CONTACTED", "QUALIFIED"] },
  { id: "visit", label: "Visit", hint: "Booked, or the assessment is done", stages: ["SITE_VISIT_REQUIRED", "SITE_VISIT_COMPLETED"] },
  { id: "quote", label: "Quotation", hint: "Draft, sent, or negotiating", stages: ["PROPOSAL_PREPARED", "QUOTE_SENT", "NEGOTIATION"] },
  { id: "won", label: "Won", hint: "Ready for the project", stages: ["WON"] },
] as const;

const LOST_PILE = { id: "lost", label: "Lost", hint: "Closed, and not in the working board", stages: ["LOST"] } as const;

function pileStart(pileId?: string | null): (typeof PILES)[number]["id"] | "all" | "lost" {
  if (pileId === "lost") return "lost";
  const found = PILES.find((item) => item.id === pileId);
  return found ? found.id : "all";
}

function Pipeline({ loading, pileId, onOpen }: { loading: boolean; pileId?: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const [pile, setPile] = useState<(typeof PILES)[number]["id"] | "all" | "lost">(pileStart(pileId));
  const [leadId, setLeadId] = useState<string | null>(null);
  const piles = pile === "lost" ? [LOST_PILE] : pile === "all" ? PILES : PILES.filter((item) => item.id === pile);
  return (
    <div className="space-y-8">
      <Head kicker="Sales" title="Solar Pipeline" detail="Five piles. The exact stage stays on the card. Open a card to move the lead, set the reminder, or start the quotation." />
      <div className="re-chips flex gap-2" role="tablist" aria-label="Piles">
        <button type="button" className={pile === "all" ? inkBtn : lineBtn} aria-pressed={pile === "all"} onClick={() => setPile("all")}>All</button>
        {PILES.map((item) => (
          <button key={item.id} type="button" className={pile === item.id ? inkBtn : lineBtn} aria-pressed={pile === item.id} onClick={() => setPile(item.id)}>
            {item.label}
          </button>
        ))}
        <button type="button" className={pile === "lost" ? inkBtn : lineBtn} aria-pressed={pile === "lost"} onClick={() => setPile("lost")}>Lost</button>
      </div>
      {loading ? (
        <div className="so-board" aria-hidden>
          {PILES.map((item) => <div key={item.id} className="so-col"><span className="re-bone m-3 block h-24" /></div>)}
        </div>
      ) : (
        <div className={`so-board ${piles.length === 1 ? "is-one" : ""}`}>
          {piles.map((item) => {
            const cards = OPPORTUNITIES.filter((row) => (item.stages as readonly string[]).includes(row.stage));
            return (
              <section key={item.id} className="so-col" aria-label={item.label}>
                <header className="so-col-head">
                  <h2 className="text-[14px] font-semibold">{item.label}</h2>
                  <span className="text-[12px] tabular-nums text-sales-text-muted">{cards.length}</span>
                </header>
                <p className="so-col-hint">{item.hint}</p>
                {cards.length === 0 ? (
                  <p className="px-3 py-4 text-[13px] text-sales-text-secondary">None here.</p>
                ) : (
                  <ul className="so-col-list">
                    {cards.map((card) => {
                      const stage = STAGES.find((row) => row.id === card.stage)?.label ?? card.stage;
                      const fact = card.quote ?? card.visit ?? card.detail;
                      return (
                        <li key={card.id}>
                          <button
                            type="button"
                            className={`so-card ${card.due ? `is-${card.due}` : ""}`}
                            onClick={() => (card.projectId ? onOpen("project", card.projectId) : setLeadId(card.id))}
                          >
                            <span className="so-card-top">
                              <span className="so-card-name">{card.name}</span>
                              <span className="so-card-stage">{stage}</span>
                            </span>
                            <span className="so-card-place">{card.suburb}</span>
                            <span className="so-card-fact">{fact}</span>
                            <span className="so-card-next">{card.next}</span>
                            {card.due ? <span className="so-card-due">{card.due === "overdue" ? "Overdue" : "Due today"}</span> : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      {leadId ? <LeadSheet key={leadId} id={leadId} onClose={() => setLeadId(null)} onOpen={onOpen} /> : null}
    </div>
  );
}

type LeadTab = "details" | "timeline" | "quote" | "send";

type LeadEvent = {
  id: string;
  kind: string;
  title: string;
  detail: string;
  day: string;
  time: string;
  who: string;
};

type LeadQuote = {
  id: string;
  number: string;
  amount: string;
  system: string;
  status: "draft" | "sent" | "accepted";
  viewed: boolean;
  detail: string;
};

type LeadMeta = {
  phone: string;
  email?: string;
  source: "WhatsApp" | "Website";
  score: number;
  when: string;
  service: string;
  followUp: string;
};

const LEAD_META: Record<string, LeadMeta> = {
  amina: { phone: "+263 77 412 8831", source: "WhatsApp", score: 36, when: "11m", service: "House backup", followUp: "" },
  "tendai-lead": { phone: "+263 77 220 1944", email: "kuda@example.com", source: "WhatsApp", score: 52, when: "Yesterday", service: "Home backup", followUp: "2026-11-17" },
  nyasha: { phone: "+263 77 618 4402", email: "nyasha.moyo@example.com", source: "WhatsApp", score: 82, when: "2h", service: "Home backup 5 kW", followUp: "2026-11-16" },
  rudo: { phone: "+263 77 903 2218", source: "WhatsApp", score: 71, when: "Yesterday", service: "Site assessment", followUp: "2026-11-18" },
  tanaka: { phone: "+263 77 551 2094", email: "tanaka@example.com", source: "Website", score: 74, when: "Mon", service: "Hybrid system", followUp: "" },
  "chipo-sales": { phone: "+263 77 330 2188", source: "WhatsApp", score: 76, when: "Sunday", service: "Home backup", followUp: "2026-11-19" },
  farai: { phone: "+263 77 614 7720", email: "farai.dube@example.com", source: "WhatsApp", score: 88, when: "Sunday", service: "Installation", followUp: "" },
  lost: { phone: "+263 77 440 1180", source: "Website", score: 18, when: "12 Nov", service: "Backup system", followUp: "" },
};

function leadMeta(id: string): LeadMeta {
  return LEAD_META[id] ?? { phone: "+263 77 000 0000", source: "Website", score: 40, when: "Today", service: "Solar", followUp: "" };
}

function quoteTarget(id: string, hasQuote: boolean) {
  if (id === "nyasha") return "q1042";
  if (id === "farai") return "q1011";
  if (id === "chipo-sales" || hasQuote) return "q1038";
  return `new-${id}`;
}

function scoreRead(score: number) {
  if (score >= 70) return { band: "Hot", line: "Very likely to convert", intent: "High intent", dot: "#EF4444", stroke: "var(--sales-danger)" };
  if (score >= 45) return { band: "Warm", line: "Moderately likely to convert", intent: "Medium intent", dot: "#F59E0B", stroke: "var(--sales-warning)" };
  return { band: "Cold", line: "Needs nurturing", intent: "Low intent", dot: "#98A2B3", stroke: "var(--sales-info)" };
}

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function LeadSheet({ id, onClose, onOpen }: { id: string; onClose: () => void; onOpen: (screen: Screen, id?: string) => void }) {
  const card = OPPORTUNITIES.find((row) => row.id === id) ?? OPPORTUNITIES[0];
  const meta = leadMeta(card.id);
  const read = scoreRead(meta.score);
  const whatsapp = meta.source === "WhatsApp";
  const [tab, setTab] = useState<LeadTab>("details");
  const [more, setMore] = useState(false);
  const [picked, setPicked] = useState(card.id === "nyasha");
  const [stageId, setStageId] = useState<StageId>(card.stage);
  const [followUp, setFollowUp] = useState(meta.followUp);
  const [call, setCall] = useState("");
  const [outcome, setOutcome] = useState("Answered");
  const [appointment, setAppointment] = useState(meta.followUp);
  const [appointmentTime, setAppointmentTime] = useState("10:00");
  const [notice, setNotice] = useState<string | null>(null);
  const [calls, setCalls] = useState<Array<{ id: string; title: string; who: string; time: string }>>(() => seedCalls(card.id));
  const [events, setEvents] = useState<LeadEvent[]>(() => seedEvents(card));
  const [quote, setQuote] = useState<LeadQuote | null>(() => seedQuote(card));
  const stage = STAGES.find((item) => item.id === stageId);
  const closed = stageId === "WON" || stageId === "LOST";
  const assessed = Boolean(card.visit?.toLowerCase().startsWith("completed"));
  const quoteId = quoteTarget(card.id, Boolean(card.quote));
  const nextLabel =
    stageId === "LOST" ? "Leave closed"
    : stageId === "WON" || quote?.status === "accepted" ? "Open the project"
    : quote?.status === "sent" ? "Follow up on the quotation"
    : quote?.status === "draft" ? "Send the quotation"
    : assessed ? "Prepare the quotation"
    : card.next;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function openLog() {
    setMore(false);
    setTab("details");
    window.requestAnimationFrame(() => {
      document.getElementById("solar-log-call")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function saveCall(event: FormEvent) {
    event.preventDefault();
    const text = call.trim();
    if (!text) return;
    if (outcome === "Follow-up" && !appointment) {
      setNotice("Choose the date for this follow-up.");
      return;
    }
    const when = outcome === "Follow-up" ? `${appointment} at ${appointmentTime || "10:00"}` : "";
    const title = when ? `${outcome} — ${when}. ${text}` : `${outcome} — ${text}`;
    setCalls((current) => [{ id: `call-${Date.now()}`, title, who: "You", time: "Now" }, ...current]);
    setEvents((current) => [
      {
        id: `event-${Date.now()}`,
        kind: outcome === "Follow-up" ? "Follow-up" : "Call",
        title: outcome === "Follow-up" ? "Follow-up booked" : outcome,
        detail: when ? `${when}. ${text}` : text,
        day: "Today",
        time: "Now",
        who: "You",
      },
      ...current,
    ]);
    setCall("");
    if (outcome === "Follow-up" && appointment) {
      setFollowUp(appointment);
      bookFollowUp({
        day: appointment,
        time: appointmentTime || "10:00",
        name: card.name,
        place: card.suburb,
        detail: text,
        id: card.id,
      });
      setNotice(`Follow-up booked for ${appointment} at ${appointmentTime || "10:00"}. It is on the calendar.`);
      return;
    }
    setNotice("Call logged. The stage stays the same.");
    if (outcome === "Not qualified") setStageId("LOST");
  }

  function prepareQuote() {
    if (!assessed || quote || stageId === "LOST") return;
    setQuote({
      id: `new-${card.id}`,
      number: "Draft",
      amount: "Not priced yet",
      system: "Home backup 5 kW",
      status: "draft",
      viewed: false,
      detail: "A draft sets Proposal Prepared. Price it before it can be sent.",
    });
    setStageId("PROPOSAL_PREPARED");
    setEvents((current) => [{ id: `quote-${Date.now()}`, kind: "Quote", title: "Draft quotation prepared", detail: "Home backup 5 kW. Not priced yet.", day: "Today", time: "Now", who: "You" }, ...current]);
    setNotice("Draft saved. The stage is Proposal Prepared.");
  }

  function sendQuote() {
    if (!quote || quote.status !== "draft") return;
    if (quote.amount === "Not priced yet") {
      setNotice("Price the quotation before sending. Open it to set the amount.");
      return;
    }
    setQuote({ ...quote, status: "sent", viewed: false, detail: "Sent. The stage stays Quote Sent until negotiation or a close." });
    setStageId("QUOTE_SENT");
    setEvents((current) => [{ id: `sent-quote-${Date.now()}`, kind: "Quote", title: "Quotation sent", detail: `${quote.number} · ${quote.amount}`, day: "Today", time: "Now", who: "You" }, ...current]);
    setNotice(`${quote.number} sent. The stage is Quote Sent.`);
  }

  function resendQuote() {
    if (!quote || quote.status !== "sent") return;
    setEvents((current) => [{ id: `resent-${Date.now()}`, kind: "Sent", title: quote.number, detail: "Sent again.", day: "Today", time: "Now", who: "You" }, ...current]);
    setNotice(`${quote.number} sent again. It is on the timeline.`);
  }

  function followQuote() {
    setOutcome("Follow-up");
    setMore(false);
    setTab("details");
    window.requestAnimationFrame(() => {
      document.getElementById("solar-log-call")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function markLost() {
    setStageId("LOST");
    setEvents((current) => [{ id: `lost-${Date.now()}`, kind: "Closed", title: "Marked not qualified", detail: "The lead is closed.", day: "Today", time: "Now", who: "You" }, ...current]);
    setNotice("Marked not qualified.");
  }

  function recordWon() {
    setStageId("WON");
    setQuote((current) => current ? { ...current, status: "accepted", detail: "Accepted. The installation can be filed from this lead." } : current);
    setEvents((current) => [{ id: `won-${Date.now()}`, kind: "Won", title: "Recorded as won", detail: "The installation can be filed from this lead.", day: "Today", time: "Now", who: "You" }, ...current]);
    setNotice("Won customer recorded.");
  }

  function deliverAsset(kind: "quote" | "package" | "photos", note: string) {
    const extra = note.trim();
    if (kind === "quote" && quote && quote.amount !== "Not priced yet") {
      const firstSend = quote.status === "draft";
      if (firstSend) {
        setQuote({ ...quote, status: "sent", viewed: false, detail: "Sent. The stage stays Quote Sent until negotiation or a close." });
        setStageId("QUOTE_SENT");
      }
      const body = extra ? `${quote.number} · ${quote.amount}. ${extra}` : `${quote.number} · ${quote.amount}`;
      setEvents((current) => [{
        id: `sent-${Date.now()}`,
        kind: firstSend ? "Quote" : "Sent",
        title: firstSend ? "Quotation sent" : quote.number,
        detail: firstSend ? body : `Sent again. ${body}`,
        day: "Today",
        time: "Now",
        who: "You",
      }, ...current]);
      setNotice(`${quote.number} sent to ${meta.phone}. It is on the timeline.`);
      return;
    }
    const title = kind === "package" ? "Package overview" : "Site photos";
    setEvents((current) => [{
      id: `sent-${Date.now()}`,
      kind: "Sent",
      title,
      detail: extra ? `Sent to ${meta.phone}. ${extra}` : `Sent to ${meta.phone}.`,
      day: "Today",
      time: "Now",
      who: "You",
    }, ...current]);
    setNotice(`${title} sent to ${meta.phone}. It is on the timeline.`);
  }

  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close lead" onClick={onClose} />
      <aside className="so-lead" role="dialog" aria-modal="true" aria-label={card.name}>
        <header className="so-lead-head">
          <div className="so-lead-tools">
            {closed ? null : (
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-sales-text-muted hover:bg-sales-surface-hover"
                aria-label={picked ? `Remove ${card.name} from picks` : `Save ${card.name} to picks`}
                onClick={() => setPicked((value) => !value)}
              >
                <Star size={16} strokeWidth={1.8} className={picked ? "text-sales-warning-fg" : undefined} fill={picked ? "currentColor" : "none"} />
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-sales-text-secondary hover:bg-sales-surface-hover"
                aria-label="More actions"
                aria-expanded={more}
                onClick={() => setMore((value) => !value)}
              >
                <MoreVertical size={16} strokeWidth={1.8} />
              </button>
              {more ? (
                <div className="so-lead-menu">
                  {closed ? null : <button type="button" onClick={openLog}>Log call</button>}
                  <button type="button" onClick={() => { setMore(false); setTab("quote"); }}>Open quote</button>
                  <button type="button" onClick={() => { setMore(false); setTab("send"); }}>Send assets</button>
                </div>
              ) : null}
            </div>
            <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-sales-text-secondary hover:bg-sales-surface-hover" onClick={onClose} aria-label="Close">
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>
          <button type="button" className="so-lead-person" onClick={() => onOpen("customer", card.id)}>
            <span className="so-lead-mark" aria-hidden>{initials(card.name)}</span>
            <span className="min-w-0">
              <span className="so-lead-person-kicker">{stage?.label ?? card.stage}</span>
              <span className="so-lead-person-name">{card.name}</span>
              <span className="so-lead-person-meta">{card.suburb} · {meta.phone}</span>
            </span>
            <span className="so-lead-person-go">Customer</span>
          </button>
        </header>

        <div className="flex shrink-0 border-b border-sales-border" role="tablist" aria-label="Lead">
          {(["details", "timeline", "quote", "send"] as const).map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} className={`so-lead-tab ${tab === item ? "is-on" : ""}`} onClick={() => { setMore(false); setTab(item); }}>
              {item === "details" ? "Details" : item === "timeline" ? "Timeline" : item === "quote" ? "Quote" : "Send"}
            </button>
          ))}
        </div>

        <div className="so-lead-scroll">
          {tab === "timeline" ? <LeadTimeline events={events} /> : null}

          {tab === "quote" ? (
            <LeadQuotePanel
              quote={quote}
              assessed={assessed}
              lost={stageId === "LOST"}
              visit={card.visit}
              notice={notice}
              onPrepare={prepareQuote}
              onSend={sendQuote}
              onResend={resendQuote}
              onFollow={followQuote}
              onOpen={() => onOpen("quote", quote?.id ?? quoteId)}
              onProject={() => onOpen("project", card.projectId ?? "farai")}
            />
          ) : null}

          {tab === "send" ? (
            <LeadSendPanel
              name={card.name}
              phone={meta.phone}
              channel={whatsapp ? "WhatsApp" : "Phone"}
              quote={quote}
              visit={card.visit}
              notice={notice}
              onSend={deliverAsset}
            />
          ) : null}

          {tab === "details" ? (
            <div>
              <div className="space-y-4 p-5">
                <div className="so-lead-card flex items-center gap-4" style={{ background: "var(--sales-surface-subtle, var(--sales-bg))" }}>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sales-surface px-2.5 py-1 text-[12px] font-semibold">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: read.dot }} aria-hidden />
                    {read.band} · {meta.score}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium">{read.line}</p>
                    <p className="mt-0.5 text-[12px] text-sales-text-secondary">{whatsapp ? "Engaged via WhatsApp" : "Based on lead activity"}</p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-sales-text-secondary">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: read.dot }} aria-hidden />
                      {read.intent}
                    </p>
                  </div>
                </div>

                {whatsapp ? (
                  <div className="so-lead-wa">
                    <p className="mb-1 text-[11px] font-medium text-sales-success-fg">WhatsApp conversation</p>
                    <p className="mb-3 text-[13px] leading-relaxed text-sales-text-secondary">{card.detail}</p>
                    <button type="button" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#25D366] px-4 text-sm font-medium text-white" onClick={() => onOpen("whatsapp", card.id)}>
                      <SiWhatsapp size={16} aria-hidden />
                      Open in Sales Hub
                    </button>
                  </div>
                ) : null}

                <div className="so-lead-card">
                  <p className="so-lead-kicker">Lead lifecycle</p>
                  <p className="mt-1 text-[14px] font-medium">{stage?.label ?? card.stage}</p>
                  <label className="mt-3 block text-[12px] text-sales-text-secondary" htmlFor={`follow-${card.id}`}>
                    Follow-up
                    <input id={`follow-${card.id}`} type="date" value={followUp} onChange={(event) => setFollowUp(event.target.value)} className={field} />
                  </label>
                </div>

                <div className="so-lead-card" style={{ background: "var(--sales-brand-soft, var(--sales-bg))", borderColor: "var(--sales-brand-border, var(--sales-border))" }}>
                  <p className="so-lead-kicker">Next</p>
                  <p className="mt-1 text-[14px] font-semibold">{nextLabel}</p>
                  <p className="mt-0.5 text-[12px] text-sales-text-secondary">{card.address}</p>
                  {nextLabel === "Open the site visit" ? (
                    <button type="button" className="mt-2 text-[13px] font-semibold" onClick={() => onOpen("visit", "rudo")}>Open visit</button>
                  ) : nextLabel === "Prepare the quotation" || nextLabel === "Send the quotation" ? (
                    <button type="button" className="mt-2 text-[13px] font-semibold" onClick={() => setTab("quote")}>Open quote</button>
                  ) : nextLabel === "Follow up on the quotation" ? (
                    <button type="button" className="mt-2 text-[13px] font-semibold" onClick={followQuote}>Log follow-up</button>
                  ) : nextLabel === "Open the project" ? (
                    <button type="button" className="mt-2 text-[13px] font-semibold" onClick={() => onOpen("project", card.projectId ?? "farai")}>Open project</button>
                  ) : null}
                </div>

                <button type="button" className="so-lead-card block w-full text-left" onClick={() => onOpen("visit", card.id === "rudo" ? "rudo" : undefined)}>
                  <p className="so-lead-kicker">Site visit</p>
                  <p className="mt-1 text-[14px] font-semibold">{card.visit ?? "Not scheduled"}</p>
                  <p className="mt-0.5 text-[12px] text-sales-text-secondary">{card.visit ? "Open the visit" : "Book a site assessment when the lead is ready."}</p>
                </button>

                <div className="space-y-1.5">
                  <a className="block font-mono text-[15px] text-sales-info" href={`tel:${meta.phone}`}>{meta.phone}</a>
                  {meta.email ? <p className="break-all text-[13px] text-sales-text-secondary">{meta.email}</p> : null}
                  <p className="text-[11px] text-sales-text-muted">Source · {meta.source} · Nov 2026</p>
                </div>

                {closed ? null : (
                  <div>
                    <p className="so-lead-kicker mb-3">Qualification</p>
                    <p className="mb-3 text-[13px] text-sales-text-secondary">
                      {assessed ? "Customer accepted the quotation? Record the win and file the installation." : "Keep qualifying on the call. A visit or a quotation is what moves this lead."}
                    </p>
                    <button type="button" className="so-lead-btn mb-2" onClick={recordWon}>
                      Record won customer
                    </button>
                    <button type="button" className="so-lead-btn" onClick={markLost}>
                      Mark not qualified
                    </button>
                  </div>
                )}

                <div>
                  <p className="so-lead-kicker mb-2.5">Quick actions</p>
                  <div className="flex gap-2">
                    <button type="button" className="so-lead-qa" onClick={() => onOpen("whatsapp", whatsapp ? card.id : undefined)} aria-label={`Message ${card.name} on WhatsApp`}>
                      <SiWhatsapp size={18} color="#25D366" aria-hidden />
                      WhatsApp
                    </button>
                    <a href={`tel:${meta.phone}`} className="so-lead-qa" aria-label={`Call ${card.name}`}>
                      <Phone size={18} strokeWidth={1.8} aria-hidden />
                      Call
                    </a>
                    <button type="button" className="so-lead-qa" onClick={openLog} disabled={closed} aria-label={`Log call for ${card.name}`}>
                      <Plus size={18} strokeWidth={1.8} aria-hidden />
                      Log call
                    </button>
                    <button type="button" className="so-lead-qa" onClick={() => setTab("send")} aria-label="Send assets">
                      <ExternalLink size={18} strokeWidth={1.8} aria-hidden />
                      Send assets
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-sales-border p-5">
                <p className="so-lead-kicker">Site</p>
                <dl className="mt-3 space-y-2 text-[13px]">
                  <div className="flex justify-between gap-4"><dt className="text-sales-text-muted">Address</dt><dd className="text-right">{card.address}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-sales-text-muted">Service</dt><dd className="text-right">{meta.service}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-sales-text-muted">Area</dt><dd className="text-right">{card.suburb}</dd></div>
                </dl>
              </div>

              <div className="border-t border-sales-border p-5">
                <p className="font-mono text-[11px] text-sales-text-muted">Call history</p>
                {calls.length === 0 ? <p className="mt-2 text-[13px] text-sales-text-muted">No calls logged yet.</p> : (
                  <ul className="mt-3">
                    {calls.map((item) => (
                      <li key={item.id} className="border-b border-sales-border py-3 last:border-b-0">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-[13px]">{item.title}</p>
                          <span className="shrink-0 font-mono text-[11px] text-sales-text-muted">{item.time}</span>
                        </div>
                        <p className="mt-1 font-mono text-[10px] text-sales-text-muted">{item.who}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div id="solar-log-call" className="border-t border-sales-border p-5">
                {closed ? (
                  <p className="text-[13px] text-sales-text-secondary">This lead is closed — call log is read-only.</p>
                ) : (
                  <form onSubmit={saveCall} className="so-form so-form-card">
                    <p className="text-[14px] font-semibold">Log call</p>
                    <label className="so-label" htmlFor={`outcome-${card.id}`}>
                      Outcome
                      <select id={`outcome-${card.id}`} value={outcome} onChange={(event) => setOutcome(event.target.value)} className={field}>
                        <option>Answered</option>
                        <option>No answer</option>
                        <option>Follow-up</option>
                        <option>Not qualified</option>
                      </select>
                    </label>
                    {outcome === "Follow-up" ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="so-label" htmlFor={`appt-${card.id}`}>
                          Appointment date
                          <span className="so-hint">Written onto the calendar as a follow-up.</span>
                          <input id={`appt-${card.id}`} type="date" required value={appointment} onChange={(event) => setAppointment(event.target.value)} className={field} />
                        </label>
                        <label className="so-label" htmlFor={`appt-time-${card.id}`}>
                          Time
                          <span className="so-hint">The hour it shows on the day.</span>
                          <input id={`appt-time-${card.id}`} type="time" required value={appointmentTime} onChange={(event) => setAppointmentTime(event.target.value)} className={field} />
                        </label>
                      </div>
                    ) : null}
                    <label className="so-label" htmlFor={`said-${card.id}`}>
                      What was said
                      <textarea id={`said-${card.id}`} value={call} onChange={(event) => setCall(event.target.value)} className={field} />
                    </label>
                    <div className="so-form-actions">
                      <button type="submit" className="so-lead-btn">Save call</button>
                    </div>
                  </form>
                )}
                {notice ? <p className="mt-3 text-[13px] text-sales-text-secondary" role="status">{notice}</p> : null}
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </>
  );
}

function LeadSendPanel({
  name,
  phone,
  channel,
  quote,
  visit,
  notice,
  onSend,
}: {
  name: string;
  phone: string;
  channel: string;
  quote: LeadQuote | null;
  visit?: string;
  notice: string | null;
  onSend: (kind: "quote" | "package" | "photos", note: string) => void;
}) {
  const quoteReady = Boolean(quote && quote.amount !== "Not priced yet");
  const photosReady = Boolean(visit?.toLowerCase().startsWith("completed"));
  const choices: Array<{ id: "quote" | "package" | "photos"; label: string; detail: string; ready: boolean }> = [
    {
      id: "quote",
      label: "Quotation",
      detail: !quote
        ? "None yet. Prepare it on the Quote tab."
        : quote.amount === "Not priced yet"
          ? "Draft. Price it before sending."
          : `${quote.number} · ${quote.amount} · ${quote.status}`,
      ready: quoteReady,
    },
    {
      id: "package",
      label: "Package overview",
      detail: "Home backup 5 kW. Inverter, battery, and 8 panels.",
      ready: true,
    },
    {
      id: "photos",
      label: "Site photos",
      detail: photosReady ? "From the completed visit." : visit ? "The visit is not complete." : "No visit on file.",
      ready: photosReady,
    },
  ];
  const [pick, setPick] = useState<"quote" | "package" | "photos">(quoteReady ? "quote" : "package");
  const [note, setNote] = useState("");
  const chosen = choices.find((item) => item.id === pick);
  return (
    <form
      className="so-send"
      onSubmit={(event) => {
        event.preventDefault();
        if (!chosen?.ready) return;
        onSend(pick, note);
        setNote("");
      }}
    >
      <p className="so-send-kicker">To · {channel}</p>
      <p className="so-send-who">{name}</p>
      <p className="so-send-phone">{phone}</p>
      <fieldset className="so-send-set">
        <legend className="so-send-kicker">What to send</legend>
        {choices.map((item) => (
          <label key={item.id} className={item.ready ? "so-send-choice" : "so-send-choice is-off"}>
            <input
              type="radio"
              name="solar-send"
              value={item.id}
              checked={pick === item.id}
              disabled={!item.ready}
              onChange={() => setPick(item.id)}
            />
            <span>
              <span className="so-send-name">{item.label}</span>
              <span className="so-send-meta">{item.detail}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="so-label so-send-note" htmlFor="solar-send-note">
        Note
        <span className="so-hint">Optional. Added to what they receive.</span>
        <textarea id="solar-send-note" value={note} onChange={(event) => setNote(event.target.value)} className={field} />
      </label>
      <button type="submit" className="so-lead-btn" disabled={!chosen?.ready}>
        {chosen?.ready ? `Send ${chosen.label.toLowerCase()}` : "Nothing ready to send"}
      </button>
      {notice ? <p className="so-send-note-out" role="status">{notice}</p> : null}
    </form>
  );
}

function bookFollowUp(entry: { day: string; time: string; name: string; place: string; detail: string; id: string }) {
  const kind: CalendarKind = "follow";
  const existing = CALENDAR_EVENTS.findIndex((row) => row.id === entry.id && row.kind === "follow" && row.day === entry.day && row.time === entry.time);
  const next = {
    day: entry.day,
    time: entry.time,
    name: entry.name,
    kind,
    place: entry.place,
    detail: entry.detail,
    screen: "opportunity" as const,
    id: entry.id,
    due: entry.day === CALENDAR_TODAY ? ("today" as const) : undefined,
  };
  if (existing >= 0) CALENDAR_EVENTS[existing] = next;
  else CALENDAR_EVENTS.push(next);
}

function seedCalls(id: string) {
  if (id === "nyasha") return [{ id: "c1", title: "Answered — asked to resend Q-1042", who: "Tatenda", time: "09:26" }];
  if (id === "tendai-lead") return [{ id: "c1", title: "Answered — waiting on the ZESA bill", who: "Tatenda", time: "18:02" }];
  if (id === "rudo") return [{ id: "c1", title: "Answered — tomorrow 09:30 confirmed", who: "Tatenda", time: "16:40" }];
  return [];
}

function event(row: LeadEvent): LeadEvent {
  return row;
}

function seedEvents(card: (typeof OPPORTUNITIES)[number]): LeadEvent[] {
  const meta = leadMeta(card.id);
  const captured = event({
    id: "created",
    kind: meta.source,
    title: "Lead captured",
    detail: card.address,
    day: "Earlier",
    time: "",
    who: card.name,
  });
  const visit = card.visit
    ? event({
        id: "visit",
        kind: "Visit",
        title: card.visit.toLowerCase().startsWith("completed") ? "Site assessment completed" : "Site visit scheduled",
        detail: card.visit,
        day: "This week",
        time: "",
        who: "Tatenda",
      })
    : null;
  const quote = card.quote
    ? event({
        id: "quote",
        kind: "Quote",
        title: card.quote.includes("draft") ? "Draft quotation prepared" : card.quote.includes("accepted") ? "Quotation accepted" : "Quotation sent",
        detail: card.quote,
        day: card.id === "nyasha" ? "Yesterday" : "This week",
        time: "",
        who: "Tatenda",
      })
    : null;

  if (card.id === "amina") {
    return [event({ id: "enquiry", kind: "WhatsApp", title: "Enquiry received", detail: card.detail, day: "Today", time: "11m", who: card.name })];
  }
  if (card.id === "tendai-lead") {
    return [
      event({ id: "call", kind: "Call", title: "Waiting on the ZESA bill", detail: card.detail, day: "Yesterday", time: "18:02", who: "Tatenda" }),
      captured,
    ];
  }
  if (card.id === "nyasha") {
    return [
      event({ id: "call", kind: "Call", title: "Asked to resend Q-1042", detail: "Answered. The quotation is already with the customer.", day: "Today", time: "09:26", who: "Tatenda" }),
      quote!,
      visit!,
      captured,
    ];
  }
  if (card.id === "rudo") {
    return [
      event({ id: "call", kind: "Call", title: "Visit confirmed for 09:30", detail: card.detail, day: "Yesterday", time: "16:40", who: "Tatenda" }),
      visit!,
      captured,
    ];
  }
  if (card.id === "tanaka") {
    return [
      event({ id: "visit", kind: "Visit", title: "Site assessment completed", detail: "Suitable to proceed. No quotation yet.", day: "Mon", time: "", who: "Tatenda" }),
      captured,
    ];
  }
  if (card.id === "farai") {
    return [
      event({ id: "won", kind: "Won", title: "Deal won", detail: card.detail, day: "Sunday", time: "", who: "Tatenda" }),
      quote!,
      captured,
    ];
  }
  if (card.id === "lost") {
    return [
      event({ id: "lost", kind: "Closed", title: "Closed lost", detail: card.detail, day: "12 Nov", time: "", who: "Tatenda" }),
      captured,
    ];
  }
  return [quote, visit, captured].filter((row): row is LeadEvent => Boolean(row));
}

function seedQuote(card: (typeof OPPORTUNITIES)[number]): LeadQuote | null {
  if (card.id === "nyasha") {
    return { id: "q1042", number: "Q-1042", amount: "US$4,800", system: "Home backup 5 kW", status: "sent", viewed: true, detail: "Viewed once. The stage stays Quote Sent until negotiation or a close." };
  }
  if (card.id === "chipo-sales") {
    return { id: "q1038", number: "Q-1038", amount: "US$3,650", system: "Home backup 5 kW", status: "draft", viewed: false, detail: "Prepared from the completed assessment. Sending it sets Quote Sent." };
  }
  if (card.id === "farai") {
    return { id: "q1011", number: "Q-1011", amount: "US$5,200", system: "Home backup 5 kW", status: "accepted", viewed: true, detail: "Accepted. The won deal opened the installation project." };
  }
  return null;
}

const QUOTE_LINES = [
  ["Inverter", "5 kW hybrid"],
  ["Battery", "5 kWh"],
  ["Panels", "8 × 550 W"],
] as const;

function LeadQuotePanel({
  quote,
  assessed,
  lost,
  visit,
  notice,
  onPrepare,
  onSend,
  onResend,
  onFollow,
  onOpen,
  onProject,
}: {
  quote: LeadQuote | null;
  assessed: boolean;
  lost: boolean;
  visit?: string;
  notice: string | null;
  onPrepare: () => void;
  onSend: () => void;
  onResend: () => void;
  onFollow: () => void;
  onOpen: () => void;
  onProject: () => void;
}) {
  const status = quote
    ? quote.status === "accepted"
      ? "Accepted"
      : quote.status === "sent"
        ? quote.viewed ? "Sent · viewed once" : "Sent · not viewed"
        : "Draft"
    : lost
      ? "Closed"
      : assessed
        ? "Assessment done"
        : "Waiting";
  const copy = quote
    ? quote.detail
    : lost
      ? "This lead is closed. There is no quotation to send."
      : assessed
        ? "The site assessment is complete. A draft sets Proposal Prepared."
        : visit
          ? "The visit is still open. The quotation waits until the assessment is complete."
          : "Prepared after the site assessment. There is nothing to price yet.";
  const unpriced = quote?.amount === "Not priced yet";
  return (
    <div className="so-quote">
      <p className="so-quote-status">{status}</p>
      <div className="so-quote-head">
        <h3>{quote?.number ?? "No quotation"}</h3>
        {quote ? <p className="so-quote-amount">{quote.amount}</p> : null}
      </div>
      {quote ? <p className="so-quote-system">{quote.system}</p> : null}
      <p className="so-quote-copy">{copy}</p>
      {quote ? (
        <ul className="so-quote-lines">
          {QUOTE_LINES.map(([name, spec]) => (
            <li key={name}>
              <span>{name}</span>
              <span>{spec}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="so-quote-actions">
        {!quote && assessed && !lost ? <button type="button" className="so-lead-btn" onClick={onPrepare}>Prepare quotation</button> : null}
        {quote?.status === "draft" ? (
          <>
            <button type="button" className="so-lead-btn" disabled={unpriced} onClick={onSend}>Send quotation</button>
            <button type="button" className="so-lead-btn" onClick={onOpen}>Open quotation</button>
          </>
        ) : null}
        {quote?.status === "sent" ? (
          <>
            <button type="button" className="so-lead-btn" onClick={onFollow}>Follow up</button>
            <button type="button" className="so-lead-btn" onClick={onResend}>Send again</button>
            <button type="button" className="so-lead-btn" onClick={onOpen}>Open quotation</button>
          </>
        ) : null}
        {quote?.status === "accepted" ? (
          <>
            <button type="button" className="so-lead-btn" onClick={onProject}>Open project</button>
            <button type="button" className="so-lead-btn" onClick={onOpen}>Open quotation</button>
          </>
        ) : null}
      </div>
      {notice ? <p className="so-quote-note" role="status">{notice}</p> : null}
    </div>
  );
}

function LeadTimeline({ events }: { events: LeadEvent[] }) {
  const groups: Array<{ day: string; items: LeadEvent[] }> = [];
  for (const item of events) {
    const last = groups[groups.length - 1];
    if (last && last.day === item.day) last.items.push(item);
    else groups.push({ day: item.day, items: [item] });
  }
  const latest = events[0]?.id;
  return (
    <div className="so-time">
      {groups.map((group) => (
        <section key={group.day}>
          <h3 className="so-time-day">{group.day}</h3>
          <ol className="so-time-rail">
            {group.items.map((item) => (
              <li key={item.id} className={item.id === latest ? "so-time-row is-latest" : "so-time-row"}>
                <span className="so-time-node" aria-hidden />
                <div className="min-w-0">
                  <p className="so-time-kind">{item.kind}</p>
                  <p className="so-time-title">{item.title}</p>
                  {item.detail ? <p className="so-time-detail">{item.detail}</p> : null}
                  <p className="so-time-who">{item.who}</p>
                </div>
                {item.time ? <time className="so-time-when">{item.time}</time> : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Opportunity({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const card = OPPORTUNITIES.find((row) => row.id === focus) ?? OPPORTUNITIES.find((row) => row.id === "nyasha")!;
  const stage = STAGES.find((item) => item.id === card.stage);
  return (
    <div className="space-y-8">
      <button type="button" onClick={() => onOpen("pipeline")} className={backBtn}>Back to pipeline</button>
      <Head kicker="Solar opportunity" title={card.name} detail={`${card.address}. ${card.detail}`} />
      <ol className="so-steps" aria-label="Solar journey">
        {STAGES.filter((item) => item.id !== "LOST").map((item) => {
          const index = STAGES.findIndex((row) => row.id === item.id);
          const at = STAGES.findIndex((row) => row.id === card.stage);
          const done = card.stage !== "LOST" && index < at;
          const current = item.id === card.stage;
          return (
            <li key={item.id} className="so-step" aria-current={current ? "step" : undefined}>
              <p className="text-[12px] text-sales-text-muted">{done ? "Done" : current ? "Now" : "Later"}</p>
              <p className="mt-1 text-[13px] font-semibold">{item.label}</p>
            </li>
          );
        })}
      </ol>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
        <Panel title="Still needed">
          <ul>
            <QuietRow name="Stage" detail={stage?.label ?? card.stage} />
            <QuietRow name="Visit" detail={card.visit ?? "No site visit yet"} action={card.visit ? "Open visit" : undefined} onAction={card.id === "rudo" ? () => onOpen("visit", "rudo") : undefined} />
            <QuietRow name="Quotation" detail={card.quote ?? "No quotation yet"} action={card.quote ? "Open quote" : undefined} onAction={card.quote ? () => onOpen("quote", card.id === "nyasha" ? "q1042" : "q1038") : undefined} />
            <QuietRow name="Next" detail={card.next} />
          </ul>
        </Panel>
        <Panel title="Actions">
          <ul>
            <QuietRow name="Schedule visit" detail="Creates a sales site visit. It does not complete the stage." action="Schedule" onAction={() => onOpen("visit", "rudo")} />
            <QuietRow name="Mark won" detail="Only after the customer accepts. A won deal can open a project." action={card.projectId ? "Open project" : "Won"} onAction={() => onOpen("project", card.projectId ?? "farai")} />
          </ul>
        </Panel>
      </div>
    </div>
  );
}

type WaBubble = { id: string; from: "them" | "me"; text: string; time: string; read?: boolean };
type WaChat = {
  id: string;
  name: string;
  phone: string;
  preview: string;
  time: string;
  unread: number;
  favourite?: boolean;
  stage: string;
  fact: string;
  screen: Screen;
  focus: string;
  messages: WaBubble[];
};

const WA_CHATS: WaChat[] = [
  {
    id: "nyasha",
    name: "Nyasha Moyo",
    phone: "+263 77 412 8801",
    preview: "Can you send the backup quote again?",
    time: "15:02",
    unread: 2,
    favourite: true,
    stage: "Quote sent",
    fact: "Q-1042 · US$4,800 · Borrowdale",
    screen: "opportunity",
    focus: "nyasha",
    messages: [
      { id: "n1", from: "me", text: "The site visit is done. I am sending the quotation now.", time: "09:14", read: true },
      { id: "n2", from: "them", text: "Thank you. Is the battery enough for the fridge and the lights?", time: "09:22" },
      { id: "n3", from: "me", text: "Q-1042 is a 5 kW inverter and one 5 kWh battery. That covers the essential loads we listed.", time: "09:26", read: true },
      { id: "n4", from: "them", text: "Can you send the backup quote again? I want to check the battery size.", time: "15:02" },
    ],
  },
  {
    id: "amina",
    name: "Amina Cruz",
    phone: "+263 71 220 4418",
    preview: "Hi, I need a backup system for the house",
    time: "11:18",
    unread: 1,
    stage: "New lead",
    fact: "Newlands · no visit yet",
    screen: "opportunity",
    focus: "amina",
    messages: [
      { id: "a1", from: "them", text: "Hi, I need a backup system for the house", time: "11:18" },
    ],
  },
  {
    id: "rudo",
    name: "Rudo Ncube",
    phone: "+263 77 908 3312",
    preview: "Tomorrow 09:30 works",
    time: "Yesterday",
    unread: 0,
    stage: "Site visit required",
    fact: "6 Avondale · tomorrow 09:30",
    screen: "visit",
    focus: "rudo",
    messages: [
      { id: "r1", from: "me", text: "I can come to Avondale tomorrow at 09:30 for the site assessment.", time: "16:40", read: true },
      { id: "r2", from: "them", text: "Tomorrow 09:30 works", time: "16:48" },
    ],
  },
  {
    id: "kuda",
    name: "Kuda Sibanda",
    phone: "+263 78 551 0094",
    preview: "I will send the ZESA bill tonight",
    time: "Yesterday",
    unread: 0,
    stage: "Contacted",
    fact: "Borrowdale · monthly bill still needed",
    screen: "opportunity",
    focus: "tendai-lead",
    messages: [
      { id: "k1", from: "me", text: "Once I have the ZESA bill I can tell you what size system to look at.", time: "18:02", read: true },
      { id: "k2", from: "them", text: "I will send the ZESA bill tonight", time: "18:11" },
    ],
  },
  {
    id: "tariro",
    name: "Tariro Dube",
    phone: "+263 77 330 2188",
    preview: "You: Draft saved, not sent yet",
    time: "Sunday",
    unread: 0,
    stage: "Proposal prepared",
    fact: "Q-1038 · US$3,650 · Greendale",
    screen: "quote",
    focus: "q1038",
    messages: [
      { id: "t1", from: "them", text: "Please hold the quote until I check the roof with my husband.", time: "12:05" },
      { id: "t2", from: "me", text: "Draft saved, not sent yet", time: "12:16", read: true },
    ],
  },
  {
    id: "farai",
    name: "Farai Dube",
    phone: "+263 77 614 7720",
    preview: "The inverter is still not here",
    time: "Sunday",
    unread: 0,
    stage: "Won",
    fact: "Q-1011 accepted · Mount Pleasant",
    screen: "project",
    focus: "farai",
    messages: [
      { id: "f1", from: "me", text: "Installation is booked. I am checking the inverter issue from the store.", time: "08:12", read: true },
      { id: "f2", from: "them", text: "The inverter is still not here", time: "08:40" },
    ],
  },
];

type WaIntel = {
  summary: string;
  intent: number;
  category: string;
  urgency: string;
  decisionMaker: boolean;
  budget: string | null;
  score: number;
  scoreLabel: string;
  breakdown: Array<{ label: string; value: number; max: number }>;
  briefing: string;
  recommended: string;
  qualification: Array<{ label: string; value: string }>;
  followUp: string;
  quote: string | null;
};

const WA_INTEL: Record<string, WaIntel> = {
  nyasha: {
    summary: "She wants Q-1042 again so she can check the 5 kWh battery against the fridge and the lights.",
    intent: 84,
    category: "Backup system",
    urgency: "This week",
    decisionMaker: true,
    budget: "US$4,800",
    score: 82,
    scoreLabel: "Strong",
    breakdown: [
      { label: "Urgency", value: 20, max: 25 },
      { label: "Budget", value: 22, max: 25 },
      { label: "Location", value: 12, max: 15 },
      { label: "Product interest", value: 18, max: 20 },
      { label: "Engagement", value: 10, max: 15 },
    ],
    briefing: "The site visit and the assessment are complete. Q-1042 is sent. She is still checking the battery size.",
    recommended: "Resend Q-1042 and confirm the essential loads.",
    qualification: [
      { label: "Service", value: "Home backup 5 kW" },
      { label: "Location", value: "Borrowdale" },
      { label: "Loads", value: "Fridge and lights" },
      { label: "Source", value: "WhatsApp" },
    ],
    followUp: "Today",
    quote: "Q-1042 · US$4,800 · sent",
  },
  amina: {
    summary: "A new WhatsApp enquiry for a house backup. No visit and no quotation yet.",
    intent: 48,
    category: "Backup system",
    urgency: "Not stated",
    decisionMaker: false,
    budget: null,
    score: 36,
    scoreLabel: "Early",
    breakdown: [
      { label: "Urgency", value: 6, max: 25 },
      { label: "Budget", value: 4, max: 25 },
      { label: "Location", value: 8, max: 15 },
      { label: "Product interest", value: 12, max: 20 },
      { label: "Engagement", value: 6, max: 15 },
    ],
    briefing: "One message. The address is Newlands. The bill, the loads, and who decides are still missing.",
    recommended: "Contact the lead and ask for the monthly bill.",
    qualification: [
      { label: "Service", value: "House backup" },
      { label: "Location", value: "Newlands" },
      { label: "Source", value: "WhatsApp" },
    ],
    followUp: "Not set",
    quote: null,
  },
  rudo: {
    summary: "The site assessment is booked for tomorrow at 09:30 in Avondale.",
    intent: 70,
    category: "Site assessment",
    urgency: "Tomorrow",
    decisionMaker: true,
    budget: null,
    score: 71,
    scoreLabel: "Ready for a visit",
    breakdown: [
      { label: "Urgency", value: 18, max: 25 },
      { label: "Budget", value: 8, max: 25 },
      { label: "Location", value: 14, max: 15 },
      { label: "Product interest", value: 16, max: 20 },
      { label: "Engagement", value: 15, max: 15 },
    ],
    briefing: "She confirmed the time. The visit is scheduled. Completing it still needs the assessment.",
    recommended: "Keep tomorrow 09:30 and record the site.",
    qualification: [
      { label: "Location", value: "6 Avondale" },
      { label: "Visit", value: "Tomorrow · 09:30" },
      { label: "Source", value: "WhatsApp" },
    ],
    followUp: "Tomorrow · 09:30",
    quote: null,
  },
  kuda: {
    summary: "He will send the ZESA bill tonight. The system size is still open.",
    intent: 52,
    category: "Backup system",
    urgency: "Tonight",
    decisionMaker: true,
    budget: null,
    score: 48,
    scoreLabel: "Waiting on the bill",
    breakdown: [
      { label: "Urgency", value: 12, max: 25 },
      { label: "Budget", value: 5, max: 25 },
      { label: "Location", value: 10, max: 15 },
      { label: "Product interest", value: 11, max: 20 },
      { label: "Engagement", value: 10, max: 15 },
    ],
    briefing: "Spoke already. Qualification waits on the monthly bill and the essential loads.",
    recommended: "Qualify the requirement when the bill arrives.",
    qualification: [
      { label: "Location", value: "11 Kensington, Borrowdale" },
      { label: "Missing", value: "ZESA bill" },
      { label: "Source", value: "WhatsApp" },
    ],
    followUp: "Tonight",
    quote: null,
  },
  tariro: {
    summary: "The draft is saved. She asked to hold it until the roof is checked.",
    intent: 61,
    category: "Quotation",
    urgency: "On hold",
    decisionMaker: false,
    budget: "US$3,650",
    score: 64,
    scoreLabel: "Draft ready",
    breakdown: [
      { label: "Urgency", value: 10, max: 25 },
      { label: "Budget", value: 18, max: 25 },
      { label: "Location", value: 12, max: 15 },
      { label: "Product interest", value: 16, max: 20 },
      { label: "Engagement", value: 8, max: 15 },
    ],
    briefing: "Q-1038 is a draft for a 5 kW home backup in Greendale. Sending it is what sets Quote sent.",
    recommended: "Wait for the roof check, then send the quotation.",
    qualification: [
      { label: "Service", value: "Home backup 5 kW" },
      { label: "Location", value: "Greendale" },
      { label: "Decision", value: "Checking with her husband" },
    ],
    followUp: "After the roof check",
    quote: "Q-1038 · US$3,650 · draft",
  },
  farai: {
    summary: "The job is won. Installation is booked and the inverter has not been issued.",
    intent: 92,
    category: "Installation",
    urgency: "Overdue",
    decisionMaker: true,
    budget: "US$5,200",
    score: 90,
    scoreLabel: "Won",
    breakdown: [
      { label: "Urgency", value: 24, max: 25 },
      { label: "Budget", value: 25, max: 25 },
      { label: "Location", value: 14, max: 15 },
      { label: "Product interest", value: 18, max: 20 },
      { label: "Engagement", value: 9, max: 15 },
    ],
    briefing: "Q-1011 is accepted. The installation is the current work, and the inverter is the thing still missing.",
    recommended: "Open the project and issue the inverter.",
    qualification: [
      { label: "Service", value: "Home backup 5 kW" },
      { label: "Location", value: "Mount Pleasant" },
      { label: "Quotation", value: "Q-1011 accepted" },
    ],
    followUp: "Installation is overdue",
    quote: "Q-1011 · US$5,200 · accepted",
  },
};

function waInitials(name: string) {
  const parts = name.split(" ").filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function waTone(name: string) {
  let n = 0;
  for (const ch of name) n += ch.charCodeAt(0);
  return n % 6;
}

function WhatsApp({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  const [chats, setChats] = useState(WA_CHATS);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "favourites" | "groups">("all");
  const [draft, setDraft] = useState("");
  const [info, setInfo] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  const active = chats.find((chat) => chat.id === activeId) ?? null;
  const intel = active ? WA_INTEL[active.id] : undefined;
  const needle = query.trim().toLowerCase();
  const visible = chats.filter((chat) => {
    if (filter === "groups") return false;
    if (filter === "unread" && chat.unread < 1) return false;
    if (filter === "favourites" && !chat.favourite) return false;
    if (!needle) return true;
    return chat.name.toLowerCase().includes(needle) || chat.preview.toLowerCase().includes(needle);
  });

  function openChat(id: string) {
    setActiveId(id);
    setInfo(true);
    setDraft("");
    setChats((rows) => rows.map((row) => (row.id === id ? { ...row, unread: 0 } : row)));
  }

  useEffect(() => {
    const node = paperRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [active?.id, active?.messages.length]);

  function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !active) return;
    const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    setChats((rows) => {
      const next = rows.map((row) =>
        row.id === active.id
          ? {
              ...row,
              preview: `You: ${text}`,
              time,
              messages: [...row.messages, { id: `m-${Date.now()}`, from: "me", text, time, read: false }],
            }
          : row
      );
      const index = next.findIndex((row) => row.id === active.id);
      if (index <= 0) return next;
      const [row] = next.splice(index, 1);
      return row ? [row, ...next] : next;
    });
    setDraft("");
  }

  return (
    <div className={active ? "wa is-thread" : "wa"}>
      <section className="wa-list" aria-label="Chats">
        <header className="wa-bar">
          <h1 className="wa-inbox-title">WhatsApp inbox</h1>
          <span className="wa-bar-gap" />
          <span className="wa-av is-me" aria-hidden>TM</span>
        </header>
        <div className="wa-search">
          <Search size={16} strokeWidth={1.75} aria-hidden />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search or start a new chat" aria-label="Search or start a new chat" />
        </div>
        <div className="wa-chips" role="tablist" aria-label="Chat filters">
          {([
            ["all", "All"],
            ["unread", "Unread"],
            ["favourites", "Favourites"],
            ["groups", "Groups"],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" className={filter === id ? "wa-chip is-on" : "wa-chip"} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
        </div>
        <ul className="wa-rows">
          {visible.length === 0 ? (
            <li className="wa-none">{filter === "groups" ? "No groups" : "No chats"}</li>
          ) : (
            visible.map((chat) => (
              <li key={chat.id}>
                <button type="button" className={chat.id === activeId ? "wa-row is-on" : "wa-row"} onClick={() => openChat(chat.id)}>
                  <span className={`wa-av is-${waTone(chat.name)}`} aria-hidden>{waInitials(chat.name)}</span>
                  <span className="wa-row-body">
                    <span className="wa-row-top">
                      <span className="wa-name">{chat.name}</span>
                      <time className={chat.unread ? "is-unread" : undefined}>{chat.time}</time>
                    </span>
                    <span className="wa-row-bottom">
                      <span className="wa-preview">{chat.preview}</span>
                      {chat.unread ? <span className="wa-badge">{chat.unread}</span> : null}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </section>
      <section className="wa-thread" aria-label={active ? active.name : "Conversation"}>
        {active ? (
          <>
            <header className="wa-bar">
              <button type="button" className="wa-icon wa-back" aria-label="Back to chats" onClick={() => setActiveId(null)}>
                <ArrowLeft size={20} strokeWidth={1.75} />
              </button>
              <button type="button" className="wa-who" onClick={() => setInfo(true)}>
                <span className={`wa-av is-${waTone(active.name)}`} aria-hidden>{waInitials(active.name)}</span>
                <span>
                  <span className="wa-name">{active.name}</span>
                  <span className="wa-sub">{active.stage}</span>
                </span>
              </button>
              <span className="wa-bar-gap" />
              <button type="button" className="wa-icon" aria-label="Voice call"><Phone size={18} strokeWidth={1.75} /></button>
              <button type="button" className="wa-icon" aria-label="Video call"><Video size={18} strokeWidth={1.75} /></button>
              <button type="button" className="wa-icon" aria-label="Lead intelligence" aria-pressed={info} onClick={() => setInfo((open) => !open)}>
                <MoreVertical size={20} strokeWidth={1.75} />
              </button>
            </header>
            <div className={info ? "wa-split" : "wa-split is-closed"}>
              <div className="wa-paper" ref={paperRef}>
                <div className="wa-day"><span>Today</span></div>
                {active.messages.map((bubble) => (
                  <p key={bubble.id} className={bubble.from === "me" ? "wa-bubble is-out" : "wa-bubble is-in"}>
                    {bubble.text}
                    <span className="wa-meta">
                      <time>{bubble.time}</time>
                      {bubble.from === "me" ? (bubble.read ? <CheckCheck size={14} strokeWidth={2} className="is-read" /> : <Check size={14} strokeWidth={2} />) : null}
                    </span>
                  </p>
                ))}
              </div>
              {info && intel ? (
                <aside className="wa-info" aria-label="Lead intelligence">
                  <header className="wa-bar">
                    <button type="button" className="wa-icon" aria-label="Close lead intelligence" onClick={() => setInfo(false)}>
                      <X size={18} strokeWidth={1.75} />
                    </button>
                    <span className="wa-name">Lead intelligence</span>
                  </header>
                  <div className="wa-intel">
                    <div className="wa-intel-id">
                      <span className={`wa-av is-${waTone(active.name)}`} aria-hidden>{waInitials(active.name)}</span>
                      <span>
                        <span className="wa-name">{active.name}</span>
                        <span className="wa-sub">{active.phone}</span>
                      </span>
                    </div>
                    <p className="wa-summary">{intel.summary}</p>
                    <section className="wa-block">
                      <h2>Intent score</h2>
                      <div className="wa-meter">
                        <span className="wa-track"><span style={{ width: `${intel.intent}%` }} /></span>
                        <strong>{intel.intent}</strong>
                      </div>
                      <div className="wa-pills">
                        <span>{intel.category}</span>
                        <span>{intel.urgency}</span>
                        {intel.decisionMaker ? <span>Decision maker</span> : null}
                        {intel.budget ? <span>{intel.budget}</span> : null}
                      </div>
                    </section>
                    <section className="wa-block">
                      <h2>Lead score</h2>
                      <p className="wa-scoreline"><strong>{intel.score}</strong> {intel.scoreLabel}</p>
                      <ul className="wa-breakdown">
                        {intel.breakdown.map((row) => (
                          <li key={row.label}>
                            <span>{row.label}</span>
                            <span className="wa-track"><span style={{ width: `${Math.round((row.value / row.max) * 100)}%` }} /></span>
                            <span className="wa-count">{row.value}/{row.max}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                    <section className="wa-block">
                      <h2>Briefing</h2>
                      <p>{intel.briefing}</p>
                      <p className="wa-next"><strong>Recommended · </strong>{intel.recommended}</p>
                    </section>
                    <section className="wa-block">
                      <h2>Qualification</h2>
                      <dl>
                        {intel.qualification.map((row) => (
                          <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>
                        ))}
                      </dl>
                    </section>
                    <section className="wa-block">
                      <h2>Next follow-up</h2>
                      <p>{intel.followUp}</p>
                    </section>
                    {intel.quote ? (
                      <section className="wa-block">
                        <h2>Quotation</h2>
                        <p>{intel.quote}</p>
                      </section>
                    ) : null}
                    <button type="button" className="wa-open" onClick={() => onOpen(active.screen, active.focus)}>Open the lead</button>
                  </div>
                </aside>
              ) : null}
            </div>
            <form className="wa-compose" onSubmit={send}>
              <button type="button" className="wa-icon" aria-label="Emoji"><Smile size={22} strokeWidth={1.75} /></button>
              <button type="button" className="wa-icon" aria-label="Attach"><Paperclip size={20} strokeWidth={1.75} /></button>
              <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a message" aria-label="Type a message" />
              {draft.trim() ? (
                <button type="submit" className="wa-icon is-send" aria-label="Send">
                  <Send size={18} strokeWidth={1.75} />
                </button>
              ) : (
                <button type="button" className="wa-icon" aria-label="Voice message">
                  <Mic size={20} strokeWidth={1.75} />
                </button>
              )}
            </form>
          </>
        ) : (
          <div className="wa-splash">
            <span className="wa-splash-mark" aria-hidden />
            <h1>WhatsApp</h1>
            <p>Send and receive messages with a solar lead. Pick a chat to open the thread.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function Visit({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const sections = ["Site", "Power", "Loads", "Roof", "Equipment", "Photos", "Outcome"] as const;
  const [section, setSection] = useState<(typeof sections)[number]>("Site");
  const [outcome, setOutcome] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const who = focus === "rudo" || !focus ? "Rudo Ncube" : "Rudo Ncube";

  function complete(event: FormEvent) {
    event.preventDefault();
    if (!outcome) {
      setError("Choose an assessment outcome.");
      setSaved(null);
      return;
    }
    setError(null);
    setSaved("Assessment completed on this desk. The live visit moves the stage to Site Visit Completed only when the visit and the assessment are both completed.");
  }

  return (
    <div className="space-y-8">
      <button type="button" onClick={() => onOpen("work")} className={backBtn}>Back to my work</button>
      <Head kicker="Site visit" title={who} detail="6 Avondale · scheduled tomorrow 09:30. Passing the time does not complete the visit." />
      <div className="re-nav flex gap-2" role="tablist" aria-label="Assessment">
        {sections.map((item) => (
          <button key={item} type="button" className={section === item ? inkBtn : lineBtn} aria-pressed={section === item} onClick={() => setSection(item)}>
            {item}
          </button>
        ))}
      </div>
      <form onSubmit={complete} className="so-form so-form-card">
        <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em]">{section}</h2>
        {section === "Outcome" ? (
          <fieldset>
            <legend className="so-label">Outcome</legend>
            <div className="so-choices">
              {[
                ["suitable", "Suitable to proceed"],
                ["technical_review", "Requires technical review"],
                ["another_visit", "Requires another visit"],
                ["site_issue", "Customer or site issue"],
              ].map(([value, label]) => (
                <button key={value} type="button" className={`so-choice ${outcome === value ? "is-on" : ""}`} aria-pressed={outcome === value} onClick={() => setOutcome(value)}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <label className="so-label">
            {section === "Site" ? "Installation address" : `${section} notes`}
            <input className={field} defaultValue={section === "Site" ? "6 Avondale" : ""} />
          </label>
        )}
        {section === "Photos" ? <p className="so-hint">Photo slots follow the live categories: roof, DB board, meter, inverter location, battery location, existing solar, site.</p> : null}
        {error ? <p className="so-alert" role="alert">{error}</p> : null}
        {saved ? <p className="text-[13px] text-sales-text-secondary" role="status">{saved}</p> : null}
        <div className="so-form-actions">
          <button type="button" className={lineBtn} onClick={() => setSaved("Draft kept on this desk.")}>Save draft</button>
          <button type="submit" className={limeBtn}>Complete assessment</button>
        </div>
      </form>
    </div>
  );
}

function Projects({ loading, startAdding, onOpen }: { loading: boolean; startAdding: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  return (
    <Register
      kicker="Field & delivery"
      title="Projects"
      detail="A won solar deal becomes a project. Status runs from planning through handover. Installation is a tab on the project, not a separate list."
      create="New project"
      kind="project"
      startAdding={startAdding}
      loading={loading}
      rows={PROJECTS.map((row) => ({ name: row.name, meta: `${row.status} · ${row.installation}`, detail: row.attention, mark: row.mark, action: "Open", onAction: () => onOpen("project", row.id) }))}
    />
  );
}

function ProjectRecord({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const project = PROJECTS.find((row) => row.id === focus) ?? PROJECTS[0];
  const sections = ["Overview", "Work", "Commercial", "Delivery", "Assets"] as const;
  const [section, setSection] = useState<(typeof sections)[number]>(project.id === "chipo" ? "Delivery" : "Overview");
  const [step, setStep] = useState<(typeof INSTALL_STEPS)[number]>(project.id === "chipo" ? "QA" : project.id === "tendai" ? "Handover" : "Equipment");
  const milestoneAt = project.id === "tendai" ? 4 : project.id === "chipo" ? 3 : 3;

  return (
    <div className="space-y-8">
      <button type="button" onClick={() => onOpen("projects")} className={backBtn}>Back to projects</button>
      <Head kicker={project.status} title={project.customer} detail={`${project.address}. ${project.attention}`} />
      <ol className="so-steps" aria-label="Delivery">
        {MILESTONES.map((label, index) => (
          <li key={label} className="so-step" aria-current={index === milestoneAt ? "step" : undefined}>
            <p className="text-[12px] text-sales-text-muted">{index < milestoneAt ? "Done" : index === milestoneAt ? "Now" : "Later"}</p>
            <p className="mt-1 text-[13px] font-semibold">{label}</p>
          </li>
        ))}
      </ol>
      <div className="re-nav flex gap-2" role="tablist" aria-label="Project">
        {sections.map((item) => (
          <button key={item} type="button" className={section === item ? inkBtn : lineBtn} aria-pressed={section === item} onClick={() => setSection(item)}>
            {item}
          </button>
        ))}
      </div>
      {section === "Delivery" ? (
        <div className="space-y-4">
          <div className="re-chips flex gap-2" role="tablist" aria-label="Installation">
            {INSTALL_STEPS.map((item) => (
              <button key={item} type="button" className={step === item ? inkBtn : lineBtn} aria-pressed={step === item} onClick={() => setStep(item)}>
                {item}
              </button>
            ))}
          </div>
          <Panel title={step}>
            {step === "Equipment" ? (
              <ul>
                <QuietRow name="5 kWh battery" detail="2 reserved" />
                <QuietRow name="5 kW hybrid inverter" detail="Serial required · not issued" />
              </ul>
            ) : null}
            {step === "QA" ? (
              <ul>
                <QuietRow name="Visual installation inspection" detail="Not recorded" />
                <QuietRow name="Inverter powers correctly" detail="Not recorded" />
                <QuietRow name="PV input detected" detail="Not recorded" />
              </ul>
            ) : null}
            {step === "Handover" ? (
              <ul>
                <QuietRow name="System operation explained" detail={project.id === "tendai" ? "Still to record" : "Waiting on QA"} />
                <QuietRow name="Customer balance" detail={project.id === "tendai" ? "Still outstanding" : "Not at handover"} />
              </ul>
            ) : null}
            {step !== "Equipment" && step !== "QA" && step !== "Handover" ? (
              <EmptyNote title={step} detail="Site access, mounting, cable routing, and photos live on this step in the live installation panel." />
            ) : null}
          </Panel>
        </div>
      ) : null}
      {section === "Overview" ? (
        <Panel title="Next">
          <ul>
            <QuietRow name={project.next} detail={project.attention} />
            <QuietRow name="Workflow" detail="Solar Installation" />
            <QuietRow name="Sales" detail="Won deal and accepted quotation" action="Open quote" onAction={() => onOpen("quote", "q1011")} />
          </ul>
        </Panel>
      ) : null}
      {section === "Work" ? (
        <Panel title="Assigned">
          <ul>
            <QuietRow name="Tapiwa Banda" detail="Installer · on site today" />
            <QuietRow name="Rumbidzai Ncube" detail="Project manager" />
          </ul>
        </Panel>
      ) : null}
      {section === "Commercial" ? (
        <Panel title="Commercial">
          <ul>
            <QuietRow name="Payment gate" detail={project.id === "tendai" ? "Balance still outstanding at handover" : "Deposit recorded"} />
            <QuietRow name="Quotation" detail="Q-1011 · accepted" action="Open" onAction={() => onOpen("quote", "q1011")} />
          </ul>
        </Panel>
      ) : null}
      {section === "Assets" ? (
        <Panel title="Installed system">
          <EmptyNote title="No system registered" detail="Serials, warranties, and the customer portal asset appear after handover. Staff do not have a company-wide asset list yet." />
        </Panel>
      ) : null}
    </div>
  );
}

function MyWork({ loading, onOpen }: { loading: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  return (
    <div className="space-y-8">
      <Head kicker="Field & delivery" title="My work" detail="Assigned project tasks and visits. The pre-sale visit is listed here on this desk so the day is in one place." />
      <Panel title="Today" count={loading ? undefined : WORK.length}>
        {loading ? <Bones /> : (
          <ul>
            {WORK.map((row) => (
              <WorkRow key={row.id} name={row.name} meta={row.meta} detail={row.detail} mark={row.mark} action={row.action} onAction={() => onOpen(row.screen, row.id)} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

const CALENDAR_KINDS = [
  { id: "visit", label: "Visits" },
  { id: "follow", label: "Follow-ups" },
  { id: "install", label: "Installations" },
] as const;

const CALENDAR_KIND_LABEL = { visit: "Site visit", follow: "Follow-up", install: "Installation" } as const;

function Calendar({ loading, onOpen }: { loading: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  const [day, setDay] = useState(CALENDAR_TODAY);
  const [kind, setKind] = useState<(typeof CALENDAR_KINDS)[number]["id"] | "all">("all");
  const visible = CALENDAR_EVENTS.filter((row) => kind === "all" || row.kind === kind);
  const selected = CALENDAR_DAYS.find((item) => item.key === day) ?? CALENDAR_DAYS[0];
  const rows = visible.filter((row) => row.day === day);
  return (
    <div className="space-y-8">
      <Head kicker="Field & delivery" title="Calendar" detail="One week. A site visit, a follow-up, and an installation. Open the card to do the work." />
      <div className="re-chips flex flex-wrap gap-2" role="tablist" aria-label="Calendar kinds">
        <button type="button" className={kind === "all" ? inkBtn : lineBtn} aria-pressed={kind === "all"} onClick={() => setKind("all")}>All</button>
        {CALENDAR_KINDS.map((item) => (
          <button key={item.id} type="button" className={kind === item.id ? inkBtn : lineBtn} aria-pressed={kind === item.id} onClick={() => setKind(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="so-week" aria-hidden>
          {CALENDAR_DAYS.map((item) => <span key={item.key} className="re-bone block h-[84px]" />)}
        </div>
      ) : (
        <div className="so-week" role="tablist" aria-label="This week">
          {CALENDAR_DAYS.map((item) => {
            const count = visible.filter((row) => row.day === item.key).length;
            return (
              <button
                key={item.key}
                type="button"
                className={`so-day ${item.key === CALENDAR_TODAY ? "is-today" : ""}`}
                aria-pressed={item.key === day}
                onClick={() => setDay(item.key)}
              >
                <span className="so-day-week">{item.key === CALENDAR_TODAY ? "Today" : item.weekday}</span>
                <span className="so-day-date">{item.date}</span>
                <span className="so-day-count">{count === 0 ? "Clear" : count === 1 ? "1 job" : `${count} jobs`}</span>
              </button>
            );
          })}
        </div>
      )}
      <Panel title={`${selected.weekday} ${selected.date} November`} count={loading ? undefined : rows.length}>
        {loading ? <Bones /> : rows.length === 0 ? (
          <EmptyNote title="Nothing booked" detail="A clear day. Visits, follow-ups, and installations show here when they have a time." />
        ) : (
          <ul className="so-agenda">
            {rows.map((row) => (
              <li key={`${row.day}-${row.time}-${row.id}`} className="so-slot">
                <span className="so-slot-time">{row.time}</span>
                <button
                  type="button"
                  className={`so-card ${row.due === "today" ? "is-today" : ""} ${row.due === "overdue" ? "is-overdue" : ""}`}
                  onClick={() => onOpen(row.screen, row.id)}
                >
                  <span className="so-card-top">
                    <span className="so-card-name">{row.name}</span>
                    <span className="so-card-stage">{CALENDAR_KIND_LABEL[row.kind]}</span>
                  </span>
                  <span className="so-card-place">{row.place}</span>
                  <span className="so-card-fact">{row.detail}</span>
                  {row.due === "today" ? <span className="so-card-due">Due today</span> : null}
                  {row.due === "overdue" ? <span className="so-card-due text-sales-danger-fg">Overdue</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

const QUOTE_PILES = [
  { id: "prepare", label: "To prepare", hint: "Assessment done, no draft yet" },
  { id: "draft", label: "Draft", hint: "Saved, not sent" },
  { id: "sent", label: "Sent", hint: "Waiting on the customer" },
  { id: "accepted", label: "Accepted", hint: "Won. Open the project" },
] as const;

function Quotes({ loading, startAdding, onOpen }: { loading: boolean; startAdding: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  const [pile, setPile] = useState<(typeof QUOTE_PILES)[number]["id"] | "all">("all");
  const [adding, setAdding] = useState(Boolean(startAdding));
  const [saved, setSaved] = useState<string | null>(null);
  const rows = QUOTES.filter((row) => pile === "all" || row.pile === pile);
  return (
    <div className="space-y-8">
      <Head
        kicker="Sales"
        title="Quotations"
        detail="A draft sets Proposal Prepared. Sending it sets Quote Sent. Open a card to send, follow up, or open the project."
        action={adding ? undefined : "New quotation"}
        onAction={() => { setAdding(true); setSaved(null); }}
      />
      {adding ? <CreateForm kind="quote" onClose={() => setAdding(false)} onSaved={(message) => { setSaved(message); setAdding(false); }} /> : null}
      {saved ? <p className="text-[14px] text-sales-text-secondary" role="status">{saved}</p> : null}
      <div className="so-filters" role="tablist" aria-label="Quotation status">
        <button type="button" className={`${pile === "all" ? inkBtn : lineBtn} so-filter`} aria-pressed={pile === "all"} onClick={() => setPile("all")}>All</button>
        {QUOTE_PILES.map((item) => (
          <button key={item.id} type="button" className={`${pile === item.id ? inkBtn : lineBtn} so-filter`} aria-pressed={pile === item.id} onClick={() => setPile(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <Panel title="Register" count={loading ? undefined : rows.length}>
        {loading ? <Bones /> : rows.length === 0 ? (
          <EmptyNote title="Nothing in this view" detail="Drafts, sent quotations, and accepted jobs show here." />
        ) : (
          <ul className="so-col-list">
            {rows.map((card) => (
              <li key={card.id}>
                <button
                  type="button"
                  className={`so-card ${"due" in card && card.due ? `is-${card.due}` : ""}`}
                  onClick={() => onOpen(card.screen, card.id === "q1011" ? "farai" : card.id)}
                >
                  <span className="so-card-top">
                    <span className="so-card-name">{card.customer}</span>
                    <span className="so-card-stage">{card.status}</span>
                  </span>
                  <span className="so-card-place">{card.place} · {card.system}</span>
                  <span className="so-card-fact">{card.pile === "prepare" ? card.amount : `${card.name} · ${card.amount}`}</span>
                  <span className="so-card-next">{card.next}</span>
                  {"due" in card && card.due ? <span className="so-card-due">Due today</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Quote({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const lead = focus?.startsWith("new-") ? OPPORTUNITIES.find((item) => `new-${item.id}` === focus) : null;
  const row = QUOTES.find((item) => item.id === focus);
  const name = lead ? "New quotation" : row?.name ?? QUOTES[0].name;
  const detail = lead
    ? `${lead.name}, ${lead.address}. The site assessment is complete. Saving this draft sets Proposal Prepared.`
    : row?.detail ?? QUOTES[0].detail;
  const status = lead ? "Draft · from the completed assessment" : row?.meta ?? QUOTES[0].meta;
  return (
    <div className="space-y-8">
      <button type="button" onClick={() => onOpen("quotations")} className={backBtn}>Back to quotations</button>
      <Head kicker="Quotation" title={name} detail={detail} />
      <Panel title="Solar template">
        <ul>
          <QuietRow name="Customer" detail={lead?.name ?? row?.customer ?? "Customer"} />
          <QuietRow name="Amount" detail={row && "amount" in row ? row.amount : "Not priced yet"} />
          <QuietRow name="System" detail={row && "system" in row ? row.system : "Home backup 5 kW"} />
          <QuietRow name="Inverter" detail="5 kW hybrid · serial required" />
          <QuietRow name="Battery" detail="5 kWh · serial required" />
          <QuietRow name="Panels" detail="8 × 550 W" />
          <QuietRow name="Status" detail={status} />
        </ul>
      </Panel>
    </div>
  );
}

function Leads({ loading, startAdding, onOpen }: { loading: boolean; startAdding: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  const [leadId, setLeadId] = useState<string | null>(null);
  const rows = OPPORTUNITIES.filter((row) => row.stage !== "WON" && row.stage !== "LOST");
  return (
    <>
      <Register
        kicker="Sales"
        title="Leads"
        detail="New, contacted, and qualified stay on those stages until a visit or a quotation exists."
        create="New lead"
        kind="lead"
        startAdding={startAdding}
        loading={loading}
        rows={rows.map((row) => ({
          name: row.name,
          meta: STAGES.find((stage) => stage.id === row.stage)?.label ?? row.stage,
          detail: row.detail,
          mark: "waiting" as const,
          action: "Open",
          onAction: () => setLeadId(row.id),
        }))}
      />
      {leadId ? <LeadSheet key={leadId} id={leadId} onClose={() => setLeadId(null)} onOpen={onOpen} /> : null}
    </>
  );
}

type AccountContact = {
  id: string;
  name: string;
  suburb: string;
  address: string;
  phone: string;
  email?: string;
  source: string;
  stage: StageId;
  contacted: boolean;
  service: string;
  came: string;
  projectId?: string;
};

const CONTACT_GROUPS = [
  { id: "all", label: "All", stages: null },
  { id: "new", label: "New", stages: ["NEW_LEAD"] },
  { id: "talking", label: "Contacted", stages: ["CONTACTED", "QUALIFIED"] },
  { id: "visit", label: "Visit", stages: ["SITE_VISIT_REQUIRED", "SITE_VISIT_COMPLETED"] },
  { id: "quote", label: "Quotation", stages: ["PROPOSAL_PREPARED", "QUOTE_SENT", "NEGOTIATION"] },
  { id: "won", label: "Won", stages: ["WON"] },
  { id: "lost", label: "Lost", stages: ["LOST"] },
] as const;

const contactOwners: Record<string, string> = {
  farai: "Rumbidzai Ncube",
  chipo: "Rumbidzai Ncube",
  tendai: "Rumbidzai Ncube",
};
const contactExtra: Record<string, LeadEvent[]> = {};

const CONTACT_YOU = "Tatenda Marufu";

function ownerName(id: string) {
  return contactOwners[id] ?? CONTACT_YOU;
}

function digitsOf(value: string) {
  return value.replace(/\D/g, "");
}

function lastTouch(id: string) {
  return contactHistory(id)[0]?.title ?? "No activity yet";
}

const WEEK_FROM = CALENDAR_DAYS[0].key;
const WEEK_TO = CALENDAR_DAYS[CALENDAR_DAYS.length - 1].key;
const CONTACT_YESTERDAY = "2026-11-15";

function eventDate(day: string): string | null {
  if (day === "Today") return CALENDAR_TODAY;
  if (day === "Yesterday") return CONTACT_YESTERDAY;
  if (day === "Mon") return CALENDAR_TODAY;
  if (day === "Sunday") return CONTACT_YESTERDAY;
  if (day === "12 Nov") return "2026-11-12";
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  return null;
}

function eventInSpan(day: string, from: string, to: string) {
  const on = eventDate(day);
  if (on && on >= from && on <= to) return true;
  return day === "This week" && from <= WEEK_FROM && to >= WEEK_TO;
}

function spanHit(id: string, from: string, to: string) {
  return contactHistory(id).find((row) => eventInSpan(row.day, from, to)) ?? null;
}

function shortDate(iso: string) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [, month, day] = iso.split("-");
  return `${Number(day)} ${months[Number(month) - 1]}`;
}

function bookReading(book: AccountContact[]) {
  const fresh = book.filter((person) => !person.contacted);
  const quotes = book.filter((person) => (["PROPOSAL_PREPARED", "QUOTE_SENT", "NEGOTIATION"] as StageId[]).includes(person.stage));
  const visits = book.filter((person) => person.stage === "SITE_VISIT_REQUIRED" || person.stage === "SITE_VISIT_COMPLETED");
  const lost = book.filter((person) => person.stage === "LOST");
  const lines: string[] = [];
  if (fresh.length === 1) lines.push(`${fresh[0].name} has not been contacted.`);
  else if (fresh.length > 1) lines.push(`${fresh.length} contacts have not been contacted.`);
  if (quotes.length === 1) lines.push(`${quotes[0].name} is on a quotation.`);
  else if (quotes.length > 1) lines.push(`${quotes.length} contacts are on a quotation.`);
  if (visits.length === 1) lines.push(`${visits[0].name} is in a site visit.`);
  else if (visits.length > 1) lines.push(`${visits.length} contacts are in a site visit.`);
  if (lost.length === 1) lines.push(`${lost[0].name} was lost.`);
  else if (lost.length > 1) lines.push(`${lost.length} contacts were lost.`);
  return lines.join(" ");
}

function stageLabel(id: StageId) {
  return STAGES.find((item) => item.id === id)?.label ?? id;
}

function accountContacts(): AccountContact[] {
  const leads = OPPORTUNITIES.map((card) => {
    const meta = leadMeta(card.id);
    return {
      id: card.id,
      name: card.name,
      suburb: card.suburb,
      address: card.address,
      phone: meta.phone,
      email: meta.email,
      source: meta.source,
      stage: card.stage,
      contacted: card.stage !== "NEW_LEAD",
      service: meta.service,
      came: card.detail,
      projectId: card.projectId,
    } satisfies AccountContact;
  });
  const held: AccountContact[] = [
    {
      id: "tendai",
      name: "Tendai Moyo",
      suburb: "Marlborough",
      address: "8 Marlborough",
      phone: "+263 77 881 2044",
      email: "tendai.moyo@example.com",
      source: "WhatsApp",
      stage: "WON",
      contacted: true,
      service: "Installation",
      came: "Won installation. Commissioning is done and the balance is still outstanding.",
      projectId: "tendai",
    },
    {
      id: "chipo",
      name: "Chipo Ndlovu",
      suburb: "Greendale",
      address: "14 Greendale",
      phone: "+263 77 552 0198",
      email: "chipo.ndlovu@example.com",
      source: "WhatsApp",
      stage: "WON",
      contacted: true,
      service: "Installation",
      came: "Won installation. The physical work is complete and the quality check is still open.",
      projectId: "chipo",
    },
  ];
  return [...leads, ...held];
}

function heldHistory(id: string): LeadEvent[] {
  if (id === "tendai") {
    return [
      { id: "t-hand", kind: "Handover", title: "Handover pending", detail: "Commissioning is complete. The balance is still outstanding.", day: "This week", time: "", who: "Rumbidzai Ncube" },
      { id: "t-won", kind: "Won", title: "Deal won", detail: "The installation was filed from the accepted quotation.", day: "Earlier", time: "", who: "Tatenda Marufu" },
    ];
  }
  if (id === "chipo") {
    return [
      { id: "c-qa", kind: "Quality", title: "Quality check still open", detail: "Checklist photos are in. QA has not been recorded.", day: "Today", time: "", who: "Rumbidzai Ncube" },
      { id: "c-won", kind: "Won", title: "Installation complete", detail: "The physical work is done.", day: "Earlier", time: "", who: "Tapiwa Banda" },
    ];
  }
  return [];
}

function contactHistory(id: string): LeadEvent[] {
  const card = OPPORTUNITIES.find((item) => item.id === id);
  const base = card ? seedEvents(card) : heldHistory(id);
  return [...(contactExtra[id] ?? []), ...base];
}

function remember(id: string, row: LeadEvent) {
  contactExtra[id] = [row, ...(contactExtra[id] ?? [])];
}

function BookPulse({
  people,
  stage,
  period,
  onStage,
  onPeriod,
}: {
  people: AccountContact[];
  stage: string;
  period: string;
  onStage: (id: string) => void;
  onPeriod: (id: string) => void;
}) {
  const counts = CONTACT_GROUPS.filter((item) => item.id !== "all").map((item) => ({
    id: item.id,
    label: item.label,
    count: people.filter((person) => (item.stages as readonly string[]).includes(person.stage)).length,
  }));
  const forward = counts.filter((item) => item.id !== "lost");
  const lost = counts.find((item) => item.id === "lost");
  const peak = Math.max(1, ...forward.map((item) => item.count));
  const touches = [
    { id: "today", label: "Today", count: people.filter((person) => spanHit(person.id, CALENDAR_TODAY, CALENDAR_TODAY)).length },
    { id: "yesterday", label: "Yesterday", count: people.filter((person) => spanHit(person.id, CONTACT_YESTERDAY, CONTACT_YESTERDAY)).length },
    { id: "week", label: "This week", count: people.filter((person) => spanHit(person.id, WEEK_FROM, WEEK_TO)).length },
  ];
  const touchPeak = Math.max(1, ...touches.map((item) => item.count));
  return (
    <section className="so-pulse" aria-label="Your contacts">
      <header className="so-pulse-head">
        <p>Your book</p>
        <h2>{CONTACT_YOU}</h2>
        <p>{bookReading(people)}</p>
      </header>
      <div className="so-pulse-grid">
        <div>
          <h3>Pipeline</h3>
          <div className="so-funnel">
            {forward.map((item) => (
              <button key={item.id} type="button" aria-pressed={stage === item.id} onClick={() => onStage(item.id)}>
                <span>{item.label}</span>
                <span className="so-funnel-track" aria-hidden>
                  <span className="so-funnel-fill" style={{ width: item.count === 0 ? "0%" : `${Math.max(14, (item.count / peak) * 100)}%` }} />
                </span>
                <span className="so-funnel-n">{item.count}</span>
              </button>
            ))}
          </div>
          {lost ? (
            <button type="button" className="so-funnel-lost" aria-pressed={stage === "lost"} onClick={() => onStage("lost")}>
              Lost <span>{lost.count}</span>
            </button>
          ) : null}
        </div>
        <div>
          <h3>Touched</h3>
          <div className="so-cols">
            {touches.map((item) => (
              <button key={item.id} type="button" aria-pressed={period === item.id} onClick={() => onPeriod(item.id)}>
                <span className="so-col-n">{item.count}</span>
                <span className="so-col-bar" style={{ height: `${Math.max(6, (item.count / touchPeak) * 72)}px` }} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Customers({ loading, onOpen }: { loading: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  const [who, setWho] = useState("all");
  const [when, setWhen] = useState("any");
  const [yours, setYours] = useState(false);
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [marked, setMarked] = useState<string[]>([]);
  const [assignee, setAssignee] = useState(TEAM[1].name);
  const [notice, setNotice] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const people = accountContacts();
  void tick;
  const needle = query.trim().toLowerCase();
  const needleDigits = digitsOf(query);
  const stage = who === "all" || who === "mine" ? null : CONTACT_GROUPS.find((item) => item.id === who) ?? null;
  const span = when === "today"
    ? [CALENDAR_TODAY, CALENDAR_TODAY] as const
    : when === "yesterday"
      ? [CONTACT_YESTERDAY, CONTACT_YESTERDAY] as const
      : when === "week"
        ? [WEEK_FROM, WEEK_TO] as const
        : when === "custom" && (from || to)
          ? (from && to && from > to ? [to, from] : [from || to, to || from]) as const
          : null;
  const shown = people.filter((person) => {
    if ((who === "mine" || yours) && ownerName(person.id) !== CONTACT_YOU) return false;
    const stageOk = !stage?.stages || (stage.stages as readonly string[]).includes(person.stage);
    if (!stageOk) return false;
    if (span && !spanHit(person.id, span[0], span[1])) return false;
    if (!needle) return true;
    const blob = `${person.name} ${person.suburb} ${person.address} ${person.phone} ${person.email ?? ""} ${ownerName(person.id)} ${person.source}`.toLowerCase();
    if (blob.includes(needle)) return true;
    return needleDigits.length >= 3 && digitsOf(person.phone).includes(needleDigits);
  });
  const shownIds = shown.map((person) => person.id);
  const allMarked = shownIds.length > 0 && shownIds.every((id) => marked.includes(id));

  function toggle(id: string) {
    setMarked((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function assignMarked(event: FormEvent) {
    event.preventDefault();
    const moving = marked.filter((id) => ownerName(id) !== assignee);
    if (!moving.length) {
      setNotice(marked.length ? `Those contacts are already with ${assignee}.` : "Mark the contacts to assign.");
      return;
    }
    for (const id of moving) {
      const from = ownerName(id);
      contactOwners[id] = assignee;
      remember(id, { id: `move-${id}-${Date.now()}`, kind: "Transfer", title: `Assigned to ${assignee}`, detail: `Was with ${from}.`, day: "Today", time: "Now", who: "You" });
    }
    setNotice(moving.length === 1 ? `1 contact is now with ${assignee}.` : `${moving.length} contacts are now with ${assignee}.`);
    setMarked([]);
    setTick((value) => value + 1);
  }

  return (
    <div className="space-y-6">
      <Head
        kicker=""
        title="Contacts"
        detail="Every number, address, and conversation is kept here. Search a name, a suburb, or the part of a number you still remember."
      />
      {loading ? <Bones /> : (
        <>
          <BookPulse
            people={people.filter((person) => ownerName(person.id) === CONTACT_YOU)}
            stage={yours ? who : ""}
            period={yours ? when : ""}
            onStage={(id) => { setYours(true); setWho(id); setWhen("any"); }}
            onPeriod={(id) => { setYours(true); setWho("all"); setWhen(id); }}
          />
          <div className="so-book-tools">
            <label className="so-book-find">
              <Search size={16} strokeWidth={1.8} aria-hidden />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, number, suburb, email" aria-label="Find a contact" />
            </label>
            <div className="so-book-picks">
              <label>
                When
                <select value={when} onChange={(event) => { setWhen(event.target.value); setYours(false); }} className={field} aria-label="When they were touched">
                  <option value="any">Any time</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="week">This week</option>
                  <option value="custom">Choose dates</option>
                </select>
              </label>
              <label>
                Stage
                <select value={who} onChange={(event) => { setWho(event.target.value); setYours(event.target.value === "mine"); }} className={field} aria-label="Whose contacts">
                  <option value="all">All contacts</option>
                  <option value="mine">Mine</option>
                  {CONTACT_GROUPS.filter((item) => item.id !== "all").map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </label>
            </div>
            {when === "custom" ? (
              <div className="so-book-dates">
                <label>
                  From
                  <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className={field} />
                </label>
                <label>
                  To
                  <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className={field} />
                </label>
              </div>
            ) : null}
            <p className="so-book-count">{shown.length === 1 ? "1 contact" : `${shown.length} contacts`}{yours || who === "mine" ? " · yours" : ""}</p>
          </div>
          {marked.length ? (
            <form className="so-book-assign" onSubmit={assignMarked}>
              <p>{marked.length === 1 ? "1 marked" : `${marked.length} marked`}</p>
              <label>
                Assign to
                <select value={assignee} onChange={(event) => setAssignee(event.target.value)} className={field} aria-label="Team member">
                  {TEAM.map((member) => <option key={member.name}>{member.name}</option>)}
                </select>
              </label>
              <button type="submit" className={lineBtn}>Assign</button>
              <button type="button" className={lineBtn} onClick={() => setMarked([])}>Clear</button>
            </form>
          ) : null}
          {notice ? <p className="text-[14px] text-sales-text-secondary" role="status">{notice}</p> : null}
          {shown.length === 0 ? (
            <EmptyNote
              title={needle ? `No contact matches “${query.trim()}”` : span ? "No contact was touched in this range" : "No contacts in this view"}
              detail={needle ? "Try a suburb, an email, or the digits you remember." : span ? `${shortDate(span[0])} to ${shortDate(span[1])}. Choose another date.` : "Try another stage."}
            />
          ) : (
            <div>
              <label className="so-book-all">
                <input
                  type="checkbox"
                  checked={allMarked}
                  onChange={() => setMarked(allMarked ? marked.filter((id) => !shownIds.includes(id)) : [...new Set([...marked, ...shownIds])])}
                />
                Mark these {shown.length}
              </label>
              <ul className="so-book-list">
                {shown.map((person) => {
                  const hit = span ? spanHit(person.id, span[0], span[1]) : null;
                  return (
                  <li key={person.id} className="so-book-item">
                    <input type="checkbox" checked={marked.includes(person.id)} onChange={() => toggle(person.id)} aria-label={`Mark ${person.name}`} />
                    <button type="button" className="so-book-open" onClick={() => onOpen("customer", person.id)}>
                      <span className="so-lead-mark" aria-hidden>{initials(person.name)}</span>
                      <span className="min-w-0">
                        <span className="so-book-name">{person.name}</span>
                        <span className="so-book-phone">{person.phone}</span>
                        <span className="so-book-meta">
                          {person.suburb} · {hit ? `${hit.day} · ${hit.title}` : lastTouch(person.id)}{person.contacted ? "" : " · Not contacted"}
                        </span>
                      </span>
                      <span className="so-book-stage">{stageLabel(person.stage)}</span>
                    </button>
                    <a className="so-book-call" href={`tel:${person.phone}`} aria-label={`Call ${person.name}`}>
                      <Phone size={16} strokeWidth={1.8} aria-hidden />
                    </a>
                  </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SavedLine({ label, value, href }: { label: string; value: string; href?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.focus();
      area.select();
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      area.remove();
    }
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }
  return (
    <div className="so-saved-row">
      <span>{label}</span>
      {href ? <a href={href}>{value}</a> : <strong>{value}</strong>}
      <button type="button" className={lineBtn} onClick={copy}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}

function Customer({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const person = accountContacts().find((item) => item.id === focus) ?? null;
  const [owner, setOwner] = useState(() => person ? ownerName(person.id) : "");
  const [events, setEvents] = useState<LeadEvent[]>(() => person ? contactHistory(person.id) : []);
  const [member, setMember] = useState(TEAM[0].name);
  const [textOpen, setTextOpen] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  if (!person) {
    return (
      <div className="space-y-8">
        <button type="button" onClick={() => onOpen("customers")} className={backBtn}>Back to contacts</button>
        <EmptyNote title="Contact not found" detail="Open someone from the contact list." />
      </div>
    );
  }
  const project = person.projectId ? PROJECTS.find((item) => item.id === person.projectId) : undefined;

  function transfer(event: FormEvent) {
    event.preventDefault();
    if (member === owner) {
      setNotice(`${person!.name} is already with ${owner}.`);
      return;
    }
    const from = owner;
    contactOwners[person!.id] = member;
    const row: LeadEvent = { id: `move-${Date.now()}`, kind: "Transfer", title: `Transferred to ${member}`, detail: `Was with ${from}.`, day: "Today", time: "Now", who: "You" };
    remember(person!.id, row);
    setOwner(member);
    setEvents((current) => [row, ...current]);
    setNotice(`${person!.name} is now with ${member}.`);
  }

  function sendText(event: FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    const row: LeadEvent = { id: `sms-${Date.now()}`, kind: "Text", title: "Text sent", detail: body, day: "Today", time: "Now", who: "You" };
    remember(person!.id, row);
    setEvents((current) => [row, ...current]);
    setText("");
    setTextOpen(false);
    setNotice(`Text sent to ${person!.phone}.`);
  }

  return (
    <div className="so-contact">
      <button type="button" onClick={() => onOpen("customers")} className={backBtn}>Back to contacts</button>
      <header className="so-contact-hero">
        <span className="so-lead-mark" aria-hidden>{initials(person.name)}</span>
        <div className="min-w-0">
          <p className="so-contact-kicker">{stageLabel(person.stage)}</p>
          <h1>{person.name}</h1>
          <p className="so-contact-sub">{person.suburb} · {owner} · {person.contacted ? "Contacted" : "Not contacted yet"}</p>
        </div>
      </header>
      <section className="so-saved" aria-label="Saved on this contact">
        <SavedLine label="Phone" value={person.phone} href={`tel:${person.phone}`} />
        {person.email ? <SavedLine label="Email" value={person.email} href={`mailto:${person.email}`} /> : (
          <div className="so-saved-row"><span>Email</span><strong className="so-saved-empty">None on file</strong></div>
        )}
        <SavedLine label="Address" value={person.address} />
      </section>
      {events[0] ? (
        <section className="so-contact-block">
          <h2>Where it stands</h2>
          <p>{events[0].title}. {events[0].detail}</p>
          <p className="so-contact-via">{events[0].day}{events[0].time ? ` · ${events[0].time}` : ""} · {events[0].who}</p>
        </section>
      ) : null}
      <div className="so-reach">
        <a className="so-lead-qa" href={`tel:${person.phone}`}><Phone size={18} strokeWidth={1.8} aria-hidden />Call</a>
        <button type="button" className="so-lead-qa" onClick={() => onOpen("whatsapp", person.id)}><SiWhatsapp size={18} aria-hidden />WhatsApp</button>
        {person.email ? (
          <a className="so-lead-qa" href={`mailto:${person.email}`}><Mail size={18} strokeWidth={1.8} aria-hidden />Email</a>
        ) : (
          <button type="button" className="so-lead-qa" disabled><Mail size={18} strokeWidth={1.8} aria-hidden />Email</button>
        )}
        <button type="button" className="so-lead-qa" aria-expanded={textOpen} onClick={() => setTextOpen((value) => !value)}><MessageSquare size={18} strokeWidth={1.8} aria-hidden />Text</button>
      </div>
      {textOpen ? (
        <form className="so-contact-text" onSubmit={sendText}>
          <label className="so-label" htmlFor="contact-text">
            Text message
            <span className="so-hint">Sent to {person.phone}. It is written on the history.</span>
            <textarea id="contact-text" value={text} onChange={(event) => setText(event.target.value)} className={field} required />
          </label>
          <button type="submit" className="so-lead-btn">Send text</button>
        </form>
      ) : null}
      {notice ? <p className="so-contact-note" role="status">{notice}</p> : null}
      <section className="so-contact-block">
        <h2>How they arrived</h2>
        <p>{person.came}</p>
        <p className="so-contact-via">{person.source} · {person.service}</p>
      </section>
      {project ? (
        <button type="button" className="so-lead-btn so-contact-project" onClick={() => onOpen("project", project.id)}>Open project · {project.status}</button>
      ) : null}
      <form className="so-contact-transfer" onSubmit={transfer}>
        <h2>Transfer</h2>
        <p>Currently with {owner}. A transfer keeps the history and changes who owns the next step.</p>
        <label className="so-label" htmlFor="contact-owner">
          Team member
          <select id="contact-owner" value={member} onChange={(event) => setMember(event.target.value)} className={field}>
            {TEAM.map((item) => <option key={item.name}>{item.name}</option>)}
          </select>
        </label>
        <button type="submit" className="so-lead-btn">Transfer contact</button>
      </form>
      <section>
        <h2 className="so-contact-history">History</h2>
        <LeadTimeline events={events} />
      </section>
    </div>
  );
}

function Social({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  return (
    <div className="space-y-8">
      <Head kicker="Sales" title="Social Inbox" detail="Shared inbox. A social lead opens the same solar opportunity once a lead exists." />
      <Panel title="Waiting">
        <ul>
          <QuietRow name="Amina Cruz" detail="Facebook message about backup power. Lead is New Lead." action="Open lead" onAction={() => onOpen("opportunity", "amina")} />
        </ul>
      </Panel>
    </div>
  );
}

function Stock({ loading, kind }: { loading: boolean; kind: "products" | "inventory" }) {
  return (
    <div className="space-y-8">
      <Head kicker="Products & stock" title={kind === "products" ? "Products" : "Inventory"} detail="Inverters and batteries need serials. Panels do not. A scheduled installation warns when reserved equipment is not issued." />
      <Panel title={kind === "products" ? "Catalogue" : "On hand"} count={loading ? undefined : PRODUCTS.length}>
        {loading ? <Bones /> : (
          <ul>
            {PRODUCTS.map((row) => (
              <QuietRow key={row.name} name={row.name} detail={row.detail} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Packages({ loading }: { loading: boolean }) {
  return (
    <div className="space-y-8">
      <Head kicker="Products & stock" title="Packages" detail="Packages are what a solar quotation is built from." />
      <Panel title="Packages" count={loading ? undefined : PACKAGES.length}>
        {loading ? <Bones /> : (
          <ul>
            {PACKAGES.map((row) => (
              <QuietRow key={row.name} name={row.name} detail={row.detail} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function TeamPage({ loading }: { loading: boolean }) {
  return (
    <div className="space-y-8">
      <Head kicker="Management" title="Team" detail="Sales owns the pipeline. Field roles are project manager, engineer, technician, and installer. There is no separate technician login." />
      <Panel title="Sunline Solar" count={loading ? undefined : TEAM.length}>
        {loading ? <Bones /> : (
          <ul>
            {TEAM.map((row) => (
              <QuietRow key={row.name} name={row.name} detail={row.detail} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Reports({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  return (
    <div className="space-y-8">
      <Head kicker="Intelligence" title="Reports" detail="Shared reports. Solar stage counts below are the board, not a separate delivery report." />
      <Panel title="Pipeline">
        <ul>
          {STAGES.map((stage) => {
            const count = OPPORTUNITIES.filter((row) => row.stage === stage.id).length;
            return <QuietRow key={stage.id} name={stage.label} detail={`${count} on this desk`} action="Open" onAction={() => onOpen("pipeline")} />;
          })}
        </ul>
      </Panel>
    </div>
  );
}

function Ask({ title }: { title: string }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <div className="space-y-8">
      <Head kicker="Intelligence" title={title} detail="Ask about a solar job already on this desk. This does not call the live agent." />
      <form
        className="so-form so-form-card"
        onSubmit={(event) => {
          event.preventDefault();
          const text = question.trim();
          if (text.length < 2) return;
          setAnswer("Farai Dube is in progress. The installation is scheduled and the inverter is not issued.");
        }}
      >
        <label className="so-label">
          Question
          <input value={question} onChange={(event) => setQuestion(event.target.value)} className={field} placeholder="What needs attention on Farai Dube?" />
        </label>
        <div className="so-form-actions">
          <button type="submit" className={limeBtn}>Ask</button>
        </div>
        {answer ? <p className="text-[14px] text-sales-text-secondary" role="status">{answer}</p> : null}
      </form>
    </div>
  );
}

function Documents() {
  return (
    <div className="space-y-8">
      <Head kicker="Management" title="Documents" detail="Assessment photos, installation photos, warranties, and manuals stay on the visit or the project." />
      <Panel title="Recent">
        <ul>
          <QuietRow name="Chipo Ndlovu · completed installation" detail="Installation photograph · not a QA record" />
          <QuietRow name="Nyasha Moyo · roof" detail="Site visit photo · assessment completed" />
        </ul>
      </Panel>
    </div>
  );
}

function Billing() {
  return (
    <div className="space-y-8">
      <Head kicker="Management" title="Billing" detail="Company plan billing. Customer installation balances sit on the project, not here." />
      <Panel title="Plan">
        <ul>
          <QuietRow name="Sunline Solar" detail="Solar Installation preset · sample desk" />
        </ul>
      </Panel>
    </div>
  );
}

function Settings({ companyName }: { companyName: string }) {
  const [preset, setPreset] = useState<"SOLAR_INSTALLATION" | "GENERAL_TRADES">("SOLAR_INSTALLATION");
  return (
    <div className="space-y-8">
      <Head kicker="Management" title="Settings" detail={`${companyName}. The sales workflow preset decides whether the pipeline is the solar board and whether projects and my work appear.`} />
      <form className="so-form so-form-card" onSubmit={(event) => event.preventDefault()}>
        <fieldset>
          <legend className="so-label">Sales workflow</legend>
          <div className="so-choices">
            <button type="button" className={`so-choice ${preset === "SOLAR_INSTALLATION" ? "is-on" : ""}`} aria-pressed={preset === "SOLAR_INSTALLATION"} onClick={() => setPreset("SOLAR_INSTALLATION")}>
              Solar Installation
            </button>
            <button type="button" className={`so-choice ${preset === "GENERAL_TRADES" ? "is-on" : ""}`} aria-pressed={preset === "GENERAL_TRADES"} onClick={() => setPreset("GENERAL_TRADES")}>
              General Trades
            </button>
          </div>
        </fieldset>
        <p className="text-[14px] text-sales-text-secondary" role="status">
          {preset === "SOLAR_INSTALLATION"
            ? "Pipeline uses the ten derived solar stages. Projects and My work stay in the menu."
            : "Pipeline would return to the general trades board. Projects and My work leave the menu. This desk does not switch the shell."}
        </p>
      </form>
    </div>
  );
}

function States() {
  return (
    <div className="space-y-8">
      <Head kicker="Studio" title="Screen states" detail="Empty, error, and loading, using the same rows as the solar desk." />
      <Panel title="Empty">
        <EmptyNote title="No open projects" detail="Won deals become projects. Nothing is waiting on this view." />
      </Panel>
      <Panel title="Error">
        <div className="px-4 py-6">
          <p className="text-[15px] font-semibold" role="alert">The project could not be loaded.</p>
          <button type="button" className={`${lineBtn} mt-3`} data-state="error">Try again</button>
        </div>
      </Panel>
      <Panel title="Loading">
        <Bones />
      </Panel>
    </div>
  );
}

function SignIn({ dark, onToggleDark, onEnter }: { dark: boolean; onToggleDark: () => void; onEnter: () => void }) {
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mx-auto flex min-h-screen max-w-[420px] flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <p className="text-[13px] font-medium text-sales-text-muted">Sunline Solar</p>
        <button type="button" className={lineBtn} aria-pressed={dark} onClick={onToggleDark}>
          {dark ? <Sun size={14} aria-hidden /> : <Moon size={14} aria-hidden />}
          {dark ? "Light" : "Dark"}
        </button>
      </div>
      <h1 className="font-display text-[32px] font-semibold leading-none tracking-[-0.03em]">Sign in</h1>
      <p className="mt-2 text-[14px] text-sales-text-secondary">Solar installation desk. Any password of 4 characters opens the mock.</p>
      <form
        className="so-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const password = String(data.get("password") ?? "");
          if (password.length < 4) {
            setError("Enter a password of at least 4 characters.");
            return;
          }
          setError(null);
          onEnter();
        }}
      >
        <label className="so-label">
          Email
          <input name="email" type="email" defaultValue="tatenda@sunline.example" className={field} />
        </label>
        <label className="so-label">
          Password
          <span className="relative block">
            <input name="password" type={show ? "text" : "password"} className={`${field} pr-11`} />
            <button type="button" className="absolute right-1 top-[6px] flex h-11 w-11 items-center justify-center" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((value) => !value)}>
              {show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            </button>
          </span>
        </label>
        {error ? <p className="so-alert" role="alert">{error}</p> : null}
        <button type="submit" className={`${limeBtn} w-full`}>Enter the desk</button>
      </form>
      <p className="mt-6 text-[12px] text-sales-text-muted">Companies on this desk: {COMPANIES.map((company) => company.name).join(", ")}.</p>
    </div>
  );
}

function FormSheet({ kicker = "Solar installation", title, detail, onClose, children }: { kicker?: string; title: string; detail: string; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close form" onClick={onClose} />
      <aside className="so-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="so-sheet-scroll">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-sales-text-muted">{kicker}</p>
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

function Choice({ value, current, onPick, children }: { value: string; current: string; onPick: (value: string) => void; children: string }) {
  return (
    <button type="button" className={`so-choice ${current === value ? "is-on" : ""}`} aria-pressed={current === value} onClick={() => onPick(value)}>
      {children}
    </button>
  );
}

const ADD_SOURCES = ["Referral", "Walk-in", "Phone call", "WhatsApp", "Repeat customer", "Other"] as const;
const ADD_STAGES = [
  { value: "NEW", label: "New", hint: "Fresh enquiry — not yet a deal" },
  { value: "CONTACTED", label: "Contacted", hint: "You've already spoken" },
  { value: "QUALIFIED", label: "Qualified", hint: "Real opportunity — ready to create a deal" },
  { value: "NOT_QUALIFIED", label: "Not qualified", hint: "Closes the lead — only use if there is no deal to pursue" },
] as const;
const WALK_OUTCOMES = [
  { value: "quote_requested", label: "Send quote", hint: "Quote due today" },
  { value: "follow_up_later", label: "Follow up later", hint: "Pick a callback date" },
  { value: "still_deciding", label: "Still deciding", hint: "Warm — no rush" },
  { value: "won_on_spot", label: "Won on the spot", hint: "Closed at the desk" },
  { value: "just_browsing", label: "Just browsing", hint: "Low priority" },
] as const;

function knownContact(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return null;
  const people = [
    ...OPPORTUNITIES.map((card) => ({ id: card.id, name: card.name, phone: leadMeta(card.id).phone })),
    { id: "tendai", name: "Tendai Moyo", phone: "+263 77 881 2044" },
    { id: "chipo", name: "Chipo Ndlovu", phone: "+263 77 552 0198" },
  ];
  const found = people.find((person) => {
    const theirs = person.phone.replace(/\D/g, "");
    return theirs.endsWith(digits) || digits.endsWith(theirs.slice(-9));
  });
  if (!found) return null;
  return { name: found.name, owner: ownerName(found.id) };
}

function AddLeadSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
  const [type, setType] = useState<"lead" | "customer">("lead");
  const [name, setName] = useState("");
  const [customerType, setCustomerType] = useState("");
  const [primaryContact, setPrimaryContact] = useState("");
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState<(typeof ADD_SOURCES)[number]>("Referral");
  const [priority, setPriority] = useState<"" | "hot" | "warm" | "cold">("");
  const [stage, setStage] = useState<(typeof ADD_STAGES)[number]["value"]>("NEW");
  const [outcome, setOutcome] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [dealValue, setDealValue] = useState("");
  const [email, setEmail] = useState("");
  const [projectType, setProjectType] = useState("");
  const [budget, setBudget] = useState("");
  const [notes, setNotes] = useState("");
  const [more, setMore] = useState(false);
  const [forceNew, setForceNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const walkIn = type === "lead" && source === "Walk-in";
  const match = forceNew ? null : knownContact(phone);
  const stageHint = ADD_STAGES.find((item) => item.value === stage)?.hint;

  useEffect(() => {
    if (walkIn) return;
    if (source === "Phone call" && stage === "NEW") setStage("CONTACTED");
  }, [source, stage, walkIn]);

  function save(event: FormEvent) {
    event.preventDefault();
    if (phone.replace(/\D/g, "").length < 6) {
      setError("Enter a valid phone number.");
      return;
    }
    if (type === "customer" && name.trim().length < 2) {
      setError("Enter the customer name.");
      return;
    }
    if (type === "customer" && !customerType) {
      setError("Select whether this customer is a company or an individual.");
      return;
    }
    if (walkIn && !outcome) {
      setError("Select what happened at the desk.");
      return;
    }
    if (walkIn && outcome === "follow_up_later" && !followUp) {
      setError("Pick a follow-up date.");
      return;
    }
    if (match) return;
    setError(null);
    const who = name.trim() || "This lead";
    if (type === "customer") {
      onSaved(`${who} is filed as a customer.`);
      return;
    }
    if (walkIn) onSaved(`${who} is logged as a walk-in.`);
    else if (stage === "NOT_QUALIFIED") onSaved(`${who} is closed as not qualified.`);
    else onSaved(`${who} is added. The stage is ${ADD_STAGES.find((item) => item.value === stage)?.label}.`);
  }

  return (
    <FormSheet
      kicker={type === "lead" ? "Customer Hub" : "Company / Customers"}
      title={type === "lead" ? "Add lead" : "Add customer"}
      detail={type === "lead" ? "Capture someone and start working them." : "File someone you've already done business with."}
      onClose={onClose}
    >
      <form className="so-form" onSubmit={save}>
        <div className="so-add-types">
          <button type="button" className={`so-add-type ${type === "lead" ? "is-on" : ""}`} aria-pressed={type === "lead"} onClick={() => setType("lead")}>
            <span>New lead</span>
            <span>Enters the pipeline.</span>
          </button>
          <button type="button" className={`so-add-type ${type === "customer" ? "is-on" : ""}`} aria-pressed={type === "customer"} onClick={() => setType("customer")}>
            <span>Existing customer</span>
            <span>Files to Customers.</span>
          </button>
        </div>
        <label className="so-label">
          {type === "lead" ? "Name" : "Customer name"}
          <input value={name} onChange={(event) => setName(event.target.value)} className={field} placeholder={type === "lead" ? "e.g. Tendai Moyo" : "e.g. Moyo Residence"} autoFocus />
        </label>
        {type === "customer" ? (
          <>
            <div className="so-add-pair">
              <label className="so-label">
                Customer type
                <select value={customerType} onChange={(event) => setCustomerType(event.target.value)} className={field}>
                  <option value="">Select…</option>
                  <option value="company">Company</option>
                  <option value="individual">Individual</option>
                </select>
              </label>
              <label className="so-label">
                Location
                <input value={location} onChange={(event) => setLocation(event.target.value)} className={field} placeholder="e.g. Harare" />
              </label>
            </div>
            {customerType === "company" ? (
              <label className="so-label">
                Primary contact
                <input value={primaryContact} onChange={(event) => setPrimaryContact(event.target.value)} className={field} placeholder="e.g. Tendai Moyo" />
              </label>
            ) : null}
            <label className="so-label">
              Industry / category
              <input value={industry} onChange={(event) => setIndustry(event.target.value)} className={field} placeholder="optional — e.g. Residential Solar" />
            </label>
          </>
        ) : null}
        <label className="so-label">
          Phone <span className="so-req">*</span>
          <input value={phone} onChange={(event) => { setPhone(event.target.value); setForceNew(false); }} className={field} inputMode="tel" placeholder="0772 123 456" />
        </label>
        {match ? (
          <div className="so-add-dupe" role="status">
            <p>Already in your Customer Hub as <b>{match.name}</b> · owned by {match.owner}</p>
            <div className="so-form-actions">
              <button type="button" className={lineBtn} onClick={() => setForceNew(true)}>Add anyway</button>
              <button type="button" className={lineBtn} onClick={onClose}>Cancel</button>
            </div>
          </div>
        ) : null}
        {forceNew && knownContact(phone) ? <p className="so-hint">Adding as a new job under the existing contact.</p> : null}
        <label className="so-label">
          Source
          <select value={source} onChange={(event) => setSource(event.target.value as (typeof ADD_SOURCES)[number])} className={field}>
            {ADD_SOURCES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        {walkIn ? (
          <fieldset>
            <legend className="so-label">What happened? <span className="so-req">*</span></legend>
            <div className="so-add-outcomes">
              {WALK_OUTCOMES.map((item) => (
                <button key={item.value} type="button" className={`so-add-type ${outcome === item.value ? "is-on" : ""}`} aria-pressed={outcome === item.value} onClick={() => setOutcome(item.value)}>
                  <span>{item.label}</span>
                  <span>{item.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}
        {walkIn && outcome === "follow_up_later" ? (
          <label className="so-label">
            Follow-up date <span className="so-req">*</span>
            <input type="date" value={followUp} onChange={(event) => setFollowUp(event.target.value)} className={field} />
          </label>
        ) : null}
        {walkIn && outcome === "won_on_spot" ? (
          <label className="so-label">
            Deal value
            <input value={dealValue} onChange={(event) => setDealValue(event.target.value)} className={field} inputMode="decimal" placeholder="optional — e.g. 4500" />
          </label>
        ) : null}
        {walkIn ? (
          <label className="so-label">
            Notes
            <input value={notes} onChange={(event) => setNotes(event.target.value)} className={field} placeholder="What did they ask for?" />
          </label>
        ) : null}
        {type === "lead" && !walkIn ? (
          <fieldset>
            <legend className="so-label">Priority <span className="so-hint">optional</span></legend>
            <div className="so-choices">
              {([["hot", "Hot"], ["warm", "Warm"], ["cold", "Cold"]] as const).map(([value, label]) => (
                <Choice key={value} value={value} current={priority} onPick={(next) => setPriority((current) => current === next ? "" : next as typeof priority)}>{label}</Choice>
              ))}
            </div>
            <span className="so-hint">How urgently you want to work this lead. Leave blank if you are not sure yet.</span>
          </fieldset>
        ) : null}
        {type === "lead" && !walkIn ? (
          <label className="so-label">
            Where are you with them?
            <select value={stage} onChange={(event) => setStage(event.target.value as (typeof ADD_STAGES)[number]["value"])} className={field}>
              {ADD_STAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <span className="so-hint">{stageHint}</span>
            {stage === "NOT_QUALIFIED" ? <span className="so-alert">This closes the lead immediately — do not use for a new referral you plan to work.</span> : null}
          </label>
        ) : null}
        <button type="button" className="so-add-more" aria-expanded={more} onClick={() => setMore((value) => !value)}>
          <ChevronDown size={15} aria-hidden className={more ? "rotate-180" : ""} /> More details
        </button>
        {more ? (
          <>
            <label className="so-label">
              Email
              <input value={email} onChange={(event) => setEmail(event.target.value)} className={field} inputMode="email" placeholder="optional" />
            </label>
            <div className="so-add-pair">
              <label className="so-label">
                Project type
                <input value={projectType} onChange={(event) => setProjectType(event.target.value)} className={field} placeholder="e.g. Solar install" />
              </label>
              <label className="so-label">
                Budget
                <input value={budget} onChange={(event) => setBudget(event.target.value)} className={field} placeholder="e.g. $4,000" />
              </label>
            </div>
            {!walkIn ? (
              <label className="so-label">
                Notes
                <input value={notes} onChange={(event) => setNotes(event.target.value)} className={field} placeholder="One line of context" />
              </label>
            ) : null}
          </>
        ) : null}
        {type === "lead" ? (
          <p className="so-add-own"><Check size={15} aria-hidden /> Assigned to you — you added it, so it's yours.</p>
        ) : null}
        {error ? <p className="so-alert" role="alert">{error}</p> : null}
        <button type="submit" className="so-lead-btn" disabled={Boolean(match)}>
          {walkIn ? "Save walk-in" : type === "lead" ? "Add lead" : "Save customer"}
        </button>
      </form>
    </FormSheet>
  );
}

function CreateForm({ kind, onClose, onSaved }: { kind: "lead" | "quote" | "project"; onClose: () => void; onSaved: (message: string) => void }) {
  if (kind === "lead") return <AddLeadSheet onClose={onClose} onSaved={onSaved} />;
  return <DeskCreate kind={kind} onClose={onClose} onSaved={onSaved} />;
}

function DeskCreate({ kind, onClose, onSaved }: { kind: "quote" | "project"; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [system, setSystem] = useState("Home backup 5 kW");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  function save(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError("Enter a name.");
      return;
    }
    setError(null);
    if (kind === "quote") {
      onSaved(`${name.trim()} has a draft quotation. Saving a draft sets Proposal Prepared.`);
      return;
    }
    onSaved(`${name.trim()} is noted. A project usually starts when the deal is won.`);
  }

  const title = kind === "quote" ? "New quotation" : "New project";
  const detail = kind === "quote"
    ? "A draft sets Proposal Prepared. Sending it sets Quote Sent."
    : "A won deal is the usual way a project starts.";

  return (
    <FormSheet title={title} detail={detail} onClose={onClose}>
      <form className="so-form" onSubmit={save}>
        <label className="so-label">
          Customer
          <input value={name} onChange={(event) => setName(event.target.value)} className={field} autoFocus />
        </label>
        {kind === "quote" ? (
          <>
            <label className="so-label">
              System
              <input value={system} onChange={(event) => setSystem(event.target.value)} className={field} />
            </label>
            <label className="so-label">
              Amount
              <span className="so-hint">US dollars. Leave blank if the price is not ready.</span>
              <input value={amount} onChange={(event) => setAmount(event.target.value)} className={field} inputMode="decimal" placeholder="4800" />
            </label>
          </>
        ) : null}
        {kind === "project" ? (
          <label className="so-label">
            Address
            <input value={address} onChange={(event) => setAddress(event.target.value)} className={field} />
          </label>
        ) : null}
        {error ? <p className="so-alert" role="alert">{error}</p> : null}
        <div className="so-form-actions">
          <button type="submit" className={limeBtn}>{kind === "quote" ? "Save draft" : "Note project"}</button>
          <button type="button" className={lineBtn} onClick={onClose}>Close</button>
        </div>
      </form>
    </FormSheet>
  );
}

function Register({
  kicker,
  title,
  detail,
  create,
  kind = "lead",
  startAdding,
  loading,
  rows,
}: {
  kicker: string;
  title: string;
  detail: string;
  create?: string;
  kind?: "lead" | "quote" | "project";
  startAdding?: boolean;
  loading: boolean;
  rows: Array<{ name: string; meta: string; detail: string; mark: "overdue" | "today" | "waiting"; action: string; onAction: () => void }>;
}) {
  const [adding, setAdding] = useState(Boolean(startAdding));
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <Head kicker={kicker} title={title} detail={detail} action={adding ? undefined : create} onAction={create ? () => { setAdding(true); setSaved(null); } : undefined} />
      {adding ? <CreateForm kind={kind} onClose={() => setAdding(false)} onSaved={(message) => { setSaved(message); setAdding(false); }} /> : null}
      {saved ? <p className="text-[14px] text-sales-text-secondary" role="status">{saved}</p> : null}
      <Panel title="Register" count={loading ? undefined : rows.length}>
        {loading ? <Bones /> : rows.length === 0 ? <EmptyNote title="Nothing waiting" detail="When a solar job needs a decision, it shows up here." /> : (
          <ul>
            {rows.map((row) => (
              <WorkRow key={row.name} name={row.name} meta={row.meta} detail={row.detail} mark={row.mark} action={row.action} onAction={row.onAction} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
