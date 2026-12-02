# Solar Installation UI/UX discovery audit

Read-only. No code, schema, permission, or route changes were made.

Evidence labels used throughout:

- **Verified in code** — behaviour read from the current source.
- **Not tested** — not opened in a browser, and no screenshot was taken.
- **Recommended** — a future design direction. Not implemented.

No authorised test session was available in this audit. The terminals folder was empty, no dev server was running, and the app was not signed in. Section P lists every screen that was **not** visually tested. Do not treat layout descriptions below as screenshot review. They come from JSX structure, class names, and breakpoints.

`field-app/` is a separate Capacitor photo-capture app (`field-app/src/App.tsx`) with its own `--fw-*` tokens. It is not the Solar Installation staff or technician product and is out of scope.

---

## A. Executive summary

Solar Installation is one commercial workflow implemented as three UI layers on the existing SegmiQ staff shell.

1. **Sales CRM**, already on the premium system in `components/sales/ui` (pipeline, inbox, quotations, customers, reports).
2. **Solar sales**, added on top of that CRM: `SolarSalesBoard`, `SolarWorkflowNavigator`, and `SolarOpportunityPanel`. Stages are derived in `lib/sales/solar-workflow/derive.ts`. The board still lets people drag cards and press stage actions.
3. **Delivery**, added later under `components/work-projects`. These screens do not import `components/sales/ui`. They use hand-built buttons, dialogs, filters, and section switches.

The data model is further along than the interface. A won deal can become a project, carry a pre-sale assessment, reserve equipment, schedule installation, pass QA, commission, hand over, and appear in the customer portal. The staff interface does not present that as one job. Sales lives in a ten-column board and a WhatsApp rail. Delivery lives in a project page with seven sections and a six-step installation sequence. After-sales exists for the customer (`/portal/assets`, `/portal/support`) and only as fragments for staff.

How coherent is it today? **Operationally connected, visually and navigationally fragmented.** A salesperson can close a solar deal. A manager can open a project and walk installation to handover. A technician has no account role and no field home. The same action (schedule, mark won, create project, change status) is drawn differently depending on which phase built the screen.

The redesign should extend the existing sales design system into delivery. It should not invent a parallel Solar component kit, and it should not copy the Real Estate sidebar into Solar.

---

## B. Existing design system

**Verified in code.**

### Shell

| Surface | File | What it does |
|---|---|---|
| Company workspace | `components/dashboard/company/CompanyWorkspaceShell.tsx` | Desktop sidebar, mobile top bar, bottom nav, page padding. Class `sales-dashboard-premium`. |
| Company pages | `components/layouts/ClientManagerLayout.tsx` | Wraps `/client` pages. `workspaceShell` uses the premium shell. Older pages can still fall through to `components/shell/AppShell.tsx`. |
| Sales workspace | `components/sales/shell/SalesAppShell.tsx` | Same premium shell for `/sales`, plus `SalesPageHeader` and `ToastProvider`. |
| Route providers | `app/client/layout.tsx`, `app/sales/layout.tsx` | Set `solarWorkflow` when `sales_workflow_preset === "SOLAR_INSTALLATION"`. |
| Real Estate frame | `components/real-estate/company/CompanyRePageFrame.tsx` | Established page frame. Useful as a pattern, not a Solar template. |

Desktop chrome starts at the `layout` breakpoint, **1100px** (`tailwind.config.ts`). Below that, the sidebar is replaced by `CompanyMobileTopBar` / `SalesMobileTopBar` and a fixed bottom nav.

Sidebar widths: expanded **228px**, collapsed **68px** (`COMPANY_SIDEBAR_WIDTH_*` in `lib/sales/navigation/company-nav-config.ts`).

### Tokens and type

Canonical staff tokens live on `.sales-dashboard-premium` in `app/globals.css` (light block near the `--sales-*` definitions, dark override on `html[data-crm]`). Tailwind maps them in `tailwind.config.ts` (`sales.*`, `rounded-sales-*`, `shadow-sales-*`). `lib/sales/design-tokens.ts` mirrors a subset for charts.

Important groups already exist: surfaces, text, borders, brand lime (`--sales-brand`), semantic success/warning/danger/info, sidebar, page padding, radius, shadows, focus ring, and z-index (`--sales-z-dropdown` 40, `--sales-z-drawer` 60, `--sales-z-modal` 80, `--sales-z-toast` 100).

CRM body type inside the premium shell is **DM Sans**. Root layout also loads Inter, Geist, and DM Serif (`app/layout.tsx`). Real Estate headers use `font-display` (Geist). Solar delivery pages do not set their own font. They inherit the shell.

There is a living catalog at `app/dev/sales-design-system/`. It is dev-only.

### Primitives that already exist

Staff primitives are `components/sales/ui`, not `components/ui`.

| Need | Existing primitive | Notes |
|---|---|---|
| Button | `components/sales/ui/Button.tsx` | `primary` is lime (`bg-sales-brand`), plus secondary, ghost, danger, success, link. Sizes sm / md / lg. Loading via `Loader2`. |
| Icon button, split button | same file | |
| Badge | `components/sales/ui/Badge.tsx` | Tones include neutral, brand, success, warning, danger, info. Domain helpers include `PipelineStageBadge`, `QuotationStatusBadge`. |
| Card | `components/sales/ui/Card.tsx` | `WORKSPACE_CARD` / `.workspace-card`. |
| Table | `components/sales/ui/DataTable.tsx` | Toolbar, pagination, empty/error/skeleton, `DataTableMobileList`. |
| Modal | `components/sales/PremiumSheet.tsx`, re-exported as `Modal` | Widths sm 420, md 520, lg 680. Mobile is a bottom sheet (`items-end`, `rounded-t-[16px]`). Sticky footer only when the `footer` prop is passed. Focus trap via `useFocusTrap`. |
| Confirm | `components/sales/ui/ConfirmDialog.tsx` | Wraps PremiumSheet. |
| Popover / menu | `Popover.tsx`, `DropdownMenu.tsx` | Custom, not Radix. |
| Form | `Input.tsx`, `Form.tsx`, `Controls.tsx` | Field, section, actions, switch, checkbox, radio, tabs. |
| Toast | `components/sales/ui/Toast.tsx` | Mounted for `/client` and `/sales`. |
| Empty / loading / error | `states.tsx`, `Feedback.tsx` | `EmptyState`, `Skeleton`, `Alert`, `ErrorState`, `LoadingState`. |
| RE sheet | `components/real-estate/ui/ReSheet.tsx` | Drawer vs bottom placement. Good interaction reference. |
| RE page header | `components/real-estate/ui/primitives.tsx` `RePageHeader` | Title hides on mobile when the app header already shows it. |

