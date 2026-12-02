# SegmiQ Sales — Salesperson Navigation Inventory and General Dashboard Audit

Audit 02 of the Android ("SegmiQ Sales", Kotlin/Compose) preparation series.
Audit date: 2026-10-29. Read-only. No code, config, database or environment was changed.

---

## 1. Scope

- **Part A — Navigation inventory.** Every surface a salesperson can reach in the web app: desktop sidebar (including conditional variants for Real Estate, Solar installation workflow and Solo mode), mobile bottom navigation and "More"/"Menu" sheet, top header (search, notifications, theme, quick actions, profile menu), floating controls, modal/bottom-sheet flows, list-to-detail pages, hidden routes reachable only by URL, and redirect-only routes. Every `page.tsx` under `app/sales/**` (44 files) plus `app/solo/**` (3 files).
- **Part B — General (trades) sales dashboard deep audit.** `/sales/dashboard` for a non-Real-Estate company: every rendered widget, its data source, calculation, interactions, states and readiness, plus dashboard components that exist but are not rendered. The Real Estate dashboard branch (`AgentDailyWorkspace`) is only cross-referenced; it belongs to the real-estate audit.
- Out of scope: manager (`/client/**`) and platform (`/dashboard/**`) portals, except where a salesperson link points into them.

## 2. Method

1. **Static code inspection** of pages, shells, navigation config, loaders, API routes, and middleware. Every file/line reference below was read during this audit. Where a behaviour was not traced to the end it is marked **not confirmed**.
2. **One runtime observation (provided, not re-run by this audit).** On 2026-10-29 a SALESPERSON test account logged in on localhost and landed on `/sales/dashboard` (h1 "Your sales today"). Desktop rendered: Sales Copilot daily workspace (featured card + 2 secondary cards, "View all Tasks 34", "Recent updates"); 3 primary KPI cards (New enquiries 1, Active deals 5, Follow-ups due 3 with "3 overdue"); secondary KPI strip (Pipeline value $9,850, Deals won 0, Response time 3h 6m); Pipeline snapshot (Qualified / Scoping / Proposal sent / Negotiating); Lead → Deal funnel; My activity today; Source mix; Recent activity. Sidebar: Dashboard, My Pipeline, WhatsApp Sales Hub (badge 79), Social Inbox, Leads, Quotations, Calendar, Tasks, Command, Reports, Won & Lost, Goals, then Tools: Toolbox, Help & Support. Mobile (390 px): bottom nav Dashboard, Pipeline, WhatsApp, Tasks, More, plus a floating "Messages" widget. Nav hrefs in DOM: `/sales/dashboard`, `/sales/pipeline`, `/sales/inbox`, `/sales/social-inbox`, `/sales/leads`, `/sales/quotes`, `/sales/calendar`, `/sales/tasks`, `/sales/command`, `/sales/reports`, `/sales/won-lost`, `/sales/goals`, `/sales/toolbox`, `/sales/training`.
   Everything else in this report is **Runtime verification: Not performed**.

## 3. Status and priority legend

| Status | Meaning |
|---|---|
| Integrated | UI is wired to real APIs/loaders that read/write the database |
| Backend only | Backend exists, no salesperson UI uses it |
| UI only | UI exists, no backend behaviour behind it |
| Partial | Works, but with gaps, misleading controls, or inconsistent data |
| Placeholder/hardcoded | Static or fake values |
| Broken | Link/flow fails for a salesperson |
| Not found | Expected feature absent |

| Android priority | Meaning |
|---|---|
| Critical | Needed for a usable first release |
| High | Needed soon after first release |
| Medium | Valuable, can follow |
| Low | Optional / web-only acceptable |

---

# Part A — Navigation inventory

## A1. Access gating that applies to every `/sales/*` page

| Layer | Rule | Evidence |
|---|---|---|
| Middleware | `/sales*` allowed only for `SALESPERSON`, or `CLIENT_MANAGER` with `alsoSells`; others redirected to their home | `middleware.ts` lines 337–341 |
| Middleware | Solo-mode users hitting `/sales/dashboard` are redirected to `/solo/dashboard` | `middleware.ts` lines 342–344 |
| Middleware | `/solo*` allowed only for `SALESPERSON` in `clientMode === "solo"` | `middleware.ts` lines 332–335 |
| Middleware | `/client*` is blocked for SALESPERSON (redirect home) — matters for salesperson links that point into `/client/...` | `middleware.ts` lines 322–331 |
| Middleware | Suspended CRM subscription → `/sales/blocked` (or `/solo/blocked`) | `middleware.ts` lines 351–362 |
| Page | Nearly every page re-checks `canActAsSalesperson(session)` and redirects to `/login` | e.g. `app/sales/dashboard/page.tsx` lines 14–18; definition `lib/auth/sales-capabilities.ts` lines 30–34 |
| Industry | Root layout reads `clients.business_type` and `clients.sales_workflow_preset` and provides `CompanyWorkspaceProvider` (drives nav variants) | `app/sales/layout.tsx` lines 9–33 |
| Real Estate pages | Redirect to `/sales/dashboard` when `shouldRedirectFromRealEstateRoute(business_type)` (i.e. not real estate) | e.g. `app/sales/buyers/page.tsx` line 19; `lib/real-estate/gating.ts` lines 5–7 |
| Solar pages | Redirect to `/sales/dashboard` unless `companyUsesSolarWorkflow(clientId)` (`sales_workflow_preset === "SOLAR_INSTALLATION"`) | e.g. `app/sales/projects/page.tsx` line 18; `lib/sales/solar-workflow/service.ts` lines 142–145 |
| API | Sales APIs use `requireSalesActorFromRequest` → `getAuthFromRequest` (cookie first, then Bearer JWT for mobile) + MFA enforcement | `lib/api-guards.ts` lines 179–200; `lib/auth/getAuthFromRequest.ts` lines 4–14 |

## A2. Desktop sidebar (`components/sales/navigation/SalesSidebar.tsx`)

Config source: `lib/sales/navigation/sales-nav-config.ts` (`SALES_NAVIGATION` lines 132–282, `resolveSalesNavItems` lines 377–532). The sidebar renders groups from `salesNavSectionOrder` (lines 367–375) and appends a hardcoded **Help & Support → `/sales/training`** link after the last group (general: `SalesSidebar.tsx` lines 214–243; Real Estate: lines 160–185). The bottom of the desktop sidebar holds the **Important Messages** trigger (lines 250–254).

### A2.1 General trades (default; matches the runtime observation)

`withoutSolarDelivery` removes Projects and My work when the solar preset is off (`sales-nav-config.ts` lines 302–305). Sections: `["sales", "tools"]` (line 374).

| Section | Label | Href | Badge |
|---|---|---|---|
| Sales | Dashboard | `/sales/dashboard` (solo: `/solo/dashboard`, lines 382–388) | — |
| Sales | My Pipeline | `/sales/pipeline` (also active on `/sales/deals/*`, lines 151–152) | — |
| Sales | WhatsApp Sales Hub | `/sales/inbox` | `whatsapp` |
| Sales | Social Inbox | `/sales/social-inbox` | — |
| Sales | Leads | `/sales/leads` (also active on `/sales/call-now`) | — |
| Sales | Quotations | `/sales/quotes` | — |
| Sales | Calendar | `/sales/calendar` | — |
| Sales | Tasks | `/sales/tasks` (also active on `/sales/followups`) | `tasks` |
| Sales | Command | `/sales/command` | — |
| Sales | Reports | `/sales/reports` | — |
| Sales | Won & Lost | `/sales/won-lost` | — |
| Sales | Goals | `/sales/goals` | — |
| Tools | Toolbox | `/sales/toolbox` | — |
| Tools (appended) | Help & Support | `/sales/training` | — |

### A2.2 Solar installation workflow (`sales_workflow_preset = SOLAR_INSTALLATION`, not Real Estate)

`applySolarSalesNavigation` (lines 352–365) reorders and regroups using `SOLAR_SALES_ITEM_ORDER` (317–333) and `SOLAR_SALES_PLACEMENT` (335–350). Sections: Overview, Sales, Field & delivery, Intelligence, Tools (308–314).

| Section | Items (label → href) |
|---|---|
| Overview | Dashboard |
| Sales | WhatsApp Sales Hub, **Solar Pipeline** (`/sales/pipeline`, relabelled line 338), Social Inbox, Leads, Quotations, Tasks, Won & Lost |
| Field & delivery | **My work** (`/sales/work`), **Projects** (`/sales/projects`), Calendar |
| Intelligence | Command, Reports |
| Tools | Goals, Toolbox, + Help & Support |

### A2.3 Real Estate (`business_type` is real estate)

