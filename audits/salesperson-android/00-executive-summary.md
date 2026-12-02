# SegmiQ salesperson platform audit — executive summary

**Purpose:** give the Android team building **SegmiQ Sales** (Kotlin / Jetpack Compose) an evidence-based picture of the existing salesperson web platform before native development continues.
**Method:** read-only inspection of the web codebase (Next.js 14, next-auth, Supabase), the existing Capacitor apps and 177 migrations. No application code, configuration, migrations or data were changed. The only files created are the reports in this folder.
**Runtime verification:** essentially not performed. The only runtime evidence is a salesperson login and `/sales/dashboard` render captured on 2026-10-29 (report 08 §0). Phone-width testing at 360/393/412 px was not performed, because the local server was stopped at the owner's request.

## Reports in this folder

| File | Contents |
|---|---|
| `01-salesperson-architecture.md` | Login flow, roles, sessions, tenant isolation, industry detection, entitlements |
| `02-salesperson-navigation-and-dashboard.md` | Every salesperson route and nav surface; general dashboard widget-by-widget |
| `03-core-sales-features.md` | Leads, contacts, pipeline, deals, quotations; WhatsApp, Social Inbox, Copilot, tasks, notifications |
| `04-real-estate-module.md` | Real estate agent experience |
| `05-solar-module.md` | Solar salesperson journey; field-app and SegmiQ Solar Care identified |
| `06-other-industries.md` | General business and every other industry identifier |
| `07-apis-database-and-permissions.md` | Mobile auth, the existing Capacitor app, API inventory, data model, integration matrix |
| `08-mobile-web-and-ui-patterns.md` | Mobile web shell, sheets, patterns to copy and not copy, design tokens |
| `09-android-feature-mapping.md` | Web → Android screen mapping, navigation, native needs, configuration contract |
| `10-gaps-risks-and-implementation-priorities.md` | Security, backend gaps, data consistency, UI defects, priorities |
| `11-salesperson-feature-matrix.md` | Single matrix: UI / backend / integrated / verified per feature |

---

## Answers to the twelve questions

**1. How many distinct salesperson experiences exist?**
Three: **general**, **solar** and **real estate**. Solo mode is a variant (different home dashboard) rather than a fourth experience, and demo workspaces reuse the general UI with demo data (reports 01 §5, 06).

**2. What determines which experience a salesperson sees?**
A combination, evaluated server-side on every request, in this order (report 01 §7):
1. a valid session (token, `user_sessions` liveness, active and non-suspended company, MFA state);
2. role: `SALESPERSON`, or `CLIENT_MANAGER` with `also_sells`;
3. client mode: `solo` goes to `/solo/dashboard`;
4. demo workspace;
5. `clients.business_type='real_estate'` → real estate (wins over solar);
6. `clients.sales_workflow_preset='SOLAR_INSTALLATION'` → solar;
7. otherwise general.

Subscription plans, packages and feature flags **do not** change salesperson navigation (one exception: RE commissions need the `RE_AGENCY_OPERATIONS` flag). Billing suspension blocks web pages only.

**3. What is common across all salesperson roles?**
Login and sessions, the leads directory and detail, call logging, notes and timeline, lead → deal conversion, deals, tasks (derived from follow-up dates plus Copilot items), calendar, the WhatsApp Sales Hub, Social Inbox, Sales Copilot work items, notifications, Important Messages, profile, goals, Won & Lost, reports and event capture (reports 02, 03).

**4. What is unique to real estate?**
Fourteen RE-only pages and a different shell: agent "My Day" home, Inquiries with an inquiry workspace, listings, buyers and tenants with buyer searches, matching and send-to-buyer, agent-to-agent introductions, viewings, acquisitions, inspections with photos, owners, mandates, offers and negotiation, transactions with documents, compliance panels and commissions. Quotations, Projects and My work are hidden, and terminology changes (Inquiry, Agent, Property, Viewing) (report 04).

**5. What is unique to solar?**
A 10-stage solar pipeline derived from the deal, quotes, site visits and assessments, with server-enforced transitions. Also: pre-sale site visits with a 7-section assessment and photos, solar quote templates, deal → project conversion, and read-only Projects and My work. Delivery (payments confirmation, equipment, installation, QA, commissioning, handover) belongs to managers and project members. The solar dashboard is the general dashboard (report 05).

