import assert from "node:assert/strict";
import test from "node:test";
import { resolveSalesExperience } from "../lib/mobile/sales-app/experience";
import { isSalesWorkflowPreset } from "../lib/sales/solar-workflow/types";
import { MARKETING_DEAL_STAGE_LABEL } from "../lib/sales/marketing-workflow";
import { resolveSalesNavItems } from "../lib/sales/navigation/sales-nav-config";
import { getCompanyNavigation } from "../lib/sales/navigation/company-nav-config";

test("marketing is a company workflow and does not replace real estate or solar", () => {
  assert.equal(isSalesWorkflowPreset("MARKETING_AGENCY"), true);
  assert.equal(
    resolveSalesExperience({
      role: "SALESPERSON",
      clientMode: "team",
      businessType: "trades",
      salesWorkflowPreset: "MARKETING_AGENCY",
    }).id,
    "MARKETING"
  );
  assert.equal(
    resolveSalesExperience({
      role: "SALESPERSON",
      clientMode: "team",
      businessType: "real_estate",
      salesWorkflowPreset: "MARKETING_AGENCY",
    }).id,
    "REAL_ESTATE"
  );
  assert.equal(
    resolveSalesExperience({
      role: "CLIENT_MANAGER",
      clientMode: "team",
      businessType: "trades",
      salesWorkflowPreset: "SOLAR_INSTALLATION",
    }).id,
    "SOLAR"
  );
});

test("a marketing company sees its own menu, and other companies do not", () => {
  const sales = resolveSalesNavItems(false, "trades", { marketingWorkflow: true });
  assert.deepEqual(sales.map((item) => item.label), [
    "Overview",
    "Leads",
    "Deals",
    "Companies",
    "Contacts",
    "Activities",
    "Calendar",
    "Proposals & contracts",
    "Clients",
    "Onboarding",
    "Reports",
    "Sales Copilot",
    "Service catalogue",
    "Team & permissions",
    "Settings",
  ]);
  assert.equal(sales.some((item) => item.href === "/agency"), false);
  const company = getCompanyNavigation("trades", { marketingWorkflow: true });
  assert.equal(company.some((item) => item.href === "/client/leads"), true);
  assert.equal(company.some((item) => item.label === "Service catalogue"), true);
  assert.equal(company.some((item) => item.id === "inventory"), false);
  assert.equal(company.some((item) => item.href === "/agency"), false);
  const trades = getCompanyNavigation("trades");
  assert.equal(trades.some((item) => item.href === "/agency"), false);
  const solar = resolveSalesNavItems(false, "trades", { solarWorkflow: true });
  assert.equal(solar.some((item) => item.href === "/agency"), false);
  assert.equal(MARKETING_DEAL_STAGE_LABEL.QUALIFIED, "Discovery & consultation");
  assert.equal(MARKETING_DEAL_STAGE_LABEL.SCOPING, "Solution development");
});
