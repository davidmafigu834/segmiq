"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Handshake, Plus } from "lucide-react";
import { CompanyKpiCard } from "@/components/dashboard/company/CompanyKpiCard";
import { useMediaQuery } from "@/components/dashboard/company/team/CompanyTeamInviteDialog";
import {
  Button,
  DataTableBody,
  DataTableEl,
  DataTableHead,
  DataTableRow,
  DataTableTd,
  DataTableTh,
  EmptyState,
  MenuSelect,
  SearchInput,
} from "@/components/sales/ui";
import {
  deriveOfferAttention,
  offerVsAsking,
} from "@/lib/real-estate/offers";
import type { OfferListRow } from "@/lib/real-estate/offer-service";
import { cn } from "@/lib/ui/cn";
import { RePageHeader } from "@/components/real-estate/ui";
import { CreateOfferSheet, type CreateOfferPrefill } from "./CreateOfferSheet";
import { OfferDetailPanel, OfferStatusPill } from "./OfferDetailPanel";

type StatusTab = "active" | "submitted" | "negotiating" | "accepted" | "closed";

const TABS: Array<{ id: StatusTab; label: string }> = [
  { id: "active", label: "Active" },
  { id: "submitted", label: "Awaiting seller" },
  { id: "negotiating", label: "Negotiating" },
  { id: "accepted", label: "Accepted" },
  { id: "closed", label: "Closed" },
];

