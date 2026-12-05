import { freshDesk } from "./seed";
import { uid } from "./labels";
import { sumEconomics, maxDiscount } from "./money";
import {
  acceptedProposal,
  actor,
  canApprove,
  canAssign,
  canConfigure,
  closingGaps,
  companyName,
  dealMoveError,
  leadMoveError,
} from "./rules";
import type {
  Activity,
  ActivityType,
  Client,
  Company,
  Contact,
  Contract,
  Deal,
  DealStage,
  Desk,
  Lead,
  LeadInput,
  LeadStage,
  LineItem,
  Onboarding,
  OnboardingStage,
  OpenTarget,
  Package,
  PaymentKind,
  Proposal,
  ProposalStatus,
  Result,
  Service,
  Settings,
  Workspace,
} from "./types";
import { TODAY } from "./types";

function omit<T extends object, K extends keyof T>(value: T, keys: readonly K[]): Omit<T, K> {
  const next = { ...value };
  for (const key of keys) delete next[key];
  return next;
}

export type Action =
  | { type: "setUser"; userId: string; workspaceId?: string }
  | { type: "setWorkspace"; workspaceId: string }
  | { type: "reset" }
  | { type: "createLead"; input: LeadInput; companyId?: string }
  | { type: "updateLead"; id: string; patch: Partial<Lead> }
  | { type: "moveLead"; id: string; stage: LeadStage; reason?: string; nurtureDate?: string }
  | { type: "convertLead"; id: string; name?: string; expectedClose?: string }
  | { type: "createDeal"; companyId: string; contactId: string; name: string; ownerId?: string }
  | { type: "updateDeal"; id: string; patch: Partial<Deal> }
  | { type: "addService"; dealId: string; serviceId: string }
  | { type: "addPackage"; dealId: string; packageId: string }
  | { type: "removeLine"; dealId: string; lineId: string }
  | { type: "updateLine"; dealId: string; lineId: string; patch: Partial<LineItem> }
  | { type: "moveDeal"; id: string; stage: DealStage; reason?: string; override?: string }
  | { type: "requestDiscount"; id: string }
  | { type: "approveDiscount"; id: string }
  | { type: "saveProposal"; dealId: string; proposalId?: string; patch?: Partial<Proposal> }
  | { type: "setProposalStatus"; id: string; status: ProposalStatus }
  | { type: "reviseProposal"; id: string; changeNote: string }
  | { type: "saveContract"; dealId: string; patch: Partial<Contract> }
  | { type: "recordPayment"; dealId: string; amount: number; kind: PaymentKind; note: string }
  | { type: "createActivity"; input: Omit<Activity, "id" | "createdAt" | "outcome"> & { outcome?: string } }
  | { type: "completeActivity"; id: string; outcome: string; followUp?: { title: string; due: string; type: ActivityType } }
  | { type: "rescheduleActivity"; id: string; due: string }
  | { type: "cancelActivity"; id: string }
  | { type: "createCompany"; input: Omit<Company, "id"> }
  | { type: "updateCompany"; id: string; patch: Partial<Company> }
  | { type: "createContact"; input: Omit<Contact, "id"> }
  | { type: "updateContact"; id: string; patch: Partial<Contact> }
  | { type: "updateClient"; id: string; patch: Partial<Client> }
  | { type: "moveOnboarding"; id: string; stage: OnboardingStage }
  | { type: "updateOnboarding"; id: string; patch: Partial<Onboarding> }
  | { type: "saveService"; service: Service }
  | { type: "savePackage"; pack: Package }
  | { type: "updateSettings"; patch: Partial<Settings> }
  | { type: "reopenDeal"; id: string; reason: string }
  | { type: "expansionDeal"; clientId: string; name: string; renewal?: boolean }
  | { type: "bulkAssign"; ids: string[]; ownerId: string | null }
  | { type: "importLeads"; rows: Array<LeadInput & { companyId?: string }> };

