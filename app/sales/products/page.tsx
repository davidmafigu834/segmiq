import { Head, RegisterList } from "@/components/sales/solar/desk";
import { SolarSalesFrame } from "@/components/sales/solar/SolarSalesFrame";
import { listProducts } from "@/lib/products/service";
import { loadPresetSalesPage } from "@/lib/sales/solar-workflow/salesperson-page";

export const dynamic = "force-dynamic";

function price(currency: string | null | undefined, amount: number | null | undefined) {
  if (amount == null || Number.isNaN(Number(amount))) return "No price";
  const formatted = Number(amount).toLocaleString("en-US", { maximumFractionDigits: 0 });
  return !currency || currency === "USD" ? `US$${formatted}` : `${currency} ${formatted}`;
}

export default async function SalesProductsPage() {
  const { shell, clientId, preset } = await loadPresetSalesPage(["SOLAR_INSTALLATION", "MARKETING_AGENCY"]);
  const marketing = preset === "MARKETING_AGENCY";
  const result = await listProducts({ clientId, status: "ACTIVE", limit: 80, canSeeCost: false });
  const items = "items" in result ? result.items : [];
  const rows = items.map((item) => {
    const row = item as {
      id: string;
      name?: string | null;
      sku?: string | null;
      brand?: string | null;
      selling_price?: number | null;
      currency?: string | null;
    };
    return {
      id: String(row.id),
      name: row.name || "Product",
      meta: [row.brand, row.sku].filter(Boolean).join(" · ") || "No code",
      fact: price(row.currency, row.selling_price),
    };
  });

  if (marketing) {
    return (
      <SolarSalesFrame shell={shell} title="Service catalogue" breadcrumb="Marketing / Service catalogue">
        <div className="space-y-4">
          <Head kicker="Prices for new proposals" title="Service catalogue" detail="Changing a price does not rewrite an open deal or an old proposal." />
          {rows.length === 0 ? (
            <p className="text-[14px] text-sales-text-secondary">Active services for this company show here.</p>
          ) : (
            <ul className="overflow-hidden rounded-[12px] border border-sales-border bg-sales-surface">
              {rows.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 border-t border-sales-border-subtle px-4 py-3 first:border-t-0">
                  <span>
                    <span className="block font-semibold">{row.name}</span>
                    <span className="block text-[13px] text-sales-text-secondary">{row.meta} · {row.fact}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SolarSalesFrame>
    );
  }

  return (
    <SolarSalesFrame shell={shell} title="Products" breadcrumb="Sales / Products">
      <div className="space-y-8">
        <Head kicker="Products & stock" title="Products" detail="Panels, inverters, batteries, and services you can put on a quotation." />
        <RegisterList title="Catalogue" rows={rows} emptyTitle="No products yet" emptyDetail="Active products for this company show here." />
      </div>
    </SolarSalesFrame>
  );
}
