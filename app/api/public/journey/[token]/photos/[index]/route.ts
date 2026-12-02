import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { checkDbRateLimit } from "@/lib/auth/db-rate-limit";
import { clientIpFromRequest } from "@/lib/auth/user-sessions";
import { readJourneyViewingPhoto } from "@/lib/real-estate/workflow/journey-links";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { token: string; index: string } }) {
  if (params.token.length < 16 || params.token.length > 200 || !/^\d$/.test(params.index)) {
    return NextResponse.json({ error: "Photograph not found." }, { status: 404 });
  }
  const ip = clientIpFromRequest(req) ?? "unknown";
  const ipKey = createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? "journey"}:${ip}`).digest("hex").slice(0, 24);
  const limited = await checkDbRateLimit({ key: `journey-photo:${ipKey}`, limit: 80, windowMs: 60_000 });
  if (!limited.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const result = await readJourneyViewingPhoto(params.token, Number(params.index));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return new NextResponse(Buffer.from(result.bytes), {
    headers: {
      "Content-Type": result.contentType,
      "Cache-Control": "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