export function apply(desk: Desk, action: Action): Result {
  if (action.type === "reset") return { ok: true, desk: freshDesk(), notice: "Studio data reset." };
  if (action.type === "setUser") {
    const workspaceId = action.workspaceId ?? desk.workspaceId;
    const ws = desk.workspaces.find((item) => item.id === workspaceId);
    const user = ws?.users.find((item) => item.id === action.userId);
    if (!ws || !user) return fail(desk, "That person is not in this company.");
    return { ok: true, desk: { ...desk, userId: user.id, workspaceId: ws.id }, notice: `Signed in as ${user.name}.` };
  }
  if (action.type === "setWorkspace") {
    const ws = desk.workspaces.find((item) => item.id === action.workspaceId);
    if (!ws) return fail(desk, "That company is not in this studio.");
    const member = ws.users.some((user) => user.id === desk.userId);
    return {
      ok: true,
      desk: { ...desk, workspaceId: ws.id },
      notice: member ? ws.name : `You are not a member of ${ws.name}. Its records stay hidden.`,
    };
  }

  const next = structuredClone(desk);
  const ws = next.workspaces.find((item) => item.id === next.workspaceId);
  const user = ws?.users.find((item) => item.id === next.userId);
  if (!ws || !user) return fail(desk, "You do not belong to this company.");

  switch (action.type) {
    case "createLead":
      return createLead(desk, next, ws, user, action.input, action.companyId);
    case "updateLead":
      return updateLead(desk, next, ws, user, action.id, action.patch);
    case "moveLead":
      return moveLead(desk, next, ws, user, action);
    case "convertLead":
      return convertLead(desk, next, ws, user, action);
    case "createDeal":
      return createDeal(desk, next, ws, user, action);
    case "updateDeal":
      return updateDeal(desk, next, ws, user, action.id, action.patch);
    case "addService":
      return addService(desk, next, ws, user, action.dealId, action.serviceId);
    case "addPackage":
      return addPackage(desk, next, ws, user, action.dealId, action.packageId);
    case "removeLine":
      return mutateLine(desk, next, ws, user, action.dealId, (deal) => {
        deal.lines = deal.lines.filter((line) => line.id !== action.lineId);
      }, "Service removed.");
    case "updateLine":
      return mutateLine(desk, next, ws, user, action.dealId, (deal) => {
        deal.lines = deal.lines.map((line) => (line.id === action.lineId ? { ...line, ...action.patch, id: line.id } : line));
        if (maxDiscount(deal.lines) > ws.settings.discountApprovalPct) deal.discountApproval = deal.discountApproval === "approved" ? "none" : deal.discountApproval;
      }, "Pricing updated.");
    case "moveDeal":
      return moveDeal(desk, next, ws, user, action);
    case "requestDiscount":
      return requestDiscount(desk, next, ws, user, action.id);
    case "approveDiscount":
      return approveDiscount(desk, next, ws, user, action.id);
    case "saveProposal":
      return saveProposal(desk, next, ws, user, action.dealId, action.proposalId, action.patch ?? {});
    case "setProposalStatus":
      return setProposalStatus(desk, next, ws, user, action.id, action.status);
    case "reviseProposal":
      return reviseProposal(desk, next, ws, user, action.id, action.changeNote);
    case "saveContract":
      return saveContract(desk, next, ws, user, action.dealId, action.patch);
    case "recordPayment":
      return recordPayment(desk, next, ws, user, action);
    case "createActivity":
      return createActivity(desk, next, ws, user, action.input);
    case "completeActivity":
      return completeActivity(desk, next, ws, user, action);
    case "rescheduleActivity":
      return rescheduleActivity(desk, next, ws, user, action.id, action.due);
    case "cancelActivity":
      return cancelActivity(desk, next, ws, user, action.id);
    case "createCompany":
      return createCompany(desk, next, ws, user, action.input);
    case "updateCompany":
      return editRecord(desk, next, user, () => {
        const company = ws.companies.find((row) => row.id === action.id);
        if (!company) return "That company is not on this desk.";
        if (!canWriteSales(user)) return "You do not have permission to perform this action.";
        Object.assign(company, action.patch, { id: company.id });
        return null;
      }, "Company updated.");
    case "createContact":
      return createContact(desk, next, ws, user, action.input);
    case "updateContact":
      return editRecord(desk, next, user, () => {
        const contact = ws.contacts.find((row) => row.id === action.id);
        if (!contact) return "That contact is not on this desk.";
        if (!canWriteSales(user)) return "You do not have permission to perform this action.";
        Object.assign(contact, action.patch, { id: contact.id });
        return null;
      }, "Contact updated.");
    case "updateClient":
      return updateClient(desk, next, ws, user, action.id, action.patch);
    case "moveOnboarding":
      return moveOnboarding(desk, next, ws, user, action.id, action.stage);
    case "updateOnboarding":
      return updateOnboarding(desk, next, ws, user, action.id, action.patch);
    case "saveService":
      return saveService(desk, next, ws, user, action.service);
    case "savePackage":
      return savePackage(desk, next, ws, user, action.pack);
    case "updateSettings":
      if (!canConfigure(user)) return deny(desk);
      Object.assign(ws.settings, action.patch);
      audit(ws, user.id, "settings", ws.id, "Settings", "", "Updated", "");
      return ok(next, "Settings saved.");
    case "reopenDeal":
      return reopenDeal(desk, next, ws, user, action.id, action.reason);
    case "expansionDeal":
      return expansionDeal(desk, next, ws, user, action);
    case "bulkAssign":
      return bulkAssign(desk, next, ws, user, action.ids, action.ownerId);
    case "importLeads":
      return importLeads(desk, next, ws, user, action.rows);
    default:
      return fail(desk, "That action is not available.");
  }
}

function fail(desk: Desk, error: string): Result {
  return { ok: false, desk, error };
}

function deny(desk: Desk): Result {
  return fail(desk, "You do not have permission to perform this action.");
}

function ok(desk: Desk, notice: string, open?: OpenTarget): Result {
  return open ? { ok: true, desk, notice, open } : { ok: true, desk, notice };
}

function canWriteSales(user: { role: string }) {
  return user.role === "administrator" || user.role === "manager" || user.role === "salesperson";
}

function owns(user: { id: string; role: string }, ownerId: string | null) {
  return user.role === "administrator" || user.role === "manager" || ownerId === user.id;
}

function audit(ws: Workspace, userId: string, recordKind: string, recordId: string, action: string, previous: string, nextValue: string, reason: string) {
  ws.audits.unshift({
    id: uid("au"),
    at: new Date().toISOString(),
    userId,
    recordKind,
    recordId,
    action,
    previous,
    next: nextValue,
    reason,
  });
}

function stamp(record: { updatedAt: string }) {
  record.updatedAt = TODAY;
}

