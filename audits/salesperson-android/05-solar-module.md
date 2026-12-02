# 05 — Solar Installation module: salesperson journey audit

Scope: READ-ONLY audit of the SegmiQ web app (Next.js 14 app router) for the SOLAR_INSTALLATION sales workflow, written for the Android team building the native **SegmiQ Sales** app.

- Runtime verification: **Not performed** (no server, build, DB, or seed was run). Every statement below comes from static reading of the files cited.
- Status vocabulary: Fully implemented (integrated) | Partially implemented | UI only | Backend only | Planned but not implemented | Not found.
- Android priority vocabulary: Critical | High | Medium | Low.
- `docs/solar-installation-ui-audit.md` was used only as a hint; nothing here relies on it.

---

## 0. Executive summary

- Solar mode is a **per-company opt-in**: `clients.sales_workflow_preset = 'SOLAR_INSTALLATION'` (default `'GENERAL_TRADES'`). Only a manager can change it.
- The solar pipeline has **10 derived stages**: `NEW_LEAD → CONTACTED → QUALIFIED → SITE_VISIT_REQUIRED → SITE_VISIT_COMPLETED → PROPOSAL_PREPARED → QUOTE_SENT → NEGOTIATION → WON`, plus `LOST`. The stage is **not stored**. It is computed from facts on leads, deals, sales site visits, assessments and quotations. Only two manual intents are stored (`SITE_VISIT_REQUIRED`, `NEGOTIATING`).
- The salesperson owns the **pre-sale** half: pipeline, WhatsApp opportunity panel, scheduling the pre-sale site visit, the structured site assessment (7 sections with photos), the quotation (with an optional "Residential Premium Solar" template), Won/Lost, and requesting the delivery project.
- The **delivery** half belongs to managers and project members. That covers work projects, payments confirmation, equipment and stock reservation, installation, QA, commissioning, handover, installed assets and the customer portal. Salespeople get read access to projects they own, sell, or are members of. They can also record (not confirm) payments.
- There is **no "technician" account role** (`types/index.ts:1` — `SUPER_ADMIN | CLIENT_MANAGER | SALESPERSON`). Field staff are SegmiQ users with a *project role* (`TECHNICIAN`, `INSTALLER`, …) on `work_project_members`. Because project read access is limited to those three account roles (`lib/work-projects/access.ts:24-29`), field staff in practice log in as SALESPERSON accounts.
- `field-app/` is **not** a solar technician app. It is "Segmiq Cloud Field", a Capacitor photo-capture app for SegmiQ **Cloud** portfolio projects. `SegmiQ Solar Care/` is a separate **customer-facing** native Android (Kotlin/Compose) demo app with no backend wiring. Salespeople use neither.

---

## 1. Solar mode detection and what it changes in the salesperson UI

### 1.1 Detection — Fully implemented (integrated) — Android priority: Critical

| Layer | Evidence |
|---|---|
| Column | `supabase/migrations/20261006023000_solar_sales_workflow.sql:6-14` adds `clients.sales_workflow_preset text NOT NULL DEFAULT 'GENERAL_TRADES'` with CHECK `IN ('GENERAL_TRADES','SOLAR_INSTALLATION')`. Comment: "Not applied automatically." |
| Type guard | `lib/sales/solar-workflow/types.ts:9` (`SALES_WORKFLOW_PRESETS`), `:85-87` (`isSalesWorkflowPreset`). |
| Server read | `lib/sales/solar-workflow/service.ts:147-157` `readSalesWorkflowPreset()` reads `clients.sales_workflow_preset` and falls back to `GENERAL_TRADES` on error or invalid value. `:142-145` `companyUsesSolarWorkflow()`. |
| Sales layout | `app/sales/layout.tsx:10-27` reads the preset (pinned demo workspace for demo guests at `:13-16`, `clients` row otherwise at `:17-27`), then passes `solarWorkflow` into `CompanyWorkspaceProvider` (`:29`). |
| Context | `components/company/CompanyWorkspaceContext.tsx:11-16, 25-44` exposes `solarWorkflow: boolean` via `useCompanyWorkspace()`. |
| Inbox (client-side) | `components/inbox/TeamInbox.tsx:200` sets `solarWorkflow` from `d.client?.sales_workflow_preset === "SOLAR_INSTALLATION"`. |
| Setting the preset | `PUT /api/sales/solar-workflow` (`app/api/sales/solar-workflow/route.ts:27-35`) calls `setSalesWorkflowPreset`, which rejects non-managers (`service.ts:159-161`: "Only a manager can change the sales workflow."). The UI is `components/sales/solar/SalesWorkflowSettings.tsx`, mounted in `components/dashboard/company/settings/CompanySettingsPage.tsx:227` (manager settings). |

Android implication: there is **no dedicated mobile endpoint** that returns the preset. `/api/sales/app/*` has no reference to `solar` or `preset` (grep over `app/api/sales/app` returned no matches). Practical options are:

- Call `GET /api/sales/solar-workflow`. Its response includes `preset` (`service.ts:276-286, 446-454`).
- Or use whatever company profile endpoint the app already uses, if it returns `sales_workflow_preset` (not confirmed for mobile).

### 1.2 What changes in the salesperson UI

| Change | Status | Evidence |
|---|---|---|
| Nav: **Projects** (`/sales/projects`) and **My work** (`/sales/work`) appear only when solar | Fully implemented | `lib/sales/navigation/sales-nav-config.ts:195-213` defines the items; `:302-305` `withoutSolarDelivery()` removes them when not solar; `:390-393` applies it. Real estate always removes them (`:510`). |
| Nav regrouped into sections Overview / Sales / Field & delivery / Intelligence / Tools | Fully implemented | `sales-nav-config.ts:308-314` (`SOLAR_SALES_SECTION_ORDER`), `:316-350` (order and placement), `:580` label "Field & delivery". Consumed by `components/sales/navigation/SalesSidebar.tsx:49-58`, `SalesBottomNav.tsx:72-73`, `SalesMoreSheet.tsx:89-92`, `SalesMobileTopBar.tsx:35, 59`. |
| Label: "My Pipeline" → **"Solar Pipeline"** | Fully implemented | `sales-nav-config.ts:337`; page title `app/sales/pipeline/page.tsx:127, 136`. |
| Pipeline board replaced with `SolarSalesBoard` (10 solar columns) | Fully implemented | `app/sales/pipeline/page.tsx:119-144` (solar branch; **skipped for demo guests** — `!session.demoGuest` at `:119`). |
| WhatsApp Sales Hub right rail replaced with `SolarOpportunityPanel` | Fully implemented | `components/inbox/TeamInbox.tsx:620-623`; `components/inbox/ChatThread.tsx:1150-1152` renders `SolarStageCue`. |
| Lead detail / Social inbox show a `SolarStageCue` progress card | Fully implemented (self-hiding) | `app/sales/leads/LeadDetailPanel.tsx:535`; `components/social-inbox/SalesContextPanel.tsx:273`. The cue fetches `GET /api/sales/solar-workflow/lead` and renders nothing if `card` is null (`components/sales/solar/SolarStageCue.tsx:61-76`), which is what non-solar companies get (`service.ts:472`). |
| Deal page shows "Create project" / existing project link | Fully implemented | `app/sales/deals/[dealId]/page.tsx:83-92` sets `tradesDelivery` when solar, then passes `projectBasePath="/sales/projects"` and `existingWorkProjectId`. |
| Conversation list context label for threads without a deal | Fully implemented | `components/inbox/ConversationRow.tsx:40-46`; `lib/sales/solar-workflow/opportunity.ts:216-220` (`solarConversationListLabel`). |
| **Salesperson dashboard** changes for solar | **Not found** | No `solar` reference in `app/sales/dashboard/**`, `app/api/sales/dashboard/**`, `components/sales/dashboard/**` (grep). Only the **manager** company dashboard adds a work-project summary (`lib/sales/get-company-sales-dashboard-data.ts:1440-1444`). |
| Salesperson calendar shows pre-sale visits | **Not found** | No `sales_site_visits` read outside `lib/sales/solar-workflow/service.ts` (repo grep). The manager calendar adds **work project** visits only (`app/client/calendar/page.tsx:114-118`). |
| Lead/deal forms change for solar | **Not found** (no solar-specific lead/deal form). The solar-specific *form* is the site assessment (section 3). | — |

