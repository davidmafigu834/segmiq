"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { Copy, KeyRound, RefreshCw, Trash2 } from "lucide-react";

type IntegrationState = {
  has_key: boolean;
  api_key_masked: string | null;
  rotated_at: string | null;
};

type PendingAction = "generate" | "revoke";
type StepUpMode = "totp" | "password";

function isStepUpRequired(status: number, error?: string) {
  return status === 403 && (error ?? "").toLowerCase().includes("step-up");
}

async function probeStepUpMode(): Promise<StepUpMode> {
  const res = await fetch("/api/auth/mfa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "step_up" }),
  });
  const json = (await res.json().catch(() => ({}))) as { reason?: string };
  return json.reason === "password_required" ? "password" : "totp";
}

export function WebsiteIntegrationPanel({ clientId }: { clientId: string }) {
  const stepUpInputId = useId();
  const [state, setState] = useState<IntegrationState | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [stepUpMode, setStepUpMode] = useState<StepUpMode>("totp");
  const [stepUpValue, setStepUpValue] = useState("");
  const [stepUpError, setStepUpError] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/website-integration`);
      const json = (await res.json()) as IntegrationState;
      setState({
        has_key: Boolean(json.has_key),
        api_key_masked: json.api_key_masked ?? null,
        rotated_at: json.rotated_at ?? null,
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [clientId]);

  async function openStepUp(action: PendingAction) {
    setPendingAction(action);
    setStepUpValue("");
    setStepUpError(null);
    setToast(null);
    setStepUpMode(await probeStepUpMode());
  }

  function cancelStepUp() {
    setPendingAction(null);
    setStepUpValue("");
    setStepUpError(null);
  }

  async function verifyStepUp(): Promise<boolean> {
    const value = stepUpValue.trim();
    if (stepUpMode === "totp" && value.replace(/\s/g, "").length < 6) {
      setStepUpError("Enter the 6-digit code from your authenticator app.");
      return false;
    }
    if (stepUpMode === "password" && !value) {
      setStepUpError("Enter your account password to continue.");
      return false;
    }

    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "step_up",
        ...(stepUpMode === "totp" ? { totpCode: value.replace(/\s/g, "") } : { password: value }),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; reason?: string };
    if (!res.ok) {
      if (json.reason === "password_required") {
        setStepUpMode("password");
        setStepUpValue("");
        setStepUpError("Enter your account password to continue.");
        return false;
      }
      if (json.reason === "totp_required") {
        setStepUpMode("totp");
        setStepUpError(
          value
            ? "That authenticator code is invalid or expired. Try the latest code."
            : "Enter the 6-digit code from your authenticator app."
        );
        return false;
      }
      setStepUpError(json.error || "Could not verify. Try again.");
      return false;
    }

    setPendingAction(null);
    setStepUpValue("");
    setStepUpError(null);
    return true;
  }

  async function generate(opts?: { skipConfirm?: boolean }) {
    if (
      !opts?.skipConfirm &&
      state?.has_key &&
      !window.confirm("Regenerate API key? The old key will stop working immediately.")
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/website-integration`, { method: "POST" });
      const json = (await res.json()) as { api_key?: string; api_key_masked?: string; rotated_at?: string; error?: string };
      if (isStepUpRequired(res.status, json.error)) {
        await openStepUp("generate");
        return;
      }
      if (!res.ok || !json.api_key) {
        setToast(json.error ?? "Failed");
        return;
      }
      setRevealedKey(json.api_key);
      setState({
        has_key: true,
        api_key_masked: json.api_key_masked ?? null,
        rotated_at: json.rotated_at ?? null,
      });
      setToast("Copy this key now. It will not be shown in full again.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(opts?: { skipConfirm?: boolean }) {
    if (
      !opts?.skipConfirm &&
      !window.confirm("Revoke the website integration key? Incoming website leads will stop until a new key is generated.")
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/website-integration`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (isStepUpRequired(res.status, json.error)) {
        await openStepUp("revoke");
        return;
      }
      if (!res.ok) {
        setToast(json.error ?? "Could not revoke key");
        return;
      }
      setRevealedKey(null);
      setState({ has_key: false, api_key_masked: null, rotated_at: new Date().toISOString() });
      setToast("API key revoked");
    } finally {
      setBusy(false);
    }
  }

  async function submitStepUp(event: FormEvent) {
    event.preventDefault();
    const action = pendingAction;
    if (!action || busy) return;
    setBusy(true);
    try {
      const ok = await verifyStepUp();
      if (!ok) return;
      if (action === "generate") await generate({ skipConfirm: true });
      else await revoke({ skipConfirm: true });
    } finally {
      setBusy(false);
    }
  }

  function copy(text: string) {
    void navigator.clipboard.writeText(text);
    setToast("Copied");
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://app.segmiq.com";
  const example = `curl -X POST ${origin}/api/external-leads/submit \\
  -H "Content-Type: application/json" \\
  -d '{
  "api_key": "YOUR_API_KEY",
  "source": "website",
  "deal_side": "buy_side",
  "listing_reference": "burnside-12",
  "name": "Tendai Moyo",
  "phone": "+263771234567",
  "utm_source": "google",
  "utm_medium": "organic",
  "utm_campaign": "burnside-family-home"
}'`;

  if (loading) return <p className="text-[13px] text-sales-text-muted">Loading integration…</p>;

  return (
    <div className="space-y-4 workspace-card rounded-[14px] border border-sales-border bg-sales-surface p-5">
      <div className="flex items-start gap-3">
        <KeyRound className="mt-0.5 h-5 w-5 text-sales-text-primary" />
        <div>
          <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-sales-text-primary">
            Website lead integration
          </h3>
          <p className="mt-1 text-[13px] text-sales-text-secondary">
            Status:{" "}
            <span className="font-medium text-sales-text-primary">
              {state?.has_key ? "Connected" : "Not configured"}
            </span>
          </p>
          {state?.rotated_at ? (
            <p className="mt-0.5 text-[12px] text-sales-text-muted">
              Last regenerated{" "}
              {new Date(state.rotated_at).toLocaleString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          ) : null}
        </div>
      </div>

      {toast ? <p className="text-[13px] text-sales-text-secondary">{toast}</p> : null}

      {pendingAction ? (
        <form
          className="rounded-[12px] border border-sales-border bg-sales-surface-subtle p-4"
          onSubmit={(event) => void submitStepUp(event)}
        >
          <label className="block text-[12px] font-semibold text-sales-text-primary" htmlFor={stepUpInputId}>
            {stepUpMode === "totp" ? "Confirm with your authenticator" : "Confirm with your password"}
          </label>
          <p className="mt-1 text-[13px] text-sales-text-secondary">
            {stepUpMode === "totp"
              ? "Enter the current 6-digit code from your authenticator app."
              : "Enter your account password, then continue."}
          </p>
          <input
            id={stepUpInputId}
            type={stepUpMode === "totp" ? "text" : "password"}
            inputMode={stepUpMode === "totp" ? "numeric" : undefined}
            autoComplete={stepUpMode === "totp" ? "one-time-code" : "current-password"}
            autoFocus
            maxLength={stepUpMode === "totp" ? 12 : undefined}
            className={`mt-3 h-11 w-full rounded-[10px] border border-sales-border bg-sales-surface px-3 text-[15px] text-sales-text-primary outline-none focus-visible:ring-2 focus-visible:ring-sales-brand ${
              stepUpMode === "totp" ? "font-mono tracking-[0.18em]" : ""
            }`}
            value={stepUpValue}
            onChange={(event) =>
              setStepUpValue(
                stepUpMode === "totp" ? event.target.value.replace(/\s/g, "") : event.target.value
              )
            }
            placeholder={stepUpMode === "totp" ? "6-digit code" : "Password"}
            aria-invalid={stepUpError ? true : undefined}
            aria-describedby={stepUpError ? `${stepUpInputId}-error` : undefined}
          />
          {stepUpError ? (
            <p id={`${stepUpInputId}-error`} className="mt-2 text-[12px] text-red-600" role="alert">
              {stepUpError}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="inline-flex h-9 items-center rounded-[10px] border border-sales-border px-3 text-[12px] font-medium text-sales-text-primary"
              onClick={cancelStepUp}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center rounded-[10px] bg-sales-brand px-3 text-[12px] font-semibold text-sales-brand-text disabled:opacity-50"
              disabled={busy || (stepUpMode === "totp" ? stepUpValue.trim().length < 6 : stepUpValue.length < 1)}
            >
              {busy
                ? "Verifying…"
                : pendingAction === "revoke"
                  ? "Verify and revoke"
                  : "Verify and generate key"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <code className="rounded-[10px] border border-sales-border bg-sales-surface-subtle px-3 py-2 font-mono text-[12px]">
          {revealedKey ?? state?.api_key_masked ?? "No key generated yet"}
        </code>
        {revealedKey ? (
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-sales-border px-3 text-[12px] font-medium"
            onClick={() => copy(revealedKey)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy key
          </button>
        ) : null}
        <button
          type="button"
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-sales-brand px-3 text-[12px] font-semibold"
          disabled={busy || pendingAction !== null}
          onClick={() => void generate()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {state?.has_key ? "Regenerate key" : "Generate key"}
        </button>
        {state?.has_key ? (
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-sales-border px-3 text-[12px] font-medium"
            disabled={busy || pendingAction !== null}
            onClick={() => void revoke()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Revoke
          </button>
        ) : null}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-semibold text-sales-text-muted">
            Setup instructions
          </p>
          <button type="button" className="text-[12px] text-sales-text-secondary" onClick={() => copy(example)}>
            Copy setup instructions
          </button>
        </div>
        <pre className="overflow-x-auto rounded-[10px] border border-sales-border bg-sales-surface-subtle p-3 font-mono text-[11px] leading-relaxed text-sales-text-secondary">
          {example}
        </pre>
      </div>
    </div>
  );
}
