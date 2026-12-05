import { contracted, invoicedTotal, maxDiscount, outstanding, receivedTotal, sumEconomics } from "./money";
import type {
  Activity,
  Deal,
  DealStage,
  Desk,
  Lead,
  LeadStage,
  Proposal,
  QualKey,
  Settings,
  User,
  Workspace,
} from "./types";
import { TODAY } from "./types";

export function workspace(desk: Desk) {
  return desk.workspaces.find((item) => item.id === desk.workspaceId) ?? desk.workspaces[0];
}

export function actor(desk: Desk): User | null {
  const ws = workspace(desk);
  return ws.users.find((user) => user.id === desk.userId) ?? null;
}

export function member(desk: Desk) {
  return actor(desk) != null;
}

export function seesAll(user: User) {
  return user.role === "administrator" || user.role === "manager";
}

export function canConfigure(user: User) {
  return user.role === "administrator";
}

export function canApprove(user: User) {
  return user.role === "administrator" || user.role === "manager";
}

export function canAssign(user: User) {
  return canApprove(user);
}

export function visibleLeads(desk: Desk) {
  const user = actor(desk);
  const ws = workspace(desk);
  if (!user) return [];
  if (seesAll(user)) return ws.leads;
  if (user.role === "salesperson") return ws.leads.filter((lead) => lead.ownerId === user.id);
  return [];
}

export function visibleDeals(desk: Desk) {
  const user = actor(desk);
  const ws = workspace(desk);
  if (!user) return [];
  if (seesAll(user)) return ws.deals;
  if (user.role === "salesperson") return ws.deals.filter((deal) => deal.ownerId === user.id);
  return ws.deals.filter((deal) => {
    const client = ws.clients.find((row) => row.id === deal.clientId || row.dealIds.includes(deal.id));
    return client?.ownerId === user.id;
  });
}

export function visibleCompanies(desk: Desk) {
  const user = actor(desk);
  const ws = workspace(desk);
  if (!user) return [];
  if (seesAll(user)) return ws.companies;
  const ids = new Set<string>();
  visibleLeads(desk).forEach((lead) => ids.add(lead.companyId));
  visibleDeals(desk).forEach((deal) => ids.add(deal.companyId));
  visibleClients(desk).forEach((client) => ids.add(client.companyId));
  return ws.companies.filter((company) => ids.has(company.id));
}

export function visibleContacts(desk: Desk) {
  const companies = new Set(visibleCompanies(desk).map((company) => company.id));
  return workspace(desk).contacts.filter((contact) => companies.has(contact.companyId));
}

export function visibleClients(desk: Desk) {
  const user = actor(desk);
  const ws = workspace(desk);
  if (!user) return [];
  if (seesAll(user)) return ws.clients;
  if (user.role === "account") return ws.clients.filter((client) => client.ownerId === user.id);
  return ws.clients.filter((client) => ws.deals.some((deal) => client.dealIds.includes(deal.id) && deal.ownerId === user.id));
}

export function visibleActivities(desk: Desk) {
  const user = actor(desk);
  const ws = workspace(desk);
  if (!user) return [];
  if (seesAll(user)) return ws.activities;
  const leadIds = new Set(visibleLeads(desk).map((lead) => lead.id));
  const dealIds = new Set(visibleDeals(desk).map((deal) => deal.id));
  const clientIds = new Set(visibleClients(desk).map((client) => client.id));
  return ws.activities.filter((activity) => {
    if (activity.ownerId === user.id) return true;
    if (activity.recordKind === "lead") return leadIds.has(activity.recordId);
    if (activity.recordKind === "deal") return dealIds.has(activity.recordId);
    if (activity.recordKind === "client") return clientIds.has(activity.recordId);
    if (activity.recordKind === "company") {
      return (
        visibleLeads(desk).some((lead) => lead.companyId === activity.recordId) ||
        visibleDeals(desk).some((deal) => deal.companyId === activity.recordId) ||
        visibleClients(desk).some((client) => client.companyId === activity.recordId)
      );
    }
    return visibleLeads(desk).some((lead) => lead.contactId === activity.recordId) || visibleDeals(desk).some((deal) => deal.contactId === activity.recordId);
  });
}

export function companyName(ws: Workspace, id: string) {
  return ws.companies.find((company) => company.id === id)?.name ?? "Unknown company";
}

export function contactName(ws: Workspace, id: string) {
  return ws.contacts.find((contact) => contact.id === id)?.name ?? "No contact";
}

export function userName(ws: Workspace, id: string | null) {
  if (!id) return "Unassigned";
  return ws.users.find((user) => user.id === id)?.name ?? "Unknown";
}

export function nextActivity(activities: Activity[], kind: Activity["recordKind"], id: string) {
  return activities
    .filter((activity) => activity.recordKind === kind && activity.recordId === id && (activity.status === "pending" || activity.status === "progress") && activity.due)
    .sort((a, b) => a.due.localeCompare(b.due))[0];
}

