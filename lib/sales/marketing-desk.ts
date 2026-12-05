import { createAdminClient } from "@/lib/supabase/admin";
import { companyFromFormData, locationFromFormData } from "@/lib/sales/leads-directory/format";
import { defaultSettings } from "@/app/dev/marketing-ui/seed";
import type { Activity, Client, Company, Contact, Deal, DealStage, Desk, Lead, LeadStage, Role, Source, User } from "@/app/dev/marketing-ui/types";

type LoadInput = {
  clientId: string;
  userId: string;
  userName: string;
  role: string;
};

function day(value: string | null | undefined) {
  if (!value) return "";
  return value.slice(0, 10);
}

function studioRole(role: string): Role {
  if (role === "SUPER_ADMIN") return "administrator";
  if (role === "CLIENT_MANAGER") return "manager";
  return "salesperson";
}

function sourceOf(value: string | null | undefined): Source {
  const text = (value ?? "").toLowerCase();
  if (text.includes("facebook")) return "facebook";
  if (text.includes("instagram")) return "instagram";
  if (text.includes("whatsapp")) return "whatsapp";
  if (text.includes("website") || text.includes("web")) return "website";
  if (text.includes("linkedin")) return "linkedin";
  if (text.includes("referral")) return "referral";
  if (text.includes("walk")) return "walkin";
  if (text.includes("phone") || text.includes("call")) return "phone";
  if (text.includes("email")) return "email";
  return "other";
}

function leadStage(status: string | null | undefined): LeadStage {
  if (status === "NEW") return "new";
  if (status === "CONTACTED") return "contacted";
  if (status === "QUALIFIED") return "qualified";
  if (status === "CONVERTED_TO_DEAL" || status === "WON") return "converted";
  if (status === "NOT_QUALIFIED" || status === "LOST") return "disqualified";
  if (status === "PROPOSAL_SENT" || status === "NEGOTIATING") return "assessment";
  return "new";
}

function dealStage(stage: string | null | undefined): DealStage {
  if (stage === "SCOPING") return "solution";
  if (stage === "PROPOSAL_SENT") return "proposal";
  if (stage === "NEGOTIATING") return "negotiation";
  if (stage === "WON") return "won";
  if (stage === "LOST") return "lost";
  return "discovery";
}

function money(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
}

const blankQual = () => ({ need: false, decision: false, budget: false, interest: false, timeline: false });
const blankDiscovery = () => ({
  meetingDate: "",
  objectives: "",
  problems: "",
  audience: "",
  outcomes: "",
  existing: "",
  stakeholders: "",
  process: "",
  budget: "",
  start: "",
});

