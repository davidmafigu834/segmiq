import { canReadListing, listingReadDto, canAssignListingAgent } from "@/lib/real-estate/listing-access";
import { bearerListingPhotoError } from "@/lib/real-estate/mobile-workflows";
import { NextResponse } from "next/server";
import { requireClientAccessFromRequest } from "@/lib/api-guards";
import { canAccessClient } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { contactMatchesListing, canManageListings, type BuyerMatchContact } from "@/lib/real-estate/helpers";
import { loadExplicitDemandContactIds } from "@/lib/real-estate/foundation-sync";
import { canViewBuyerOnListing } from "@/lib/real-estate/buyer-contact-access";
import { loadBuyerContactAccessFacts } from "@/lib/real-estate/buyer-contact-access-service";
import { assertManualListingStatusChange } from "@/lib/real-estate/listing-availability";
import { countActiveTransactions, listReservingOfferIds } from "@/lib/real-estate/listing-availability-service";
import {
  canApproveListings,
  canSubmitListings,
  listingWriteSchema,
} from "@/lib/real-estate/listings";
import { assertComplianceProgressAllowed } from "@/lib/real-estate/compliance-service";
import { loadListingHouse } from "@/lib/real-estate/listing-house-load";
import { propertySellerView } from "@/lib/real-estate/listing-seller";

export const dynamic = "force-dynamic";

const patchSchema = listingWriteSchema;

export async function GET(
  req: Request,
  { params }: { params: { clientId: string; listingId: string } }
) {
  const g = await requireClientAccessFromRequest(req, params.clientId);
  if ("error" in g) return g.error;

  const supabase = createAdminClient();
  const { data: listing, error } = await supabase
    .from("listings")
    .select("*")
    .eq("id", params.listingId)
    .eq("client_id", params.clientId)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!listing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!canReadListing(g.session, listing)) return NextResponse.json({ error: "Listing is private", code: "LISTING_PRIVATE" }, { status: 403 });
  const listingDto = listingReadDto(g.session, listing, req.headers.has("authorization"));
  const loadedHouse = await loadListingHouse(params.clientId, params.listingId);
  const sellerOwnerId = (listing.agent_id as string | null) ?? null;
  const sellerView = propertySellerView({
    actorId: g.session.userId,
    actorRole: g.session.role,
    sellerOwnerId,
    sellerName: loadedHouse.seller?.name ?? null,
    opportunityId: loadedHouse.opportunityId,
    opportunityOwnerId: sellerOwnerId,
  });
  const house = {
    ...(sellerView.seller ? loadedHouse : { ...loadedHouse, seller: null }),
    canAddSeller: sellerView.canAddSeller,
  };
  const { data: contacts } = await supabase
    .from("contacts")
    .select(
      "id, name, phone, email, buyer_budget_min, buyer_budget_max, buyer_bedrooms_wanted, buyer_area_preference, interested_listing_ids"
    )
    .eq("client_id", params.clientId);

  const demandIds = await loadExplicitDemandContactIds(params.clientId);
  const matches = ((contacts ?? []) as (BuyerMatchContact & { interested_listing_ids?: unknown })[])
    .filter((c) => demandIds.has(c.id) && contactMatchesListing(c, listing))
    .map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      buyer_budget_min: c.buyer_budget_min,
      buyer_budget_max: c.buyer_budget_max,
      buyer_bedrooms_wanted: c.buyer_bedrooms_wanted,
      buyer_area_preference: c.buyer_area_preference,
    }));

  if (g.session.role === "SALESPERSON") {
    const facts = await loadBuyerContactAccessFacts(
      params.clientId,
      matches.map((match) => match.id)
    );
    if (!facts.ok) return NextResponse.json({ error: "Could not load matches." }, { status: 500 });
    const listingFact = {
      id: String(listing.id),
      clientId: params.clientId,
      status: (listing.status as string | null) ?? null,
      approvalStatus: (listing.approval_status as string | null) ?? null,
    };
    const visible = matches.filter((match) =>
      canViewBuyerOnListing({
        actor: { id: g.session.userId, role: g.session.role, clientId: g.session.clientId },
        recordClientId: params.clientId,
        contactId: match.id,
        searches: facts.searches,
        listing: listingFact,
        introductions: facts.introductions,
      })
    );
    return NextResponse.json({ listing: listingDto, matches: visible, house });
  }

  return NextResponse.json({ listing: listingDto, matches, house });
}

