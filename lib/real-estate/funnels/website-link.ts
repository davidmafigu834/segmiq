import { getPublicBaseUrl } from "@/lib/constants";
import { validateVerifiedWebsite } from "@/lib/real-estate/agent-listing-pages/policy";
import { getListingPageSettings } from "@/lib/real-estate/agent-listing-pages/service";

/** Agencies whose marketing links open their own website until a verified website is saved. */
const AGENCY_SITES: Record<string, string> = {
  "landlords-junction-properties": "https://landlordsjunction.co.zw",
};

export function agencyListingLink(input: {
  verifiedWebsite: string | null;
  clientSlug: string | null;
}): { baseUrl: string; onAgencySite: boolean } {
  const verified = validateVerifiedWebsite(input.verifiedWebsite)?.replace(/\/$/, "") ?? null;
  const fallback = input.clientSlug ? AGENCY_SITES[input.clientSlug] : undefined;
  const origin = verified ?? fallback ?? null;
  if (origin) return { baseUrl: origin, onAgencySite: true };
  return { baseUrl: getPublicBaseUrl(), onAgencySite: false };
}

export async function loadAgencyListingLink(
  db: Parameters<typeof getListingPageSettings>[0],
  clientId: string | null,
): Promise<{ baseUrl: string; onAgencySite: boolean }> {
  if (!clientId) return { baseUrl: getPublicBaseUrl(), onAgencySite: false };
  const [{ data }, settings] = await Promise.all([
    db.from("clients").select("slug").eq("id", clientId).maybeSingle(),
    getListingPageSettings(db, clientId),
  ]);
  return agencyListingLink({
    verifiedWebsite: settings.ok ? settings.settings.verifiedWebsite : null,
    clientSlug: typeof data?.slug === "string" ? data.slug : null,
  });
}
