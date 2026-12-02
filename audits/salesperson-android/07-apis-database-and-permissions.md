# 07 — APIs, Database and Permissions (Salesperson Android readiness)

Scope: READ-ONLY audit of the SegmiQ web app (Next.js 14 app router, next-auth JWT, Supabase/Postgres) to tell a native Kotlin "SegmiQ Sales" team which APIs and data they can reuse, how to authenticate, and what must stay server-side.

- Runtime verification: **Not performed.** All findings are from static reading of source, migrations and config. No app was run, no DB was queried.
- No secrets, keys, tokens or env values are reproduced here. Env var **names** only.
- Status vocabulary: Integrated | Backend only | UI only | Partial | Placeholder/hardcoded | Broken | Not found.
- Android reuse vocabulary: Reuse as-is | Reuse with auth change | Needs new mobile endpoint | Server-only.
- "Bearer-capable" = the handler resolves auth through `resolveApiAuth` (directly or via `getAuthFromRequest(req)`, `require*FromRequest`, `requirePermission(p, req)`, `canReadLead(id, req)`, `canModifyLead(id, req)`, `canManageQuotation*(id, req)`, `canReadDeal/canModifyDeal(id, req)`, `workProjectActor(req)`, `solarActor(req)`). "Cookie-only" = handler uses `getServerSession`, `requireSession()`, `requireRoles()`, `requireSalesActor()` or calls an ACL helper **without** passing `req`.
- Total route files enumerated: 520 (`app/api/**/route.ts`). Sales-relevant ones were classified by reading handlers/imports; full per-route listing below is limited to salesperson surfaces.

---

## 0. Executive summary

1. **A mobile Bearer contract already exists and is production-shaped.** `POST /api/sales/app/auth` (`app/api/sales/app/auth/route.ts`) issues an HS256 JWT signed with `NEXTAUTH_SECRET`, bound to a `user_sessions` row of type `MOBILE`. Every Bearer request is re-validated server-side (user active, role/client/alsoSells unchanged, `session_version`, `user_sessions` not revoked/expired/idle, tenant not inactive/suspended, MFA assurance) in `lib/auth/resolveApiAuth.ts` + `lib/auth/session-validation.ts`.
2. **`sales-app/` is a bundled Capacitor 7 SPA (not a remote-URL wrapper)** that talks to `https://www.segmiq.com` with that Bearer token. It is the closest existing mobile contract and covers leads, call logging (with offline queue), follow-ups, lead timeline, quotations (build/PDF/send via share sheet), sending assets, add-lead, and notifications (polling, no FCM).
3. **Coverage of Bearer across the sales surface is good but not complete.** Leads, call logs, quotations, sales dashboard/tasks/daily plan/goals, notifications, important messages, inbox conversations + messages, WhatsApp send, social inbox, work projects, solar site visits, Sales Copilot, storage presign are Bearer-capable. **Cookie-only** gaps relevant to a salesperson: `GET /api/deals`, `GET/PATCH /api/users/me` (+avatar/email/password), `GET /api/auth/home`, `GET /api/search`, `GET /api/activity`, `PATCH /api/inbox/conversations/[leadId]/status`, `POST /api/leads/[leadId]/claim`, `POST /api/sales/quick-log`, `POST /api/leads/[leadId]/log-whatsapp-open`, `POST /api/sales/retargeting/dismiss`, `POST /api/leads/[leadId]/transfer`, lead `intelligence` / `handover-summary` / `recovery-message`, real-estate lead/viewings routes, client company-profile/profile routes, `DELETE /api/auth/session/logout` (logout-all).
4. **All data access is via the Supabase service-role client** (`lib/supabase/admin.ts`). RLS is enabled with **no policies** on core tables (`supabase/schema.sql` L278–289; e.g. `contacts` in `048_customer_hub_contacts.sql` L25–26). No anon/RLS client exists in `lib/` or `app/`. **Tenant isolation is enforced only in application code.** Android must never talk to Supabase directly.
5. **Notable risks:** `/api/auth/mfa/login` (`action=complete`, `channel=mobile_sales`) mints a mobile token without re-checking `canActAsSalesperson`; billing suspension is **not** enforced on `/api/*` (middleware returns before the billing gate); `canReadDeal` gives non-impersonating `SUPER_ADMIN` unconditional read (inconsistent with lead Support Access rules); `/api/cloud/app/auth` issues Bearer tokens to any role; `canAccessClient` lets `SUPER_ADMIN` Bearer tokens reach any tenant's portfolio projects/media; 14-day absolute token lifetime with no refresh endpoint.

---

## 1. Authentication for native clients

### 1.1 Web cookie flow (reference)

- NextAuth credentials provider, JWT strategy, `maxAge: JWT_MAX_AGE_SEC` — `lib/auth.ts` L237.
- Cookie: `__Secure-next-auth.session-token` (prod), `httpOnly`, `sameSite: "lax"`, `domain: .<NEXT_PUBLIC_APP_DOMAIN>` in prod — `lib/auth.ts` L239–260.
- JWT claims set in `jwt` callback: `userId, role, clientId, clientMode, alsoSells, sessionVersion, sessionId, mfaEnrolmentRequired, email, name, realUserId` — `lib/auth.ts` L262–285.
- `session` callback re-validates via `validateAuthClaims(..., { touchActivity: false })`; on DB error it **keeps** the signed claims (fail-open during outage) — `lib/auth.ts` L286–309; on explicit invalid result it blanks the session — L310–326.
- Page middleware enforces `session_version`, `user_sessions` liveness, role-area gates and billing suspension — `middleware.ts` L256–362.

### 1.2 Bearer flow (mobile)

**Issuance endpoints**

| Endpoint | File | Who | Notes |
|---|---|---|---|
| `POST /api/sales/app/auth` | `app/api/sales/app/auth/route.ts` | `canActAsSalesperson` only (SALESPERSON, or CLIENT_MANAGER with `also_sells`) L97–102; must have `clientId` L104–109 | DB rate limit 10 / 15 min per email-hash+IP (`checkDbRateLimit`) L67–81; returns `{mfaRequired, challengeId, challengeToken, expiresAt}` if MFA enrolled L111–120; if org policy requires enrolment, issues a **restricted** token with `mfaEnrolmentRequired: true` L136–202; otherwise creates `user_sessions` (`sessionType: "MOBILE"`, `metadata.channel: "sales_app"`) L204–217 and signs token L242–255. Accepts optional `deviceId`/`deviceName` L127–134. Sends new-sign-in email L234–240. |
| `POST /api/auth/mfa/login` (`action=complete`, `channel=mobile_sales`) | `app/api/auth/mfa/login/route.ts` | Any user who passes TOTP/recovery challenge | Verifies challenge L114–122, creates `MOBILE` session with `authStrength: "password_mfa"` L141–155, signs mobile token L204–218. **Does not re-check `canActAsSalesperson` or `clientId`** (see Risks). Rate limit is in-memory (`checkSecurityRateLimit`, `new Map` in `lib/auth/security-rate-limit.ts` L8) 40 / 15 min per IP L41–48. |
| `POST /api/cloud/app/auth` | `app/api/cloud/app/auth/route.ts` | **Any role** (no role check between L58 and L192) | Used by field-app. Same token shape minus `clientMode`/`name`. |

**Token**

- Algorithm HS256, key = `NEXTAUTH_SECRET` (same secret as web) — `app/api/sales/app/auth/route.ts` L242–255.
- Claims: `userId, role, clientId, clientMode, alsoSells, sessionVersion, sessionId, name` (+ `mfaEnrolmentRequired` on restricted tokens).
- Lifetime: `exp = now + JWT_MAX_AGE_SEC`; `JWT_MAX_AGE_SEC = ABSOLUTE_TTL_MS.STANDARD / 1000` where `PLATFORM_SESSION_TTL_HOURS = 336` → **14 days** — `lib/auth/session-policy.ts` L15–22, L60. Org security policy may shorten `user_sessions.expires_at` / idle TTL at creation (`lib/auth/user-sessions.ts` L62–83).
- **Refresh: Not found.** No refresh/rotate endpoint exists under `app/api/auth/**` or `app/api/sales/app/**`. The sales-app simply re-logs in on 401 (`sales-app/src/lib/api.ts` L65–68, `sales-app/src/App.tsx` L103–113).

**Verification per request** — `lib/auth/resolveApiAuth.ts`

