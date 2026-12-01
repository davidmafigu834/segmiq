"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus } from "lucide-react";
import { uploadErrorMessage, uploadProjectMediaFile } from "@/app/cloud/lib/upload-project-media";
import { ReSheet } from "@/components/real-estate/ui";
import { PROPERTY_CATEGORIES, PROPERTY_CATEGORY_LABEL, type PropertyCategory } from "@/lib/real-estate/buyer-match";
import { LISTING_TRANSACTION_TYPES, LISTING_TYPE_LABEL } from "@/lib/real-estate/listings";
import type { ListingTransactionType } from "@/types";

const fieldClass = "mt-1 h-11 w-full rounded-[10px] border border-sales-border bg-sales-bg px-3 text-[15px] text-sales-text-primary placeholder:text-sales-text-muted focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-60";
const areaClass = "mt-1 min-h-24 w-full rounded-[10px] border border-sales-border bg-sales-bg px-3 py-2 text-[15px] text-sales-text-primary placeholder:text-sales-text-muted focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-60";
const lineBtn = "inline-flex h-11 items-center justify-center rounded-[10px] border border-sales-border px-4 text-[14px] font-semibold transition-colors hover:bg-sales-surface-hover focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-60";
const limeBtn = "inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-60";
const chipClass = (on: boolean) =>
  `h-11 rounded-[10px] border px-3 text-[14px] font-semibold focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] ${on ? "border-sales-text-primary bg-sales-surface-active" : "border-sales-border bg-sales-bg hover:bg-sales-surface-hover"}`;

const STEPS = ["The property", "The price", "Photographs"] as const;

const openClass =
  "inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]";

type FormState = {
  transaction_type: ListingTransactionType;
  property_category: "" | PropertyCategory;
  address: string;
  suburb: string;
  price: string;
  bedrooms: string;
  bathrooms: string;
  size_sqm: string;
  description: string;
};

const PHOTO_LIMIT = 50;
const PHOTO_MAX_BYTES = 20 * 1024 * 1024;
const PHOTO_NAME = /\.(jpe?g|png|webp|heic|heif)$/i;
const PHOTO_TYPE = /^image\/(jpeg|jpg|png|webp|heic|heif)$/i;

type PendingPhoto = { id: string; file: File; previewUrl: string };

const EMPTY: FormState = {
  transaction_type: "sale",
  property_category: "",
  address: "",
  suburb: "",
  price: "",
  bedrooms: "",
  bathrooms: "",
  size_sqm: "",
  description: "",
};

function optionalNumber(
  raw: string,
  label: string,
  max: number,
  integer = false
): { ok: true; value?: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > max || (integer && !Number.isInteger(value))) {
    return { ok: false, error: integer ? `${label} needs a whole number.` : `${label} needs a valid number.` };
  }
  return { ok: true, value };
}

function listingBody(form: FormState): { ok: true; body: Record<string, unknown> } | { ok: false; error: string } {
  const address = form.address.trim();
  if (!address) return { ok: false, error: "Enter the address." };
  const price = optionalNumber(form.price, "Price", 1_000_000_000_000);
  if (!price.ok) return price;
  const bedrooms = optionalNumber(form.bedrooms, "Bedrooms", 100, true);
  if (!bedrooms.ok) return bedrooms;
  const bathrooms = optionalNumber(form.bathrooms, "Bathrooms", 100, true);
  if (!bathrooms.ok) return bathrooms;
  const size = optionalNumber(form.size_sqm, "Size", 1_000_000);
  if (!size.ok) return size;
  const suburb = form.suburb.trim();
  const description = form.description.trim();
  return {
    ok: true,
    body: {
      transaction_type: form.transaction_type,
      status: "available",
      address,
      ...(form.property_category ? { property_category: form.property_category } : {}),
      ...(suburb ? { suburb } : {}),
      ...(description ? { description } : {}),
      ...(price.value != null ? { price: price.value } : {}),
      ...(bedrooms.value != null ? { bedrooms: bedrooms.value } : {}),
      ...(bathrooms.value != null ? { bathrooms: bathrooms.value } : {}),
      ...(size.value != null ? { size_sqm: size.value } : {}),
    },
  };
}