---

## 2. Sales lifecycle (solar)

### 2.1 Stage list — Fully implemented (integrated) — Android priority: Critical

Defined in `lib/sales/solar-workflow/types.ts:12-23`, with labels in `lib/sales/solar-workflow/labels.ts:1-12`:

| Enum | Label | How it is reached (source of truth) |
|---|---|---|
| `NEW_LEAD` | New Lead | `leads.status = 'NEW'` or null (`derive.ts:87-88`) |
| `CONTACTED` | Contacted | `leads.status = 'CONTACTED'` (`derive.ts:86`) |
| `QUALIFIED` | Qualified | `leads.status IN ('QUALIFIED','CONVERTED_TO_DEAL')`, or an open deal exists (`derive.ts:80-85`) |
| `SITE_VISIT_REQUIRED` | Site Visit Required | `deals.sales_commercial_intent='SITE_VISIT_REQUIRED'`, **or** an open sales visit (`SCHEDULED/ON_SITE/RESCHEDULED`), **or** legacy deal stage `SCOPING` (`derive.ts:77-78`) |
| `SITE_VISIT_COMPLETED` | Site Visit Completed | a sales visit with `status='COMPLETED'` **and** assessment `status='COMPLETED'` (`derive.ts:46-48, 75`) |
| `PROPOSAL_PREPARED` | Proposal Prepared | a non-superseded quotation in `draft/pending_approval/approved` and not sent (`derive.ts:29, 42, 74`) |
| `QUOTE_SENT` | Quote Sent | a quotation with `sent_at` or status `sent/viewed/accepted/rejected/expired` (`derive.ts:30, 41, 73`) |
| `NEGOTIATION` | Negotiation | quote sent **and** (`deals.stage='NEGOTIATING'` or intent `NEGOTIATING`) (`derive.ts:71-72`) |
| `WON` | Won | `deals.stage='WON'` (`derive.ts:68`) |
| `LOST` | Lost | `deals.stage='LOST'` (`derive.ts:69`) |

Additional rules:

- Leads with `status='NOT_QUALIFIED'` drop off the solar board (`derive.ts:60` returns null).
- The precedence order is documented in the header comment (`derive.ts:1-25`). Later facts override earlier ones. The comment also says "Completion is never invented from a date or from SCOPING alone."
- The UI progress bar collapses the stages to 7 steps: New Lead, Contacted, Qualified, Site Visit, Proposal, Negotiation, Won (`labels.ts:14-33`).
- There is no separate "requirements" stage. Requirements are tracked as *qualification readiness*: service, location, timeline and budget (`lib/sales/solar-workflow/engagement.ts:118-122, 135-153`). They also appear as `missing` facts on the lead snapshot (`service.ts:585-592`).

### 2.2 Transitions and gating — Fully implemented (integrated) — Android priority: Critical

Central rules: `lib/sales/solar-workflow/transitions.ts:53-223` (`transitionSolarSalesStage`), applied server-side by `applySolarSalesTransition` (`service.ts:763-858`) via `POST /api/sales/solar-workflow` with body `{ leadId, target }` (`app/api/sales/solar-workflow/route.ts:37-54`).

| From → To | Result | Persisted write |
|---|---|---|
| any → same | allowed, no-op (`transitions.ts:78-85`) | none |
| WON/LOST → anything | **blocked** "already closed" (`:86-94`) | — |
| any → LOST | allowed only if a deal exists; action `mark_lost` (`:96-113`) | none here; client must call `PATCH /api/deals/{id}` with `close.outcome=LOST` + `lostReason` (`components/sales/solar/SolarSalesBoard.tsx:552-571`) |
| QUOTE_SENT/NEGOTIATION → WON | allowed; action `mark_won` (`:115-132`); otherwise blocked "after the quotation has been sent" | none here; client calls `PATCH /api/deals/{id}` with `close.outcome=WON` + `wonValue` (`SolarSalesBoard.tsx:613-627`) |
| skip > 1 stage forward | **blocked** "Move one stage at a time" (`:134-144`) | — |
| NEW_LEAD → CONTACTED | allowed, `update_lead` (`:146-148`) | `leads.status='CONTACTED'` with optimistic check on previous status, plus a `logStatusChanged` event (`service.ts:792-810`) |
| CONTACTED → QUALIFIED | allowed, `update_lead` (`:149-151`) | `leads.status='QUALIFIED'`, `qualified_at` (`service.ts:796`) |
| QUALIFIED → SITE_VISIT_REQUIRED | allowed, `require_visit` (`:152-160`) | creates the deal idempotently (`createDealFromLead` with `force:true`, stage `QUALIFIED`) and sets `deals.sales_commercial_intent='SITE_VISIT_REQUIRED'`; returns `promptSchedule:true` (`service.ts:812-838`; idempotency at `lib/sales/deals/create-deal.ts:131-141`) |
| → SITE_VISIT_COMPLETED | blocked unless a completed visit and assessment exist; action `complete_visit` (`:161-172`) | none; completion happens only through the assessment API (section 3) |
| → PROPOSAL_PREPARED | allowed with action `create_quote` (client opens the quote composer) (`:173-184`) | none; the stage moves when a draft quotation exists |
| → QUOTE_SENT | allowed with action `send_quote` (`:185-196`) | none; the stage moves only after a successful send |
| QUOTE_SENT → NEGOTIATION | allowed; blocked if the quote was not sent (`:197-214`) | `updateDealStage(NEGOTIATING)` + `sales_commercial_intent='NEGOTIATING'` (`service.ts:840-848`) |

Side effects:

- **Quote send reconciliation.** `reconcileSolarQuoteSent` (`service.ts:1035-1064`) moves a deal in `QUALIFIED/SCOPING` to `PROPOSAL_SENT` and clears the `SITE_VISIT_REQUIRED` intent. It is called from `app/api/quotations/[quotationId]/send/route.ts:344-345` and the agent tool `lib/agent/tools/quotation.ts:486-487`.
- **Next action label.** `solarPrimaryAction` (`transitions.ts:33-51`) produces the card's button text: "Contact lead", "Qualify", "Schedule site visit", "Schedule visit"/"Open visit", "Prepare proposal", "Send quote", "Follow up", "Mark deal won", "Create project".
- **Who may transition.** Managers (`CLIENT_MANAGER`, `SUPER_ADMIN`), the lead assignee, or the deal owner (`service.ts:138-140, 191-196`). Others get 403 "You cannot update this lead."

Gating gaps:

- **Gating is enforced only on `POST /api/sales/solar-workflow`.** `PATCH /api/deals/{id}` (`app/api/deals/[dealId]/route.ts:124-243`) closes deals as WON or LOST with **no solar check**: there is no `solar`/`preset` reference in `lib/sales/deals` (grep count 0). A client can therefore mark WON from any stage through the generic deal API.
- "Your first successful reply will move this opportunity to Contacted" (`opportunity.ts:201-206`) is UI copy. The automatic NEW→CONTACTED on WhatsApp reply was **not confirmed** in code during this audit.

---

## 3. Site visits (pre-sale) — Partially implemented — Android priority: Critical

There are **two different visit systems**:

1. **Pre-sale sales visits**: tables `sales_site_visits` and `sales_site_visit_assessments`. The salesperson schedules and records these.
2. **Delivery visits**: tables `work_project_visits` and `work_project_visit_assessments`, on a work project. Only managers schedule these.

The migration comment states it explicitly: "Pre-sale site visits. These are not work_project_visits and do not create a work project." (`20261006023000_solar_sales_workflow.sql:58-59`).

### 3.1 Scheduling and assignment

- API: `POST /api/sales/site-visits` (`app/api/sales/site-visits/route.ts:7-35`). Body: `leadId`, `startAt`, `durationMinutes` (default 60), `assignedToId`, `siteAddress`, `siteCity`, `instructions`, `notifyCustomer`.
- Service: `scheduleSalesSiteVisit` (`service.ts:860-926`) enforces:
  - the stage must be `SITE_VISIT_REQUIRED` or `QUALIFIED` (`:876-878`);
  - a deal must exist (`:879`);
  - duration is clamped to 15–480 minutes (`:882`);
  - the assignee must be a user in the same company (`:885-891`). There is **no role or `is_active` check** on the assignee here.
- On success it inserts a `SCHEDULED` visit and a `DRAFT` assessment pre-filled with the address (`:892-924`). It returns `workProjectCreated:false`.
- **Assign to whom:** any active company user. The schedule dialog's staff list comes from `users WHERE client_id AND is_active` (`service.ts:315, 452`) and defaults to the first user in that list (`SolarSalesBoard.tsx:476`). It can be the salesperson, another salesperson, or a manager.
- **Customer notification:** `notify_customer` is stored (`service.ts:906`) but **no notification, task, or calendar entry is created**. Status: Planned but not implemented. The code path at `service.ts:860-926` contains no notify call; this matches the hint at `docs/architecture/SEGMIQ_CUSTOM_WORKFLOW_ARCHITECTURE_AUDIT.md:358`.
- UI entry points:
  - `ScheduleDialog` in `SolarSalesBoard.tsx:461-550`. It sends a single "Site" text field and does not send `siteCity`.
  - The schedule sheet in `components/inbox/SolarOpportunityPanel.tsx:1049`.

### 3.2 Statuses

- Schema: `SCHEDULED, ON_SITE, COMPLETED, CANCELLED, RESCHEDULED, NO_ACCESS` (`types.ts:27-34`; migration `:41-42`).
- **Only `SCHEDULED` (on create) and `COMPLETED` (on assessment completion, `service.ts:988-998`) are ever written.** No API exists to mark on-site, reschedule, cancel, or record no access. `sales_site_visits` is only touched in `service.ts` (repo grep).
- Status for ON_SITE / RESCHEDULED / CANCELLED / NO_ACCESS: **Planned but not implemented** (schema only). Android priority: High.

### 3.3 Technical information captured (assessment) — Fully implemented

- Read: `GET /api/sales/site-visits/{visitId}` (`app/api/sales/site-visits/[visitId]/route.ts:7-13`) returns `{ visit, assessment, completed, canEdit }` (`service.ts:928-958`).
- Save draft: `PUT /api/sales/site-visits/{visitId}/assessment`. Complete: `POST` on the same path (`.../assessment/route.ts:18-24`). Both use `writeAssessment` (`service.ts:960-1010`).
- Schema `SolarAssessmentData` (`lib/work-projects/field-rules.ts:19-55`). The same form is used for delivery visits.
  - **Site:** address, propertyType, siteContact, accessNotes.
  - **Power:** gridAvailable (yes/no/unknown), supplyType, generatorPresent, existingSolar, dbBoardCondition, earthing.
  - **Loads:** up to 40 items of {name, quantity 1–99, watts, essential, notes}, plus loadNotes (validation at `field-rules.ts:112-134`).
  - **Roof:** roofType, usableArea, orientation, shading, condition, groundMount, observations.
  - **Equipment placement:** inverterLocation, batteryLocation, ventilation, weatherProtection, cableNotes.
  - **Photos:** up to 40 of {documentId, category, note}.
  - **Outcome:** `suitable | technical_review | another_visit | site_issue | other`, plus outcomeNotes (labels `field-rules.ts:195-201`).
- Completion requires an address and an outcome (`field-rules.ts:189-193`). On completion the service:
  - sets the visit to `COMPLETED`;
  - sets `actual_end_at` and `outcome_summary`;
  - fills `deals.location` if it is empty (`service.ts:988-1007`).
- A completed assessment is **immutable**. `canEdit` becomes false (`service.ts:945-948`), and the migration comment says "Completed rows are historical evidence and are not edited." (`:81-82`).
- Edit rights: a manager, the visit assignee (`assigned_to_id`), or the visit creator (`created_by`), and only while not completed or cancelled (`service.ts:945-948`).
- UI: `app/sales/site-visits/[visitId]/page.tsx:10-41` renders `components/work-projects/AssessmentForm.tsx`. The form has 7 sections: Site, Power, Loads, Roof, Equipment, Photos, Outcome (`AssessmentForm.tsx:16`). The page overrides save and photo paths to the sales endpoints (`page.tsx:31-36`).

### 3.4 Photos — Partially implemented

Upload flow (`AssessmentForm.tsx:71-95`):

1. `uploadCompanyDocument(clientId, file)` (`lib/documents/client-upload.ts:20-103`):
   - `POST /api/clients/{clientId}/company-documents/upload` for files up to 4 MB (`:18, 34`);
   - otherwise `POST .../presign`, then a `PUT` to the presigned URL, then `POST .../complete` (`:54-87`).
2. `POST /api/sales/site-visits/{visitId}/photos` with `{ documentId, category }` (`app/api/sales/site-visits/[visitId]/photos/route.ts:7-19`). This appends the photo to `assessment.data.photos` (`service.ts:1020-1033`).