1. Cookie session is tried **first** (L104–172), then Bearer (L173). A request carrying both a valid cookie and Bearer is authenticated as the cookie user.
2. Bearer: `jwtVerify(..., { algorithms: ["HS256"] })` L42 → `validateAuthClaims` with `request`, `touchActivity: true` L60–78 → `evaluateMfaAssurance` + `assertMfaApiAccess` L79–86 (MFA-unsatisfied → `null` → route returns **401**, not 403).
3. `validateAuthClaims` (`lib/auth/session-validation.ts`): user exists & `is_active` L99–106; role/client/alsoSells must match DB L108–120 (role change, tenant move or also_sells toggle kills the token); `session_version` match L136–138; `validateUserSession` (row exists, not revoked, not expired, not idle) L140–158; tenant lockout on `clients.is_active=false`, `is_archived`, `security_suspended_at` L160–184.
4. Idle tracking: `last_seen_at` touched at most every 5 min (`ACTIVITY_TOUCH_INTERVAL_MS`, `session-policy.ts` L14); **background requests do not refresh idle** — `/api/notifications*`, `/api/presence`, `/api/whatsapp/gateway*`, `/api/agent/jobs*`, or header `x-segmiq-activity: background|0|false` (`session-policy.ts` L64–86). Android polling should send that header.

**Edge (middleware) for `/api/*`** — `middleware.ts`

- For any `/api/*` path the middleware runs only `enforceDemoGuestApi` and `enforceApiMfaEnrolmentGate`, then returns (L37–42). It **does not** check `session_version`, `user_sessions`, role areas or billing for APIs — those are the route's job.
- `enforceApiMfaEnrolmentGate` (L473–519): skips public/allowlisted paths; rejects cookie or Bearer tokens carrying `mfaEnrolmentRequired` with 403 `MFA_ENROLMENT_REQUIRED`; invalid Bearer is passed through for the route to reject.
- Public API prefixes (`isPublicApiPath`, L442–456): `/api/auth*`, `/api/facebook/webhook`, `/api/leads/submit`, `/api/leads/magic/`, `/api/onboard/`, `/api/proposals/`, `/api/quotes/`, `/api/portal`, `/api/public/`, `/api/cron/`, `/api/security/csp-report`, `/api/whatsapp/gateway`.

**MFA for mobile**

- MFA challenge: sales login returns challenge (L111–120) → client must call `POST /api/auth/mfa/login` with `{action:"complete", challengeId, challengeToken, totpCode|recoveryCode, channel:"mobile_sales", deviceId, deviceName}` to get a token (L101–232).
- **sales-app does not implement this**: `sales-app/src/lib/auth.ts` L31–45 treats any 200 without `token` as "Invalid email or password"; no `mfa` / `challenge` strings exist in `sales-app/src` (grep). → MFA-enrolled salespeople cannot sign into the current sales-app. Status: **Partial** (Backend only for mobile MFA).
- Enrolment-required tokens may only call allowlisted paths: `/api/auth/mfa*`, `/api/auth/home`, `/api/auth/session`, `/api/auth/session/logout`, `/api/auth/sessions`, `/api/users/me/security-meta`, `/api/auth/csrf` (`lib/auth/mfa/allowlist.ts` L7–15). `/api/auth/mfa` (setup_start/setup_confirm/step_up/disable/regenerate_recovery) is Bearer-capable via `requireSessionFromRequest` (`app/api/auth/mfa/route.ts` L31–36, L45–60) but also calls `assertBrowserOrigin` (L27), which allows Bearer without Origin (`lib/auth/origin-check.ts` L56–58). In-app enrolment for Android is therefore feasible but **not confirmed** end-to-end.

**Revocation**

- Per-device logout: `POST /api/auth/session/logout` accepts Bearer (L32–52) and calls `revokeSessionById(..., "USER_LOGOUT")` (L54–64). **sales-app does not call it** — `logout()` only clears Preferences (`sales-app/src/lib/auth.ts` L58–60), leaving the server session alive until expiry/idle.
- Logout-all: `DELETE /api/auth/session/logout` is **cookie-only** (`getServerSession`, L81–84).
- Global kill switch: bump `users.session_version` (`schema.sql` L271; checked in `session-validation.ts` L136–138). Role/client/also_sells change also invalidates (L108–120).
- Session listing/revocation: `/api/auth/sessions` GET/POST/DELETE uses `getAuthFromRequest` with cookie fallback (L23, L31) — Bearer-capable for listing; POST/DELETE add `assertBrowserOrigin` (L44, L148).

**Rate limiting**

- Mobile sales login: DB-backed `security_rate_limits` table (`lib/auth/db-rate-limit.ts` L8–52), key `mobile-sales-login:<emailHash>:<ip>`, 10 / 15 min. Exceeding returns 401 (indistinguishable from bad password) and records `LOGIN_FAILED` with `reason: rate_limited`.
- MFA login: in-memory, per serverless instance (weak on Vercel).
- General API rate limiting for Bearer traffic: **Not found** in `lib/api-guards.ts` / `resolveApiAuth.ts`.

**CSRF implications**

- Cookie is `SameSite=Lax`; sensitive account mutations additionally call `assertBrowserOrigin` (`lib/auth/origin-check.ts`). Requests with `Authorization: Bearer` and no `Origin` are allowed (L55–58). Bearer is not ambient, so CSRF does not apply to native clients.
- Because cookie is checked **before** Bearer in `resolveApiAuth`, an Android WebView that shares a cookie jar with a logged-in web user would act as the cookie user. A native Kotlin client using OkHttp without a cookie jar avoids this.

### 1.3 Shared auth helpers (what routes use)

| Helper | File / line | Cookie | Bearer | Notes |
|---|---|---|---|---|
| `resolveApiAuth(req)` | `lib/auth/resolveApiAuth.ts` L104 | ✓ (first) | ✓ | Core resolver; also demo-guest cookie (L106–128) |
| `getAuthFromRequest(req?)` | `lib/auth/getAuthFromRequest.ts` L11 | ✓ | ✓ only when `req` passed | Without `req` → `getOperationalSession()` (cookie) L16–17 |
| `requireSessionFromRequest(req)` | `lib/api-guards.ts` L78 | ✓ | ✓ | |
| `requireClientAccessFromRequest(req, clientId)` | `lib/api-guards.ts` L98 | ✓ | ✓ | `canAccessClient` (SUPER_ADMIN bypass) |
| `requireRolesFromRequest(req, roles)` | `lib/api-guards.ts` L131 | ✓ | ✓ | |
| `requireSalesActorFromRequest(req)` | `lib/api-guards.ts` L179 | ✓ | ✓ | `canActAsSalesperson` |
| `requirePermission(p, req)` | `lib/auth/rbac/require.ts` L41 | ✓ | ✓ when `req` passed | RBAC permission matrix |
| `requireSession()`, `requireRoles()`, `requireSalesActor()` | `lib/api-guards.ts` L59, L110, L158 | ✓ | ✗ | `getServerSession` — **cookie-only** |
| `canReadLead(id, req, {scope})` / `canModifyLead(id, req)` | `lib/auth/permissions.ts` L248, L138 | ✓ | ✓ when `req` passed | Lead ACL |
| `canManageQuotationForLead` / `canManageQuotation` | `lib/quotations/quote-access.ts` L31, L94 | ✓ | ✓ | Quote ACL |
| `canReadDeal` / `canModifyDeal` | `lib/sales/deals/permissions.ts` L20, L97 | ✓ | ✓ | Deal ACL |
| `workProjectActor(req)` | `lib/work-projects/http.ts` L6 | ✓ | ✓ | |
| `solarActor(req)` | `lib/sales/solar-workflow/http.ts` L5 | ✓ | ✓ | requires `clientId` |
| `requireSocialInbox(req, p)` | `lib/social-inbox/api-auth.ts` L16 | ✓ | ✓ | `requirePermission` |
| `requireWhatsAppTenantMember()` | `lib/whatsapp/connection-auth.ts` L52 | ✓ | ✗ | cookie-only |

---

## 2. Existing Capacitor apps

### 2.1 `sales-app/` — "Segmiq Sales" (closest existing mobile contract)

**Architecture**

- Capacitor 7 + Vite + React 18 SPA, **bundled** (`webDir: "dist"`), no `server.url` → **not** a remote-URL wrapper — `sales-app/capacitor.config.ts` L4–15. `appId: com.segmiq.sales`. `CapacitorHttp` enabled (native HTTP, bypasses WebView CORS/cookies).
- Plugins (`sales-app/package.json` L15–28): `@capacitor/app, core, filesystem, local-notifications, network, preferences, share, status-bar`. **No `@capacitor/push-notifications`, no Firebase.**
- Android manifest declares only `INTERNET` permission and a `FileProvider` (`sales-app/android/app/src/main/AndroidManifest.xml` L23–35). No FCM service, no `POST_NOTIFICATIONS`, no `CALL_PHONE`/`READ_CALL_LOG`.
- Distribution: APK served publicly by `GET /api/sales/app/download` (reads `public/downloads/segmiq-sales.apk`, no auth) — `app/api/sales/app/download/route.ts` L7–19.

**Server URL**