`resolveSalesNavItems` lines 394–532: Quotations, Projects and My work are removed (509–510); Leads becomes **Inquiries** and is followed by buyer, acquisition and agency items (511–521); sections and labels from `REAL_ESTATE_AGENT_SECTIONS` (534–559) and `REAL_ESTATE_AGENT_LABELS` (561–565). Rendered through `ReSidebarSections` with collapsible groups (`SalesSidebar.tsx` lines 140–159).

| Section | Items (label → href) |
|---|---|
| Main | Dashboard, **Sales Inbox** (`/sales/inbox`), **My Activities** (`/sales/tasks`) |
| Property acquisition | Property Opportunities (`/sales/acquisitions`), Property Owners (`/sales/owners`), Inspections (`/sales/inspections`), Mandates (`/sales/mandates`) |
| Buyer & tenant sales | Buyers & Tenants (`/sales/buyers`), Introductions (`/sales/buyers/introductions`), Property Matching (`/sales/matching`), Viewings (`/sales/viewings`), Offers & Deals (`/sales/offers`) |
| Agency operations | Property Listings (`/sales/listings`), My Transactions (`/sales/transactions`), My Commissions (`/sales/commissions`) |
| More tools | My Pipeline, Social Inbox, Inquiries (`/sales/leads`), Calendar, Command, Reports, Won & Lost, Goals |
| System | Toolbox, + Help & Support |

### A2.4 Solo mode

Same items as the company's variant; only the Dashboard href becomes `/solo/dashboard` (`resolveSalesNavItems` lines 382–388; logo link `SalesSidebar.tsx` line 63). Other items stay on `/sales/*`.

### A2.5 Role / assignment-mode conditions

- **Role:** no nav item is hidden by role. `CLIENT_MANAGER` with `alsoSells` sees the same sales nav. Role only changes link targets inside some components (e.g. notification links, `components/NotificationBell.tsx` lines 117–165).
- **Assignment mode** (`clients.assignment_mode`: direct/pool/round_robin) does **not** change navigation. It is passed to `AddToHubSheet` (`SalesAppShell.tsx` lines 220–221) where it only sets the initial radio state; assignment fields are sent only in manager mode (`components/sales/AddToHubSheet.tsx` lines 104–106, 217–220).

### A2.6 Sidebar extras

- Collapse/expand toggle (`SalesSidebar.tsx` lines 117–137), persisted in `localStorage` under `segmiq-sales-sidebar-collapsed` (`sales-nav-config.ts` line 92; `lib/sales/navigation/use-sales-sidebar-collapsed.ts` lines 16, 27). Client-only preference.
- A mobile **drawer** mode with a profile link exists (`SalesSidebar.tsx` lines 256–272, 289–301) but `SalesAppShell` never passes `mobileOpen` (`SalesAppShell.tsx` lines 285–294) → **dead code** on the current shell.

## A3. Mobile navigation (below the `layout` breakpoint)

### A3.1 Bottom nav (`components/sales/navigation/SalesBottomNav.tsx`)

| Variant | Slots (label → href) | Evidence |
|---|---|---|
| General / Solar | Dashboard, Pipeline, WhatsApp (emphasised icon), Tasks, **More** (button) | `SALES_MOBILE_PRIMARY_IDS` `sales-nav-config.ts` line 284; render `SalesBottomNav.tsx` lines 86–161 |
| Real Estate | Home (Dashboard), Inbox (`/sales/inbox`), **Properties** (`/sales/listings`), Activities (`/sales/tasks`), **Menu** (button) | `sales-nav-config.ts` lines 290–292, 476–478, 561–565; `SalesBottomNav.tsx` line 160 |

Badges: WhatsApp and Tasks slots show `whatsappBadge` / `tasksBadge` capped at "99+" (`SalesBottomNav.tsx` lines 75–78, 112–119). The More button emits a training event `MOBILE_MORE_OPENED` (lines 140–145).

### A3.2 More sheet (`components/sales/navigation/SalesMoreSheet.tsx`)

| Variant | Content | Evidence |
|---|---|---|
| General | "Quick actions" button; **Sales**: Social Inbox, Leads, Quotations, Calendar, Command, Reports, Won & Lost, Goals; **Tools**: Toolbox, **Training** (`/sales/training`); **Account**: My profile (`/sales/profile`) | lines 140–218 (training link 178–188, profile 207–214) |
| Solar | Quick actions; groups Field & delivery, Sales, Intelligence, Tools; Account: Training + My profile | lines 141–146, 195–206 |
| Real Estate | `ReMobileMenuSheet` with all non-"main" groups, plus Help & Support and My profile appended to System | lines 94–138 |

Note: the same `/sales/training` destination is labelled "Help & Support" (desktop sidebar), "Training" (More sheet, profile menu `helpLabel` default `SalesProfileMenu.tsx` line 52) and "SegmiQ Academy" (page title, `app/sales/training/page.tsx` line 32).

### A3.3 Mobile quick actions sheet (`SalesMobileQuickActionsSheet`, `SalesMoreSheet.tsx` lines 221–278; wired in `SalesAppShell.tsx` lines 358–369)

| Action | What it actually does | Status |
|---|---|---|
| Add lead / Add inquiry | Opens the shell's `AddToHubSheet` → `POST /api/contacts` (`AddToHubSheet.tsx` line 221) | Integrated |
| Log call | If the page passed `onLogCall` (dashboard does: `SalesDashboard.tsx` line 96) opens `QuickLogSheet`; otherwise **just navigates to `/sales/leads`** (`SalesAppShell.tsx` lines 362–365) | Partial (misleading on non-dashboard pages) |
| Create quote | Navigates to `/sales/quotes` (or `/sales/listings` for RE); does **not** open a create dialog (`SalesAppShell.tsx` line 366) | Partial (label overpromises) |
| Schedule follow-up | Navigates to `/sales/calendar` (line 367) | Partial (navigation only) |

Note: the shell's add sheet is created with `addHubSheetProps(assignmentMode)` without the `realEstate` option (`SalesAppShell.tsx` line 221), so on Real Estate the mobile "Add inquiry" opens the trades source list; the desktop dashboard path passes `realEstate` (`SalesDashboard.tsx` line 65). Not confirmed at runtime.

### A3.4 Mobile top bar (`components/sales/navigation/SalesMobileTopBar.tsx`)

Wordmark → dashboard (lines 39–53); Real Estate replaces it with `ReMobileHeaderTitle` plus extra links My profile / Help & Support (lines 57–66). Right side: demo chip (guest only), **GlobalSearch** icon, **NotificationBell**, theme toggle (hidden for RE, line 79), **SalesProfileMenu** (lines 71–86).

### A3.5 Floating controls

| Control | Where | Behaviour | Evidence |
|---|---|---|---|
| Important Messages "Messages" pill | Mobile only (`floating` → `layout:hidden`), hidden when keyboard open | Opens bottom sheet; feed `GET /api/important-messages`, read `POST /api/important-messages/read`; polls every 90 s only while open | `SalesAppShell.tsx` line 346; `components/important-messages/ImportantMessagesDock.tsx` lines 69–103, 113–143, 156–214 |
| `SalesLogFab` "Log call" floating button | **Not rendered anywhere** (only its hook `useSalesLogSheet` is used) | — | `components/sales/SalesLogFab.tsx` lines 9–44; no `<SalesLogFab` usage found |

## A4. Header chrome (desktop)

Rendered by `SalesPageHeader` actions (`SalesAppShell.tsx` lines 234–258) or, on the dashboard, by `DashboardHeader` (`components/dashboard/sales/DashboardHeader.tsx` lines 47–77). All desktop actions are `hidden layout:flex` → desktop only.

| Element | Backend | Notes |
|---|---|---|
| GlobalSearch (field or icon; Ctrl/Cmd+K) | `GET /api/search?q=` (`components/shell/GlobalSearch.tsx` lines 39–44, 75). For sales-scoped users the route filters `leads` by `client_id` and `assigned_to_id = me`, links to `/sales/leads?lead=` (`app/api/search/route.ts` lines 61–90) | Integrated. Leads only for a salesperson |
| NotificationBell | `GET /api/notifications?limit=15` on open; `POST /api/notifications/mark-read` (`components/NotificationBell.tsx` lines 69–115). Unread count is server-rendered initially (dashboard query `notifications` `read=false`, `app/sales/dashboard/page.tsx` lines 35–39). No polling or realtime found | Integrated, not live-updating |
| Theme toggle | Client-only (`CrmThemeProvider`, local storage via `readStoredCrmTheme`) — `components/sales/navigation/SalesThemeToggle.tsx` lines 21–29; `components/CrmThemeProvider.tsx` lines 45–60 | UI only (by design) |
| Quick actions dropdown | `SalesQuickActions` (`SalesAppShell.tsx` lines 94–151) → `SalesHeaderQuickActions` (desktop only, `SalesHeaderQuickActions.tsx` line 33). Items: Add lead/inquiry (sheet), Log call (only if page passes `onLogCall`), Open Sales Hub → `/sales/inbox`, View quotations → `/sales/quotes` (RE: View listings), View calendar → `/sales/calendar` | Integrated (2 actions) + navigation |
| Profile menu | `SalesProfileMenu.tsx` lines 170–210: My profile → `/sales/profile`; **Account & security → also `/sales/profile`** (duplicate target, line 174); Availability Available/Away/Busy (`GET /api/users/me/presence`, `setAvailabilityOverride`, lines 71–113); Training → `/sales/training`; Exit impersonation; Sign out (`secureSignOut`) | Integrated; "Account & security" is a duplicate link |
| Presence heartbeat | `PresenceHeartbeat` mounted in every shell (`SalesAppShell.tsx` line 282) | Integrated (details not traced) |
| Guided course layer | `GuidedCourseMount` wraps every shell (`SalesAppShell.tsx` lines 383–385) | Integrated (not traced) |

