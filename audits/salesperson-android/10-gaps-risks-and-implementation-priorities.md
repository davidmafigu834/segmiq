# 10 — Gaps, risks and implementation priorities

**Scope:** consolidated list of missing functionality, technical constraints, security and tenant-isolation concerns, and data-consistency issues that affect a native SegmiQ Sales app, with suggested priorities.
**Method:** synthesis of reports 01–08 (read-only code inspection). Two items were re-checked directly for this report and are marked **re-verified in code**. Nothing was fixed; this audit made no code changes.
**Runtime verification:** not performed. Severity is the auditor's judgement from code, not from exploitation.

Severity: **High** (data exposure across users or tenants, or privilege escalation) · **Medium** (incorrect behaviour or significant Android blocker) · **Low** (polish, dead code, minor inconsistency).

---

## S. Security and tenant-isolation risks

| # | Risk | Evidence | Severity | Affects Android? |
|---|---|---|---|---|
| S1 | **Salespeople can change company-wide settings, including the industry.** `canManageClientProfile` returns true for `SALESPERSON`, so `PATCH /api/clients/[clientId]/company-profile` lets a salesperson set `business_type`, `assignment_mode`, `slug` and `owner_email`. The route's own error message says "Only managers can edit company profile" | `lib/auth/permissions.ts` 221–224; `app/api/clients/[clientId]/company-profile/route.ts` 29–30, 63–64, 99–101. **Re-verified in code** | High | Indirectly: one salesperson can switch every colleague's experience |
| S2 | **Billing suspension is not enforced on APIs.** Middleware returns for `/api/*` before the billing gate, so a suspended company's salespeople keep full API access, which is exactly what a native app uses | `middleware.ts` 37–42 vs 351–362 (report 07, report 01) | High (commercial) | Yes |
| S3 | **No row-level security policies.** RLS is enabled with no policies and all server access uses the service-role client, so every tenant boundary depends on each route adding the right `client_id`, `owner_id` or `assigned_to_id` filter | `supabase/schema.sql` 278–289; `lib/supabase/admin.ts` (reports 01, 07) | High (structural) | Yes: never give Android direct DB access |
| S4 | **MFA completion issues a mobile token without the salesperson role check** that `POST /api/sales/app/auth` applies. Other API guards still check roles, which limits the impact | `app/api/auth/mfa/login/route.ts` (mobile branch around 101–231; no `canActAsSalesperson` call; **re-verified in code**) | Medium | Yes |
| S5 | **Real estate: offer detail exposes competing offers.** Other agents' offers on the same listing (buyer names, amounts) load because the agent is treated as a manager | `lib/real-estate/offer-service.ts` 935–941; `OfferDetailPanel` (report 04) | High | Yes, RE |
| S6 | **Real estate: collaboration requester chooses the approver;** no screen calls the review action and no notification is sent | `agency-service.ts` 1366–1390 (report 04) | Medium | Yes, RE |
| S7 | **Real estate: any agent can book a viewing for any contact,** including another agent's private buyer, and it sends that customer a WhatsApp immediately | `viewings/route.ts` 192–235 (report 04) | High | Yes, RE |
| S8 | **Real estate: draft and pending listings visible to all agents;** agents can create listings in another agent's name | `listings/route.ts` 129 (report 04) | Medium | Yes, RE |
| S9 | **Real estate: unassigned compliance cases readable by every agent** | `compliance.ts` 292–293 (report 04) | Medium | Yes, RE |
| S10 | **Solar: site visits, assessments and installed assets readable by any user in the company;** sales-visit photo attach doesn't check the document belongs to the company | `lib/sales/solar-workflow/service.ts` 928–937, 1020–1033; `contact-assets/route.ts` 7–12 (report 05) | Medium | Yes, solar |
| S11 | **Platform admins can read any deal without a Support Access grant** (leads require one) | `lib/sales/deals/permissions.ts` 69–71, 154–156 (reports 03 A, 07) | Medium | No (admin path) |
| S12 | **Cloud field-app login accepts any role;** a platform admin's Bearer token can reach any tenant's Cloud projects and media | `/api/cloud/app/auth`, `canAccessClient` (report 07) | Medium | No (different app) |
| S13 | **Long-lived tokens, no refresh, weak storage in the Capacitor app.** 14-day token; the Capacitor app stores it unencrypted and doesn't revoke on logout | report 07 §1–2 | Medium | Yes: use Keystore and server-side logout |
| S14 | **MFA rate limiting is in-memory per instance** | `lib/auth/security-rate-limit.ts` 8 (report 07) | Low | Yes |
| S15 | **Production AI agent can mention a demo brand ("Rossi Tyre team") to other tenants' customers** via an unscoped tyre-price shortcut | `lib/agent/runtime.ts` 761–795 (report 01) | Medium | No |
| S16 | **Salespeople can permanently clear a WhatsApp chat** | `app/api/inbox/conversations/[leadId]/clear/route.ts`; `ChatThread.tsx` 1097 (report 03 B) | Medium | Decide before exposing in Android |
| S17 | **Inbound QR media is stored with public URLs** and the media route redirects to them | report 03 B | Medium | Yes |
| S18 | **Quote PATCH accepts any status with no transition rules,** and writes `deal_id` without checking lead and company ownership | `app/api/quotations/[quotationId]/route.ts` 114–130, 142–160 (report 03 A) | Medium | Yes |
| S19 | **Public quote endpoint has no rate limiting** | `app/api/quotes/[token]` (report 03 A) | Low | No |
| S20 | Unauthenticated APK download for the Capacitor sales app | `GET /api/sales/app/download` (report 07) | Low | n/a |