function assignOwner(ws: Workspace, requested: string | null, user: { id: string; role: string }) {
  if (requested) return requested;
  if (user.role === "salesperson") return user.id;
  if (ws.settings.assignment === "round_robin") {
    const roster = ws.users.filter((person) => person.role === "salesperson");
    if (roster.length === 0) return null;
    const index = ws.settings.robinCursor % roster.length;
    ws.settings.robinCursor = index + 1;
    return roster[index].id;
  }
  return null;
}

function createLead(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, input: LeadInput, companyId?: string): Result {
  if (!canWriteSales(user)) return deny(original);
  const name = input.name.trim() || input.companyName.trim();
  if (!name) return fail(original, "A lead needs a name.");
  let company = companyId ? ws.companies.find((row) => row.id === companyId) : undefined;
  if (companyId && !company) return fail(original, "That company is not on this desk.");
  if (!company) {
    const companyNameInput = input.companyName.trim();
    if (!companyNameInput) return fail(original, "A lead needs a company.");
    const existing = ws.companies.find((row) => row.name.toLowerCase() === companyNameInput.toLowerCase());
    if (existing) return fail(original, `A company named ${existing.name} already exists.`);
    company = {
      id: uid("c"),
      name: companyNameInput,
      industry: input.industry.trim(),
      website: input.website.trim(),
      size: "",
      location: input.location.trim(),
      description: "",
    };
    ws.companies.push(company);
  }
  const email = input.email.trim().toLowerCase();
  let contact = ws.contacts.find((row) => row.companyId === company!.id && email && row.email.toLowerCase() === email);
  if (!contact && input.contactName.trim()) {
    contact = {
      id: uid("k"),
      companyId: company.id,
      name: input.contactName.trim(),
      title: input.contactTitle.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim(),
      decisionMaker: false,
      finance: false,
    };
    ws.contacts.push(contact);
  }
  if (!contact) return fail(original, "A lead needs a contact.");
  const ownerId = assignOwner(ws, input.ownerId, user);
  const record: Lead = {
    id: uid("l"),
    name,
    companyId: company.id,
    contactId: contact.id,
    source: input.source,
    services: input.services,
    stage: "new",
    ownerId,
    priority: input.priority,
    budgetMin: input.budgetMin,
    budgetMax: input.budgetMax,
    currency: ws.settings.currency,
    challenges: "",
    currentSetup: "",
    outcomes: "",
    startDate: "",
    timeline: "",
    requirements: input.notes.trim(),
    qualification: { need: false, decision: false, budget: false, interest: false, timeline: false },
    disqualifyReason: "",
    nurtureReason: "",
    nurtureDate: "",
    convertedDealId: null,
    createdAt: TODAY,
    updatedAt: TODAY,
  };
  ws.leads.unshift(record);
  audit(ws, user.id, "lead", record.id, "Created", "", "New lead", "");
  return ok(next, "Lead added.", { screen: "lead", id: record.id });
}

function updateLead(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, patch: Partial<Lead>): Result {
  const lead = ws.leads.find((row) => row.id === id);
  if (!lead) return fail(original, "That lead is not on this desk.");
  if (!owns(user, lead.ownerId)) return deny(original);
  Object.assign(lead, omit(patch, ["stage", "convertedDealId", "id", "createdAt"]));
  stamp(lead);
  return ok(next, "Lead updated.");
}

function moveLead(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "moveLead" }>): Result {
  const lead = ws.leads.find((row) => row.id === action.id);
  if (!lead) return fail(original, "That lead is not on this desk.");
  if (!owns(user, lead.ownerId)) return deny(original);
  const error = leadMoveError(lead, action.stage, ws.settings, { reason: action.reason, nurtureDate: action.nurtureDate });
  if (error) return fail(original, error);
  if (action.stage === "qualified") {
    const gap = ws.settings.qualificationRequired.filter((key) => !lead.qualification[key]);
    if (gap.length) return fail(original, "Qualification is missing required answers.");
  }
  const previous = ws.settings.leadLabels[lead.stage];
  lead.stage = action.stage;
  if (action.stage === "disqualified") lead.disqualifyReason = action.reason?.trim() ?? "";
  if (action.stage === "nurture") {
    lead.nurtureReason = action.reason?.trim() ?? "";
    lead.nurtureDate = action.nurtureDate ?? "";
    ws.activities.unshift({
      id: uid("a"),
      type: "followup",
      title: "Nurture follow-up",
      recordKind: "lead",
      recordId: lead.id,
      ownerId: lead.ownerId ?? user.id,
      due: lead.nurtureDate,
      start: "",
      end: "",
      description: lead.nurtureReason,
      outcome: "",
      status: "pending",
      reminder: true,
      createdAt: TODAY,
    });
  }
  stamp(lead);
  audit(ws, user.id, "lead", lead.id, "Stage", previous, ws.settings.leadLabels[action.stage], action.reason?.trim() ?? "");
  return ok(next, `Moved to ${ws.settings.leadLabels[action.stage]}.`);
}

