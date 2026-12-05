"use client";

import { Bones, Head } from "../solar-ui/primitives";
import { ACTIVITY_LABELS, CLIENT_LABELS, dayLabel, greeting, money, shortDay, SOURCE_LABELS, SOURCES } from "./labels";
import { dealAttention, finance } from "./rules";
import { TODAY, type Deal, type Source } from "./types";
import { useView } from "./ui";
import type { Screen } from "./nav";

const THIS = "2026-12";
const LAST = "2026-11";

export function Dashboard({ loading, onOpen }: { loading: boolean; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const { user, ws, leads, deals, activities, clients } = view;
  if (!user) return null;
  const month = (iso: string, key: string) => iso.slice(0, 7) === key;
  const openDeals = deals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost");
  const won = deals.filter((deal) => deal.stage === "won");
  const pipeline = openDeals.reduce((sum, deal) => sum + finance(deal, ws.payments).tcv, 0);
  const wonThis = won.filter((deal) => month(deal.wonAt, THIS));
  const wonLast = won.filter((deal) => month(deal.wonAt, LAST));
  const wonValue = (rows: Deal[]) => rows.reduce((sum, deal) => sum + (finance(deal, ws.payments).contracted ?? finance(deal, ws.payments).tcv), 0);
  const mrr = won.reduce((sum, deal) => sum + finance(deal, ws.payments).mrr, 0);
  const projectWon = wonThis.reduce((sum, deal) => sum + finance(deal, ws.payments).oneOff, 0);
  const recurringWon = wonThis.reduce((sum, deal) => {
    const figures = finance(deal, ws.payments);
    return sum + (figures.mrr > 0 ? figures.contracted ?? figures.tcv : 0);
  }, 0);
  const overdue = activities.filter((activity) => activity.status === "pending" && activity.due && activity.due < TODAY && activity.ownerId === user.id);
  const today = activities.filter((activity) => activity.ownerId === user.id && activity.status === "pending" && activity.due === TODAY);
  const day = [...overdue, ...today.filter((activity) => !overdue.some((row) => row.id === activity.id))];
  const attention = openDeals.flatMap((deal) => {
    const notes = dealAttention(deal, ws);
    if (notes.length === 0) return [];
    return [{ deal, notes: notes.map((note) => note.text), overdue: notes.some((note) => note.tone === "overdue") }];
  }).slice(0, 5);
  const team = user.role === "salesperson" || user.role === "account" ? ws.users.filter((person) => person.id === user.id) : ws.users.filter((person) => person.role === "salesperson" || person.role === "manager");
  const sources = SOURCES.map((source) => ({ source, count: leads.filter((lead) => lead.source === source).length })).filter((row) => row.count > 0);
  const stages = (["discovery", "solution", "proposal", "review", "negotiation", "contract"] as const).flatMap((stage) => {
    const rows = openDeals.filter((deal) => deal.stage === stage);
    if (rows.length === 0) return [];
    return [{ stage, count: rows.length, value: rows.reduce((sum, deal) => sum + finance(deal, ws.payments).tcv, 0) }];
  });
  const mine = personStats(user.id, ws);

  return (
    <div className="space-y-4">
      <Head
        kicker={dayLabel(TODAY)}
        title={greeting(user.name)}
        detail={overdue.length ? `${overdue.length} follow-up${overdue.length === 1 ? "" : "s"} overdue. ${openDeals.length} open deal${openDeals.length === 1 ? "" : "s"} on your desk.` : `${openDeals.length} open deal${openDeals.length === 1 ? "" : "s"}. Nothing is overdue.`}
        action={user.role === "account" ? undefined : "New lead"}
        onAction={() => onOpen("leads", "new")}
      />
      {loading ? <Bones /> : (
        <>
          <section className="mk-panel">
            <h2>Today</h2>
            {day.length === 0 ? <p className="mk-next-when">Nothing scheduled for you today.</p> : day.map((activity) => {
              const late = activity.due < TODAY;
              return (
                <button key={activity.id} type="button" className="mk-line" onClick={() => onOpen(recordScreen(activity.recordKind), activity.recordId)}>
                  <span>
                    <span className="mk-line-name">{activity.title}</span>
                    <span className="mk-line-meta">{[ACTIVITY_LABELS[activity.type], activity.start || shortDay(activity.due)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className={late ? "mk-card-when is-over" : "mk-card-when"}>{late ? "Overdue" : "Today"}</span>
                </button>
              );
            })}
          </section>

          <div className="mk-metrics">
            <Metric label="Pipeline" value={money(pipeline)} hint="Estimated. Not contracted." onClick={() => onOpen("deals")} />
            <Metric label="Won this month" value={money(wonValue(wonThis))} hint={moneyMove(wonValue(wonThis), wonValue(wonLast))} onClick={() => onOpen("deals")} />
            <Metric label="MRR" value={money(mrr)} hint="From won work" onClick={() => onOpen("clients")} />
            <Metric label="Overdue" value={String(overdue.length)} hint="Follow-ups past the date" onClick={() => onOpen("activities")} />
          </div>

          <div className="mk-dash">
            <div className="mk-dash-main">
              <section className="mk-panel">
                <h2>Needs a move</h2>
                {attention.length === 0 ? <p className="mk-next-when">No stalled deals.</p> : attention.map(({ deal, notes, overdue: late }) => (
                  <button key={deal.id} type="button" className="mk-line" onClick={() => onOpen("deal", deal.id)}>
                    <span>
                      <span className="mk-line-name">{deal.name}</span>
                      <span className="mk-line-meta">{[ws.settings.dealLabels[deal.stage], ...notes.slice(0, 2)].join(" · ")}</span>
                    </span>
                    {late ? <span className="mk-card-when is-over">Overdue</span> : null}
                  </button>
                ))}
              </section>
              <section className="mk-panel">
                <h2>Pipeline</h2>
                {stages.length === 0 ? <p className="mk-next-when">No open deals.</p> : stages.map((row) => (
                  <button key={row.stage} type="button" className="mk-line" onClick={() => onOpen("deals", row.stage)}>
                    <span>
                      <span className="mk-line-name">{ws.settings.dealLabels[row.stage]}</span>
                      <span className="mk-line-meta">{row.count} {row.count === 1 ? "deal" : "deals"}</span>
                    </span>
                    <span className="mk-line-money">{money(row.value)}</span>
                  </button>
                ))}
              </section>
            </div>
            <div className="mk-dash-side">
              <section className="mk-panel">
                <h2>This month</h2>
                <dl className="mk-facts">
                  {projectWon > 0 ? <div><dt>Project revenue</dt><dd>{money(projectWon)}</dd></div> : null}
                  {recurringWon > 0 ? <div><dt>Recurring contracted</dt><dd>{money(recurringWon)}</dd></div> : null}
                  <div><dt>Open pipeline</dt><dd>{money(pipeline)}</dd></div>
                </dl>
                <p className="mk-log-aside">Pipeline is estimated. Won revenue is the contracted figure.</p>
              </section>
              <section className="mk-panel">
                <h2>Where leads come from</h2>
                {sources.length === 0 ? <p className="mk-next-when">No leads yet.</p> : sources.map((row) => (
                  <button key={row.source} type="button" className="mk-line" onClick={() => onOpen("leads")}>
                    <span className="mk-line-name">{SOURCE_LABELS[row.source as Source]}</span>
                    <span className="mk-line-money">{row.count}</span>
                  </button>
                ))}
              </section>
              {user.role === "account" ? (
                <section className="mk-panel">
                  <h2>Clients</h2>
                  {clients.length === 0 ? <p className="mk-next-when">No clients on your desk.</p> : clients.map((client) => (
                    <button key={client.id} type="button" className="mk-line" onClick={() => onOpen("client", client.id)}>
                      <span>
                        <span className="mk-line-name">{ws.companies.find((company) => company.id === client.companyId)?.name ?? "Client"}</span>
                        <span className="mk-line-meta">{CLIENT_LABELS[client.status]} · acquired {dayLabel(client.acquiredAt)}</span>
                      </span>
                    </button>
                  ))}
                </section>
              ) : team.length === 1 ? (
                <section className="mk-panel">
                  <h2>My results</h2>
                  <dl className="mk-facts">
                    <div><dt>Leads</dt><dd>{mine.leads}</dd></div>
                    <div><dt>Qualified</dt><dd>{mine.qualified}</dd></div>
                    <div><dt>Open deals</dt><dd>{mine.open}</dd></div>
                    <div><dt>Won</dt><dd>{mine.won}</dd></div>
                    <div><dt>Won revenue</dt><dd>{money(mine.revenue)}</dd></div>
                    <div><dt>Conversion</dt><dd>{mine.rate}%</dd></div>
                  </dl>
                </section>
              ) : (
                <section className="mk-panel">
                  <h2>Team</h2>
                  <ul className="mk-stack">
                    {team.map((person) => {
                      const row = personStats(person.id, ws);
                      return (
                        <li key={person.id}>
                          <div className="mk-card">
                            <span className="mk-card-top">
                              <span className="mk-card-who">
                                <span className="mk-card-co">{person.name}</span>
                                <span className="mk-card-person">{row.leads} leads · {row.open} open</span>
                              </span>
                              <span className="mk-card-money">{money(row.revenue)}</span>
                            </span>
                            <span className="mk-card-foot">
                              <span className="mk-card-when">{row.won} won</span>
                              <span className="mk-card-what">{row.rate}% conversion</span>
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border">
                    <table className="mk-table">
                      <thead>
                        <tr>
                          <th>Person</th>
                          <th>Leads</th>
                          <th>Open</th>
                          <th>Won</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.map((person) => {
                          const row = personStats(person.id, ws);
                          return (
                            <tr key={person.id}>
                              <td>{person.name}</td>
                              <td>{row.leads}</td>
                              <td>{row.open}</td>
                              <td>{row.won}</td>
                              <td className="tabular-nums">{money(row.revenue)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function recordScreen(kind: string): Screen {
  if (kind === "lead") return "lead";
  if (kind === "deal") return "deal";
  if (kind === "client") return "client";
  return "company";
}

function personStats(id: string, ws: ReturnType<typeof useView>["ws"]) {
  const ownedLeads = ws.leads.filter((lead) => lead.ownerId === id);
  const ownedDeals = ws.deals.filter((deal) => deal.ownerId === id);
  const wonDeals = ownedDeals.filter((deal) => deal.stage === "won");
  const qualified = ownedLeads.filter((lead) => lead.stage === "qualified" || lead.stage === "converted").length;
  const rate = ownedLeads.length ? Math.round((ownedLeads.filter((lead) => lead.stage === "converted").length / ownedLeads.length) * 100) : 0;
  return {
    leads: ownedLeads.length,
    qualified,
    open: ownedDeals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost").length,
    won: wonDeals.length,
    revenue: wonDeals.reduce((sum, deal) => sum + (finance(deal, ws.payments).contracted ?? 0), 0),
    rate,
  };
}

function Metric({ label, value, hint, onClick }: { label: string; value: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" className="mk-metric" onClick={onClick}>
      <em>{label}</em>
      <strong>{value}</strong>
      <span className="mt-1 block text-[12px] text-sales-text-secondary">{hint}</span>
    </button>
  );
}

function moneyMove(current: number, previous: number) {
  const diff = current - previous;
  if (diff === 0) return "Same as last month";
  return `${diff > 0 ? "+" : "−"}${money(Math.abs(diff))} vs last month`;
}
