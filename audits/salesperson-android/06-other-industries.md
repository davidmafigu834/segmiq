# 06 — Salesperson Experience for Other Industries (general business, construction, wholesale, machinery, automotive/tyres, and others)

## Scope

This report answers which salesperson experience a company gets for each industry SegmiQ could be configured for. It covers:

- general business;
- construction;
- wholesale and distribution;
- machinery sales and hire;
- automotive and tyres;
- every other industry identifier configured in code, including the demo verticals.

For each one it states the resulting navigation, dashboard, pipeline and pages, and where that industry **falls back to the general (trades) experience**. Real estate and solar are mapped here for completeness; their detailed screens belong to other reports.

## Method

- Read-only code inspection of `d:\Users\ddsta\Documents\segmiq`. Every file and line range cited below was read to confirm it.
- `/docs` was used only as hints.
- **Runtime verification: not performed.** The status values below come from code alone.

## Status legend

| Status | Meaning |
|---|---|
| Integrated | UI calls the backend, and the call was traced in code |
| Backend only | Server logic or API exists, but no salesperson UI uses it |
| UI only | UI exists, but there is no server enforcement or behaviour behind it |
| Partial | Works in some paths or for some actors only |
| Placeholder/hardcoded | Static or fake data, or a hard-coded value standing in for real logic |
| Broken | Code path is internally inconsistent and likely fails (not runtime-confirmed) |
| Not found | No implementation in code |

Android priority: **Critical / High / Medium / Low**.

---

## 1. What actually switches the salesperson experience

Only **two production columns** change the salesperson interface:

| Column | Values | Default | Migration | Read by |
|---|---|---|---|---|
| `clients.business_type` | `trades`, `real_estate` | `trades` | `supabase/migrations/082_real_estate_vertical.sql` L6-8 | `app/sales/layout.tsx` L18-24 → `CompanyWorkspaceProvider` (`components/company/CompanyWorkspaceContext.tsx` L25-45) |
| `clients.sales_workflow_preset` | `GENERAL_TRADES`, `SOLAR_INSTALLATION` | `GENERAL_TRADES` | `supabase/migrations/20261006023000_solar_sales_workflow.sql` L6-14 | `app/sales/layout.tsx` L25-26; `readSalesWorkflowPreset` (`lib/sales/solar-workflow/service.ts` L147-157) |

Two normalisation rules matter here:

- **Anything other than `real_estate` is treated as trades.** `normalizeBusinessType` returns `"real_estate"` only for that exact string and `"trades"` for everything else (`lib/terminology.ts` L69-71). `CompanyWorkspaceProvider` stores that normalised value (`CompanyWorkspaceContext.tsx` L34-40).
- **Anything other than `SOLAR_INSTALLATION` is general.** `readSalesWorkflowPreset` returns `GENERAL_TRADES` unless the stored value passes `isSalesWorkflowPreset` (`lib/sales/solar-workflow/service.ts` L147-157; `lib/sales/solar-workflow/types.ts` L9, L86-88).

Demo workspaces add a third, **data-only** switch: `clients.workspace_mode = 'demo'` + `demo_industry` + `demo_scenario` (`supabase/migrations/20260924120000_demo_workspaces.sql` L5-18; `lib/demo/mode.ts` L42-108).

---

## 2. Industry identifier → salesperson experience (master table)