function convertLead(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "convertLead" }>): Result {
  const lead = ws.leads.find((row) => row.id === action.id);
  if (!lead) return fail(original, "That lead is not on this desk.");
  if (!owns(user, lead.ownerId) && user.role !== "manager" && user.role !== "administrator") return deny(original);
  if (lead.convertedDealId || lead.stage === "converted") return fail(original, "This lead has already been converted.");
  if (lead.stage !== "qualified") return fail(original, "Qualify the lead before converting.");
  const lines = lead.services
    .map((serviceId) => ws.services.find((service) => service.id === serviceId))
    .filter((service): service is Service => Boolean(service))
    .map(lineFromService);
  const record = blankDeal({
    name: action.name?.trim() || companyName(ws, lead.companyId),
    companyId: lead.companyId,
    contactId: lead.contactId,
    leadId: lead.id,
    ownerId: lead.ownerId ?? user.id,
    lines,
    expectedClose: action.expectedClose ?? "",
  });
  record.discovery.budget = lead.budgetMax != null ? `${lead.budgetMin ?? "?"}–${lead.budgetMax} ${lead.currency}` : "";
  record.discovery.problems = lead.challenges;
  record.discovery.outcomes = lead.outcomes;
  record.discovery.start = lead.startDate;
  ws.deals.unshift(record);
  lead.stage = "converted";
  lead.convertedDealId = record.id;
  stamp(lead);
  audit(ws, user.id, "lead", lead.id, "Converted", "Qualified", record.name, "");
  audit(ws, user.id, "deal", record.id, "Created", "", "From lead", lead.id);
  return ok(next, "Deal created from the lead.", { screen: "deal", id: record.id });
}

function createDeal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "createDeal" }>): Result {
  if (!canWriteSales(user)) return deny(original);
  if (!ws.companies.some((company) => company.id === action.companyId)) return fail(original, "Choose a company.");
  if (!ws.contacts.some((contact) => contact.id === action.contactId && contact.companyId === action.companyId)) return fail(original, "Choose a contact at that company.");
  const record = blankDeal({
    name: action.name.trim() || companyName(ws, action.companyId),
    companyId: action.companyId,
    contactId: action.contactId,
    leadId: null,
    ownerId: action.ownerId || user.id,
    lines: [],
    expectedClose: "",
  });
  ws.deals.unshift(record);
  audit(ws, user.id, "deal", record.id, "Created", "", record.name, "");
  return ok(next, "Deal created.", { screen: "deal", id: record.id });
}

function updateDeal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, patch: Partial<Deal>): Result {
  const deal = ws.deals.find((row) => row.id === id);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId)) return deny(original);
  const previousOwner = deal.ownerId;
  Object.assign(deal, omit(patch, ["stage", "id", "lines", "contractValue", "wonAt", "lostAt", "clientId"]));
  if (patch.ownerId && patch.ownerId !== previousOwner) {
    audit(ws, user.id, "deal", deal.id, "Owner", previousOwner, patch.ownerId, "");
  }
  stamp(deal);
  return ok(next, "Deal updated.");
}

function addService(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, dealId: string, serviceId: string): Result {
  const service = ws.services.find((row) => row.id === serviceId);
  if (!service) return fail(original, "That service is not in the catalogue.");
  if (!service.active) return fail(original, "That service is inactive.");
  return mutateLine(original, next, ws, user, dealId, (deal) => {
    deal.lines.push(lineFromService(service));
  }, `${service.name} added.`);
}

function addPackage(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, dealId: string, packageId: string): Result {
  const pack = ws.packages.find((row) => row.id === packageId);
  if (!pack || !pack.active) return fail(original, "That package is not available.");
  const includes = pack.serviceIds.map((id) => ws.services.find((service) => service.id === id)?.name ?? id);
  return mutateLine(original, next, ws, user, dealId, (deal) => {
    deal.lines.push({
      id: uid("ln"),
      serviceId: null,
      packageId: pack.id,
      name: pack.name,
      includes,
      billing: pack.billing,
      price: pack.price,
      quantity: 1,
      discountPct: pack.discountPct,
      setupFee: 0,
      durationMonths: pack.durationMonths,
      intervalMonths: 1,
      currency: pack.currency,
    });
    if (pack.discountPct > ws.settings.discountApprovalPct) deal.discountApproval = "none";
  }, `${pack.name} added.`);
}

function mutateLine(
  original: Desk,
  next: Desk,
  ws: Workspace,
  user: NonNullable<ReturnType<typeof actor>>,
  dealId: string,
  change: (deal: Deal) => void,
  notice: string,
): Result {
  const deal = ws.deals.find((row) => row.id === dealId);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId)) return deny(original);
  if (deal.stage === "won" || deal.stage === "lost") return fail(original, "Reopen the deal before changing services.");
  const before = sumEconomics(deal.lines).tcv;
  change(deal);
  const after = sumEconomics(deal.lines).tcv;
  if (before !== after) audit(ws, user.id, "deal", deal.id, "Value", String(before), String(after), "");
  if (maxDiscount(deal.lines) > ws.settings.discountApprovalPct && deal.discountApproval === "approved") deal.discountApproval = "none";
  stamp(deal);
  return ok(next, notice);
}

function moveDeal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "moveDeal" }>): Result {
  const deal = ws.deals.find((row) => row.id === action.id);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId)) return deny(original);
  const error = dealMoveError(deal, action.stage, ws, { reason: action.reason, override: action.override });
  if (error) return fail(original, error);
  if (action.stage === "won") return closeWon(original, next, ws, user, deal, action.override);
  const previous = ws.settings.dealLabels[deal.stage];
  if (action.stage === "lost") {
    deal.stageBeforeTerminal = deal.stage === "lost" ? deal.stageBeforeTerminal : deal.stage;
    deal.stage = "lost";
    deal.lostAt = TODAY;
    deal.lostReason = action.reason?.trim() ?? "";
    stamp(deal);
    audit(ws, user.id, "deal", deal.id, "Lost", previous, "Lost", deal.lostReason);
    return ok(next, "Deal marked lost.");
  }
  deal.stage = action.stage;
  deal.stageEnteredAt = TODAY;
  stamp(deal);
  audit(ws, user.id, "deal", deal.id, "Stage", previous, ws.settings.dealLabels[action.stage], "");
  return ok(next, `Moved to ${ws.settings.dealLabels[action.stage]}.`);
}