**6. What is unique to other industries?**
Nothing. Construction, wholesale/distribution, machinery sales and hire, automotive and tyres, and every other industry fall back to the general experience. The only industry-specific behaviour outside RE and solar is demo data and relabelled stages for the vehicle-hire demo (report 06).

**7. Which features are complete?**
Integrated end to end in code (not runtime-verified):
- leads, call logging, timeline, conversion;
- deals and quotations (builder, PDF, send, public accept/decline);
- tasks;
- the WhatsApp hub read and send;
- Copilot approve/dismiss/snooze;
- the solar pipeline and projects view;
- most real-estate workflows.

Several carry defects listed in report 10 (report 11).

**8. Which features are incomplete?**
- **Not built at all:** push notifications of any kind, real-time updates (polling only), call recordings, manual lead merge, and a solar-specific dashboard.
- **Partly built:** follow-up reminders for QR-connected companies, the notifications feed, mobile quick actions (navigate only), and solar site-visit rescheduling and cancelling.
- **Real estate, partly built:** introductions review, compliance pages and commissions.
- **Data inconsistencies:** the deal stage doesn't follow quote events, and dashboard metrics and badges are inconsistent (reports 10 D, 11).

**9. Which features require new Android-specific development?**
- **Backend:** a bootstrap/configuration endpoint, pipeline board JSON, calendar JSON, a paged conversation list, device-token registration plus an FCM sender, token refresh and server-side logout, per-notification read state with server-side deep links, and Bearer support on the cookie-only routes (report 10 B).
- **Client:** offline cache and sync, camera capture and upload, telephony integration, local reminders, and secure token storage (report 09 §5).

**10. Which existing APIs can Android reuse?**
These already accept the mobile Bearer token:
- **Login:** `POST /api/sales/app/auth`, with MFA via `POST /api/auth/mfa/login`.
- **Dashboard:** `GET /api/sales/dashboard` and `/dashboard/workspace`.
- **Leads:** `GET /api/sales/leads` and `/api/sales/app/leads`; `GET/PATCH /api/leads/{id}`, plus `/log-call`, `/timeline`, `/internal-note` and `/create-deal`; `POST /api/contacts` and `/api/contacts/lookup`.
- **Deals and quotes:** `GET/PATCH /api/deals/{id}`, the quotation create, PATCH, PDF and send routes, and `GET /api/sales/quotes`.
- **Tasks and outcomes:** `GET /api/sales/tasks` and `/won-lost`; `POST /api/sales/copilot/work-items/{id}`.
- **Inbox:** `GET /api/inbox/conversations` and its messages route; `POST /api/leads/{id}/send-message` and `/send-media`.
- **Notifications:** `GET /api/notifications` and Important Messages.
- **Solar:** `/api/sales/solar-workflow` and the site-visit routes; `/api/work-projects/*`.
- **Other:** `/api/events/capture`, the storage upload routes, and some RE routes (for example matching).

Full list: report 07 §3.

**11. Which features should be implemented first?**
Server fixes S1 and S2 and the bootstrap endpoint first. Then Android phase 1: login and MFA, My Day, Inbox with push, Leads with call logging, Tasks, Pipeline and deal detail, notifications. See the roadmap below.

**12. Biggest risks of building Android without reusing the existing backend?**
- **Tenant leaks.** Isolation exists only in route code; there is no RLS backstop.
- **Behaviour drift.** Stage rules, solar gates, Copilot staleness checks and quote side effects would diverge between two implementations.
- **WhatsApp breakage.** Three providers sit behind HMAC-signed gateway events and capability rules.
- **Lost session revocation.** Today every request re-checks the session; a second auth path would not.
- **Secrets on devices.** Anything else tends toward embedding the service-role or AI keys in the app.

Details: report 10, final section.

---

## Most important findings

