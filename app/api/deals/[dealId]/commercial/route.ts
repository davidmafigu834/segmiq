import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { canModifyDeal, canReadDeal } from "@/lib/sales/deals/permissions";

export const dynamic = "force-dynamic";

const billing = z.enum(["once", "monthly", "quarterly", "annual", "custom"]);

const lineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  billing: billing.default("once"),
  price: z.number().nonnegative(),
  quantity: z.number().positive().default(1),
  discount_pct: z.number().min(0).max(100).default(0),
  currency: z.string().trim().min(3).max(8).default("USD"),
});

const contractSchema = z.object({
  status: z.enum(["preparing", "issued", "signed"]),
  starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  ends_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  terms: z.string().max(4000).nullable().optional(),
  cancellation: z.string().max(2000).nullable().optional(),
  signed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  file_name: z.string().max(300).nullable().optional(),
  contract_value: z.number().nonnegative().nullable().optional(),
});

const paymentSchema = z.object({
  amount: z.number().nonnegative(),
  currency: z.string().trim().min(3).max(8).default("USD"),
  kind: z.enum(["invoice", "received"]),
  recorded_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  note: z.string().max(500).nullable().optional(),
});

async function load(dealId: string) {
  const supabase = createAdminClient();
  const [lines, contract, payments, quotes, deal] = await Promise.all([
    supabase.from("deal_service_lines").select("id, name, billing, price, quantity, discount_pct, currency").eq("deal_id", dealId).order("sort_order"),
    supabase.from("deal_contracts").select("id, status, starts_on, ends_on, terms, cancellation, signed_on, file_name").eq("deal_id", dealId).maybeSingle(),
    supabase.from("deal_commercial_payments").select("id, amount, currency, kind, recorded_on, note").eq("deal_id", dealId).order("recorded_on", { ascending: false }),
    supabase.from("quotations").select("id, quote_number, revision_number, status, total, currency, revision_note").eq("deal_id", dealId).order("revision_number", { ascending: false }),
    supabase.from("deals").select("contract_value").eq("id", dealId).maybeSingle(),
  ]);
  return {
    lines: lines.data ?? [],
    contract: contract.data,
    payments: payments.data ?? [],
    proposals: quotes.data ?? [],
    contractValue: deal.data?.contract_value ?? null,
  };
}

export async function GET(req: Request, { params }: { params: { dealId: string } }) {
  const access = await canReadDeal(params.dealId, req);
  if (!access.ok) return NextResponse.json({ error: "Not found" }, { status: access.status });
  return NextResponse.json(await load(params.dealId));
}

export async function POST(req: Request, { params }: { params: { dealId: string } }) {
  const access = await canModifyDeal(params.dealId, req);
  if (!access.allowed) return NextResponse.json({ error: access.reason }, { status: access.status });
  const body = await req.json().catch(() => null);
  const record = body && typeof body === "object" && "record" in body ? String(body.record) : "";
  const supabase = createAdminClient();

  if (record === "line") {
    const parsed = lineSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid service" }, { status: 400 });
    const { error } = await supabase.from("deal_service_lines").insert({
      ...parsed.data,
      client_id: access.deal.client_id,
      deal_id: params.dealId,
    });
    if (error) return NextResponse.json({ error: "Could not add the service" }, { status: 400 });
  } else if (record === "payment") {
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid payment" }, { status: 400 });
    const { error } = await supabase.from("deal_commercial_payments").insert({
      ...parsed.data,
      client_id: access.deal.client_id,
      deal_id: params.dealId,
    });
    if (error) return NextResponse.json({ error: "Could not record the payment" }, { status: 400 });
  } else if (record === "contract") {
    const parsed = contractSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid contract" }, { status: 400 });
    const { contract_value, ...contract } = parsed.data;
    const { error } = await supabase.from("deal_contracts").upsert(
      { ...contract, client_id: access.deal.client_id, deal_id: params.dealId, updated_at: new Date().toISOString() },
      { onConflict: "deal_id" }
    );
    if (error) return NextResponse.json({ error: "Could not save the contract" }, { status: 400 });
    if (contract_value !== undefined) {
      await supabase.from("deals").update({ contract_value, updated_at: new Date().toISOString() }).eq("id", params.dealId);
    }
  } else {
    return NextResponse.json({ error: "Unknown record" }, { status: 400 });
  }

  return NextResponse.json(await load(params.dealId));
}

export async function DELETE(req: Request, { params }: { params: { dealId: string } }) {
  const access = await canModifyDeal(params.dealId, req);
  if (!access.allowed) return NextResponse.json({ error: access.reason }, { status: access.status });
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  const kind = url.searchParams.get("kind");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const table = kind === "payment" ? "deal_commercial_payments" : "deal_service_lines";
  const supabase = createAdminClient();
  const { error } = await supabase.from(table).delete().eq("id", id).eq("deal_id", params.dealId);
  if (error) return NextResponse.json({ error: "Could not remove that row" }, { status: 400 });
  return NextResponse.json(await load(params.dealId));
}