## A5. Modal / bottom-sheet flows reachable from navigation or the dashboard

| Flow | Component | Backend | Evidence |
|---|---|---|---|
| Add lead / customer / walk-in | `AddToHubSheet` | `GET /api/contacts/lookup?phone=` (duplicate check), `POST /api/contacts` (409 duplicate handling) | `components/sales/AddToHubSheet.tsx` lines 119–136, 155–251 |
| Log call / WhatsApp log | `QuickLogSheet` → `LogCallForm` | `POST /api/leads/{id}/log-call`, plus `GET /api/leads/{id}`, `/call-logs`, optional `send-asset`, listings `send-match` | `components/sales/SalesLogFab.tsx` lines 46–75; `components/leads/LogCallForm.tsx` lines 251, 304, 397–418, 509 |
| Copilot task drawer | `TaskDetailDrawer` | Approve / dismiss / snooze / retry / complete / choose → `POST /api/sales/copilot/work-items/{itemId}` | `components/sales/tasks/TaskDetailDrawer.tsx` lines 11, 134–192, 253; `app/api/sales/copilot/work-items/[itemId]/route.ts` lines 15–20, 24–60 |
| Manual task complete / reschedule | Inline in dashboard workspace | `PATCH /api/leads/{leadId}` with `follow_up_date: null` or a date | `components/dashboard/sales/SalesCopilotDailyWorkspace.tsx` lines 296–341, 475–500 |
| Important Messages panel/sheet | `ImportantMessagesPanel` (desktop ≥1100 px) / `ImportantMessagesSheet` (mobile) | see A3.5 | `ImportantMessagesDock.tsx` lines 150–151, 330–394 |
| More sheet / Quick actions sheet | `SalesMoreSheet`, `SalesMobileQuickActionsSheet` | navigation only | A3.2–A3.3 |
| Lead detail panel | `LeadDetailPanel` (used inside Leads, Quotes, Won & Lost lists) | lead APIs (not traced here) | `app/sales/leads/LeadDetailPanel.tsx`; usages `SalesLeadsClient.tsx` line 902, `SalesQuotesClient.tsx` line 896, `WonLostClient.tsx` line 702 |

## A6. Route inventory (every `page.tsx` under `app/sales` and `app/solo`)

Abbreviations: "shell" = `loadSalesShellProps` + `SalesAppShell`; "CAS" = `canActAsSalesperson` check; RE = Real Estate; "RE-gate" = `shouldRedirectFromRealEstateRoute`; "Solar-gate" = `companyUsesSolarWorkflow`.

### A6.1 Core sales routes (General, and present for all industries unless noted)

| Page name (displayed) | Route | Industry | Purpose | Main components | Backend | Permissions / gating | Status | Android priority |
|---|---|---|---|---|---|---|---|---|
| Dashboard / "Your sales today" | `/sales/dashboard` | All (RE branch differs) | Daily workspace + KPIs | `SalesDashboard`, `SalesCopilotDailyWorkspace`, cards (Part B) | `getSalesDashboardData` (server), `GET /api/sales/dashboard/workspace`; full payload also at `GET /api/sales/dashboard` | CAS (`page.tsx` 14–18); solo redirected to `/solo/dashboard` by middleware | Integrated (with data-consistency issues, see Part B) | Critical |
| My Pipeline (Solar: Solar Pipeline; RE: My pipeline of inquiries) | `/sales/pipeline` | All, 3 branches | Deal board by stage | `PipelinePageShell` + `DealsBoard` (general), `SolarSalesBoard`, `RealEstatePipelineBoard` | Server: `deals` (owner = me), `quotations`, `leads` (`page.tsx` 168–191); writes `PATCH /api/deals/{id}` (`DealsBoard.tsx` 337, 404); Solar `GET/POST /api/sales/solar-workflow`; RE `getRealEstatePipelineData` | CAS (line 57) | Integrated | Critical |
| Deal workspace | `/sales/deals/[dealId]` | All | Single deal: details, quotes, timeline, close won/lost (`?close=won/lost`) | `DealWorkspaceClient` | Server: `deals`, `leads`, `quotations`, `getDealTimeline`; client `PATCH /api/deals/{id}`, `POST /api/quotations/{id}/revise` (`DealWorkspaceClient.tsx` 255, 283) | CAS + owner check; non-owner → 404 unless same-company manager (`page.tsx` 47–51) | Integrated; "Open customer" link Broken (F20) | Critical |
| WhatsApp Sales Hub (RE: Sales Inbox) | `/sales/inbox` | All | WhatsApp conversations, chat, intelligence rail | `WhatsAppSalesHubShell`, `TeamInbox`, `ChatThread`, rails | `GET /api/inbox/conversations`, `/api/inbox/conversations/{id}/messages`, `/status`, `/transfer-support`, `/api/leads/{id}/claim`, `/api/sales/daily-plan`, `/api/whatsapp/connection`, etc. (`TeamInbox.tsx` 119–270; `ChatThread.tsx` 272–803) | CAS + clientId required (`SalesInboxPageView.tsx` 51–52) | Integrated | Critical |
| WhatsApp Sales Hub — Hot leads filter | `/sales/inbox/hot-leads` | All | Same hub, `initialFilter="hot"` | `SalesInboxPageView` | as above | as above | Integrated (hidden route) | Low (filter) |
| — Needs reply filter | `/sales/inbox/needs-reply` | All | `initialFilter="awaiting_reply"`; linked from daily-plan items (`daily-plan-service.ts` line 1027) | same | same | same | Integrated (hidden route) | Low (filter) |
| — Follow-up due filter | `/sales/inbox/follow-up-due` | All | `initialFilter="follow_up_due"` | same | same | same | Integrated (hidden route) | Low (filter) |
| Social Inbox | `/sales/social-inbox` | All | Facebook/Instagram social conversations | `SocialInboxSalesHost` (demo: `DemoSocialPreview`) | `/api/social-inbox/workspace`, `/sync`, `/conversations/{id}`, `/actions`, `/reply` (`useSocialInboxSession.ts` 124–449) | CAS + clientId (`page.tsx` 32–33). **`channelsHref="/client/settings/integrations/channels"`** (line 62) — blocked for SALESPERSON by middleware | Integrated; channels link Broken for SALESPERSON | Medium |
| Leads (RE: Inquiries) | `/sales/leads` | All | Leads directory, lead detail panel | `SalesLeadsClient`, `LeadDetailPanel` | `GET /api/sales/leads` → `fetchSalespersonLeadsDirectory` (`SalesLeadsClient.tsx` 221; `app/api/sales/leads/route.ts` 3) | CAS; reads `clients.assignment_mode` (lines 48–57) | Integrated | Critical |
| Quotations | `/sales/quotes` | General/Solar (removed from RE nav) | Quote list and actions | `SalesQuotesClient`, `CreateQuoteDialog`, `LeadDetailPanel` | `GET /api/sales/quotes`; `/api/quotations/{id}` (PATCH), `/pdf`, `/duplicate`, `/revise`; create `POST /api/leads/{id}/quotations` (`SalesQuotesClient.tsx` 203–367; `CreateQuoteDialog.tsx` 67–155) | CAS | Integrated | High |
| Quotation workspace | `/sales/quotes/[quotationId]` | General/Solar | Edit / send / PDF / approval | `QuotationWorkspace` | `loadQuotationWorkspace` (server) + `/api/quotations/{id}/workspace`, `/send`, `/pdf`, `/request-approval`, catalog/inventory APIs (`QuotationWorkspace.tsx` 215–3473) | CAS + `canManageQuotation`; 404 or redirect to list (`page.tsx` 39–43) | Integrated | High |
| Calendar | `/sales/calendar` | All | Follow-ups and deal next actions on a calendar | `PipelinePageShell` + `SalesCalendarPage`, `AddEventSheet`, `EditEventSheet` | Server: `leads.follow_up_date`, `deals.next_action_at`, `quotations`, `contacts` (`page.tsx` 93–117, 178–190); writes `PATCH /api/deals/{id}` / `PATCH /api/leads/{id}` (`AddEventSheet.tsx` 136, 165). No separate events/meetings table found | CAS | Integrated (derived calendar) | High |
| Tasks (RE: My Activities) | `/sales/tasks` | All | Follow-ups + Copilot work items | `SalesTasksClient`, `AddTaskSheet`, `TaskDetailDrawer` | `GET /api/sales/tasks?view=` → `fetchSalespersonTasks` (tasks = `leads` with `follow_up_date` + `sales_copilot_work_items`, `sales-tasks-data.ts` 244–313); writes `PATCH /api/leads/{id}`, copilot work-item POST (`SalesTasksClient.tsx` 259–465) | CAS | Integrated | Critical |
| Command / "Sales Command Center" | `/sales/command` | All | Natural-language assistant | `SalesCommandWorkspace`, `TodaysFocusPanel` | `GET/POST /api/agent/sales/command`; `/api/sales/attention/*` (`SalesCommandWorkspace.tsx` 208–333; `TodaysFocusPanel.tsx` 44–142) | CAS | Integrated (AI behaviour not verified) | Medium |
| Reports | `/sales/reports` | All | Personal performance reports | `SalesReportsClient` | `GET /api/sales/reports` → `sales-reports-data` (`SalesReportsClient.tsx` 109) | CAS | Integrated | Medium |
| Won & Lost | `/sales/won-lost` | All | Closed deal review | `WonLostClient`, `LeadDetailPanel` | `GET /api/sales/won-lost` → `lib/sales/outcomes` (`WonLostClient.tsx` 180) | CAS | Integrated | Medium |
| Goals / "My goal" | `/sales/goals` | All | Targets, progress, execution settings | `SalesGoalsClient`, `GoalsIntelligenceSection`, `SetGoalDialog` | `GET/POST /api/sales/goals`, `PATCH /api/sales/goals/{id}`, `/api/sales/daily-plan`, `/api/sales/execution-settings`; tables `sales_goals`, `sales_execution_settings` (`sales-goals-data.ts` 171–480; `daily-plan-service.ts` 169–268). `SetGoalDialog` also calls `/api/client/team/goals` (lines 73, 97) — manager path, branch condition not traced | CAS | Integrated | Medium |
| Toolbox | `/sales/toolbox` | All | Tool launcher (lead capture, quick replies, drafts, Event Capture) | `SalesToolboxClient`, `ToolboxHeaderSearch` | `GET /api/sales/app/leads`, `/api/sales/tasks?view=mine`, `/api/inbox/quick-replies`, `/api/sales/quotes?status=draft` (`SalesToolboxClient.tsx` 230–233); pushes `/sales/event-capture` (line 327) | CAS | Integrated | Low |
| Help & Support / Training / "SegmiQ Academy" | `/sales/training` | All | Guided training courses | `TrainingPageClient`, `CourseLayer` | `/api/sales/guided-learning` (via `lib/sales/training/progress-client.ts`, not traced) | Session + CAS (`page.tsx` 14–16) | Integrated (not traced in depth) | Low |
| My profile | `/sales/profile` | All | Personal details, password, avatar, MFA enrolment landing | `SalesProfileClient` | `GET/PATCH /api/users/me`, `/api/users/me/password`, `/api/users/me/avatar` (`SalesProfileClient.tsx` 80–216) | Session + CAS; MFA-enrolment landing for SALESPERSON (`middleware.ts` 283–284, 426, 433) | Integrated | High |
| Event Capture | `/sales/event-capture` | All | Walk-in / event lead capture | `EventCaptureClient` | `GET/POST /api/events/capture` (`EventCaptureClient.tsx` 113, 203) | CAS + clientId | Integrated; reachable only from Toolbox | Low |
| Recover | `/sales/recover` | All | Slipped leads to re-engage | `RecoverClient` | `fetchSalespersonDashboardData` (legacy loader) | CAS (uses `getServerSession`, not `getOperationalSession`) | Integrated; **orphan** from sales nav (only linked from Solo `PriorityLanes`, `components/sales/PriorityLanes.tsx` line 19) | Low |
| Account suspended | `/sales/blocked` | All | Lock screen when CRM subscription suspended | static page + `SecureSignOutLink` | `subscriptions` (`product='crm'`) (`page.tsx` 17–26) | Reached by middleware redirect; page itself checks CAS (line 14) | Integrated (system screen) | Medium (Android needs equivalent state) |
| (legacy) Call now | `/sales/call-now` | All | **Redirect-only** → `/sales/leads?…` | — | — | — | Redirect | Low |
| (legacy) Follow-ups | `/sales/followups` | All | **Redirect-only** → `/sales/tasks?…` | — | — | — | Redirect | Low |