`components/ui` (legacy `Button`, `Sheet`, `Table`, `EmptyState`) is the older agency surface. Company dashboard modules do not use it as the staff kit. Solar delivery also does not use it. Delivery bypasses both kits.

### What Solar actually reuses

| Area | Uses `sales/ui`? |
|---|---|
| Company dashboard, leads, quotations, customers, reports | Yes |
| WhatsApp hub, social inbox | Yes, plus bespoke panes |
| `SolarSalesBoard`, `SolarOpportunityPanel` | Partially. Tokens yes (`text-sales-*`, `bg-sales-surface`). Buttons and dialogs are local `<button>` / custom overlays. |
| `components/work-projects/*` | **No imports from `components/sales/ui`.** Raw controls, `bg-segmiq-lime` or `bg-sales-text-primary` as the primary button. |

That split is the main design-system finding.

---

## C. Navigation audit

**Verified in code.** Config: `lib/sales/navigation/company-nav-config.ts` and `lib/sales/navigation/sales-nav-config.ts`.

Solar does not have its own navigation tree. `getCompanyNavigation()` returns the trades list, then removes `projects` and `myWork` unless `solarWorkflow` is true (`SOLAR_COMPANY_NAV_IDS`). Salesperson nav does the same in `withoutSolarDelivery()`.

Trades sections are only **Company**, **Products**, and **Tools**. Real Estate has labelled groups (Main, Acquisition, Buyer sales, Agency, More tools, System) via `ReSidebarSections`. Solar does not.

### Current manager nav when Solar is on

All of these are in the Company section unless noted.

| Label | Route | Mobile slot |
|---|---|---|
| Dashboard | `/client/dashboard` | Bottom bar |
| Team | `/client/team` | Bottom bar |
| Documents | `/client/documents` | More |
| Pipeline | `/client/leads/pipeline` | Bottom bar |
| Leads | `/client/leads` | More |
| WhatsApp Sales Hub | `/client/inbox` | Bottom bar |
| Social Inbox | `/client/social-inbox` | More |
| Quotations | `/client/quotations` | More |
| Projects | `/client/projects` | More |
| My work | `/client/work` | More |
| Calendar | `/client/calendar` | More |
| Customers | `/client/customers` | More |
| Products, Inventory, Packages | `/client/products`, `/client/inventory`, `/client/packages` | More, Products section |
| Command Center, SegmiQ Agent, Reports, Billing, Settings | matching `/client/*` routes | More, Tools section |

Salesperson bottom bar is Dashboard, My Pipeline, WhatsApp, Tasks (`SALES_MOBILE_PRIMARY_IDS`). Projects and My work are in More.

### Proposed destination vs what exists

| Proposed | Status | Actual route |
|---|---|---|
| Overview | Exists, shared | `/client/dashboard`, `/sales/dashboard`. Solar adds a Projects count strip on the company dashboard only. |
| WhatsApp Sales Hub | Exists | `/client/inbox`, `/sales/inbox`. Solar intelligence rail is **salesperson only**. |
| Social Inbox | Exists, shared, no solar branch | `/client/social-inbox`, `/sales/social-inbox` |
| Solar Pipeline | Exists as a preset swap, not a new route | Same pipeline URLs render `SolarSalesBoard` when the preset is Solar. |
| Quotations | Exists | `/client/quotations`, `/sales/quotes`, workspace `/sales/quotes/[quotationId]` |
| My Work | Exists, solar-gated | `/client/work`, `/sales/work` |
| Site Visits | **No list.** Detail pages only | `/client/site-visits/[visitId]`, `/sales/site-visits/[visitId]` |
| Projects | Exists, solar-gated | `/client/projects`, `/sales/projects` |
| Installations | **No page.** A tab inside a project | `?tab=installation` on the project workspace |
| Calendar | Exists. Company calendar merges operational visits for solar trades | `/client/calendar`, `/sales/calendar` |
| Customers | Manager list exists. Salesperson list does not | `/client/customers`, `/client/contacts/[id]`. No `app/sales/customers`. |
| Installed Systems | **No staff list** | Project Assets tab; customer profile section when `solarWorkflow`; portal `/portal/assets` |
| Support & Maintenance | **No staff page** | Inbox “Transfer to Support”; portal `/portal/support` |
| Products & Inventory | Exists as three nav items | Products, Inventory, Packages |
| Reports | Exists, not solar-specific | `/client/reports`, `/sales/reports` |
| SegmiQ AI | Split across three manager tools plus sales Command | `/client/command`, `/client/agent`, `/client/ai`, `/sales/command` |
| Settings | Exists | `/client/settings`, including `/client/settings/company/sales-workflow` |

**Recommended (not a build instruction):** keep one shell and one route set. Group labels in the sidebar the way Real Estate already groups its own items. Point proposed names at the routes above. Do not add Installations, Installed Systems, or Support pages until those lists exist in the product. Until then they are filters or sections of Projects, Customers, and Inbox.

---

## D. Page inventory

Each entry: route, files, layout, hierarchy, actions, reused pieces, inconsistencies, mobile (from classes, **not tested**), navigation problems, redesign direction (**recommended**).

### D1. Company dashboard

- **Route:** `/client/dashboard` — `app/client/dashboard/page.tsx`, `components/dashboard/company/CompanyDashboard.tsx`
- **Layout:** Premium shell, focus areas, KPI grid, then a Projects strip when `data.workProjects` is present, then reports, calendar, funnel, pipeline snapshot.
- **Hierarchy:** Sales health first. Delivery is a six-count strip (Active, Scheduled, In progress, Awaiting customer, On hold, Completed this month) with “View projects”.
- **Actions:** Navigate to projects. No next delivery action on the card.
- **Reuse:** Dashboard cards and shell. The Projects strip uses legacy `--border`, `--surface-card`, `--text-primary` (lines 81–102), not `sales-*`.
- **Problem:** The server already computes visits today, overdue work, deposits, stock, QA, commissioning, and handover (`app/client/projects/page.tsx`) and the dashboard never shows them.
- **Mobile:** Counts wrap `grid-cols-2`. **Not tested.**
- **Recommended:** One solar overview that answers “what needs attention” across sales and delivery, using `SolarStat` only if it is a thin wrapper over the existing metric card.

### D2. Sales dashboard

- **Route:** `/sales/dashboard` — `app/sales/dashboard/page.tsx`, `SalesDashboardMain`
- **Solar branch:** None found comparable to the company Projects strip.
- **Problem:** A salesperson’s solar day (visits, quotes, follow-ups, assigned projects) is split across Dashboard, Tasks, Pipeline, and My work.
- **Recommended:** Keep the sales dashboard. Add today’s solar work only from data `MyWorkClient` and the solar board already load.