- `VITE_API_BASE` default `https://www.segmiq.com` (`sales-app/.env.example`), normalised so apex `segmiq.com` → `www` because "Capacitor Android drops POST bodies on redirect" — `sales-app/src/lib/api.ts` L6–18.

**Auth**

- Login `POST /api/sales/app/auth` with `{email, password}` (no deviceId/deviceName sent) — `sales-app/src/lib/auth.ts` L25–29.
- Token + userId/clientId/name/clientMode stored in `@capacitor/preferences` (keys `segmiq_sales_*`) — `sales-app/src/lib/session.ts` L3–7, L23–27. Preferences is SharedPreferences (not encrypted) on Android.
- Every request adds `Authorization: Bearer <token>`; any 401 clears session and fires `segmiq-sales:auth-expired` — `sales-app/src/lib/api.ts` L45–68.
- Logout is local only (`sales-app/src/lib/auth.ts` L58–60). MFA not handled (see §1.2).

**Endpoints used** (grep of `sales-app/src`)

| Method | Path | Caller | Server auth style |
|---|---|---|---|
| POST | `/api/sales/app/auth` | `lib/auth.ts` L26 | Public (issuer) |
| GET | `/api/sales/dashboard` | `lib/leads.ts` L9 | Bearer (`requireSalesActorFromRequest`) |
| GET | `/api/sales/app/leads` | `lib/leads.ts` L30 | Bearer (`requireSalesActorFromRequest`) |
| GET / PATCH | `/api/leads/{id}` | `lib/leads.ts` L52; `components/LeadDetailsTab.tsx` L306 | Bearer (`canReadLead`/`canModifyLead` with req) |
| GET | `/api/leads/{id}/timeline` | `screens/LeadDetail.tsx` L38 | Bearer (`canReadLead`) |
| GET | `/api/leads/{id}/call-logs` | `components/LogCallForm.tsx` L154; `LeadDetailsTab.tsx` L273 | Bearer (`canReadLead`) |
| GET | `/api/leads/{id}/briefing` | `LeadDetailsTab.tsx` L253 | Bearer (`canReadLead`, scope AGENT_ACTIVITY) |
| POST | `/api/leads/{id}/log-call` | `lib/call-log-queue.ts` L86, L108 | Bearer (`canModifyLead`) |
| GET / POST | `/api/leads/{id}/quotations` | `components/LeadQuotations.tsx` L61, L86 | Bearer (`canManageQuotationForLead`) |
| GET / PATCH | `/api/quotations/{id}` | `LeadQuotations.tsx` L77; `QuotationBuilder.tsx` L272 | Bearer (`canManageQuotation`) |
| GET | `/api/quotations/{id}/pdf` (raw `fetch` with Bearer) | `QuotationBuilder.tsx` L297–299 | Bearer |
| POST | `/api/quotations/{id}/send` | `QuotationBuilder.tsx` L329 | Bearer |
| GET | `/api/clients/{clientId}/catalog` | `QuotationBuilder.tsx` L125 | Bearer (`requireClientAccessFromRequest`) |
| GET / POST | `/api/clients/{clientId}/saved-items` | `QuotationBuilder.tsx` L128, L223 | Bearer |
| GET | `/api/clients/{clientId}/packages`, `/projects`, `/documents` | `components/LeadSendPanel.tsx` L61–63 | Bearer (`requireClientAccessFromRequest` / `resolveApiAuth`) |
| POST | `/api/leads/{id}/send-asset` | `LeadSendPanel.tsx` L113 | Bearer (`canModifyLead`) |
| GET | `/api/contacts/lookup?phone=` | `lib/contacts.ts` L20 | Bearer (`requireSessionFromRequest`) |
| POST | `/api/contacts` (`type:"lead"`) | `lib/contacts.ts` L59 | Bearer (`requireSessionFromRequest`) |
| GET | `/api/notifications?limit=` | `lib/notifications-api.ts` L9 | Bearer (`getAuthFromRequest`) |
| POST | `/api/notifications/mark-read` | `lib/notifications-api.ts` L21 | Bearer |

**Push / notifications**: polling every 45 s plus on app resume; new unread items raise a local tray notification and optional tone — `sales-app/src/hooks/useNotificationAlerts.ts` L13, L27–59, L76–79. Status: **Partial** (no server push; app must be alive).

**WhatsApp**: handled client-side by deep link `whatsapp://send?phone=…&text=…` (`sales-app/src/lib/whatsapp.ts` L8–13, L32–43); quotations shared as PDF via Capacitor Share (`QuotationBuilder.tsx` L337–346). Server-side WhatsApp send APIs are not used by the app.

**Offline**: call logs queued in Preferences and synced when online (`sales-app/src/lib/call-log-queue.ts` L76–126; `App.tsx` L117–120).

**Feature coverage** (from `sales-app/src/App.tsx` L26–30, L267–288 and screens list): Today (dashboard), Leads, Follow-ups (calendar derived from `follow_up_date`), Lead detail (details, timeline, call logs, briefing, quotations, send assets), Log call (FAB, offline queue), Add lead (dedupe lookup), Notifications sheet, Sync, More/logout.
**Not covered**: WhatsApp inbox/conversation threads, deals/pipeline, tasks API, daily plan, Sales Copilot, real estate, solar site visits, social inbox, profile editing, MFA, server logout, push.

**What a native app can learn/reuse**: the exact Bearer contract and endpoint set above are proven in production use; the `www` host requirement; JSON body `{value: …}` wrapping tolerated by the auth route (`parseLoginBody` L22–44); offline call-log queue pattern; 401 → re-login behaviour.

### 2.2 `field-app/` — "Segmiq Cloud Field"

- Capacitor 7 bundled SPA, `appId: com.segmiq.cloudfield`, `webDir: dist`, `CapacitorHttp` enabled — `field-app/capacitor.config.ts` L4–15. Plugins add `@capacitor/camera` (`field-app/package.json` L16–21).
- Targets `VITE_API_BASE=https://cloud.segmiq.com` (`field-app/.env.example`) — SegmiQ Cloud (portfolio/project media) users, including `SUPER_ADMIN` who picks a client (`field-app/src/lib/auth.ts` L45–93).
- Auth: `POST /api/cloud/app/auth` (Bearer issuer, any role).
- Endpoints: `GET /api/cloud/app/clients`, `POST /api/storage/presign`, `GET/POST /api/clients/{id}/projects`, `GET/POST /api/clients/{id}/projects/{pid}/media`, `POST /api/cloud/watermark/apply` (grep of `field-app/src`).
- Relevance to Sales Android: low; useful reference for camera capture → presigned R2 upload (`storage/presign` is Bearer-capable via `resolveApiAuth`).

---

## 3. API inventory — salesperson surfaces

Legend: **Auth** = Cookie-only / Bearer / Public. Tenant = how the handler scopes rows. Reuse = Android classification.

### 3.1 Auth / profile / org settings

| Method | Path | Purpose | Auth | Role rules | Tenant scoping | Tables | Reuse |
|---|---|---|---|---|---|---|---|
| POST | `/api/sales/app/auth` | Mobile login → Bearer | Public | `canActAsSalesperson`, needs clientId | n/a | users, user_sessions, security_events, security_rate_limits | Reuse as-is |
| POST | `/api/auth/mfa/login` | MFA prepare/complete; `channel:"mobile_sales"` returns token | Public | **none on complete** | n/a | users, user_sessions, mfa tables | Reuse with auth change (add role check) |
| GET/POST | `/api/auth/mfa` | MFA setup/step-up/disable | Bearer (`requireSessionFromRequest`) | self | self | user_mfa_methods, user_mfa_recovery_codes | Reuse as-is (not confirmed on mobile) |
| POST | `/api/auth/session/logout` | Revoke current session | Bearer or cookie | self | self | user_sessions | Reuse as-is |
| DELETE | `/api/auth/session/logout` | Logout all devices | Cookie-only | self | self | user_sessions | Reuse with auth change |
| GET/POST/DELETE | `/api/auth/sessions` | List/revoke sessions | Bearer (GET); POST/DELETE origin-checked | self | self | user_sessions | Reuse as-is |
| GET | `/api/auth/home` | Post-login home path + MFA enrol hint | Cookie-only (`getServerSession` L21) | — | — | — | Needs new mobile endpoint (bootstrap) |
| GET/PATCH | `/api/users/me` | Profile + notification prefs | Cookie-only (`requireSession()` L36) | self | self | users, clients | Reuse with auth change |
| POST | `/api/users/me/avatar`, `/email`, `/password` | Profile changes | Cookie-only (`requireSession`) | self | self | users | Reuse with auth change |
| GET/POST | `/api/users/me/presence` | Presence | Bearer (`getAuthFromRequest`) | self | self | users/presence | Reuse as-is |
| GET | `/api/users/me/security-meta` | MFA/security meta | Bearer | self | self | users, mfa | Reuse as-is |
| GET/PATCH | `/api/clients/{id}/company-profile`, `/profile` | Company branding/profile | Cookie-only | manager/sales per handler | client_id | clients | Reuse with auth change (read only) |
| GET/PATCH | `/api/org/security-policy` | Org security policy | Bearer (`requireSessionFromRequest`) | handler-level | client_id | clients | Server-only for sales (admin) |

