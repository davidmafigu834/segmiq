import { createAdminClient } from "@/lib/supabase/admin";
import { createAcquisitionOpportunity, type AcquisitionActor } from "@/lib/real-estate/acquisition-service";
import { canReadListing, type ListingActor } from "@/lib/real-estate/listing-access";
import { listingAgentAfterSellerLink, ownSellerContactId, sellerPhoneDigits } from "@/lib/real-estate/listing-seller";

type Fail = { ok: false; error: string; status: number };

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function linkSellerToListing(input: {
  clientId: string;
  listingId: string;
  actor: AcquisitionActor;
  name: string;
  phone: string;
}): Promise<{ ok: true; name: string; opportunityId: string } | Fail> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (name.length < 2) return { ok: false, error: "Enter the seller's name.", status: 400 };
  if (sellerPhoneDigits(phone).length < 9) return { ok: false, error: "Enter a phone number for the seller.", status: 400 };
  if (input.actor.role !== "SUPER_ADMIN" && input.actor.clientId !== input.clientId) {
    return { ok: false, error: "Forbidden", status: 403 };
  }

  const supabase = createAdminClient();
  const { data: listing, error } = await supabase
    .from("listings")
    .select("id, client_id, agent_id, approval_status, acquisition_opportunity_id, address, suburb, transaction_type")
    .eq("id", input.listingId)
    .eq("client_id", input.clientId)
    .maybeSingle();
  if (error) return { ok: false, error: "The seller was not added.", status: 503 };
  if (!listing) return { ok: false, error: "Not found", status: 404 };
  const reader: ListingActor = { userId: input.actor.id, role: input.actor.role, clientId: input.actor.clientId };
  if (!canReadListing(reader, listing)) return { ok: false, error: "Not found", status: 404 };

  const opportunityId = text(listing.acquisition_opportunity_id);
  const existing = opportunityId
    ? await supabase
        .from("real_estate_acquisition_opportunities")
        .select("id, assigned_agent_id, contact_id, owner_name, converted_listing_id")
        .eq("id", opportunityId)
        .eq("client_id", input.clientId)
        .maybeSingle()
    : { data: null, error: null };
  if (existing.error) return { ok: false, error: "The seller was not added.", status: 503 };
  const row = existing.data;
  const ownerId = text(row?.assigned_agent_id);
  const already = Boolean(text(row?.contact_id) || text(row?.owner_name));
  if (already && ownerId !== input.actor.id) return { ok: false, error: "This property already has a seller.", status: 409 };
  if (ownerId && ownerId !== input.actor.id) return { ok: false, error: "This property already has a seller.", status: 409 };

  const { data: owned } = await supabase
    .from("contacts")
    .select("id, phone, relationship_owner_id")
    .eq("client_id", input.clientId)
    .eq("relationship_owner_id", input.actor.id)
    .limit(200);
  const contactId = ownSellerContactId(
    (owned ?? []).map((contact) => ({
      id: String(contact.id),
      ownerId: text(contact.relationship_owner_id),
      phone: text(contact.phone),
    })),
    input.actor.id,
    phone,
  );

  let sellerContactId = contactId;
  if (!sellerContactId) {
    const created = await supabase
      .from("contacts")
      .insert({
        client_id: input.clientId,
        name,
        phone,
        relationship_owner_id: input.actor.id,
      })
      .select("id")
      .maybeSingle();
    if (created.error || !created.data) return { ok: false, error: "The seller was not added.", status: 503 };
    sellerContactId = String(created.data.id);
  }

  let linkedOpportunityId = row ? String(row.id) : null;
  if (row) {
    const updated = await supabase
      .from("real_estate_acquisition_opportunities")
      .update({
        contact_id: sellerContactId,
        owner_name: name,
        owner_phone: phone,
        assigned_agent_id: input.actor.id,
        converted_listing_id: input.listingId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("client_id", input.clientId);
    if (updated.error) return { ok: false, error: "The seller was not added.", status: 503 };
  } else {
    const intent = listing.transaction_type === "rental" ? "rent" : "sale";
    const created = await createAcquisitionOpportunity({
      clientId: input.clientId,
      actor: input.actor,
      contactId: sellerContactId,
      ownerName: name,
      ownerPhone: phone,
      address: text(listing.address),
      suburb: text(listing.suburb),
      intent,
      source: "agent_prospecting",
      confirmNewContact: true,
    });
    if (!created.ok) return { ok: false, error: created.error, status: created.status };
    linkedOpportunityId = String(created.opportunity.id);
    const claimed = await supabase
      .from("real_estate_acquisition_opportunities")
      .update({ converted_listing_id: input.listingId, updated_at: new Date().toISOString() })
      .eq("id", linkedOpportunityId)
      .eq("client_id", input.clientId);
    if (claimed.error) return { ok: false, error: "The seller was not added.", status: 503 };
  }

  const saved = await supabase
    .from("listings")
    .update({
      agent_id: listingAgentAfterSellerLink(input.actor.id),
      acquisition_opportunity_id: linkedOpportunityId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.listingId)
    .eq("client_id", input.clientId);
  if (saved.error || !linkedOpportunityId) return { ok: false, error: "The seller was not added.", status: 503 };
  return { ok: true, name, opportunityId: linkedOpportunityId };
}