---

## B. Backend gaps that block or limit Android

### B1. Cookie-only routes that the app needs (convert to the Bearer-capable guards, e.g. `requireClientAccessFromRequest` / `getAuthFromRequest(req)`)

| Route | Needed for | Priority |
|---|---|---|
| `GET /api/deals` | Deals list, quote deal picker | Critical |
| `POST /api/leads/{id}/claim`, `POST /api/leads/{id}/transfer` | Pool leads, handover | High |
| Inbox: claim, transfer, resolve/reopen, support-case, quick-reply create | Conversation management | High |
| `GET /api/users/me`, `/password`, `/avatar` | Profile | High |
| `/api/search` | Global search | High |
| `GET /api/contacts/list`, contact timeline | Contacts | High |
| `/api/whatsapp/connection` status | Show provider and capabilities | Medium |
| `POST /api/sales/quick-log`, `GET /api/quotation-packages`, `GET /api/clients/{id}/users` | Quick logging, quote packages, reassignment pickers | Medium |
| Real estate: offers, transactions, viewings, compliance, listing writes, inquiry workspace `leads/{id}/real-estate`, send-to-buyer | Whole RE module | Critical for RE |
| `/api/auth/home`, `/api/activity`, logout-all | Bootstrap, activity, security | Medium |

### B2. Endpoints that do not exist

| Missing | Why | Priority |
|---|---|---|
| `GET /api/sales/app/bootstrap` (config contract, report 09 §6) | Experience, modules, navigation, currency, time zone | Critical |
| Pipeline board JSON for general, solar and RE | Boards are built only in server-rendered pages | Critical |
| Paged conversation list | Current list returns up to 500 rows and the web polls it every 3 s | Critical |
| Device-token registration + FCM sender | No push exists anywhere | Critical |
| Token refresh / server-side logout for mobile | 14-day hard expiry | High |
| Calendar JSON | Calendar is server-rendered only | High |
| Per-notification mark-read; server-provided deep link | Feed only supports mark-all; links are computed in web code | High |
| Solar site-visit reschedule / cancel / no-access | Only Scheduled and Completed work | Medium |
| Lead merge | Only automatic re-enquiry merge exists | Low |

### B3. Background processing gaps

