"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { Head } from "../solar-ui/primitives";
import { CLIENT_LABELS, dayLabel, money, ONBOARD_LABELS } from "./labels";
import type { Screen } from "./nav";
import { finance, companyName } from "./rules";
import type { Company, Contact, Onboarding, OnboardingStage } from "./types";
import { Empty, Field, field, inkBtn, limeBtn, lineBtn, Sheet, useView, who } from "./ui";

type CompanyQueue = "all" | "deal" | "client" | "lead";

export function Companies({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [q, setQ] = useState("");
  const [queue, setQueue] = useState<CompanyQueue>("all");
  const [industry, setIndustry] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState<"name" | "value">("name");
  const profiles = useMemo(() => view.companies.map((company) => companyProfile(company, view)), [view]);
  const industries = useMemo(() => [...new Set(profiles.map((row) => row.company.industry).filter(Boolean))].sort(), [profiles]);
  const narrowed = profiles.filter((row) => {
    const blob = `${row.company.name} ${row.company.industry} ${row.company.location}`.toLowerCase();
    if (q && !blob.includes(q.toLowerCase())) return false;
    if (industry && row.company.industry !== industry) return false;
    return true;
  });
  const counts = {
    all: narrowed.length,
    deal: narrowed.filter((row) => row.open.length > 0).length,
    client: narrowed.filter((row) => row.client).length,
    lead: narrowed.filter((row) => inCompanyQueue(row, "lead")).length,
  };
  const rows = narrowed.filter((row) => inCompanyQueue(row, queue)).sort((a, b) => {
    if (sort === "value" && b.openValue !== a.openValue) return b.openValue - a.openValue;
    return a.company.name.localeCompare(b.company.name);
  });
  const openValue = rows.reduce((sum, row) => sum + row.openValue, 0);
  const queues: { id: CompanyQueue; label: string }[] = [
    { id: "all", label: "All" },
    { id: "deal", label: "Open deal" },
    { id: "client", label: "Client" },
    { id: "lead", label: "Lead only" },
  ];

  return (
    <div className="space-y-4">
      <Head kicker="Accounts" title="Companies" detail="All is every business on your desk. Open deal and Client separate the ones you are selling from the ones you already serve." action="New company" onAction={() => onOpen("companies", "new")} />
      <div className="mk-views" role="toolbar" aria-label="Company views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => setQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{rows.length}</b> {rows.length === 1 ? "company" : "companies"}</span>
        {openValue > 0 ? <span><b>{money(openValue)}</b> open</span> : null}
      </p>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search name, industry, or place" aria-label="Search companies" />
        <button type="button" className={filtersOpen || industry ? inkBtn : lineBtn} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
          {industry ? "Filters 1" : "Filters"}
        </button>
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "name" | "value")}>
            <option value="name">Name</option>
            <option value="value">Open value</option>
          </select>
        </label>
      </div>
      {filtersOpen ? (
        <div className="mk-filters is-short">
          <select className={field} value={industry} aria-label="Industry" onChange={(event) => setIndustry(event.target.value)}>
            <option value="">All industries</option>
            {industries.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          {industry ? <button type="button" className={lineBtn} onClick={() => setIndustry("")}>Clear filters</button> : null}
        </div>
      ) : null}
      {view.companies.length === 0 ? (
        <Empty title="No companies yet." detail="Add the first business, or create one from a lead." action="New company" onAction={() => onOpen("companies", "new")} />
      ) : rows.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search and filters." action="Show all companies" onAction={() => { setQueue("all"); setQ(""); setIndustry(""); }} />
      ) : (
        <>
          <ul className="mk-stack">
            {rows.map((row) => (
              <li key={row.company.id}><CompanyCard row={row} onOpen={() => onOpen("company", row.company.id)} /></li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "name"} onClick={() => setSort("name")}>Company</button></th>
                  <th>Status</th>
                  <th>Industry</th>
                  <th>People</th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "value"} onClick={() => setSort("value")}>Open</button></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.company.id} className="mk-row" onClick={() => onOpen("company", row.company.id)}>
                    <td data-label="Company">
                      <span className="mk-lead">
                        <strong>{row.company.name}</strong>
                        <span>{[row.company.location, row.person].filter(Boolean).join(" · ") || "No location"}</span>
                      </span>
                    </td>
                    <td data-label="Status"><span className={row.tone}>{row.status}</span></td>
                    <td data-label="Industry">{row.company.industry || "—"}</td>
                    <td data-label="People">{row.contacts.length || "—"}</td>
                    <td data-label="Open" className="tabular-nums">{row.openValue > 0 ? money(row.openValue) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {focus === "new" ? <CompanyForm onClose={() => onOpen("companies")} /> : null}
    </div>
  );
}

function CompanyCard({ row, onOpen }: { row: CompanyProfile; onOpen: () => void }) {
  const figure = row.openValue > 0 ? money(row.openValue) : row.mrr > 0 ? `${money(row.mrr)} / mo` : null;
  return (
    <button type="button" className="mk-card" onClick={onOpen}>
      <span className="mk-card-top">
        <span className="mk-card-who">
          <span className="mk-card-co">{row.company.name}</span>
          <span className="mk-card-person">{row.company.location || row.company.industry || "No location"}</span>
        </span>
        {figure ? <span className="mk-card-money">{figure}</span> : null}
      </span>
      <span className="mk-card-meta">
        <span className={row.tone}>{row.status}</span>
        {row.company.industry ? <span>{row.company.industry}</span> : null}
        {row.contacts.length > 0 ? <span>{row.contacts.length === 1 ? "1 person" : `${row.contacts.length} people`}</span> : null}
      </span>
      <span className="mk-card-foot">
        <span className="mk-card-when">{row.person || "No contact"}</span>
      </span>
    </button>
  );
}

type CompanyProfile = ReturnType<typeof companyProfile>;

function companyProfile(company: Company, view: ReturnType<typeof useView>) {
  const leads = view.leads.filter((lead) => lead.companyId === company.id);
  const deals = view.deals.filter((deal) => deal.companyId === company.id);
  const contacts = view.contacts.filter((contact) => contact.companyId === company.id);
  const client = view.clients.find((row) => row.companyId === company.id);
  const open = deals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost");
  const openValue = open.reduce((sum, deal) => sum + finance(deal, view.ws.payments).tcv, 0);
  const mrr = deals.filter((deal) => deal.stage === "won").reduce((sum, deal) => sum + finance(deal, view.ws.payments).mrr, 0);
  const person = (contacts.find((contact) => contact.decisionMaker) ?? contacts[0])?.name ?? "";
  const status = client ? "Client" : open.length > 0 ? "Open deal" : leads.length > 0 ? "Lead" : "On file";
  const tone = client ? "mk-stage is-done" : open.length > 0 ? "mk-stage is-ready" : "mk-stage";
  return { company, leads, deals, contacts, client, open, openValue, mrr, person, status, tone };
}

function inCompanyQueue(row: CompanyProfile, queue: CompanyQueue) {
  if (queue === "deal") return row.open.length > 0;
  if (queue === "client") return Boolean(row.client);
  if (queue === "lead") return row.leads.length > 0 && !row.client && row.deals.length === 0;
  return true;
}

export function CompanyRecord({ id, onOpen }: { id: string; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const company = view.companies.find((row) => row.id === id);
  if (!company) return <Empty title="Company not on your desk." detail="It belongs to another record set." action="Back" onAction={() => onOpen("companies")} />;
  const row = companyProfile(company, view);
  const contracted = row.deals.filter((deal) => deal.stage === "won").reduce((sum, deal) => sum + (finance(deal, view.ws.payments).contracted ?? 0), 0);
  const focusDeal = [...row.open].sort((a, b) => finance(b, view.ws.payments).tcv - finance(a, view.ws.payments).tcv)[0];
  const focusLead = row.leads.find((lead) => lead.stage !== "converted" && lead.stage !== "disqualified");
  const website = company.website ? (company.website.startsWith("http") ? company.website : `https://${company.website}`) : "";
  const size = company.size ? (/^\d+$/.test(company.size) ? `${company.size} people` : company.size) : "";

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={() => onOpen("companies")}>Companies</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{[company.industry, company.location].filter(Boolean).join(" · ") || "Company"}</p>
          <h1 className="mk-rec-title">{company.name}</h1>
          <p className="mk-rec-sub">{[row.person || "No contact", size].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="mk-rec-actions">
          {focusDeal ? <button type="button" className={limeBtn} onClick={() => onOpen("deal", focusDeal.id)}>Open deal</button> : null}
          {!focusDeal && row.client ? <button type="button" className={limeBtn} onClick={() => onOpen("client", row.client?.id)}>Open client</button> : null}
          {!focusDeal && !row.client && focusLead ? <button type="button" className={limeBtn} onClick={() => onOpen("lead", focusLead.id)}>Open lead</button> : null}
        </div>
      </header>
      <div className="mk-rec-grid">
        <aside className="mk-next">
          <h2>Account</h2>
          {row.openValue > 0 ? (
            <>
              <p className="mk-money">{money(row.openValue)}</p>
              <p className="mk-next-when">{row.open.length === 1 ? "One open deal" : `${row.open.length} open deals`}</p>
            </>
          ) : row.mrr > 0 ? (
            <>
              <p className="mk-money">{money(row.mrr)}</p>
              <p className="mk-next-when">Each month from won work</p>
            </>
          ) : (
            <p className="mk-next-title">{row.status}</p>
          )}
          <dl className="mk-facts mt-3">
            <div><dt>Status</dt><dd>{row.status}</dd></div>
            {row.client ? <div><dt>Client</dt><dd>{CLIENT_LABELS[row.client.status]}</dd></div> : null}
            {row.mrr > 0 && row.openValue > 0 ? <div><dt>Monthly</dt><dd>{money(row.mrr)}</dd></div> : null}
            {contracted > 0 ? <div><dt>Contracted</dt><dd>{money(contracted)}</dd></div> : null}
            <div><dt>People</dt><dd>{row.contacts.length || "None"}</dd></div>
          </dl>
        </aside>
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Business</h2>
            <dl className="mk-facts">
              <div><dt>Industry</dt><dd>{company.industry || "—"}</dd></div>
              <div><dt>Location</dt><dd>{company.location || "—"}</dd></div>
              <div><dt>Size</dt><dd>{size || "—"}</dd></div>
              <div><dt>Website</dt><dd>{website ? <a href={website} target="_blank" rel="noreferrer">{company.website}</a> : "—"}</dd></div>
            </dl>
            {company.description ? <p className="mk-note">{company.description}</p> : null}
          </section>
          <section className="mk-panel">
            <h2>People</h2>
            {row.contacts.length === 0 ? <p className="mk-next-when">No contacts yet.</p> : row.contacts.map((contact) => (
              <button key={contact.id} type="button" className="mk-line" onClick={() => onOpen("contact", contact.id)}>
                <span>
                  <span className="mk-line-name">{contact.name}</span>
                  <span className="mk-line-meta">{[contact.title, contact.decisionMaker ? "Decision maker" : "", contact.finance ? "Finance" : ""].filter(Boolean).join(" · ") || contact.email || "Contact"}</span>
                </span>
              </button>
            ))}
          </section>
          <section className="mk-panel">
            <h2>Deals</h2>
            {row.deals.length === 0 ? <p className="mk-next-when">No deals yet.</p> : row.deals.map((deal) => {
              const priced = finance(deal, view.ws.payments);
              return (
                <button key={deal.id} type="button" className="mk-line" onClick={() => onOpen("deal", deal.id)}>
                  <span>
                    <span className="mk-line-name">{deal.name}</span>
                    <span className="mk-line-meta">{view.ws.settings.dealLabels[deal.stage]}{priced.mrr > 0 ? ` · ${money(priced.mrr)} / month` : ""}</span>
                  </span>
                  <span className="mk-line-money">{money(priced.tcv)}</span>
                </button>
              );
            })}
          </section>
          <section className="mk-panel">
            <h2>Leads</h2>
            {row.leads.length === 0 ? <p className="mk-next-when">No leads yet.</p> : row.leads.map((lead) => (
              <button key={lead.id} type="button" className="mk-line" onClick={() => onOpen("lead", lead.id)}>
                <span>
                  <span className="mk-line-name">{lead.name}</span>
                  <span className="mk-line-meta">{view.ws.settings.leadLabels[lead.stage]}</span>
                </span>
              </button>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

function CompanyForm({ onClose }: { onClose: () => void }) {
  const view = useView();
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("Harare");
  const [website, setWebsite] = useState("");
  return (
    <Sheet title="New company" onClose={onClose}>
      <Field label="Name"><input className={field} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Industry"><input className={field} value={industry} onChange={(event) => setIndustry(event.target.value)} /></Field>
      <Field label="Location"><input className={field} value={location} onChange={(event) => setLocation(event.target.value)} /></Field>
      <Field label="Website"><input className={field} value={website} onChange={(event) => setWebsite(event.target.value)} /></Field>
      <button type="button" className={limeBtn} onClick={() => view.run({ type: "createCompany", input: { name, industry, website, size: "", location, description: "" } })}>Add company</button>
    </Sheet>
  );
}

type ContactQueue = "all" | "decision" | "finance" | "missing";

export function Contacts({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [q, setQ] = useState("");
  const [queue, setQueue] = useState<ContactQueue>("all");
  const [sort, setSort] = useState<"name" | "company">("name");
  const profiles = view.contacts.map((contact) => contactProfile(contact, view));
  const narrowed = profiles.filter((row) => {
    const blob = `${row.contact.name} ${row.contact.title} ${row.contact.email} ${row.contact.phone} ${row.company}`.toLowerCase();
    return !q || blob.includes(q.toLowerCase());
  });
  const counts = {
    all: narrowed.length,
    decision: narrowed.filter((row) => row.contact.decisionMaker).length,
    finance: narrowed.filter((row) => row.contact.finance).length,
    missing: narrowed.filter((row) => !row.contact.email).length,
  };
  const rows = narrowed.filter((row) => inContactQueue(row, queue)).sort((a, b) => {
    if (sort === "company" && a.company !== b.company) return a.company.localeCompare(b.company);
    return a.contact.name.localeCompare(b.contact.name);
  });
  const queues: { id: ContactQueue; label: string }[] = [
    { id: "all", label: "All" },
    { id: "decision", label: "Decision maker" },
    { id: "finance", label: "Finance" },
    { id: "missing", label: "No email" },
  ];

  return (
    <div className="space-y-4">
      <Head kicker="People" title="Contacts" detail="All is everyone on your desk. Decision maker and Finance are the people who can say yes or pay." action="New contact" onAction={() => onOpen("contacts", "new")} />
      <div className="mk-views" role="toolbar" aria-label="Contact views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => setQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum"><span><b>{rows.length}</b> {rows.length === 1 ? "person" : "people"}</span></p>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search name, company, or email" aria-label="Search contacts" />
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "name" | "company")}>
            <option value="name">Name</option>
            <option value="company">Company</option>
          </select>
        </label>
      </div>
      {view.contacts.length === 0 ? (
        <Empty title="No contacts yet." detail="Add a person to a company, or create one from a lead." action="New contact" onAction={() => onOpen("contacts", "new")} />
      ) : rows.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search." action="Show all contacts" onAction={() => { setQueue("all"); setQ(""); }} />
      ) : (
        <>
          <ul className="mk-stack">
            {rows.map((row) => (
              <li key={row.contact.id}><ContactCard row={row} onOpen={() => onOpen("contact", row.contact.id)} /></li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "name"} onClick={() => setSort("name")}>Person</button></th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "company"} onClick={() => setSort("company")}>Company</button></th>
                  <th>Role</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.contact.id} className="mk-row" onClick={() => onOpen("contact", row.contact.id)}>
                    <td data-label="Person">
                      <span className="mk-lead">
                        <strong>{row.contact.name}</strong>
                        <span>{row.contact.title || "No title"}</span>
                      </span>
                    </td>
                    <td data-label="Company">{row.company}</td>
                    <td data-label="Role"><span className={row.tone}>{row.role}</span></td>
                    <td data-label="Email">{row.contact.email || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {focus === "new" ? <ContactForm onClose={() => onOpen("contacts")} /> : null}
    </div>
  );
}

function ContactCard({ row, onOpen }: { row: ContactProfile; onOpen: () => void }) {
  return (
    <button type="button" className="mk-card" onClick={onOpen}>
      <span className="mk-card-top">
        <span className="mk-card-who">
          <span className="mk-card-co">{row.contact.name}</span>
          <span className="mk-card-person">{row.contact.title || "No title"} · {row.company}</span>
        </span>
      </span>
      <span className="mk-card-meta">
        <span className={row.tone}>{row.role}</span>
        {row.contact.finance && row.contact.decisionMaker ? <span>Finance</span> : null}
        {!row.contact.email ? <span>No email</span> : null}
      </span>
      <span className="mk-card-foot">
        <span className="mk-card-when">{row.contact.email || row.contact.phone || "No email or phone"}</span>
      </span>
    </button>
  );
}

type ContactProfile = ReturnType<typeof contactProfile>;

function contactProfile(contact: Contact, view: ReturnType<typeof useView>) {
  const role = contact.decisionMaker ? "Decision maker" : contact.finance ? "Finance" : "Contact";
  const tone = contact.decisionMaker ? "mk-stage is-ready" : "mk-stage";
  return { contact, company: companyName(view.ws, contact.companyId), role, tone };
}

function inContactQueue(row: ContactProfile, queue: ContactQueue) {
  if (queue === "decision") return row.contact.decisionMaker;
  if (queue === "finance") return row.contact.finance;
  if (queue === "missing") return !row.contact.email;
  return true;
}

export function ContactRecord({ id, onOpen }: { id: string; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const contact = view.contacts.find((row) => row.id === id);
  if (!contact) return <Empty title="Contact not on your desk." detail="It is not linked to a record you can see." action="Back" onAction={() => onOpen("contacts")} />;
  const profile = contactProfile(contact, view);
  const company = view.ws.companies.find((row) => row.id === contact.companyId);
  const leads = view.leads.filter((lead) => lead.contactId === contact.id);
  const deals = view.deals.filter((deal) => deal.contactId === contact.id);
  const focusDeal = deals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost").sort((a, b) => finance(b, view.ws.payments).tcv - finance(a, view.ws.payments).tcv)[0];
  const focusLead = leads.find((lead) => lead.stage !== "converted" && lead.stage !== "disqualified");

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={() => onOpen("contacts")}>Contacts</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{[profile.role, profile.company].filter(Boolean).join(" · ")}</p>
          <h1 className="mk-rec-title">{contact.name}</h1>
          <p className="mk-rec-sub">{contact.title || "No title"}</p>
        </div>
        <div className="mk-rec-actions">
          {focusDeal ? <button type="button" className={limeBtn} onClick={() => onOpen("deal", focusDeal.id)}>Open deal</button> : null}
          {!focusDeal && focusLead ? <button type="button" className={limeBtn} onClick={() => onOpen("lead", focusLead.id)}>Open lead</button> : null}
          {!focusDeal && !focusLead ? <button type="button" className={limeBtn} onClick={() => onOpen("company", contact.companyId)}>Open company</button> : null}
        </div>
      </header>
      <div className="mk-quiet">
        <button type="button" onClick={() => view.run({ type: "updateContact", id: contact.id, patch: { decisionMaker: !contact.decisionMaker } })}>{contact.decisionMaker ? "Unset decision maker" : "Mark as decision maker"}</button>
        <button type="button" onClick={() => view.run({ type: "updateContact", id: contact.id, patch: { finance: !contact.finance } })}>{contact.finance ? "Unset finance" : "Mark as finance"}</button>
      </div>
      <div className="mk-rec-grid">
        <aside className="mk-next">
          <h2>Reach</h2>
          <div className="mk-person-links">
            {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : <span>No email</span>}
            {contact.phone ? <a href={`tel:${contact.phone}`}>{contact.phone}</a> : <span>No phone</span>}
            {contact.whatsapp ? <span>WhatsApp {contact.whatsapp}</span> : <span>WhatsApp not recorded</span>}
          </div>
          <p className="mk-log-aside">The number is kept for WhatsApp Sales Hub. Nothing is sent from this studio.</p>
        </aside>
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Company</h2>
            <button type="button" className="mk-line" onClick={() => onOpen("company", contact.companyId)}>
              <span>
                <span className="mk-line-name">{profile.company}</span>
                <span className="mk-line-meta">{[company?.industry, company?.location].filter(Boolean).join(" · ") || "Open the company"}</span>
              </span>
            </button>
          </section>
          <section className="mk-panel">
            <h2>Deals</h2>
            {deals.length === 0 ? <p className="mk-next-when">No deals with this person yet.</p> : deals.map((deal) => {
              const priced = finance(deal, view.ws.payments);
              return (
                <button key={deal.id} type="button" className="mk-line" onClick={() => onOpen("deal", deal.id)}>
                  <span>
                    <span className="mk-line-name">{deal.name}</span>
                    <span className="mk-line-meta">{view.ws.settings.dealLabels[deal.stage]}{priced.mrr > 0 ? ` · ${money(priced.mrr)} / month` : ""}</span>
                  </span>
                  <span className="mk-line-money">{money(priced.tcv)}</span>
                </button>
              );
            })}
          </section>
          <section className="mk-panel">
            <h2>Leads</h2>
            {leads.length === 0 ? <p className="mk-next-when">No leads with this person yet.</p> : leads.map((lead) => (
              <button key={lead.id} type="button" className="mk-line" onClick={() => onOpen("lead", lead.id)}>
                <span>
                  <span className="mk-line-name">{lead.name}</span>
                  <span className="mk-line-meta">{view.ws.settings.leadLabels[lead.stage]}</span>
                </span>
              </button>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

function ContactForm({ onClose }: { onClose: () => void }) {
  const view = useView();
  const companies = [...view.companies].sort((a, b) => a.name.localeCompare(b.name));
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? "");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [decisionMaker, setDecision] = useState(false);
  const [finance, setFinance] = useState(false);
  const company = companies.find((row) => row.id === companyId);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function save() {
    if (!name.trim() || !companyId) return;
    view.run({
      type: "createContact",
      input: { companyId, name, title, email, phone, whatsapp: phone, decisionMaker, finance },
    });
  }

  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close" onClick={onClose} />
      <aside className="mk-log mk-edit" role="dialog" aria-modal="true" aria-labelledby="mk-contact-title">
        <header className="mk-log-head">
          <div className="min-w-0">
            <p className="mk-log-kicker">{company?.name ?? "No company on your desk"}</p>
            <h2 id="mk-contact-title">New contact</h2>
          </div>
          <button type="button" className="mk-log-x" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </header>
        <div className="mk-log-body">
          <Field label="Company">
            <select className={field} value={companyId} onChange={(event) => setCompanyId(event.target.value)}>
              {companies.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </Field>
          <div className="so-add-pair">
            <Field label="Name"><input className={field} value={name} autoFocus onChange={(event) => setName(event.target.value)} /></Field>
            <Field label="Job title"><input className={field} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
          </div>
          <div className="so-add-pair">
            <Field label="Email"><input className={field} type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
            <Field label="Phone"><input className={field} type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
          </div>
          <div className="mk-log-types" role="group" aria-label="Role">
            <button type="button" className="mk-log-type" aria-pressed={decisionMaker} onClick={() => setDecision((value) => !value)}>Decision maker</button>
            <button type="button" className="mk-log-type" aria-pressed={finance} onClick={() => setFinance((value) => !value)}>Finance</button>
          </div>
          <p className="mk-log-aside">WhatsApp is not connected. The number stays on this contact.</p>
        </div>
        <footer className="mk-log-foot">
          <button type="button" className={lineBtn} onClick={onClose}>Cancel</button>
          <button type="button" className={limeBtn} disabled={!name.trim() || !companyId} onClick={save}>Add contact</button>
        </footer>
      </aside>
    </>
  );
}

type ClientQueue = "all" | "active" | "starting";

export function Clients({ onOpen }: { onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [queue, setQueue] = useState<ClientQueue>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "monthly">("name");
  const profiles = view.clients.map((client) => clientProfile(client, view));
  const query = q.trim().toLowerCase();
  const matched = profiles.filter((row) => !query || `${row.name} ${row.person} ${row.owner} ${row.status}`.toLowerCase().includes(query));
  const counts = {
    all: matched.length,
    active: matched.filter((row) => row.client.status === "active").length,
    starting: matched.filter((row) => row.client.status === "pending").length,
  };
  const rows = matched.filter((row) => queue === "all" || (queue === "active" ? row.client.status === "active" : row.client.status === "pending")).sort((a, b) => {
    if (sort === "monthly" && b.mrr !== a.mrr) return b.mrr - a.mrr;
    return a.name.localeCompare(b.name);
  });
  const monthly = rows.reduce((sum, row) => sum + row.mrr, 0);
  const queues: { id: ClientQueue; label: string }[] = [
    { id: "all", label: "All" },
    { id: "active", label: "Active" },
    { id: "starting", label: "Onboarding" },
  ];

  return (
    <div className="space-y-4">
      <Head kicker="Accounts" title="Clients" detail="Companies with a won deal. Expansion starts a new deal, not a new lead." />
      <div className="mk-views" role="toolbar" aria-label="Client views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => setQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{rows.length}</b> {rows.length === 1 ? "client" : "clients"}</span>
        {monthly > 0 ? <span><b>{money(monthly)}</b> / month</span> : null}
      </p>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search company, person, or owner" aria-label="Search clients" />
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "name" | "monthly")}>
            <option value="name">Name</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
      </div>
      {view.clients.length === 0 ? (
        <Empty title="No clients yet." detail="A client is created when a deal is won." action="View deals" onAction={() => onOpen("deals")} />
      ) : rows.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search." action="Show all clients" onAction={() => { setQueue("all"); setQ(""); }} />
      ) : (
        <>
          <ul className="mk-stack">
            {rows.map((row) => (
              <li key={row.client.id}>
                <button type="button" className="mk-card" onClick={() => onOpen("client", row.client.id)}>
                  <span className="mk-card-top">
                    <span className="mk-card-who">
                      <span className="mk-card-co">{row.name}</span>
                      <span className="mk-card-person">{[row.person, row.place].filter(Boolean).join(" · ") || "No contact"}</span>
                    </span>
                    {row.figure ? <span className="mk-card-money">{row.figure}</span> : null}
                  </span>
                  <span className="mk-card-meta">
                    <span className={row.tone}>{row.status}</span>
                    {row.onboard ? <span>{row.onboard}</span> : null}
                  </span>
                  <span className="mk-card-foot">
                    <span className="mk-card-when">Acquired {row.acquired}</span>
                    <span className="mk-card-what">{row.owner}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "name"} onClick={() => setSort("name")}>Client</button></th>
                  <th>Status</th>
                  <th>Owner</th>
                  <th>Acquired</th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "monthly"} onClick={() => setSort("monthly")}>Monthly</button></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.client.id} className="mk-row" onClick={() => onOpen("client", row.client.id)}>
                    <td data-label="Client">
                      <span className="mk-lead">
                        <strong>{row.name}</strong>
                        <span>{row.person || row.onboard || "No contact"}</span>
                      </span>
                    </td>
                    <td data-label="Status"><span className={row.tone}>{row.status}</span></td>
                    <td data-label="Owner">{row.owner}</td>
                    <td data-label="Acquired">{row.acquired}</td>
                    <td data-label="Monthly" className="tabular-nums">{row.mrr > 0 ? `${money(row.mrr)} / mo` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function clientProfile(client: ReturnType<typeof useView>["clients"][number], view: ReturnType<typeof useView>) {
  const company = view.ws.companies.find((row) => row.id === client.companyId);
  const contact = view.contacts.find((row) => row.id === client.contactId) ?? view.ws.contacts.find((row) => row.id === client.contactId);
  const won = view.ws.deals.filter((deal) => client.dealIds.includes(deal.id) && deal.stage === "won");
  const priced = won.map((deal) => finance(deal, view.ws.payments));
  const mrr = priced.reduce((sum, row) => sum + row.mrr, 0);
  const contracted = priced.reduce((sum, row) => sum + (row.contracted ?? 0), 0);
  const onboarding = view.ws.onboardings.find((row) => row.clientId === client.id);
  return {
    client,
    name: company?.name ?? companyName(view.ws, client.companyId),
    place: company?.location ?? "",
    person: contact?.name ?? "",
    owner: who(view, client.ownerId),
    status: CLIENT_LABELS[client.status],
    tone: client.status === "active" ? "mk-stage is-done" : client.status === "pending" ? "mk-stage is-ready" : client.status === "cancelled" ? "mk-stage is-stop" : "mk-stage",
    acquired: dayLabel(client.acquiredAt),
    mrr,
    figure: mrr > 0 ? `${money(mrr)} / mo` : contracted > 0 ? money(contracted) : "",
    onboard: onboarding ? ONBOARD_LABELS[onboarding.stage] : "",
  };
}

export function ClientRecord({ id, onOpen }: { id: string; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const client = view.clients.find((row) => row.id === id);
  const [name, setName] = useState("Additional services");
  if (!client) return <Empty title="Client not on your desk." detail="You can only open clients assigned to you." action="Back" onAction={() => onOpen("clients")} />;
  const company = view.ws.companies.find((row) => row.id === client.companyId);
  const profile = clientProfile(client, view);
  const deals = view.ws.deals.filter((deal) => client.dealIds.includes(deal.id));
  const won = deals.filter((deal) => deal.stage === "won");
  const priced = won.map((deal) => finance(deal, view.ws.payments));
  const contracted = priced.reduce((sum, row) => sum + (row.contracted ?? 0), 0);
  const received = priced.reduce((sum, row) => sum + row.received, 0);
  const contract = view.ws.contracts.find((row) => won.some((deal) => deal.id === row.dealId) && row.end);
  const onboarding = view.ws.onboardings.find((row) => row.clientId === client.id);
  const people = view.contacts.filter((row) => row.companyId === client.companyId);
  const focusDeal = [...won].sort((a, b) => finance(b, view.ws.payments).tcv - finance(a, view.ws.payments).tcv)[0];
  const handover = onboarding && onboarding.stage !== "complete";

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={() => onOpen("clients")}>Clients</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{[profile.status, profile.owner].filter(Boolean).join(" · ")}</p>
          <h1 className="mk-rec-title">{profile.name}</h1>
          <p className="mk-rec-sub">{[profile.person || "No contact", `acquired ${profile.acquired}`].join(" · ")}</p>
        </div>
        <div className="mk-rec-actions">
          {handover ? <button type="button" className={limeBtn} onClick={() => onOpen("onboarding", onboarding.id)}>Open onboarding</button> : null}
          {!handover && focusDeal ? <button type="button" className={limeBtn} onClick={() => onOpen("deal", focusDeal.id)}>Open deal</button> : null}
        </div>
      </header>
      {company ? (
        <div className="mk-quiet">
          <button type="button" onClick={() => onOpen("company", company.id)}>Open company</button>
        </div>
      ) : null}
      <div className="mk-rec-grid">
        <aside className="mk-next">
          <h2>Account</h2>
          {profile.mrr > 0 ? (
            <>
              <p className="mk-money">{money(profile.mrr)}</p>
              <p className="mk-next-when">Each month from won work</p>
            </>
          ) : (
            <>
              <p className="mk-money">{money(contracted)}</p>
              <p className="mk-next-when">Contracted on the won work</p>
            </>
          )}
          <dl className="mk-facts mt-3">
            <div><dt>Status</dt><dd>{profile.status}</dd></div>
            <div><dt>Acquired</dt><dd>{profile.acquired}</dd></div>
            {profile.mrr > 0 ? <div><dt>Contracted</dt><dd>{money(contracted)}</dd></div> : null}
            <div><dt>Received</dt><dd>{money(received)}</dd></div>
            {contract ? <div><dt>Renewal</dt><dd>{dayLabel(contract.end)}</dd></div> : null}
          </dl>
          {contract ? <p className="mk-log-aside">The renewal date is recorded here. The contract is not extended from this page.</p> : null}
          <div className="mk-log-types mt-3" role="group" aria-label="Client status">
            {view.ws.settings.clientStatuses.map((status) => (
              <button key={status} type="button" className="mk-log-type" aria-pressed={client.status === status} onClick={() => view.run({ type: "updateClient", id: client.id, patch: { status } })}>{CLIENT_LABELS[status]}</button>
            ))}
          </div>
        </aside>
        <div className="mk-rec-main">
          {onboarding ? (
            <section className="mk-panel">
              <h2>Onboarding</h2>
              <button type="button" className="mk-line" onClick={() => onOpen("onboarding", onboarding.id)}>
                <span>
                  <span className="mk-line-name">{ONBOARD_LABELS[onboarding.stage]}</span>
                  <span className="mk-line-meta">{who(view, onboarding.managerId)}</span>
                </span>
              </button>
            </section>
          ) : null}
          <section className="mk-panel">
            <h2>People</h2>
            {people.length === 0 ? <p className="mk-next-when">No contacts on this company.</p> : people.map((contact) => (
              <button key={contact.id} type="button" className="mk-line" onClick={() => onOpen("contact", contact.id)}>
                <span>
                  <span className="mk-line-name">{contact.name}</span>
                  <span className="mk-line-meta">{[contact.title, contact.decisionMaker ? "Decision maker" : "", contact.finance ? "Finance" : ""].filter(Boolean).join(" · ") || "Contact"}</span>
                </span>
              </button>
            ))}
          </section>
          <section className="mk-panel">
            <h2>Work</h2>
            {deals.length === 0 ? <p className="mk-next-when">No deals on this client yet.</p> : deals.map((deal) => {
              const row = finance(deal, view.ws.payments);
              return (
                <button key={deal.id} type="button" className="mk-line" onClick={() => onOpen("deal", deal.id)}>
                  <span>
                    <span className="mk-line-name">{deal.name}</span>
                    <span className="mk-line-meta">{[view.ws.settings.dealLabels[deal.stage], deal.renewal ? "Renewal" : "", deal.expansion ? "Expansion" : ""].filter(Boolean).join(" · ")}{row.mrr > 0 ? ` · ${money(row.mrr)} / month` : ""}</span>
                  </span>
                  <span className="mk-line-money">{money(row.tcv)}</span>
                </button>
              );
            })}
          </section>
          <section className="mk-panel">
            <h2>More work</h2>
            <p className="mk-next-when">A further sale is a new deal. It does not start another lead.</p>
            <Field label="Deal name"><input className={field} value={name} onChange={(event) => setName(event.target.value)} /></Field>
            <div className="mk-rec-actions mt-3">
              <button type="button" className={inkBtn} disabled={!name.trim()} onClick={() => view.run({ type: "expansionDeal", clientId: client.id, name })}>New expansion deal</button>
              <button type="button" className={lineBtn} onClick={() => view.run({ type: "expansionDeal", clientId: client.id, name: `Renewal · ${profile.name}`, renewal: true })}>Record renewal</button>
            </div>
          </section>
          <section className="mk-panel">
            <h2>Notes</h2>
            <textarea className={field} aria-label="Notes" defaultValue={client.notes} onBlur={(event) => view.run({ type: "updateClient", id: client.id, patch: { notes: event.target.value } })} />
          </section>
        </div>
      </div>
    </div>
  );
}

const ONBOARD_STAGES = Object.keys(ONBOARD_LABELS) as OnboardingStage[];

type OnboardQueue = "all" | "open" | "done";

export function Onboarding({ focus, onOpen }: { focus: string | null; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const [queue, setQueue] = useState<OnboardQueue>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "stage">("name");
  const records = view.ws.onboardings.filter((row) => view.clients.some((client) => client.id === row.clientId));
  const open = records.find((row) => row.id === focus);
  const profiles = records.map((row) => onboardProfile(row, view));
  const query = q.trim().toLowerCase();
  const matched = profiles.filter((row) => !query || `${row.name} ${row.person} ${row.manager} ${row.deal} ${row.stage}`.toLowerCase().includes(query));
  const counts = {
    all: matched.length,
    open: matched.filter((row) => row.record.stage !== "complete").length,
    done: matched.filter((row) => row.record.stage === "complete").length,
  };
  const rows = matched.filter((row) => queue === "all" || (queue === "open" ? row.record.stage !== "complete" : row.record.stage === "complete")).sort((a, b) => {
    if (sort === "stage") {
      const order = ONBOARD_STAGES.indexOf(a.record.stage) - ONBOARD_STAGES.indexOf(b.record.stage);
      if (order !== 0) return order;
    }
    return a.name.localeCompare(b.name);
  });
  const queues: { id: OnboardQueue; label: string }[] = [
    { id: "all", label: "All" },
    { id: "open", label: "In progress" },
    { id: "done", label: "Complete" },
  ];
  if (open) return <OnboardingRecord id={open.id} onOpen={onOpen} />;

  return (
    <div className="space-y-4">
      <Head kicker="Handover" title="Onboarding" detail="The handover from a won sale. This is not a delivery project." />
      <div className="mk-views" role="toolbar" aria-label="Onboarding views">
        {queues.map((item) => (
          <button key={item.id} type="button" className="mk-view" aria-pressed={queue === item.id} onClick={() => setQueue(item.id)}>
            {item.label}
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>
      <p className="mk-deal-sum">
        <span><b>{rows.length}</b> {rows.length === 1 ? "handover" : "handovers"}</span>
        {queue === "all" && counts.open > 0 ? <span><b>{counts.open}</b> still open</span> : null}
      </p>
      <div className="mk-tools">
        <input className={field} value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search company, deal, or manager" aria-label="Search onboarding" />
        <label className="mk-sort-label">
          <span className="sr-only">Sort</span>
          <select className={field} value={sort} aria-label="Sort" onChange={(event) => setSort(event.target.value as "name" | "stage")}>
            <option value="name">Company</option>
            <option value="stage">Stage</option>
          </select>
        </label>
      </div>
      {records.length === 0 ? (
        <Empty title="Nothing to hand over." detail="Winning a deal opens onboarding with the commercial notes already filled." action="View deals" onAction={() => onOpen("deals")} />
      ) : rows.length === 0 ? (
        <Empty title="Nothing in this view." detail="Try another view, or clear the search." action="Show all handovers" onAction={() => { setQueue("all"); setQ(""); }} />
      ) : (
        <>
          <ul className="mk-stack">
            {rows.map((row) => (
              <li key={row.record.id}>
                <button type="button" className="mk-card" onClick={() => onOpen("onboarding", row.record.id)}>
                  <span className="mk-card-top">
                    <span className="mk-card-who">
                      <span className="mk-card-co">{row.name}</span>
                      <span className="mk-card-person">{[row.person, row.deal].filter(Boolean).join(" · ") || "No deal"}</span>
                    </span>
                    {row.figure ? <span className="mk-card-money">{row.figure}</span> : null}
                  </span>
                  <span className="mk-card-meta">
                    <span className={row.tone}>{row.stage}</span>
                  </span>
                  <span className="mk-card-foot">
                    <span className="mk-card-when">{row.manager}</span>
                    <span className="mk-card-what">{row.services}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mk-desk overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
            <table className="mk-table">
              <thead>
                <tr>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "name"} onClick={() => setSort("name")}>Client</button></th>
                  <th><button type="button" className="mk-sort" aria-pressed={sort === "stage"} onClick={() => setSort("stage")}>Stage</button></th>
                  <th>Manager</th>
                  <th>Deal</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.record.id} className="mk-row" onClick={() => onOpen("onboarding", row.record.id)}>
                    <td data-label="Client">
                      <span className="mk-lead">
                        <strong>{row.name}</strong>
                        <span>{row.person || "No contact"}</span>
                      </span>
                    </td>
                    <td data-label="Stage"><span className={row.tone}>{row.stage}</span></td>
                    <td data-label="Manager">{row.manager}</td>
                    <td data-label="Deal">{row.deal || "—"}</td>
                    <td data-label="Value" className="tabular-nums">{row.figure || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function onboardProfile(record: Onboarding, view: ReturnType<typeof useView>) {
  const client = view.clients.find((row) => row.id === record.clientId);
  const company = view.ws.companies.find((row) => row.id === client?.companyId);
  const contact = view.contacts.find((row) => row.id === client?.contactId) ?? view.ws.contacts.find((row) => row.id === client?.contactId);
  const deal = view.ws.deals.find((row) => row.id === record.dealId);
  const priced = deal ? finance(deal, view.ws.payments) : null;
  const mrr = priced?.mrr ?? 0;
  const contracted = priced?.contracted ?? 0;
  return {
    record,
    name: company?.name ?? (client ? companyName(view.ws, client.companyId) : "Unknown company"),
    person: contact?.name ?? "",
    deal: deal?.name ?? "",
    services: deal?.lines.map((line) => line.name).join(", ") ?? "",
    manager: who(view, record.managerId),
    stage: ONBOARD_LABELS[record.stage],
    tone: record.stage === "complete" ? "mk-stage is-done" : record.stage === "handover" ? "mk-stage is-ready" : "mk-stage",
    mrr,
    figure: mrr > 0 ? `${money(mrr)} / mo` : contracted > 0 ? money(contracted) : "",
  };
}

function OnboardingRecord({ id, onOpen }: { id: string; onOpen: (screen: Screen, id?: string) => void }) {
  const view = useView();
  const record = view.ws.onboardings.find((row) => row.id === id);
  if (!record) return <Empty title="Onboarding not found." detail="It is not on this desk." action="Back" onAction={() => onOpen("onboarding")} />;
  const client = view.clients.find((row) => row.id === record.clientId) ?? view.ws.clients.find((row) => row.id === record.clientId);
  const deal = view.ws.deals.find((row) => row.id === record.dealId);
  const company = view.ws.companies.find((row) => row.id === client?.companyId);
  const contact = view.contacts.find((row) => row.id === client?.contactId) ?? view.ws.contacts.find((row) => row.id === client?.contactId);
  const contract = view.ws.contracts.find((row) => row.dealId === record.dealId);
  const priced = deal ? finance(deal, view.ws.payments) : null;
  const mrr = priced?.mrr ?? 0;
  const contracted = priced?.contracted ?? 0;
  const received = priced?.received ?? 0;
  const name = company?.name ?? (client ? companyName(view.ws, client.companyId) : "Unknown company");
  const dates = contract ? [contract.start, contract.end].filter(Boolean).map((day) => dayLabel(day)).join(" – ") : "";
  const contractStatus = contract?.status === "signed" ? "Signed" : contract?.status === "issued" ? "Awaiting signature" : contract ? "Preparing" : "";
  const objectives = deal?.discovery.objectives || deal?.discovery.outcomes || "";

  return (
    <div className="mk-rec">
      <button type="button" className="mk-back" onClick={() => onOpen("onboarding")}>Onboarding</button>
      <header className="mk-rec-head">
        <div className="min-w-0">
          <p className="mk-log-kicker">{[ONBOARD_LABELS[record.stage], who(view, record.managerId)].filter(Boolean).join(" · ")}</p>
          <h1 className="mk-rec-title">{name}</h1>
          <p className="mk-rec-sub">{[contact?.name, deal?.name].filter(Boolean).join(" · ") || "No deal linked"}</p>
        </div>
        <div className="mk-rec-actions">
          {client ? <button type="button" className={limeBtn} onClick={() => onOpen("client", client.id)}>Open client</button> : null}
        </div>
      </header>
      {deal ? (
        <div className="mk-quiet">
          <button type="button" onClick={() => onOpen("deal", deal.id)}>Open deal</button>
        </div>
      ) : null}
      <div className="mk-rec-grid">
        <aside className="mk-next">
          <h2>Handover</h2>
          <p className="mk-money">{money(mrr > 0 ? mrr : contracted)}</p>
          <p className="mk-next-when">{mrr > 0 ? "Each month from the won work" : "Contracted on the won work"}</p>
          <dl className="mk-facts mt-3">
            <div><dt>Stage</dt><dd>{ONBOARD_LABELS[record.stage]}</dd></div>
            <div><dt>Manager</dt><dd>{who(view, record.managerId)}</dd></div>
            <div><dt>Billing</dt><dd>{[record.billingName, record.billingEmail].filter(Boolean).join(" · ") || "—"}</dd></div>
            <div><dt>Received</dt><dd>{money(received)}</dd></div>
            {mrr > 0 ? <div><dt>Contracted</dt><dd>{money(contracted)}</dd></div> : null}
            {contract ? <div><dt>Contract</dt><dd>{[contractStatus, dates].filter(Boolean).join(" · ")}</dd></div> : null}
          </dl>
          <p className="mk-log-aside">This records the handover. Moving the stage does not start delivery work.</p>
        </aside>
        <div className="mk-rec-main">
          <section className="mk-panel">
            <h2>Stage</h2>
            <div className="mk-log-types" role="group" aria-label="Onboarding stage">
              {ONBOARD_STAGES.map((stage) => (
                <button key={stage} type="button" className="mk-log-type" aria-pressed={record.stage === stage} onClick={() => view.run({ type: "moveOnboarding", id: record.id, stage })}>{ONBOARD_LABELS[stage]}</button>
              ))}
            </div>
          </section>
          <section className="mk-panel">
            <h2>From the sale</h2>
            <dl className="mk-facts">
              <div><dt>Services</dt><dd>{deal?.lines.map((line) => line.name).join(", ") || "—"}</dd></div>
              <div><dt>Objectives</dt><dd>{objectives || "—"}</dd></div>
              <div><dt>Conditions</dt><dd>{record.conditions || "None recorded."}</dd></div>
              <div><dt>Expectations</dt><dd>{record.expectations || "None recorded."}</dd></div>
              <div><dt>Open questions</dt><dd>{record.questions || "None."}</dd></div>
            </dl>
          </section>
          <section className="mk-panel">
            <h2>Promises</h2>
            <p className="mk-next-when">What sales agreed. Delivery does not start from this note.</p>
            <textarea className={field} aria-label="Promises made in the sale" defaultValue={record.promises} onBlur={(event) => view.run({ type: "updateOnboarding", id: record.id, patch: { promises: event.target.value } })} />
          </section>
        </div>
      </div>
    </div>
  );
}