### D3. Solar pipeline

- **Routes:** `/client/leads/pipeline` (`app/client/leads/pipeline/page.tsx`), `/sales/pipeline` (`app/sales/pipeline/page.tsx`)
- **Component:** `components/sales/solar/SolarSalesBoard.tsx`, navigator `components/sales/solar/SolarWorkflowNavigator.tsx`
- **When it appears:** Preset `SOLAR_INSTALLATION`. Otherwise the general `CompanyPipelinePage` / `DealsBoard`, or Real Estate board.
- **Layout:** Optional heading “Solar Sales”, stage navigator, team metrics (manager only), filters (manager only), then one column per `SOLAR_SALES_STAGES` (10 stages, 260px each, horizontal scroll).
- **Hierarchy:** Stage, customer name, requirement, quote, one text action. Lost is danger-coloured. Won has a lime dot.
- **Actions:** Drag between stages (disabled under 768px). Primary text button via `runPrimary`. Dialogs: Schedule site visit, Mark lost, Mark deal won, then `CreateFromDealDialog`.
- **Reuse:** Shell and tokens. Not `Button`, `Badge`, or `PremiumSheet`.
- **Inconsistencies:** Page title “Solar Sales” vs nav label “Pipeline” / “My Pipeline”. Navigator short labels (“Site Visit”, “Assessment”) differ from column labels (“Site Visit Required”, “Site Visit Completed”) in `SolarWorkflowNavigator.tsx` vs `SOLAR_SALES_STAGE_LABEL`. Progress steps in `labels.ts` collapse those pairs again.
- **Mobile (code):** `useMediaQuery("(max-width: 767px)")` switches to a single column and a stage `<select>` style navigator. Drag is off. **768px and up still render all ten columns in a horizontal scroller**, including tablet widths that already use the mobile app chrome (under 1100px). **Not tested.**
- **Workflow bug, verified in code:** `runPrimary` for “Schedule site visit” calls `move(card, "SITE_VISIT_REQUIRED")` and does not open `ScheduleDialog` (`SolarSalesBoard.tsx` around the `runPrimary` branch). The scheduler is a separate control.
- **Recommended:** Keep the board on desktop for active selling stages. Do not make ten equal columns the only view. Pair it with a list for Quote Sent, Negotiation, Won, and Lost. Open the scheduler from the primary action.

### D4. WhatsApp Sales Hub and Solar opportunity

- **Routes:** `/client/inbox`, `/sales/inbox` (plus sales filters `hot-leads`, `needs-reply`, `follow-up-due`)
- **Files:** `components/inbox/TeamInbox.tsx`, `ChatThread.tsx`, `SolarOpportunityPanel.tsx`
- **Layout:** Three panes at ≥1100px (list, thread, intelligence). Compact WhatsApp mode (`useInboxCompact`, max-width 1099.98px) is one pane at a time. Intelligence opens as `intelSheetOpen`.
- **Solar branch:** `SolarOpportunityPanel` mounts only when `solarWorkflow && whatsappMode && !companyMode`. The company hub uses `CompanyConversationInsightRail` instead. A manager looking at the same conversation does not get the solar journey, visit, assessment, or quote block.
- **Panel contents (verified headings/blocks):** “Solar opportunity”, copilot, customer and stage, engagement CTA, account, requirement, still needed, solar journey, visit, assessment, quote, existing system, context, ownership. Actions include claim, schedule, quotation builder (`max-w-4xl`), transfer, won, create project.
- **Laptop behaviour in code:** between 1100px and 1279px the panel is `position: fixed` at `min(390px, 94vw)` on the right. **Not tested.**
- **Recommended:** Same operational rail for manager and salesperson, with manager-only assignment. Do not add a second inbox.

### D5. Social Inbox

- **Routes:** `/client/social-inbox`, `/sales/social-inbox`
- **Solar branch:** None found.
- **Recommended:** Leave it shared. Deep-link a social lead into the same solar opportunity once a lead exists. Do not design a solar-specific social inbox.

### D6. Leads and deals

- **Routes:** `/client/leads`, `/sales/leads`, `/client/deals/[dealId]`, `/sales/deals/[dealId]`
- **Files:** `CompanyLeadsPage`, `SalesLeadsClient`, `DealWorkspaceClient`, `DealDetailDrawer` (general trades board)
- **Solar:** The selling surface for solar is the board and the opportunity panel, not these pages. Deal workspace remains the record. `DealDetailDrawer` is the general-trades pattern (400px right drawer, mobile bottom sheet) and is not what the solar board opens.
- **Recommended:** From a solar card, open one detail drawer with the same facts as `SolarOpportunityPanel`, and keep the full deal page for long editing.

### D7. Quotations

- **Routes:** `/client/quotations`, `/client/quote-settings`, `/sales/quotes`, `/sales/quotes/[quotationId]`
- **Files:** `CompanyQuotationsTable.tsx`, `CompanyQuotationDetailPanel.tsx`, `SalesQuotesClient.tsx`, `QuotationWorkspace.tsx`, `CreateQuoteDialog.tsx`, `components/leads/QuotationBuilder.tsx`, solar template `components/sales/quotes/workspace/SolarTemplateFieldsPanel.tsx`
- **Layout:** Company table is a real `DataTable` (`min-w-[980px]`, mobile list below `lg`). Sales quotes use a table on `md+` and cards below. Workspace is a document editor with local `max-w-md` modals. Line items sit in a `min-w-[720px]` table.
- **Solar entry points:** board and opportunity panel open the builder or `/sales/quotes`.
- **Inconsistency:** `CreateQuoteDialog` is a hand-rolled `fixed inset-0` overlay, not `PremiumSheet`. Company detail is a right panel plus nested PremiumSheets.
- **Recommended:** Keep the workspace. Standardise the create/send/approve overlays on PremiumSheet. Do not turn quotes into cards.

### D8. Tasks and follow-ups

- **Route:** `/sales/tasks`. `/sales/followups` redirects there.
- **File:** `components/sales/tasks/SalesTasksClient.tsx`
- **Layout:** Table hidden below the `layout` breakpoint, with a mobile layout in the same file. **Not tested.**
- **Gap:** No `/client/tasks`. Project tasks are a different list inside the project. My work shows assigned project tasks, not sales follow-ups.
- **Recommended:** One “today” list can deep-link to both. Do not merge the data models in the UI redesign.

### D9. My work