| Industry (as asked) | Identifier(s) found in code | Where stored | Resulting salesperson experience | Fallback to general? | Evidence | Status | Android priority |
|---|---|---|---|---|---|---|---|
| **General business** | `business_type='trades'` + `sales_workflow_preset='GENERAL_TRADES'` (both defaults) | `clients` | **General experience.** Navigation: Dashboard, Pipeline, WhatsApp inbox, Social inbox, Leads, Quotes, Tasks, Calendar, Command, Reports, Won/Lost, Goals, Toolbox. **Projects and My Work are removed.** Dashboard: KPIs, pipeline snapshot and funnel. Pipeline: `DealsBoard` with stages QUALIFIED → SCOPING → PROPOSAL_SENT → NEGOTIATING → WON/LOST. Terminology: Lead, Salesperson, Project, Site Visit. | It *is* the general experience | `lib/sales/navigation/sales-nav-config.ts` L132-282, L302-305, L390-393; `components/dashboard/sales/SalesDashboard.tsx` L125-194; `app/sales/pipeline/page.tsx` L167-173, L288-312; `lib/terminology.ts` L31-43; `types/index.ts` L54-60 | Integrated | Critical |
| **Construction** | No identifier. "Construction" appears only as a free-text label in `INDUSTRY_OPTIONS` (stored in `clients.industry`). `company_brain_settings.business_kind='contractor'` exists for AI context. | `clients.industry` (free text); `company_brain_settings.business_kind` | **General experience.** `clients.industry` is never read by the salesperson layout, navigation, dashboard or pipeline. | **Yes, falls back to general** | `lib/settings/company-settings-config.ts` L129-140; `supabase/migrations/099_company_brain.sql` L22-27; `app/sales/layout.tsx` L18-26 (selects only `business_type` and `sales_workflow_preset`) | Not found (no dedicated experience) | Medium |
| **Wholesale / distribution** | No `clients` identifier. `business_kind='wholesaler'` and `'distributor'` exist for AI context only. | `company_brain_settings.business_kind` | **General experience.** `business_kind` only feeds the AI prompt text and an "installation" guardrail. | **Yes, falls back to general** | `lib/company-brain/constants.ts` L25-36; `lib/company-brain/serialize.ts` L42, L53-55 | Not found | Medium |
| **Machinery sales / hire** | No identifier. `business_kind='rental_company'` and `'dealership'` exist for AI context only. The closest product feature is the **demo** `vehicle_hire` vertical. | `company_brain_settings.business_kind` | **General experience.** Hire or booking concepts (availability calendar, rental periods, equipment returns) are **not found** in the production salesperson UI. | **Yes, falls back to general** | `lib/company-brain/constants.ts` L25-36; grep for machinery or hire identifiers outside `lib/demo` found nothing salesperson-facing | Not found | Medium |
| **Automotive / tyres** | No production identifier. Demo `demo_industry='tyres'`, `demo_scenario='rossi'` (the default demo). `business_kind='dealership'` for AI context. | `clients.demo_industry` / `demo_scenario` (demo only) | **Production: general experience. Demo: general UI over a fictional tyre dataset** (dashboard, leads, pipeline, deals, inbox, calendar, social inbox, nav badges). Stage labels are the standard ones. | **Yes, falls back to general.** The demo only swaps the data. | `lib/demo/provider.ts` L18-26, L45-49, L105-120; `lib/demo/template-catalog.ts` L17-37; `lib/demo/stage-labels.ts` L14-17 (no tyres override) | Placeholder/hardcoded (demo data) | Low |
| **Vehicle hire (demo)** | `demo_industry='vehicle_hire'`, `demo_scenario='bsa_mobility'` | `clients` demo columns | **General UI over a fictional hire dataset**, with: pipeline title "Booking pipeline" and a description saying the availability is not a live calendar; stage labels *Trip details collected / Availability check / Quote sent / Follow-up / Booking confirmed / Lost*; the same relabelling on the deal page. | **Partial.** General shell, navigation and dashboard; labels only. | `lib/demo/stage-labels.ts` L5-17; `app/sales/pipeline/page.tsx` L297-302, L310; `app/sales/deals/[dealId]/page.tsx` (uses demo stage labels) | Placeholder/hardcoded (demo) | Low |
| **Solar installation** | `sales_workflow_preset='SOLAR_INSTALLATION'` (and `business_type` not `real_estate`) | `clients.sales_workflow_preset` | **Solar experience.** Navigation is regrouped (Overview / Sales / Field & delivery / Intelligence / Tools) and adds Projects and My Work. Pipeline: `SolarSalesBoard scope="mine"` with stages NEW_LEAD → CONTACTED → QUALIFIED → SITE_VISIT_REQUIRED → SITE_VISIT_COMPLETED → PROPOSAL_PREPARED → QUOTE_SENT → NEGOTIATION → WON/LOST. Adds site-visit, project and work pages, and the deal → work-project handoff. **The dashboard is the same as general.** | Dashboard falls back to general | `lib/sales/navigation/sales-nav-config.ts` L302-374, L390-393; `app/sales/pipeline/page.tsx` L119-145; `lib/sales/solar-workflow/types.ts` L12-23; `app/sales/projects/page.tsx` L18; `app/sales/work/page.tsx` L19; `app/sales/deals/[dealId]/page.tsx` L79-86; `SalesDashboard.tsx` L63 (no solar branch) | Integrated | High |
| **Real estate** | `business_type='real_estate'` | `clients.business_type` | **Real-estate experience.** RE navigation adds Buyers, Introductions, Matching, Viewings, Opportunities, Owners, Inspections, Mandates, Listings, Offers, Transactions and Commissions, and removes Quotes, Projects and My Work. RE dashboard: `AgentDailyWorkspace`. RE pipeline: `RealEstatePipelineBoard`. RE terminology (Inquiry, Agent, Property, Viewing). 14 RE-only pages redirect non-RE companies to `/sales/dashboard`. **This beats solar.** | No | `sales-nav-config.ts` L371, L390-532; `SalesDashboard.tsx` L63, L100-123; `app/sales/pipeline/page.tsx` L68-117; `lib/terminology.ts` L45-57; `lib/real-estate/gating.ts` L5-7; e.g. `app/sales/listings/page.tsx` L26-27 | Integrated | High |
| Legal, Medical, Cleaning, HVAC, Landscaping, Roofing, Plumbing, and any other `INDUSTRY_OPTIONS` value | Free text in `clients.industry` | `clients.industry` | **General experience** | **Yes, falls back to general** | `lib/settings/company-settings-config.ts` L129-140 | Not found (no dedicated experience) | Low |
| `business_kind`: manufacturer, installer, service_provider, property_agency, other | AI brain profile only | `company_brain_settings.business_kind` | **No UI effect.** Note that `property_agency` does **not** switch on real estate; only `business_type` does. | Yes | `supabase/migrations/099_company_brain.sql` L22-27; `lib/company-brain/serialize.ts` L42, L53-55 | Backend only (AI context) | Low |
| Unknown or unsupported demo template (e.g. `demo_industry='construction'`) | `workspace_mode='demo'` with no catalogue match | `clients` demo columns | Logged-in demo users see production data (`loadFromConfig` returns null when there is no template match). Demo guests get `DemoAccessDenied`. | Yes (production data, general UI) | `lib/demo/provider.ts` L105-130; `lib/demo/template-catalog.ts` L39-42 | Partial | Low |

