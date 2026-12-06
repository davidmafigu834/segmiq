"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { limeBtn, lineBtn } from "@/components/sales/solar/desk";
import "@/components/sales/solar/solar-desk.css";

export function MarketingSheet({
  title,
  kicker,
  detail,
  onClose,
  children,
}: {
  title: string;
  kicker?: string;
  detail?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <button type="button" className="so-sheet-back" aria-label="Close" onClick={onClose} />
      <aside className="so-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="so-sheet-scroll">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {kicker ? <p className="text-[13px] font-medium text-sales-text-muted">{kicker}</p> : null}
              <h2 className="mt-1 font-display text-[28px] font-semibold leading-none tracking-[-0.03em]">{title}</h2>
              {detail ? <p className="mt-2 text-[14px] text-sales-text-secondary">{detail}</p> : null}
            </div>
            <button type="button" className={`${lineBtn} inline-flex w-9 items-center justify-center px-0`} onClick={onClose} aria-label="Close">
              <X size={16} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          {children}
        </div>
      </aside>
    </>
  );
}

export function SheetActions({
  submitLabel,
  busy,
  onClose,
}: {
  submitLabel: string;
  busy?: boolean;
  onClose: () => void;
}) {
  return (
    <div className="so-form-actions">
      <button type="submit" className={limeBtn} disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      <button type="button" className={lineBtn} onClick={onClose}>Close</button>
    </div>
  );
}
