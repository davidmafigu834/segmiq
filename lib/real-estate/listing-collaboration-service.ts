import { createAdminClient } from "@/lib/supabase/admin";
import { createCollaborationRequest, reviewCollaborationRequest, type AgencyActor } from "@/lib/real-estate/agency-service";
import {
  asPropertyCategories,
  asPropertyCategory,
  matchSearchesForListing,
  type MatchListing,
  type MatchSearch,
} from "@/lib/real-estate/buyer-match";
import { canReadListing, type ListingActor } from "@/lib/real-estate/listing-access";
import { buyerIdsForListing, listingCollaborationOffer } from "@/lib/real-estate/listing-collaboration";

type Fail = { ok: false; error: string; status: number };

export type CollaborationBuyer = { id: string; name: string };
export type CollaborationIncoming = { id: string; agentName: string };

export type CollaborationBoard = {
  canRequest: boolean;
  waiting: boolean;
  buyers: CollaborationBuyer[];
  incoming: CollaborationIncoming[];
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isManager(role: string): boolean {
  return role === "CLIENT_MANAGER" || role === "SUPER_ADMIN";
}

function asSearch(row: Record<string, unknown>): MatchSearch {
  return {
    id: String(row.id),
    clientId: String(row.client_id),
    contactId: String(row.contact_id),
    intent: row.intent === "rental" ? "rental" : "purchase",
    status: String(row.status ?? "needs_review"),
    pipelineStage: (row.pipeline_stage as string | null) ?? null,
    propertyType: (row.property_type as string | null) ?? null,
    propertyCategories: asPropertyCategories(row.property_categories),
    budgetMin: num(row.budget_min),
    budgetMax: num(row.budget_max),
    locations: Array.isArray(row.locations) ? (row.locations as string[]) : [],
    bedrooms: num(row.bedrooms),
    bathrooms: num(row.bathrooms),
    allowAboveBudget: Boolean(row.allow_above_budget),
    allowAlternateLocations: row.allow_alternate_locations !== false,
    assignedAgentId: (row.assigned_agent_id as string | null) ?? null,
  };
}

const SEARCH_COLUMNS =
  "id, client_id, contact_id, intent, status, pipeline_stage, property_type, property_categories, budget_min, budget_max, locations, bedrooms, bathrooms, allow_above_budget, allow_alternate_locations, assigned_agent_id";

export async function readListingCollaboration(input: {
  clientId: string;
  listingId: string;
  actor: AgencyActor;
}): Promise<{ ok: true; board: CollaborationBoard } | Fail> {
  if (input.actor.role !== "SUPER_ADMIN" && input.actor.clientId !== input.clientId) {
    return { ok: false, error: "Forbidden", status: 403 };
  }
  const supabase = createAdminClient();
  const { data: listing, error } = await supabase
    .from("listings")
    .select("id, client_id, agent_id, transaction_type, status, approval_status, price, suburb, address, bedrooms, bathrooms, size_sqm, property_category")
    .eq("id", input.listingId)
    .eq("client_id", input.clientId)
    .maybeSingle();
  if (error || !listing) return { ok: false, error: "Not found", status: 404 };
  const reader: ListingActor = { userId: input.actor.id, role: input.actor.role, clientId: input.actor.clientId };
  if (!canReadListing(reader, listing)) return { ok: false, error: "Not found", status: 404 };

  const listingAgentId = text(listing.agent_id);
  const { data: assigned } = await supabase
    .from("real_estate_buyer_searches")
    .select(SEARCH_COLUMNS)
    .eq("client_id", input.clientId)
    .eq("assigned_agent_id", input.actor.id)
    .limit(200);
  const searches = new Map<string, Record<string, unknown>>();
  for (const row of assigned ?? []) searches.set(String(row.id), row as Record<string, unknown>);

  const { data: viewings } = await supabase
    .from("viewings")
    .select("buyer_search_id")
    .eq("client_id", input.clientId)
    .eq("listing_id", input.listingId)
    .eq("agent_id", input.actor.id)
    .limit(100);
  const viewingSearchIds = [...new Set((viewings ?? []).map((row) => text(row.buyer_search_id)).filter((id): id is string => Boolean(id)))];
  const missing = viewingSearchIds.filter((id) => !searches.has(id));
  if (missing.length) {
    const extra = await supabase
      .from("real_estate_buyer_searches")
      .select(SEARCH_COLUMNS)
      .eq("client_id", input.clientId)
      .eq("assigned_agent_id", input.actor.id)
      .in("id", missing);
    for (const row of extra.data ?? []) searches.set(String(row.id), row as Record<string, unknown>);
  }

  const contactIds = [...new Set([...searches.values()].map((row) => text(row.contact_id)).filter((id): id is string => Boolean(id)))];
  const { data: contacts } = contactIds.length
    ? await supabase.from("contacts").select("id, name, interested_listing_ids").eq("client_id", input.clientId).in("id", contactIds)
    : { data: [] as Array<{ id: string; name: string | null; interested_listing_ids: unknown }> };
  const nameByContact = new Map((contacts ?? []).map((row) => [String(row.id), text(row.name) ?? "Buyer"]));
  const interestedContacts = new Set(
    (contacts ?? [])
      .filter((row) => Array.isArray(row.interested_listing_ids) && (row.interested_listing_ids as unknown[]).includes(input.listingId))
      .map((row) => String(row.id)),
  );

  const matchListing: MatchListing = {
    id: String(listing.id),
    clientId: String(listing.client_id),
    transactionType: String(listing.transaction_type ?? ""),
    status: (listing.status as string | null) ?? null,
    approvalStatus: (listing.approval_status as string | null) ?? "approved",
    price: num(listing.price),
    suburb: (listing.suburb as string | null) ?? null,
    bedrooms: num(listing.bedrooms),
    bathrooms: num(listing.bathrooms),
    sizeSqm: num(listing.size_sqm),
    propertyType: null,
    propertyCategory: asPropertyCategory(listing.property_category),
    agentId: listingAgentId,
  };
  const matchedSearchIds = matchSearchesForListing(matchListing, [...searches.values()].map(asSearch), new Map()).map((row) => row.searchId);
  const interestedSearchIds = [...searches.values()]
    .filter((row) => interestedContacts.has(text(row.contact_id) ?? ""))
    .map((row) => String(row.id));
  const ownBuyerIds = buyerIdsForListing({
    actorSearchIds: [...searches.keys()],
    viewingSearchIds,
    interestedSearchIds,
    matchedSearchIds,
  });

  const { data: open } = await supabase
    .from("real_estate_collaboration_requests")
    .select("id, requesting_user_id, search_id, owning_user_id")
    .eq("client_id", input.clientId)
    .eq("listing_id", input.listingId)
    .eq("kind", "listing_assistance")
    .eq("status", "requested")
    .limit(40);
  const requests = open ?? [];
  const offer = listingCollaborationOffer({
    actorId: input.actor.id,
    actorRole: input.actor.role,
    listingAgentId,
    ownBuyerIds,
    requestedBuyerIds: requests
      .filter((row) => row.requesting_user_id === input.actor.id)
      .map((row) => text(row.search_id))
      .filter((id): id is string => Boolean(id)),
  });

  const incomingRows = isManager(input.actor.role)
    ? requests.filter((row) => row.requesting_user_id !== input.actor.id)
    : requests.filter((row) => row.owning_user_id === input.actor.id && row.requesting_user_id !== input.actor.id);
  const requesterIds = [...new Set(incomingRows.map((row) => text(row.requesting_user_id)).filter((id): id is string => Boolean(id)))];
  const { data: people } = requesterIds.length
    ? await supabase.from("users").select("id, name").eq("client_id", input.clientId).in("id", requesterIds)
    : { data: [] as Array<{ id: string; name: string | null }> };
  const nameByUser = new Map((people ?? []).map((row) => [String(row.id), text(row.name) ?? "An agent"]));

  return {
    ok: true,
    board: {
      canRequest: offer.canRequest,
      waiting: offer.waiting,
      buyers: offer.buyerIds.map((id) => {
        const contactId = text(searches.get(id)?.contact_id);
        return { id, name: (contactId && nameByContact.get(contactId)) || "Buyer" };
      }),
      incoming: incomingRows.map((row) => ({
        id: String(row.id),
        agentName: nameByUser.get(text(row.requesting_user_id) ?? "") ?? "An agent",
      })),
    },
  };
}

async function notify(clientId: string, userId: string | null, message: string) {
  if (!userId) return;
  const supabase = createAdminClient();
  const inserted = await supabase.from("notifications").insert({
    user_id: userId,
    client_id: clientId,
    type: "BUYER_INTRODUCTION",
    message,
    read: false,
  });
  if (inserted.error) console.error("[listing-collaboration]", inserted.error.message);
}

export async function requestListingCollaboration(input: {
  clientId: string;
  listingId: string;
  actor: AgencyActor;
  searchId: string;
}): Promise<{ ok: true } | Fail> {
  const board = await readListingCollaboration(input);
  if (!board.ok) return board;
  if (!board.board.buyers.some((buyer) => buyer.id === input.searchId)) {
    return { ok: false, error: "Choose a buyer you have for this listing.", status: 400 };
  }
  const created = await createCollaborationRequest({
    clientId: input.clientId,
    actor: input.actor,
    kind: "listing_assistance",
    listingId: input.listingId,
    searchId: input.searchId,
    note: "Has a buyer for this listing.",
  });
  if (!created.ok) return created;
  if (!created.alreadyRequested) {
    const place = await listingPlace(input.clientId, input.listingId);
    await notify(input.clientId, await listingOwner(input.clientId, input.listingId), `Collaboration requested on ${place}.`);
  }
  return { ok: true };
}

export async function reviewListingCollaboration(input: {
  clientId: string;
  listingId: string;
  actor: AgencyActor;
  requestId: string;
  decision: "approved" | "declined";
}): Promise<{ ok: true } | Fail> {
  if (input.decision !== "approved" && input.decision !== "declined") {
    return { ok: false, error: "Choose approve or decline.", status: 400 };
  }
  const supabase = createAdminClient();
  const { data: row } = await supabase
    .from("real_estate_collaboration_requests")
    .select("id, listing_id, requesting_user_id")
    .eq("id", input.requestId)
    .eq("client_id", input.clientId)
    .maybeSingle();
  if (!row || row.listing_id !== input.listingId) return { ok: false, error: "Request not found.", status: 404 };
  const reviewed = await reviewCollaborationRequest({
    clientId: input.clientId,
    actor: input.actor,
    requestId: input.requestId,
    decision: input.decision,
  });
  if (!reviewed.ok) return reviewed;
  const place = await listingPlace(input.clientId, input.listingId);
  const message =
    input.decision === "approved"
      ? `Your collaboration request on ${place} was approved.`
      : `Your collaboration request on ${place} was declined.`;
  await notify(input.clientId, text(row.requesting_user_id), message);
  return { ok: true };
}

async function listingRow(clientId: string, listingId: string) {
  const supabase = createAdminClient();
  const { data } = await supabase.from("listings").select("address, suburb, agent_id").eq("id", listingId).eq("client_id", clientId).maybeSingle();
  return data;
}

async function listingPlace(clientId: string, listingId: string): Promise<string> {
  const data = await listingRow(clientId, listingId);
  return text(data?.address) || text(data?.suburb) || "a listing";
}

async function listingOwner(clientId: string, listingId: string): Promise<string | null> {
  const data = await listingRow(clientId, listingId);
  return text(data?.agent_id);
}