function closeWon(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, deal: Deal, override?: string): Result {
  const gaps = closingGaps(deal, ws);
  if (gaps.length) {
    if (!override?.trim()) return fail(original, gaps[0]);
    if (!canApprove(user)) return deny(original);
    deal.overrideReason = override.trim();
    audit(ws, user.id, "deal", deal.id, "Override", "", override.trim(), override.trim());
  }
  const previous = ws.settings.dealLabels[deal.stage];
  deal.stageBeforeTerminal = deal.stage;
  deal.stage = "won";
  deal.wonAt = TODAY;
  if (deal.contractValue == null) {
    const accepted = acceptedProposal(ws.proposals, deal.id);
    deal.contractValue = accepted ? sumEconomics(accepted.lines).tcv : sumEconomics(deal.lines).tcv;
  }
  let client = ws.clients.find((row) => row.companyId === deal.companyId);
  if (!client) {
    const manager = ws.users.find((person) => person.role === "account");
    client = {
      id: uid("cl"),
      companyId: deal.companyId,
      contactId: deal.contactId,
      ownerId: manager?.id ?? deal.ownerId,
      dealIds: [deal.id],
      status: "pending",
      acquiredAt: TODAY,
      notes: "",
    };
    ws.clients.push(client);
  } else if (!client.dealIds.includes(deal.id)) {
    client.dealIds.push(deal.id);
  }
  deal.clientId = client.id;
  let onboarding = ws.onboardings.find((row) => row.dealId === deal.id);
  if (!onboarding) {
    onboarding = {
      id: uid("o"),
      clientId: client.id,
      dealId: deal.id,
      stage: "handover",
      managerId: client.ownerId,
      billingName: companyName(ws, deal.companyId),
      billingEmail: ws.contacts.find((contact) => contact.id === deal.contactId)?.email ?? "",
      promises: deal.promises,
      conditions: "",
      expectations: deal.discovery.outcomes,
      questions: "",
    };
    ws.onboardings.push(onboarding);
  }
  stamp(deal);
  audit(ws, user.id, "deal", deal.id, "Won", previous, "Won", deal.overrideReason);
  return ok(next, "Deal won. Onboarding is open.", { screen: "onboarding", id: onboarding.id });
}

function requestDiscount(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string): Result {
  const deal = ws.deals.find((row) => row.id === id);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId)) return deny(original);
  if (maxDiscount(deal.lines) <= ws.settings.discountApprovalPct) return fail(original, "This discount is inside the approval limit.");
  deal.discountApproval = "requested";
  audit(ws, user.id, "deal", deal.id, "Approval", "none", "requested", `${maxDiscount(deal.lines)}%`);
  return ok(next, "Approval requested.");
}

function approveDiscount(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string): Result {
  if (!canApprove(user)) return deny(original);
  const deal = ws.deals.find((row) => row.id === id);
  if (!deal) return fail(original, "That deal is not on this desk.");
  deal.discountApproval = "approved";
  audit(ws, user.id, "deal", deal.id, "Approval", "requested", "approved", `${maxDiscount(deal.lines)}%`);
  return ok(next, "Discount approved.");
}

function saveProposal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, dealId: string, proposalId: string | undefined, patch: Partial<Proposal>): Result {
  const deal = ws.deals.find((row) => row.id === dealId);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId)) return deny(original);
  if (deal.lines.length === 0) return fail(original, "Add a service before writing a proposal.");
  const existing = proposalId ? ws.proposals.find((row) => row.id === proposalId && row.dealId === dealId) : undefined;
  if (proposalId && !existing) return fail(original, "That proposal is not on this deal.");
  if (existing && existing.status !== "draft" && existing.status !== "ready") return fail(original, "Revise the proposal instead of editing a sent version.");
  if (existing) {
    Object.assign(existing, patch, { id: existing.id, dealId, lines: existing.lines.map((line) => ({ ...line })) });
    return ok(next, "Proposal saved.");
  }
  const numbers = ws.proposals.map((row) => Number(row.number.replace(/\D/g, ""))).filter((value) => !Number.isNaN(value));
  const proposal: Proposal = {
    id: uid("pr"),
    dealId,
    number: `P-${Math.max(2400, ...numbers, 0) + 1}`,
    version: 1,
    status: "draft",
    issuedOn: TODAY,
    validUntil: "",
    intro: patch.intro ?? "Prepared for the conversation we have already had.",
    challenges: patch.challenges ?? deal.discovery.problems,
    solution: patch.solution ?? deal.lines.map((line) => line.name).join(", "),
    terms: patch.terms ?? "",
    durationNote: patch.durationNote ?? "",
    assumptions: patch.assumptions ?? "Third-party media spend and hosting are excluded.",
    lines: deal.lines.map((line) => ({ ...line, includes: [...line.includes], id: uid("ln") })),
    createdBy: user.id,
    createdAt: TODAY,
    changeNote: patch.changeNote ?? "Draft",
  };
  ws.proposals.unshift(proposal);
  audit(ws, user.id, "proposal", proposal.id, "Proposal", "", proposal.number, "");
  return ok(next, "Proposal draft saved.", { screen: "deal", id: dealId });
}