- **Copilot jobs have no background worker.** They run on an in-process timer or when a conversation is opened (`lib/sales-copilot/jobs.ts`, report 03 B). Suggestions may be stale for users who only use Android.
- **Follow-up reminders silently fail for QR-connected companies.** The in-app reminder is only created after a WhatsApp send that QR providers reject (`lib/follow-up-reminders.ts` 350, 448; `lib/messaging/provider.ts` 36–44).
- **Notification bell doesn't poll or stream;** new notifications appear only on navigation.

---

## D. Data-consistency issues (settle before Android shows numbers)

| # | Issue | Evidence | Priority |
|---|---|---|---|
| D1 | **Deal stage and lead status drift.** Sending a quote sets the lead to `PROPOSAL_SENT` and acceptance sets `NEGOTIATING`, but neither moves the deal stage | `app/api/quotations/[id]/send/route.ts` 416–435; `app/api/quotes/[token]/route.ts` 416–429 (report 03 A) | High |
| D2 | **Badge formulas differ by page;** the WhatsApp badge sums three overlapping counts (79 observed), so it isn't an unread count | `app/sales/dashboard/page.tsx` 48–52 vs `lib/sales/sales-shell-props.ts` 38–39; `SalesInboxPageView.tsx` 75–78 (reports 02, 03 B) | High |
| D3 | "Follow-ups due" KPI counts brand-new call-now leads, so it differs from the Copilot follow-up count on the same screen | report 02 B3 | Medium |
| D4 | KPI day boundaries use the server time zone; Copilot uses the company's | report 02 B3 | Medium |
| D5 | Funnel labelled "This month" includes all-time "Proposal sent"; Source mix "This month" includes closed leads | report 02 B3 | Low |
| D6 | "My performance" achieved value comes from a different table than the "Deals won" KPI | report 02 B3 | Medium |
| D7 | RE dashboard "New inquiries — Received today" counts every new inquiry ever | `get-agent-real-estate-dashboard.ts` 222 (report 04) | Medium |
| D8 | Manual leads can start at any status, including `WON` and `CONVERTED_TO_DEAL`, skipping deal creation | `lib/customer-hub/manual-lead-intake.ts` 39–48 (report 03 A) | Medium |
| D9 | Lead transfer doesn't move the deal: the new owner can quote but not edit the deal | `transfer/route.ts` 74–77 (report 03 A) | Medium |
| D10 | Won deals default to value 0; Won & Lost hard-codes USD | `app/api/deals/[dealId]/route.ts` 206; `won-lost-data.ts` 435 (report 03 A) | Medium |
| D11 | Solar board "Follow up" moves the deal to Negotiation, contradicting the engagement rules and the WhatsApp panel | `SolarSalesBoard.tsx` 242 vs `engagement.ts` 10–15 (report 05) | Medium |
| D12 | `PATCH /api/deals/{id}` can mark a solar deal Won/Lost without solar stage gates | report 05 | Medium |
| D13 | `clientMode` is fixed at login and never re-checked | `lib/auth.ts` 282–283 (report 01) | Medium |
| D14 | Deprecated lead statuses (`PROPOSAL_SENT`, `NEGOTIATING`, `WON`, `LOST`) are still written by quote flows | `types/index.ts` 34–44 (report 03 A) | Medium |

---

## U. UI defects, dead buttons and placeholders (web)