### 3.2 Dashboard / daily execution

| Method | Path | Purpose | Auth | Role | Tenant | Tables | Reuse |
|---|---|---|---|---|---|---|---|
| GET | `/api/sales/dashboard` | Sales dashboard numbers + active leads | Bearer | `requireSalesActorFromRequest` | userId+clientId (`getSalesDashboardData`) | leads, call_logs, … | Reuse as-is |
| GET | `/api/sales/dashboard/workspace` | Workspace dashboard | Bearer | sales actor | same | — | Reuse as-is |
| GET / POST | `/api/sales/daily-plan`, `/daily-plan/actions` | Daily plan | Bearer | sales actor | same | sales execution tables | Reuse as-is |
| GET/PATCH | `/api/sales/execution-settings` | Daily targets; `scope:"client"` forbidden for SALESPERSON (L64–67) | Bearer | sales actor | clientId | sales_execution_settings | Reuse as-is |
| GET/POST, PATCH | `/api/sales/goals`, `/goals/{id}` | Goals | Bearer | sales actor | clientId/userId | sales_goals (`086_sales_goals.sql` L4) | Reuse as-is |
| GET | `/api/sales/reports`, `/won-lost`, `/quotes` | Reports | Bearer | sales actor | user | leads, deals, quotations | Reuse as-is |
| GET/POST | `/api/sales/attention/focus`, `/actions`, `/enrich`, `/new-enquiry` | Attention queue | Bearer | sales actor | user | leads | Reuse as-is |
| GET | `/api/sales/attention/manager` | Manager attention | Bearer (`requireSessionFromRequest`) | handler | client | leads | Reuse as-is (managers) |
| GET/PUT | `/api/sales/guided-learning` | Training | Bearer | sales actor | user | — | Reuse as-is |
| POST | `/api/sales/quick-log` | Quick log | **Cookie-only** (`requireSalesActor`) | sales actor | — | call_logs | Reuse with auth change |
| POST | `/api/sales/retargeting/dismiss` | Dismiss nudge | **Cookie-only** | sales actor | — | — | Reuse with auth change |
| POST | `/api/sales/retargeting/nudge` | Nudge | Cookie-only (`requireRoles`) | roles | — | — | Not needed |
| GET | `/api/activity`, `/api/dashboard/activity` | Activity feeds | Cookie-only | — | — | — | Reuse with auth change |

### 3.3 Leads

| Method | Path | Purpose | Auth | Role | Tenant | Tables | Reuse |
|---|---|---|---|---|---|---|---|
| GET | `/api/sales/app/leads` | All non-archived leads assigned to me | Bearer | sales actor | `assigned_to_id = userId` only (L30–35) — no `client_id` filter | leads, clients, call_logs | Reuse as-is |
| GET | `/api/sales/leads` | Paginated leads directory with filters | Bearer | sales actor | user/client | leads | Reuse as-is |
| GET | `/api/leads/{id}` | Lead detail | Bearer | `canReadLead` | lead.client_id = session.clientId; SALESPERSON must be assignee or unassigned in pool/direct mode (`permissions.ts` L298–323) | leads, clients | Reuse as-is |
| PATCH | `/api/leads/{id}` | Status, follow-up, close date, value, handover notes | Bearer | `canModifyLead` (assignee only; manager read-only unless also_sells); `assigned_to_id` / `is_archived` only SUPER_ADMIN (L92–94) | as above | leads, lead_events | Reuse as-is |
| GET | `/api/leads/{id}/timeline` | Timeline (cursor, filter) | Bearer | `canReadLead` | as above | lead_events, call_logs, … | Reuse as-is |
| GET | `/api/leads/{id}/call-logs` | Call logs + no-answer count | Bearer | `canReadLead` | as above | call_logs | Reuse as-is |
| POST | `/api/leads/{id}/log-call` | Log call outcome | Bearer | `canModifyLead` | as above | call_logs, leads, lead_events | Reuse as-is |
| GET | `/api/leads/{id}/briefing` | AI/derived briefing | Bearer | `canReadLead` scope AGENT_ACTIVITY | as above | — | Reuse as-is |
| POST | `/api/leads/{id}/create-deal` | Convert to deal | Bearer for salesperson (`canModifyLead(req)` L39); manager fallback cookie-only (L40) | — | — | deals | Reuse as-is (sales) |
| POST | `/api/leads/{id}/internal-note` | Internal note | Bearer for salesperson (L15); manager fallback cookie | — | — | lead_events | Reuse as-is |
| POST/DELETE | `/api/leads/{id}/timeline/{eventId}/pin` | Pin | Bearer for salesperson | — | — | lead_events | Reuse as-is |
| POST | `/api/leads/{id}/convert-won-customer` | Won → customer | Bearer | `canModifyLead` | — | contacts, leads | Reuse as-is |
| POST | `/api/leads/{id}/claim` | Claim pool lead | **Cookie-only** (`requireSalesActor`) | sales actor | — | leads | Reuse with auth change |
| POST | `/api/leads/{id}/log-whatsapp-open` | Log WA open | **Cookie-only** | sales actor | — | lead_events | Reuse with auth change |
| POST | `/api/leads/{id}/transfer` | Transfer | **Cookie-only** (L18) | `canModifyLead`/`canReassignLeads` | — | leads | Reuse with auth change |
| GET/POST | `/api/leads/{id}/intelligence`, `/handover-summary`, `/recovery-message` | AI intelligence | **Cookie-only** (`getServerSession` + `canReadLead(id, undefined)`) | — | — | — | Reuse with auth change |
| POST | `/api/leads/manual` | Manual lead | Cookie-only (`requireRoles`) | roles | — | leads | Use `/api/contacts` instead |
| GET | `/api/leads/stale`, `/client` ; POST `/bulk/reassign`, `/import` ; GET `/export` | Manager/admin | Cookie-only | manager/admin | — | leads | Server-only for sales |
| POST | `/api/leads/submit`, `/api/external-leads/submit`, `/api/instant-forms/{slug}/submit` | Public capture | Public | — | client by form | leads | Server-only |

### 3.4 Contacts / customers

| Method | Path | Purpose | Auth | Role | Tenant | Tables | Reuse |
|---|---|---|---|---|---|---|---|
| POST | `/api/contacts` | Create contact/lead with dedupe (409 duplicate) | Bearer | `canAccessClient`; SALESPERSON branch L229 | session.clientId (SUPER_ADMIN may pass clientId) L93–97 | contacts, leads, users, clients | Reuse as-is |
| GET | `/api/contacts/lookup?phone=` | Duplicate lookup | Bearer | SALESPERSON filtered by `canViewBuyerInDirectory` L59–69 | session.clientId | contacts, leads, users | Reuse as-is |
| GET | `/api/contacts/list`, `/export`; POST `/import` | Directory | Cookie-only (`requireSession`) | — | — | contacts | Reuse with auth change (list) |
| GET | `/api/contacts/{id}/timeline` | Contact timeline | Cookie-only | — | — | — | Reuse with auth change |
| GET/PATCH | `/api/clients/{id}/contacts/{cid}/communication-prefs` | Opt-in prefs | Bearer | client access | client_id | contacts | Reuse as-is |
| GET/PATCH | `/api/client/customers/{id}` | Customer hub | Cookie-only (`requireRoles`) | manager | — | contacts | Not for sales |

### 3.5 Conversations / messages / WhatsApp

