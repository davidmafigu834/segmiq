import test from "node:test";
import assert from "node:assert/strict";
import {
  acceptsNewEnquiry,
  absoluteListingUrl,
  ATTRIBUTION_WINDOW_DAYS_DEFAULT,
  buildPublicSlug,
  canGenerateOwnShare,
  cataloguePublishesStatus,
  canReadShareAnalytics,
  canRevokeShare,
  canonicalListingPath,
  classifyUserAgent,
  enquiryAssigneeOverride,
  isOpaqueShareToken,
  listingMarketingGate,
  listingPagePath,
  mediaPathIsDurableMarketingAsset,
  newShareToken,
  normaliseCampaignLabel,
  projectPublicProperty,
  authorisedMarketingPhotoUrl,
  publicListingPhotoSources,
  publicMediaPath,
  rangeForPreset,
  RESTRICTED_PUBLIC_KEYS,
  safeAgencyHttpUrl,
  shareAcceptsAttribution,
  submissionReplay,
  viewingInstant,
  ATTRIBUTION_PRECEDENCE,
  whatsAppLink,
  whatsAppPrefill,
} from "../lib/real-estate/agent-listing-pages/policy";
import { dealOutcomeNote, factualInsights, fillVisitDays, totalsFromCounts, visitSeries } from "../lib/real-estate/agent-listing-pages/analytics";
import { buildMarketingDesk } from "../lib/real-estate/agent-listing-pages/desk";

const org = "org-a";
const approved = {
  organisationId: org,
  listingOrganisationId: org,
  approvalStatus: "approved",
  status: "available",
  featureEnabled: true,
  organisationActive: true,
};

test("eligible approved listings can be marketed and drafts cannot", () => {
  assert.equal(listingMarketingGate(approved).ok, true);
  assert.equal(acceptsNewEnquiry(listingMarketingGate(approved)), true);
  for (const approvalStatus of ["draft", "pending_approval", "rejected"]) {
    const gate = listingMarketingGate({ ...approved, approvalStatus });
    assert.equal(gate.ok, false);
  }
  assert.equal(listingMarketingGate({ ...approved, listingOrganisationId: "org-b" }).ok, false);
  assert.equal(listingMarketingGate({ ...approved, featureEnabled: false }).ok, false);
  assert.equal(listingMarketingGate({ ...approved, organisationActive: false }).ok, false);
});

test("the company website keeps a sold listing so its status can change", () => {
  assert.equal(cataloguePublishesStatus("sold"), true);
  assert.equal(cataloguePublishesStatus("let"), true);
  assert.equal(cataloguePublishesStatus("available"), true);
  assert.equal(cataloguePublishesStatus("archived"), false);
});

test("sold and withdrawn-like statuses are not advertised as available", () => {
  const sold = listingMarketingGate({ ...approved, status: "sold" });
  assert.equal(sold.ok, true);
  if (sold.ok) assert.equal(sold.advertiseAsAvailable, false);
  assert.equal(acceptsNewEnquiry(sold), false);
  assert.equal(listingMarketingGate({ ...approved, status: "archived" }).ok, false);
});

test("the same agent reuses a default label and campaign labels stay distinct", () => {
  assert.equal(normaliseCampaignLabel("  WhatsApp Status  "), "WhatsApp Status");
  assert.equal(normaliseCampaignLabel("WhatsApp Status"), normaliseCampaignLabel("WhatsApp Status"));
  assert.notEqual(normaliseCampaignLabel(null), normaliseCampaignLabel("Facebook"));
  assert.equal(normaliseCampaignLabel("x".repeat(41)), null);
});

