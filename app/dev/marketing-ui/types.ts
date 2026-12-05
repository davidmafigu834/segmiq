/** Local marketing studio types. These records never leave the browser. */

export const TODAY = "2026-12-04";
export const STORAGE_KEY = "mkt-studio-v1";

export type Role = "administrator" | "manager" | "salesperson" | "account";

export type LeadStage =
  | "new"
  | "attempted"
  | "contacted"
  | "assessment"
  | "qualified"
  | "disqualified"
  | "nurture"
  | "converted";

export type DealStage =
  | "discovery"
  | "solution"
  | "proposal"
  | "review"
  | "negotiation"
  | "contract"
  | "won"
  | "lost";

export type Source =
  | "facebook"
  | "instagram"
  | "whatsapp"
  | "website"
  | "linkedin"
  | "referral"
  | "walkin"
  | "phone"
  | "email"
  | "other";

export type Priority = "low" | "normal" | "high";

export type Billing = "once" | "monthly" | "quarterly" | "annual" | "custom";

export type PricingModel = Billing | "custom_quote";

export type ActivityType = "call" | "whatsapp" | "email" | "meeting" | "followup" | "task" | "note" | "other";

export type ActivityStatus = "pending" | "progress" | "completed" | "cancelled";

export type ProposalStatus = "draft" | "ready" | "sent" | "viewed" | "accepted" | "rejected" | "expired" | "revised";

export type ContractStatus = "preparing" | "issued" | "signed";

export type PaymentKind = "invoice" | "received";

export type ClientStatus = "pending" | "active" | "hold" | "completed" | "cancelled";

export type OnboardingStage = "handover" | "info" | "assignment" | "setup" | "review" | "complete";

export type RecordKind = "lead" | "deal" | "company" | "contact" | "client";

export type QualKey = "need" | "decision" | "budget" | "interest" | "timeline";

export type User = {
  id: string;
  name: string;
  role: Role;
  title: string;
};

export type Company = {
  id: string;
  name: string;
  industry: string;
  website: string;
  size: string;
  location: string;
  description: string;
};

export type Contact = {
  id: string;
  companyId: string;
  name: string;
  title: string;
  email: string;
  phone: string;
  whatsapp: string;
  decisionMaker: boolean;
  finance: boolean;
};

export type Qualification = Record<QualKey, boolean>;