Details:

- Categories: `ROOF, DB_BOARD, METER, INVERTER_LOCATION, BATTERY_LOCATION, EXISTING_SOLAR, SITE_GENERAL, OTHER` (`lib/work-projects/constants.ts:182-202`).
- Storage: the company Documents module (`documents` and versions). SALESPERSON has `documents.upload` (`lib/documents/permissions.ts:65-78`). Upload requires the Documents module to be enabled; the presign path checks this (`lib/documents/service.ts:381-384`). The sales visit page **hard-codes `documentsEnabled`** (`app/sales/site-visits/[visitId]/page.tsx:29`). The project visit page uses `documentsEnabledFor()` instead (`app/sales/projects/[projectId]/visits/[visitId]/page.tsx:25, 43`).
- **Gap:**
  - `addSalesAssessmentPhoto` does **not** verify that `documentId` belongs to the company.
  - It does **not** create a `document_entity_links` row.
  - Compare the delivery equivalent `attachAssessmentPhoto`, which does both (`lib/work-projects/field-service.ts:665-686`).
  - `parseSolarAssessment` also accepts a `photos` array directly in the `PUT` body (`field-rules.ts:135-143`).
  - `document_entity_links.entity_type` has no sales-visit type (`20261004040000_work_project_installation.sql:243-249`).
  - Result: sales-visit photos are only referenced from JSON.

### 3.5 Notes and customer requirements

- Visit `instructions` are set when scheduling (`service.ts:905`). There is no API to edit them afterwards (not found).
- Assessment notes: `accessNotes`, `loadNotes`, `roof.observations`, `equipment.cableNotes`, `outcomeNotes` (`field-rules.ts:19-55`).
- Requirements summary on the lead snapshot: service, location, loads, timeline, budget (`service.ts:573-584`), plus `proposalNotes` (`:656-660`). That text is pushed into a new quotation's notes when "Prepare proposal" runs from WhatsApp (`SolarOpportunityPanel.tsx:246-253`, `POST /api/leads/{id}/quotations`).

### 3.6 Salesperson vs technician responsibilities

| Responsibility | Pre-sale (sales visit) | Delivery (work project visit) |
|---|---|---|
| Schedule | Lead assignee, deal owner, or manager (`service.ts:860-926` via `bundle()` → `canTouchLead`) | **Manager only** (`field-service.ts:371-372`) |
| Reschedule / cancel | Not implemented | Manager only (`field-service.ts:470, 520`) |
| Perform / record assessment | Visit assignee, creator, or manager (`service.ts:945-948`) | Manager or visit assignee (`field-service.ts:587-588, 630-631`) |
| List "my assigned visits" | **Not found.** `listMyWork` reads only `work_project_tasks` and `work_project_visit_assignees` (`field-service.ts:888-930`). An assignee of a sales visit has no list entry and must open it from the pipeline card, the WhatsApp panel, or a link. | `/sales/work` → `MyWorkClient` (`app/sales/work/page.tsx:16-31`) |

There is no TECHNICIAN account role (`types/index.ts:1`). A "technician" is any company user named as `assigned_to_id`.

### 3.7 Visibility risk

`loadSalesSiteVisit` checks the **tenant only** (`service.ts:928-937`). Any authenticated company user (including another salesperson) can `GET` any sales visit and its assessment by ID. Edit rights are narrower (see 3.3).

---

## 4. Products and equipment

| Capability | Status | Evidence | Android priority |
|---|---|---|---|
| Solar-typed catalogue (panel / inverter / battery as product types) | **Not found** | `products` has generic `item_type IN ('PRODUCT','SERVICE')`, category, brand, manufacturer, `specs jsonb`, `warranty`, `requires_technical_confirmation` (`supabase/migrations/20260826140000_commercial_foundation.sql:82-121`). Categories are free-form per company (`lib/products/categories.ts:3-32`). | Medium |
| Product search with availability for quote building | Fully implemented | `GET /api/clients/{clientId}/commercial-search` (`app/api/clients/[clientId]/commercial-search/route.ts:5-19`) requires `products.view`; SALESPERSON has `products.view`, `pricing.viewSelling` and `inventory.view` (`lib/commercial/permissions.ts:58-70`). Availability = `on_hand - reserved` from `inventory_balances` (`lib/products/search.ts:49-75`). Cost is visible only if the company settings allow it (`permissions.ts:66-67`). | High |
| Solar quotation template ("Residential Premium Solar") | Fully implemented | `lib/quotations/layouts/registry.ts:10-63` field schema: site address, property type, roof type/area/orientation/tilt, shade, net metering, `system_size_kwp`, generation per month and year, performance ratio, CO₂ offset, warranties for PV modules, inverter, battery and workmanship. `:82-95` built-in template; `:136-138` `isSolarLayout`. Stored in `quotations.template_layout_key` / `template_fields` (`supabase/migrations/096_quotation_presentation_templates.sql:18-20`). | High |
| Equipment lines in the quote → project equipment | Partially implemented (manager-driven) | `work_project_equipment.source_quotation_line_id` (`20261004013000_work_project_commercial.sql:58-76`). Import, add, update require a manager (`lib/work-projects/commercial-service.ts:515, 579, 612`). | Low (sales app read-only) |
| Stock reservation at quote time | **Not found** | `lib/inventory/service.ts:345` `reserveStock()` has **no caller** in `app/api` or `lib` (grep). `inventory_reservations` exists (`20260826140000_commercial_foundation.sql:330-344`). | Low |
| Stock reservation for a project | Backend + manager UI; **salesperson cannot** | RPC `reserve_work_project_stock` (`20261004013000_work_project_commercial.sql:232+`) via `POST /api/work-projects/{id}/equipment` (`app/api/work-projects/[projectId]/equipment/route.ts:24-56`). Reserve and release are manager only (`commercial-service.ts:634, 651`). | Low |

---

## 5. Project handover (deal → project → installation)

