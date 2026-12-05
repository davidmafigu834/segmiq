import test from "node:test";
import assert from "node:assert/strict";
import { apply } from "../app/dev/marketing-ui/engine";
import { lineEconomics, sumEconomics } from "../app/dev/marketing-ui/money";
import { finance, visibleDeals, visibleLeads } from "../app/dev/marketing-ui/rules";
import { freshDesk } from "../app/dev/marketing-ui/seed";
import { workspace } from "../app/dev/marketing-ui/rules";

test("a monthly retainer is MRR and a project is not", () => {
  const retainer = lineEconomics({ price: 2400, quantity: 1, discountPct: 0, setupFee: 0, billing: "monthly", durationMonths: 12, intervalMonths: 1 });
  assert.equal(retainer.mrr, 2400);
  assert.equal(retainer.arr, 28800);
  assert.equal(retainer.oneOff, 0);
  assert.equal(retainer.tcv, 28800);

  const project = lineEconomics({ price: 9800, quantity: 1, discountPct: 0, setupFee: 0, billing: "once", durationMonths: 1, intervalMonths: 1 });
  assert.equal(project.mrr, 0);
  assert.equal(project.arr, 0);
  assert.equal(project.oneOff, 9800);
  assert.equal(project.tcv, 9800);

  const mixed = sumEconomics([
    { id: "a", serviceId: null, packageId: null, name: "Retainer", includes: [], billing: "monthly", price: 1000, quantity: 1, discountPct: 0, setupFee: 0, durationMonths: 12, intervalMonths: 1, currency: "USD" },
    { id: "b", serviceId: null, packageId: null, name: "Site", includes: [], billing: "once", price: 500, quantity: 1, discountPct: 0, setupFee: 0, durationMonths: 1, intervalMonths: 1, currency: "USD" },
  ]);
  assert.equal(mixed.mrr, 1000);
  assert.equal(mixed.oneOff, 500);
  assert.equal(mixed.tcv, 12500);
});

test("won project revenue is not counted as MRR", () => {
  const desk = freshDesk();
  const school = visibleDeals(desk).find((deal) => deal.id === "d-school");
  const lumen = visibleDeals(desk).find((deal) => deal.id === "d-lumen");
  assert.ok(school && lumen);
  const schoolMoney = finance(school, workspace(desk).payments);
  const lumenMoney = finance(lumen, workspace(desk).payments);
  assert.equal(schoolMoney.mrr, 0);
  assert.equal(schoolMoney.oneOff, 2800);
  assert.equal(lumenMoney.mrr, 2400);
  assert.equal(lumenMoney.oneOff, 0);
  assert.equal(lumenMoney.contracted, 28800);
  assert.equal(lumenMoney.received, 2400);
  assert.notEqual(lumenMoney.outstanding, lumenMoney.mrr);
});

test("a catalogue price change does not rewrite an open deal", () => {
  const desk = freshDesk();
  const before = workspace(desk).deals.find((deal) => deal.id === "d-charter")!.lines[0].price;
  const service = workspace(desk).services.find((row) => row.id === "s-social")!;
  const saved = apply(desk, { type: "setUser", userId: "u-amina" });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const changed = apply(saved.desk, { type: "saveService", service: { ...service, price: 50 } });
  assert.equal(changed.ok, true);
  if (!changed.ok) return;
  const after = workspace(changed.desk).deals.find((deal) => deal.id === "d-charter")!.lines[0].price;
  assert.equal(after, before);
  assert.equal(workspace(changed.desk).services.find((row) => row.id === "s-social")!.price, 50);
});