export function lastActivity(activities: Activity[], kind: Activity["recordKind"], id: string) {
  return activities
    .filter((activity) => activity.recordKind === kind && activity.recordId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

export function latestProposal(proposals: Proposal[], dealId: string) {
  return proposals
    .filter((proposal) => proposal.dealId === dealId)
    .sort((a, b) => b.version - a.version)[0];
}

export function sentProposal(proposals: Proposal[], dealId: string) {
  return proposals.some((proposal) => proposal.dealId === dealId && ["sent", "viewed", "accepted", "rejected", "expired", "revised"].includes(proposal.status));
}

export function acceptedProposal(proposals: Proposal[], dealId: string) {
  return proposals.find((proposal) => proposal.dealId === dealId && proposal.status === "accepted");
}

const QUAL_ORDER: QualKey[] = ["need", "decision", "budget", "interest", "timeline"];

export function qualificationGap(lead: Lead, settings: Settings) {
  return QUAL_ORDER.filter((key) => settings.qualificationRequired.includes(key) && !lead.qualification[key]);
}

export function leadMoveError(lead: Lead, stage: LeadStage, settings: Settings, extra?: { reason?: string; nurtureDate?: string }) {
  if (lead.stage === "converted" || lead.convertedDealId) return "This lead has already been converted.";
  if (stage === "converted") return "Use Convert to deal.";
  if (stage === "disqualified" && !extra?.reason?.trim()) return "Disqualified leads need a reason.";
  if (stage === "nurture" && !extra?.nurtureDate) return "Nurture leads need a follow-up date.";
  if (stage === "qualified") {
    const gap = qualificationGap({ ...lead }, settings);
    if (gap.length) return "Qualification is missing required answers.";
  }
  return null;
}

export function discountBlocked(deal: Deal, settings: Settings) {
  return maxDiscount(deal.lines) > settings.discountApprovalPct && deal.discountApproval !== "approved";
}

export function closingGaps(deal: Deal, ws: Workspace) {
  const gaps: string[] = [];
  const settings = ws.settings;
  if (settings.closingTerms && !acceptedProposal(ws.proposals, deal.id)) gaps.push("Commercial terms have not been accepted.");
  const contract = ws.contracts.find((row) => row.dealId === deal.id);
  if (settings.closingSigned && contract?.status !== "signed") gaps.push("The contract is not signed.");
  if (settings.closingPayment && receivedTotal(ws.payments, deal.id) <= 0) gaps.push("No payment has been received.");
  if (discountBlocked(deal, settings)) gaps.push("A discount is waiting for approval.");
  return gaps;
}

export function dealMoveError(deal: Deal, stage: DealStage, ws: Workspace, extra?: { reason?: string; override?: string }) {
  if (deal.stage === "won" && stage !== "lost") return "Reopen the deal before moving it.";
  if (stage === "lost") {
    if (deal.stage === "lost") return "This deal is already lost.";
    if (!extra?.reason?.trim()) return "Lost deals need a reason.";
    return null;
  }
  if (deal.stage === "lost") return "Reopen the deal before moving it.";
  const needsProposal = stage === "proposal" || stage === "review" || stage === "negotiation" || stage === "contract" || stage === "won";
  if (needsProposal && !sentProposal(ws.proposals, deal.id)) return "Send a proposal before this stage.";
  if ((stage === "contract" || stage === "won") && discountBlocked(deal, ws.settings)) return "This discount needs a manager's approval.";
  if (stage === "won") {
    const gaps = closingGaps(deal, ws);
    if (gaps.length && !extra?.override?.trim()) return gaps[0];
  }
  return null;
}

export type Attention = { id: string; tone: "overdue" | "waiting"; text: string };

export function dealAttention(deal: Deal, ws: Workspace, today = TODAY): Attention[] {
  if (deal.stage === "won" || deal.stage === "lost") {
    const notes: Attention[] = [];
    const contract = ws.contracts.find((row) => row.dealId === deal.id);
    if (deal.stage === "won" && contract?.end && contract.end >= today && contract.end <= addDays(today, ws.settings.renewalWindowDays)) {
      notes.push({ id: "renewal", tone: "waiting", text: `Renewal date ${contract.end}.` });
    }
    return notes;
  }
  const notes: Attention[] = [];
  const upcoming = nextActivity(ws.activities, "deal", deal.id);
  const overdue = ws.activities.find((activity) => activity.recordKind === "deal" && activity.recordId === deal.id && activity.status === "pending" && activity.due && activity.due < today);
  if (overdue) notes.push({ id: "overdue", tone: "overdue", text: "A follow-up is overdue." });
  if (!upcoming && !overdue) notes.push({ id: "none", tone: "waiting", text: "No upcoming activity is scheduled." });
  const proposal = latestProposal(ws.proposals, deal.id);
  if (proposal && (proposal.status === "sent" || proposal.status === "viewed")) {
    const followed = ws.activities.some((activity) => activity.recordKind === "deal" && activity.recordId === deal.id && activity.createdAt >= proposal.issuedOn && activity.type !== "note" && activity.status === "completed");
    if (!followed) notes.push({ id: "proposal", tone: "waiting", text: "This proposal has not received a follow-up." });
  }
  if (proposal?.status === "expired" || (proposal?.validUntil && proposal.validUntil < today && proposal.status === "sent")) {
    notes.push({ id: "expired", tone: "overdue", text: "The proposal has expired." });
  }
  if (deal.expectedClose && deal.expectedClose < today) notes.push({ id: "close", tone: "overdue", text: "The expected closing date has passed." });
  const age = days(deal.stageEnteredAt, today);
  if (age >= ws.settings.staleDays) notes.push({ id: "stale", tone: "waiting", text: `Sitting in this stage for ${age} days.` });
  const contract = ws.contracts.find((row) => row.dealId === deal.id);
  if (contract && contract.status !== "signed" && (deal.stage === "contract" || deal.stage === "negotiation")) {
    notes.push({ id: "signature", tone: "waiting", text: "Contract signature is still outstanding." });
  }
  const due = outstanding(deal, ws.payments);
  if (deal.stage === "contract" && invoicedTotal(ws.payments, deal.id) > 0 && receivedTotal(ws.payments, deal.id) <= 0) {
    notes.push({ id: "payment", tone: "waiting", text: "The first payment is still outstanding." });
  } else if (due != null && due > 0 && deal.stage === "contract") {
    notes.push({ id: "balance", tone: "waiting", text: "A balance is still outstanding." });
  }
  if (!ws.contacts.find((contact) => contact.id === deal.contactId)?.decisionMaker) {
    notes.push({ id: "maker", tone: "waiting", text: "This deal has no decision-maker recorded." });
  }
  return notes;
}

function days(from: string, to: string) {
  const a = new Date(`${from.slice(0, 10)}T12:00:00`).getTime();
  const b = new Date(`${to.slice(0, 10)}T12:00:00`).getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}

function addDays(iso: string, count: number) {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  date.setDate(date.getDate() + count);
  return date.toISOString().slice(0, 10);
}

export function monthOf(iso: string) {
  return iso.slice(0, 7);
}

export function searchDesk(desk: Desk, query: string) {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const ws = workspace(desk);
  const hits: { kind: string; id: string; title: string; detail: string; screen: string }[] = [];
  for (const lead of visibleLeads(desk)) {
    const company = companyName(ws, lead.companyId);
    const blob = `${lead.name} ${company} ${contactName(ws, lead.contactId)}`.toLowerCase();
    if (blob.includes(needle)) hits.push({ kind: "Lead", id: lead.id, title: lead.name, detail: company, screen: "lead" });
  }
  for (const deal of visibleDeals(desk)) {
    const company = companyName(ws, deal.companyId);
    if (`${deal.name} ${company}`.toLowerCase().includes(needle)) hits.push({ kind: "Deal", id: deal.id, title: deal.name, detail: company, screen: "deal" });
  }
  const companyIds = new Set<string>();
  visibleLeads(desk).forEach((lead) => companyIds.add(lead.companyId));
  visibleDeals(desk).forEach((deal) => companyIds.add(deal.companyId));
  visibleClients(desk).forEach((client) => companyIds.add(client.companyId));
  for (const company of ws.companies) {
    if (!companyIds.has(company.id)) continue;
    if (company.name.toLowerCase().includes(needle)) hits.push({ kind: "Company", id: company.id, title: company.name, detail: company.location || company.industry, screen: "company" });
  }
  for (const contact of ws.contacts) {
    if (!companyIds.has(contact.companyId)) continue;
    if (`${contact.name} ${contact.email} ${contact.phone}`.toLowerCase().includes(needle)) {
      hits.push({ kind: "Contact", id: contact.id, title: contact.name, detail: companyName(ws, contact.companyId), screen: "contact" });
    }
  }
  for (const client of visibleClients(desk)) {
    const company = companyName(ws, client.companyId);
    if (company.toLowerCase().includes(needle)) hits.push({ kind: "Client", id: client.id, title: company, detail: client.status, screen: "client" });
  }
  for (const proposal of ws.proposals) {
    if (!visibleDeals(desk).some((deal) => deal.id === proposal.dealId)) continue;
    if (`${proposal.number} ${proposal.solution}`.toLowerCase().includes(needle)) {
      hits.push({ kind: "Proposal", id: proposal.dealId, title: `${proposal.number} v${proposal.version}`, detail: proposal.status, screen: "deal" });
    }
  }
  const seen = new Set<string>();
  return hits.filter((hit) => {
    const key = `${hit.kind}:${hit.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 8);
}

export function finance(deal: Deal, payments: Desk["workspaces"][number]["payments"]) {
  const estimate = sumEconomics(deal.lines);
  return {
    ...estimate,
    contracted: contracted(deal),
    invoiced: invoicedTotal(payments, deal.id),
    received: receivedTotal(payments, deal.id),
    outstanding: outstanding(deal, payments),
  };
}