export async function loadMarketingDesk(input: LoadInput): Promise<Desk> {
  const supabase = createAdminClient();
  const [clientRes, userRes, leadRes, dealRes, contactRes] = await Promise.all([
    supabase.from("clients").select("name").eq("id", input.clientId).maybeSingle(),
    supabase.from("users").select("id, name, role").eq("client_id", input.clientId).limit(80),
    supabase
      .from("leads")
      .select("id, name, phone, email, source, status, assigned_to_id, contact_id, created_at, updated_at, budget, form_data, follow_up_date, project_type")
      .eq("client_id", input.clientId)
      .order("created_at", { ascending: false })
      .limit(400),
    supabase
      .from("deals")
      .select("id, name, stage, owner_id, contact_id, originating_lead_id, estimated_value, won_value, updated_at, service_summary")
      .eq("client_id", input.clientId)
      .order("updated_at", { ascending: false })
      .limit(400),
    supabase
      .from("contacts")
      .select("id, name, phone, email, customer_type, industry, location, primary_contact_name")
      .eq("client_id", input.clientId)
      .limit(400),
  ]);

  const users: User[] = ((userRes.data ?? []) as Array<{ id: string; name: string | null; role: string | null }>).map((person) => ({
    id: person.id,
    name: person.name?.trim() || "Teammate",
    role: studioRole(person.role ?? "SALESPERSON"),
    title: studioRole(person.role ?? "SALESPERSON") === "salesperson" ? "Salesperson" : "Manager",
  }));
  if (!users.some((person) => person.id === input.userId)) {
    users.unshift({
      id: input.userId,
      name: input.userName,
      role: studioRole(input.role),
      title: studioRole(input.role) === "salesperson" ? "Salesperson" : "Manager",
    });
  }

  const companies: Company[] = [];
  const contacts: Contact[] = [];
  const companyByName = new Map<string, string>();

  function companyFor(name: string, industry = "", location = "") {
    const key = name.trim().toLowerCase() || "unknown";
    const existing = companyByName.get(key);
    if (existing) return existing;
    const id = `co-${companies.length + 1}-${key.replace(/[^a-z0-9]+/g, "").slice(0, 24) || "company"}`;
    companyByName.set(key, id);
    companies.push({ id, name: name.trim() || "Unknown company", industry, website: "", size: "", location, description: "" });
    return id;
  }

  for (const row of (contactRes.data ?? []) as Array<Record<string, string | null>>) {
    const companyName = row.customer_type === "company" ? row.name || "Company" : row.primary_contact_name ? row.name || "Company" : row.name || "Company";
    const companyId = companyFor(companyName || "Company", row.industry ?? "", row.location ?? "");
    contacts.push({
      id: row.id,
      companyId,
      name: row.primary_contact_name || row.name || "Contact",
      title: "",
      email: row.email ?? "",
      phone: row.phone ?? "",
      whatsapp: row.phone ?? "",
      decisionMaker: false,
      finance: false,
    });
  }

  const leads: Lead[] = [];
  const activities: Activity[] = [];
  for (const row of (leadRes.data ?? []) as Array<Record<string, unknown>>) {
    const form = (row.form_data ?? null) as Record<string, unknown> | null;
    const companyName = companyFromFormData(form) || String(row.project_type ?? "") || String(row.name ?? "Lead");
    const companyId = companyFor(companyName, "", locationFromFormData(form) ?? "");
    const contactId = typeof row.contact_id === "string" && contacts.some((contact) => contact.id === row.contact_id)
      ? row.contact_id
      : `ct-${row.id}`;
    if (!contacts.some((contact) => contact.id === contactId)) {
      contacts.push({
        id: contactId,
        companyId,
        name: String(row.name ?? "Contact"),
        title: "",
        email: String(row.email ?? ""),
        phone: String(row.phone ?? ""),
        whatsapp: String(row.phone ?? ""),
        decisionMaker: false,
        finance: false,
      });
    }
    const id = String(row.id);
    const createdAt = day(String(row.created_at ?? ""));
    leads.push({
      id,
      name: String(row.name ?? "Lead"),
      companyId,
      contactId,
      source: sourceOf(String(row.source ?? "")),
      services: [],
      stage: leadStage(typeof row.status === "string" ? row.status : null),
      ownerId: typeof row.assigned_to_id === "string" ? row.assigned_to_id : null,
      priority: "normal",
      budgetMin: money(row.budget),
      budgetMax: null,
      currency: "USD",
      challenges: "",
      currentSetup: "",
      outcomes: "",
      startDate: "",
      timeline: "",
      requirements: "",
      qualification: blankQual(),
      disqualifyReason: "",
      nurtureReason: "",
      nurtureDate: "",
      convertedDealId: null,
      createdAt,
      updatedAt: day(String(row.updated_at ?? row.created_at ?? "")),
    });
    const due = day(typeof row.follow_up_date === "string" ? row.follow_up_date : "");
    if (due) {
      activities.push({
        id: `fu-${id}`,
        type: "followup",
        title: `Follow up with ${String(row.name ?? "lead")}`,
        recordKind: "lead",
        recordId: id,
        ownerId: typeof row.assigned_to_id === "string" ? row.assigned_to_id : input.userId,
        due,
        start: "",
        end: "",
        description: "",
        outcome: "",
        status: "pending",
        reminder: true,
        createdAt,
      });
    }
  }

  const deals: Deal[] = [];
  const clients: Client[] = [];
  for (const row of (dealRes.data ?? []) as Array<Record<string, unknown>>) {
    const id = String(row.id);
    const lead = leads.find((item) => item.id === row.originating_lead_id);
    const contact = contacts.find((item) => item.id === row.contact_id) ?? (lead ? contacts.find((item) => item.id === lead.contactId) : undefined);
    const companyId = contact?.companyId ?? lead?.companyId ?? companyFor(String(row.name ?? "Deal"));
    const contactId = contact?.id ?? lead?.contactId ?? `ct-deal-${id}`;
    if (!contacts.some((item) => item.id === contactId)) {
      contacts.push({
        id: contactId,
        companyId,
        name: String(row.name ?? "Contact"),
        title: "",
        email: "",
        phone: "",
        whatsapp: "",
        decisionMaker: false,
        finance: false,
      });
    }
    const stage = dealStage(typeof row.stage === "string" ? row.stage : null);
    const value = money(row.won_value) ?? money(row.estimated_value);
    const updated = day(String(row.updated_at ?? ""));
    deals.push({
      id,
      name: String(row.name ?? row.service_summary ?? "Deal"),
      companyId,
      contactId,
      leadId: lead?.id ?? null,
      clientId: stage === "won" ? `cl-${id}` : null,
      ownerId: typeof row.owner_id === "string" ? row.owner_id : input.userId,
      stage,
      stageBeforeTerminal: null,
      lines: value == null ? [] : [{
        id: `${id}-line`,
        serviceId: null,
        packageId: null,
        name: String(row.service_summary ?? "Service"),
        includes: [],
        billing: "once",
        price: value,
        quantity: 1,
        discountPct: 0,
        setupFee: 0,
        durationMonths: 1,
        intervalMonths: 1,
        currency: "USD",
      }],
      currency: "USD",
      expectedClose: "",
      probability: null,
      stageEnteredAt: updated,
      discovery: blankDiscovery(),
      contractValue: stage === "won" ? value : null,
      discountApproval: "none",
      lostReason: "",
      competitor: "",
      objection: "",
      lostNotes: "",
      overrideReason: "",
      promises: "",
      wonAt: stage === "won" ? updated : "",
      lostAt: stage === "lost" ? updated : "",
      createdAt: updated,
      updatedAt: updated,
      expansion: false,
      renewal: false,
    });
    if (lead && stage !== "lost") lead.convertedDealId = lead.convertedDealId ?? id;
    if (stage === "won") {
      clients.push({
        id: `cl-${id}`,
        companyId,
        contactId,
        ownerId: typeof row.owner_id === "string" ? row.owner_id : input.userId,
        dealIds: [id],
        status: "pending",
        acquiredAt: updated,
        notes: "",
      });
    }
  }

  return {
    version: 1,
    workspaceId: input.clientId,
    userId: input.userId,
    workspaces: [{
      id: input.clientId,
      name: (clientRes.data as { name?: string | null } | null)?.name?.trim() || "Marketing",
      place: "",
      users,
      companies,
      contacts,
      leads,
      deals,
      proposals: [],
      contracts: [],
      payments: [],
      activities,
      clients,
      onboardings: clients.map((client) => ({
        id: `ob-${client.id}`,
        clientId: client.id,
        dealId: client.dealIds[0] ?? "",
        stage: "handover" as const,
        managerId: null,
        billingName: "",
        billingEmail: "",
        promises: "",
        conditions: "",
        expectations: "",
        questions: "",
      })),
      services: [],
      packages: [],
      audits: [],
      settings: defaultSettings(),
    }],
  };
}