1. **A production mobile API already exists.** `POST /api/sales/app/auth` issues a 14-day Bearer token re-validated on every request. The existing Capacitor `sales-app/` already uses it for the dashboard, leads, call logging (with an offline queue), quotes and notifications. Native Android should use the same contract (report 07 §1–2).
2. **There are three experiences, decided by two company columns.** `business_type` and `sales_workflow_preset`, with real estate winning (report 01).
3. **There is no push and no real-time update anywhere.** The web inbox polls every 2.5–3 s, and the Capacitor app polls notifications every 45 s (reports 03 B, 07).
4. **Security issues need server fixes first.** Salespeople can change company-wide settings including the industry (re-verified in code), billing suspension doesn't apply to APIs, there are no RLS policies, and real estate has four visibility holes, including exposure of competing offers (report 10 S).
5. **Cookie-only routes block parts of Android.** The deals list, claim/transfer, inbox status actions, profile, search, contacts and most real-estate writes need Bearer support (report 10 B1).
6. **Metrics disagree.** The WhatsApp badge (79 observed) sums overlapping counts, and KPI formulas and day boundaries differ between widgets (report 10 D).

---

## Complete salesperson route list

Status codes: I = Integrated, P = Partial, R = redirect-only, O = orphan (not linked from sales nav). Priority: C = Critical, H = High, M = Medium, L = Low. Full table with components and backends: report 02 §A6.

**Core (all experiences)**

| Route | Name | Status | Priority |
|---|---|---|---|
| `/sales/dashboard` | Dashboard / "Your sales today" (RE: agent My Day) | I | C |
| `/sales/pipeline` | My Pipeline (Solar Pipeline / RE board) | I | C |
| `/sales/deals/[dealId]` | Deal workspace | I (customer link broken) | C |
| `/sales/inbox` | WhatsApp Sales Hub | I | C |
| `/sales/inbox/hot-leads`, `/needs-reply`, `/follow-up-due` | Hub filter presets | I (hidden) | L |
| `/sales/leads` | Leads (RE: Inquiries) | I | C |
| `/sales/tasks` | Tasks (RE: My Activities) | I | C |
| `/sales/quotes`, `/sales/quotes/[quotationId]` | Quotations, quotation workspace | I | H |
| `/sales/calendar` | Calendar | I | H |
| `/sales/profile` | My profile | I | H |
| `/sales/social-inbox` | Social Inbox | I | M |
| `/sales/command` | Sales Command Center | P | L |
| `/sales/reports` | Reports | I | L |
| `/sales/won-lost` | Won & Lost | P | M |
| `/sales/goals` | Goals | I | M |
| `/sales/toolbox` | Toolbox | I | L |
| `/sales/training` | Help & Support / Training / SegmiQ Academy | I | L |
| `/sales/event-capture` | Event Capture (from Toolbox) | I | M |
| `/sales/recover` | Recover | I, O | L |
| `/sales/blocked` | Account suspended | I (system) | M |
| `/sales/call-now` → `/sales/leads` | Legacy | R | L |
| `/sales/followups` → `/sales/tasks` | Legacy | R | L |

**Solar only:** `/sales/work` (I, M), `/sales/projects` (I, M), `/sales/projects/[projectId]` (I, M), `/sales/projects/[projectId]/visits/[visitId]` (I, M), `/sales/site-visits/[visitId]` (P, H; no shell).

**Real estate only:** `/sales/acquisitions` and `/[opportunityId]`, `/sales/owners`, `/sales/inspections`, `/sales/mandates`, `/sales/buyers`, `/sales/buyers/[searchId]`, `/sales/buyers/introductions`, `/sales/matching`, `/sales/viewings`, `/sales/offers`, `/sales/listings`, `/sales/transactions`, `/sales/commissions`. All redirect non-RE companies to the dashboard. Status and priority: report 04.

**Solo:** `/solo/dashboard` (I, M), `/solo/billing` (I, L), `/solo/blocked` (I, L).

**Modal and sheet flows:** add lead/contact (AddToHubSheet), log call, lead detail (`?lead=`), deal detail (`?deal=`), close won/lost (`?close=`), task detail drawer, reschedule, create quote dialog, quick actions sheet, More sheet, Important Messages dock, notifications bell (report 08 §6).

---

## Mobile navigation recommendation

| Experience | Bottom navigation | Quick actions |
|---|---|---|
| General | My Day · Inbox · Pipeline · Tasks · More | Add lead · Log call · New quote · Schedule follow-up |
| Solar | My Day · Inbox · Solar Pipeline · Tasks · More | Add lead · Log call · Book site visit · New quote |
| Real estate | Home · Inbox · Properties · Activities · Menu | Add inquiry · Log call · Book viewing · Add listing |

