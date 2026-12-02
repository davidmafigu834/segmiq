"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ReSheet } from "@/components/real-estate/ui";

type FilePayload = {
  title: string;
  stageLabel: string;
  personLabel: string | null;
  nextAction: string;
  href: string;
  historyHref: string | null;
  listingHref: string | null;
  links: Array<{ label: string; href: string }>;
  seller?: { name: string; href: string } | null;
  canAddSeller?: boolean;
};

export function PropertyFileLinks({
  clientId,
  surface,
  listingId,
  opportunityId,
  onListingHref,
}: {
  clientId: string;
  surface: "sales" | "client";
  listingId?: string | null;
  opportunityId?: string | null;
  onListingHref?: (href: string | null) => void;
}) {
  const [file, setFile] = useState<FilePayload | null>(null);
  const [failed, setFailed] = useState(false);
  const hrefListener = useRef(onListingHref);
  hrefListener.current = onListingHref;

  const load = useCallback(async () => {
    setFailed(false);
    const params = new URLSearchParams({ surface });
    if (listingId) params.set("listingId", listingId);
    if (opportunityId) params.set("opportunityId", opportunityId);
    try {
      const res = await fetch(`/api/clients/${clientId}/properties/file?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        setFailed(true);
        setFile(null);
        hrefListener.current?.(null);
        return;
      }
      const json = (await res.json()) as FilePayload;
      setFile(json);
      hrefListener.current?.(json.listingHref);
    } catch {
      setFailed(true);
      setFile(null);
      hrefListener.current?.(null);
    }
  }, [clientId, surface, listingId, opportunityId]);

  useEffect(() => { void load(); }, [load]);

  if (failed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-sales-border bg-sales-surface px-3 py-2">
        <p className="text-[13px] text-sales-text-secondary">Related property work could not be loaded.</p>
        <button type="button" className="min-h-11 text-[13px] font-semibold underline" onClick={() => void load()}>Retry</button>
      </div>
    );
  }
  if (!file) return null;

  const links = file.links.filter((link) => link.href !== file.href && link.href !== file.historyHref && link.href !== file.listingHref && !(file.seller && link.label === "Seller"));
  return (
    <section className="space-y-2 rounded-[12px] border border-sales-border bg-sales-surface px-4 py-3" aria-label="Property file">
      <p className="text-[13px] text-sales-text-secondary">
        {[file.stageLabel, file.personLabel, file.nextAction].filter(Boolean).join(" · ")}
      </p>
      {file.seller ? (
        <p className="text-[14px] text-sales-text-primary">
          <span className="text-sales-text-muted">Linked seller</span>
          {" · "}
          <Link href={file.seller.href} className="font-semibold underline focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]">
            {file.seller.name}
          </Link>
        </p>
      ) : file.canAddSeller && listingId ? (
        <AddSeller clientId={clientId} listingId={listingId} onAdded={() => void load()} />
      ) : null}
      <ul className="flex flex-wrap gap-2">
        {file.listingHref && file.listingHref !== file.href ? (
          <li>
            <Link href={file.listingHref} className="inline-flex min-h-11 items-center rounded-[10px] border border-sales-border px-3 text-[13px] font-semibold text-sales-text-primary hover:bg-sales-surface-hover focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]">
              Open property
            </Link>
          </li>
        ) : null}
        {file.historyHref && file.historyHref !== file.href ? (
          <li>
            <Link href={file.historyHref} className="inline-flex min-h-11 items-center rounded-[10px] border border-sales-border px-3 text-[13px] font-semibold text-sales-text-primary hover:bg-sales-surface-hover focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]">
              Preparation file
            </Link>
          </li>
        ) : null}
        {links.map((link) => (
          <li key={`${link.label}:${link.href}`}>
            <Link href={link.href} className="inline-flex min-h-11 items-center rounded-[10px] border border-sales-border px-3 text-[13px] font-medium text-sales-text-secondary hover:bg-sales-surface-hover hover:text-sales-text-primary focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AddSeller({ clientId, listingId, onAdded }: { clientId: string; listingId: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/clients/${clientId}/listings/${listingId}/seller`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      const json = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(json.error ?? "The seller was not added.");
        return;
      }
      setOpen(false);
      setName("");
      setPhone("");
      onAdded();
    } catch {
      setError("The seller was not added.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setOpen(true); }}
        className="inline-flex h-11 items-center justify-center rounded-[10px] border border-sales-border px-3 text-[13px] font-semibold text-sales-text-primary hover:bg-sales-surface-hover focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
      >
        Add seller
      </button>
      {open ? (
        <ReSheet
          title="Add seller"
          description="This seller stays on your account. Other agents still see the listing, not the seller. The property belongs to you once the seller is linked."
          onClose={() => { if (!saving) setOpen(false); }}
          footer={
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-50"
            >
              {saving ? "Saving" : "Link seller"}
            </button>
          }
        >
          <label className="block text-[13px] font-medium text-sales-text-primary">
            Name
            <input
              value={name}
              onChange={(event) => { setName(event.target.value); setError(null); }}
              className="mt-1 h-11 w-full rounded-[10px] border border-sales-border bg-sales-bg px-3 text-[14px] font-normal text-sales-text-primary focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
            />
          </label>
          <label className="mt-3 block text-[13px] font-medium text-sales-text-primary">
            Phone
            <input
              value={phone}
              inputMode="tel"
              onChange={(event) => { setPhone(event.target.value); setError(null); }}
              className="mt-1 h-11 w-full rounded-[10px] border border-sales-border bg-sales-bg px-3 text-[14px] font-normal text-sales-text-primary focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]"
            />
          </label>
          {error ? <p className="mt-3 text-[13px] font-medium text-sales-danger-fg">{error}</p> : null}
        </ReSheet>
      ) : null}
    </>
  );
}