| # | Item | Evidence | Note for Android |
|---|---|---|---|
| U1 | Deal "Open customer" links to `/sales/customers/{id}` (404) | `DealWorkspaceClient.tsx` 992–998 | Link to lead/contact detail instead |
| U2 | Mobile quick actions only navigate ("Create quote" opens the list, "Schedule follow-up" opens the calendar) | `SalesAppShell.tsx` 362–367 | Make quick actions open the real sheet |
| U3 | Social Inbox channels link and some notification links point to `/client/*` or `/dashboard/*`, blocked for salespeople | `app/sales/social-inbox/page.tsx` 62; `NotificationBell.tsx` 137–156 | Server-provided deep links only to reachable screens |
| U4 | RE dashboard and pipeline panel Call/WhatsApp buttons do nothing | `AgentDailyWorkspace.tsx` 811–812; `RealEstatePipelineBoard.tsx` 292–293 | Wire to dial and chat |
| U5 | `/sales/site-visits/[id]` renders without the shell and skips the salesperson check | report 02 A6.2 | — |
| U6 | One page, three names: Help & Support / Training / SegmiQ Academy | report 02 | Pick one label |
| U7 | Role label always "Sales Executive" | `lib/sales/sales-shell-props.ts` | Use real role or title |
| U8 | 11 unused dashboard cards, unused `SalesLogFab`, sidebar mobile drawer, `SalesBoard.tsx` | reports 02, 08 | Ignore when porting |
| U9 | Quote sticky CTA likely sits under the bottom nav; phone toast CSS targets a container toasts don't use | report 08 (code-inferred) | Use Scaffold slots |
| U10 | Floating "Messages" trigger overlaps content on phones (observed at 390 px on the dashboard) | report 08 §0 | Put it in the top bar |
| U11 | Won & Lost won-reasons panel is a placeholder | `won-lost-data.ts` 458–463 | — |
| U12 | Toolbox "upload photos" goes to `/upload` (Cloud product) | `SalesToolboxClient.tsx` 336 | Not in SegmiQ Sales |
| U13 | `/solo/dashboard` ignores industry (no workspace provider) | `app/solo/layout.tsx` (report 01) | Apply experience in solo too |
| U14 | Possible redirect loop for overdue billing between middleware and `/sales/blocked` | `app/sales/blocked/page.tsx` 16–26; `lib/supabase/middleware-admin.ts` 163–180 | Bootstrap should state billing explicitly |

---

## P. Suggested priorities

### Before any Android build (server, short)

1. Fix **S1** (restrict company-profile edits to managers) and **S2** (enforce billing on APIs).
2. Add `GET /api/sales/app/bootstrap` (report 09 §6) and fix **S4**.
3. Agree single definitions for **D2–D6** and expose them through one dashboard or badge endpoint.
4. Decide on **D1**: should quote events move the deal stage? Android must not invent its own rule.

### Android phase 1 needs (server)

5. Convert B1 Critical/High routes: deals list, claim/transfer, inbox status actions, profile, search, contacts.
6. Add the paged conversation list and pipeline board JSON.
7. Add device-token registration and an FCM sender for: new inbound message, lead assigned, follow-up due, introduction received.
8. Add token refresh and server-side mobile logout.

### Before a real estate Android release (server)

9. Fix **S5, S7, S8, S9** (visibility) and **S6** (approver).
10. Convert the RE cookie-only routes (offers, viewings, transactions, compliance, listings, inquiry workspace, send-to-buyer).

### Before a solar Android release (server)

11. Fix **S10**; add visit reschedule/cancel; align **D11** and **D12**.

### Ongoing

12. Add RLS policies as defence in depth (**S3**). Add a Copilot background worker (B3). Fix QR follow-up reminders (B3).

---

## Biggest risks of building Android without reusing the existing backend

1. **Tenant leaks.** Tenant isolation lives only in route code (S3). A new backend or direct DB access would have to re-implement every scope check correctly, with no RLS safety net.
2. **Behaviour drift.** Pipeline stages, solar gates, Copilot staleness checks (409), lead status rules and quote side effects all live in server code. A second implementation would diverge, and the data-consistency issues in section D show this is already fragile within one codebase.
3. **WhatsApp breakage.** Messaging spans Meta Cloud, coexistence and the QR gateway with HMAC-signed events and provider capability rules. Re-implementing it risks duplicate sends, broken 24-hour-window handling and lost inbound messages.
4. **Session security regressions.** The existing token re-validates role, client, `session_version`, session liveness and MFA on every call. A parallel auth path would lose revocation.
5. **Secrets on devices.** Anything other than the existing API tends toward embedding the service-role key, AI keys or `NEXTAUTH_SECRET`, all of which must stay server-only (report 07 §6).