---

## 3. Where each surface falls back to general (evidence)

| Surface | Real estate | Solar | Everything else (construction, wholesale, machinery, automotive, tyres, legal, …) | Evidence |
|---|---|---|---|---|
| Navigation items and sections | RE set | Solar set | **General**: `withoutSolarDelivery(items, false)` removes Projects and My Work; sections `["sales","tools"]` | `sales-nav-config.ts` L302-305, L367-374, L390-393 |
| Mobile bottom navigation | Dashboard, WhatsApp, Listings, Tasks | General primary set | **Dashboard, Pipeline, WhatsApp, Tasks** | `sales-nav-config.ts` L284-296 |
| Dashboard | `AgentDailyWorkspace` | **General** (no solar branch) | **General** | `components/dashboard/sales/SalesDashboard.tsx` L63, L100-194 |
| Pipeline | `RealEstatePipelineBoard` | `SolarSalesBoard` | **`DealsBoard`** (demo vehicle hire only changes title and labels) | `app/sales/pipeline/page.tsx` L68, L119, L167-173, L288-312 |
| Deal page delivery handoff | Off | On | **Off** | `app/sales/deals/[dealId]/page.tsx` L79-86 |
| Projects, My Work, site-visit pages | Redirect | Shown | **Redirect** (solar-gated) | `app/sales/projects/page.tsx` L18; `app/sales/work/page.tsx` L19 |
| RE pages (listings, buyers, …) | Shown | Redirect | **Redirect to `/sales/dashboard`** | `lib/real-estate/gating.ts` L5-7; 14 pages under `app/sales/*` (e.g. `buyers/page.tsx` L19) |
| Terminology | RE terms | Trades terms | **Trades terms** (Lead, Salesperson, Project, Site Visit) | `lib/terminology.ts` L31-63 |
| Lead and deal statuses | Shared `LeadStatus` + RE-specific pipeline | Solar stages (`SOLAR_SALES_STAGES`) | **Shared `DealStage`** | `types/index.ts` L34-60; `lib/sales/solar-workflow/types.ts` L12-23 |
| Quote layout | — | Per-template (`residential-premium-solar`) | Per-template (`standard`) — chosen per quotation, not per industry | `lib/quotations/layouts/types.ts` L1-2; `components/sales/quotes/workspace/QuotationWorkspace.tsx` L396, L1040 |

---

## 4. Industry-adjacent behaviour outside the salesperson UI

| Item | What it does | Industry-gated? | Evidence | Risk |
|---|---|---|---|---|
| AI agent fast path for tyre-price questions | When an inbound customer message looks like a tyre-size price query, the agent runs `product.search` and replies with catalogue prices. If nothing matches, it says it will confirm "with the **Rossi Tyre team**". | **No.** It runs for any tenant whose customer sends a tyre-size query. | `lib/agent/runtime.ts` L761-795; `lib/agent/simple-replies.ts` L18-24 | A hard-coded demo brand name ("Rossi Tyre team") can reach real customers of other tenants. Not runtime-confirmed. |
| Company brain `business_kind` | Adds "Business type" to AI context. Every kind except `installer` gets a guardrail against offering installation or site visits. | AI only | `lib/company-brain/serialize.ts` L42, L53-55 | None for the salesperson UI |
| Important messages | Platform announcements can target `industry`, which is compared with the viewer's `business_type` | Yes (trades / real_estate only) | `supabase/migrations/20261018160000_platform_announcements.sql` L11-12; `lib/important-messages/model.ts` L163 | Only two industries are targetable |
| `clients.industry` | Shown in company settings and joined into sales-app lead rows (`clients(name, industry, …)`) | No behaviour | `app/api/sales/app/leads/route.ts` L32 | None |

