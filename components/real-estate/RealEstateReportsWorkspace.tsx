"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ReStatCard } from "@/components/real-estate/ui";
import { LISTING_STATUS_LABEL } from "@/lib/real-estate/listings";
import { formatOfferMoney } from "@/lib/real-estate/offers";
import type { OperationsReport } from "@/lib/real-estate/operations-report";
import type { ListingStatus } from "@/types";

function DeskStat({ item }: { item: { label: string; value: string; supporting?: string; href?: string } }) {
  return <ReStatCard label={item.label} value={item.value} supporting={item.supporting} href={item.href} />;
}

function rate(value: number | null): string {
  return value == null ? "—" : `${value}%`;
}

function money(value: number): string {
  return formatOfferMoney(value) ?? "US$0";
}

export function RealEstateReportsWorkspace({ clientId }: { clientId: string }) {
  const [report, setReport] = useState<OperationsReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const to = new Date();
    to.setDate(to.getDate() + 1);
    to.setHours(0, 0, 0, 0);
    const from = new Date(to);
    from.setDate(from.getDate() - 30);
    fetch(
      `/api/clients/${clientId}/operations-report?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`
    )
      .then((r) => r.json())
      .then((json: OperationsReport) => {
        if (!cancelled) setReport(json);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (loading || !report) {
    return (
      <div className="space-y-3" aria-busy>
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))] layout:grid-cols-[repeat(6,minmax(0,1fr))]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="re-bone h-[96px] rounded-[14px]" />
          ))}
        </div>
        <div className="re-bone h-[240px] rounded-[14px]" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))] layout:grid-cols-[repeat(6,minmax(0,1fr))]">
        <DeskStat
          item={{
            id: "enquiries",
            label: "Enquiries",
            value: String(report.enquiries.total),
            supporting: "Last 30 days",
            icon: "enquiries",
            href: "/client/leads",
          }}
        />
        <DeskStat
          item={{
            id: "viewings",
            label: "Viewings",
            value: String(report.viewings.scheduled + report.viewings.completed),
            supporting: `${report.viewings.completed} completed`,
            icon: "followups",
            href: "/client/viewings",
          }}
        />
        <DeskStat
          item={{
            id: "conversion",
            label: "Enquiry → viewing",
            value: rate(report.conversions.enquiryToViewing),
            supporting: `${rate(report.conversions.enquiryToWon)} to won`,
            icon: "deals",
          }}
        />
        <DeskStat
          item={{
            id: "stock",
            label: "Live / managed",
            value: `${report.stock.available}`,
            supporting: `${report.stock.property_management} under management`,
            icon: "companies",
            href: "/client/listings",
          }}
        />
        <DeskStat
          item={{
            id: "offers",
            label: "Under offer",
            value: String(report.stock.underOffer),
            supporting: `${report.stock.sold} sold`,
            icon: "pipeline",
            href: "/client/offers",
          }}
        />
        <DeskStat
          item={{
            id: "sold",
            label: "Sold / rented",
            value: String(report.stock.sold + report.stock.rented),
            supporting: "Closed stock",
            icon: "won",
            href: "/client/listings",
          }}
        />
      </div>

      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 md:grid-cols-[repeat(4,minmax(0,1fr))]">
        <DeskStat
          item={{
            id: "txn_in_progress",
            label: "Transactions in progress",
            value: String(report.transactions?.inProgress ?? 0),
            supporting: `${report.transactions?.fallenThrough ?? 0} fallen through`,
            icon: "pipeline",
          }}
        />
        <DeskStat
          item={{
            id: "txn_completed",
            label: "Transactions completed",
            value: String(report.transactions?.completed ?? 0),
            supporting: "Completed in this period",
            icon: "won",
          }}
        />
        <DeskStat
          item={{
            id: "sales_period",
            label: "Sales (period)",
            value: String(report.sales?.completedCount ?? 0),
            supporting: money(report.sales?.totalAgreedValue ?? 0),
            icon: "deals",
          }}
        />
        <DeskStat
          item={{
            id: "commission",
            label: "Gross commission",
            value: money(report.sales?.commissionTotal ?? 0),
            supporting: report.commission
              ? [
                  `${money(report.commission.verifiedReceivedCents / 100)} verified received`,
                  report.commission.legacyUnverifiedCents > 0
                    ? `${money(report.commission.legacyUnverifiedCents / 100)} unverified legacy`
                    : null,
                  report.commission.transactionsWithoutCommission > 0
                    ? `${report.commission.transactionsWithoutCommission} sale(s) without commission`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : report.definitions?.commission ?? "Completed in this period. Not cash received.",
            icon: "followups",
          }}
        />
      </div>

      <div className="grid gap-3 layout:grid-cols-2">
        <section className="workspace-card rounded-[14px] border border-sales-border bg-sales-surface">
          <div className="border-b border-sales-border-subtle px-5 py-3">
            <h2 className="text-[14px] font-semibold text-sales-text-primary">Conversions</h2>
            <p className="text-[12px] text-sales-text-muted">
              {report.definitions?.enquiries ?? "Leads created in the selected period."}{" "}
              {report.truncated ? "Some rows were capped — totals may be incomplete." : ""}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-px bg-sales-border-subtle">
            {[
              ["Qualified", rate(report.conversions.enquiryToQualified), `${report.enquiries.qualified} qualified`],
              ["To a viewing", rate(report.conversions.enquiryToViewing), "One viewing counted once"],
              ["Viewing → offer", rate(report.conversions.viewingToOffer), "Offers submitted / viewings completed"],
              ["Enquiry → completion", rate(report.conversions.enquiryToWon), "Completed transactions, not cash"],
            ].map(([label, value, hint]) => (
              <div key={label} className="bg-sales-surface px-5 py-4">
                <dt className="text-[11px] text-sales-text-muted">{label}</dt>
                <dd className="mt-1 text-[20px] font-semibold tabular-nums text-sales-text-primary">{value}</dd>
                <p className="mt-0.5 text-[11px] text-sales-text-secondary">{hint}</p>
              </div>
            ))}
          </dl>
        </section>

        <section className="workspace-card rounded-[14px] border border-sales-border bg-sales-surface">
          <div className="border-b border-sales-border-subtle px-5 py-3">
            <h2 className="text-[14px] font-semibold text-sales-text-primary">Enquiries by source</h2>
          </div>
          {report.enquiries.bySource.length === 0 ? (
            <p className="px-5 py-8 text-[13px] text-sales-text-muted">No enquiries in this period.</p>
          ) : (
            <ul className="divide-y divide-sales-border-subtle">
              {report.enquiries.bySource.map((row) => (
                <li key={row.source} className="flex items-center justify-between px-5 py-2.5 text-[13px]">
                  <span className="text-sales-text-primary">{row.label}</span>
                  <span className="tabular-nums font-semibold text-sales-text-primary">{row.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="workspace-card overflow-hidden rounded-[14px] border border-sales-border bg-sales-surface">
        <div className="border-b border-sales-border-subtle px-5 py-3">
          <h2 className="text-[14px] font-semibold text-sales-text-primary">Popular properties</h2>
          <p className="text-[12px] text-sales-text-muted">Most enquiries and viewings in the last 30 days</p>
        </div>
        {report.popularProperties.length === 0 ? (
          <p className="px-5 py-8 text-[13px] text-sales-text-muted">No property activity in this period.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-sales-border-subtle text-[11px] font-semibold text-sales-text-muted">
                <th className="px-5 py-2.5">Property</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Enquiries</th>
                <th className="px-3 py-2.5 text-right">Viewings</th>
                <th className="px-5 py-2.5 text-right">Offers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sales-border-subtle">
              {report.popularProperties.map((row) => (
                <tr key={row.listingId}>
                  <td className="px-5 py-2.5">
                    <Link
                      href={`/client/listings/${row.listingId}`}
                      className="text-[13px] font-semibold text-sales-text-primary hover:underline"
                    >
                      {row.label}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-[12px] text-sales-text-secondary">{row.type}</td>
                  <td className="px-3 py-2.5 text-[12px] text-sales-text-secondary">
                    {LISTING_STATUS_LABEL[row.status as ListingStatus] ?? row.status}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[13px] tabular-nums">{row.enquiries}</td>
                  <td className="px-3 py-2.5 text-right text-[13px] tabular-nums">{row.viewings}</td>
                  <td className="px-5 py-2.5 text-right text-[13px] tabular-nums">{row.offers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