function isPropertyPhoto(file: File): boolean {
  if (file.size <= 0 || file.size > PHOTO_MAX_BYTES) return false;
  const named = PHOTO_NAME.test(file.name);
  const typed = PHOTO_TYPE.test(file.type);
  if (file.type && !typed) return false;
  return named || typed;
}

function plainMoney(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole, fraction] = cleaned.split(".");
  return fraction !== undefined ? `${whole}.${fraction.slice(0, 2)}` : whole;
}

function groupedMoney(raw: string): string {
  const plain = plainMoney(raw);
  const [whole, fraction] = plain.split(".");
  if (!whole) return fraction !== undefined ? `0.${fraction}` : "";
  const shown = Number(whole).toLocaleString("en-US");
  return fraction !== undefined ? `${shown}.${fraction}` : shown;
}

function savedCopy(approval: unknown): string {
  if (approval === "pending_approval") return "Saved. A manager approves it before it is on the market.";
  if (approval === "draft") return "Saved as a draft.";
  return "Saved. The property is on this list.";
}

export function ManualPropertyButton({
  clientId,
  onCreated,
  label = "Add a property",
}: {
  clientId: string;
  onCreated?: () => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const photosRef = useRef<PendingPhoto[]>([]);
  photosRef.current = photos;

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    };
  }, []);

  function clearPhotos() {
    photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    photosRef.current = [];
    setPhotos([]);
  }

  function close() {
    if (saving) return;
    clearPhotos();
    setStep(0);
    setOpen(false);
    setError(null);
  }

  function continueStep() {
    if (step === 0) {
      if (!form.address.trim()) {
        setError("Enter the address.");
        return;
      }
      setError(null);
      setStep(1);
      return;
    }
    const price = optionalNumber(form.price, "Price", 1_000_000_000_000);
    if (!price.ok) {
      setError(price.error);
      return;
    }
    const bedrooms = optionalNumber(form.bedrooms, "Bedrooms", 100, true);
    if (!bedrooms.ok) {
      setError(bedrooms.error);
      return;
    }
    const bathrooms = optionalNumber(form.bathrooms, "Bathrooms", 100, true);
    if (!bathrooms.ok) {
      setError(bathrooms.error);
      return;
    }
    const size = optionalNumber(form.size_sqm, "Size", 1_000_000);
    if (!size.ok) {
      setError(size.error);
      return;
    }
    setError(null);
    setStep(2);
  }

  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const available = PHOTO_LIMIT - photosRef.current.length;
    if (available <= 0) {
      setError("A property can have up to 50 photographs.");
      return;
    }
    const accepted: PendingPhoto[] = [];
    let rejected = false;
    let overflow = false;
    for (const file of files) {
      if (!isPropertyPhoto(file)) {
        rejected = true;
        continue;
      }
      if (accepted.length >= available) {
        overflow = true;
        break;
      }
      accepted.push({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file) });
    }
    const next = [...photosRef.current, ...accepted];
    photosRef.current = next;
    setPhotos(next);
    if (rejected) setError("Use JPEG, PNG, WEBP or HEIC photographs up to 20 MB each.");
    else if (overflow) setError(`Only ${available} more photograph${available === 1 ? "" : "s"} can be added.`);
    else setError(null);
  }

  function removePhoto(id: string) {
    const photo = photosRef.current.find((item) => item.id === id);
    if (photo) URL.revokeObjectURL(photo.previewUrl);
    const next = photosRef.current.filter((item) => item.id !== id);
    photosRef.current = next;
    setPhotos(next);
  }

  async function save() {
    const parsed = listingBody(form);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let photosUrls: string[] = [];
      if (photosRef.current.length) {
        setUploading(true);
        const projectId = `real-estate-listing-${crypto.randomUUID()}`;
        const uploaded = await Promise.all(
          photosRef.current.map((photo) => uploadProjectMediaFile(photo.file, clientId, projectId))
        );
        photosUrls = uploaded.map((photo) => photo.publicUrl);
        setUploading(false);
      }
      const body = photosUrls.length ? { ...parsed.body, photos: photosUrls } : parsed.body;
      let res = await fetch(`/api/clients/${clientId}/listings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      let json = await res.json().catch(() => ({}));
      if (!res.ok && body.property_category && res.status === 503) {
        const withoutCategory = { ...body };
        delete withoutCategory.property_category;
        res = await fetch(`/api/clients/${clientId}/listings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withoutCategory),
        });
        json = await res.json().catch(() => ({}));
      }
      if (!res.ok) {
        setError(typeof json.error === "string" ? json.error : "Could not save the property.");
        return;
      }
      setForm(EMPTY);
      clearPhotos();
      setStep(0);
      setOpen(false);
      setNotice(savedCopy(json.listing?.approval_status));
      onCreated?.();
      window.dispatchEvent(new Event("segmiq:property-created"));
    } catch (uploadError) {
      setError(uploadErrorMessage(uploadError));
    } finally {
      setUploading(false);
      setSaving(false);
    }
  }

  return (
    <>
      <button type="button" className={`${openClass} re-focus gap-2`} onClick={() => { setNotice(null); setError(null); setStep(0); setOpen(true); }}>
        {label}
      </button>
      {notice ? <p className="basis-full text-[13px] text-sales-text-secondary">{notice}</p> : null}
      {open ? (
        <ReSheet title="Add a property" onClose={close}>
          <div aria-live="polite">
            <p className="text-[13px] font-medium text-sales-text-muted">Part {step + 1} of {STEPS.length} · {STEPS[step]}</p>
            <div className="mt-3 flex items-center gap-2" aria-hidden>
              {STEPS.map((item, index) => (
                <span key={item} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-sales-text-primary" : "bg-sales-border-subtle"}`} />
              ))}
            </div>

            {step === 0 ? (
              <div className="mt-5">
                <h2 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.03em]">The property</h2>
                <p className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-sales-text-secondary">Enter the address and what kind of property this is. The address starts blank.</p>
                <label className="mt-5 block text-[13px] font-medium text-sales-text-secondary">
                  Address
                  <input value={form.address} disabled={saving} onChange={(event) => { setForm((current) => ({ ...current, address: event.target.value })); setError(null); }} className={fieldClass} />
                </label>
                <label className="mt-4 block text-[13px] font-medium text-sales-text-secondary">
                  Suburb
                  <input value={form.suburb} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, suburb: event.target.value }))} className={fieldClass} />
                </label>
                <div className="mt-4">
                  <p className="text-[13px] font-medium text-sales-text-secondary">Deal</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LISTING_TRANSACTION_TYPES.map((type) => (
                      <button key={type} type="button" aria-pressed={form.transaction_type === type} disabled={saving} onClick={() => setForm((current) => ({ ...current, transaction_type: type }))} className={chipClass(form.transaction_type === type)}>
                        {LISTING_TYPE_LABEL[type]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-[13px] font-medium text-sales-text-secondary">Property type</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PROPERTY_CATEGORIES.map((category) => (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={form.property_category === category}
                        disabled={saving}
                        onClick={() => setForm((current) => ({ ...current, property_category: current.property_category === category ? "" : category }))}
                        className={chipClass(form.property_category === category)}
                      >
                        {PROPERTY_CATEGORY_LABEL[category]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="mt-5">
                <h2 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.03em]">The price</h2>
                <p className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-sales-text-secondary">Add the asking price and the size of the property. Leave a line blank when you do not have it yet.</p>
                <label className="mt-5 block text-[13px] font-medium text-sales-text-secondary">
                  Price
                  <span className="mt-1 flex h-11 items-center rounded-[10px] border border-sales-border bg-sales-bg focus-within:shadow-[var(--sales-focus-ring)]">
                    <span className="pl-3 text-[15px] font-semibold">US$</span>
                    <input value={groupedMoney(form.price)} inputMode="decimal" aria-label="Price in US dollars" disabled={saving} onChange={(event) => { setForm((current) => ({ ...current, price: plainMoney(event.target.value) })); setError(null); }} className="h-full min-w-0 flex-1 bg-transparent px-2 text-[15px] text-sales-text-primary outline-none" />
                  </span>
                </label>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <label className="block text-[13px] font-medium text-sales-text-secondary">
                    Beds
                    <input value={form.bedrooms} inputMode="numeric" disabled={saving} onChange={(event) => { setForm((current) => ({ ...current, bedrooms: event.target.value.replace(/\D/g, "") })); setError(null); }} className={fieldClass} />
                  </label>
                  <label className="block text-[13px] font-medium text-sales-text-secondary">
                    Baths
                    <input value={form.bathrooms} inputMode="numeric" disabled={saving} onChange={(event) => { setForm((current) => ({ ...current, bathrooms: event.target.value.replace(/\D/g, "") })); setError(null); }} className={fieldClass} />
                  </label>
                  <label className="block text-[13px] font-medium text-sales-text-secondary">
                    m²
                    <input value={form.size_sqm} inputMode="decimal" disabled={saving} onChange={(event) => { setForm((current) => ({ ...current, size_sqm: plainMoney(event.target.value) })); setError(null); }} className={fieldClass} />
                  </label>
                </div>
                <label className="mt-4 block text-[13px] font-medium text-sales-text-secondary">
                  Description
                  <textarea rows={4} value={form.description} disabled={saving} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className={areaClass} />
                </label>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="mt-5">
                <h2 className="font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.03em]">Photographs</h2>
                <p className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-sales-text-secondary">Add photographs from this device. JPEG, PNG, WEBP or HEIC, up to 20 MB each.</p>
                <p className="mt-4 text-[13px] font-medium tabular-nums text-sales-text-muted">{photos.length} of {PHOTO_LIMIT}</p>
                {photos.length ? (
                  <ul className="mt-3 grid grid-cols-2 gap-2">
                    {photos.map((photo, index) => (
                      <li key={photo.id} className="overflow-hidden rounded-[10px] border border-sales-border bg-sales-bg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo.previewUrl} alt={`Selected photograph ${index + 1}: ${photo.file.name}`} className="aspect-[4/3] w-full object-cover" />
                        <div className="flex items-center justify-between gap-2 px-2 py-2">
                          <p className="min-w-0 truncate text-[12px] text-sales-text-secondary">{photo.file.name}</p>
                          <button type="button" className="shrink-0 text-[13px] font-semibold underline focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]" disabled={saving} onClick={() => removePhoto(photo.id)}>
                            Remove
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <label className={`${lineBtn} mt-4 w-full cursor-pointer ${photos.length >= PHOTO_LIMIT ? "pointer-events-none opacity-60" : ""}`}>
                  <ImagePlus className="mr-2 h-4 w-4" aria-hidden />
                  Choose photographs
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
                    multiple
                    className="sr-only"
                    disabled={saving || photos.length >= PHOTO_LIMIT}
                    onChange={addPhotos}
                  />
                </label>
              </div>
            ) : null}

            {error ? <p className="mt-4 text-[13px] font-medium text-sales-danger-fg" role="alert">{error}</p> : null}
            <div className="mt-5 flex flex-wrap gap-2">
              {step > 0 ? (
                <button type="button" className={lineBtn} disabled={saving} onClick={() => { setError(null); setStep((current) => current - 1); }}>Back</button>
              ) : (
                <button type="button" className={lineBtn} disabled={saving} onClick={close}>Cancel</button>
              )}
              {step < 2 ? (
                <button type="button" className={limeBtn} disabled={saving} onClick={continueStep}>Continue</button>
              ) : (
                <button type="button" className={limeBtn} disabled={saving} onClick={() => void save()}>
                  {uploading ? "Uploading photographs…" : saving ? "Saving…" : "Save property"}
                </button>
              )}
            </div>
          </div>
        </ReSheet>
      ) : null}
    </>
  );
}