test("tokens are opaque and do not encode internal ids", () => {
  const token = newShareToken();
  assert.equal(isOpaqueShareToken(token), true);
  assert.equal(token.includes(org), false);
  assert.equal(isOpaqueShareToken("11111111-1111-1111-1111-111111111111"), false);
  assert.equal(canonicalListingPath("borrowdale-family-home").includes("ref="), false);
  assert.equal(listingPagePath("borrowdale-family-home", token).includes(token), true);
  assert.equal(absoluteListingUrl("https://www.segmiq.com/", "borrowdale-family-home").endsWith("/property/borrowdale-family-home"), true);
});

test("different agents are different shares by token, not by listing slug", () => {
  const slug = buildPublicSlug("Borrowdale", "ab12cd34");
  const a = listingPagePath(slug, newShareToken());
  const b = listingPagePath(slug, newShareToken());
  assert.equal(canonicalListingPath(slug), canonicalListingPath(slug));
  assert.notEqual(a, b);
  assert.equal(a.split("?")[0], b.split("?")[0]);
});

test("revoked, suspended, and removed agents cannot accept new attribution", () => {
  const agent = { clientId: org, role: "SALESPERSON", active: true, archived: false, alsoSells: false };
  assert.equal(shareAcceptsAttribution({ shareStatus: "active", listingOrganisationId: org, agent }), true);
  assert.equal(shareAcceptsAttribution({ shareStatus: "revoked", listingOrganisationId: org, agent }), false);
  assert.equal(shareAcceptsAttribution({ shareStatus: "active", listingOrganisationId: org, agent: { ...agent, active: false } }), false);
  assert.equal(shareAcceptsAttribution({ shareStatus: "active", listingOrganisationId: org, agent: { ...agent, clientId: "org-b" } }), false);
});

test("agents cannot read another agent's analytics and managers stay in tenant", () => {
  const agent = { userId: "agent-a", role: "SALESPERSON", clientId: org };
  assert.equal(canReadShareAnalytics(agent, { clientId: org, agentId: "agent-b" }), false);
  assert.equal(canRevokeShare(agent, { clientId: org, agentId: "agent-a" }), true);
  assert.equal(canRevokeShare({ userId: "mgr", role: "CLIENT_MANAGER", clientId: org }, { clientId: org, agentId: "agent-a" }), true);
  assert.equal(canRevokeShare({ userId: "mgr", role: "CLIENT_MANAGER", clientId: "org-b" }, { clientId: org, agentId: "agent-a" }), false);
  assert.equal(canGenerateOwnShare(agent, true), true);
  assert.equal(canGenerateOwnShare({ userId: "mgr", role: "CLIENT_MANAGER", clientId: org, alsoSells: false }, true), false);
});

test("public projection omits restricted fields and does not invent currency or amenities", () => {
  const projected = projectPublicProperty({
    address: "12 Stonechat Lane",
    suburb: "Borrowdale",
    price: 250000,
    currency: null,
    currencyConfigured: false,
    transactionType: "sale",
    propertyCategory: "house",
    bedrooms: 4,
    bathrooms: 3,
    sizeSqm: 320,
    description: "Family house",
    status: "available",
    photoCount: 2,
  });
  const serialised = JSON.stringify(projected);
  for (const key of RESTRICTED_PUBLIC_KEYS) assert.equal(serialised.includes(`"${key}"`), false);
  assert.equal(projected.currency, null);
  assert.equal(projected.currencyContext, "unconfigured");
  assert.equal(projected.priceLabel, null);
  assert.equal(projected.priceOnRequest, true);
  assert.equal(projected.heading, "12 Stonechat Lane");
  assert.equal("amenities" in projected, false);
  const withCurrency = projectPublicProperty({ ...{
    address: null, suburb: "Avondale", price: 900, currency: "USD", currencyConfigured: true,
    transactionType: "rental", propertyCategory: null, bedrooms: null, bathrooms: null, sizeSqm: null,
    description: null, status: "available", photoCount: 0,
  } });
  assert.equal(withCurrency.priceLabel, "USD 900");
  assert.equal(withCurrency.currencyContext, "quotation_currency");
});