### A6.2 Solar installation workflow routes (`SOLAR_INSTALLATION` preset only)

| Page name | Route | Industry | Purpose | Main components | Backend | Gating | Status | Android priority |
|---|---|---|---|---|---|---|---|---|
| My work | `/sales/work` | Solar | Visits and tasks assigned to me | `MyWorkClient` | `listMyWork(tradesProjectActor())` | CAS + Solar-gate (`page.tsx` 18–19) | Integrated | Medium |
| Projects | `/sales/projects` | Solar | Delivery projects on my deals | `ProjectListClient` (create only for CLIENT_MANAGER/SUPER_ADMIN, `page.tsx` line 39) | `loadProjectList`, `companyOwners` | CAS + Solar-gate | Integrated | Medium |
| Project workspace | `/sales/projects/[projectId]` | Solar | Overview / Visits / Tasks / Payments / Equipment / Installation / Assets tabs | `ProjectWorkspaceClient` | `loadProjectOrNotFound`, `loadProjectField`, `loadProjectCommercial`, `loadProjectInstallation`; client `/api/work-projects/{id}/tasks`, `/visits`, `/members` (`ProjectFieldPanels.tsx` 68–374) | CAS + Solar-gate | Integrated | Medium |
| Site assessment (project visit) | `/sales/projects/[projectId]/visits/[visitId]` | Solar | Assessment form for a project visit | `AssessmentForm` | `loadProjectField`, `documentsEnabledFor` | CAS + Solar-gate; missing visit → redirect to project (line 29) | Integrated | Medium |
| Site visit (pre-sale) | `/sales/site-visits/[visitId]` | Solar | Pre-sale site assessment | `AssessmentForm` | `loadSalesSiteVisit`; saves `/api/sales/site-visits/{id}/assessment`, `/photos` (`page.tsx` 14–36) | Session + Solar-gate only — **no CAS check** (line 12; middleware still restricts `/sales*`); renders **without `SalesAppShell`** (only the pass-through `SalesLayout`, `components/layouts/SalesLayout.tsx` 7–19) → no sidebar/bottom nav | Partial | Medium |

### A6.3 Real Estate routes (detail deferred to the real-estate audit)

All use `getServerSession` + CAS + clientId + RE-gate (redirect `/sales/dashboard` for non-RE) and render inside `SalesAppShell`.

| Page name | Route | Main component | Backend (examples confirmed) | Status | Android priority |
|---|---|---|---|---|---|
| Property Opportunities | `/sales/acquisitions` | `AcquisitionWorkspace` | `/api/clients/{clientId}/acquisitions`, `/overview`, `/{id}/actions` (`AcquisitionWorkspace.tsx` 101–183) | Integrated | High (RE) |
| Opportunity detail | `/sales/acquisitions/[opportunityId]` | `AcquisitionDetail` | `/api/clients/{clientId}/acquisitions/{id}`, `/actions` (`AcquisitionDetail.tsx` 92–109) | Integrated | High (RE) |
| Property Owners | `/sales/owners` | `OwnerList` | not traced | Integrated (not traced) | Medium (RE) |
| Inspections | `/sales/inspections` | `InspectionList` | not traced | Integrated (not traced) | Medium (RE) |
| Mandates | `/sales/mandates` | `MandateList` | not traced | Integrated (not traced) | Medium (RE) |
| Buyers & Tenants | `/sales/buyers` | `BuyerSalesWorkspace` | not traced | Integrated (not traced) | High (RE) |
| Buyer search detail | `/sales/buyers/[searchId]` | `BuyerSearchDetail` | not traced | Integrated (not traced) | High (RE) |
| Introductions | `/sales/buyers/introductions` | `IntroductionQueue` | not traced; notification deep link `?open=` (`NotificationBell.tsx` 157–160) | Integrated (not traced) | Medium (RE) |
| Property Matching | `/sales/matching` | `MatchingWorkspace` | not traced | Integrated (not traced) | Medium (RE) |
| Viewings | `/sales/viewings` | `SalesViewingsList` | not traced | Integrated (not traced) | High (RE) |
| Offers & Deals | `/sales/offers` | `OffersWorkspace` (`variant="agent"`, `complianceHref={null}`) | `/api/clients/{clientId}/offers` (`OffersWorkspace.tsx` 132) | Integrated | High (RE) |
| Property Listings | `/sales/listings` | `ListingsManager` (`canApprove={false}`) | `/api/clients/{clientId}/listings`, `/users`, `/developments`, `/listings/register` (`ListingsManager.tsx` 217–251) | Integrated | High (RE) |
| My Transactions | `/sales/transactions` | `TransactionsWorkspace` (`variant="agent"`) | not traced | Integrated (not traced) | Medium (RE) |
| My Commissions | `/sales/commissions` | `CommissionsWorkspace` | not traced | Integrated (not traced) | Medium (RE) |