| Method | Path | Purpose | Auth | Role | Tenant | Tables | Reuse |
|---|---|---|---|---|---|---|---|
| GET | `/api/inbox/conversations` | Inbox list | Bearer | SALESPERSON/CLIENT_MANAGER/SUPER_ADMIN (L13–19) + `requireClientDataAccess` CONVERSATIONS | session.clientId (SUPER_ADMIN via `?clientId`) | whatsapp_messages, leads, … | Reuse as-is |
| GET | `/api/inbox/conversations/{leadId}/messages` | Thread | Bearer | `canReadLead` scope CONVERSATIONS (L33) | lead ACL | whatsapp_messages (`056_whatsapp_inbox.sql` L17), message_logs, lead_events | Reuse as-is |
| POST | `/api/inbox/conversations/{leadId}/clear` | Clear unread | Bearer | — | lead | — | Reuse as-is |
| GET | `/api/inbox/conversations/{leadId}/company-context` | Context | Bearer (`canReadLead(req)` L55) | — | lead | — | Reuse as-is |
| PATCH | `/api/inbox/conversations/{leadId}/status` | Status | **Cookie-only** | — | — | — | Reuse with auth change |
| GET/POST/PATCH | `.../support-case`, POST `.../transfer-support` | Support | Cookie-only | — | — | — | Reuse with auth change (later) |
| GET/POST | `/api/inbox/quick-replies` | Quick replies | GET Bearer (`requireSessionFromRequest`); also uses cookie `requireSession` | — | client | — | Partial |
| GET | `/api/inbox/whatsapp-media/{messageId}` | Media proxy | Bearer (`canReadLead(req)` scope FILES L22) | — | lead | whatsapp_messages | Reuse as-is |
| POST | `/api/leads/{id}/send-message` | Send WA text | Bearer | `canModifyLead` | lead | message_logs etc. via `sendWhatsAppTextToLead` | Reuse as-is |
| POST | `/api/leads/{id}/send-media`, `/send-media/presign` | Send WA media | Bearer | `canModifyLead` | lead | — | Reuse as-is |
| POST | `/api/leads/{id}/send-asset` | Send package/project/document | Bearer | `canModifyLead` | lead | — | Reuse as-is |
| GET | `/api/whatsapp/connection` | Tenant WA connection status | Cookie-only (`requireWhatsAppTenantMember`) | permission | client | whatsapp_connections | Reuse with auth change |
| * | `/api/company/whatsapp/*` | Connect/disconnect gateway | Cookie-only admin | admin | — | — | Server-only |
| * | `/api/internal/whatsapp/*` | Gateway callbacks (`verifyInternalWhatsAppRequest`) | Internal | — | — | — | Server-only |

### 3.6 Social inbox

All routes use `requireSocialInbox(req, P.SOCIAL_INBOX_*)` → `requirePermission(p, req)` (Bearer-capable) and `loadVisibleConversation` (assignment visibility) — `lib/social-inbox/api-auth.ts` L16–37. Routes: `GET /api/social-inbox/workspace`, `GET /conversations/{id}`, `POST /conversations/{id}/reply|actions|suggest-reply`, `POST /bulk`, `POST /sync`, `GET/POST /connections`, `GET /oauth/start|callback`.
Reuse: workspace/conversation/reply/actions **Reuse as-is**; connections/oauth/sync **Server-only**; suggest-reply calls AI server-side (keep server-side).

### 3.7 Tasks / follow-ups / calendar / meetings

| Method | Path | Purpose | Auth | Notes | Reuse |
|---|---|---|---|---|---|
| GET | `/api/sales/tasks?view=mine|assigned|created|all` | Task list | Bearer | Derived from `leads` + `lead_events` (`lib/sales/tasks/sales-tasks-data.ts` L245–398); no dedicated tasks table | Reuse as-is |
| PATCH | `/api/leads/{id}` (`follow_up_date`) | Set/clear follow-up | Bearer | Real-estate follow-up discipline enforced L119–135 | Reuse as-is |
| PATCH | `/api/client/calendar/activities` | Move follow-up / owner | Bearer but **CLIENT_MANAGER/SUPER_ADMIN only** (L28–30) | — | Not for sales |
| POST, GET, PUT/POST, POST | `/api/sales/site-visits`, `/{visitId}`, `/assessment`, `/photos` | Pre-sale site visits (meetings) | Bearer (`solarActor`) | `sales_site_visits` (`20261006023000_solar_sales_workflow.sql` L35) | Reuse as-is |
| — | Meetings | No meetings table/API found; `CUSTOMER_MEETING` is a `work_project_visits` type (`20261003223000_work_project_field_operations.sql` L59); Copilot dedupes meeting reminders | Not found (dedicated) |
| GET | `/api/work-projects/my-work`; POST/PATCH `/{pid}/tasks[/{tid}]` | Post-sale work tasks | Bearer (`workProjectActor`) | `work_project_tasks` (`20261003223000_…` L23) | Reuse as-is |

### 3.8 Sales Copilot / AI

| Method | Path | Auth | Role / ACL | Reuse |
|---|---|---|---|---|
| GET | `/api/sales/copilot/conversations/{leadId}` | Bearer | `canReadLead(req)` | Reuse as-is |
| POST | `/api/sales/copilot/work-items/{itemId}` (approve/dismiss/snooze/retry/complete/choose) | Bearer | `canManageQuotationForLead` or `canModifyLead` (L36–43) | Reuse as-is |
| GET/PATCH | `/api/sales/copilot/settings` | Bearer | sales actor | Reuse as-is |
| POST/GET/DELETE | `/api/agent/sales/command` | Bearer (`resolveApiAuth`) | `canUseSalesCommand` (`sales-capabilities.ts` L37–47) | Reuse as-is |
| * | `/api/agent/*`, `/api/intelligence/*` | Mostly Bearer (`resolveApiAuth`) | various | Reuse selectively |
AI generation itself runs in `lib/sales-copilot/ai.ts` via `lib/agent/provider` — **Server-only**.

### 3.9 Deals / pipeline

| Method | Path | Auth | ACL | Reuse |
|---|---|---|---|---|
| GET | `/api/deals?scope=active|closed|all` | **Cookie-only** (`getServerSession` L11) | client_id; salesperson `owner_id = userId` (L49–55) | Reuse with auth change |
| GET/PATCH | `/api/deals/{id}` | Bearer (`canReadDeal`/`canModifyDeal`) | tenant + owner (`lib/sales/deals/permissions.ts` L82–92) | Reuse as-is |
| GET | `/api/client/pipeline`, `/{dealId}` | Cookie-only (`requireRoles`) | manager | Not for sales |
| GET | `/api/clients/{id}/acquisitions*` | Bearer | client access | Reuse as-is (real-estate acquisitions) |

### 3.10 Quotations / PDF / products

| Method | Path | Auth | ACL | Reuse |
|---|---|---|---|---|
| GET/POST | `/api/leads/{id}/quotations` | Bearer | `canManageQuotationForLead`: CLIENT_MANAGER any lead in own client; SALESPERSON assignee only (`quote-access.ts` L79–89) | Reuse as-is |
| GET/PATCH/DELETE | `/api/quotations/{id}` (optimistic lock `expected_updated_at` L72–77) | Bearer | `canManageQuotation` | Reuse as-is |
| GET | `/api/quotations/{id}/pdf` | Bearer | same; rendering via `renderQuotationOutput` | Reuse as-is (rendering Server-only) |
| POST | `/api/quotations/{id}/send`, `/request-approval`, `/approve`, `/revise`, `/duplicate`, `/revoke-link`; GET `/compare`, `/workspace` | Bearer | same | Reuse as-is |
| GET/POST | `/api/quotes/{token}`, `/pdf` | Public (customer link) | token | Server-only (customer-facing) |
| GET | `/api/clients/{id}/catalog` | Bearer (`requireClientAccessFromRequest`) | client; cost stripped via `resolveMarginVisibility` | Reuse as-is |
| GET/POST, PATCH/DELETE | `/api/clients/{id}/saved-items[/{itemId}]` | Bearer | client | Reuse as-is |
| GET | `/api/clients/{id}/quote-templates`, `/{tid}/preview` | Bearer (list/preview) | client | Reuse as-is |
| * | `/api/clients/{id}/quotation-settings`, `/quotation-packages`, `/quotation-approval-policies` | Cookie-only | manager | Reuse with auth change (read) |
| * | `/api/clients/{id}/products*` | Uses `hasCommercialPermission` (`lib/commercial/permissions`); auth style not confirmed | — | Not confirmed |

### 3.11 Real estate (summary)

Bearer: `/api/clients/{id}/buyer-searches[/{sid}]`, `/buyer-sales/*`, `/listings` (GET), `/listings/{lid}`, `/mandates`, `/acquisitions*`, `/transactions/{tid}/documents`, `/agent-supervision`, `/owners`. Cookie-only: `/api/clients/{id}/leads/{leadId}/real-estate`, `/viewings`, `/offers*`, `/transactions` (list/detail), `/listings/{lid}/marketing`, `/send-match`, `/developments/{did}`, `/contacts/{cid}/requirements`. Tables: `listings`, `viewings` (`082_real_estate_vertical.sql` L41, L107), `real_estate_buyer_searches`, `real_estate_buyer_introductions` (referenced in `lib/important-messages/feed-service.ts` L153–168). Reuse: Bearer ones as-is; cookie-only ones need auth change.

### 3.12 Solar / work projects

- Solar workflow: `GET/PUT/POST /api/sales/solar-workflow`, `GET/POST /api/sales/solar-workflow/lead`, site-visit routes — Bearer (`solarActor`). Table `sales_site_visits` + `deals.sales_commercial_intent` (`20261006023000_solar_sales_workflow.sql` L30–59).
- Work projects: all `/api/work-projects/**` — Bearer (`workProjectActor`). ACL `lib/work-projects/access.ts`: SALESPERSON sees projects where owner/deal owner/member (L18–29); create/cancel only manager/admin (L31–50). Tables `work_projects` (`20261003190000_work_projects.sql` L29), `work_project_tasks`, `work_project_visits` (`20261003223000_…` L23, L53).
- Reuse as-is.