export async function PATCH(
  req: Request,
  { params }: { params: { clientId: string; listingId: string } }
) {
  const guard = await requireClientAccessFromRequest(req, params.clientId);
  if (guard.error) return guard.error;
  const session = guard.session;
  if (!canAccessClient(session.role, session.clientId, params.clientId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!canSubmitListings(session.role)) {
    return NextResponse.json({ error: "Listing edits are limited to the agency team" }, { status: 403 });
  }

  const parsed = patchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body", details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: existing } = await supabase
    .from("listings")
    .select("id, agent_id, approval_status")
    .eq("id", params.listingId)
    .eq("client_id", params.clientId)
    .maybeSingle();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const manager = canApproveListings(session.role);
  const statusOnly = Object.keys(parsed.data).length === 1 && parsed.data.status != null;
  if (!manager) {
    const own = existing.agent_id === session.userId;
    const open = existing.approval_status === "draft" || existing.approval_status === "pending_approval";
    if (!own || (!open && !statusOnly)) {
      return NextResponse.json(
        { error: own ? "Agents can only edit their own draft or pending listings" : "Agents can only edit their own listings" },
        { status: 403 }
      );
    }
  }

  const body = parsed.data;
  const mobile = req.headers.has("authorization");
  const photoError = mobile ? bearerListingPhotoError(body.photos, params.clientId, params.listingId) : null;
  if (photoError) return NextResponse.json(photoError, { status: 400 });
  if (!canAssignListingAgent(session, body.agent_id)) return NextResponse.json({ error: "Cannot assign another agent", code: "FORBIDDEN" }, { status: 403 });
  if (body.agent_id) {
    const agent = await supabase.from("users").select("id").eq("id", body.agent_id).eq("client_id", params.clientId).eq("is_active", true).maybeSingle();
    if (agent.error) return NextResponse.json({ error: "Agent lookup unavailable", code: "SERVICE_UNAVAILABLE" }, { status: 503 });
    if (!agent.data) return NextResponse.json({ error: "Invalid agent", code: "INVALID_REQUEST" }, { status: 400 });
  }
  if (!manager && (body.approval_status === "approved" || body.approval_status === "rejected")) {
    return NextResponse.json({ error: "Only managers can approve listings" }, { status: 403 });
  }
  if (
    body.approval_status === "pending_approval" &&
    existing.approval_status !== "draft" &&
    existing.approval_status !== "pending_approval" &&
    existing.approval_status !== "rejected"
  ) {
    return NextResponse.json({ error: "Only a draft can be submitted for approval" }, { status: 409 });
  }
  if (body.status) {
    const [reserving, activeTxns, completed] = await Promise.all([
      listReservingOfferIds(params.clientId, params.listingId),
      countActiveTransactions(params.clientId, params.listingId),
      supabase
        .from("real_estate_transactions")
        .select("id", { count: "exact", head: true })
        .eq("client_id", params.clientId)
        .eq("listing_id", params.listingId)
        .eq("status", "completed"),
    ]);
    const manual = assertManualListingStatusChange({
      nextStatus: body.status,
      reservingOfferCount: reserving.length,
      activeTransactionCount: activeTxns,
      completedTransactionCount: completed.count ?? 0,
    });
    if (!manual.ok) return NextResponse.json({ error: manual.error }, { status: 409 });
  }
  if (body.status === "sold" || body.status === "let" || body.status === "rented") {
    const gate = await assertComplianceProgressAllowed({
      clientId: params.clientId,
      listingId: params.listingId,
      checkpoint: "listing_completion",
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.message, code: gate.code }, { status: 409 });
    }
  }

  const now = new Date().toISOString();
  const update: Record<string, unknown> = { updated_at: now };
  for (const key of Object.keys(body) as (keyof typeof body)[]) {
    if (body[key] !== undefined) update[key] = body[key];
  }
  if (typeof body.address === "string") update.address = body.address.trim() || null;
  if (typeof body.suburb === "string") update.suburb = body.suburb.trim() || null;
  if (typeof body.description === "string") update.description = body.description.trim() || null;
  if (typeof body.external_reference === "string") {
    update.external_reference = body.external_reference.trim() || null;
  }
  if (body.approval_status === "approved") {
    update.approved_at = now;
    update.approved_by = session.userId;
    update.rejection_reason = null;
  } else if (body.approval_status === "pending_approval") {
    update.submitted_for_approval_at = now;
  } else if (body.approval_status === "rejected") {
    update.approved_at = null;
    update.approved_by = session.userId;
  }

  const { data, error } = await supabase
    .from("listings")
    .update(update)
    .eq("id", params.listingId)
    .eq("client_id", params.clientId)
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const submitted =
    body.approval_status === "pending_approval" &&
    (existing.approval_status === "draft" || existing.approval_status === "rejected");
  if (submitted) {
    const { markAcquisitionSubmittedFromListing } = await import("@/lib/real-estate/acquisition-service");
    await markAcquisitionSubmittedFromListing({
      clientId: params.clientId,
      listingId: params.listingId,
      actorId: session.userId,
    });
  }
  if (body.approval_status === "approved" || body.approval_status === "rejected") {
    const { markAcquisitionConvertedFromListing } = await import("@/lib/real-estate/acquisition-service");
    await markAcquisitionConvertedFromListing({
      clientId: params.clientId,
      listingId: params.listingId,
      actorId: session.userId,
      approved: body.approval_status === "approved",
    });
  }
  const { data: live } = await supabase
    .from("listings")
    .select("status, approval_status")
    .eq("id", params.listingId)
    .eq("client_id", params.clientId)
    .maybeSingle();
  if (live) {
    // Live listings notify matching searches; anything else invalidates earlier match notifications.
    const { discoverMatchesForListing } = await import("@/lib/real-estate/buyer-sales-service");
    await discoverMatchesForListing({ clientId: params.clientId, listingId: params.listingId });
  }
  const actor = { userId: session.userId, role: session.role, clientId: session.clientId };
  return NextResponse.json({ listing: mobile ? listingReadDto(actor, data, true) : data });
}

export async function DELETE(
  req: Request,
  { params }: { params: { clientId: string; listingId: string } }
) {
  const guard = await requireClientAccessFromRequest(req, params.clientId);
  if (guard.error) return guard.error;
  const session = guard.session;
  if (!canAccessClient(session.role, session.clientId, params.clientId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!canManageListings(session.role)) {
    return NextResponse.json({ error: "Listing edits are limited to managers" }, { status: 403 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("listings")
    .delete()
    .eq("id", params.listingId)
    .eq("client_id", params.clientId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
