import { NextResponse } from "next/server";
import { requireClientAccessFromRequest } from "@/lib/api-guards";
import { canSubmitListings } from "@/lib/real-estate/listings";
import { readListingCollaboration, requestListingCollaboration, reviewListingCollaboration } from "@/lib/real-estate/listing-collaboration-service";

export const dynamic = "force-dynamic";

function actorOf(guard: { session: { userId: string; role: string; clientId: string | null; user?: { name?: string | null } | null } }) {
  return {
    id: guard.session.userId,
    name: guard.session.user?.name ?? "Agent",
    role: guard.session.role,
    clientId: guard.session.clientId,
  };
}

export async function GET(req: Request, { params }: { params: { clientId: string; listingId: string } }) {
  const guard = await requireClientAccessFromRequest(req, params.clientId);
  if (guard.error) return guard.error;
  if (!canSubmitListings(guard.session.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await readListingCollaboration({
    clientId: params.clientId,
    listingId: params.listingId,
    actor: actorOf(guard),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.board);
}

export async function POST(req: Request, { params }: { params: { clientId: string; listingId: string } }) {
  const guard = await requireClientAccessFromRequest(req, params.clientId);
  if (guard.error) return guard.error;
  if (!canSubmitListings(guard.session.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    searchId?: string;
    requestId?: string;
    decision?: "approved" | "declined";
  };
  const actor = actorOf(guard);
  if (body.action === "review") {
    if (body.decision !== "approved" && body.decision !== "declined") {
      return NextResponse.json({ error: "Choose approve or decline." }, { status: 400 });
    }
    const result = await reviewListingCollaboration({
      clientId: params.clientId,
      listingId: params.listingId,
      actor,
      requestId: body.requestId ?? "",
      decision: body.decision,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  }
  const result = await requestListingCollaboration({
    clientId: params.clientId,
    listingId: params.listingId,
    actor,
    searchId: body.searchId ?? "",
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result, { status: 201 });
}