- **Routes:** `/client/work`, `/sales/work` — redirect to dashboard if the company is not solar.
- **Files:** `app/client/work/page.tsx`, `app/sales/work/page.tsx`, `components/work-projects/MyWorkClient.tsx`
- **Layout:** Three groups, Today / Upcoming / Overdue. Each row is a two-column link: time, then visit type or task title, then project number and site.
- **Actions:** Open the visit assessment or the project. No complete, reschedule, or navigate action on the row.
- **Empty:** Plain sentences (“Nothing scheduled today.”). Not `EmptyState`.
- **Mobile:** The 7.5rem time column will crush on 360px. **Not tested.**
- **Navigation:** Buried in More on both bottom bars, so the field home is not on the thumb bar.
- **Scope:** Only project visits and project tasks from `listMyWork`. Pre-sale site visits are not in this list.
- **Recommended:** This is the technician and salesperson day screen. Keep the list. Add the pre-sale visit and the single next action. Put it on the mobile primary bar for solar accounts.

### D10. Pre-sale site visit and assessment

- **Routes:** `/client/site-visits/[visitId]`, `/sales/site-visits/[visitId]`. No index route.
- **Also:** `/client/projects/[projectId]/visits/[visitId]` and the sales equivalent, for delivery visits.
- **Component:** `components/work-projects/AssessmentForm.tsx`
- **Layout:** Back link, “Record the site”, horizontal section nav on small screens (`overflow-x-auto`) and a left nav from `lg`. Sections: Site, Power, Loads, Roof, Equipment, Photos, Outcome. Sticky footer: Save draft, Continue, and on Outcome “Complete assessment”.
- **After complete:** A separate “Move to Ready to Schedule” button posts project status `READY_TO_SCHEDULE` (`AssessmentForm.tsx`). `lib/work-projects/field-rules.ts` then flags projects still sitting in Site Assessment. The UI asks the user to record a transition the assessment completion already implies.
- **Mobile:** Section chips scroll sideways. Sticky footer is the right pattern. Keyboard behaviour **not tested**.
- **Recommended:** Keep this form. It is the strongest field screen in the delivery layer. Add a visit list that links here. Remove the extra status button once completion is allowed to advance the project (logic change, out of this audit — flag only).

### D11. Projects list

- **Routes:** `/client/projects` (managers; salespeople redirected to `/sales/projects`), `/sales/projects`
- **File:** `components/work-projects/ProjectListClient.tsx`
- **Shell copy:** “Projects” / “Track delivery after a deal is won.” The list then repeats “Delivery work after a deal is won…”
- **Layout:** Focus counts (Active, Scheduled, In progress, Need attention, Completed), a procurement text list, a six-column filter form that requires a Filter submit, then a divided list (not a table). Row links to the workspace. Two columns from `md`.
- **Create:** “New project” opens `ManualProjectDialog` (`max-w-lg`, bottom sheet on small screens, no sticky footer). Won deals use `CreateFromDealDialog`.
- **Unused data, verified:** `operations` includes visits today, overdue visits, overdue tasks, deposits, stock, installations today, in progress, QA, commissioning, handover, blocked, and ready to complete. The component renders **only** `operations.procurement`. The rest is fetched and discarded.
- **Empty:** “No delivery projects yet.” Custom, not shared `EmptyState`.
- **Recommended:** Keep the list, not a table. Surface the operations counts that are already loaded. Make filters apply as they change, using the existing filter field styles.

### D12. Project workspace

- **Routes:** `/client/projects/[projectId]`, `/sales/projects/[projectId]`
- **File:** `components/work-projects/ProjectWorkspaceClient.tsx`
- **Shell heading:** `workspaceTitle` is the project number and `workspaceDescription` is the title (`app/client/projects/[projectId]/page.tsx`).
- **In-page heading:** another project number, an `h1` of the customer name, the title again at 1.25rem, then the status at 1.5rem. Duplicate headings are verified.
- **Then:** site, owner, value, target; `DeliveryMilestones` from `ops-ui.tsx`; a section switch: Overview, Work, Commercial, Delivery, Assets, Files, History.
- **Second level:** Work splits into Tasks and Visits. Commercial splits into Payments and Equipment. Delivery is the Installation tab. Query `?tab=` selects the inner tab.
- **Overview:** Next, Attention (max 4), Readiness, upcoming visit, commercial summary, field summary, team, inherited pre-sale assessment, solar summary, then editable requirements, notes, and five dates. The sidebar is Status, portal access (managers), insight, Ask SegmiQ, cancellation reason, priority, **workflow** (can be switched to General Trades), owner, next step, sales links, and add note.
- **Actions:** Most are unlabeled selects that save on change. There is no single primary “do the next step” button on the header. Next step is also a free-text field, separate from the derived readiness sentence.
- **Mobile:** Sidebar stacks under the main column below `lg`. Section switch and sub-tabs are another horizontal row. Page is long. **Not tested.** No sticky action bar.
- **Recommended:** One header (customer, site, status, next action). Keep milestones. Demote workflow, priority, and notes. Make the next readiness item the primary button.

### D13. Commercial, equipment, installation, QA, commissioning, handover, assets

All inside the workspace. Files: `ProjectCommercialPanels.tsx`, `ProjectInstallationPanels.tsx`, `ProjectFieldPanels.tsx`.

| Concern | Where it lives | Presentation |
|---|---|---|
| Payments | Commercial → Payments | Milestone list, “Record payment”, history, confirm inline |
| Equipment | Commercial → Equipment | Reservation list, “Reserve available equipment”, procurement |
| Installation | Delivery section, six steps: Preparation, Equipment, Installation, QA, Commissioning, Handover | `SectionSwitch` again, so the user has navigated section → tab → step |
| QA | Step 3, `canManage` only | Solar checklist `SOLAR_QA_CHECKS` when workflow is solar |
| Commissioning | Step 4, managers | Pass / “Commissioning failed” |
| Handover | Step 5, managers | Checklist, acknowledgement, “Complete handover”, then “Complete project” |
| Assets | Assets section | `ProjectAssetsPanel` in the same file |
| Warranties | Not a registry | Fields on commissioning/handover and portal asset copy |

Primary buttons in this file mix lime (`bg-segmiq-lime`) and near-black (`bg-sales-text-primary`) for actions of similar weight (Schedule vs Issue vs Start work vs Pass).

QA, commissioning, and handover are hidden from users without `canManage`. Salespeople on `/sales/projects/[id]` get `canManage` only when their account role is manager or super admin (`app/sales/projects/[projectId]/page.tsx`). A field member cannot complete QA in this UI.

**Recommended:** Keep the rules. Present preparation through handover as one progress track with the current step open, not a third tab bar. Keep payments and equipment as lists.

### D14. Customers