| Step | Status | Evidence | Salesperson? | Android priority |
|---|---|---|---|---|
| Mark deal Won | Fully implemented | `WonDialog` → `PATCH /api/deals/{id}` `{close:{outcome:"WON",wonValue}}` (`SolarSalesBoard.tsx:599-648`); guard `canModifyDeal` (`lib/sales/deals/permissions.ts:97-127`): the salesperson must own the deal. | Yes (owner) | Critical |
| Preview project from won deal | Fully implemented | `GET /api/work-projects/deal-preview?dealId=` → `previewWorkProjectFromDeal` (`lib/work-projects/service.ts:237-303`). Requires the deal to be `WON` (`:246`). Allowed for a manager or a **salesperson who owns the deal** (`:247-250`). Returns customer, phone, email, site, value, quotation, solar snapshot (`lib/work-projects/draft.ts:50-78`), and the linked sales assessment (`service.ts:268-269`). | Yes (owner) | High |
| Create project from won deal | Fully implemented | `POST /api/work-projects/from-deal` → `createWorkProjectFromWonDeal` (`service.ts:329-393`). Idempotent per deal: unique index `work_projects_client_deal_uidx` (`20261003190000_work_projects.sql:84-86`). Links the completed sales assessment through `attachSalesAssessmentToProject` (`lib/sales/solar-workflow/service.ts:1066-1107`), which copies `sales_site_visit_id`, `inherited_sales_assessment_*` and writes a `NOTE_ADDED` event. UI: `CreateFromDealDialog` from the board (`SolarSalesBoard.tsx:439-447`), the deal page, and the WhatsApp panel. | Yes (owner) | High |
| Manual project creation | Manager only | `createManualWorkProject` (`service.ts:420-422`); the list page sets `canCreate` to managers only (`app/sales/projects/page.tsx:39`). | No | — |
| Initial delivery status | Backend only (helper) | `initialDeliveryStatus` / `planWonProjectHandoff` (`lib/sales/solar-workflow/handoff.ts:10-45`) return `PLANNING` unless the assessment, payment and equipment are ready. `createWorkProjectFromWonDeal` does not pass a status, so the DB default is `PLANNING` (`20261003190000_work_projects.sql:42`). | — | Low |
| Project status visibility | Fully implemented (read) | `/sales/projects` and `/sales/projects/{id}` (section 6). Statuses: `PLANNING, SITE_ASSESSMENT, AWAITING_CUSTOMER, READY_TO_SCHEDULE, SCHEDULED, IN_PROGRESS, QUALITY_CHECK, HANDOVER, COMPLETED, ON_HOLD, CANCELLED` (`20261003190000_work_projects.sql:42-55`). The lead snapshot also returns `project {id, number, status, statusLabel}` (`solar-workflow/service.ts:628-635`). | Read: own, sold, or member | High |
| Update project status | Partially for salesperson | `POST /api/work-projects/{id}/status` → `updateWorkProjectStatus` (`service.ts:851-895`). A salesperson may change status on projects they can see; cancel and reopen are manager only (`:862-868`). | Limited | Medium |
| Technical team interaction | Manager-driven | Members and roles: manager only (`field-service.ts:110-111, 169-170`). Tasks: managers create them (`:215-216`); assignees update their own (`:287-309`). Notes: `POST /api/work-projects/{id}/notes` for anyone who can update (`service.ts:897-912`). | Notes; own tasks | Medium |
| Customer info on project | Fully implemented (read) | Customer, contact, site and value come from the preview and the workspace (`ProjectWorkspaceClient.tsx`). Installed assets come from `customer_installed_assets` (`solar-workflow/service.ts:511-519, 636-649`). | Read | Medium |

---

## 6. Other systems: who can access them

Account roles are only `SUPER_ADMIN | CLIENT_MANAGER | SALESPERSON` (`types/index.ts:1`). "Salesperson-capable" means `SALESPERSON`, or `CLIENT_MANAGER` with `alsoSells` (`lib/auth/sales-capabilities.ts:30-34`).

| System | Salesperson access | Guard evidence | Belongs to |
|---|---|---|---|
| Solar pipeline (`/sales/pipeline`) | **Yes**, filtered to own leads and deals | Page: `canActAsSalesperson` (`app/sales/pipeline/page.tsx:56-57`). API: `mine: actor.role === "SALESPERSON"` (`app/api/sales/solar-workflow/route.ts:22`) plus a per-card owner filter (`service.ts:355-356`). Managers see all. | Salesperson |
| Sales site visit page (`/sales/site-visits/{id}`) | **Yes** | Session and solar check only (`app/sales/site-visits/[visitId]/page.tsx:11-13`). There is **no `canActAsSalesperson`** check, unlike other sales pages. | Salesperson / assignee |
| Projects list and workspace (`/sales/projects`, `/sales/projects/{id}`) | **Yes, read**: only projects where they are project owner, deal owner, or member | Page: `canActAsSalesperson` + solar (`app/sales/projects/page.tsx:17-18`; `[projectId]/page.tsx:56-57`). Data: `salespersonCanSeeProject` (`lib/work-projects/access.ts:18-29`). | Manager (owner); salesperson read |
| Project visit / assessment (`/sales/projects/{id}/visits/{visitId}`) | Yes if a visit assignee | `app/sales/projects/[projectId]/visits/[visitId]/page.tsx:17-43`; edit `canEditAssessment` (`field-service.ts:814`) | Field (assignee) |
| My work (`/sales/work`) | **Yes** | `app/sales/work/page.tsx:16-21`; `listMyWork` (`field-service.ts:888-930`) | Field (assignee) |
| Payments | Record a **PENDING** payment and attach proof: **yes**. Confirm, reverse, or set terms: **no** | `commercial-service.ts:391` (record), `:480` (proof), `:429, 458, 311, 353, 666` (manager only) | Manager |
| Equipment and stock | View only (via workspace snapshot) | All mutations manager only (`commercial-service.ts:515, 579, 612, 634, 651`) | Manager |
| Installation execution (start, pause, checklist, issue/return equipment, serials) | Only if the salesperson is a **project member** with project role `OWNER, PROJECT_MANAGER, ENGINEER, TECHNICIAN, INSTALLER` | `canOperate` (`installation-service.ts:40-45`; roles `installation-rules.ts:30-36`). Scheduling an installation is manager only (`:336`). | Field team (project role) |
| Quality assurance | **No** | `recordQualityCheck` manager only (`installation-service.ts:674`) | Manager |
| Commissioning / handover | **No** | `installation-service.ts:738, 774` | Manager |
| Installed assets (by contact) | **Yes, any contact in company** | `GET /api/work-projects/contact-assets` checks only `actor.clientId` (`app/api/work-projects/contact-assets/route.ts:7-12`) | Manager / support |
| Customer portal (invite, revoke, share docs) | **No** | `POST /api/work-projects/{id}/portal` requires `canManageWorkProjects` (`app/api/work-projects/[projectId]/portal/route.ts:22-24`). The panel renders only if `canManage` (`ProjectWorkspaceClient.tsx:419`). | Manager |
| Customer portal app (`/portal/**`) | **No** (customer only) | Separate OTP cookie session (`lib/portal/auth.ts:41-55`). Tables: `customer_portal_settings/access/invites/challenges/sessions/events` (`20261004140000_customer_portal.sql:44, 57, 76, 86, 102, 113`). | Customer |
| Inspections (`/sales/inspections`) | **Not solar.** Real estate only | Redirects unless real estate (`app/sales/inspections/page.tsx:19`); nav item exists only for real estate (`sales-nav-config.ts:453-460`). | Real-estate agents |
| Manager solar views (`/client/projects`, `/client/work`, `/client/site-visits/{id}`, company calendar) | **No** | `components/layouts/ClientManagerLayout.tsx:134-139, 161-168`; `lib/sales/navigation/company-nav-config.ts:726, 778-784`; `app/client/site-visits/[visitId]/page.tsx:13` | Manager |
| field-app (Capacitor) | **No** (not solar) | Section 9.3 | SegmiQ Cloud users |
| SegmiQ Solar Care (Android) | **No** (customer app) | Section 9.4 | Solar customers |

---

## 7. Data model (solar-relevant)