### A6.4 Solo mode routes

| Page name | Route | Purpose | Main components | Backend | Gating | Status | Android priority |
|---|---|---|---|---|---|---|---|
| Solo Dashboard ("Good day, …") | `/solo/dashboard` | Owner-operator dashboard (different from sales dashboard) | `SoloDashboardMain` (`PriorityLanes`, `PulseBar`, log sheet) + billing alert banner | `fetchSoloDashboardData`, `getClientBillingData` (`app/solo/dashboard/page.tsx` 26–30) | SALESPERSON + `clientMode==="solo"` + clientId (line 22) | Integrated | Medium |
| Billing | `/solo/billing` | Subscription / invoices | `ClientBillingView` | `getClientBillingData` | SALESPERSON + solo (lines 13–14) | Integrated | Low |
| Blocked | `/solo/blocked` | Suspended lock screen | — | — | middleware | Integrated (system) | Low |

All other solo navigation reuses `/sales/*` pages (they switch to `SoloLayout`, also a pass-through wrapper).

## A7. Orphan, hidden and redirect-only routes

| Route | How it is reached | Classification |
|---|---|---|
| `/sales/call-now` | Old links; redirects to `/sales/leads` preserving query (`app/sales/call-now/page.tsx` lines 7–24) | Redirect-only |
| `/sales/followups` | Old links; redirects to `/sales/tasks` (`app/sales/followups/page.tsx` lines 4–18) | Redirect-only |
| `/sales/recover` | Not in sales nav; linked from Solo `PriorityLanes` only | Orphan |
| `/sales/inbox/hot-leads`, `/needs-reply`, `/follow-up-due` | Direct URL; `needs-reply` from daily-plan item hrefs | Hidden filter routes |
| `/sales/event-capture` | Toolbox button only | Hidden (tool) |
| `/sales/profile` | Profile menu, More sheet, MFA enrolment redirect | Not in sidebar (by design) |
| `/sales/blocked` | Middleware redirect only | System |
| `/sales/site-visits/[visitId]` | Solar opportunity panel in the WhatsApp hub (`components/inbox/SolarOpportunityPanel.tsx` 272, 860, 890, 905) | Detail page without shell |
| `/sales/deals/[dealId]` | Pipeline cards, dashboard recent activity, social inbox `dealsBase` | Detail |
| `/sales/customers/[contactId]` | "Open customer" link in Deal workspace (`components/sales/deals/DealWorkspaceClient.tsx` lines 992–998) | **Broken** — no `app/sales/customers` page exists (glob found none; no rewrite in `next.config.mjs` lines 150–157) → 404 |
| `/upload` | Toolbox "upload_photos" action (`SalesToolboxClient.tsx` lines 335–336) | Leaves the sales app: `app/upload/page.tsx` replaces to `/cloud/dashboard/upload` (line 8); salesperson access to Cloud **not confirmed** |
| `/sales/quotes/[quotationId]` | Quote list, notifications (`NotificationBell.tsx` 120), Copilot "Review draft" (`SalesCopilotDailyWorkspace.tsx` 280–282) | Detail |
| `/sales/projects/[projectId]` (+ `/visits/[visitId]`) | Projects list (`ProjectListClient` `basePath`), My work, Solar opportunity panel (`SolarOpportunityPanel.tsx` 276, 488, 560), `SolarStageCue.tsx` 86 | Detail (Solar) |
| `/sales/buyers/[searchId]`, `/sales/acquisitions/[opportunityId]` | RE lists | Detail (RE) |

Unused navigation-related code: `SalesSidebar` drawer mode (A2.6); `SalesLogFab` component (A3.5); `app/sales/leads/SalesBoard.tsx` (no importer found); `components/dashboard/sales/SalesSidebar.tsx` (no importer found).

## A8. Badge calculation (sidebar and bottom nav)

Source counts: `fetchSalesNavBadges` (`lib/sales/nav-badges.ts` lines 24–87) — inbox counts from `fetchInboxConversations` + `countInboxFilters`; `followUpsToday` from `leads.follow_up_date` today; `callNow` from `countLaneMetrics`.

Two **different** formulas are used depending on the page:

| Pages | WhatsApp badge | Tasks badge | Evidence |
|---|---|---|---|
| Dashboard, Pipeline, Calendar, WhatsApp Hub | `hotLeads + needsReply + followUpDue` | `followUpsToday` **or** (if 0) `callNow` | `app/sales/dashboard/page.tsx` lines 48–52; `app/sales/pipeline/page.tsx` 274–278; `SalesInboxPageView.tsx` 75–79 |
| Every page using `loadSalesShellProps` (Leads, Quotes, Tasks, Command, Reports, Goals, Toolbox, Profile, RE pages, Solar pages, Solo) | `needsReply + hotLeads` (no follow-up due) | `followUpsToday + callNow` (sum) | `lib/sales/sales-shell-props.ts` lines 38–39 |

`countInboxFilters` counts each filter independently (`lib/inbox/queue-filters.ts` lines 150–152), so a conversation that is both "hot" and "awaiting reply" is counted twice in the WhatsApp badge sum. Runtime effect: the badge number changes when moving between pages, and the observed "79" may include double counts (overlap **not confirmed** at runtime).

---

# Part B — General sales dashboard deep audit (`/sales/dashboard`)

## B1. Data flow

1. **Server page** `app/sales/dashboard/page.tsx` (lines 13–67): checks session + CAS, then in parallel runs `getSalesDashboardData({userId, clientId})` and `fetchSalesNavBadges`; reads `notifications` unread count and `users.avatar_url` (lines 29–46).
2. **Server loader** `lib/sales/get-sales-dashboard-data.ts` `getSalesDashboardData` (lines 701–1156):
   - Demo tenants short-circuit to `buildDemoSalesDashboard` (lines 706–713).
   - `fetchSalespersonDashboardData(userId)` legacy lead-based loader (`lib/dashboard-data.ts` line 1074 onward; tables `leads`, `call_logs`, `lead_events`, `win_analysis`, `users`/`clients`, `lead_intelligence`, `campaign_qualifiers`).
   - Parallel queries (lines 736–804): `deals` (owner = me, limit 500), `deals` WON this month / last month, `leads` created this month, `leads` created today / yesterday (counts), `lead_events` deal events by me (limit 12), `fetchDailySalesPlan` (if clientId).
   - Then `quotations` for active deals and `leads` names (lines 814–824); response-time signals from `call_logs`, `whatsapp_messages` outbound, `lead_events` (lines 896–920).
   - Real Estate check on `clients.business_type` → `getAgentRealEstateDashboard` (lines 1120–1133).
3. **Client component** `SalesDashboardMain` → `SalesDashboard` (`components/dashboard/sales/SalesDashboard.tsx`). It renders a skeleton until mounted (lines 54–58, 80–82), so the server HTML is a skeleton and the real UI appears only after hydration.
4. **Client fetch** inside `SalesCopilotDailyWorkspace`: `GET /api/sales/dashboard/workspace?visitId=` (lines 190–213) → `loadDailyWorkspace` (`lib/sales/dashboard/load-daily-workspace.ts` lines 185–259).

Side effects on a plain dashboard load (GET):
- `fetchDailySalesPlan` (lines 488–1149 of `lib/sales/intelligence/daily-plan-service.ts`) calls `void upsertDailyFocusLog(...)` at line 1095 → writes `sales_daily_focus_log`.
- `loadDailyWorkspace` upserts `sales_dashboard_visits` (lines 89–106, 207–219).