test("a lead converts once and keeps its company, contact and owner", () => {
  const desk = freshDesk();
  const first = apply(desk, { type: "convertLead", id: "l-pantry" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const lead = workspace(first.desk).leads.find((row) => row.id === "l-pantry")!;
  const deal = workspace(first.desk).deals.find((row) => row.id === lead.convertedDealId);
  assert.ok(deal);
  assert.equal(deal.companyId, "c-pantry");
  assert.equal(deal.contactId, "k-pantry");
  assert.equal(deal.ownerId, "u-tatenda");
  assert.equal(deal.leadId, "l-pantry");
  assert.equal(lead.stage, "converted");
  const second = apply(first.desk, { type: "convertLead", id: "l-pantry" });
  assert.equal(second.ok, false);
  if (second.ok) return;
  assert.match(second.error, /already been converted/);
});

test("winning without a payment is refused, and an override is audited", () => {
  const desk = freshDesk();
  const blocked = apply(desk, { type: "moveDeal", id: "d-west", stage: "won" });
  assert.equal(blocked.ok, false);
  if (blocked.ok) return;
  assert.match(blocked.error, /signed|payment/i);

  const salesperson = apply(desk, { type: "moveDeal", id: "d-west", stage: "won", override: "Client starts Monday." });
  assert.equal(salesperson.ok, false);

  const manager = apply(desk, { type: "setUser", userId: "u-rudo" });
  assert.equal(manager.ok, true);
  if (!manager.ok) return;
  const overridden = apply(manager.desk, { type: "moveDeal", id: "d-west", stage: "won", override: "The board accepted the risk." });
  assert.equal(overridden.ok, true);
  if (!overridden.ok) return;
  const deal = workspace(overridden.desk).deals.find((row) => row.id === "d-west")!;
  assert.equal(deal.stage, "won");
  assert.ok(workspace(overridden.desk).clients.some((client) => client.companyId === "c-west"));
  assert.ok(workspace(overridden.desk).onboardings.some((row) => row.dealId === "d-west"));
  assert.ok(workspace(overridden.desk).audits.some((row) => row.recordId === "d-west" && row.action === "Override"));
});

test("a lost deal keeps its history when a manager reopens it", () => {
  const desk = apply(freshDesk(), { type: "setUser", userId: "u-rudo" });
  assert.equal(desk.ok, true);
  if (!desk.ok) return;
  const missing = apply(desk.desk, { type: "reopenDeal", id: "d-legal", reason: "" });
  assert.equal(missing.ok, false);
  const opened = apply(desk.desk, { type: "reopenDeal", id: "d-legal", reason: "They asked for another look." });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  const deal = workspace(opened.desk).deals.find((row) => row.id === "d-legal")!;
  assert.equal(deal.stage, "review");
  assert.equal(deal.lostReason, "Chose another agency");
  assert.ok(workspace(opened.desk).audits.some((row) => row.action === "Lost" && row.recordId === "d-legal"));
  assert.ok(workspace(opened.desk).audits.some((row) => row.action === "Reopened" && row.recordId === "d-legal"));
});

test("a salesperson cannot see a colleague's lead or another company", () => {
  const desk = freshDesk();
  assert.equal(visibleLeads(desk).some((lead) => lead.id === "l-clinic"), false);
  assert.equal(visibleLeads(desk).some((lead) => lead.id === "l-kura"), true);
  const moved = apply(desk, { type: "moveLead", id: "l-clinic", stage: "contacted" });
  assert.equal(moved.ok, false);

  const harbour = apply(desk, { type: "setWorkspace", workspaceId: "harbour" });
  assert.equal(harbour.ok, true);
  if (!harbour.ok) return;
  assert.equal(visibleLeads(harbour.desk).length, 0);
  const leaked = apply(harbour.desk, { type: "updateLead", id: "l-harbour", patch: { name: "Taken" } });
  assert.equal(leaked.ok, false);

  const lee = apply(freshDesk(), { type: "setUser", userId: "u-lee", workspaceId: "harbour" });
  assert.equal(lee.ok, true);
  if (!lee.ok) return;
  assert.equal(visibleLeads(lee.desk).some((lead) => lead.id === "l-harbour"), true);
  assert.equal(visibleLeads(lee.desk).some((lead) => lead.id === "l-kura"), false);
});

test("disqualify needs a reason and a sent stage needs a proposal", () => {
  const desk = freshDesk();
  const reason = apply(desk, { type: "moveLead", id: "l-kura", stage: "disqualified" });
  assert.equal(reason.ok, false);
  const done = apply(desk, { type: "moveLead", id: "l-kura", stage: "disqualified", reason: "Invalid enquiry" });
  assert.equal(done.ok, true);

  const manager = apply(freshDesk(), { type: "setUser", userId: "u-farai" });
  assert.equal(manager.ok, true);
  if (!manager.ok) return;
  const proposal = apply(manager.desk, { type: "moveDeal", id: "d-clinic", stage: "proposal" });
  assert.equal(proposal.ok, false);
  if (proposal.ok) return;
  assert.match(proposal.error, /proposal/i);
});

test("a discount above the limit waits for a manager", () => {
  const desk = freshDesk();
  const farai = apply(desk, { type: "setUser", userId: "u-farai" });
  assert.equal(farai.ok, true);
  if (!farai.ok) return;
  const blocked = apply(farai.desk, { type: "moveDeal", id: "d-stone", stage: "contract" });
  assert.equal(blocked.ok, false);
  const requested = apply(farai.desk, { type: "requestDiscount", id: "d-stone" });
  assert.equal(requested.ok, true);
  if (!requested.ok) return;
  const still = apply(requested.desk, { type: "approveDiscount", id: "d-stone" });
  assert.equal(still.ok, false);
  const manager = apply(requested.desk, { type: "setUser", userId: "u-rudo" });
  assert.equal(manager.ok, true);
  if (!manager.ok) return;
  const approved = apply(manager.desk, { type: "approveDiscount", id: "d-stone" });
  assert.equal(approved.ok, true);
  if (!approved.ok) return;
  const moved = apply(approved.desk, { type: "setUser", userId: "u-farai" });
  assert.equal(moved.ok, true);
  if (!moved.ok) return;
  const contract = apply(moved.desk, { type: "moveDeal", id: "d-stone", stage: "contract" });
  assert.equal(contract.ok, true);
});

test("completing an activity does not move the lead", () => {
  const desk = freshDesk();
  const done = apply(desk, { type: "completeActivity", id: "a-kura", outcome: "No answer." });
  assert.equal(done.ok, true);
  if (!done.ok) return;
  assert.equal(workspace(done.desk).leads.find((lead) => lead.id === "l-kura")!.stage, "new");
  assert.equal(workspace(done.desk).activities.find((row) => row.id === "a-kura")!.status, "completed");
});

test("round robin assigns the next salesperson", () => {
  const start = apply(freshDesk(), { type: "setUser", userId: "u-amina" });
  assert.equal(start.ok, true);
  if (!start.ok) return;
  const configured = apply(start.desk, { type: "updateSettings", patch: { assignment: "round_robin" } });
  assert.equal(configured.ok, true);
  if (!configured.ok) return;
  const created = apply(configured.desk, {
    type: "createLead",
    input: {
      name: "New enquiry",
      companyName: "Round Robin Co",
      industry: "",
      website: "",
      location: "Harare",
      contactName: "Ada",
      contactTitle: "",
      email: "ada@roundrobin.test",
      phone: "",
      whatsapp: "",
      source: "website",
      services: [],
      ownerId: null,
      priority: "normal",
      budgetMin: null,
      budgetMax: null,
      notes: "",
    },
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const lead = workspace(created.desk).leads.find((row) => row.name === "New enquiry");
  assert.equal(lead?.ownerId, "u-tatenda");
});