---

## Findings and risks

1. **Only three salesperson experiences exist in production: general (trades), solar and real estate.** Construction, wholesale/distribution, machinery sales/hire and automotive/tyres all fall back to the general experience. The deciding code is `normalizeBusinessType` (`lib/terminology.ts` L69-71), `readSalesWorkflowPreset` (`service.ts` L147-157) and `resolveSalesNavItems` (`sales-nav-config.ts` L376-393).
2. **Three overlapping "industry" fields with different meanings** invite misconfiguration:
   - `clients.industry` (free text, cosmetic);
   - `company_brain_settings.business_kind` (AI only);
   - `clients.business_type` (UI switch).
   For example, `business_kind='property_agency'` does not enable real estate, and `industry='Solar'` does not enable solar.
3. **Solar does not change the dashboard.** `SalesDashboard` only branches on real estate (L63), so solar companies see the general KPIs and funnel.
4. **Hire and booking exist only as demo relabelling.** `vehicle_hire` changes text labels (`lib/demo/stage-labels.ts` L5-17; `app/sales/pipeline/page.tsx` L297-302), with no availability, rental-period or asset logic. The pipeline description itself says the calendar is not live. Do not treat it as a product feature.
5. **The tyre vertical exists only as a demo dataset** (`lib/demo/provider.ts` L45-49), yet the production AI agent has an ungated tyre-price fast path that names "Rossi Tyre team" (`lib/agent/runtime.ts` L795). This is a cross-tenant branding leak risk.
6. **The demo default is tyres/rossi.** `getDataProvider` and `loadFromConfig` default `industry` to `"tyres"` and `scenario` to `"rossi"` when unset (`lib/demo/provider.ts` L23-24, L127-128). A `workspace_mode='demo'` client with null demo columns gets the Rossi dataset.
7. **Real estate beats solar everywhere.** A company with both set gets real estate, and the solar preset is ignored in navigation, pipeline and deal handoff (`sales-nav-config.ts` L371, L390; `pipeline/page.tsx` L68 before L119; `deals/[dealId]/page.tsx` L83-86).
8. **A salesperson can change `business_type` through the company-profile PATCH**, which flips the whole team's experience (see report 01, finding 1: `app/api/clients/[clientId]/company-profile/route.ts` L30, L63; `lib/auth/permissions.ts` L222-224). The solar preset, by contrast, can only be changed by a manager (`service.ts` L159-160).
9. **The `/solo/dashboard` home ignores industry** because `app/solo/layout.tsx` has no `CompanyWorkspaceProvider`. A solo real-estate or solar operator sees general navigation on their home page.

## Implications for Android

1. **Ship three experiences, not one per industry (Critical).**
   - `GENERAL`: the default and the fallback for every unrecognised value.
   - `SOLAR`: `sales_workflow_preset == "SOLAR_INSTALLATION"` and not real estate.
   - `REAL_ESTATE`: `business_type == "real_estate"`.
   - Implement the same normalisation: any unknown `business_type` → GENERAL, and any unknown preset → GENERAL.
2. **Resolve the experience server-side or from one config call (High).** No Bearer endpoint returns `business_type` and `sales_workflow_preset` together today. Until one exists:
   - real estate can be inferred from `GET /api/sales/dashboard` (`realEstate` non-null);
   - solar can be inferred from `GET /api/sales/solar-workflow` (`preset`).
   A dedicated `GET /api/sales/app/workspace` is recommended.
3. **Do not build construction, wholesale, machinery or automotive variants** from `clients.industry` or `business_kind`. The web app does not, and they would diverge. Treat them as GENERAL with standard `DealStage` labels.
4. **Demo workspaces (Low).** If the Android app ever supports demo tenants, it must accept server-side data swaps and the vehicle-hire stage labels (`lib/demo/stage-labels.ts`). The simpler option is to exclude demo workspaces from the native app.
5. **Re-fetch the experience on resume (Medium).** `business_type` can change at runtime, even by a salesperson (finding 8), without invalidating sessions. The app should re-read workspace config at start-up and on foreground rather than caching it with the token.
6. **Solar dashboard (Medium).** Android can reuse the general dashboard for solar, which matches the web. Solar-specific pipeline, site-visit and project screens are separate scope.