| Table / column | Migration | Purpose |
|---|---|---|
| `clients.sales_workflow_preset` | `20261006023000_solar_sales_workflow.sql:6-14` | Solar opt-in flag |
| `deals.sales_commercial_intent` (`SITE_VISIT_REQUIRED`/`NEGOTIATING`) | `20261006023000_...:19-30` | Only persisted manual solar intent |
| `sales_site_visits` (`client_id, lead_id, deal_id, contact_id, status, scheduled_start_at/end_at, actual_start_at/end_at, site_address, site_city, assigned_to_id, instructions, outcome_summary, notify_customer, created_by`) | `20261006023000_...:35-56`; indexes `:61-65` | Pre-sale visit |
| `sales_site_visit_assessments` (`visit_id` UNIQUE, `schema_version, status DRAFT/COMPLETED, data jsonb, summary, completed_at, completed_by`) | `20261006023000_...:67-79` | Structured assessment (JSON shape: `field-rules.ts:19-55`) |
| `work_projects.sales_site_visit_id, inherited_sales_assessment_id, inherited_sales_assessment_completed_at, inherited_sales_assessment_snapshot` | `20261006023000_...:87-91` | Sales → delivery handoff |
| RLS on the two sales tables; all access revoked from `anon`/`authenticated`; `service_role` only | `20261006023000_...:96-102` | All access goes through Next.js APIs using the admin client |
| `leads.status` (`NEW, CONTACTED, QUALIFIED, CONVERTED_TO_DEAL, NOT_QUALIFIED` as used), `leads.active_deal_id`, `follow_up_date`, `budget`, `timeline`, `buying_timeframe`, `customer_need`, `project_type`, `form_data` | `active_deal_id`: `supabase/migrations/088_deals_lead_to_deal_architecture.sql:91`; others used at `service.ts:96-115, 182` (migrations for each column not individually confirmed) | Lead facts |
| `deals.stage` (`QUALIFIED, SCOPING, PROPOSAL_SENT, NEGOTIATING, WON, LOST` as used), `owner_id`, `won_value`, `estimated_value`, `location`, `next_action_at`, `next_action_label` | Used at `service.ts:117-132, 1053-1062`; `engagement.ts:159-175` | Deal facts |
| `quotations.status` (`draft, pending_approval, approved, sent, viewed, accepted, rejected, expired, superseded` as used), `sent_at, viewed_at, view_count, accepted_at, template_layout_key, template_fields` | `derive.ts:29-36`; template cols `096_quotation_presentation_templates.sql:18-20` | Proposal / quote facts |
| `work_projects` (incl. `workflow_key GENERAL_TRADES/SOLAR_INSTALLATION`, status list, `customer_requirements`, `project_owner_id`) | `20261003190000_work_projects.sql:29-80` | Delivery project |
| `work_project_events`, `work_project_members` (project roles) | `20261003190000_...:98-125`; roles extended `20261003223000_work_project_field_operations.sql:7-18` | Activity / team |
| `work_project_tasks`, `work_project_visits`, `work_project_visit_assignees`, `work_project_visit_assessments` | `20261003223000_...:23-45, 53-84, 92-100, 105-119` | Delivery field ops |
| `work_projects.payment_required`, `work_project_payment_terms`, `work_project_payments`, `work_project_equipment` | `20261004013000_work_project_commercial.sql:4-5, 7-25, 30-53, 58-76` | Payments and equipment |
| `work_project_installations`, `_installation_assignees`, `_installation_checklists`, `_equipment_units`, `_quality_checks`, `_commissioning`, `_handovers`, `customer_installed_assets`, `installed_asset_warranties`, `work_project_stock_actions` | `20261004040000_work_project_installation.sql:19-47, 54-62, 64-77, 79-94, 105-118, 123-138, 143-161, 167-191, 209-224, 230-238` | Installation → assets |
| `products`, `inventory_locations`, `inventory_balances`, `inventory_reservations` | `20260826140000_commercial_foundation.sql:82, 224, 254, 330-344` | Catalogue and stock |
| `customer_portal_*` | `20261004140000_customer_portal.sql:44-113` | Customer portal |

---

## 8. API inventory (solar-relevant)

Auth style:

- **"Cookie + Bearer"** means the route resolves the caller with `getAuthFromRequest(req)`. That function tries the cookie session first and then a Bearer JWT (`lib/auth/getAuthFromRequest.ts:4-15`; Bearer at `lib/auth/resolveApiAuth.ts:31-33, 103, 172`).
- Salesperson Bearer tokens are issued by `POST /api/sales/app/auth` (`app/api/sales/app/auth/route.ts:1-20`).
- All solar sales routes use `solarActor()` (`lib/sales/solar-workflow/http.ts:5-9`). It requires `userId`, `clientId` and `role` but performs **no role check**. Role and ownership checks happen in the service.

