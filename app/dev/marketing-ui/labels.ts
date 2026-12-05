import type { ActivityType, Billing, ClientStatus, DealStage, LeadStage, PricingModel, Priority, ProposalStatus, Source } from "./types";
import { TODAY } from "./types";

export const LEAD_FLOW: LeadStage[] = ["new", "attempted", "contacted", "assessment", "qualified"];
export const LEAD_CLOSED: LeadStage[] = ["disqualified", "nurture", "converted"];
export const DEAL_FLOW: DealStage[] = ["discovery", "solution", "proposal", "review", "negotiation", "contract", "won"];

export const LEAD_LABELS: Record<LeadStage, string> = {
  new: "New lead",
  attempted: "Contact attempted",
  contacted: "Contacted",
  assessment: "Needs assessment",
  qualified: "Qualified",
  disqualified: "Disqualified",
  nurture: "Nurture",
  converted: "Converted",
};

export const DEAL_LABELS: Record<DealStage, string> = {
  discovery: "Discovery & consultation",
  solution: "Solution development",
  proposal: "Proposal sent",
  review: "Proposal review",
  negotiation: "Negotiation",
  contract: "Contract & payment",
  won: "Won",
  lost: "Lost",
};

export const SOURCE_LABELS: Record<Source, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  website: "Website",
  linkedin: "LinkedIn",
  referral: "Referral",
  walkin: "Walk-in",
  phone: "Phone",
  email: "Email",
  other: "Other",
};

export const SOURCES = Object.keys(SOURCE_LABELS) as Source[];

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
};

export const BILLING_LABELS: Record<Billing, string> = {
  once: "Once-off",
  monthly: "Monthly",
  quarterly: "Quarterly",
  annual: "Annual",
  custom: "Custom interval",
};

export const MODEL_LABELS: Record<PricingModel, string> = {
  ...BILLING_LABELS,
  custom_quote: "Custom quotation",
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  call: "Phone call",
  whatsapp: "WhatsApp",
  email: "Email",
  meeting: "Meeting",
  followup: "Follow-up",
  task: "Task",
  note: "Note",
  other: "Other",
};

export const PROPOSAL_LABELS: Record<ProposalStatus, string> = {
  draft: "Draft",
  ready: "Ready to send",
  sent: "Sent",
  viewed: "Viewed",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
  revised: "Revised",
};

export const CLIENT_LABELS: Record<ClientStatus, string> = {
  pending: "Pending onboarding",
  active: "Active",
  hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ONBOARD_LABELS = {
  handover: "Awaiting handover",
  info: "Information required",
  assignment: "Internal assignment",
  setup: "Client setup",
  review: "Onboarding review",
  complete: "Onboarding complete",
} as const;

export const LOST_REASONS = [
  "Budget too low",
  "Chose another agency",
  "No longer interested",
  "Project postponed",
  "No response",
  "Proposal rejected",
  "Unfavourable commercial terms",
  "Other",
];

export const DISQUALIFY_REASONS = [
  "No genuine business need",
  "Budget unavailable",
  "Invalid enquiry",
  "Not the right customer",
  "Duplicate",
  "Unresponsive after defined attempts",
  "Other",
];

export const QUAL_LABELS = {
  need: "Genuine business need",
  decision: "Decision maker or buying process",
  budget: "Realistic budget",
  interest: "Clear interest in moving forward",
  timeline: "Decision timeline",
} as const;

export function money(value: number, currency = "USD") {
  const digits = Number.isInteger(value) ? 0 : 2;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: digits }).format(value);
  } catch {
    return `${currency} ${value.toFixed(digits)}`;
  }
}

export function dayLabel(iso: string) {
  if (!iso) return "—";
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function shortDay(iso: string) {
  if (!iso) return "—";
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function weekday(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short" });
}

export function daysBetween(from: string, to = TODAY) {
  const a = new Date(`${from.slice(0, 10)}T12:00:00`).getTime();
  const b = new Date(`${to.slice(0, 10)}T12:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function shiftDays(iso: string, days: number) {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function greeting(name: string, hour = new Date().getHours()) {
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${hello}, ${name.split(" ")[0]}.`;
}

export function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function csvEscape(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}
