"use client";

import { useEffect, useState } from "react";
import { LISTING_STATUS_LABEL, listingStatusChoices } from "@/lib/real-estate/listings";
import type { ListingStatus } from "@/types";

export function PropertyStatusControl({
  clientId,
  listingId,
  status,
  transactionType,
  onChanged,
}: {
  clientId: string;
  listingId: string;
  status: string;
  transactionType: string | null;
  onChanged?: (status: ListingStatus) => void;
}) {
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(status);
  }, [status]);

  const choices = listingStatusChoices(transactionType, value);

  async function change(next: string) {
    if (next === value) return;
    const previous = value;
    setValue(next);
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/clients/${clientId}/listings/${listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setValue(previous);
        setError(json.error ?? "The status was not saved.");
        return;
      }
      onChanged?.(next as ListingStatus);
    } catch {
      setValue(previous);
      setError("The status was not saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shrink-0">
      <label className="block text-[12px] font-medium text-sales-text-muted" htmlFor={`property-status-${listingId}`}>
        Status
      </label>
      <select
        id={`property-status-${listingId}`}
        value={choices.includes(value as ListingStatus) ? value : choices[0]}
        disabled={busy}
        onChange={(event) => void change(event.target.value)}
        className="mt-1 h-11 min-w-[10.5rem] rounded-[10px] border border-sales-border bg-sales-bg px-3 text-[14px] font-medium text-sales-text-primary focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-60"
      >
        {choices.map((choice) => (
          <option key={choice} value={choice}>
            {LISTING_STATUS_LABEL[choice]}
          </option>
        ))}
      </select>
      {error ? <p className="mt-1 max-w-[32ch] text-[12px] font-medium text-sales-danger-fg">{error}</p> : null}
    </div>
  );
}