The top bar holds Search, Notifications and Important Messages. More / Menu contents, detail-reached actions, dynamic modules and web-only features are listed in report 09 §4.

---

## Industry-by-industry comparison

| Capability | General (incl. construction, wholesale, machinery, automotive, other) | Solar | Real estate |
|---|---|---|---|
| Identifier | `business_type='trades'`, preset `GENERAL_TRADES` (defaults) | preset `SOLAR_INSTALLATION` | `business_type='real_estate'` |
| Home | Sales dashboard + Copilot | Same as general | Agent My Day (+ embedded Copilot) |
| Pipeline | 4 open stages + Won/Lost, free movement | 10 derived stages, gated | Board built from lead fields |
| Leads wording | Leads | Leads | Inquiries |
| Quotations | Yes | Yes (+ solar templates) | Hidden (page not blocked) |
| Field work | — | Site visits, projects, My work | Viewings, inspections |
| Unique modules | — | Project handover (read-only) | Listings, buyers, matching, introductions, offers, transactions, compliance, owners, mandates, commissions |
| WhatsApp, Copilot, tasks, notifications | Yes | Yes | Yes |
| Dedicated pages | 0 | 5 | 14 |

---

## Backend integration readiness

| Area | Readiness for native Android | Main blocker |
|---|---|---|
| Authentication | **Ready** (Bearer + MFA challenge) | No refresh token; MFA path lacks role check |
| Dashboard and Copilot | **Ready** | Metric definitions inconsistent |
| Leads and call logging | **Ready** | No paging; claim/transfer cookie-only |
| Deals and pipeline | **Partial** | Deals list cookie-only; no board JSON |
| Quotations | **Ready** | Deal stage not updated by quote events |
| Tasks and calendar | **Ready / Partial** | Calendar has no JSON endpoint |
| WhatsApp inbox | **Partial** | No paging; status actions cookie-only; no push |
| Notifications | **Partial** | No push; no per-item read; deep links in web code |
| Profile, search, settings | **Not ready** | Cookie-only; no bootstrap endpoint |
| Solar | **Ready / Partial** | Visit reschedule missing; visibility checks |
| Real estate | **Not ready** | Core writes cookie-only; visibility holes must be fixed first |

---

## Recommended phased Android roadmap

| Phase | Server work (web team) | Android work | Exit criteria |
|---|---|---|---|
| **0. Foundations** (before Android coding resumes) | Fix S1 (company-profile manager-only), S2 (billing on APIs), S4 (MFA role check); add `GET /api/sales/app/bootstrap`; agree metric and badge definitions | Project setup, design tokens from `app/globals.css` (report 08 §21), auth module with Keystore, API client with 401 handling | Bootstrap returns experience, modules, navigation, currency and time zone |
| **1. Core salesperson (general)** | Bearer on deals list, claim/transfer, profile, search, contacts; paged conversations; pipeline board JSON; device tokens + FCM for messages, assignments and follow-ups | Login + MFA, My Day, Inbox (list, chat, media, notes), Leads (list, detail, call log, add), Tasks, Pipeline + deal detail + close, Notifications with deep links | A general-business salesperson can run a full day from the app |
| **2. Quotes, calendar, solar** | Calendar JSON; token refresh and mobile logout; solar visit reschedule/cancel and S10 fix; D11/D12 alignment | Quotes (list, builder, PDF, share), Calendar agenda, Solar pipeline, site visit with camera and offline draft, Projects (read-only), Won & Lost, Goals | Solar salespeople can work from the app |
| **3. Real estate** | Fix S5–S9; Bearer on offers, viewings, transactions, compliance, listings, inquiry workspace, send-to-buyer; listing detail API | RE shell and navigation, Home, Inquiries, Properties with photo capture, Buyers, Viewings, Offers, Matching, Introductions, Inspections, Transactions, Compliance documents | RE agents can work from the app without visibility leaks |
| **4. Depth** | Copilot background worker; RLS policies; QR reminder fix | Social Inbox, Important Messages, event capture, offline sync hardening, Command Center (if enabled) | Parity with web for daily use; web-only list reviewed |
