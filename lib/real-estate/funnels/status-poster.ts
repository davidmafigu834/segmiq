import { privateListingImageKey } from "@/lib/real-estate/listing-access";

const LOGO = /logo|icon|favicon|sprite|avatar|watermark/i;

const CATEGORY: Record<string, string> = {
  house: "house",
  apartment: "apartment",
  townhouse: "townhouse",
  residential_stand: "stand",
  commercial: "commercial property",
  industrial: "industrial property",
  agricultural: "farm",
  other: "property",
};

export type StatusPosterCopy = {
  headline: string;
  summary: string | null;
  price: string | null;
  kicker: string;
  facts: string | null;
};

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return text || null;
}

export function clipPosterText(value: string, max: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const word = cut.lastIndexOf(" ");
  const base = (word > Math.floor(max * 0.6) ? cut.slice(0, word) : cut).replace(/[.,;:\s]+$/, "");
  return `${base}…`;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function priceFromAmount(value: unknown): string | null {
  const amount = asNumber(value);
  if (amount == null || amount <= 0) return null;
  return `US$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)}`;
}

function composedSummary(input: {
  bedrooms: unknown;
  category: unknown;
  suburb: string | null;
}): string | null {
  const bedrooms = asNumber(input.bedrooms);
  const kind = typeof input.category === "string" ? CATEGORY[input.category] ?? null : null;
  const beds = bedrooms != null && bedrooms > 0 ? `${bedrooms} bedroom ` : "";
  const place = input.suburb ? ` in ${input.suburb}` : "";
  if (!beds && !kind && !place) return null;
  return `A ${beds}${kind ?? "property"}${place}.`;
}

/** Landlords Junction Properties gets its own status poster. Other agencies keep the shared layout. */
export function usesLandlordsJunctionPoster(clientName: unknown): boolean {
  return typeof clientName === "string" && /landlords\s+junction/i.test(clientName);
}

export const STATUS_POSTER_TEMPLATES = [
  { id: "night", name: "Night desk" },
  { id: "bill", name: "Billboard" },
  { id: "roof", name: "Roof line" },
  { id: "price", name: "Price first" },
  { id: "estate", name: "Estate card" },
] as const;

export type StatusPosterTemplate = (typeof STATUS_POSTER_TEMPLATES)[number]["id"];

export function statusPosterTemplate(value: unknown): StatusPosterTemplate {
  const id = typeof value === "string" ? value : "";
  return STATUS_POSTER_TEMPLATES.some((item) => item.id === id) ? (id as StatusPosterTemplate) : "night";
}

export function statusPosterCopy(input: {
  shareTitle?: unknown;
  shareSummary?: unknown;
  address?: unknown;
  suburb?: unknown;
  description?: unknown;
  bedrooms?: unknown;
  bathrooms?: unknown;
  sizeSqm?: unknown;
  category?: unknown;
  transactionType?: unknown;
  priceLabel?: unknown;
  price?: unknown;
}): StatusPosterCopy {
  const address = clean(input.address);
  const suburb = clean(input.suburb);
  const headline = clipPosterText(clean(input.shareTitle) || address || suburb || "Property", 90);
  const summarySource = clean(input.shareSummary) || clean(input.description) || composedSummary({ bedrooms: input.bedrooms, category: input.category, suburb });
  const summary = summarySource && summarySource.toLowerCase() !== headline.toLowerCase() ? clipPosterText(summarySource, 160) : null;
  const bedrooms = asNumber(input.bedrooms);
  const bathrooms = asNumber(input.bathrooms);
  const size = asNumber(input.sizeSqm);
  const facts = [
    suburb && suburb.toLowerCase() !== headline.toLowerCase() ? suburb : null,
    bedrooms != null && bedrooms > 0 ? `${bedrooms} bed` : null,
    bathrooms != null && bathrooms > 0 ? `${bathrooms} bath` : null,
    size != null && size > 0 ? `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(size)} sqm` : null,
  ].filter((part): part is string => Boolean(part));
  const transaction = typeof input.transactionType === "string" ? input.transactionType : "";
  return {
    headline,
    summary,
    price: clean(input.priceLabel) || priceFromAmount(input.price),
    kicker: transaction === "rental" ? "To let" : transaction === "new_development" ? "New development" : "For sale",
    facts: facts.length ? facts.join("  ·  ") : null,
  };
}

/** Public photograph URLs only. Private storage keys stay out of this list. */
export function absolutePosterImage(raw: unknown, origin: string): string | null {
  if (typeof raw !== "string") return null;
  const src = raw.trim();
  if (!src || src.startsWith("data:") || LOGO.test(src) || /\.svg(?:$|\?)/i.test(src)) return null;
  if (src.startsWith("/") && !src.startsWith("//")) return `${origin}${src}`;
  try {
    const url = new URL(src);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (LOGO.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function publicStatusPhotoUrls(input: {
  origin: string;
  shareImageUrl?: unknown;
  listingPhotos?: unknown;
  html?: unknown;
  limit?: number;
}): string[] {
  const limit = input.limit ?? 3;
  const urls: string[] = [];
  const push = (raw: unknown) => {
    if (urls.length >= limit) return;
    const url = absolutePosterImage(raw, input.origin);
    if (!url || urls.includes(url)) return;
    urls.push(url);
  };
  push(input.shareImageUrl);
  if (Array.isArray(input.listingPhotos)) {
    for (const value of input.listingPhotos) {
      if (typeof value === "string" && value.startsWith("https://")) push(value);
    }
  }
  if (typeof input.html === "string" && urls.length < limit) {
    const tags = input.html.match(/<img\b[^>]*>/gi) ?? [];
    for (const tag of tags) {
      if (LOGO.test(tag)) continue;
      const src = /src=["']([^"']+)["']/i.exec(tag)?.[1];
      push(src);
      if (urls.length >= limit) break;
    }
  }
  return urls;
}

export function privateStatusPhotoKeys(photos: unknown, clientId: string, listingId: string, limit = 3): string[] {
  if (!Array.isArray(photos)) return [];
  const keys: string[] = [];
  for (const value of photos) {
    const key = privateListingImageKey(value, clientId, listingId);
    if (!key || keys.includes(key)) continue;
    keys.push(key);
    if (keys.length >= limit) break;
  }
  return keys;
}