Computed but **not rendered** by the general dashboard: `priorityEnquiries`, `priorityDeals`, `planSummary`, `focus`, `coverage`, `commercial` (loader lines 997–1080, 1114–1118; `SalesDashboard.tsx` uses only `kpis`, `pipelineSnapshot`, `funnel`, `activityToday`, `recentActivity`, `legacy`, `goal`, `hasAnyLeads/Deals`, `realEstate`, `clientId`).

## B2. Render order (general branch, `SalesDashboard.tsx` lines 126–194)

| # | Widget | Lines | Runtime observed |
|---|---|---|---|
| 1 | `DashboardHeader` (desktop toolbar: breadcrumb "Sales / Dashboard", search, bell, theme, Quick actions, profile) | 127–137 | Not described in observation |
| 2 | `SalesCopilotDailyWorkspace` ("Your sales today") | 139 | Yes |
| 3 | Empty-state panel "No enquiries or Deals yet" (only if no leads and no deals) | 141–160 | Not shown (data present) |
| 4 | Primary KPI cards (3) | 162–167 | Yes |
| 5 | Secondary KPI strip (3) | 168–174 | Yes |
| 6 | `PipelineSnapshotCard` | 177 | Yes |
| 7 | `LeadDealFunnelCard` | 182 | Yes |
| 8 | `ActivityTodayCard` | 185 | Yes |
| 9 | `SourceMixCard` | 186 | Yes |
| 10 | `RecentActivityCard` | 189 | Yes |
| 11 | `PerformanceCard` (only if a monthly target exists) | 193 | Not shown (consistent with no target) |
| — | Log-call sheet + add-lead sheet (modal) | 197–198 | — |

## B3. Widget-by-widget audit

### B3.1 Dashboard header (`DashboardHeader.tsx` lines 14–78)
- **Function:** desktop toolbar; with `toolbar` set the title "Dashboard" is not rendered as a heading (lines 49–51; `SalesPageHeader` lines 63–70). Search, NotificationBell, theme, Quick actions (Add lead → `AddToHubSheet`; Log call → `QuickLogSheet`; Open Sales Hub; View quotations; View calendar), profile menu.
- **Backend:** see A4/A5.
- **States:** n/a. **Industry:** RE hides quick actions (`showQuickActions={false}`, `SalesDashboard.tsx` line 114).
- **Mobile web:** all actions are `hidden layout:flex` (lines 55–59) → on phones these move to the mobile top bar and the More → Quick actions sheet.
- **Readiness:** Integrated.

### B3.2 Sales Copilot daily workspace (`SalesCopilotDailyWorkspace.tsx`)
- **UI location:** top of the page, greeting + h1 "Your sales today" (lines 355–360).
- **Function:** daily briefing sentence, up to 3 ranked next actions (1 featured + 2 secondary; 2 total when embedded in RE), "View all Tasks N", "Recent updates" / "While you were away" (max 3).
- **Source:** `GET /api/sales/dashboard/workspace` (`app/api/sales/dashboard/workspace/route.ts` lines 9–37; guard `requireSalesActorFromRequest`; 403 if no clientId) → `loadDailyWorkspace`:
  - Tasks from `fetchSalespersonTasks({view:"mine"})` = `leads` with `follow_up_date` (assigned to me) + `sales_copilot_work_items` (`sales-tasks-data.ts` lines 244–313).
  - Updates from `lead_events` (`MESSAGE_RECEIVED`, `LEAD_ASSIGNED`, `LEAD_REASSIGNED`, `FOLLOW_UP_SET`) and `quotation_events` (`APPROVED`, `ACCEPTED`) on leads assigned to me since the visit cursor or last 24 h (`load-daily-workspace.ts` lines 12–13, 108–183, 221).
  - Visit cursor `sales_dashboard_visits`, new visit after a 15-minute gap (`visit-cursor.ts` line 3), visit id kept in `sessionStorage` (`SalesCopilotDailyWorkspace.tsx` lines 192–205).
- **Calculation:**
  - Briefing: counts overdue / due today (client time zone) / needs review over open tasks (`daily-workspace.ts` `buildWorkspaceBriefing` lines 155–173, `briefingCopy` 87–99).
  - Ranking: bands overdue → due now → due later today → failed → passed suggestion → review blocking a promised step → due within 48 h → review → any deadline (`rankBand` lines 126–139; `rankNextActions` 141–153).
  - "View all Tasks N" = `tasks.counts.mine` = open tasks assigned to me (`sales-tasks-data.ts` line 369; `load-daily-workspace.ts` line 251). Runtime showed 34.
  - Greeting part uses the company sales time zone (`greetingPartInTimeZone`, `daily-workspace.ts` lines 27–35).
- **Interactions → backend:**
  - Primary button (label from `workspacePrimary`, lines 175–194): "Review draft" → `/sales/quotes/{linkedQuotationId}`; "Draft reply / Draft check-in" → stages text in `sessionStorage` and navigates to the WhatsApp chat or lead (`openDraft` lines 267–275; `lib/sales-copilot/draft.ts` lines 13–16); "Retry" → `POST /api/sales/copilot/work-items/{id}` `{action:"retry"}`; otherwise opens `TaskDetailDrawer`.
  - Drawer: approve / dismiss / snooze / complete / choose product → same work-item POST (`runCopilot` lines 237–264); for non-Copilot follow-ups "Complete" → `PATCH /api/leads/{leadId}` `{follow_up_date:null}` and "Reschedule" → date dialog → `PATCH /api/leads/{leadId}` `{follow_up_date}` (lines 296–341).
  - "View chat" link → `task.whatsappHref`. Update rows link to `item.href`.
  - After any change: `notifySalesWorkChanged()` window event + `router.refresh()` + reload (`lib/sales/dashboard/refresh.ts` lines 1–7).
- **States:** loading shimmer (lines 363–368); error with Retry (369–375; later errors become toasts, 196–200); "Sales Copilot is unavailable" note when copilot load failed (379–383); "No actions need you right now." (385–386); updates unavailable / empty copy (436–444).
- **Industry:** both; RE uses `embedded` variant inside `AgentDailyWorkspace` (`SalesDashboard.tsx` line 122).
- **Mobile web:** same component; drawer and reschedule dialog are bottom-aligned on small screens (line 476).
- **Readiness:** Integrated. Caveats: GET has write side effects (visit cursor); "complete" of a follow-up is lead-level (clears `follow_up_date`), there is no task entity.

### B3.3 KPI cards (primary row + secondary strip)
- **UI:** 3 primary tiles (`PRIMARY_KPI_IDS` = new-enquiries, followups, active-deals, `SalesDashboard.tsx` line 23) and a dense strip for the rest (lines 72–78, 162–175). Rendered by `KpiCard` → `KpiStat` (`components/sales/ui/DataDisplay.tsx` lines 8–69). Every tile is a link when `href` is set (lines 50–61).
- **Source / calculation** (`buildCommercialKpis` lines 138–208, post-fix lines 976–992):

| KPI | Value | Supporting / trend | Link | Calculation evidence |
|---|---|---|---|---|
| New enquiries | count of `leads` assigned to me created since **server-local** midnight, not archived | trend vs yesterday | `/sales/leads` | lines 770–776, 962; `startOfLocalDay` 106–110 |
| Active deals | `deals` owned by me in `DEAL_ACTIVE_STAGES` | "In pipeline" | `/sales/pipeline` | lines 806–809, 964 |
| Follow-ups due | (active deals whose next action is today or overdue) + `legacy.numbers.followUpToday` + `legacy.numbers.callNow` | "N overdue" alert, else "All on track" | `/sales/tasks` | lines 867–882, 186–198 |
| Pipeline value | sum over active deals of `getDealCommercialValue` (amount, or midpoint of a range; "pending" counted separately) | "+N deals awaiting estimate" or "—" when all pending | `/sales/pipeline` | lines 845–854, 976–991 |
| Deals won | `deals` stage WON with `won_at` this month; value sum of `won_value` | trend vs last month | `/sales/won-lost` | lines 747–764, 856–864, 175–186 |
| Response time | `firstQualifyingResponseMinutes` over this month's leads using call logs, outbound WhatsApp, and `CALL_LOGGED`/`MESSAGE_SENT` events; fallback legacy average | "Avg. first reply" | `/sales/reports` | lines 896–959 (helper in `lib/sales/intelligence/meaningful-activity`, not read) |

- **States:** values fall back to "—" when empty (`DataDisplay.tsx` line 20/32). No per-card loading or error state: the whole page is server-rendered; a failing deals query silently degrades to empty arrays (lines 746–763).
- **Industry:** general only (RE branch does not render these).
- **Mobile web:** `grid-cols-1 sm:grid-cols-3` → stacked on a 390 px phone (line 163).
- **Readiness:** Integrated but **Partial on consistency**:
  - "Follow-ups due" mixes deal next actions, lead follow-ups **and "call now" new leads** (line 880), so it overlaps with "New enquiries" and does not equal the Copilot briefing's follow-up counts (B3.2) shown on the same screen.
  - Day boundaries use the Node process time zone (`setHours(0,0,0,0)`, lines 106–117), while the Copilot uses the company sales time zone.