test("catalogue links stay on the verified website host", () => {
  assert.equal(safeAgencyHttpUrl("https://haven.example", "https://haven.example/listings"), "https://haven.example/listings");
  assert.equal(safeAgencyHttpUrl("https://haven.example", "https://other.example/listings"), null);
  assert.equal(safeAgencyHttpUrl("https://haven.example", "http://haven.example/listings"), null);
  assert.equal(safeAgencyHttpUrl("https://haven.example", "javascript:alert(1)"), null);
  assert.equal(safeAgencyHttpUrl(null, "https://haven.example/listings"), null);
});

test("enquiry assignment preserves an existing owner", () => {
  const kept = enquiryAssigneeOverride({
    routing: "assign_marketing_agent",
    openLeadOwnerId: "agent-b",
    marketingAgentEligible: true,
    marketingAgentId: "agent-a",
  });
  assert.equal(kept.overrideAssigneeId, undefined);
  assert.equal(kept.preservedOwnerId, "agent-b");
  const fresh = enquiryAssigneeOverride({
    routing: "assign_marketing_agent",
    openLeadOwnerId: null,
    marketingAgentEligible: true,
    marketingAgentId: "agent-a",
  });
  assert.equal(fresh.overrideAssigneeId, "agent-a");
  const agency = enquiryAssigneeOverride({
    routing: "agency_assignment",
    openLeadOwnerId: null,
    marketingAgentEligible: true,
    marketingAgentId: "agent-a",
  });
  assert.equal(agency.overrideAssigneeId, undefined);
});

test("duplicate submissions replay and concurrent pending submissions retry", () => {
  assert.equal(submissionReplay({ leadId: "lead-1", status: "accepted", ageMs: 10 }), "replay");
  assert.equal(submissionReplay({ leadId: null, status: "pending", ageMs: 1000 }), "retry");
  assert.equal(submissionReplay({ leadId: null, status: "failed", ageMs: 120_000 }), "takeover");
});

test("viewing times require a timezone and are not confirmed bookings", () => {
  assert.equal(viewingInstant("2026-12-01T10:00:00").ok, false);
  const future = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
  const parsed = viewingInstant(future);
  assert.equal(parsed.ok, true);
});

test("preview fetches are not human visits and WhatsApp clicks are not leads", () => {
  assert.equal(classifyUserAgent("WhatsApp/2.1"), "preview");
  assert.equal(classifyUserAgent("Mozilla/5.0 (compatible; WhatsApp/2.19.81)"), "preview");
  assert.equal(classifyUserAgent("facebookexternalhit/1.1"), "preview");
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 WhatsApp/2.23.24.79"),
    "human"
  );
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.23.24.79"),
    "human"
  );
  assert.equal(classifyUserAgent("curl/8.0"), "automation");
  assert.equal(classifyUserAgent("Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1)"), "automation");
  assert.equal(classifyUserAgent("Mozilla/5.0"), "human");
  const totals = totalsFromCounts([
    { eventType: "page_view", botClass: "preview", count: 40 },
    { eventType: "page_view", botClass: "human", count: 4 },
    { eventType: "whatsapp_click", botClass: "human", count: 2 },
    { eventType: "enquiry_submit", botClass: "human", count: 1 },
    { eventType: "whatsapp_conversation_confirmed", botClass: "human", count: 0 },
  ], 3);
  assert.equal(totals.visits, 4);
  assert.equal(totals.previewFetches, 40);
  assert.equal(totals.whatsappClicks, 2);
  assert.equal(totals.confirmedWhatsappLeads, 0);
  assert.equal(totals.enquiries, 1);
  assert.deepEqual(visitSeries([{ day: "2026-11-02", eventType: "page_view", botClass: "preview", count: 9 }]), []);
  const filled = fillVisitDays("2026-11-08T00:00:00.000Z", "2026-11-11T00:00:00.000Z", [{ day: "2026-11-09", visits: 2 }]);
  assert.deepEqual(filled, [
    { day: "2026-11-08", visits: 0 },
    { day: "2026-11-09", visits: 2 },
    { day: "2026-11-10", visits: 0 },
  ]);
});

