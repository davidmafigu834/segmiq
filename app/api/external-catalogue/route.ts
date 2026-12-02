import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashWebsiteApiKey } from "@/lib/auth/website-api-keys";
import { checkDbRateLimit } from "@/lib/auth/db-rate-limit";
import { clientIpFromRequest } from "@/lib/auth/user-sessions";
import { listingCompliancePublication } from "@/lib/real-estate/compliance-management/publication";
import {
  authorisedMarketingPhotoUrl,
  cataloguePublishesStatus,
  countPrivatePhotos,
  DEFAULT_LISTING_PAGE_SETTINGS,
  listingMarketingGate,
} from "@/lib/real-estate/agent-listing-pages/policy";
import { LISTING_STATUS_LABEL } from "@/lib/real-estate/listings";
import type { ListingStatus } from "@/types";
import { ensureSlug, getListingPageSettings } from "@/lib/real-estate/agent-listing-pages/service";

export const dynamic = "force-dynamic";

const PUBLIC_DEALS = new Set(["sale", "rental", "new_development"]);

function extractApiKey(req: Request): string {
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.match(/^Bearer\s+(.+)$/i);
  if (bearer?.[1]) return bearer[1].trim();
  const headerKey = req.headers.get("x-api-key");
  return headerKey?.trim() ?? "";
}

/**
 * GET /api/external-catalogue
 * Approved Landlords Junction stock for the company website.
 * Auth: Authorization: Bearer sk_live_… or x-api-key.
 * Sold and let listings stay in the feed with their new availability.
 * Drafts and rejected listings stay in SegmiQ.
 */
export async function GET(req: Request) {
  const apiKey = extractApiKey(req);
  if (!apiKey) return NextResponse.json({ ok: false, error: "Missing api_key" }, { status: 401 });

  const supabase = createAdminClient();
  const keyHash = hashWebsiteApiKey(apiKey);
  const limited = await checkDbRateLimit({
    key: `external-catalogue:${keyHash.slice(0, 32)}:${clientIpFromRequest(req) ?? "unknown"}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
  }

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, business_type, is_active, is_archived, dial_code")
    .eq("website_integration_api_key_hash", keyHash)
    .maybeSingle();
  if (clientError || !client) {
    return NextResponse.json({ ok: false, error: "Invalid api_key" }, { status: 401 });
  }
  if (client.is_active === false || client.is_archived === true || client.business_type !== "real_estate") {
    return NextResponse.json({ ok: false, error: "Catalogue is not available" }, { status: 403 });
  }

  const clientId = client.id as string;
  const settingsResult = await getListingPageSettings(supabase, clientId);
  const settings = settingsResult.ok ? settingsResult.settings : { ...DEFAULT_LISTING_PAGE_SETTINGS, enabled: false };
  if (!settings.enabled) {
    return NextResponse.json({ ok: true, currency: null, listings: [], agents: [] });
  }

  const { data: currencyRow } = await supabase
    .from("quotation_settings")
    .select("default_currency")
    .eq("client_id", clientId)
    .maybeSingle();
  const currencyCode = String(currencyRow?.default_currency ?? "").trim().toUpperCase();
  const currency = /^[A-Z]{3}$/.test(currencyCode) ? currencyCode : null;

  const { data: rows, error: listError } = await supabase
    .from("listings")
    .select(
      "id, client_id, agent_id, approval_status, status, address, suburb, price, bedrooms, bathrooms, size_sqm, description, photos, property_category, transaction_type, public_slug, external_reference, created_at, updated_at",
    )
    .eq("client_id", clientId)
    .order("updated_at", { ascending: false })
    .limit(300);
  if (listError) {
    return NextResponse.json({ ok: false, error: "Could not load listings" }, { status: 503 });
  }

  const { data: people } = await supabase
    .from("users")
    .select("id, name, phone, role, is_active, avatar_url")
    .eq("client_id", clientId)
    .eq("is_active", true);

  const agentsById = new Map(
    ((people ?? []) as Array<Record<string, unknown>>).map((person) => [String(person.id), person]),
  );

  const listings = [];
  const publishedAgentIds = new Set<string>();

  for (const row of (rows ?? []) as Array<Record<string, unknown>>) {
    const transaction = String(row.transaction_type ?? "");
    const status = String(row.status ?? "");
    if (!PUBLIC_DEALS.has(transaction) || !cataloguePublishesStatus(status)) continue;

    const publication = await listingCompliancePublication(supabase, clientId, String(row.id));
    const gate = listingMarketingGate({
      organisationId: clientId,
      listingOrganisationId: clientId,
      approvalStatus: (row.approval_status as string | null) ?? null,
      status,
      compliancePublication: publication,
      featureEnabled: settings.enabled,
      organisationActive: true,
    });
    if (!gate.ok) continue;

    const slug = await ensureSlug(supabase, row);
    if (!slug) continue;

    const photoIndexes = Array.from(
      { length: countPrivatePhotos(row.photos, clientId, String(row.id)) },
      (_, index) => index,
    );
    const imageUrls = Array.isArray(row.photos)
      ? row.photos.flatMap((value) => {
          const url = authorisedMarketingPhotoUrl(
            value,
            clientId,
            String(row.id),
            process.env.CLOUDFLARE_R2_PUBLIC_URL,
          );
          return url ? [url] : [];
        })
      : [];

    const agentId = row.agent_id ? String(row.agent_id) : null;
    if (agentId) publishedAgentIds.add(agentId);

    listings.push({
      id: row.id,
      slug,
      reference: typeof row.external_reference === "string" ? row.external_reference : null,
      title: text(row.address) || text(row.suburb) || "Property",
      description: text(row.description) || "",
      transaction,
      availability: status,
      status_label: status in LISTING_STATUS_LABEL ? LISTING_STATUS_LABEL[status as ListingStatus] : status,
      category: text(row.property_category),
      price: row.price == null || !Number.isFinite(Number(row.price)) ? null : Number(row.price),
      bedrooms: finiteInt(row.bedrooms),
      bathrooms: finiteInt(row.bathrooms),
      size_sqm: row.size_sqm == null || !Number.isFinite(Number(row.size_sqm)) ? null : Number(row.size_sqm),
      suburb: text(row.suburb) || "",
      address: text(row.address),
      photo_indexes: photoIndexes,
      image_urls: imageUrls,
      agent_id: agentId,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  }

  const agents = [...publishedAgentIds].flatMap((id) => {
    const person = agentsById.get(id);
    if (!person || person.is_active === false) return [];
    const avatar = typeof person.avatar_url === "string" && person.avatar_url.startsWith("https://")
      ? person.avatar_url
      : null;
    return [
      {
        id,
        name: text(person.name) || "Agent",
        phone: text(person.phone),
        role: person.role === "CLIENT_MANAGER" ? "manager" : "agent",
        image_url: avatar,
      },
    ];
  });

  return NextResponse.json(
    { ok: true, currency, listings, agents },
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function finiteInt(value: unknown): number | null {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return Math.trunc(Number(value));
}