function initials(name: string | null): string {
  const parts = (name ?? "Buyer").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "B";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function emptyCopy(tab: StatusTab): { title: string; description: string } {
  if (tab === "active") {
    return {
      title: "No offer letters yet",
      description: "After a viewing, generate the offer letter from the buyer. They fill it, then the seller receives it to review.",
    };
  }
  if (tab === "submitted") {
    return {
      title: "Nothing awaiting the seller",
      description: "Submitted offers waiting on a seller response will show here.",
    };
  }
  if (tab === "negotiating") {
    return {
      title: "No negotiations in play",
      description: "Counters and revisions land here until someone accepts or walks away.",
    };
  }
  if (tab === "accepted") {
    return {
      title: "No accepted offers",
      description: "Accepted bids move here so you can start compliance.",
    };
  }
  return {
    title: "No closed offers",
    description: "Rejected, withdrawn, and expired offers are kept here for history.",
  };
}

export function OffersWorkspace({
  clientId,
  variant,
  complianceHref,
  hideCreateButton = false,
  headerCreateNonce = 0,
  onSelectionChange,
  initialListingId = null,
  initialContactId = null,
  initialBuyerSearchId = null,
  initialOfferId = null,
}: {
  clientId: string;
  variant: "manager" | "agent";
  inquiriesHref: string;
  complianceHref: string | null;
  hideCreateButton?: boolean;
  headerCreateNonce?: number;
  onSelectionChange?: (id: string | null) => void;
  initialListingId?: string | null;
  initialContactId?: string | null;
  initialBuyerSearchId?: string | null;
  initialOfferId?: string | null;
}) {
  const overlayPanel = useMediaQuery("(max-width: 1279px)");
  const stackedSplit = useMediaQuery("(max-width: 767px)");
  const [tab, setTab] = useState<StatusTab>("active");
  const [q, setQ] = useState("");
  const [agentId, setAgentId] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [loading, setLoading] = useState(true);
  const [offers, setOffers] = useState<OfferListRow[]>([]);
  const [summary, setSummary] = useState({
    active: 0,
    awaitingSeller: 0,
    negotiating: 0,
    acceptedThisMonth: 0,
    accepted: 0,
    closed: 0,
  });
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);
  const [multi, setMulti] = useState<Array<{ listingId: string; propertyLabel: string; count: number }>>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState<CreateOfferPrefill | null>(null);
  const [letterFilter, setLetterFilter] = useState<"all" | "buyer" | "seller" | "approved" | "declined">("all");
  const letterMode = variant === "agent";

  const select = useCallback(
    (id: string | null) => {
      setOpenId(id);
      onSelectionChange?.(id);
    },
    [onSelectionChange]
  );

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ tab: letterMode ? "all" : tab });
    if (q.trim()) params.set("q", q.trim());
    if (!letterMode && agentId) params.set("agent_id", agentId);
    if (!letterMode && min) params.set("min", min);
    if (!letterMode && max) params.set("max", max);
    const res = await fetch(`/api/clients/${clientId}/offers?${params.toString()}`);
    const j = (await res.json()) as {
      offers?: OfferListRow[];
      summary?: typeof summary;
      agents?: Array<{ id: string; name: string }>;
      multiOfferListings?: Array<{ listingId: string; propertyLabel: string; count: number }>;
    };
    setOffers(j.offers ?? []);
    if (j.summary) setSummary(j.summary);
    setAgents(j.agents ?? []);
    setMulti(j.multiOfferListings ?? []);
    setLoading(false);
  }, [clientId, tab, q, agentId, min, max, letterMode]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (headerCreateNonce > 0) setCreating({});
  }, [headerCreateNonce]);

  useEffect(() => {
    if (initialOfferId) select(initialOfferId);
    else if (initialListingId || initialContactId) setCreating({ listingId: initialListingId, contactId: initialContactId, buyerSearchId: initialBuyerSearchId });
  }, [initialListingId, initialContactId, initialBuyerSearchId, initialOfferId, select]);

  const tabCounts: Record<StatusTab, number> = {
    active: summary.active,
    submitted: summary.awaitingSeller,
    negotiating: summary.negotiating,
    accepted: summary.accepted,
    closed: summary.closed,
  };

  const empty = letterMode
    ? { title: "No offer letters yet", description: "Generate the letter from the buyer after the viewing. It shows here after they sign the form." }
    : emptyCopy(tab);
  const shown = letterMode
    ? offers.filter((row) => {
        if (letterFilter === "all") return true;
        if (letterFilter === "seller") return row.sellerLetter === "With the seller to approve";
        if (letterFilter === "approved") return row.sellerLetter === "Seller approved";
        if (letterFilter === "declined") return row.sellerLetter === "Seller declined";
        return row.sellerLetter !== "With the seller to approve" && row.sellerLetter !== "Seller approved" && row.sellerLetter !== "Seller declined";
      })
    : offers;
  const openRow = offers.find((row) => row.id === openId) ?? null;

  const table = (
    <section className={cn("flex min-h-[660px] min-w-0 flex-col overflow-hidden rounded-[12px] border bg-sales-surface shadow-none", letterMode ? "border-sales-border" : "workspace-card rounded-[14px] border-sales-border-subtle")}>
      <div className="flex flex-col gap-3 border-b border-sales-border-subtle px-3 py-3 sm:px-4">
        <div
          className="scrollbar-hide flex min-w-0 gap-4 overflow-x-auto overscroll-x-contain"
          role="tablist"
          aria-label="Offer status"
        >
          {(letterMode
            ? [
                ["all", "All"],
                ["buyer", "With the buyer"],
                ["seller", "With the seller"],
                ["approved", "Seller approved"],
                ["declined", "Seller declined"],
              ] as const
            : TABS.map((item) => [item.id, item.label] as const)
          ).map(([id, label]) => {
            const active = letterMode ? letterFilter === id : tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (letterMode) setLetterFilter(id as typeof letterFilter);
                  else setTab(id as StatusTab);
                }}
                className={cn(
                  "relative flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 text-[13px] transition-colors duration-150",
                  active
                    ? "font-semibold text-sales-text-primary"
                    : "font-medium text-sales-text-secondary hover:text-sales-text-primary"
                )}
              >
                {label}
                {letterMode ? null : <span className="tabular-nums text-sales-text-muted">{tabCounts[id as StatusTab]}</span>}
                {active ? (
                  <span className="absolute inset-x-0 -bottom-px h-[3px] bg-sales-brand" aria-hidden />
                ) : null}
              </button>
            );
          })}
        </div>
        {letterMode ? null : <p className="text-[12px] leading-snug text-sales-text-secondary">An accepted offer is not a completed sale. Open the linked transaction when the offer has one.</p>}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Search buyer, property, agent…"
            className="min-w-0 w-full sm:w-[240px]"
          />
          {variant === "manager" ? (
            <MenuSelect
              value={agentId}
              onChange={setAgentId}
              aria-label="Agent"
              options={[
                { value: "", label: "All agents" },
                ...agents.map((a) => ({ value: a.id, label: a.name })),
              ]}
            />
          ) : null}
          {letterMode ? null : (
            <>
          <input
            type="number"
            inputMode="decimal"
            placeholder="Min"
            aria-label="Minimum offer"
            value={min}
            onChange={(e) => setMin(e.target.value)}
            className="h-10 w-24 rounded-[10px] border border-sales-border bg-sales-surface px-3 text-[13px] text-sales-text-primary outline-none placeholder:text-sales-text-muted focus:border-sales-border-strong focus:ring-2 focus:ring-sales-brand/40"
          />
          <input
            type="number"
            inputMode="decimal"
            placeholder="Max"
            aria-label="Maximum offer"
            value={max}
            onChange={(e) => setMax(e.target.value)}
            className="h-10 w-24 rounded-[10px] border border-sales-border bg-sales-surface px-3 text-[13px] text-sales-text-primary outline-none placeholder:text-sales-text-muted focus:border-sales-border-strong focus:ring-2 focus:ring-sales-brand/40"
          />
            </>
          )}
          {!letterMode && !hideCreateButton ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setCreating({})}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Generate offer letter
            </Button>
          ) : null}
        </div>
        {variant === "manager" && multi.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="font-semibold text-sales-text-primary">Competing</span>
            {multi.slice(0, 4).map((listing) => (
              <button
                key={listing.listingId}
                type="button"
                onClick={() => setQ(listing.propertyLabel)}
                className="rounded-sales-md border border-sales-border-subtle bg-sales-surface-subtle px-2.5 py-1 text-sales-text-secondary hover:text-sales-text-primary"
              >
                {listing.propertyLabel} · {listing.count}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {loading && offers.length === 0 ? (
        <p className="px-4 py-8 text-[13px] text-sales-text-muted sm:px-5">Loading…</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            icon={<Handshake className="h-4 w-4" strokeWidth={1.5} />}
            title={empty.title}
            description={empty.description}
            action={letterMode ? undefined : (
              <Button type="button" variant="primary" size="sm" onClick={() => setCreating({})}>
                Generate offer letter
              </Button>
            )}
            size="compact"
          />
        </div>
      ) : (
        <>
          <div className="hidden min-w-0 flex-1 overflow-x-auto md:block">
            <DataTableEl className="min-w-[860px]">
              <DataTableHead>
                <tr>
                  <DataTableTh>Buyer / property</DataTableTh>
                  <DataTableTh>Offer</DataTableTh>
                  <DataTableTh>{letterMode ? "Letter" : "Status"}</DataTableTh>
                  {letterMode ? null : <DataTableTh>Next</DataTableTh>}
                  {variant === "manager" ? <DataTableTh>Agent</DataTableTh> : null}
                  <DataTableTh className="text-right">Updated</DataTableTh>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {shown.map((row) => (
                  <OfferTableRow
                    key={row.id}
                    row={row}
                    showAgent={variant === "manager"}
                    letterMode={letterMode}
                    selected={row.id === openId}
                    onOpen={() => select(row.id)}
                  />
                ))}
              </DataTableBody>
            </DataTableEl>
          </div>
          <div className="divide-y divide-sales-border-subtle md:hidden">
            {shown.map((row) => (
              <button
                key={row.id}
                type="button"
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-sales-surface-hover",
                  row.id === openId && "bg-sales-brand-soft"
                )}
                onClick={() => select(row.id)}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sales-neutral-100 text-[11px] font-semibold text-sales-text-secondary">
                  {initials(row.buyerName)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-sales-text-primary">
                    {row.buyerName ?? "Buyer"}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-sales-text-muted">
                    {row.propertyLabel}
                    {" · "}
                    {row.currentAmountLabel}
                  </p>
                </div>
                <span className="max-w-[140px] text-right text-[11px] text-sales-text-secondary">{letterMode ? row.sellerLetter : null}{letterMode ? null : <OfferStatusPill status={row.status} />}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );

  const panel = openId ? (
    <OfferDetailPanel
      clientId={clientId}
      offerId={openId}
      complianceHref={complianceHref}
      onClose={() => select(null)}
      onChanged={() => void load()}
      overlay={overlayPanel}
      stacked={stackedSplit}
      letterLabel={letterMode ? openRow?.sellerLetter ?? null : null}
      buyerHref={letterMode && openRow?.buyerSearchId ? `/sales/buyers/${openRow.buyerSearchId}` : null}
      propertyHref={letterMode && openRow ? `/sales/listings/${openRow.listingId}` : null}
    />
  ) : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      {letterMode ? (
        <RePageHeader
          mobileTitle
          context="Negotiation"
          title="Offers"
          description="A form is sent to the buyer. A signed form becomes a PDF for the seller."
        />
      ) : null}
      {letterMode ? null : <div className="grid w-full grid-cols-2 gap-3 md:grid-cols-4">
        <CompanyKpiCard
          item={{
            id: "active",
            label: "Active",
            value: String(summary.active),
            supporting: "In play",
            icon: "deals",
          }}
        />
        <CompanyKpiCard
          item={{
            id: "awaiting",
            label: "Awaiting seller",
            value: String(summary.awaitingSeller),
            supporting: "No response yet",
            icon: "followups",
          }}
        />
        <CompanyKpiCard
          item={{
            id: "negotiating",
            label: "Negotiating",
            value: String(summary.negotiating),
            supporting: "Counter or revise",
            icon: "pipeline",
          }}
        />
        <CompanyKpiCard
          item={{
            id: "accepted",
            label: "Accepted this month",
            value: String(summary.acceptedThisMonth),
            supporting: `${summary.accepted} accepted in total`,
            icon: "won",
          }}
        />
      </div>}

      {openId && !overlayPanel ? (
        <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,30%)]">
          {table}
          <div className="min-h-0 xl:sticky xl:top-0">{panel}</div>
        </div>
      ) : (
        table
      )}

      {openId && overlayPanel ? panel : null}

      {creating ? (
        <CreateOfferSheet
          clientId={clientId}
          prefill={creating}
          onClose={() => setCreating(null)}
          onCreated={(id) => {
            setCreating(null);
            select(id);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function OfferTableRow({
  row,
  showAgent,
  letterMode = false,
  selected,
  onOpen,
}: {
  row: OfferListRow;
  showAgent: boolean;
  letterMode?: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const vs = useMemo(
    () => offerVsAsking(row.currentAmount, row.listingPrice),
    [row.currentAmount, row.listingPrice]
  );
  const attention = useMemo(
    () =>
      deriveOfferAttention({
        status: row.status,
        updatedAt: row.lastActivityAt,
        expiryDate: row.expiryDate,
      }),
    [row.status, row.lastActivityAt, row.expiryDate]
  );
  const next =
    row.status === "accepted"
      ? row.complianceLabel ?? row.nextActionLabel
      : attention?.why ?? row.nextActionLabel;
  const nextHot =
    attention?.reason === "counter_received" ||
    attention?.reason === "expiry_approaching" ||
    attention?.reason === "stale_negotiation";

  return (
    <DataTableRow selected={selected} className="h-[56px] cursor-pointer" onClick={onOpen}>
      <DataTableTd>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sales-neutral-100 text-[11px] font-semibold text-sales-text-secondary">
            {initials(row.buyerName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-sales-text-primary">
              {row.buyerName ?? "Buyer"}
            </p>
            <p className="truncate text-[11px] text-sales-text-muted">{row.propertyLabel}</p>
          </div>
        </div>
      </DataTableTd>
      <DataTableTd>
        <p className="text-[13px] font-semibold tabular-nums text-sales-text-primary">
          {row.currentAmountLabel}
        </p>
        <p className="truncate text-[11px] text-sales-text-muted">
          {vs ?? (row.listingPriceLabel ? `Ask ${row.listingPriceLabel}` : "—")}
        </p>
      </DataTableTd>
      <DataTableTd>
        {letterMode ? <span className="text-[12px] text-sales-text-secondary">{row.sellerLetter}</span> : <OfferStatusPill status={row.status} />}
      </DataTableTd>
      {letterMode ? null : (
      <DataTableTd>
        <p
          className={cn(
            "truncate text-[12px]",
            nextHot ? "font-semibold text-sales-danger-fg" : "text-sales-text-secondary"
          )}
        >
          {next}
        </p>
      </DataTableTd>
      )}
      {showAgent ? (
        <DataTableTd className="text-[12px] text-sales-text-secondary">{row.agentName ?? "—"}</DataTableTd>
      ) : null}
      <DataTableTd className="text-right text-[11px] text-sales-text-muted">{row.lastActivityLabel}</DataTableTd>
    </DataTableRow>
  );
}