### 3.13 Notifications / important messages

| Method | Path | Auth | Scoping | Reuse |
|---|---|---|---|---|
| GET | `/api/notifications?limit≤50` | Bearer | `user_id = auth.userId` (L31–46) — background path (no idle touch) | Reuse as-is |
| POST | `/api/notifications/mark-read` | Bearer | user | Reuse as-is |
| GET | `/api/important-messages` | Bearer; demo guests rejected (L10) | user/role/client via `loadImportantMessages` (notifications, platform_announcements, platform_announcement_reads, buyer introductions) | Reuse as-is |
| POST | `/api/important-messages/read` | Bearer | user | Reuse as-is |
| — | Server push (FCM) | **Not found** | — | Needs new mobile endpoint (device-token registration + server sender) |
| — | `/api/settings/test-notification` | No exported handler found (empty method list) | — | Broken/Placeholder |

### 3.14 Uploads / storage

- `POST /api/storage/presign` — Bearer (`resolveApiAuth`); checks `auth.clientId === clientId` unless SUPER_ADMIN (L62–67); content-type and size limits (L27–60). Purposes: hero/media/testimonial/logo/capability (project/portfolio oriented). Reuse as-is for media.
- `POST /api/storage/upload` — Bearer.
- `POST /api/leads/{id}/send-media/presign` — Bearer, lead ACL. Reuse as-is.
- `POST /api/sales/site-visits/{visitId}/photos`, `/api/work-projects/{pid}/visits/{vid}/photos` — Bearer.

### 3.15 Recordings / search

- **Recordings: Not found.** No call-recording table or API (grep of `app/api`, `lib`, `supabase/migrations`).
- `GET /api/search?q=` — **Cookie-only** (`getServerSession` L20); salesperson-scoped via `canActAsSalesperson` (L52). Reuse with auth change.

---

## 4. Data model (core tables used by salespeople)

All tables below use RLS **enabled with no policies**; the app uses the service role (comment in `supabase/schema.sql` L5, L278–289; `contacts` L25–26 of `048_customer_hub_contacts.sql`; `quotations` L101–107 of `051_quotations.sql`; `sales_site_visits` L96 of `20261006023000_…`). "RLS status" therefore = **enabled, no policies → effectively deny-all for anon/authenticated, full access for service role.** Only six migrations create any policy (`043_status.sql`, `042_marketing_submissions.sql`, `040_blog_posts.sql`, `023_project_milestones.sql`, `018_onboarding.sql`, `007_landing_page_builder.sql`) — none on CRM tables.

| Table | Key columns | Ref |
|---|---|---|
| `clients` | id, name, industry, slug, is_active, is_archived, response_time_limit_hours; `mode` team/solo; `assignment_mode` direct/pool; `dial_code`; `business_type` trades/real_estate; `commercial_flags`; `security_suspended_at` | `schema.sql` L12–34, L274–276; `046_client_mode.sql` L3; `049_clients_assignment_mode.sql` L9; `034_clients_dial_code.sql` L5; `082_real_estate_vertical.sql` L6–8; `20260826140000_commercial_foundation.sql` L10; `20260910120000_org_security_policy.sql` L24 |
| `users` | id, name, email, password (hash), role (SUPER_ADMIN/CLIENT_MANAGER/SALESPERSON), client_id, phone, is_active, avatar_url, notification_prefs, session_version, round_robin_order, also_sells | `schema.sql` L52–62, L268–272; `079_also_sells.sql` L3 |
| `user_sessions` | id, user_id, client_id, session_type WEB/MOBILE, session_version, last_seen_at, expires_at, revoked_at, revoked_reason, device_id, device_name, metadata | `20260909185020_user_sessions_security_events.sql` L5–22 |
| `security_events` | event_type, user_id, client_id, session_id, ip, ua, metadata | same file L34–44 |
| `user_mfa_methods`, `user_mfa_recovery_codes` | MFA | `20260909194216_account_security_mfa.sql` L23, L46 |
| `leads` | id, client_id, assigned_to_id, contact_id, source, status, form_data, name, phone, email, budget, project_type, follow_up_date, deal_value, is_archived, magic_token … | `schema.sql` L97–144; `001_initial_schema.sql` L42 |
| `contacts` | id, client_id, name, phone (E.164), email, lifecycle lead/customer, source, tags | `048_customer_hub_contacts.sql` L7–23 |
| `call_logs` | id, lead_id, user_id, outcome, notes, follow_up_date (+ later reach_outcome, result, reason, callback_at, assets_requested) | `schema.sql` L149–162; columns used in `app/api/leads/[leadId]/call-logs/route.ts` L15–17 |
| `lead_events` | timeline events | `028_lead_events.sql` L5 |
| `deals` | id, client_id, contact_id, originating_lead_id, owner_id, name, stage QUALIFIED…LOST, value_status, estimated values, next_action_at/label, won_value | `088_deals_lead_to_deal_architecture.sql` L8–50 |
| `quotations` | id, client_id, lead_id, quote_number, status, customer_*, subtotal, tax, total, currency, valid_until, prepared_by_id, pdf_url/key, sent_at (+ later deal_id, approval, sections…) | `051_quotations.sql` L48–75 |
| `quotation_line_items` | quotation_id, catalog_item_id, item_name, unit_price, quantity, amount, group_label, sort_order | `051_quotations.sql` L85–97 |
| `quotation_settings` | default_currency, default_validity_days, … | `093_quotation_enterprise_workspace.sql` L93–96 |
| `products` (v2), `product_catalog` (legacy) | catalog items | `20260826140000_commercial_foundation.sql` L82; `051_quotations.sql` L88 |
| `notifications` | user_id, type, message, read, lead_id (+ client_id, quotation_id, weekly_report_id, introduction_id) | `schema.sql` L210–223; columns in `app/api/notifications/route.ts` L43 |
| `platform_announcements` (+ `_reads`) | important messages | `20261018160000_platform_announcements.sql` L5 |
| `message_logs` | outbound WA/SMS/email audit | `schema.sql` L228–249; `012_message_logs.sql` L3 |
| `whatsapp_messages` | WA inbox | `056_whatsapp_inbox.sql` L17 |
| `sales_copilot_analyses`, `sales_copilot_work_items`, `sales_copilot_jobs` | Copilot | `20261010113000_sales_copilot.sql` L36, L53, L111 |
| `sales_goals` | goals | `086_sales_goals.sql` L4 |
| `follow_up_reminder_claims` | cron reminder dedupe | `084_follow_up_reminder_claims.sql` L3 |
| `sales_site_visits` | pre-sale visits | `20261006023000_solar_sales_workflow.sql` L35–56 |
| `work_projects`, `work_project_tasks`, `work_project_visits` | post-sale delivery | `20261003190000_work_projects.sql` L29; `20261003223000_…` L23, L53 |
| `listings`, `viewings` | real estate | `082_real_estate_vertical.sql` L41, L107 |
| `projects` | portfolio projects/media | `016_project_media_infrastructure.sql` L11 |
| `documents` | documents | `20260901180000_documents_phase_b.sql` L43 |
| Tasks / meetings / recordings | **Not found** as dedicated tables (tasks derived from leads + lead_events) | — |

---

## 5. Role and permission model