- **Routes:** `/client/customers`, `/client/contacts/[id]`
- **Files:** `CompanyCustomersTableCard.tsx` (`DataTable`, mobile list below `lg`, table `min-w-[940px]`), `CompanyCustomerDetailPanel.tsx`
- **Solar branch:** When `solarWorkflow`, the detail panel loads projects and installed systems for that contact and lists them. Systems are not linked to a company-wide asset register.
- **Salesperson:** No customers route.
- **Recommended:** Keep the customer table. On solar companies, add project and system status to the row or the existing detail panel. Do not build a second customer product.

### D15. Calendar, reports, AI, settings

| Surface | Route | Solar note |
|---|---|---|
| Calendar | `/client/calendar`, `/sales/calendar` | Company calendar merges `listOperationalCalendar` visits and project starts for solar trades. |
| Reports | `/client/reports`, `/sales/reports` | Shared. No solar delivery report page. Team solar board has five local metrics. |
| Command | `/client/command`, `/sales/command` | Shared agent workspace. |
| Agent | `/client/agent` | Activity log. Nav label “SegmiQ Agent”. |
| Intelligence | `/client/ai` | `IntelligenceHome` / Ask SegmiQ. |
| Settings | `/client/settings/[[...slug]]` | `SalesWorkflowSettings` at company sales-workflow. This is where the preset is chosen. It is not applied automatically. |
| Quote settings | `/client/quote-settings` | Linked from the Quotations nav match, easy to miss as its own destination. |

**Recommended:** Do not add a solar AI page. Teach the existing command surface the solar questions. Keep workflow settings where they are.

### D16. Customer portal (separate from staff)

- **Files:** `app/portal/**`, `components/portal/PortalFrame.tsx`
- **Nav:** Home, Projects, System, Files, Support. Fixed bottom bar, `max-w-lg`, mobile-first. Uses `sales-*` tokens and lime for the active tab border.
- **Pages:** project timeline with installation, commissioning, handover, payments, quotation link, asset links, WhatsApp; asset detail; documents; support and upgrade requests.
- **Staff gap:** The customer can see “My system” and Support. Staff cannot open the same lists.
- **Visual:** Calmer and more consistent than the staff delivery pages, because it is one small frame. It does not use `sales/ui` Button either.
- **Not tested** in a browser.
- **Recommended:** Leave the portal frame. When staff asset and support views are designed, reuse its information hierarchy (system, warranty, documents, ask for help) rather than inventing a CRM table for homeowners.

---

## E. Modal and drawer inventory

There is no “More info” control in solar, work-projects, inbox, or quotations. Nothing named More Info was found. Detail is either a page, a rail, or a custom dialog.

### Overlay families (verified)

| Family | Used by | Width / mobile | Problem |
|---|---|---|---|
| `PremiumSheet` | Transfer, create deal, tasks, filters, lead add, deal editor, confirmations, company quote sub-actions | 420–680px; bottom sheet under `sm`; sticky footer if `footer` is set | Good default. Underused by Solar. |
| Hand-built solar dialogs | `ScheduleDialog`, `LostDialog`, `WonDialog` in `SolarSalesBoard.tsx`; matching dialogs in `SolarOpportunityPanel.tsx` | `max-w-md`, `rounded-t-[16px]`, `max-h-[92vh] overflow-y-auto`, action inside the scroller | No sticky footer, no shared focus trap, duplicated twice (board and inbox). |
| `CreateFromDealDialog`, `ManualProjectDialog` | Won-deal handoff, project list | `max-w-lg`, same bottom-sheet classes, whole panel scrolls | Same. Can open after Won dialog (stacked flow). |
| `CreateQuoteDialog` | Quotes | `max-w-2xl`, custom fixed overlay, z-index 60 | Third modal implementation. |
| `QuotationBuilder` overlay | Solar opportunity panel | `max-w-4xl`, z-index around 70, on top of the rail | Nested overlay on a pane that is already a sheet on tablet/mobile. |
| `QuotationWorkspace` local `Modal()` | Send, history, approval, line items | `max-w-md` | Fourth implementation. |
| `DealDetailDrawer` | General trades board, not solar board | Desktop 400px without backdrop; mobile full-width bottom sheet | Right pattern for a deal preview. Solar does not use it. |
| `CompanyQuotationDetailPanel` | Manager quotes | Right panel or mobile `max-h-[88dvh]`, nested PremiumSheet | Appropriate for a wide table. |
| Inbox intel sheet | `TeamInbox` `intelSheetOpen` | Pane swap under 1100px | Appropriate. Solar panel content is long for a sheet. |
| `AssetDrawer` | Composer | Anchored popover, max about 52vh | Correct for “send a file”. |
| Assessment, project, visit | Separate pages | — | Correct. These are too long for dialogs. |
| Company “More” | `CompanyBottomNav.tsx` | Hand-rolled bottom sheet | Appropriate for nav. Not shared with feature dialogs. |

### Choice check

| Intent | Current | Fit |
|---|---|---|
| Schedule visit | Small custom modal, and only after a stage move on the board | Modal is right. The extra stage click is not. |
| Mark won / lost | Small custom modal | Right size. Won should not ask for a value the quote already has, unless the user is overriding it. |
| Create project from deal | Medium custom modal with deal preview | Right. Should be PremiumSheet so the footer stays visible. |
| Edit assessment | Page | Right. |
| View quote | Navigate or large builder overlay | Page or large sheet is right. A generic row popup would be wrong. |
| Project details | Full page | Right. A drawer cannot hold payments, equipment, and handover. |
| Installation details | Tab, not an overlay | Right as a page region. Wrong as a third navigator. |
| Filter projects | Inline form, submit button | A popover or the existing filter bar is enough. A modal is unnecessary. |
| Confirm payment / QA | Inline buttons, no `ConfirmDialog` | Destructive or irreversible steps (fail commissioning, complete project, cancel) should use the existing confirm dialog. |

**Not tested:** scroll locking, focus return, mobile keyboard covering the bottom action, and nested dialog dismissal.

**Recommended shared piece:** one `PremiumSheet` wrapper for schedule, lost, won, and create-project. Do not add `SolarModal` as a new primitive.

---

## F. Table and list inventory