| Method | Path | Purpose | Auth | Role / tenant checks |
|---|---|---|---|---|
| GET | `/api/sales/solar-workflow` | Solar board cards, report, staff. Query: `ownerId, stage, source, from, to, valueMin, valueMax` | Cookie + Bearer | Tenant (`client_id`); salesperson filtered to own assigned leads or owned deals (`service.ts:355-356`) |
| PUT | `/api/sales/solar-workflow` | Set company preset | Cookie + Bearer | Manager / super admin only (`service.ts:160`) |
| POST | `/api/sales/solar-workflow` | Stage transition `{leadId,target}` | Cookie + Bearer | Manager, lead assignee, or deal owner (`service.ts:191-196, 713`) |
| GET | `/api/sales/solar-workflow/lead?leadId=` | Lead solar snapshot (stage, next action, requirement, missing, visit, assessment, quotation, project, installed system, reminder) | Cookie + Bearer | As above. 403/404 become `{card:null}` (`service.ts:468-470`) |
| POST | `/api/sales/solar-workflow/lead` | Switch active opportunity `{leadId,dealId}` (writes `leads.active_deal_id`) | Cookie + Bearer | As above (`service.ts:665-682`) |
| POST | `/api/sales/site-visits` | Schedule pre-sale visit | Cookie + Bearer | As above, plus assignee in tenant (`service.ts:885-891`) |
| GET | `/api/sales/site-visits/{visitId}` | Visit + assessment + `canEdit` | Cookie + Bearer | **Tenant only** (`service.ts:928-937`) |
| PUT | `/api/sales/site-visits/{visitId}/assessment` | Save draft | Cookie + Bearer | Manager, assignee or creator; not completed or cancelled |
| POST | `/api/sales/site-visits/{visitId}/assessment` | Complete assessment | Cookie + Bearer | Same; requires address and outcome |
| POST | `/api/sales/site-visits/{visitId}/photos` | Attach uploaded document as photo `{documentId,category,note}` | Cookie + Bearer | Same; **no document tenant check** |
| POST | `/api/clients/{clientId}/company-documents/upload` (≤4 MB) / `presign` / `complete` | Photo file upload | Cookie + Bearer (`requireClientAccessFromRequest`, `lib/api-guards.ts:98-108`) | Same client; `documents.upload` |
| GET | `/api/clients/{clientId}/commercial-search?q=&type=` | Product/service/package search with availability | Cookie + Bearer | `products.view` (salesperson allowed) |
| GET | `/api/sales/quotes` | Salesperson quotations list | Cookie + Bearer (`requireSalesActorFromRequest`) | Own quotes |
| POST | `/api/leads/{leadId}/quotations` | Create draft quotation for lead or deal | not re-audited here (see report on quotations) | — |
| POST | `/api/quotations/{id}/send` | Send quote; triggers `reconcileSolarQuoteSent` (`route.ts:344-345`) | not re-audited here | — |
| PATCH | `/api/deals/{dealId}` | Won / Lost / follow-up fields | Cookie + Bearer (`canModifyDeal`) | Salesperson must own deal; **no solar gating** |
| GET | `/api/work-projects` | List projects | Cookie + Bearer (`workProjectActor`, `lib/work-projects/http.ts:6-14`) | `canReadWorkProject` |
| GET | `/api/work-projects/deal-preview?dealId=` | Project draft from won deal | Cookie + Bearer | Manager or deal-owner salesperson; deal must be WON |
| POST | `/api/work-projects/from-deal` | Create project from won deal | Cookie + Bearer | Same |
| GET / PATCH | `/api/work-projects/{id}` | Workspace / metadata | Cookie + Bearer | Read: owner, deal owner or member; update: `canUpdateWorkProject` |
| POST | `/api/work-projects/{id}/status` | Change status | Cookie + Bearer | Update rights; cancel and reopen manager only |
| POST | `/api/work-projects/{id}/notes` | Add note | Cookie + Bearer | Update rights |
| POST | `/api/work-projects/{id}/payments` | Record PENDING payment | Cookie + Bearer | Read rights |
| POST | `/api/work-projects/{id}/payments/{paymentId}` | Confirm / reverse / attach proof | Cookie + Bearer | Confirm and reverse manager only; proof manager or salesperson |
| POST | `/api/work-projects/{id}/payment-terms`, `/equipment`, `/members`, `/tasks`, `/visits`, `/visits/{visitId}` | Delivery management | Cookie + Bearer | Manager only (except task updates by assignee) |
| PUT/POST | `/api/work-projects/{id}/visits/{visitId}/assessment`, `POST .../photos` | Delivery visit assessment | Cookie + Bearer | Manager or visit assignee; document tenant check present |
| POST | `/api/work-projects/{id}/installation` | Installation actions (create, schedule, start, pause, complete, checklist, issue, return, serial, QA, commissioning, handover, evidence) | Cookie + Bearer | `canOperate` (manager or operational project role); QA, commissioning, handover, schedule manager only |
| POST | `/api/work-projects/{id}/portal` | Portal invite / revoke / share | Cookie + Bearer | Manager only |
| GET | `/api/work-projects/my-work` | Assigned delivery tasks and visits | Cookie + Bearer | Self; trades check only (`field-service.ts:53-58`), no solar check |
| GET | `/api/work-projects/contact-assets?contactId=` | Installed assets for contact | Cookie + Bearer | **Tenant only** |
| GET | `/api/work-projects/contacts?q=` | Contact search for projects | Cookie + Bearer | Service-level (not re-audited) |

Web **pages** use `getServerSession`/`getOperationalSession` (cookie only), for example `app/sales/site-visits/[visitId]/page.tsx:11`. Android must use the APIs, not the pages.

---

## 9. Solar-only components and which app they belong in

### 9.1 Show in SegmiQ Sales **only when** `sales_workflow_preset === 'SOLAR_INSTALLATION'`

| Web component | Android equivalent | Priority |
|---|---|---|
| `components/sales/solar/SolarSalesBoard.tsx` (10-column board, mobile stage selector, drag disabled on mobile at `:357`) | Solar pipeline by stage with next-action button | Critical |
| `components/sales/solar/SolarWorkflowNavigator.tsx` (stage navigator, counts) | Stage chips / segmented filter | High |
| `components/sales/solar/SolarStageCue.tsx` (7-step progress + next action) | Lead / deal header progress card | High |
| `components/inbox/SolarOpportunityPanel.tsx` (stage, engagement, qualify, schedule visit, prepare/send quote, won, create project, reminder) | WhatsApp conversation side sheet | Critical |
| `ScheduleDialog` (`SolarSalesBoard.tsx:461-550`) | Schedule pre-sale visit sheet | Critical |
| `components/work-projects/AssessmentForm.tsx` against `/api/sales/site-visits/*` | Offline-capable site assessment wizard with camera photos | Critical |
| `LostDialog` / `WonDialog` (`SolarSalesBoard.tsx:552-648`) | Close Won/Lost sheets (shared with general trades, but solar gating applies) | Critical |
| `components/work-projects/CreateFromDealDialog.tsx` | "Create project" after Won (deal owner) | High |
| Solar quote template fields (`lib/quotations/layouts/registry.ts:10-63`) | Solar section in quote builder | High |
| `/sales/projects`, `/sales/projects/{id}` (`ProjectListClient`, `ProjectWorkspaceClient`) | Read-only "My projects" with status, payments summary, installation date | Medium |
| `/sales/work` (`MyWorkClient`) | "My work" (delivery tasks and visits) | Medium (or technician app) |
| `components/sales/solar/SalesWorkflowSettings.tsx` | **Do not ship** (manager setting) | — |

### 9.2 Belongs in a separate technician / manager app, not SegmiQ Sales

- `ProjectInstallationPanels.tsx`: installation, checklists, equipment issue and return, serials, QA, commissioning, handover. These are manager or operational-project-role actions (`installation-service.ts:40-45, 336, 674, 738, 774`).
- `ProjectCommercialPanels.tsx` equipment and reservation, payment confirmation, payment terms (manager).
- `ProjectFieldPanels.tsx` team, tasks and visit scheduling (manager).
- `PortalAccessPanel` (manager).
- Delivery visit assessment (`/sales/projects/{id}/visits/{visitId}`) is borderline. It belongs to a field technician app, but today technicians *are* SALESPERSON accounts, so it is reachable inside the sales web app.

### 9.3 `field-app/`: what it is

- "Segmiq Cloud Field", `appId: com.segmiq.cloudfield` (`field-app/capacitor.config.ts:4-5`). It is a Vite/React/Capacitor app with camera and filesystem plugins (`field-app/package.json:15-23`).
- It signs in via `POST /api/cloud/app/auth` (`field-app/src/lib/auth.ts:31`) and requires a **Cloud client** link (`:45-49`).
- It works on SegmiQ **Cloud portfolio projects and media**: `/api/clients/{clientId}/projects`, `/projects/{id}/media`, `/api/storage/presign`, `/api/cloud/watermark/apply` (`field-app/src/lib/projects.ts:16, 32, 54`; `upload.ts:34, 65, 84`). These are not `work_projects`; the work_projects migration notes "Not the Cloud portfolio projects table" (`20261003190000_work_projects.sql:82-83`).
- Its web dashboard page simply redirects to Cloud settings (`app/cloud/dashboard/field-app/page.tsx`).
- **Salespeople do not use it, and it has no solar or work-project features.**