function setProposalStatus(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, status: ProposalStatus): Result {
  const proposal = ws.proposals.find((row) => row.id === id);
  if (!proposal) return fail(original, "That proposal is not on this desk.");
  const deal = ws.deals.find((row) => row.id === proposal.dealId);
  if (!deal || !owns(user, deal.ownerId)) return deny(original);
  if (status === "revised") return fail(original, "Use Revise to create a new version.");
  const previous = proposal.status;
  proposal.status = status;
  if (status === "sent" && !proposal.issuedOn) proposal.issuedOn = TODAY;
  if (status === "accepted" && deal.contractValue == null) {
    deal.contractValue = sumEconomics(proposal.lines).tcv;
    audit(ws, user.id, "deal", deal.id, "Contract value", "", String(deal.contractValue), proposal.number);
  }
  audit(ws, user.id, "proposal", proposal.id, "Proposal status", previous, status, "");
  return ok(next, "Proposal updated.");
}

function reviseProposal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, changeNote: string): Result {
  const proposal = ws.proposals.find((row) => row.id === id);
  if (!proposal) return fail(original, "That proposal is not on this desk.");
  const deal = ws.deals.find((row) => row.id === proposal.dealId);
  if (!deal || !owns(user, deal.ownerId)) return deny(original);
  if (!changeNote.trim()) return fail(original, "Say what changed.");
  if (proposal.status !== "accepted") proposal.status = "revised";
  const copy: Proposal = {
    ...proposal,
    id: uid("pr"),
    version: proposal.version + 1,
    status: "draft",
    lines: proposal.lines.map((line) => ({ ...line, includes: [...line.includes], id: uid("ln") })),
    createdBy: user.id,
    createdAt: TODAY,
    changeNote: changeNote.trim(),
  };
  ws.proposals.unshift(copy);
  audit(ws, user.id, "proposal", copy.id, "Revision", `v${proposal.version}`, `v${copy.version}`, changeNote.trim());
  return ok(next, `Version ${copy.version} saved as a draft.`);
}

function saveContract(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, dealId: string, patch: Partial<Contract>): Result {
  const deal = ws.deals.find((row) => row.id === dealId);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId)) return deny(original);
  const current = ws.contracts.find((row) => row.dealId === dealId);
  const previous = current?.status ?? "";
  if (current) Object.assign(current, patch, { id: current.id, dealId });
  else {
    ws.contracts.unshift({
      id: uid("ct"),
      dealId,
      clientId: deal.clientId,
      status: patch.status ?? "preparing",
      start: patch.start ?? "",
      end: patch.end ?? "",
      terms: patch.terms ?? "",
      cancellation: patch.cancellation ?? "",
      signedOn: patch.signedOn ?? "",
      fileName: patch.fileName ?? "",
    });
  }
  const saved = ws.contracts.find((row) => row.dealId === dealId)!;
  if (saved.status === "signed" && !saved.signedOn) saved.signedOn = TODAY;
  audit(ws, user.id, "contract", saved.id, "Contract", previous, saved.status, saved.fileName);
  return ok(next, saved.fileName ? "Contract updated. The file name is recorded. The file itself stays on this computer." : "Contract updated.");
}

function recordPayment(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "recordPayment" }>): Result {
  const deal = ws.deals.find((row) => row.id === action.dealId);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (!owns(user, deal.ownerId) && !canApprove(user)) return deny(original);
  if (!(action.amount > 0)) return fail(original, "Enter an amount.");
  ws.payments.unshift({
    id: uid("pay"),
    dealId: deal.id,
    amount: action.amount,
    currency: deal.currency,
    kind: action.kind,
    at: TODAY,
    note: action.note.trim(),
  });
  audit(ws, user.id, "payment", deal.id, action.kind === "received" ? "Payment received" : "Invoice", "", String(action.amount), action.note.trim());
  return ok(next, action.kind === "received" ? "Payment recorded." : "Invoice recorded. This does not mark the deal as paid.");
}

function createActivity(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, input: Extract<Action, { type: "createActivity" }>["input"]): Result {
  if (!input.title.trim()) return fail(original, "An activity needs a title.");
  if (!input.recordId) return fail(original, "Attach the activity to a record.");
  const activity: Activity = {
    id: uid("a"),
    type: input.type,
    title: input.title.trim(),
    recordKind: input.recordKind,
    recordId: input.recordId,
    ownerId: input.ownerId || user.id,
    due: input.due,
    start: input.start,
    end: input.end,
    description: input.description,
    outcome: input.outcome ?? "",
    status: input.status ?? (input.type === "note" ? "completed" : "pending"),
    reminder: input.reminder,
    createdAt: TODAY,
  };
  ws.activities.unshift(activity);
  return ok(next, activity.type === "note" ? "Note added." : "Activity scheduled.");
}

function completeActivity(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "completeActivity" }>): Result {
  const activity = ws.activities.find((row) => row.id === action.id);
  if (!activity) return fail(original, "That activity is not on this desk.");
  if (activity.ownerId !== user.id && !canApprove(user)) return deny(original);
  activity.status = "completed";
  activity.outcome = action.outcome.trim();
  if (action.followUp?.due) {
    ws.activities.unshift({
      id: uid("a"),
      type: action.followUp.type,
      title: action.followUp.title.trim() || "Follow-up",
      recordKind: activity.recordKind,
      recordId: activity.recordId,
      ownerId: activity.ownerId,
      due: action.followUp.due,
      start: "",
      end: "",
      description: "",
      outcome: "",
      status: "pending",
      reminder: true,
      createdAt: TODAY,
    });
  }
  return ok(next, "Activity completed.");
}