| Data | Component | Keep as | What is wrong |
|---|---|---|---|
| Company leads | `CompanyLeadsTableCard` / sales `SalesLeadsClient` | Table + `DataTableMobileList` | Solar stage is not the lead table’s stage language. |
| General pipeline | `CompanyPipelineTableCard` | Table on manager list view | Hidden when solar preset replaces the page with the board. |
| Solar pipeline | `SolarSalesBoard` | Board for active stages; list for terminal stages | Ten columns. No row menu. Primary action is a text link, not a button. |
| Company quotations | `CompanyQuotationsTable` | Table | 980px min width. Mobile list exists in code. **Not tested.** |
| Sales quotations | `SalesQuotesClient` | Table desktop, cards under `md` | Different component from the company table. |
| Site visits | No list | Operational list grouped by day | Missing. |
| Projects | `ProjectListClient` `<ul>` | List, not a table | Counts ignore the operations payload. No status badge component. |
| Payments, equipment | Panels inside the project | Lists | Fine. Not `DataTable`. |
| Inventory / products | Company catalog `DataTable`; some raw `min-w-[640px]` tables | Table | Horizontal scroll on phones for the raw tables. |
| Installations | No list | Schedule or list filtered from projects | Counts are computed and not shown. |
| Assets | Per project and per customer | List grouped by system | No company register. |
| Customers | `CompanyCustomersTableCard` | Table | Solar project/system status is only in the detail panel. |
| Support | Inbox cards | Conversation list | No case table, and none should be invented yet. |
| Tasks | `SalesTasksClient` | Table desktop, stacked mobile | Separate from project tasks. |
| Reports | Funnel and history `<table>` elements | Tables | Often scroll horizontally. No solar delivery report. |

Sorting, pagination, and bulk actions exist on the sales `DataTable` screens (quotes, customers, leads). They do not exist on projects, visits, or the solar board.

**Recommended:** Do not convert quotations, customers, products, or inventory into cards. Do not convert projects, my work, visits, or installation steps into wide tables.

---

## G. Button and action audit

**Verified in code.**

The design-system primary button is lime ink-on-brand, 40–44px tall, with hover, active, focus, and loading (`components/sales/ui/Button.tsx`). Solar delivery never uses it.

Observed delivery primaries:

- Lime fill, dark text: `bg-segmiq-lime` on New project, Complete assessment, Continue, Add task, Schedule visit, Record payment, Reserve, Issue, Start work, Pass, Complete commissioning, Complete handover, Complete project, Create project.
- Near-black fill, white text: `bg-sales-text-primary` on solar dialogs (Schedule visit, Mark lost, Mark won), Save note, status-tab selected state, and some installation schedule/create buttons in `ProjectInstallationPanels.tsx`.

Same verb “Schedule” is lime in `ProjectFieldPanels.tsx` and black in `SolarSalesBoard.tsx` / the installation panel. Heights are consistently `min-h-11` (good). Radius mixes `rounded-sales-md` and `rounded-[10px]`. Icons are rare. Loading is a label change (“Scheduling…”) or `disabled:opacity-50`, not the Button spinner.

Destructive actions (Mark lost, Commissioning failed, cancel project) are either a black primary or a bordered button, not `danger`.

Duplicate or unnecessary actions:

| Action | Why it slows the user |
|---|---|
| Board primary “Schedule site visit” | Moves the stage to Site Visit Required and does not open the scheduler. |
| Inbox schedule dialog | When stage is Qualified, posts `SITE_VISIT_REQUIRED` before the visit API (`SolarOpportunityPanel.tsx` `ScheduleVisitDialog`). |
| Drag a card to a derived stage | `derive.ts` already computes Quote Sent, Site Visit Completed, Proposal Prepared, Won, and Lost from quotes, visits, and deals. The only persisted commercial intents are `SITE_VISIT_REQUIRED` and `NEGOTIATING` (`types.ts`). Dragging other columns asks the user to record a fact the system derives. Failed moves surface as an error. |
| Won value field | Prefilled from the quote, still required as a manual confirm. |
| “Move to Ready to Schedule” | Extra click after “Complete assessment”. |
| Project status `<select>` | Lists every legal transition beside a milestone track that already explains the state. |
| Free-text “Next step” | Sits next to a derived `commercial.readiness.nextStep`. |
| Workflow `<select>` on a solar project | Lets a user flip a solar job to General Trades from the overview sidebar. |
| “Complete project” after handover | A second completion control. May be legally required by `canComplete`; the UI does not explain the blocker inline before the click. |

Permission visibility is mostly server-side (`canManage`, `canCreate`, route redirects). The UI hides some blocks with `canManage` and leaves others (status, priority, workflow, notes) editable for salespeople. That mismatch should be checked before any visual pass changes what is shown. This audit did not change permissions.

---

## H. Role-specific UI

### Implemented account roles

`types/index.ts`: `SUPER_ADMIN` | `CLIENT_MANAGER` | `SALESPERSON`.

**`TECHNICAL_TEAM` is not implemented.** No matches in TypeScript, TSX, SQL, or Markdown.

Work-project membership roles do exist (`lib/work-projects/constants.ts`): Owner, Project manager, Sales coordinator, Engineer, Technician, Installer, Field agent, Member. `WORK_PROJECT_FIELD_ROLES` is Engineer, Technician, Installer, Field agent. These are assignment labels on a project. They are not login roles. A person with only a field membership still needs a `SALESPERSON` or `CLIENT_MANAGER` account to open the app.

`also_sells` lets a manager act as a salesperson (`lib/auth/sales-capabilities.ts`). It is not a technician mode.

### What each implemented role sees

| Role | Solar UI that exists |
|---|---|
| Manager (`CLIENT_MANAGER`, `SUPER_ADMIN`) | Full company nav, team solar board, all projects, create project, `canManage` on the client project page, portal access panel, QA and handover steps. Company inbox **without** the solar opportunity panel. |
| Salesperson | Own solar board, WhatsApp with solar opportunity panel, own quotations, `/sales/projects` limited by `lib/work-projects/access.ts` (owner, deal owner, or member), `/sales/work` for assigned project tasks and visits. `canManage` is false unless the account is actually a manager. No customers list. No QA/handover controls. |
| Technician | **No dedicated experience.** The closest screen is My work, and only if they have a salesperson login and are assigned. Pre-sale visits are not in My work. Assessment edit is allowed for assignee, creator, or manager (`loadSalesSiteVisit` in the solar workflow service). |

### Recommended experience, without new roles

Do not add a role in the redesign. If a later project adds a field login, the UI to aim at is already My work + assessment + installation step, not the manager sidebar.

- **Manager:** company overview of sales blockers and delivery blockers; team board; project list with the operations counts already computed; approvals (quote, payment, QA) where `canManage` is true.
- **Salesperson:** today’s follow-ups, WhatsApp, own pipeline, quotes, and read-only visibility of the customer’s project.
- **Technical team (proposed only):** My work, assigned pre-sale and delivery visits, assessment, installation checklist, calendar. Not company settings, billing, or other people’s pipeline.

---

## I. Mobile responsiveness

**Not tested** at 1440, 1280, 768, 390, or 360. Findings below are from breakpoints in source. A later visual pass has to render them.