- **Roles**: `SUPER_ADMIN`, `CLIENT_MANAGER`, `SALESPERSON` (`schema.sql` L57); legacy `AGENCY_ADMIN` normalised to `SUPER_ADMIN` (`lib/auth.ts` L279–281). `clientMode` team/solo (`clients.mode`).
- **Sales capability**: `canActAsSalesperson` = SALESPERSON, or CLIENT_MANAGER with `also_sells` (`lib/auth/sales-capabilities.ts` L30–34). Round-robin eligibility mirrors this (L5–6, L49–57). `canUseSalesCommand` also admits plain managers and SUPER_ADMIN with a company (L37–47).
- **Lead ACL** (`lib/auth/permissions.ts`): read — tenant match first, managers read all in tenant, sales actors read own + unassigned in `pool`/`direct` mode (L94–115, L248–326); modify — assignee only for sales actors; plain managers read-only (`CLIENT_MANAGER_READ_ONLY`); SUPER_ADMIN writes denied unless impersonating (L57–92).
- **Quotation ACL**: broader than lead modify — any CLIENT_MANAGER in tenant can manage quotes (`quote-access.ts` L25–30, L79–82).
- **Deal ACL**: tenant + `owner_id` for sales actors (`lib/sales/deals/permissions.ts` L82–92).
- **RBAC permissions**: `lib/auth/rbac` (`requirePermission`, `hasPermission`) used for social inbox, team, staff access.
- **CLIENT_MANAGER alsoSells**: gets `/sales/*` pages (`middleware.ts` L337–345) and passes `requireSalesActor*`. Token claims must match DB `also_sells` or the token is rejected (`session-validation.ts` L111–119).
- **Demo guests**: separate cookie `DEMO_SESSION_COOKIE`; API allowlist enforced at edge (`lib/demo/guest-gate.ts` L120–139); `createAdminClient` returns a table-guarded proxy for guests (`lib/supabase/admin.ts` L21–51). Bearer clients never carry demo identity.
- **Impersonation**: web-only (`realUserId` in cookie JWT, validated as active SUPER_ADMIN with matching session_version — `session-validation.ts` L122–135). Mobile tokens have no `realUserId`; `resolveApiAuth` Bearer branch never sets `isImpersonating` (L87–97).
- **Support Access**: platform staff need active grants per organisation/scope for client data (`requireClientDataAccess`, `hasLeadSupportAccess` `permissions.ts` L186–202).
- **Billing suspension effect on APIs**: page middleware redirects suspended CLIENT_MANAGER/SALESPERSON to blocked pages (`middleware.ts` L351–362) but `/api/*` returns at L37–42, before that gate. Shared API auth (`resolveApiAuth`, `validateAuthClaims`, `api-guards.ts`) checks only `clients.is_active`, `is_archived`, `security_suspended_at` — **billing suspension is not enforced for Bearer API calls** (not found).

---

## 6. Server-only code (must never move to Android)

| Area | Evidence | Why |
|---|---|---|
| Service-role Supabase client | `lib/supabase/admin.ts` L62–83 (`SUPABASE_SERVICE_ROLE_KEY`); `lib/supabase/middleware-admin.ts` | Bypasses RLS; RLS has no policies, so any key in the app = full DB access |
| JWT signing secret | `NEXTAUTH_SECRET` in issuers and `resolveApiAuth.ts` L25–29 | Anyone with it can mint tokens for any user |
| AI providers | `lib/sales-copilot/ai.ts` → `lib/agent/provider*`; `lib/agent/provider-gateway.ts`, `provider-groq.ts`; env `ANTHROPIC_API_KEY` | Provider keys, cost control, prompt governance |
| WhatsApp (Meta Cloud / Twilio / QR gateway) | `lib/messaging/meta-whatsapp.ts`, `lib/whatsapp/providers/meta-cloud.ts`, `lib/whatsapp/send-text.ts`, `app/api/internal/whatsapp/*` (`verifyInternalWhatsAppRequest`); env `META_WHATSAPP_*`, `TWILIO_*`, `WHATSAPP_GATEWAY_*`, `WHATSAPP_SESSION_ENCRYPTION_KEY` | Tenant credentials, gateway shared secret |
| PDF rendering | `lib/quotations/layouts/render-output` used by `/api/quotations/{id}/pdf` | Templates, signatures, cost governance |
| Storage (R2) signing | `lib/storage/r2` (`generatePresignedUploadUrl`, `putObject`) | Bucket credentials — Android uses presigned URLs only |
| Webhooks | `/api/facebook/webhook`, `/api/internal/whatsapp/gateway-events`, `/api/social-inbox/oauth/callback`, `/api/integrations/zoho-books/oauth/callback` | Provider verification secrets |
| Crons | `/api/cron/*` gated by `CRON_SECRET` (`middleware.ts` L187–196): follow-up-reminders, check-followups, check-leads, viewing-reminders, weekly-digest, weekly-team-report, agent-proactive, whatsapp-campaigns, document-processing, daily, health | Scheduled jobs |
| Email | `RESEND_*` | Provider key |
| Lead ACL / tenant scoping | `lib/auth/permissions.ts`, `quote-access.ts`, `deals/permissions.ts`, `work-projects/access.ts` | Client-side checks are advisory only |

---

## 7. Integration matrix

| Feature | Existing API / data access | Tables | Authentication | Role rules | Android reuse |
|---|---|---|---|---|---|
| Authentication | `POST /api/sales/app/auth`; `POST /api/auth/mfa/login` (complete, `mobile_sales`); `POST /api/auth/session/logout` | users, user_sessions, security_events, security_rate_limits, MFA tables | Public issuer → HS256 Bearer (14 d, no refresh) | sales actor (sales auth); **none** on MFA complete | Reuse as-is (+ add role check to MFA complete; add refresh) |
| User profile | `GET/PATCH /api/users/me`, avatar/email/password; `GET /api/users/me/security-meta` | users, clients | me: Cookie-only; security-meta: Bearer | self | Reuse with auth change |
| Organisation settings | `/api/clients/{id}/company-profile`, `/profile`, `/quotation-settings` (cookie); `/api/sales/execution-settings` (Bearer) | clients, quotation_settings, sales_execution_settings, client_marketing_settings | Mostly cookie-only | manager edits; sales read | Needs new mobile endpoint (bootstrap) |
| Dashboard | `GET /api/sales/dashboard`, `/dashboard/workspace`, `/daily-plan`, `/attention/focus` | leads, call_logs, deals, quotations | Bearer | sales actor | Reuse as-is |
| Leads | `GET /api/sales/app/leads`, `/api/sales/leads`; `GET/PATCH /api/leads/{id}`; `/timeline`; `/call-logs`; `POST /log-call`; `/create-deal`; `POST /api/contacts` | leads, contacts, call_logs, lead_events | Bearer (claim/transfer/intelligence cookie-only) | assignee / pool rules | Reuse as-is (auth change for claim/transfer/intelligence) |
| Contacts | `POST /api/contacts`, `GET /api/contacts/lookup` (Bearer); `/list`, `/{id}/timeline` (cookie) | contacts, leads | Partial Bearer | tenant; buyer-visibility filter for SALESPERSON | Reuse as-is / auth change for list |
| Conversations | `GET /api/inbox/conversations`; social inbox workspace | whatsapp_messages, leads, social_inbox_* | Bearer | role list + Support Access; social RBAC | Reuse as-is |
| Messages | `GET /api/inbox/conversations/{leadId}/messages`; `POST /api/leads/{id}/send-message`, `/send-media`, `/send-asset`; media proxy | whatsapp_messages, message_logs | Bearer (status PATCH cookie-only) | `canReadLead`/`canModifyLead` | Reuse as-is |
| Tasks | `GET /api/sales/tasks`; work-project tasks | leads, lead_events, work_project_tasks | Bearer | sales actor / project membership | Reuse as-is |
| Follow-ups | `PATCH /api/leads/{id}` `follow_up_date`; `/api/sales/tasks` | leads, lead_events, follow_up_reminder_claims | Bearer | assignee | Reuse as-is |
| Meetings | `/api/sales/site-visits*`; work-project visits (CUSTOMER_MEETING) | sales_site_visits, work_project_visits | Bearer | solar/work-project ACL | Partial — no generic meetings API (Needs new mobile endpoint if required) |
| Sales Copilot | `GET /api/sales/copilot/conversations/{leadId}`; `POST /work-items/{id}`; `/settings`; `/api/agent/sales/command` | sales_copilot_* | Bearer | lead/quote ACL | Reuse as-is (AI server-only) |
| Opportunities | `GET /api/deals` (cookie); `GET/PATCH /api/deals/{id}` (Bearer) | deals, quotations, leads | Mixed | owner for sales | Reuse with auth change (list) |
| Quotations | `/api/leads/{id}/quotations`; `/api/quotations/{id}/*`; catalog, saved-items, templates | quotations, quotation_line_items, products, quotation_settings | Bearer | manager any; sales assignee | Reuse as-is |
| Real Estate | buyer-searches, listings, mandates, acquisitions (Bearer); lead real-estate, viewings, offers (cookie) | listings, viewings, real_estate_* | Mixed | client access + RE visibility rules | Reuse as-is / auth change |
| Solar | `/api/sales/solar-workflow*`, `/api/sales/site-visits*` | sales_site_visits, deals | Bearer | `solarActor` + service rules | Reuse as-is |
| Notifications | `GET /api/notifications`, `POST /mark-read`; `/api/important-messages` | notifications, platform_announcements(_reads) | Bearer | own user | Reuse as-is; push = Needs new mobile endpoint |
| Recordings | — | — | — | — | Not found |

---

## 8. Bootstrap / config candidates

There is **no single mobile bootstrap endpoint**. Candidates:

| Need | Existing source | Auth | Gap |
|---|---|---|---|
| User identity, role, clientId, clientMode, alsoSells, sessionId | Login response of `/api/sales/app/auth` L257–268 | — | Not re-fetchable after login except via token claims |
| Profile, notification prefs, client name | `GET /api/users/me` | Cookie-only | Needs Bearer |
| Home path / MFA enrolment state | `GET /api/auth/home` | Cookie-only | Web paths only; needs mobile variant |
| MFA / security state | `GET /api/users/me/security-meta` | Bearer | OK |
| Industry / business type | `clients.industry`, `clients.business_type` — returned joined on `GET /api/sales/app/leads` (`clients(name, industry, response_time_limit_hours)`) and `GET /api/leads/{id}` | Bearer | Indirect only |
| Currency | `quotation_settings.default_currency`; per-quote `currency` | via quotations | No direct endpoint |
| Timezone | `client_marketing_settings.timezone` / `agency_settings.default_timezone` resolved in `resolveClientSalesTimezone` (`lib/sales/intelligence/daily-plan-service.ts` L248–261) | internal | No direct endpoint |
| Modules / feature flags | `clients.commercial_flags` (read in catalog route L18–20); Copilot settings `/api/sales/copilot/settings`; agent settings `/api/agent/settings` | Bearer (copilot/agent) | Not aggregated |
| Daily targets / working hours | `GET /api/sales/execution-settings` | Bearer | OK |
| Nav badges | `unreadCount` from `/api/notifications` and `/api/important-messages`; follow-ups-today from `/api/sales/dashboard` (`numbers.followUpToday`, used by `sales-app/src/App.tsx` L72–75) | Bearer | No dedicated badge endpoint (Not found) |
| WhatsApp connected? | `GET /api/whatsapp/connection` | Cookie-only | Needs Bearer |

Recommendation: add `GET /api/sales/app/bootstrap` (Bearer, `requireSalesActorFromRequest`) aggregating user/profile, client (name, industry, business_type, mode, assignment_mode, dial_code, currency, timezone, flags), MFA state, WhatsApp connection status, and badge counts.

---

## Findings and risks

**Authentication / session**

1. **MFA-complete issues sales tokens without role check** — `app/api/auth/mfa/login/route.ts` L101–231: with `channel:"mobile_sales"` any MFA-verified user (incl. SUPER_ADMIN, plain CLIENT_MANAGER, or users without `clientId`) gets a mobile token. Route guards still apply per request, but the issuance contract is weaker than `/api/sales/app/auth` L97–109.
2. **`/api/cloud/app/auth` issues Bearer to any role** (no role check, L58–192), including SUPER_ADMIN; combined with `canAccessClient` SUPER_ADMIN bypass (`lib/auth/permissions.ts` L212–219) this gives a platform-admin Bearer token cross-tenant access to portfolio projects/media (`app/api/clients/[clientId]/projects/route.ts` L11) and client listing (`app/api/cloud/app/clients/route.ts` L16–25) without a Support Access grant.
3. **No refresh/rotation; 14-day bearer** (`session-policy.ts` L15, L60). Mitigated by server-side `user_sessions` validation and idle TTL, but a stolen token is valid until idle/absolute expiry or revocation.
4. **sales-app stores the token in plain Preferences** (`sales-app/src/lib/session.ts` L23) and **does not revoke server-side on logout** (`sales-app/src/lib/auth.ts` L58–60).
5. **MFA login rate limit is in-memory** (`lib/auth/security-rate-limit.ts` L8) — ineffective across serverless instances.
6. **Cookie-before-Bearer precedence** in `resolveApiAuth.ts` L104–173 — a WebView with a web cookie would override the Bearer identity.
7. **Cookie session callback fails open on DB outage** (`lib/auth.ts` L302–309); Bearer path throws instead (`session-validation.ts` L70, L173–175 → `resolveApiAuth` catch → null).

**Authorisation / tenant isolation**

8. **No RLS policies; service role everywhere** (`schema.sql` L278–289; `lib/supabase/admin.ts`). Any missing app-level filter is a cross-tenant leak. No defense-in-depth.
9. **Billing suspension not enforced on APIs** — `middleware.ts` L37–42 returns before the billing gate L351–362; no API helper checks subscription status. A suspended tenant's salespeople keep full mobile API access.
10. **`canReadDeal` gives non-impersonating SUPER_ADMIN unconditional read** (`lib/sales/deals/permissions.ts` L69–71, demo branch L40–42), unlike `canReadLead` which requires a Support Access grant (`permissions.ts` L290–296).
11. **`/api/sales/app/leads` filters by `assigned_to_id` only** (L30–35), no `client_id` filter. Low risk because token client must match DB (`session-validation.ts` L116), but stale assignments across tenants would surface.
12. **Copilot work-item existence oracle** — `app/api/sales/copilot/work-items/[itemId]/route.ts` loads the item (L33–34) before auth is resolved; unauthenticated callers can distinguish 404 vs 401. Low (UUIDs).
13. **`/api/agent/sales/command` accepts a `companyFallback`** for clientId (L13–25); SUPER_ADMIN with any company passes `canUseSalesCommand`. Whether Support Access is checked downstream: **not confirmed**.
14. **Portfolio projects POST has no role restriction** — any tenant user (incl. SALESPERSON) can create projects (`app/api/clients/[clientId]/projects/route.ts` L22–27). Not confirmed whether intended.

**Cookie-only routes a salesperson app needs** (Reuse with auth change): `GET /api/deals`; `GET/PATCH /api/users/me` (+avatar/email/password); `GET /api/auth/home`; `GET /api/search`; `GET /api/activity`; `PATCH /api/inbox/conversations/{leadId}/status`; `POST /api/leads/{id}/claim`; `POST /api/sales/quick-log`; `POST /api/leads/{id}/log-whatsapp-open`; `POST /api/sales/retargeting/dismiss`; `POST /api/leads/{id}/transfer`; `GET/POST /api/leads/{id}/intelligence`, `/handover-summary`, `/recovery-message`; `GET /api/contacts/list`, `/api/contacts/{id}/timeline`; `GET /api/whatsapp/connection`; `DELETE /api/auth/session/logout`; real-estate `leads/{id}/real-estate`, `viewings`, `offers`.

**Unused / dead**

- `isPublicApiPath` allowlists `/api/whatsapp/gateway` (`middleware.ts` L454) but no route exists under `app/api/whatsapp/` other than `connection` — stale public allowlist entry.
- `app/api/settings/test-notification/route.ts` exports no HTTP handler matched by `export (async) function GET|POST|…` — Placeholder/Broken (not confirmed by runtime).
- Bearer-capable but not used by sales-app: `/api/sales/tasks`, `/daily-plan`, `/goals`, `/reports`, `/attention/*`, `/copilot/*`, inbox, social inbox, solar, work projects, `/api/important-messages`.

---

## Implications for Android

1. **Authenticate with the existing Bearer contract.** `POST /api/sales/app/auth` → store token in EncryptedSharedPreferences/Keystore; send `Authorization: Bearer`. Use `https://www.segmiq.com` (not apex). Send `deviceId`/`deviceName` (the server supports them; sales-app does not). Use OkHttp **without** a cookie jar.
2. **Implement MFA from day one**: handle `{mfaRequired, challengeId, challengeToken}` → `POST /api/auth/mfa/login` `{action:"complete", channel:"mobile_sales", …}`; handle `mfaEnrolmentRequired` tokens (403 `MFA_ENROLMENT_REQUIRED`) by sending users to web or implementing `/api/auth/mfa` setup. Server should add the sales-role check to MFA complete first.
3. **Logout must call `POST /api/auth/session/logout`** with the Bearer. Treat any 401 as session end (MFA-unsatisfied also returns 401).
4. **Send `x-segmiq-activity: background`** on polls so idle timeout reflects real use.
5. **Reuse as-is** the sales-app endpoint set plus: `/api/sales/tasks`, `/daily-plan`, `/goals`, `/execution-settings`, inbox conversations/messages, send-message/media, social inbox, deals/{id}, copilot, solar/site visits, work projects, important messages, storage presign.
6. **Request backend changes before Android GA**: Bearer support for `GET /api/deals`, `/api/users/me*`, `/api/search`, lead claim/transfer/intelligence, inbox status, quick-log, WhatsApp connection status; a `/api/sales/app/bootstrap` endpoint; a token refresh endpoint (or sliding renewal) bound to `user_sessions`; FCM device-token registration (`POST /api/sales/app/devices`) and a server-side sender wired into the existing notification creation paths; API-level billing-suspension gate (e.g. in `requireSalesActorFromRequest`).
7. **Never** embed `SUPABASE_SERVICE_ROLE_KEY`, `NEXTAUTH_SECRET`, AI/WhatsApp/R2/Resend/Twilio credentials, or talk to Supabase/Postgres directly. With no RLS policies, direct DB access cannot be made safe.
8. Keep server authoritative for ACL: the app may hide UI by role (`role`, `alsoSells` from login), but every write must go through the existing lead/quote/deal ACL routes.
