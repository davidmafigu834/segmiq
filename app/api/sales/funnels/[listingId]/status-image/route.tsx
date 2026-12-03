import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { funnelActor } from "@/lib/real-estate/funnels/session";
import { privateImageContentType, signPrivateListingImage } from "@/lib/real-estate/private-listing-images";
import {
  privateStatusPhotoKeys,
  publicStatusPhotoUrls,
  statusPosterCopy,
  usesLandlordsJunctionPoster,
  type StatusPosterCopy,
} from "@/lib/real-estate/funnels/status-poster";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAPER = "#f4f0e8";
const INK = "#16181c";
const MUTED = "#5c5348";
const LJP_BLACK = "#05070c";
const LJP_NAVY = "#071833";
const LJP_ORANGE = "#f47b20";

async function landlordsJunctionLogo(): Promise<string | null> {
  try {
    const bytes = await readFile(path.join(process.cwd(), "public/brand/landlords-junction-properties.png"));
    return `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

async function signedPhotos(photos: unknown, clientId: string, listingId: string, slots: number): Promise<string[]> {
  if (slots <= 0) return [];
  const keys = privateStatusPhotoKeys(photos, clientId, listingId, slots);
  const signed = await Promise.all(
    keys.map(async (key) => {
      const type = privateImageContentType(key);
      if (!type || type === "image/avif") return null;
      try {
        return await signPrivateListingImage(key, type);
      } catch {
        return null;
      }
    })
  );
  return signed.filter((url): url is string => Boolean(url));
}

function landlordsJunctionPoster(input: {
  logo: string;
  photo: string | null;
  copy: StatusPosterCopy;
  first: string;
  agency: string;
}) {
  const headlineSize = input.copy.headline.length > 42 ? 52 : 64;
  return (
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: LJP_BLACK, color: "#ffffff", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", height: 248, alignItems: "center", justifyContent: "center", background: "#000000", padding: "24px 90px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={input.logo} alt="" width={760} height={180} style={{ width: 760, height: 180, objectFit: "contain" }} />
      </div>
      {input.photo ? (
        <div style={{ display: "flex", width: 1080, height: 980 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={input.photo} alt="" width={1080} height={980} style={{ width: 1080, height: 980, objectFit: "cover" }} />
        </div>
      ) : (
        <div style={{ display: "flex", width: 1080, height: 280, background: LJP_NAVY }} />
      )}
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, background: LJP_NAVY, padding: "40px 64px 28px" }}>
        <div style={{ display: "flex", alignSelf: "flex-start", padding: "12px 22px", borderRadius: 8, background: LJP_ORANGE, color: "#ffffff", fontSize: 24, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" }}>{input.copy.kicker}</div>
        <div style={{ display: "flex", width: 952, marginTop: 22, fontSize: headlineSize, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{input.copy.headline}</div>
        {input.copy.summary ? (
          <div style={{ display: "flex", width: 952, marginTop: 16, color: "#d5deee", fontSize: 28, lineHeight: 1.35 }}>{input.copy.summary}</div>
        ) : null}
        {input.copy.price ? (
          <div style={{ display: "flex", width: 952, marginTop: 22, paddingBottom: 12, borderBottom: "4px solid #f47b20", fontSize: 46, fontWeight: 700 }}>{input.copy.price}</div>
        ) : null}
        {input.copy.facts ? (
          <div style={{ display: "flex", width: 952, marginTop: 16, color: "#ffffff", fontSize: 26 }}>{input.copy.facts}</div>
        ) : null}
      </div>
      <div style={{ display: "flex", height: 168, alignItems: "center", background: "#000000", padding: "0 56px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={input.logo} alt="" width={168} height={72} style={{ width: 168, height: 72, objectFit: "contain" }} />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 28 }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{`Message ${input.first}`}</div>
          <div style={{ display: "flex", marginTop: 4, color: LJP_ORANGE, fontSize: 24, fontWeight: 700 }}>{input.agency}</div>
        </div>
      </div>
    </div>
  );
}

/** 9:16 WhatsApp Status image: headline, short description, and up to three photographs. */
export async function GET(req: Request, { params }: { params: { listingId: string } }) {
  const actor = await funnelActor();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  if (!z.string().uuid().safeParse(params.listingId).success) return new Response("Not found", { status: 404 });
  const db = createAdminClient();
  const [{ data: listing }, { data: funnel }, { data: user }, { data: client }] = await Promise.all([
    db
      .from("listings")
      .select("address, suburb, description, photos, bedrooms, bathrooms, size_sqm, transaction_type, price, property_category")
      .eq("client_id", actor.clientId!)
      .eq("id", params.listingId)
      .maybeSingle(),
    db
      .from("re_listing_funnels")
      .select("share_title, share_summary, share_image_url, price_label, html")
      .eq("client_id", actor.clientId!)
      .eq("listing_id", params.listingId)
      .maybeSingle(),
    db.from("users").select("name").eq("id", actor.userId).maybeSingle(),
    db.from("clients").select("name").eq("id", actor.clientId!).maybeSingle(),
  ]);
  if (!listing) return new Response("Not found", { status: 404 });

  const row = listing as {
    address?: string | null;
    suburb?: string | null;
    description?: string | null;
    photos?: unknown;
    bedrooms?: number | null;
    bathrooms?: number | null;
    size_sqm?: number | null;
    transaction_type?: string | null;
    price?: number | null;
    property_category?: string | null;
  };
  const meta = (funnel ?? {}) as {
    share_title?: string | null;
    share_summary?: string | null;
    share_image_url?: string | null;
    price_label?: string | null;
    html?: string | null;
  };
  const origin = new URL(req.url).origin;
  const copy = statusPosterCopy({
    shareTitle: meta.share_title,
    shareSummary: meta.share_summary,
    address: row.address,
    suburb: row.suburb,
    description: row.description,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    sizeSqm: row.size_sqm,
    category: row.property_category,
    transactionType: row.transaction_type,
    priceLabel: meta.price_label,
    price: row.price,
  });
  const publicPhotos = publicStatusPhotoUrls({
    origin,
    shareImageUrl: meta.share_image_url,
    listingPhotos: row.photos,
    html: meta.html,
  });
  const photos = [...publicPhotos, ...(await signedPhotos(row.photos, actor.clientId!, params.listingId, 3 - publicPhotos.length))].slice(0, 3);
  const name = (user as { name?: string } | null)?.name?.trim() || "Your agent";
  const first = name.split(/\s+/)[0];
  const agency = (client as { name?: string } | null)?.name?.trim() || "";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "A";
  const heroHeight = photos.length >= 3 ? 700 : photos.length === 2 ? 780 : photos.length === 1 ? 920 : 0;
  const fileName = copy.headline.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "property";
  const logo = usesLandlordsJunctionPoster(agency) ? await landlordsJunctionLogo() : null;

  return new ImageResponse(
    (
      logo ? landlordsJunctionPoster({ logo, photo: photos[0] ?? null, copy, first, agency }) :
      <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: PAPER, color: INK, fontFamily: "sans-serif" }}>
        {photos.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", height: 420, padding: "0 72px 56px", background: "#1c1915" }}>
            {agency ? (
              <div style={{ display: "flex", color: "#f4f0e8", fontSize: 28, fontWeight: 600, letterSpacing: 3, textTransform: "uppercase" }}>{agency}</div>
            ) : null}
            <div style={{ display: "flex", marginTop: 28, color: "#f4f0e8", fontSize: 28, fontWeight: 600 }}>{copy.kicker}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", position: "relative", width: 1080, height: heroHeight }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photos[0]} alt="" width={1080} height={heroHeight} style={{ width: 1080, height: heroHeight, objectFit: "cover" }} />
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 200, display: "flex", background: "linear-gradient(180deg, rgba(16,14,12,0.72) 0%, rgba(16,14,12,0) 100%)" }}>
                {agency ? (
                  <div style={{ display: "flex", margin: "48px 56px 0", color: "#fff", fontSize: 28, fontWeight: 600, letterSpacing: 3, textTransform: "uppercase" }}>{agency}</div>
                ) : null}
              </div>
            </div>
            {photos.length >= 3 ? (
              <div style={{ display: "flex", width: 1080, height: 292, paddingTop: 12, paddingLeft: 12, paddingRight: 12 }}>
                <div style={{ display: "flex", marginRight: 12 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photos[1]} alt="" width={522} height={280} style={{ width: 522, height: 280, objectFit: "cover" }} />
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photos[2]} alt="" width={522} height={280} style={{ width: 522, height: 280, objectFit: "cover" }} />
              </div>
            ) : null}
            {photos.length === 2 ? (
              <div style={{ display: "flex", width: 1080, paddingTop: 12, paddingLeft: 12, paddingRight: 12 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photos[1]} alt="" width={1056} height={260} style={{ width: 1056, height: 260, objectFit: "cover" }} />
              </div>
            ) : null}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "48px 72px 64px" }}>
          <div style={{ display: "flex", alignSelf: "flex-start", padding: "10px 22px", borderRadius: 999, background: INK, color: PAPER, fontSize: 26, fontWeight: 700 }}>{copy.kicker}</div>
          <div style={{ display: "flex", width: 936, marginTop: 28, fontSize: copy.headline.length > 48 ? 52 : 64, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>{copy.headline}</div>
          {copy.summary ? (
            <div style={{ display: "flex", width: 936, marginTop: 22, color: MUTED, fontSize: 30, lineHeight: 1.35 }}>{copy.summary}</div>
          ) : null}
          {copy.price ? <div style={{ display: "flex", width: 936, marginTop: 28, fontSize: 48, fontWeight: 700 }}>{copy.price}</div> : null}
          {copy.facts ? <div style={{ display: "flex", width: 936, marginTop: 14, color: MUTED, fontSize: 26 }}>{copy.facts}</div> : null}
          <div style={{ display: "flex", flexGrow: 1 }} />
          <div style={{ display: "flex", alignItems: "center", marginTop: 36 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 999, background: INK, color: PAPER, fontSize: 32, fontWeight: 700, marginRight: 22 }}>{initials}</div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{`Message ${first}`}</div>
              {agency ? <div style={{ display: "flex", marginTop: 4, color: MUTED, fontSize: 24 }}>{agency}</div> : null}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${fileName}-status.png"`,
      },
    }
  );
}