### 9.4 `SegmiQ Solar Care/`: what it is

- A **native Android customer companion app**: Kotlin, Compose Material 3, MVVM, Hilt, Retrofit, Room (`SegmiQ Solar Care/README.md:3`).
- Package `com.segmiq.solarcare`, flavours `demo` and `production` (`app/build.gradle.kts:8, 11, 19-27`).
- Its screens show customer home, energy, installation, payments and support using **simulated demo data**. Production "fails closed until secure SegmiQ backend services are configured" (`README.md:22-27`).
- Its docs say: "This application is a customer companion, not a CRM" and "The Retrofit interfaces are proposed contracts, not claims about existing services" (`docs/architecture.md:5, 13`).
- **Customer role only.** It is a potential consumer of `/portal`-style data in the future and is not part of the salesperson journey. It may be a useful source of shared Android patterns (theme, build setup).

---

## Findings and risks

1. **Visit status lifecycle is not implemented.** ON_SITE, RESCHEDULED, CANCELLED and NO_ACCESS exist in schema only. There is no API to reschedule or cancel a pre-sale visit (`types.ts:27-34`; only `service.ts:899, 992` write status). A mis-scheduled visit keeps the lead in Site Visit Required with no clean way out.
2. **Board "Follow up" contradicts the engagement rules.** On `SolarSalesBoard`, the "Follow up" button calls `move(card, "NEGOTIATION")` (`SolarSalesBoard.tsx:242`). `engagement.ts:10-15` and `SolarOpportunityPanel.tsx:261-264` state that follow-up never changes the stage. Android must pick one behaviour; following the engagement rules (no stage change) is recommended.
3. **Solar gating can be bypassed through the generic deal API.** `PATCH /api/deals/{id}` closes WON or LOST without solar stage checks (`app/api/deals/[dealId]/route.ts:203-243`; no solar logic in `lib/sales/deals`). Android must call `POST /api/sales/solar-workflow` first and only then the deal PATCH, as the web does.
4. **Photo attach lacks tenant validation and entity linking.**
   - `addSalesAssessmentPhoto` accepts any `documentId` (`service.ts:1020-1033`), and `PUT .../assessment` can overwrite `photos` wholesale (`field-rules.ts:135-143`).
   - No `document_entity_links` row is created. The delivery equivalent does both (`field-service.ts:665-686`).
   - The sales visit page hard-codes `documentsEnabled` (`app/sales/site-visits/[visitId]/page.tsx:29`).
5. **Over-broad reads.** `GET /api/sales/site-visits/{id}` (`service.ts:928-937`) and `GET /api/work-projects/contact-assets` (`route.ts:7-12`) check the tenant only. Any company user can read any visit, assessment or customer asset list by ID.
6. **Assignee validation is weak and assignees have no inbox.**
   - Any company user (no role or `is_active` check) can be assigned a visit (`service.ts:885-891`).
   - The assignee gets no notification, and the visit does not appear in "My work" (`field-service.ts:888-930`) or the sales calendar.
   - `notify_customer` is stored but unused (`service.ts:906`).
7. **No dedicated mobile preset or flag endpoint.** `/api/sales/app/*` has no solar awareness. Detection on Android depends on `GET /api/sales/solar-workflow` returning `preset`.
8. **Demo inconsistency.** The layout sets `solarWorkflow` for demo guests from the pinned workspace (`app/sales/layout.tsx:13-16`), but the pipeline skips the solar board for demo guests (`app/sales/pipeline/page.tsx:119`). Solar pages use `companyUsesSolarWorkflow` against `clients` (for example `app/sales/projects/page.tsx:18`). Demo behaviour is not confirmed.
9. **Inconsistent solar gating on work-project APIs.** `assertTradesClient` requires the solar preset (`lib/work-projects/service.ts:121-133`). `assertTrades` in field-service only rejects real estate (`field-service.ts:53-58`). `getWorkProject` performs no preset check (`service.ts:530-538`).
10. **No technician account role.** Field staff must be SALESPERSON accounts to read projects (`access.ts:24-29`). The Android Sales app will therefore be installed by people whose real job is installation.
11. **Stock reservation is project-only and manager-only.** Quote-time reservation is not implemented: `reserveStock` has no caller. Availability shown in search is informational only.
12. **Site visit page guard is weaker than other sales pages.** `app/sales/site-visits/[visitId]/page.tsx:11-13` has no `canActAsSalesperson` check (contrast `app/sales/projects/page.tsx:17`).

---

## Implications for Android

1. **Detect solar at login.**
   - Call `GET /api/sales/solar-workflow` (Bearer) and cache `preset`.
   - Gate all solar UI on `preset === "SOLAR_INSTALLATION"`.
   - Consider asking backend for an explicit flag in `/api/sales/app/*` (Risk 7).
2. **Render server-derived stages; never compute them locally.**
   - Use `stage`, `stageLabel` and `nextAction` from `GET /api/sales/solar-workflow` (board) and `GET /api/sales/solar-workflow/lead` (detail).
   - All stage moves go through `POST /api/sales/solar-workflow` and must handle the returned `action` (`create_quote`, `send_quote`, `complete_visit`, `mark_won`, `mark_lost`) and `promptSchedule`.
   - Handle 409 messages verbatim.
3. **Won/Lost** is a two-step flow: the transition call, then `PATCH /api/deals/{id}`. Do not expose a direct "close" path (Risk 3).
4. **Site visit flow (Critical).**
   - Schedule: `POST /api/sales/site-visits`.
   - Wizard: Site → Power → Loads → Roof → Equipment → Photos → Outcome, with draft `PUT` and complete `POST`.
   - Photos: camera → company-documents upload (direct ≤4 MB, else presign/PUT/complete) → `POST /photos` with a category.
   - Plan for **offline drafts**: the web has none.
   - Treat completed assessments as read-only.
   - Expect no reschedule or cancel API (Risk 1). Hide those actions or request backend work.
5. **Quotes.** Support the Residential Premium Solar template fields and product search with availability (`commercial-search`). Do not promise stock reservation.
6. **After Won.**
   - Offer "Create project" only to the deal owner, via `GET /api/work-projects/deal-preview` and then `POST /api/work-projects/from-deal`.
   - Show project number and status read-only.
   - Optionally allow recording a PENDING payment and notes.
7. **Keep delivery operations out of SegmiQ Sales.** Installation, QA, commissioning, handover, equipment, payment confirmation and portal management belong in a separate technician/manager app, or should stay web-only. Because technicians are SALESPERSON accounts today (Risk 10), product should decide whether "My work" and delivery visit assessments live in the Sales app (Medium) or a future technician app.
8. **Do not reuse `field-app/`** (Cloud media capture) **or `SegmiQ Solar Care/`** (customer demo app) as the Sales app base. Solar Care can inform shared Android tooling only.
9. **Request backend fixes before launch:**
   - visit status API (reschedule, cancel, no-access, on-site);
   - assignee notifications and "my sales visits" list;
   - document tenant validation on sales photos;
   - ownership checks on visit and asset reads;
   - aligning the board "Follow up" behaviour.
