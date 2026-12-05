import type {
  Activity,
  Company,
  Contact,
  Contract,
  Deal,
  Desk,
  Discovery,
  Lead,
  LineItem,
  Onboarding,
  Payment,
  Proposal,
  Qualification,
  Service,
  Settings,
  User,
  Workspace,
} from "./types";
import { DEAL_LABELS, LEAD_LABELS } from "./labels";

const blankQual = (): Qualification => ({ need: false, decision: false, budget: false, interest: false, timeline: false });

const blankDiscovery = (): Discovery => ({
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

function line(partial: Omit<LineItem, "includes" | "intervalMonths" | "quantity" | "setupFee" | "discountPct" | "currency"> & Partial<LineItem>): LineItem {
  return {
    includes: [],
    intervalMonths: 1,
    quantity: 1,
    setupFee: 0,
    discountPct: 0,
    currency: "USD",
    ...partial,
  };
}

export function defaultSettings(): Settings {
  return {
    currency: "USD",
    closingTerms: true,
    closingSigned: true,
    closingPayment: true,
    discountApprovalPct: 10,
    staleDays: 7,
    assignment: "manual",
    robinCursor: 0,
    qualificationRequired: ["need", "interest"],
    leadLabels: { ...LEAD_LABELS },
    dealLabels: { ...DEAL_LABELS },
    clientStatuses: ["pending", "active", "hold", "completed", "cancelled"],
    renewalWindowDays: 60,
  };
}

const NORTHLINE_USERS: User[] = [
  { id: "u-tatenda", name: "Tatenda Marufu", role: "salesperson", title: "Salesperson" },
  { id: "u-farai", name: "Farai Dube", role: "salesperson", title: "Salesperson" },
  { id: "u-rudo", name: "Rudo Ncube", role: "manager", title: "Sales manager" },
  { id: "u-chipo", name: "Chipo Ndlovu", role: "account", title: "Account manager" },
  { id: "u-amina", name: "Amina Cruz", role: "administrator", title: "Administrator" },
];

function services(): Service[] {
  const row = (partial: Service): Service => partial;
  return [
    row({ id: "s-social", name: "Social media management", description: "Monthly content calendar, publishing and community replies.", category: "Social", active: true, model: "monthly", price: 900, currency: "USD", billing: "monthly", durationMonths: 12, intervalMonths: 1, setupFee: 0, scope: "12 posts, community replies on business days.", notes: "" }),
    row({ id: "s-ads", name: "Digital advertising management", description: "Campaign setup, spend pacing and monthly reporting.", category: "Advertising", active: true, model: "monthly", price: 700, currency: "USD", billing: "monthly", durationMonths: 12, intervalMonths: 1, setupFee: 250, scope: "Media spend is billed by the platform, not included here.", notes: "" }),
    row({ id: "s-strategy", name: "Marketing strategy", description: "A written plan covering audience, offer and channel mix.", category: "Strategy", active: true, model: "once", price: 2400, currency: "USD", billing: "once", durationMonths: 1, intervalMonths: 1, setupFee: 0, scope: "Workshop and a written plan.", notes: "" }),
    row({ id: "s-web", name: "Website development", description: "A marketing site designed and built for the brief.", category: "Digital", active: true, model: "once", price: 4800, currency: "USD", billing: "once", durationMonths: 1, intervalMonths: 1, setupFee: 0, scope: "Design, build and handover. Hosting is separate.", notes: "" }),
    row({ id: "s-brand", name: "Branding and identity", description: "Name application, mark, colour and basic guidelines.", category: "Brand", active: true, model: "once", price: 3200, currency: "USD", billing: "once", durationMonths: 1, intervalMonths: 1, setupFee: 0, scope: "Mark, palette, type and a short guideline.", notes: "" }),
    row({ id: "s-seo", name: "SEO", description: "Technical fixes and a monthly search programme.", category: "Search", active: true, model: "monthly", price: 650, currency: "USD", billing: "monthly", durationMonths: 12, intervalMonths: 1, setupFee: 400, scope: "Setup audit, then monthly improvements.", notes: "" }),
    row({ id: "s-content", name: "Content creation", description: "Articles, captions and short scripts.", category: "Content", active: true, model: "monthly", price: 500, currency: "USD", billing: "monthly", durationMonths: 12, intervalMonths: 1, setupFee: 0, scope: "Four pieces a month.", notes: "" }),
    row({ id: "s-video", name: "Video production", description: "A filmed piece with edit and delivery.", category: "Production", active: true, model: "once", price: 2800, currency: "USD", billing: "once", durationMonths: 1, intervalMonths: 1, setupFee: 0, scope: "One filming day and one cut.", notes: "" }),
    row({ id: "s-full", name: "Full marketing management", description: "Retainer covering strategy, social, content and reporting.", category: "Retainer", active: true, model: "monthly", price: 2400, currency: "USD", billing: "monthly", durationMonths: 12, intervalMonths: 1, setupFee: 0, scope: "Named lead, monthly plan, reporting.", notes: "" }),
    row({ id: "s-print", name: "Print advertising", description: "Retired offer kept for old proposals.", category: "Other", active: false, model: "once", price: 600, currency: "USD", billing: "once", durationMonths: 1, intervalMonths: 1, setupFee: 0, scope: "One insertion.", notes: "Inactive. Historical deals keep their own price." }),
  ];
}

function northline(): Workspace {
  const companies: Company[] = [
    { id: "c-kura", name: "Kura Coffee", industry: "Hospitality", website: "kuracoffee.co.zw", size: "12", location: "Avondale, Harare", description: "Three cafes. No agency at the moment." },
    { id: "c-clinic", name: "Highlands Clinic", industry: "Health", website: "highlandsclinic.co.zw", size: "40", location: "Highlands, Harare", description: "Private clinic wanting a steadier flow of bookings." },
    { id: "c-butchery", name: "Borrowdale Butchery", industry: "Retail", website: "", size: "25", location: "Borrowdale, Harare", description: "Retail counter and a small wholesale book." },
    { id: "c-fitness", name: "Avondale Fitness", industry: "Fitness", website: "avondalefitness.co.zw", size: "18", location: "Avondale, Harare", description: "Gym with classes. Membership is flat." },
    { id: "c-pantry", name: "The Pantry", industry: "Retail", website: "thepantry.co.zw", size: "8", location: "Borrowdale, Harare", description: "Speciality food shop." },
    { id: "c-charter", name: "Charter House", industry: "Property", website: "charterhouse.co.zw", size: "30", location: "Harare CBD", description: "Commercial landlord letting offices." },
    { id: "c-stone", name: "Stonechat Interiors", industry: "Design", website: "stonechat.co.zw", size: "6", location: "Chisipite, Harare", description: "Interior studio. The brand no longer matches the work." },
    { id: "c-west", name: "Westgate Retail", industry: "Retail", website: "", size: "60", location: "Westgate, Harare", description: "Group of suburban shops." },
    { id: "c-lumen", name: "Lumen Hotels", industry: "Hospitality", website: "lumenhotels.co.zw", size: "140", location: "Harare", description: "Two hotels. Marketing is on a retainer." },
    { id: "c-legal", name: "Ndlovu Legal", industry: "Professional services", website: "ndlovulegal.co.zw", size: "15", location: "Harare CBD", description: "Law practice." },
    { id: "c-mbare", name: "Mbare Fresh", industry: "Food", website: "", size: "9", location: "Mbare, Harare", description: "Produce trader. Timing is not right." },
    { id: "c-school", name: "Avondale School", industry: "Education", website: "avondaleschool.co.zw", size: "80", location: "Avondale, Harare", description: "Independent school." },
    { id: "c-spam", name: "Unknown sender", industry: "", website: "", size: "", location: "", description: "Could not confirm a business." },
  ];

  const contacts: Contact[] = [
    { id: "k-kura", companyId: "c-kura", name: "Kuda Moyo", title: "Owner", email: "kuda@kuracoffee.co.zw", phone: "+263 77 200 1101", whatsapp: "+263 77 200 1101", decisionMaker: true, finance: true },
    { id: "k-clinic", companyId: "c-clinic", name: "Nyasha Dube", title: "Practice manager", email: "nyasha@highlandsclinic.co.zw", phone: "+263 77 200 1102", whatsapp: "+263 77 200 1102", decisionMaker: false, finance: false },
    { id: "k-butchery", companyId: "c-butchery", name: "Rumbidzai Ncube", title: "Director", email: "rumbi@borrowdalebutchery.co.zw", phone: "+263 77 200 1103", whatsapp: "", decisionMaker: true, finance: false },
    { id: "k-fitness", companyId: "c-fitness", name: "Tawanda Chirwa", title: "General manager", email: "tawanda@avondalefitness.co.zw", phone: "+263 77 200 1104", whatsapp: "+263 77 200 1104", decisionMaker: true, finance: false },
    { id: "k-pantry", companyId: "c-pantry", name: "Chiedza Mlilo", title: "Founder", email: "chiedza@thepantry.co.zw", phone: "+263 77 200 1105", whatsapp: "+263 77 200 1105", decisionMaker: true, finance: true },
    { id: "k-charter", companyId: "c-charter", name: "Brian Peters", title: "Leasing director", email: "brian@charterhouse.co.zw", phone: "+263 77 200 1106", whatsapp: "", decisionMaker: true, finance: false },
    { id: "k-charter-fin", companyId: "c-charter", name: "Lindiwe Zhou", title: "Finance manager", email: "lindiwe@charterhouse.co.zw", phone: "+263 77 200 1116", whatsapp: "", decisionMaker: false, finance: true },
    { id: "k-stone", companyId: "c-stone", name: "Anesu Gore", title: "Principal", email: "anesu@stonechat.co.zw", phone: "+263 77 200 1107", whatsapp: "+263 77 200 1107", decisionMaker: true, finance: true },
    { id: "k-west", companyId: "c-west", name: "Farai Mupfumira", title: "Operations lead", email: "farai.m@westgateretail.co.zw", phone: "+263 77 200 1108", whatsapp: "", decisionMaker: false, finance: false },
    { id: "k-lumen", companyId: "c-lumen", name: "Sarah Cole", title: "Marketing director", email: "sarah@lumenhotels.co.zw", phone: "+263 77 200 1109", whatsapp: "+263 77 200 1109", decisionMaker: true, finance: false },
    { id: "k-legal", companyId: "c-legal", name: "Tapiwa Ndlovu", title: "Partner", email: "tapiwa@ndlovulegal.co.zw", phone: "+263 77 200 1110", whatsapp: "", decisionMaker: true, finance: true },
    { id: "k-mbare", companyId: "c-mbare", name: "Memory Banda", title: "Owner", email: "", phone: "+263 77 200 1111", whatsapp: "+263 77 200 1111", decisionMaker: true, finance: true },
    { id: "k-school", companyId: "c-school", name: "Helen Grant", title: "Head", email: "head@avondaleschool.co.zw", phone: "+263 77 200 1112", whatsapp: "", decisionMaker: true, finance: false },
    { id: "k-spam", companyId: "c-spam", name: "No name given", title: "", email: "promo@mail.test", phone: "", whatsapp: "", decisionMaker: false, finance: false },
  ];

  const leads: Lead[] = [
    lead("l-kura", "Kura Coffee enquiry", "c-kura", "k-kura", "facebook", ["s-social"], "new", "u-tatenda", "high", 600, 900, "2026-12-04"),
    lead("l-clinic", "Highlands Clinic", "c-clinic", "k-clinic", "website", ["s-web", "s-seo"], "attempted", "u-farai", "normal", 3000, 5000, "2026-12-02"),
    lead("l-butchery", "Borrowdale Butchery", "c-butchery", "k-butchery", "referral", ["s-social", "s-ads"], "contacted", "u-tatenda", "normal", 800, 1200, "2026-11-28"),
    lead("l-fitness", "Avondale Fitness", "c-fitness", "k-fitness", "instagram", ["s-social", "s-content", "s-ads"], "assessment", "u-tatenda", "high", 1400, 1800, "2026-11-20"),
    lead("l-pantry", "The Pantry", "c-pantry", "k-pantry", "linkedin", ["s-social", "s-content"], "qualified", "u-tatenda", "normal", 900, 1400, "2026-11-18"),
    lead("l-mbare", "Mbare Fresh", "c-mbare", "k-mbare", "walkin", ["s-social"], "nurture", "u-farai", "low", null, null, "2026-11-02"),
    lead("l-spam", "Unclear email", "c-spam", "k-spam", "email", [], "disqualified", null, "low", null, null, "2026-11-30"),
    lead("l-open", "Phone enquiry, no owner", "c-clinic", "k-clinic", "phone", ["s-strategy"], "new", null, "normal", null, null, "2026-12-03"),
    lead("l-charter", "Charter House", "c-charter", "k-charter", "referral", ["s-social", "s-content"], "converted", "u-tatenda", "normal", 1200, 1200, "2026-10-12", "d-charter"),
    lead("l-lumen", "Lumen Hotels", "c-lumen", "k-lumen", "referral", ["s-full"], "converted", "u-tatenda", "high", 2400, 2400, "2025-12-02", "d-lumen"),
    lead("l-school", "Avondale School film", "c-school", "k-school", "website", ["s-video"], "converted", "u-tatenda", "normal", 2800, 2800, "2026-10-20", "d-school"),
  ];
  const fitness = leads.find((row) => row.id === "l-fitness");
  if (fitness) {
    fitness.challenges = "Classes are full at 6am and empty at midday. The Instagram grid is a year old.";
    fitness.currentSetup = "The manager posts when there is time. No agency.";
    fitness.outcomes = "A steadier diary, and a reason for lapsed members to return.";
    fitness.timeline = "Decision this month.";
    fitness.startDate = "2027-01-06";
    fitness.requirements = "They want to keep the brand colour.";
  }
  const pantry = leads.find((row) => row.id === "l-pantry");
  if (pantry) {
    pantry.qualification = { need: true, decision: true, budget: true, interest: true, timeline: true };
    pantry.challenges = "Footfall depends on Saturday. Weekday trade is quiet.";
    pantry.outcomes = "A content rhythm and a small always-on offer.";
    pantry.timeline = "Ready to start in January.";
    pantry.budgetMin = 900;
    pantry.budgetMax = 1400;
  }
  const mbare = leads.find((row) => row.id === "l-mbare");
  if (mbare) {
    mbare.nurtureReason = "The season's cash is tied up in stock.";
    mbare.nurtureDate = "2027-02-02";
  }
  const spam = leads.find((row) => row.id === "l-spam");
  if (spam) spam.disqualifyReason = "Invalid enquiry";

  const social = line({ id: "ln-charter", serviceId: "s-social", packageId: null, name: "Social media management", billing: "monthly", price: 900, durationMonths: 12 });
  const content = line({ id: "ln-charter-c", serviceId: "s-content", packageId: null, name: "Content creation", billing: "monthly", price: 300, durationMonths: 12 });
  const brand = line({ id: "ln-stone", serviceId: "s-brand", packageId: null, name: "Branding and identity", billing: "once", price: 6400, discountPct: 18, durationMonths: 1 });
  const web = line({ id: "ln-west", serviceId: "s-web", packageId: null, name: "Website development", billing: "once", price: 9800, durationMonths: 1 });
  const full = line({ id: "ln-lumen", serviceId: "s-full", packageId: null, name: "Full marketing management", billing: "monthly", price: 2400, durationMonths: 12 });
  const video = line({ id: "ln-school", serviceId: "s-video", packageId: null, name: "Video production", billing: "once", price: 2800, durationMonths: 1 });
  const printLine = line({ id: "ln-legal", serviceId: "s-print", packageId: null, name: "Print advertising", billing: "once", price: 600, durationMonths: 1 });
  const growth = line({
    id: "ln-clinic-pkg",
    serviceId: null,
    packageId: "p-growth",
    name: "Growth Marketing Package",
    includes: ["Social media management", "Content creation", "Digital advertising management"],
    billing: "monthly",
    price: 1800,
    durationMonths: 6,
  });

  const deals: Deal[] = [
    deal("d-charter", "Charter House retainer", "c-charter", "k-charter", "l-charter", null, "u-tatenda", "proposal", [social, content], "2026-12-18", "2026-11-20", false, false),
    deal("d-stone", "Stonechat rebrand", "c-stone", "k-stone", null, null, "u-farai", "negotiation", [brand], "2026-12-12", "2026-11-26", false, false),
    deal("d-west", "Westgate website", "c-west", "k-west", null, null, "u-tatenda", "contract", [web], "2026-12-09", "2026-11-11", false, false),
    deal("d-lumen", "Lumen Hotels retainer", "c-lumen", "k-lumen", "l-lumen", "cl-lumen", "u-tatenda", "won", [full], "2026-01-15", "2025-12-20", false, false),
    deal("d-legal", "Ndlovu Legal print", "c-legal", "k-legal", null, null, "u-farai", "lost", [printLine], "2026-11-01", "2026-10-20", false, false),
    deal("d-clinic", "Highlands discovery", "c-clinic", "k-clinic", "l-clinic", null, "u-farai", "discovery", [growth], "2026-12-20", "2026-12-04", false, false),
    deal("d-school", "Avondale School film", "c-school", "k-school", "l-school", "cl-school", "u-tatenda", "won", [video], "2026-12-02", "2026-11-15", false, false),
  ];
  const charter = deals.find((row) => row.id === "d-charter");
  if (charter) {
    charter.discovery = {
      meetingDate: "2026-11-14",
      objectives: "Fill the vacant floors without discounting the rack rate.",
      problems: "Listings go out, then nothing follows.",
      audience: "Firms of 10 to 40 people moving out of older CBD stock.",
      outcomes: "A pipeline of viewing requests, not just brochure downloads.",
      existing: "A leasing assistant posts occasionally.",
      stakeholders: "Brian decides. Lindiwe signs the invoice.",
      process: "Brian, then the board if the retainer is over a year.",
      budget: "About 1,200 a month.",
      start: "2027-01-01",
    };
    charter.probability = 60;
  }
  const stone = deals.find((row) => row.id === "d-stone");
  if (stone) {
    stone.discountApproval = "requested";
    stone.probability = 40;
  }
  const west = deals.find((row) => row.id === "d-west");
  if (west) west.probability = 70;
  const lumen = deals.find((row) => row.id === "d-lumen");
  if (lumen) {
    lumen.wonAt = "2026-01-10";
    lumen.contractValue = 28800;
    lumen.stageBeforeTerminal = "contract";
  }
  const school = deals.find((row) => row.id === "d-school");
  if (school) {
    school.wonAt = "2026-12-02";
    school.contractValue = 2800;
    school.promises = "Two cutdowns from the main film, included.";
    school.stageBeforeTerminal = "contract";
  }
  const legal = deals.find((row) => row.id === "d-legal");
  if (legal) {
    legal.lostAt = "2026-11-06";
    legal.lostReason = "Chose another agency";
    legal.competitor = "A one-person studio they already knew.";
    legal.objection = "They wanted someone in the building twice a week.";
    legal.lostNotes = "Worth a call if that arrangement fails.";
    legal.stageBeforeTerminal = "review";
  }
  const clinicDeal = deals.find((row) => row.id === "d-clinic");
  if (clinicDeal) {
    clinicDeal.discovery.meetingDate = "2026-12-04";
    clinicDeal.discovery.objectives = "More booked appointments from search and social.";
  }

  const proposals: Proposal[] = [
    proposal("pr-charter", "d-charter", "P-2401", 1, "sent", "2026-11-20", "2026-12-10", [social, content], "u-tatenda", "Issued to Brian Peters."),
    proposal("pr-stone-1", "d-stone", "P-2402", 1, "revised", "2026-11-22", "2026-12-06", [line({ ...brand, id: "ln-stone-v1", price: 7800, discountPct: 0 })], "u-farai", "First figure."),
    proposal("pr-stone-2", "d-stone", "P-2402", 2, "draft", "2026-12-01", "2026-12-20", [brand], "u-farai", "Discount applied after the review meeting. Not sent."),
    proposal("pr-west", "d-west", "P-2394", 1, "accepted", "2026-11-18", "2026-12-02", [web], "u-tatenda", "Accepted by email."),
    proposal("pr-lumen", "d-lumen", "P-2310", 1, "accepted", "2026-01-06", "2026-01-20", [full], "u-tatenda", "Accepted with the January start."),
    proposal("pr-school", "d-school", "P-2410", 1, "accepted", "2026-11-22", "2026-12-06", [video], "u-tatenda", "Accepted."),
    proposal("pr-legal", "d-legal", "P-2388", 1, "rejected", "2026-10-28", "2026-11-11", [printLine], "u-farai", "They declined."),
  ];

  const contracts: Contract[] = [
    { id: "ct-west", dealId: "d-west", clientId: null, status: "issued", start: "2026-12-15", end: "", terms: "50% to start, 50% on handover.", cancellation: "Work already done is payable.", signedOn: "", fileName: "" },
    { id: "ct-lumen", dealId: "d-lumen", clientId: "cl-lumen", status: "signed", start: "2026-01-15", end: "2027-01-15", terms: "Monthly in advance.", cancellation: "60 days' notice after the first six months.", signedOn: "2026-01-09", fileName: "lumen-retainer-signed.pdf" },
    { id: "ct-school", dealId: "d-school", clientId: "cl-school", status: "signed", start: "2026-12-08", end: "2027-02-27", terms: "Full fee before the filming day.", cancellation: "The filming day is forfeited inside seven days.", signedOn: "2026-12-01", fileName: "avondale-film-signed.pdf" },
  ];

  const payments: Payment[] = [
    { id: "pay-lumen-inv", dealId: "d-lumen", amount: 2400, currency: "USD", kind: "invoice", at: "2026-01-10", note: "January retainer." },
    { id: "pay-lumen", dealId: "d-lumen", amount: 2400, currency: "USD", kind: "received", at: "2026-01-12", note: "January retainer received." },
    { id: "pay-school-inv", dealId: "d-school", amount: 2800, currency: "USD", kind: "invoice", at: "2026-11-28", note: "Project fee." },
    { id: "pay-school", dealId: "d-school", amount: 2800, currency: "USD", kind: "received", at: "2026-12-01", note: "Paid before the filming date." },
    { id: "pay-west", dealId: "d-west", amount: 4900, currency: "USD", kind: "invoice", at: "2026-11-21", note: "Deposit requested. Nothing received." },
  ];

  const activities: Activity[] = [
    activity("a-kura", "call", "First call to Kuda", "lead", "l-kura", "u-tatenda", "2026-12-04", "09:30", "", "pending", "New Facebook enquiry. No attempt logged yet.", ""),
    activity("a-tendai", "followup", "Second attempt, Highlands", "lead", "l-clinic", "u-farai", "2026-12-03", "", "", "pending", "Called once. No answer.", ""),
    activity("a-fitness-meet", "meeting", "Needs assessment", "lead", "l-fitness", "u-tatenda", "2026-12-04", "14:00", "15:00", "pending", "Walk the class timetable.", ""),
    activity("a-pantry", "call", "Qualification call", "lead", "l-pantry", "u-tatenda", "2026-11-18", "11:00", "", "completed", "Chiedza is the buyer. January start.", "Qualified."),
    activity("a-charter-over", "followup", "Proposal follow-up", "deal", "d-charter", "u-tatenda", "2026-12-02", "", "", "pending", "P-2401 was sent on 20 Nov. No reply.", ""),
    activity("a-clinic-meet", "meeting", "Discovery meeting", "deal", "d-clinic", "u-farai", "2026-12-04", "11:00", "12:00", "pending", "At the clinic.", ""),
    activity("a-west-sign", "task", "Collect the signature", "deal", "d-west", "u-tatenda", "2026-12-05", "", "", "pending", "Contract is issued. Deposit is invoiced and unpaid.", ""),
    activity("a-lumen-renew", "followup", "Renewal conversation", "client", "cl-lumen", "u-chipo", "2026-12-11", "", "", "pending", "Contract ends 15 Jan 2027.", ""),
    activity("a-school-hand", "task", "Handover notes", "client", "cl-school", "u-chipo", "2026-12-04", "", "", "pending", "Sales promised two cutdowns.", ""),
    activity("a-butchery", "email", "Sent the questions", "lead", "l-butchery", "u-tatenda", "2026-11-29", "", "", "completed", "Asked about current posters and the wholesale book.", "She replied with photos."),
  ];

  const onboardings: Onboarding[] = [
    {
      id: "o-lumen",
      clientId: "cl-lumen",
      dealId: "d-lumen",
      stage: "complete",
      managerId: "u-chipo",
      billingName: "Lumen Hotels",
      billingEmail: "accounts@lumenhotels.co.zw",
      promises: "Monthly reporting on the first Tuesday.",
      conditions: "Media spend is approved by Sarah.",
      expectations: "A named lead, not a shared inbox.",
      questions: "",
    },
    {
      id: "o-school",
      clientId: "cl-school",
      dealId: "d-school",
      stage: "handover",
      managerId: "u-chipo",
      billingName: "Avondale School",
      billingEmail: "accounts@avondaleschool.co.zw",
      promises: "Two cutdowns from the main film.",
      conditions: "Filming during the term break.",
      expectations: "A first cut within three weeks of filming.",
      questions: "Who approves the script on the school side?",
    },
  ];

  return {
    id: "northline",
    name: "Northline",
    place: "Harare",
    users: NORTHLINE_USERS,
    companies,
    contacts,
    leads,
    deals,
    proposals,
    contracts,
    payments,
    activities,
    clients: [
      { id: "cl-lumen", companyId: "c-lumen", contactId: "k-lumen", ownerId: "u-chipo", dealIds: ["d-lumen"], status: "active", acquiredAt: "2026-01-10", notes: "Retainer review each quarter." },
      { id: "cl-school", companyId: "c-school", contactId: "k-school", ownerId: "u-chipo", dealIds: ["d-school"], status: "pending", acquiredAt: "2026-12-02", notes: "" },
    ],
    onboardings,
    services: services(),
    packages: [
      {
        id: "p-growth",
        name: "Growth Marketing Package",
        description: "Social, content and advertising as one monthly programme.",
        serviceIds: ["s-social", "s-content", "s-ads"],
        price: 1800,
        currency: "USD",
        billing: "monthly",
        durationMonths: 12,
        discountPct: 0,
        active: true,
      },
      {
        id: "p-presence",
        name: "Digital Presence Package",
        description: "A site, search setup and a brand starter.",
        serviceIds: ["s-web", "s-seo", "s-brand"],
        price: 7600,
        currency: "USD",
        billing: "once",
        durationMonths: 1,
        discountPct: 0,
        active: true,
      },
    ],
    audits: [
      { id: "au-1", at: "2026-11-20T09:00:00", userId: "u-tatenda", recordKind: "deal", recordId: "d-charter", action: "Stage", previous: "Solution development", next: "Proposal sent", reason: "" },
      { id: "au-2", at: "2026-11-26T15:00:00", userId: "u-farai", recordKind: "deal", recordId: "d-stone", action: "Discount", previous: "0%", next: "18%", reason: "Requested after the review meeting." },
      { id: "au-3", at: "2026-12-02T10:00:00", userId: "u-tatenda", recordKind: "deal", recordId: "d-school", action: "Won", previous: "Contract & payment", next: "Won", reason: "" },
      { id: "au-4", at: "2026-11-06T11:00:00", userId: "u-farai", recordKind: "deal", recordId: "d-legal", action: "Lost", previous: "Proposal review", next: "Lost", reason: "Chose another agency" },
    ],
    settings: defaultSettings(),
  };
}

function harbour(): Workspace {
  return {
    id: "harbour",
    name: "Harbour Media",
    place: "Bulawayo",
    users: [{ id: "u-lee", name: "Lee Moyo", role: "administrator", title: "Administrator" }],
    companies: [{ id: "c-harbour", name: "Matopos Tours", industry: "Travel", website: "", size: "4", location: "Bulawayo", description: "Day tours." }],
    contacts: [{ id: "k-harbour", companyId: "c-harbour", name: "Grace Ncube", title: "Owner", email: "grace@matopostours.co.zw", phone: "+263 77 300 1001", whatsapp: "", decisionMaker: true, finance: true }],
    leads: [lead("l-harbour", "Matopos Tours", "c-harbour", "k-harbour", "whatsapp", ["s-social"], "new", "u-lee", "normal", 400, 600, "2026-12-01")],
    deals: [],
    proposals: [],
    contracts: [],
    payments: [],
    activities: [],
    clients: [],
    onboardings: [],
    services: services().slice(0, 3),
    packages: [],
    audits: [],
    settings: defaultSettings(),
  };
}

function lead(
  id: string,
  name: string,
  companyId: string,
  contactId: string,
  source: Lead["source"],
  serviceIds: string[],
  stage: Lead["stage"],
  ownerId: string | null,
  priority: Lead["priority"],
  budgetMin: number | null,
  budgetMax: number | null,
  createdAt: string,
  convertedDealId: string | null = null,
): Lead {
  return {
    id,
    name,
    companyId,
    contactId,
    source,
    services: serviceIds,
    stage,
    ownerId,
    priority,
    budgetMin,
    budgetMax,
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
    convertedDealId,
    createdAt,
    updatedAt: createdAt,
  };
}

function deal(
  id: string,
  name: string,
  companyId: string,
  contactId: string,
  leadId: string | null,
  clientId: string | null,
  ownerId: string,
  stage: Deal["stage"],
  lines: LineItem[],
  expectedClose: string,
  createdAt: string,
  expansion: boolean,
  renewal: boolean,
): Deal {
  return {
    id,
    name,
    companyId,
    contactId,
    leadId,
    clientId,
    ownerId,
    stage,
    stageBeforeTerminal: null,
    lines,
    currency: "USD",
    expectedClose,
    probability: null,
    stageEnteredAt: createdAt,
    discovery: blankDiscovery(),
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
    createdAt,
    updatedAt: createdAt,
    expansion,
    renewal,
  };
}

function proposal(
  id: string,
  dealId: string,
  number: string,
  version: number,
  status: Proposal["status"],
  issuedOn: string,
  validUntil: string,
  lines: LineItem[],
  createdBy: string,
  changeNote: string,
): Proposal {
  return {
    id,
    dealId,
    number,
    version,
    status,
    issuedOn,
    validUntil,
    intro: "Prepared for the conversation we have already had.",
    challenges: "",
    solution: lines.map((row) => row.name).join(", "),
    terms: "As quoted.",
    durationNote: lines.some((row) => row.billing !== "once") ? "12 months unless noted." : "Once-off project.",
    assumptions: "Third-party media spend and hosting are excluded.",
    lines: lines.map((row) => ({ ...row, includes: [...row.includes] })),
    createdBy,
    createdAt: issuedOn,
    changeNote,
  };
}

function activity(
  id: string,
  type: Activity["type"],
  title: string,
  recordKind: Activity["recordKind"],
  recordId: string,
  ownerId: string,
  due: string,
  start: string,
  end: string,
  status: Activity["status"],
  description: string,
  outcome: string,
): Activity {
  return {
    id,
    type,
    title,
    recordKind,
    recordId,
    ownerId,
    due,
    start,
    end,
    description,
    outcome,
    status,
    reminder: status === "pending",
    createdAt: due || "2026-12-04",
  };
}

export function freshDesk(): Desk {
  return {
    version: 1,
    workspaceId: "northline",
    userId: "u-tatenda",
    workspaces: [northline(), harbour()],
  };
}