### B3.4 Pipeline snapshot (`PipelineSnapshotCard.tsx` lines 8–65)
- **Function:** one cell per active deal stage with value, deal count and "N awaiting estimate"; header "Deals only" + "View full pipeline".
- **Source/calculation:** `buildPipelineSnapshot` (loader lines 418–445) over active deals, same value rules as Pipeline value.
- **Interactions:** each cell → `/sales/pipeline?stage={STAGE}` (line 442); header link `/sales/pipeline`. Navigation only.
- **States:** no explicit empty state (stages always rendered with 0).
- **Mobile web:** horizontally scrollable row (`overflow-x-auto`, fixed 132–148 px cells, lines 31–45).
- **Readiness:** Integrated. Whether the pipeline page honours `?stage=` is **not confirmed**.

### B3.5 Lead → Deal funnel (`LeadDealFunnelCard.tsx` lines 34–62)
- **Function:** 6 bars: Enquiries, Contacted, Qualified leads, Deals created, Proposal sent, Won; labelled "This month", "period counts".
- **Calculation** (`buildFunnel` lines 382–416): enquiries/contacted/qualified from this month's leads by status; deals created this month; **proposal sent counts all my deals currently in PROPOSAL_SENT/NEGOTIATING/WON regardless of date** (lines 400–403); won = WON with `won_at` this month.
- **Interactions:** none. **States:** relies on `SalesFunnelChart`; no explicit empty copy here.
- **Readiness:** Partial — "Proposal sent" is not month-bound despite the "This month" label.

### B3.6 My activity today (`ActivityTodayCard.tsx` lines 7–47)
- **Function:** progress rows (completed / target with progress bar).
- **Calculation** (`buildActivityToday` lines 447–476; call at 1091–1094): if the daily plan returns commitments (targets from `sales_execution_settings` via `fetchDailySalesPlan`), each commitment's `completed/target`; otherwise fallback "Calls logged" = today's `call_logs` by me and "Follow-ups" = `legacy.numbers.followUpToday`.
- **Issue:** the fallback "Follow-ups" value is the number of follow-ups **due** today, not completed.
- **States:** "No activity logged yet today." when empty (lines 11–14).
- **Readiness:** Integrated / Partial (fallback semantics).

### B3.7 Source mix (`SourceMixCard.tsx` lines 44–107)
- **Function:** donut + list by source (WhatsApp, Facebook Ads, Referrals, Website, Other) with period selector (This month, Last month, Last 7 days, Last 30 days, All time).
- **Calculation** (`buildLeadSources`, `lib/sales/sales-dashboard-view.ts` lines 397–498): "This month" uses server insights computed over **all** my leads (`lib/dashboard-data.ts` lines 1449–1470); every other period is computed client-side from `allActiveLeads` (active leads only, lines 448–451).
- **Interactions:** period dropdown is client-side only (no API call).
- **States:** "No enquiries in this period" (line 70).
- **Readiness:** Partial — "All time" and other periods exclude won/lost/not-qualified leads, so totals are not comparable to "This month". There is no "Walk-in" bucket in the standard list even though an icon exists (`SourceMixCard.tsx` lines 26–28 vs `sales-dashboard-view.ts` lines 92–102).

### B3.8 Recent activity (`RecentActivityCard.tsx` lines 31–91)
- **Function:** up to 8 activity rows with icon, title, detail, relative time; header link "View pipeline".
- **Calculation** (`enrichRecentActivity` lines 559–699): my last 8 `lead_events` (legacy), my last 12 deal-type `lead_events`, and up to 3 `win_analysis` wins this month; merged and sliced to 8 (no re-sort by time across the three sources).
- **Interactions:** lead events → `/sales/leads?lead=`; deal events → `/sales/deals/{id}`; wins → lead or `/sales/won-lost`.
- **States:** empty illustration "No recent activity yet" (lines 45–54).
- **Readiness:** Integrated / Partial (ordering across sources not chronological).

### B3.9 My performance (`PerformanceCard.tsx` lines 9–94) — conditional
- **Shown only when** `performance.hasTarget` (`SalesDashboard.tsx` line 193).
- **Calculation:** `buildPerformance` (`sales-dashboard-view.ts` lines 567–594): achieved = `insights.wonValueThisMonth` = sum of `win_analysis.deal_value` this month (`dashboard-data.ts` lines 1118–1122, 1374–1377); target from `getGoalProgressForReports` (`sales_goals`, lines 1535–1547); series = cumulative wins; days left from plan goal.
- **Issue:** "Achieved" uses `win_analysis` (lead-based) while the "Deals won" KPI uses `deals.won_value` → two different won figures on one page.
- **States:** chart empty copy "No revenue recorded this month yet" (lines 82–89).
- **Readiness:** Integrated / Partial; not seen at runtime.

### B3.10 Empty state panel (lines 141–160)
Shown only when no leads and no deals; for `CLIENT_MANAGER` adds a link to `/client/dashboard`. UI only (static copy).

## B4. Dashboard components that exist but are not rendered

No importer was found outside their own files for: `TodaysFocusCard` (+ `.module.css`), `TodaysPlanCard`, `DealsAttentionCard`, `NewEnquiriesCard`, `PrioritiesCard`, `PriorityRow` (re-export of PrioritiesCard), `PipelineSummary`, `PipelineColumn` (re-export of PipelineSummary), `LeadSourcesCard`, `FollowUpBanner`, `components/dashboard/sales/SalesSidebar.tsx`. Also unused in this folder's flow: legacy builders `buildSalesKpis`, `buildPriorityTasks`, `buildPipelineStages`, `buildRecentActivity` in `lib/sales/sales-dashboard-view.ts` (lines 162–565) — usage outside the dashboard **not confirmed**. The loader's `priorityEnquiries`, `priorityDeals`, `planSummary` and `focus` were presumably fed to these cards; they are now computed and discarded.

## B5. Explicit checklist

| Capability | Present? | Evidence |
|---|---|---|
| Daily sales summary | **Present** — Copilot briefing sentence | `daily-workspace.ts` lines 87–99; `SalesCopilotDailyWorkspace.tsx` line 378 |
| "My Day" | **Absent by name**; "Your sales today" Copilot section plays this role | `SalesCopilotDailyWorkspace.tsx` lines 356–359 |
| Assigned leads (list) | **Absent** on the general dashboard; only counts. `priorityEnquiries` computed but not rendered | loader lines 997–1029; `SalesDashboard.tsx` |
| New enquiries | **Present** — KPI count (today) | loader lines 147–155, 770–776 |
| Follow-ups | **Present** — KPI + Copilot briefing/actions (different formulas) | B3.2, B3.3 |
| Tasks | **Present** — top 3 actions + "View all Tasks N" | `SalesCopilotDailyWorkspace.tsx` lines 385–425 |
| Meetings / appointments | **Absent** as a widget (only an appointment icon on Copilot cards; meetings live in Calendar) | `SalesCopilotDailyWorkspace.tsx` line 40 |
| Sales targets / goals | **Conditional** — PerformanceCard only with a target; activity commitments show targets if configured | B3.6, B3.9 |
| Pipeline value | **Present** — KPI + Pipeline snapshot | B3.3, B3.4 |
| Closed deals | **Partial** — "Deals won" this month only; lost deals not shown | loader lines 175–186 |
| Quotations | **Absent** as a widget; `QUOTE_SENT` events appear in Recent activity, approved/accepted quotes in Recent updates; Copilot "Review draft" | loader lines 588–591, 666–667; `load-daily-workspace.ts` line 13 |
| Recent activities | **Present** — Recent activity card + Copilot "Recent updates" | B3.8, B3.2 |
| Sales Copilot | **Present** | B3.2 |
| Notifications | **Present** in header (desktop) and mobile top bar; not live-updating | A4 |
| Important Messages | **Present** in shell: sidebar trigger (desktop), floating "Messages" (mobile) | A3.5 |
| Sales performance | **Partial** — Response time KPI always; PerformanceCard only with target | B3.3, B3.9 |
| Quick actions | **Present** — desktop dropdown; mobile via More → Quick actions | A3.3, A4 |

## B6. Real Estate dashboard branch (cross-reference only)

When `getSalesDashboardData` detects a real-estate company it loads `getAgentRealEstateDashboard` (loader lines 1120–1133) and `SalesDashboard` renders `DashboardHeader` (RE copy, no quick actions) + `AgentDailyWorkspace` with an embedded `SalesCopilotDailyWorkspace` (`SalesDashboard.tsx` lines 100–124). All general widgets in B3.3–B3.9 are skipped. Note that the general loader still runs all the trades queries before branching. Detail: see the real-estate audit.