function rescheduleActivity(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, due: string): Result {
  const activity = ws.activities.find((row) => row.id === id);
  if (!activity) return fail(original, "That activity is not on this desk.");
  if (activity.ownerId !== user.id && !canApprove(user)) return deny(original);
  if (!due) return fail(original, "Choose a new date.");
  activity.due = due;
  activity.status = "pending";
  return ok(next, "Activity rescheduled.");
}

function cancelActivity(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string): Result {
  const activity = ws.activities.find((row) => row.id === id);
  if (!activity) return fail(original, "That activity is not on this desk.");
  if (activity.ownerId !== user.id && !canApprove(user)) return deny(original);
  activity.status = "cancelled";
  return ok(next, "Activity cancelled.");
}

function createCompany(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, input: Omit<Company, "id">): Result {
  if (!canWriteSales(user)) return deny(original);
  const name = input.name.trim();
  if (!name) return fail(original, "A company needs a name.");
  const existing = ws.companies.find((company) => company.name.toLowerCase() === name.toLowerCase());
  if (existing) return fail(original, `A company named ${existing.name} already exists.`);
  const company = { ...input, id: uid("c"), name };
  ws.companies.unshift(company);
  return ok(next, "Company added.", { screen: "company", id: company.id });
}

function createContact(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, input: Omit<Contact, "id">): Result {
  if (!canWriteSales(user)) return deny(original);
  if (!input.name.trim()) return fail(original, "A contact needs a name.");
  if (!ws.companies.some((company) => company.id === input.companyId)) return fail(original, "Choose a company.");
  const email = input.email.trim().toLowerCase();
  if (email && ws.contacts.some((contact) => contact.companyId === input.companyId && contact.email.toLowerCase() === email)) {
    return fail(original, "That email is already on this company.");
  }
  const contact = { ...input, id: uid("k"), name: input.name.trim() };
  ws.contacts.unshift(contact);
  return ok(next, "Contact added.", { screen: "contact", id: contact.id });
}

function editRecord(original: Desk, next: Desk, _user: NonNullable<ReturnType<typeof actor>>, run: () => string | null, notice: string): Result {
  const error = run();
  if (error) return error.startsWith("You do not") ? deny(original) : fail(original, error);
  return ok(next, notice);
}

function updateClient(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, patch: Partial<Client>): Result {
  const client = ws.clients.find((row) => row.id === id);
  if (!client) return fail(original, "That client is not on this desk.");
  const allowed = canApprove(user) || (user.role === "account" && client.ownerId === user.id) || ws.deals.some((deal) => client.dealIds.includes(deal.id) && deal.ownerId === user.id);
  if (!allowed) return deny(original);
  const previous = client.status;
  Object.assign(client, omit(patch, ["id", "dealIds", "companyId"]));
  if (patch.status && patch.status !== previous) audit(ws, user.id, "client", client.id, "Client status", previous, patch.status, "");
  return ok(next, "Client updated.");
}

function moveOnboarding(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, stage: OnboardingStage): Result {
  const record = ws.onboardings.find((row) => row.id === id);
  if (!record) return fail(original, "That onboarding is not on this desk.");
  const client = ws.clients.find((row) => row.id === record.clientId);
  const allowed = canApprove(user) || record.managerId === user.id || client?.ownerId === user.id;
  if (!allowed) return deny(original);
  const previous = record.stage;
  record.stage = stage;
  if (stage === "complete" && client && client.status === "pending") {
    client.status = "active";
    audit(ws, user.id, "client", client.id, "Client status", "pending", "active", "Onboarding complete");
  }
  audit(ws, user.id, "onboarding", record.id, "Onboarding", previous, stage, "");
  return ok(next, stage === "complete" ? "Onboarding complete." : "Onboarding updated.");
}

function updateOnboarding(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, patch: Partial<Onboarding>): Result {
  const record = ws.onboardings.find((row) => row.id === id);
  if (!record) return fail(original, "That onboarding is not on this desk.");
  const client = ws.clients.find((row) => row.id === record.clientId);
  const allowed = canApprove(user) || record.managerId === user.id || client?.ownerId === user.id;
  if (!allowed) return deny(original);
  Object.assign(record, omit(patch, ["id", "clientId", "dealId", "stage"]));
  return ok(next, "Handover notes saved.");
}

function saveService(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, service: Service): Result {
  if (!canConfigure(user)) return deny(original);
  if (!service.name.trim()) return fail(original, "A service needs a name.");
  const index = ws.services.findIndex((row) => row.id === service.id);
  if (index >= 0) ws.services[index] = { ...service, name: service.name.trim() };
  else ws.services.unshift({ ...service, id: service.id || uid("s"), name: service.name.trim() });
  return ok(next, "Service saved. Open deals keep the price they already have.");
}

function savePackage(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, pack: Package): Result {
  if (!canConfigure(user)) return deny(original);
  if (!pack.name.trim()) return fail(original, "A package needs a name.");
  const index = ws.packages.findIndex((row) => row.id === pack.id);
  if (index >= 0) ws.packages[index] = { ...pack, name: pack.name.trim() };
  else ws.packages.unshift({ ...pack, id: pack.id || uid("p"), name: pack.name.trim() });
  return ok(next, "Package saved.");
}

