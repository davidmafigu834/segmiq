import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  Handshake,
  LayoutDashboard,
  Settings,
  UserRound,
  Users,
  Workflow,
} from "lucide-react";
import type { Role } from "./types";

export type Screen =
  | "dashboard"
  | "leads"
  | "lead"
  | "deals"
  | "deal"
  | "companies"
  | "company"
  | "contacts"
  | "contact"
  | "activities"
  | "calendar"
  | "documents"
  | "clients"
  | "client"
  | "onboarding"
  | "reports"
  | "services"
  | "workflows"
  | "team"
  | "settings"
  | "copilot"
  | "guide"
  | "states"
  | "signin";

export const SCREENS: Screen[] = [
  "dashboard",
  "leads",
  "lead",
  "deals",
  "deal",
  "companies",
  "company",
  "contacts",
  "contact",
  "activities",
  "calendar",
  "documents",
  "clients",
  "client",
  "onboarding",
  "reports",
  "services",
  "workflows",
  "team",
  "settings",
  "copilot",
  "guide",
  "states",
  "signin",
];

export function asScreen(value: string | undefined): Screen {
  return SCREENS.includes(value as Screen) ? (value as Screen) : "dashboard";
}

export type Child = { id: string; label: string; screen: Screen; roles?: Role[] };
export type Item = { id: string; label: string; icon: LucideIcon; screen?: Screen; children?: Child[]; roles?: Role[] };

const MANAGERS: Role[] = ["administrator", "manager"];

export const NAV: Item[] = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard, screen: "dashboard" },
  { id: "leads", label: "Leads", icon: UserRound, screen: "leads", roles: ["administrator", "manager", "salesperson"] },
  { id: "deals", label: "Deals", icon: Handshake, screen: "deals" },
  { id: "companies", label: "Companies", icon: Building2, screen: "companies" },
  { id: "contacts", label: "Contacts", icon: Users, screen: "contacts" },
  {
    id: "activity",
    label: "Sales activities",
    icon: CalendarDays,
    children: [
      { id: "activities", label: "Activities", screen: "activities" },
      { id: "calendar", label: "Calendar", screen: "calendar" },
      { id: "documents", label: "Proposals & contracts", screen: "documents", roles: ["administrator", "manager", "salesperson"] },
    ],
  },
  {
    id: "clients",
    label: "Client relationships",
    icon: Briefcase,
    children: [
      { id: "clients", label: "Clients", screen: "clients" },
      { id: "onboarding", label: "Onboarding", screen: "onboarding" },
    ],
  },
  {
    id: "intelligence",
    label: "Business intelligence",
    icon: BarChart3,
    children: [
      { id: "reports", label: "Reports", screen: "reports", roles: MANAGERS },
      { id: "copilot", label: "Sales Copilot", screen: "copilot" },
    ],
  },
  {
    id: "config",
    label: "Configuration",
    icon: Settings,
    roles: MANAGERS,
    children: [
      { id: "services", label: "Service catalogue", screen: "services", roles: ["administrator"] },
      { id: "workflows", label: "Workflow settings", screen: "workflows", roles: ["administrator"] },
      { id: "team", label: "Team & permissions", screen: "team", roles: MANAGERS },
      { id: "settings", label: "Settings", screen: "settings", roles: ["administrator"] },
    ],
  },
];

export const DOCK: Array<Item & { screen: Screen }> = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard, screen: "dashboard" },
  { id: "leads", label: "Leads", icon: UserRound, screen: "leads" },
  { id: "deals", label: "Deals", icon: Handshake, screen: "deals" },
  { id: "activities", label: "Activities", icon: Workflow, screen: "activities" },
];

export const STARTS: Array<{ label: string; screen: Screen; id?: string; roles?: Role[] }> = [
  { label: "New lead", screen: "leads", id: "new", roles: ["administrator", "manager", "salesperson"] },
  { label: "New deal", screen: "deals", id: "new", roles: ["administrator", "manager", "salesperson"] },
  { label: "New company", screen: "companies", id: "new", roles: ["administrator", "manager", "salesperson"] },
  { label: "New contact", screen: "contacts", id: "new", roles: ["administrator", "manager", "salesperson"] },
  { label: "Log activity", screen: "activities", id: "log" },
  { label: "Create task", screen: "activities", id: "task" },
  { label: "Schedule meeting", screen: "activities", id: "meeting" },
];

export const TITLES: Record<Screen, string> = {
  dashboard: "Overview",
  leads: "Leads",
  lead: "Lead",
  deals: "Deals",
  deal: "Deal",
  companies: "Companies",
  company: "Company",
  contacts: "Contacts",
  contact: "Contact",
  activities: "Activities",
  calendar: "Calendar",
  documents: "Proposals & contracts",
  clients: "Clients",
  client: "Client",
  onboarding: "Onboarding",
  reports: "Reports",
  services: "Service catalogue",
  workflows: "Workflow settings",
  team: "Team & permissions",
  settings: "Settings",
  copilot: "Sales Copilot",
  guide: "Guide",
  states: "Screen states",
  signin: "Sign in",
};

export function allowed(role: Role | undefined, roles?: Role[]) {
  if (!roles || !role) return !roles;
  return roles.includes(role);
}

export function screenOn(item: Screen, current: Screen) {
  if (item === current) return true;
  if (item === "leads" && current === "lead") return true;
  if (item === "deals" && current === "deal") return true;
  if (item === "companies" && current === "company") return true;
  if (item === "contacts" && current === "contact") return true;
  if (item === "clients" && current === "client") return true;
  if (item === "onboarding" && current === "client") return false;
  return false;
}

export function groupFor(screen: Screen) {
  return NAV.find((item) => item.children?.some((child) => screenOn(child.screen, screen)))?.id ?? null;
}