---

# Findings and risks

| # | Finding | Severity | Evidence |
|---|---|---|---|
| F1 | Nav badges use two formulas; numbers change between pages; WhatsApp badge sums independent filter counts and can double-count | High | `app/sales/dashboard/page.tsx` 48–52 vs `lib/sales/sales-shell-props.ts` 38–39; `lib/inbox/queue-filters.ts` 150–152 |
| F2 | "Follow-ups due" KPI includes "call now" new leads and differs from the Copilot briefing's follow-up counts on the same screen | High | loader lines 867–882; `daily-workspace.ts` 155–173 |
| F3 | Two different "won" sources: KPI from `deals.won_value`, PerformanceCard from `win_analysis.deal_value` | Medium | loader 747–754, 856–864; `dashboard-data.ts` 1118–1122, 1374–1377 |
| F4 | KPI day/month boundaries use server time zone; Copilot uses company time zone | Medium | loader 106–117; `daily-workspace.ts` 27–35; `load-daily-workspace.ts` 197 (time zone from `fetchSalespersonTasks` meta) |
| F5 | Funnel "Proposal sent" not limited to the month shown | Low | loader 400–403 |
| F6 | Source mix periods other than "This month" exclude closed leads | Low | `sales-dashboard-view.ts` 404–451 |
| F7 | Activity-today fallback "Follow-ups" shows due count, not completed | Low | loader 469–475, 1091–1094 |
| F8 | Dashboard GET performs writes (`sales_daily_focus_log`, `sales_dashboard_visits`) | Medium (for API reuse) | `daily-plan-service.ts` 1095; `load-daily-workspace.ts` 89–106 |
| F9 | Loader computes unused priority lists/plan summary/focus and also runs the trades pipeline for RE tenants → extra latency | Medium | loader 997–1080, 1120–1133 |
| F10 | Dashboard renders a skeleton until hydration (`mounted` gate); no SSR content | Low | `SalesDashboard.tsx` 54–58, 80–82 |
| F11 | Mobile quick actions "Log call" (off-dashboard), "Create quote", "Schedule follow-up" only navigate | Medium | `SalesAppShell.tsx` 362–367 |
| F12 | Social Inbox "channels" link points to `/client/settings/...`, blocked for SALESPERSON | Medium | `app/sales/social-inbox/page.tsx` 62; `middleware.ts` 322–331 |
| F13 | Profile menu "Account & security" duplicates "My profile" target | Low | `SalesProfileMenu.tsx` 171–176 |
| F14 | `/sales/site-visits/[visitId]` has no CAS check and no shell (no navigation chrome) | Medium | `app/sales/site-visits/[visitId]/page.tsx` 10–40; `SalesLayout.tsx` 7–19 |
| F15 | Dead/unused code: sidebar drawer, `SalesLogFab` component, `app/sales/leads/SalesBoard.tsx`, 11 dashboard card files | Low | A2.6, A3.5, B4 |
| F16 | Notification bell count is only refreshed on open/route refresh (no polling/realtime) | Low | `NotificationBell.tsx` 69–115 (no interval/subscription found) |
| F17 | Inconsistent auth helper use: Recover, Training, Profile, Blocked, Event Capture, Solar and RE pages use `getServerSession`; Dashboard and most core pages use `getOperationalSession` (demo/impersonation handling may differ; effect not confirmed) | Low | e.g. `app/sales/recover/page.tsx` 16, `app/sales/profile/page.tsx` 14 vs `app/sales/dashboard/page.tsx` 14 |
| F18 | Help destination has three names (Help & Support / Training / SegmiQ Academy) | Low | `SalesSidebar.tsx` 181; `SalesMoreSheet.tsx` 186; `app/sales/training/page.tsx` 32 |
| F19 | Mobile "Add inquiry" on RE uses the shell sheet without the `realEstate` option (trades sources) | Low (not confirmed at runtime) | `SalesAppShell.tsx` 221 vs `SalesDashboard.tsx` 65 |
| F20 | Deal workspace "Open customer" links to `/sales/customers/{contactId}`, a route that does not exist (404) | Medium | `DealWorkspaceClient.tsx` 992–998 |
| F21 | Toolbox "upload photos" navigates to `/upload` → `/cloud/dashboard/upload` (another product); salesperson access not confirmed. By contrast Toolbox "create quote" and "schedule follow-up" open real dialogs (lines 320–324), unlike the shell's mobile quick actions | Low | `SalesToolboxClient.tsx` 320–336; `app/upload/page.tsx` 8 |
| F22 | Notifications of some types route a SALESPERSON to `/client/...` or `/dashboard/...` (e.g. WhatsApp connection alert) which middleware blocks | Low (whether such notifications target salespeople is not confirmed) | `NotificationBell.tsx` 137–156 |

---

# Implications for Android

1. **Navigation model.** Mirror the web config, not the DOM: build the menu from the same rules as `resolveSalesNavItems` (General / Solar / Real Estate / Solo). Recommended bottom bar: Dashboard, Pipeline, WhatsApp, Tasks, More (RE: Home, Inbox, Properties, Activities, Menu). Put Social Inbox, Leads, Quotations, Calendar, Command, Reports, Won & Lost, Goals, Toolbox, Training, Profile in "More". Industry and preset come from `clients.business_type` and `clients.sales_workflow_preset`; expose them in a session/bootstrap API rather than re-deriving per screen.
2. **First-release (Critical) screens:** Dashboard, Pipeline + Deal detail, WhatsApp Sales Hub (list + chat), Leads (+ lead detail), Tasks, plus Add lead and Log call sheets. **High:** Quotations + quotation workspace (view/send/PDF), Calendar, Profile/availability, notifications, suspended-account state. RE tenants additionally need Listings, Buyers, Viewings, Offers, Opportunities.
3. **APIs already usable with a Bearer token** (`getAuthFromRequest` supports mobile JWT; `/api/sales/app/auth` issues it): `/api/sales/dashboard` (full dashboard payload, already consumed by the older `sales-app/` Capacitor client in `sales-app/src/lib/leads.ts` line 9), `/api/sales/dashboard/workspace`, `/api/sales/tasks`, `/api/sales/leads`, `/api/sales/quotes`, `/api/sales/reports`, `/api/sales/goals`, `/api/sales/won-lost`, `/api/sales/copilot/work-items/{id}`, `/api/inbox/*`, `/api/deals/{id}`, `/api/leads/{id}/*`, `/api/contacts`, `/api/notifications`, `/api/important-messages`, `/api/users/me*`. Server-only loaders (`getRealEstatePipelineData`, pipeline/calendar page queries, solar project loaders) have **no** equivalent JSON endpoint today; Android needs new endpoints for Pipeline board data and Calendar events (or reuse `/api/sales/dashboard` + `/api/deals?scope=active` where sufficient — coverage not confirmed).
4. **Dashboard payload:** `/api/sales/dashboard` returns large unused fields (`legacy`, `priorityEnquiries`, `priorityDeals`, `planSummary`, `plan`), and triggers writes. Ask backend for a slim, read-only mobile dashboard DTO with explicit time-zone handling, or at minimum agree which fields Android uses.
5. **Pick one definition per number** before building the Android dashboard: follow-ups (F2), won value (F3), badges (F1), day boundary (F4). Otherwise Android and web will disagree.
6. **Copilot actions** are API-complete (approve/dismiss/snooze/retry/complete/choose) and safe to port. The visit cursor (`visitId`) is per device session; Android should send its own `visitId` and accept that calls update the shared "While you were away" cursor.
7. **Tasks are lead follow-up dates plus Copilot work items** — there is no generic task table. "Complete" clears `leads.follow_up_date`; "Reschedule" sets it. Calendar "events" are the same `follow_up_date` / `deals.next_action_at` fields. Model them that way on Android.
8. **Do not port** dead web features: sidebar drawer, unused dashboard cards, redirect-only routes (`/sales/call-now`, `/sales/followups`). Treat inbox filter routes as in-screen filters. Replace the navigation-only "Create quote" / "Schedule follow-up" quick actions with real create flows (`POST /api/leads/{id}/quotations`, `PATCH /api/leads/{id}` / `PATCH /api/deals/{id}`).
9. **Handle server-driven states** the web gets from middleware: suspended subscription (`subscriptions.status = suspended`), MFA enrolment required, solo vs team mode, RE-only and Solar-only screens.
10. **Notifications:** web has no realtime for the bell; Android should plan push notifications (an older `sales-app` has notification sound/preference code under `sales-app/src/lib/notification-*`, not audited here).