test("insights are omitted when there is no supporting count", () => {
  assert.deepEqual(factualInsights(totalsFromCounts([], 0), {}), []);
  const lines = factualInsights(totalsFromCounts([{ eventType: "page_view", botClass: "human", count: 24 }], 10), { whatsapp: 20, direct: 4 });
  assert.equal(lines.some((line) => line.includes("24")), true);
  assert.equal(lines.some((line) => line.includes("WhatsApp")), true);
});

test("deal notes do not claim a sale the link did not own", () => {
  assert.equal(dealOutcomeNote({ leadWon: false, transactionLinked: false, marketingAgentId: "a", operationalOwnerId: "b" }), null);
  assert.match(dealOutcomeNote({ leadWon: true, transactionLinked: true, marketingAgentId: "a", operationalOwnerId: "b" }) ?? "", /differ/);
});

test("public pages show this listing's published photographs and reject other addresses", () => {
  const clientId = "29c76746-f1d2-45fd-b15c-a47e65894569";
  const listingId = "e0ee7f8c-1291-4d97-98bc-ea197bb073ce";
  const base = "https://media.example.test";
  const own = `${base}/clients/${clientId}/projects/real-estate-listing-${listingId}/originals/front.jpg`;
  const otherListing = `${base}/clients/${clientId}/projects/real-estate-listing-other/originals/front.jpg`;
  const otherHost = `https://files.example.test/clients/${clientId}/projects/real-estate-listing-${listingId}/originals/front.jpg`;
  const privateKey = `clients/${clientId}/listings/${listingId}/photos/room.jpg`;
  assert.equal(authorisedMarketingPhotoUrl(own, clientId, listingId, base), own);
  assert.equal(authorisedMarketingPhotoUrl(`${own}?download=1`, clientId, listingId, base), null);
  assert.equal(authorisedMarketingPhotoUrl(otherListing, clientId, listingId, base), null);
  assert.equal(authorisedMarketingPhotoUrl(otherHost, clientId, listingId, base), null);
  assert.equal(authorisedMarketingPhotoUrl("http://media.example.test/front.jpg", clientId, listingId, base), null);
  const sources = publicListingPhotoSources([privateKey, own, otherHost, "not-a-photo"], clientId, listingId, "hillside-5e95f1db", null, base);
  assert.deepEqual(sources, [publicMediaPath("hillside-5e95f1db", 0), own]);
});

test("public media paths are same-origin and not expiring storage URLs", () => {
  const path = publicMediaPath("borrowdale-ab12", 0, "token");
  assert.equal(mediaPathIsDurableMarketingAsset(path), true);
  assert.equal(path.includes("X-Amz-Signature"), false);
});

test("Harare days start two hours before UTC midnight", () => {
  const range = rangeForPreset("custom", new Date("2026-11-02T12:00:00Z"), "Africa/Harare", "2026-11-02", "2026-11-02");
  assert.equal(range?.from.toISOString(), "2026-11-01T22:00:00.000Z");
  assert.equal(range?.to.toISOString(), "2026-11-02T22:00:00.000Z");
  assert.equal(rangeForPreset("7d", new Date(), "Not/AZone"), null);
});

test("WhatsApp prefill uses the public slug rather than an internal id", () => {
  const text = whatsAppPrefill("Borrowdale", "borrowdale-ab12");
  assert.match(text, /Borrowdale/);
  assert.equal(text.includes(org), false);
  assert.equal(whatsAppLink("263771234567", text)?.startsWith("https://wa.me/263771234567?text="), true);
  assert.equal(whatsAppLink("077", text), null);
});

