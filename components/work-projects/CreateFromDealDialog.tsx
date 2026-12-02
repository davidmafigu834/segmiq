"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WORK_PROJECT_WORKFLOWS, workProjectWorkflowLabel } from "@/lib/work-projects/constants";
import { PremiumSheet } from "@/components/sales/PremiumSheet";
import { Button } from "@/components/sales/ui";

type Draft = {
  title: string;
  workflowKey: "GENERAL_TRADES" | "SOLAR_INSTALLATION";
  customerName: string;
  siteAddress: string | null;
  projectValue: number | null;
  currency: string;
  quotation: { id: string; number: string | null; status: string; total: number | null; currency: string | null; accepted: boolean } | null;
  solar: { systemSize: string | null } | null;
  service: string | null;
  ownerId: string | null;
  existingProjectId: string | null;
  salesAssessment?: { visitId: string; completedAt: string | null; summary: string | null; site: string | null } | null;
};

function money(value: number | null, currency: string) {
  if (value == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

export function CreateFromDealDialog({
  dealId,
  projectBasePath,
  existingProjectId,
  owners,
  onClose,
  onOpen,
}: {
  dealId: string;
  projectBasePath: "/sales/projects" | "/client/projects";
  existingProjectId: string | null;
  owners: Array<{ id: string; name: string | null }>;
  onClose: () => void;
  onOpen?: (projectId: string) => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [workflowKey, setWorkflowKey] = useState<"GENERAL_TRADES" | "SOLAR_INSTALLATION">("GENERAL_TRADES");
  const [title, setTitle] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await fetch(`/api/work-projects/deal-preview?dealId=${dealId}`);
      const json = (await res.json().catch(() => ({}))) as { draft?: Draft; error?: string };
      if (cancelled) return;
      setLoading(false);
      if (!res.ok || !json.draft) {
        setError(json.error || "Could not prepare the project.");
        return;
      }
      setDraft(json.draft);
      setWorkflowKey(json.draft.workflowKey);
      setTitle(json.draft.title);
      setOwnerId(json.draft.ownerId ?? "");
    })();
    return () => {
      cancelled = true;
    };
  }, [dealId]);

  const openId = existingProjectId || draft?.existingProjectId || null;

  async function create() {
    setSaving(true);
    setError("");
    const res = await fetch("/api/work-projects/from-deal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dealId,
        workflowKey,
        title,
        ownerId: ownerId || null,
        targetCompletionDate: target || null,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { project?: { id: string }; error?: string };
    setSaving(false);
    if (!res.ok || !json.project) {
      setError(json.error || "Could not create the project.");
      return;
    }
    onOpen?.(json.project.id);
    router.push(`${projectBasePath}/${json.project.id}`);
  }

  const solar = workflowKey === "SOLAR_INSTALLATION";

  const field = "mt-1 block min-h-11 w-full rounded-sales-md border border-sales-border bg-sales-surface px-3 text-[13px] text-sales-text-primary";
  return (
    <PremiumSheet
      eyebrow="Deal won"
      title={solar ? "Create Solar Project" : draft?.customerName || "Ready to deliver the work?"}
      description={solar ? "Create the solar delivery project." : "Create a project to manage delivery from assessment to handover."}
      size="md"
      onClose={onClose}
      closeDisabled={saving}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Not now</Button>
          {openId ? (
            <Button variant="primary" onClick={() => router.push(`${projectBasePath}/${openId}`)}>Open project</Button>
          ) : (
            <Button variant="primary" loading={saving} disabled={!title.trim() || loading} onClick={() => void create()}>
              {solar ? "Create Project" : "Create project"}
            </Button>
          )}
        </div>
      }
    >
      {loading ? <p className="text-[13px] text-sales-text-secondary">Loading the won deal…</p> : null}
      {error ? <p className="mb-3 text-[13px] text-sales-danger-fg" role="alert">{error}</p> : null}
      {draft ? (
        <div className="space-y-2 text-[13px] text-sales-text-secondary">
          <p>Customer. {draft.customerName}</p>
          {draft.salesAssessment ? (
            <p>Sales site assessment. Completed {draft.salesAssessment.completedAt ? new Date(draft.salesAssessment.completedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</p>
          ) : null}
          {draft.quotation ? (
            <p>
              {draft.quotation.accepted ? "Accepted quote" : "Quotation"}. {draft.quotation.number || "Quotation"} — {money(draft.quotation.total, draft.quotation.currency || draft.currency)}
            </p>
          ) : null}
          {draft.siteAddress ? <p>Site. {draft.siteAddress}</p> : null}
          {solar && draft.solar?.systemSize ? <p>System. {draft.solar.systemSize}</p> : null}
          {draft.service && !solar ? <p>Work. {draft.service}</p> : null}
        </div>
      ) : null}
      {openId ? null : (
        <div className="mt-4 space-y-3">
          <label className="block text-[12px] font-medium text-sales-text-secondary">
            Workflow
            <select value={workflowKey} onChange={(e) => setWorkflowKey(e.target.value as typeof workflowKey)} className={field}>
              {WORK_PROJECT_WORKFLOWS.map((item) => (
                <option key={item} value={item}>{workProjectWorkflowLabel(item)}</option>
              ))}
            </select>
          </label>
          <label className="block text-[12px] font-medium text-sales-text-secondary">
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
          </label>
          <label className="block text-[12px] font-medium text-sales-text-secondary">
            Project owner
            <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={field}>
              <option value="">Deal owner</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>{owner.name || "Team member"}</option>
              ))}
            </select>
          </label>
          <label className="block text-[12px] font-medium text-sales-text-secondary">
            Target completion
            <input type="date" value={target} onChange={(e) => setTarget(e.target.value)} className={field} />
          </label>
        </div>
      )}
    </PremiumSheet>
  );
}
