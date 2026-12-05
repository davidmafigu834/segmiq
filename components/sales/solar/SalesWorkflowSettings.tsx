"use client";

import { useEffect, useState } from "react";
import { SOLAR_SALES_STAGES, SOLAR_SALES_STAGE_LABEL } from "@/lib/sales/solar-workflow";
import { MARKETING_DEAL_STAGE_LABEL } from "@/lib/sales/marketing-workflow";
import type { DealStage } from "@/types";
import { useSalesToast } from "@/components/sales/ui";
import { Head } from "@/components/sales/solar/desk";
import "@/components/sales/marketing/marketing-desk.css";

const PRESETS = [
  { id: "GENERAL_TRADES", label: "General trades", detail: "Qualified, scoping, proposal sent, and negotiating." },
  { id: "SOLAR_INSTALLATION", label: "Solar installation", detail: "New lead through site visit, quotation, and close." },
  { id: "MARKETING_AGENCY", label: "Marketing agency", detail: "Discovery, solution, proposal, negotiation, and close." },
] as const;

const MARKETING_STAGES: DealStage[] = ["QUALIFIED", "SCOPING", "PROPOSAL_SENT", "NEGOTIATING", "WON", "LOST"];
const TRADES_STAGES: DealStage[] = ["QUALIFIED", "SCOPING", "PROPOSAL_SENT", "NEGOTIATING", "WON", "LOST"];

export function SalesWorkflowSettings({ clientId }: { clientId: string }) {
  const { toast } = useSalesToast();
  const [preset, setPreset] = useState<string>("GENERAL_TRADES");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/sales/solar-workflow")
      .then((res) => res.json())
      .then((json: { preset?: string }) => {
        if (json.preset) setPreset(json.preset);
      })
      .catch(() => undefined);
  }, [clientId]);

  async function save(next: string) {
    setSaving(true);
    const res = await fetch("/api/sales/solar-workflow", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preset: next }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; preset?: string };
    setSaving(false);
    if (!res.ok) {
      toast({ title: json.error || "Could not save the workflow.", tone: "error" });
      return;
    }
    setPreset(json.preset || next);
    toast({ title: "Sales workflow updated", tone: "success" });
  }

  const marketing = preset === "MARKETING_AGENCY";

  return (
    <section className="space-y-5">
      {marketing ? (
        <Head kicker="Company" title="Workflow settings" detail="These are the stages the deal buttons use. Changing the workflow does not rewrite open deals." />
      ) : (
        <div>
          <h2 className="text-[18px] font-semibold text-sales-text-primary">Active sales workflow</h2>
          <p className="mt-1 max-w-xl text-[13px] text-sales-text-secondary">
            Pick the workflow for this company. Existing opportunities are not rewritten.
          </p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={saving}
              onClick={() => void save(item.id)}
              className={`min-h-11 rounded-[12px] border px-4 py-3 text-left ${active ? "border-sales-text-primary bg-sales-surface" : "border-sales-border bg-sales-surface"}`}
            >
              <p className="text-[15px] font-semibold text-sales-text-primary">{item.label}</p>
              <p className="mt-1 text-[13px] text-sales-text-secondary">{item.detail}</p>
              {active ? <p className="mt-2 text-[12px] font-semibold">Active</p> : null}
            </button>
          );
        })}
      </div>
      <section className="mk-panel">
        <h2>Deal stages</h2>
        <ol className="space-y-1 text-[14px] text-sales-text-primary">
          {preset === "SOLAR_INSTALLATION"
            ? SOLAR_SALES_STAGES.map((stage, index) => <li key={stage}>{index + 1}. {SOLAR_SALES_STAGE_LABEL[stage]}</li>)
            : preset === "MARKETING_AGENCY"
              ? MARKETING_STAGES.map((stage, index) => <li key={stage}>{index + 1}. {MARKETING_DEAL_STAGE_LABEL[stage]}</li>)
              : TRADES_STAGES.map((stage, index) => <li key={stage}>{index + 1}. {MARKETING_DEAL_STAGE_LABEL[stage].replace("Discovery & consultation", "Qualified").replace("Solution development", "Scoping").replace("Negotiation", "Negotiating")}</li>)}
        </ol>
        {marketing ? <p className="mk-next-when">Lead stages stay New lead, Contacted, Qualified, Converted, and Disqualified.</p> : null}
      </section>
    </section>
  );
}