| Width | What the code will do |
|---|---|
| 1440 | Sidebar 228px. Solar board still horizontal-scrolls because ten columns × 260px exceed the canvas. Inbox is three panes. Project overview is two columns from `lg` (1024px). |
| 1280 | Same, with a tighter inbox. Solar opportunity panel is a fixed 390px drawer between 1100 and 1279px, overlapping the thread. |
| 768 | App chrome is already mobile (breakpoint is 1100). Solar board is **not** compact (compact is max 767px), so a tablet gets the phone top/bottom bars **and** a 2600px kanban. Project filters become two columns. Assessment nav is still horizontal until `lg`. |
| 390 / 360 | Solar board is one stage. Inbox is one pane; intelligence is a sheet. Project list is one column. My work keeps a 7.5rem time column. Assessment footer is two equal buttons. Portal is designed for this width (`max-w-lg`). Bottom nav consumes thumb space; delivery pages have no sticky primary action above it. |

WhatsApp three-pane behaviour is real on desktop and intentionally collapsed below 1100px. That part of the shell is in better shape than the solar board.

Project workspace will scroll for a long time on a phone: header facts, milestones, section switch, sub-tabs, then the whole overview form. Status and the next action sit in the sidebar, which stacks at the bottom.

---

## J. Visual consistency issues

### Systemic

1. **Two button languages** inside one shell: `sales/ui` Button vs raw lime/black buttons in `components/work-projects` and `components/sales/solar`.
2. **Four modal implementations** (PremiumSheet, solar dialogs, quote dialogs, quotation workspace modal).
3. **Status colour is not one badge.** Solar columns use text colour and a single dot. Project status is a 1.5rem heading. Customers and quotes use `Badge`. Delivery lists use plain text.
4. **Page headings repeat.** Shell title plus in-page title on projects. “Delivery work after a deal is won” appears in the shell description and the list lede.
5. **Token drift.** Company dashboard Projects strip uses `--border` / `--surface-card` / `--text-*`. Delivery uses `sales-*`. Portal uses `sales-*` with its own spacing.
6. **Section chrome.** `SectionSwitch` in `ops-ui.tsx` is a third tab style (text, underline/lime) beside sales `Tabs` and the workspace’s black pill sub-tabs.
7. **Terminology:** Pipeline vs Solar Sales; My work vs My Work; Site Visit vs Assessment vs Site Visit Required; Quality Check vs QA; System (portal) vs Assets vs Installed systems.

### Page-specific

- Solar board metrics use a local `Metric` instead of the dashboard KPI card.
- Project filters are native `<select>` elements with a submit button, unlike DataTable toolbars.
- Installation steps repeat Equipment, which is also a Commercial tab.
- Overview sidebar is a stack of equal-weight form fields, so cancellation sits next to the next action.
- Very small type (11–13px) is the shell’s label scale and is appropriate for labels. It is too small for the only explanation of a blocker, which several attention lines are.

---

## K. Workflow friction

The product questions from the brief, and where the UI fails them:

| Question | Where it works | Where it breaks |
|---|---|---|
| What needs my attention? | Solar board team metrics; project focus “Need attention”; My work Overdue | Dashboard Projects strip is counts, not blockers. Project operations payload is unused. Company inbox has no solar rail. |
| What is happening with this customer? | Opportunity panel; customer detail projects and systems | Salesperson has no customer page. Manager inbox hides the solar panel. |
| What is blocking progress? | Project overview Attention and Readiness | Buried under duplicate headings and a long form. QA blockers are manager-only and inside step 3 of Delivery. |
| What should happen next? | Derived readiness sentence; card primary action; engagement CTA | Contradicted by a free-text next step, a status dropdown, and a stage drag that may not persist. |
| Can I do it here? | Assessment form, payment record, installation actions | Schedule on the board does not schedule. Site visits have no list. Installations have no schedule page. Support has no staff queue. |

Highest-friction paths:

1. Qualify → schedule a visit (extra stage click, then a dialog, and no visit list to return to).
2. Complete assessment → move status by hand.
3. Win the deal → confirm value → create project in a second dialog.
4. Run installation day → open project → Delivery → the right step → hope `canManage` is true.
5. Look up an installed system later → open the customer, or remember the project. There is no system list.

---

## L. Existing components worth keeping

Do not rewrite these to make Solar look new.

- `CompanyWorkspaceShell`, `SalesAppShell`, sidebar, mobile top bar, bottom nav, theme toggle, toasts.
- `components/sales/ui` Button, Badge, Card, DataTable, Form, PremiumSheet, ConfirmDialog, EmptyState, Toast.
- `SolarSalesBoard` card content (customer, requirement, quote, next action) and `SolarWorkflowNavigator` stage counts.
- `SolarOpportunityPanel` section model (journey, visit, assessment, quote, still needed).
- `AssessmentForm` section structure and sticky save/complete bar.
- `DeliveryMilestones` and readiness rows in the project overview.
- `MyWorkClient` day grouping.
- `ProjectListClient` as a list, including the focus counts.
- Portal frame and its five destinations.
- Real Estate patterns to learn from: grouped sidebar (`ReSidebarSections`), sheet placement (`ReSheet`), mobile title in the app header (`RePageHeader`). Do not import Real Estate pages into Solar.

---

## M. Proposed shared design foundation

Conceptual names from the brief, mapped to what already exists.

| Concept | Decision |
|---|---|
| `SolarPageHeader` | **Extend** `CompanyDashboardHeader` / `SalesPageHeader`. One title, one description, one primary action. Stop rendering a second h1 in the page body. |
| `SolarSection` | **Reuse** sales `FormSection` / `Card`. Keep `ops-ui` `SectionSwitch` only if it is restyled to sales `Tabs`. |
| `SolarStat` | **Reuse** the dashboard metric pattern. Do not add a new stat component until the dashboard and the solar board share one. |
| `SolarStatusBadge` | **Extend** `Badge` with solar stage and work-project status maps. One colour per state, from `--sales-success/warning/danger/info/brand`. |
| `SolarDataTable` | **Do not create.** Use `DataTable`. |
| `SolarMobileList` | **Reuse** `DataTableMobileList` for tables. Keep hand-built lists for projects, my work, and visits. |
| `SolarActionMenu` | **Reuse** `DropdownMenu`. Projects do not have row menus today; add one only for secondary actions. |
| `SolarDetailDrawer` | **Reuse** PremiumSheet or the `DealDetailDrawer` mobile/desktop behaviour for opportunity preview. Not for the project workspace. |
| `SolarModal` | **Do not create.** Route schedule, won, lost, and create-project through `PremiumSheet`. |
| `SolarFormSection` | **Reuse** `Form` + `Field`. Point the assessment and project forms at it. |
| `SolarEmptyState` | **Reuse** `EmptyState`. |
| `SolarActivityTimeline` | **New, thin.** Activity tab and opportunity context are custom lists. One timeline row component is justified. |
| `SolarWorkflowProgress` | **Extend** `DeliveryMilestones` and the solar journey in the opportunity panel so sales and delivery use the same track component with different steps. |
| `SolarNextAction` | **New, thin.** One block: sentence, reason, button. Used on the board card, opportunity panel, project header, and my work row. |
| `SolarFilterPanel` | **Reuse** DataTable toolbar / PremiumSheet filters. |
| `SolarConfirmationDialog` | **Reuse** `ConfirmDialog`. |

