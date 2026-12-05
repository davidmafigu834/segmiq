import type { DealStage } from "@/types";

/** Presentation labels for the existing deal stages. The stored stage values do not change. */
export const MARKETING_DEAL_STAGE_LABEL: Record<DealStage, string> = {
  QUALIFIED: "Discovery & consultation",
  SCOPING: "Solution development",
  PROPOSAL_SENT: "Proposal sent",
  NEGOTIATING: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

export function isMarketingWorkflowPreset(value: string | null | undefined): boolean {
  return value === "MARKETING_AGENCY";
}
