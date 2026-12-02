import { NextResponse } from "next/server";
import { requireClientAccessFromRequest } from "@/lib/api-guards";
import { canSubmitListings } from "@/lib/real-estate/listings";
import { linkSellerToListing } from "@/lib/real-estate/listing-seller-service";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { clientId: string; listingId: string } }) {
  const guard = await requireClientAccessFromRequest(req, params.clientId);
  if (guard.error) return guard.error;
  if (!canSubmitListings(guard.session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { name?: string; phone?: string };
  const result = await linkSellerToListing({
    clientId: params.clientId,
    listingId: params.listingId,
    actor: {
      id: guard.session.userId,
      name: guard.session.user?.name ?? "Agent",
      role: guard.session.role,
      clientId: guard.session.clientId,
    },
    name: body.name ?? "",
    phone: body.phone ?? "",
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result, { status: 201 });
}