Build order for the foundation: status badge and next-action block first, then PremiumSheet adoption, then page header. Everything else is reuse.

---

## N. Redesign priority matrix

### P0 — Critical usability and workflow

- Board “Schedule site visit” must open the scheduler. (Behaviour change; design it now, implement with the workflow owner.)
- Show the operations counts already loaded on the projects page (visits, stock, QA, commissioning, handover).
- Give managers the solar opportunity context on `/client/inbox`, or an explicit handoff into it.
- Put My work and Projects where a solar user can reach them on a phone (bottom bar or the first More group).
- Collapse the solar board to one stage below the shell breakpoint (1100px), not only below 768px.
- One primary button style on delivery screens, using `sales/ui` Button.
- Remove duplicate project titles and make the derived next step the header action.

### P1 — Major hierarchy and consistency

- Replace hand-built schedule/won/lost/create dialogs with PremiumSheet.
- One status badge for solar stages and project statuses.
- Project workspace: header, milestones, current step. Move workflow, priority, notes, and cancellation down.
- Installation as one progress track instead of section → tab → six steps.
- Assessment: keep the form; add a visit list route only if product agrees. Until then, link visits from My work and the board.
- Customer panel: project and installed system are already there; make them visible without a scavenger hunt.
- Company dashboard: replace the legacy-token Projects strip with attention, not six more totals.

### P2 — Polish

- Align navigator short labels with column labels.
- Empty states through `EmptyState`.
- Icon and loading consistency.
- Reports that mention solar stages, after the operational screens are coherent.
- Portal visual alignment with staff badges, without turning the portal into the staff shell.

---

## O. Recommended redesign order

Phases are UI only. They assume the current APIs and permission checks stay.

1. **Foundation pass.** Adopt Button, Badge, PremiumSheet, EmptyState, and the page header on solar board dialogs and `components/work-projects` without moving routes.
2. **Solar selling.** Pipeline board (mobile breakpoint, schedule action, stage labels) and both inboxes’ opportunity rail.
3. **Day of work.** My work, visit assessment, calendar entries that already exist. Mobile primary nav for solar.
4. **Project workspace.** Header, milestones, next action, then commercial and installation track. Surface the unused operations summary on the list.
5. **Customer and after-sales visibility.** Extend the customer detail that already loads projects and assets. Do not create Support or Installed Systems routes until there is a staff data API for them. Portal stays as its own frame.
6. **Overview and reports.** Dashboard attention and any solar report, after the list data is visible.

Each phase should be checked at 1440, 1280, 768, 390, and 360 before the next phase starts. This audit did not do that.

---

## P. Visual evidence

**No screenshots were captured. No viewport was rendered. No control was clicked in a browser.**

| Page | Viewports requested | State | Result |
|---|---|---|---|
| Dashboard | 1440, 1280, 768, 390, 360 | Default | **Not tested** |
| Solar pipeline | same | Board, stage select, schedule dialog, won dialog | **Not tested** |
| WhatsApp hub | same | Thread, solar rail, intel sheet | **Not tested** |
| Social inbox | same | — | **Not tested** |
| Leads, deal, quotations, quote builder | same | More/menus/filters/create | **Not tested** |
| My work, site visit, assessment | same | Form, sticky footer, keyboard | **Not tested** |
| Projects list and workspace | same | Filters, create, installation steps | **Not tested** |
| Customers, calendar, reports, command, settings | same | — | **Not tested** |
| Portal | same | Project, system, support | **Not tested** |

A follow-up session with a solar test company (`sales_workflow_preset = SOLAR_INSTALLATION`) should capture those states before implementation. Code inspection cannot confirm overflow, contrast, or keyboard coverage.

---

## Q. Implementation risks

- **Derived stages.** Changing drag or button labels without reading `lib/sales/solar-workflow/derive.ts` and `transitions.ts` will desync the board from the truth. UI copy can be clearer; stage ids should stay.
- **Shared CRM components.** `DataTable`, `PremiumSheet`, and `Button` are used across Real Estate and trades. Restyle them only with the existing tokens. Do not fork them for Solar.
- **`components/work-projects` is also the general-trades project UI** (`GENERAL_TRADES` and `SOLAR_INSTALLATION`). A solar-only visual fork inside these files will break the other workflow. Theme by workflow key, or keep the foundation generic.
- **Permissions.** `canManage`, route redirects, and RLS are the access model. Hiding a control is not the same as allowing the API call. QA and handover are manager-gated on purpose.
- **Company isolation.** Lists are already scoped by `clientId` in the loaders. A new “installed systems” query must stay on that client.
- **Unfinished surfaces.** Site visit index, installation index, warranty register, and staff support queue do not exist. Linking nav items at them would 404.
- **Dual inbox.** Fixing only the salesperson rail leaves managers blind. Fixing both means sharing `SolarOpportunityPanel` without giving managers salesperson-only mutations.
- **Assessment completion vs project status.** Removing “Move to Ready to Schedule” is a logic change. The UI audit only flags the extra click.
- **Portal.** Staff and portal must not share a layout. They can share status labels.
- **`field-app/`.** Out of scope. Different tokens, different product (photo capture).

---

## R. Final recommendation

Make Solar feel like one SegmiQ product by pulling delivery onto the sales design system and organising the nav around the work, not by drawing a new visual language.

Keep the shell, the tokens, the tables, the sheets, and the portal. Keep the solar board and the assessment form as the two screens that already understand the job. Rebuild their chrome so a primary action is always the lime button, a status is always a badge, and a dialog is always PremiumSheet.

Organise the sidebar into Overview, Sales, Field and delivery, Customers, and Business, using routes that exist. Leave Installations, Installed Systems, and Support as views inside Projects, Customers, and Inbox until those products exist.

Give each role one daily question and one place to answer it:

- Manager: which sales and which jobs are blocked, on the dashboard and the project list.
- Salesperson: who to talk to and whether the quote or the visit is next, on WhatsApp and the board.
- Field staff: what visit or install is today, on My work and the assessment. That screen can be designed now against the salesperson account. Do not pretend a technical-team role exists.

The measure of the redesign is not a new set of cards. It is whether a salesperson can schedule the visit from the card, a technician can finish the assessment without a second status update, and a manager can see QA and handover without opening every project.