function reopenDeal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, id: string, reason: string): Result {
  if (!canApprove(user)) return deny(original);
  const deal = ws.deals.find((row) => row.id === id);
  if (!deal) return fail(original, "That deal is not on this desk.");
  if (deal.stage !== "lost") return fail(original, "Only a lost deal can be reopened.");
  if (!reason.trim()) return fail(original, "Reopening needs a reason.");
  const previous = deal.stage;
  deal.stage = deal.stageBeforeTerminal && deal.stageBeforeTerminal !== "lost" && deal.stageBeforeTerminal !== "won" ? deal.stageBeforeTerminal : "negotiation";
  deal.stageEnteredAt = TODAY;
  stamp(deal);
  audit(ws, user.id, "deal", deal.id, "Reopened", previous, ws.settings.dealLabels[deal.stage], reason.trim());
  return ok(next, "Deal reopened. The lost record stays in the history.");
}

function expansionDeal(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, action: Extract<Action, { type: "expansionDeal" }>): Result {
  const client = ws.clients.find((row) => row.id === action.clientId);
  if (!client) return fail(original, "That client is not on this desk.");
  const allowed = canApprove(user) || client.ownerId === user.id || ws.deals.some((deal) => client.dealIds.includes(deal.id) && deal.ownerId === user.id);
  if (!allowed) return deny(original);
  const record = blankDeal({
    name: action.name.trim() || `${action.renewal ? "Renewal" : "Expansion"} · ${companyName(ws, client.companyId)}`,
    companyId: client.companyId,
    contactId: client.contactId,
    leadId: null,
    ownerId: user.role === "salesperson" ? user.id : client.ownerId,
    lines: [],
    expectedClose: "",
  });
  record.clientId = client.id;
  record.expansion = !action.renewal;
  record.renewal = Boolean(action.renewal);
  if (action.renewal) {
    const previous = ws.deals.find((deal) => client.dealIds.includes(deal.id) && deal.stage === "won");
    if (previous) record.lines = previous.lines.map((line) => ({ ...line, includes: [...line.includes], id: uid("ln") }));
  }
  ws.deals.unshift(record);
  if (!client.dealIds.includes(record.id)) client.dealIds.push(record.id);
  audit(ws, user.id, "deal", record.id, action.renewal ? "Renewal" : "Expansion", client.id, record.name, "No new lead was created.");
  return ok(next, action.renewal ? "Renewal opportunity recorded. The current contract is unchanged." : "Expansion deal created.", { screen: "deal", id: record.id });
}

function bulkAssign(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, ids: string[], ownerId: string | null): Result {
  if (!canAssign(user)) return deny(original);
  let count = 0;
  for (const id of ids) {
    const lead = ws.leads.find((row) => row.id === id);
    if (!lead || lead.stage === "converted") continue;
    const previous = lead.ownerId ?? "";
    lead.ownerId = ownerId;
    stamp(lead);
    audit(ws, user.id, "lead", lead.id, "Assignment", previous, ownerId ?? "", "");
    count += 1;
  }
  if (!count) return fail(original, "Nothing to assign.");
  return ok(next, count === 1 ? "Lead assigned." : `${count} leads assigned.`);
}

function importLeads(original: Desk, next: Desk, ws: Workspace, user: NonNullable<ReturnType<typeof actor>>, rows: Array<LeadInput & { companyId?: string }>): Result {
  if (!canWriteSales(user)) return deny(original);
  let done = 0;
  const errors: string[] = [];
  rows.forEach((row, index) => {
    const result = createLead(next, next, ws, user, row, row.companyId);
    if (result.ok) done += 1;
    else errors.push(`Row ${index + 1}: ${result.error}`);
  });
  if (!done) return fail(original, errors[0] ?? "Nothing to import.");
  return ok(next, errors.length ? `Imported ${done}. ${errors.length} skipped. ${errors[0]}` : `Imported ${done}.`);
}

function lineFromService(service: Service): LineItem {
  const quote = service.model === "custom_quote";
  return {
    id: uid("ln"),
    serviceId: service.id,
    packageId: null,
    name: service.name,
    includes: [],
    billing: quote ? "once" : service.billing,
    price: quote ? 0 : service.price,
    quantity: 1,
    discountPct: 0,
    setupFee: service.setupFee,
    durationMonths: service.durationMonths || 1,
    intervalMonths: service.intervalMonths || 1,
    currency: service.currency,
  };
}

function blankDeal(input: { name: string; companyId: string; contactId: string; leadId: string | null; ownerId: string; lines: LineItem[]; expectedClose: string }): Deal {
  return {
    id: uid("d"),
    name: input.name,
    companyId: input.companyId,
    contactId: input.contactId,
    leadId: input.leadId,
    clientId: null,
    ownerId: input.ownerId,
    stage: "discovery",
    stageBeforeTerminal: null,
    lines: input.lines,
    currency: "USD",
    expectedClose: input.expectedClose,
    probability: null,
    stageEnteredAt: TODAY,
    discovery: { meetingDate: "", objectives: "", problems: "", audience: "", outcomes: "", existing: "", stakeholders: "", process: "", budget: "", start: "" },
    contractValue: null,
    discountApproval: "none",
    lostReason: "",
    competitor: "",
    objection: "",
    lostNotes: "",
    overrideReason: "",
    promises: "",
    wonAt: "",
    lostAt: "",
    createdAt: TODAY,
    updatedAt: TODAY,
    expansion: false,
    renewal: false,
  };
}