test("the desk names links with visits and no enquiry, and listings with no link", () => {
  const desk = buildMarketingDesk({
    shares: [
      { id: "s1", listingId: "l1", status: "active", address: "14 Kingsmead", suburb: "Borrowdale" },
      { id: "s2", listingId: "l2", status: "active", address: "8 Stonechat Lane", suburb: "Borrowdale" },
      { id: "s3", listingId: "l3", status: "revoked", address: "Flat 4B Kensington", suburb: "Avondale" },
    ],
    counts: [
      { shareId: "s1", eventType: "page_view", botClass: "human", count: 6 },
      { shareId: "s1", eventType: "page_view", botClass: "preview", count: 4 },
      { shareId: "s2", eventType: "page_view", botClass: "human", count: 8 },
      { shareId: "s2", eventType: "enquiry_submit", botClass: "human", count: 1 },
      { shareId: "s2", eventType: "viewing_request", botClass: "human", count: 1 },
      { shareId: "s3", eventType: "page_view", botClass: "human", count: 9 },
    ],
    listings: [
      { id: "l1", address: "14 Kingsmead", suburb: "Borrowdale" },
      { id: "l4", address: "2 Baines Avenue", suburb: "Avondale" },
      { id: "l5", address: null, suburb: "Hillside" },
    ],
  });
  assert.equal(desk.visits, 14);
  assert.equal(desk.enquiries, 1);
  assert.equal(desk.viewingRequests, 1);
  assert.equal(desk.activeLinks, 2);
  assert.equal(desk.quiet.length, 1);
  assert.equal(desk.quiet[0]?.title, "14 Kingsmead");
  assert.equal(desk.quiet[0]?.line, "6 visits. No enquiry yet.");
  assert.equal(desk.unlinked.length, 2);
  assert.equal(desk.unlinked[0]?.title, "2 Baines Avenue");
  assert.equal(desk.unlinked[0]?.line, "No personal link yet.");
  assert.equal(desk.unlinked[1]?.title, "Hillside");
  assert.equal(desk.unlinked[1]?.meta, "On the market");
  assert.equal(desk.quiet[0]?.action, "Analytics");
  assert.equal(desk.unlinked[0]?.action, "Open property");
});

test("the desk day line fills quiet days and counts only human visits on active links", () => {
  const desk = buildMarketingDesk({
    range: { from: "2026-11-07T00:00:00.000Z", to: "2026-11-10T00:00:00.000Z" },
    shares: [
      { id: "s1", listingId: "l1", status: "active", address: "14 Kingsmead", suburb: "Borrowdale" },
      { id: "s2", listingId: "l2", status: "revoked", address: "8 Stonechat Lane", suburb: "Borrowdale" },
    ],
    counts: [
      { shareId: "s1", eventType: "page_view", botClass: "human", count: 2, day: "2026-11-08" },
      { shareId: "s1", eventType: "page_view", botClass: "preview", count: 5, day: "2026-11-08" },
      { shareId: "s1", eventType: "whatsapp_click", botClass: "human", count: 1, day: "2026-11-09" },
      { shareId: "s2", eventType: "page_view", botClass: "human", count: 7, day: "2026-11-09" },
    ],
    listings: [],
  });
  assert.deepEqual(desk.series, [
    { day: "2026-11-07", visits: 0 },
    { day: "2026-11-08", visits: 2 },
    { day: "2026-11-09", visits: 0 },
  ]);
  assert.equal(desk.whatsappClicks, 1);
  assert.deepEqual(desk.quiet[0]?.series, [0, 2, 0]);
});

test("attribution keeps marketing separate from operational ownership", () => {
  assert.equal(ATTRIBUTION_WINDOW_DAYS_DEFAULT, 30);
  assert.equal(ATTRIBUTION_PRECEDENCE[0], "existing_operational_owner");
  assert.notEqual(ATTRIBUTION_PRECEDENCE.indexOf("whatsapp_click"), ATTRIBUTION_PRECEDENCE.indexOf("confirmed_inbound_whatsapp"));
});
