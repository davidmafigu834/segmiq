import type { Billing, Deal, DealType, LineItem, Payment } from "./types";

export type Economics = {
  mrr: number;
  arr: number;
  oneOff: number;
  tcv: number;
  setup: number;
};

const EMPTY: Economics = { mrr: 0, arr: 0, oneOff: 0, tcv: 0, setup: 0 };

export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function lineEconomics(line: Pick<LineItem, "price" | "quantity" | "discountPct" | "setupFee" | "billing" | "durationMonths" | "intervalMonths">): Economics {
  const discount = Math.min(100, Math.max(0, line.discountPct)) / 100;
  const net = line.price * line.quantity * (1 - discount);
  const setup = line.setupFee || 0;
  if (line.billing === "once") {
    const oneOff = roundMoney(net + setup);
    return { mrr: 0, arr: 0, oneOff, tcv: oneOff, setup: roundMoney(setup) };
  }
  const months = monthsPerPeriod(line.billing, line.intervalMonths);
  const mrr = roundMoney(net / months);
  const periods = Math.max(1, Math.round((line.durationMonths || months) / months));
  return {
    mrr,
    arr: roundMoney(mrr * 12),
    oneOff: 0,
    tcv: roundMoney(net * periods + setup),
    setup: roundMoney(setup),
  };
}

export function monthsPerPeriod(billing: Billing, intervalMonths: number) {
  if (billing === "monthly") return 1;
  if (billing === "quarterly") return 3;
  if (billing === "annual") return 12;
  if (billing === "custom") return Math.max(1, intervalMonths || 1);
  return 1;
}

export function sumEconomics(lines: LineItem[]): Economics {
  return lines.reduce((total, line) => {
    const row = lineEconomics(line);
    return {
      mrr: roundMoney(total.mrr + row.mrr),
      arr: roundMoney(total.arr + row.arr),
      oneOff: roundMoney(total.oneOff + row.oneOff),
      tcv: roundMoney(total.tcv + row.tcv),
      setup: roundMoney(total.setup + row.setup),
    };
  }, EMPTY);
}

export function dealShape(lines: LineItem[]): DealType {
  if (lines.length === 0) return "unset";
  const recurring = lines.some((line) => line.billing !== "once");
  const once = lines.some((line) => line.billing === "once");
  if (recurring && once) return "mixed";
  return recurring ? "recurring" : "project";
}

export function maxDiscount(lines: LineItem[]) {
  return lines.reduce((max, line) => Math.max(max, line.discountPct || 0), 0);
}

/** Contracted value is the accepted figure. Estimated value stays on the lines. */
export function contracted(deal: Deal) {
  return deal.contractValue;
}

export function receivedTotal(payments: Payment[], dealId: string) {
  return roundMoney(payments.filter((row) => row.dealId === dealId && row.kind === "received").reduce((sum, row) => sum + row.amount, 0));
}

export function invoicedTotal(payments: Payment[], dealId: string) {
  return roundMoney(payments.filter((row) => row.dealId === dealId && row.kind === "invoice").reduce((sum, row) => sum + row.amount, 0));
}

/** Outstanding is contracted minus received. It is null until a contract value exists. */
export function outstanding(deal: Deal, payments: Payment[]) {
  if (deal.contractValue == null) return null;
  return roundMoney(Math.max(0, deal.contractValue - receivedTotal(payments, deal.id)));
}