export type Lead = {
  id: string;
  name: string;
  companyId: string;
  contactId: string;
  source: Source;
  services: string[];
  stage: LeadStage;
  ownerId: string | null;
  priority: Priority;
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  challenges: string;
  currentSetup: string;
  outcomes: string;
  startDate: string;
  timeline: string;
  requirements: string;
  qualification: Qualification;
  disqualifyReason: string;
  nurtureReason: string;
  nurtureDate: string;
  convertedDealId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LineItem = {
  id: string;
  serviceId: string | null;
  packageId: string | null;
  name: string;
  includes: string[];
  billing: Billing;
  price: number;
  quantity: number;
  discountPct: number;
  setupFee: number;
  durationMonths: number;
  intervalMonths: number;
  currency: string;
};

export type DealType = "unset" | "recurring" | "project" | "mixed";

export type Approval = "none" | "requested" | "approved";

export type Discovery = {
  meetingDate: string;
  objectives: string;
  problems: string;
  audience: string;
  outcomes: string;
  existing: string;
  stakeholders: string;
  process: string;
  budget: string;
  start: string;
};

export type Deal = {
  id: string;
  name: string;
  companyId: string;
  contactId: string;
  leadId: string | null;
  clientId: string | null;
  ownerId: string;
  stage: DealStage;
  stageBeforeTerminal: DealStage | null;
  lines: LineItem[];
  currency: string;
  expectedClose: string;
  probability: number | null;
  stageEnteredAt: string;
  discovery: Discovery;
  contractValue: number | null;
  discountApproval: Approval;
  lostReason: string;
  competitor: string;
  objection: string;
  lostNotes: string;
  overrideReason: string;
  promises: string;
  wonAt: string;
  lostAt: string;
  createdAt: string;
  updatedAt: string;
  expansion: boolean;
  renewal: boolean;
};

export type Proposal = {
  id: string;
  dealId: string;
  number: string;
  version: number;
  status: ProposalStatus;
  issuedOn: string;
  validUntil: string;
  intro: string;
  challenges: string;
  solution: string;
  terms: string;
  durationNote: string;
  assumptions: string;
  lines: LineItem[];
  createdBy: string;
  createdAt: string;
  changeNote: string;
};

export type Contract = {
  id: string;
  dealId: string;
  clientId: string | null;
  status: ContractStatus;
  start: string;
  end: string;
  terms: string;
  cancellation: string;
  signedOn: string;
  fileName: string;
};

export type Payment = {
  id: string;
  dealId: string;
  amount: number;
  currency: string;
  kind: PaymentKind;
  at: string;
  note: string;
};

export type Activity = {
  id: string;
  type: ActivityType;
  title: string;
  recordKind: RecordKind;
  recordId: string;
  ownerId: string;
  due: string;
  start: string;
  end: string;
  description: string;
  outcome: string;
  status: ActivityStatus;
  reminder: boolean;
  createdAt: string;
};

export type Client = {
  id: string;
  companyId: string;
  contactId: string;
  ownerId: string;
  dealIds: string[];
  status: ClientStatus;
  acquiredAt: string;
  notes: string;
};

export type Onboarding = {
  id: string;
  clientId: string;
  dealId: string;
  stage: OnboardingStage;
  managerId: string | null;
  billingName: string;
  billingEmail: string;
  promises: string;
  conditions: string;
  expectations: string;
  questions: string;
};

export type Service = {
  id: string;
  name: string;
  description: string;
  category: string;
  active: boolean;
  model: PricingModel;
  price: number;
  currency: string;
  billing: Billing;
  durationMonths: number;
  intervalMonths: number;
  setupFee: number;
  scope: string;
  notes: string;
};

export type Package = {
  id: string;
  name: string;
  description: string;
  serviceIds: string[];
  price: number;
  currency: string;
  billing: Billing;
  durationMonths: number;
  discountPct: number;
  active: boolean;
};

export type Audit = {
  id: string;
  at: string;
  userId: string;
  recordKind: string;
  recordId: string;
  action: string;
  previous: string;
  next: string;
  reason: string;
};

export type Settings = {
  currency: string;
  closingTerms: boolean;
  closingSigned: boolean;
  closingPayment: boolean;
  discountApprovalPct: number;
  staleDays: number;
  assignment: "manual" | "round_robin";
  robinCursor: number;
  qualificationRequired: QualKey[];
  leadLabels: Record<LeadStage, string>;
  dealLabels: Record<DealStage, string>;
  clientStatuses: ClientStatus[];
  renewalWindowDays: number;
};

export type Workspace = {
  id: string;
  name: string;
  place: string;
  users: User[];
  companies: Company[];
  contacts: Contact[];
  leads: Lead[];
  deals: Deal[];
  proposals: Proposal[];
  contracts: Contract[];
  payments: Payment[];
  activities: Activity[];
  clients: Client[];
  onboardings: Onboarding[];
  services: Service[];
  packages: Package[];
  audits: Audit[];
  settings: Settings;
};

export type Desk = {
  version: 1;
  workspaceId: string;
  userId: string;
  workspaces: Workspace[];
};

export type LeadInput = {
  name: string;
  companyName: string;
  industry: string;
  website: string;
  location: string;
  contactName: string;
  contactTitle: string;
  email: string;
  phone: string;
  whatsapp: string;
  source: Source;
  services: string[];
  ownerId: string | null;
  priority: Priority;
  budgetMin: number | null;
  budgetMax: number | null;
  notes: string;
};

export type OpenTarget = { screen: string; id?: string };

export type Result =
  | { ok: true; desk: Desk; notice: string; open?: OpenTarget }
  | { ok: false; desk: Desk; error: string };
