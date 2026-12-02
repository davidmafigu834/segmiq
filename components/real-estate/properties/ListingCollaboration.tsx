"use client";

import { useCallback, useEffect, useState } from "react";

type Board = {
  canRequest: boolean;
  waiting: boolean;
  buyers: Array<{ id: string; name: string }>;
  incoming: Array<{ id: string; agentName: string }>;
};

export function ListingCollaboration({ clientId, listingId }: { clientId: string; listingId: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [buyerId, setBuyerId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/clients/${clientId}/listings/${listingId}/collaboration`);
    if (!response.ok) {
      setBoard(null);
      return;
    }
    const next = (await response.json()) as Board;
    setBoard(next);
    setBuyerId((current) => (next.buyers.some((buyer) => buyer.id === current) ? current : next.buyers[0]?.id ?? ""));
  }, [clientId, listingId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!board || (!board.canRequest && !board.waiting && board.incoming.length === 0)) return null;

  async function requestCollaboration() {
    if (!buyerId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/clients/${clientId}/listings/${listingId}/collaboration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", searchId: buyerId }),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(json.error ?? "The request was not sent.");
        return;
      }
      await load();
    } catch {
      setError("The request was not sent.");
    } finally {
      setBusy(false);
    }
  }

  async function review(requestId: string, decision: "approved" | "declined") {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/clients/${clientId}/listings/${listingId}/collaboration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "review", requestId, decision }),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(json.error ?? "The request was not updated.");
        return;
      }
      await load();
    } catch {
      setError("The request was not updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[12px] border border-sales-border bg-sales-surface px-4 py-4">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Collaboration</h2>
      {board.canRequest ? (
        <div className="mt-2">
          <p className="text-[13px] leading-relaxed text-sales-text-secondary">
            You have a buyer for this listing. It belongs to another agent. Ask them to collaborate.
          </p>
          {board.buyers.length > 1 ? (
            <label className="mt-3 block text-[13px] font-medium text-sales-text-primary">
              Buyer
              <select
                value={buyerId}
                onChange={(event) => setBuyerId(event.target.value)}
                className="mt-1 h-11 w-full rounded-[10px] border border-sales-border bg-sales-bg px-3 text-[14px] font-normal text-sales-text-primary focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
              >
                {board.buyers.map((buyer) => (
                  <option key={buyer.id} value={buyer.id}>
                    {buyer.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <button
            type="button"
            disabled={busy || !buyerId}
            onClick={() => void requestCollaboration()}
            className="mt-3 inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-50"
          >
            {busy ? "Sending" : "Request collaboration"}
          </button>
        </div>
      ) : null}
      {board.waiting ? (
        <p className="mt-3 text-[13px] text-sales-text-secondary">Collaboration requested. The listing agent will review it.</p>
      ) : null}
      {board.incoming.map((request) => (
        <div key={request.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-sales-border-subtle pt-3">
          <p className="text-[13px] text-sales-text-secondary">{request.agentName} has a buyer for this listing and asked to collaborate.</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void review(request.id, "approved")}
              className="inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-3 text-[13px] font-semibold text-sales-brand-text focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void review(request.id, "declined")}
              className="inline-flex h-11 items-center justify-center rounded-[10px] border border-sales-border px-3 text-[13px] font-semibold text-sales-text-primary hover:bg-sales-surface-hover focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      ))}
      {error ? <p className="mt-3 text-[13px] font-medium text-sales-danger-fg">{error}</p> : null}
    </section>
  );
}
