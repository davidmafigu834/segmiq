"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { uploadErrorMessage, uploadProjectMediaFile } from "@/app/cloud/lib/upload-project-media";
import { ReSheet } from "@/components/real-estate/ui";
import { Field } from "@/components/sales/ui/Form";
import { Input, Select, TextArea } from "@/components/sales/ui/Input";
import { PROPERTY_CATEGORIES, PROPERTY_CATEGORY_LABEL, type PropertyCategory } from "@/lib/real-estate/buyer-match";
import { LISTING_TRANSACTION_TYPES, LISTING_TYPE_LABEL } from "@/lib/real-estate/listings";
import type { ListingTransactionType } from "@/types";

const actionClass =
  "inline-flex h-11 items-center justify-center rounded-[10px] border border-sales-border bg-sales-surface px-4 text-[14px] font-semibold text-sales-text-primary hover:bg-sales-surface-hover focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-50";

const openClass =
  "inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)]";

const saveClass =
  "inline-flex h-11 items-center justify-center rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text focus-visible:outline-none focus-visible:shadow-[var(--sales-focus-ring)] disabled:opacity-50";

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
    setOpen(false);
    setError(null);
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
      <button type="button" className={`${openClass} re-focus gap-2`} onClick={() => { setNotice(null); setError(null); setOpen(true); }}>
        {label}
      </button>
      {notice ? <p className="basis-full text-[13px] text-sales-text-secondary">{notice}</p> : null}
      {open ? (
        <ReSheet
          title="Add a property"
          description="Enter the details and photographs you already have. The property is added to this list."
          onClose={close}
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" className={actionClass} disabled={saving} onClick={close}>Cancel</button>
              <button type="button" className={saveClass} disabled={saving} onClick={() => void save()}>
                {uploading ? "Uploading photographs…" : saving ? "Saving…" : "Save property"}
              </button>
            </div>
          }
        >
          <div className="grid gap-3">
            <Field label="Deal">
              <Select
                value={form.transaction_type}
                onChange={(event) => setForm((current) => ({ ...current, transaction_type: event.target.value as ListingTransactionType }))}
              >
                {LISTING_TRANSACTION_TYPES.map((type) => (
                  <option key={type} value={type}>{LISTING_TYPE_LABEL[type]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Property type" optional>
              <Select
                value={form.property_category}
                onChange={(event) => setForm((current) => ({ ...current, property_category: event.target.value as FormState["property_category"] }))}
              >
                <option value="">Not set</option>
                {PROPERTY_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{PROPERTY_CATEGORY_LABEL[category]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Address" required>
              <Input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} />
            </Field>
            <Field label="Suburb" optional>
              <Input value={form.suburb} onChange={(event) => setForm((current) => ({ ...current, suburb: event.target.value }))} />
            </Field>
            <Field label="Price" optional>
              <Input inputMode="decimal" value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Beds" optional>
                <Input inputMode="numeric" value={form.bedrooms} onChange={(event) => setForm((current) => ({ ...current, bedrooms: event.target.value }))} />
              </Field>
              <Field label="Baths" optional>
                <Input inputMode="numeric" value={form.bathrooms} onChange={(event) => setForm((current) => ({ ...current, bathrooms: event.target.value }))} />
              </Field>
              <Field label="m²" optional>
                <Input inputMode="decimal" value={form.size_sqm} onChange={(event) => setForm((current) => ({ ...current, size_sqm: event.target.value }))} />
              </Field>
            </div>
            <Field label="Description" optional>
              <TextArea rows={4} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
            </Field>
            <section aria-labelledby="manual-property-photos">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 id="manual-property-photos" className="text-[13px] font-medium text-sales-text-secondary">Photographs</h3>
                  <p className="mt-0.5 text-[12px] text-sales-text-muted">JPEG, PNG, WEBP or HEIC. Up to 20 MB each.</p>
                </div>
                <span className="text-[12px] tabular-nums text-sales-text-muted">{photos.length}/{PHOTO_LIMIT}</span>
              </div>
              {photos.length ? (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {photos.map((photo, index) => (
                    <div key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-[10px] border border-sales-border-subtle bg-sales-surface-subtle">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.previewUrl} alt={`Selected photograph ${index + 1}: ${photo.file.name}`} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white"
                        aria-label={`Remove ${photo.file.name}`}
                        disabled={saving}
                        onClick={() => removePhoto(photo.id)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <label className="mt-2 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-sales-border bg-sales-surface-subtle px-4 text-center">
                <ImagePlus className="h-5 w-5 text-sales-text-secondary" aria-hidden />
                <span className="text-[13px] font-semibold text-sales-text-primary">Choose photographs</span>
                <span className="text-[12px] text-sales-text-muted">Select one or several from this device</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
                  multiple
                  className="sr-only"
                  disabled={saving || photos.length >= PHOTO_LIMIT}
                  onChange={addPhotos}
                />
              </label>
            </section>
            {error ? <p className="text-[13px] text-sales-danger" role="alert">{error}</p> : null}
          </div>
        </ReSheet>
      ) : null}
    </>
  );
}
