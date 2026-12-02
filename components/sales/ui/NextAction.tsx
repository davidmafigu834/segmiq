"use client";

import { Button } from "@/components/sales/ui/Button";
import { cn } from "@/lib/ui/cn";

type NextActionControl = {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
};

/**
 * Presentation only. Callers decide the sentence and the handler.
 * This does not derive stages, project status, or permissions.
 */
export function NextAction({
  title,
  detail,
  primary,
  secondary,
  loading = false,
  unavailable,
  compact = false,
  className,
}: {
  /** What needs to happen. */
  title?: string;
  /** Why it matters. Omit when the surrounding row already explains it. */
  detail?: string;
  primary?: NextActionControl;
  secondary?: NextActionControl;
  loading?: boolean;
  /** Replaces the actions when the step cannot be taken. */
  unavailable?: string;
  /** Action only, for a card or row that already shows the status. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(compact ? "mt-3" : "space-y-2", className)}>
      {!compact && title ? (
        <p className="text-[15px] font-semibold leading-snug text-sales-text-primary">{title}</p>
      ) : null}
      {!compact && detail ? (
        <p className="text-[13px] leading-snug text-sales-text-secondary">{detail}</p>
      ) : null}
      {unavailable ? (
        <p className="text-[13px] text-sales-text-muted">{unavailable}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {primary ? (
            <ActionControl
              control={primary}
              variant="primary"
              loading={loading}
            />
          ) : null}
          {secondary ? <ActionControl control={secondary} variant="secondary" /> : null}
        </div>
      )}
    </div>
  );
}

function ActionControl({
  control,
  variant,
  loading = false,
}: {
  control: NextActionControl;
  variant: "primary" | "secondary";
  loading?: boolean;
}) {
  return (
    <Button
      variant={variant}
      size="md"
      loading={loading}
      disabled={control.disabled}
      onClick={control.onClick}
    >
      {control.label}
    </Button>
  );
}
