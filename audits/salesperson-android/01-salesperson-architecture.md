# 01 — SegmiQ Salesperson Architecture (for the Android "SegmiQ Sales" app)

## Scope

This report covers how a salesperson gets into SegmiQ and what decides the interface they see once inside. It is written for the team building the native Kotlin/Jetpack Compose "SegmiQ Sales" app.

1. Login end to end: the web form, the MFA prepare and complete steps, the next-auth credentials provider, the JWT claims, post-login home resolution, session liveness checks, idle timeout and impersonation.
2. Roles, `/sales/*` reachability, `CLIENT_MANAGER` + `also_sells`, solo mode compared with team mode, and lead assignment modes.
3. Which salesperson layouts and shells exist, and how the shell is chosen. The navigation inventory itself is covered by another report.
4. Organisation context and tenant isolation.
5. Industry identification.
6. Feature flags, plans, packages, billing gating and demo gating.
7. **The critical question:** what determines the salesperson interface after login.

## Method

- This is a read-only code inspection of `d:\Users\ddsta\Documents\segmiq` (Next.js 14 app router, next-auth JWT, Supabase/Postgres).
- I read every file and line range cited below. Files under `/docs` were used only as hints.
- **Runtime verification: not performed.** No app, database or test was run, so every status below is based on code alone.
- Line numbers point at the file as it stood when I read it.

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

## 1. Salesperson login flow end to end

### 1.1 Web login sequence

| Step | What happens | Evidence | Status |
|---|---|---|---|
| 1. Prepare | `LoginForm` POSTs `{action:"prepare", email, password}` to `/api/auth/mfa/login`. | `app/login/LoginForm.tsx` L131-166 | Integrated |
| 2. Password check | The route calls `verifyCredentials()`, which reads `public.users` by email, checks `is_active`, verifies the password hash, then reads `clients.mode` to get `clientMode`. If the DB is unreachable it returns 503. | `app/api/auth/mfa/login/route.ts` L59-81; `lib/auth.ts` `verifyCredentials` L41-101; `lib/supabase/auth-rest.ts` `fetchClientMode` L91-102 | Integrated |
| 3a. No MFA | The route returns `{mfaRequired:false}`. The form then calls next-auth `signIn("credentials", …)`. | route L83-86; `LoginForm.tsx` L168-180 | Integrated |
| 3b. MFA enrolled | The route creates a login challenge and returns `challengeId` and `challengeToken`. The form switches to a TOTP or recovery-code step and POSTs `{action:"complete", channel:"web"}`. | route L88-98; `LoginForm.tsx` L109-129, L159-166 | Integrated |
| 4. Credentials provider (no-MFA path) | `authorize()` does the following, in order: DB rate limit (10 attempts per 15 min per email hash + IP); `verifyCredentials`; refuses if `userNeedsMfaChallenge` (MFA-enabled accounts must use the complete step); runs `mustEnrollMfa` and, if true, creates a restricted session; creates a `user_sessions` row (`createUserSession`, type `WEB`); records security events; returns the user with `sessionId` and `mfaEnrolmentRequired`. | `lib/auth.ts` L111-234 (rate limit L119-136, MFA refusal L160-171, enrolment L174-176, session row L179-191) | Integrated |
| 4'. MFA complete (web) | The route verifies the challenge, re-reads the `users` row, creates a `user_sessions` row with `mfa_verified_at`, then writes the next-auth cookie directly with `setSessionToken`. | `app/api/auth/mfa/login/route.ts` L114-198; `lib/auth/session-token.ts` `setSessionToken` L44-68 | Integrated |
| 5. Home resolution | After authentication, the form calls `GET /api/auth/home?callbackUrl=…`. A 403 means `no_client`, and the form signs out and goes to `/login?reason=no_client`. A 401 means session expired. A 200 returns `{home}`, which the form navigates to. | `LoginForm.tsx` L52-84; `app/api/auth/home/route.ts` L20-59 | Integrated |
| 6. Middleware | Every page request after this goes through the role, MFA, session and billing gates described in 1.5. | `middleware.ts` L256-363 | Integrated |

### 1.2 JWT claims

The `jwt` callback (`lib/auth.ts` L262-285) writes these claims at sign-in. `setSessionToken` writes the same set (`lib/auth/session-token.ts` L49-61).

| Claim | Source | Notes |
|---|---|---|
| `userId` | `users.id` | |
| `role` | `users.role` | Legacy `AGENCY_ADMIN` is rewritten to `SUPER_ADMIN` (L279-281). |
| `clientId` | `users.client_id` | Tenant key (see section 4). |
| `clientMode` | `clients.mode` (`team`/`solo`), read once at sign-in | **Never re-validated.** The comment at L282-283 says it is not re-queried on refresh. `validateAuthClaims` does not compare it either. |
| `alsoSells` | `users.also_sells` | Re-validated on every request. A mismatch invalidates the session (`lib/auth/session-validation.ts` L112-120). |
| `sessionVersion` | `users.session_version` | Global "revoke all" switch. |
| `sessionId` | `user_sessions.id` | Required. Legacy tokens without it fail closed (session-validation L144-158; middleware L540-541). |
| `mfaEnrolmentRequired` | `mustEnrollMfa` | Set only on the credentials path. `setSessionToken` (MFA complete and impersonation) does not write it. |
| `email`, `name` | `users` | |
| `realUserId`, `realUserName` | `null` at login. Set to the admin's id and name during impersonation. | `app/api/agency/impersonate/route.ts` L139-151 |

Session strategy is `jwt` with `maxAge = JWT_MAX_AGE_SEC`, which is 336 h, i.e. 14 days (`lib/auth.ts` L237; `lib/auth/session-policy.ts` L16, L60). The cookie is `__Secure-next-auth.session-token` on the `.APP_DOMAIN` domain in production (`lib/auth.ts` L239-260).

The `session` callback (`lib/auth.ts` L286-350) calls `validateAuthClaims(…, {touchActivity:false})`. If validation fails, it blanks the session fields; it does not throw. If the DB is down, it keeps the signed claims (L301-309).

### 1.3 Mobile (Bearer) login

This is the path the Android app will use, so it matters most.

| Item | Detail | Evidence | Status | Android priority |
|---|---|---|---|---|
| Dedicated sales-app login | `POST /api/sales/app/auth` with `{email, password, deviceId?, deviceName?}`. It rate-limits, runs `verifyCredentials`, requires `canActAsSalesperson` (403 otherwise), and requires a `clientId` (403 otherwise). | `app/api/sales/app/auth/route.ts` L46-109 | Integrated | Critical |
| MFA on mobile | If MFA is enabled, the route returns `{mfaRequired, challengeId, challengeToken, expiresAt}`. The client must then call `POST /api/auth/mfa/login` with `{action:"complete", channel:"mobile_sales", deviceId, deviceName}`, which returns `{token, user}`. | sales-app auth L111-120; mfa/login L106, L200-231 | Integrated | Critical |
| Restricted enrolment token | If the org policy requires MFA and the user is not enrolled, the route returns `{mfaEnrolmentRequired:true, token, user}`. The token carries `mfaEnrolmentRequired:true`, and every CRM API refuses it: middleware returns 403 `MFA_ENROLMENT_REQUIRED` at L497-512, and `resolveApiAuth` returns null. | sales-app auth L136-202; `middleware.ts` L473-518; `lib/auth/resolveApiAuth.ts` L86 | Integrated | High |
| Token format | HS256 JWT signed with `NEXTAUTH_SECRET`. Claims: `userId, role, clientId, clientMode, alsoSells, sessionVersion, sessionId, name`. Expiry is `JWT_MAX_AGE_SEC` (14 days). `user_sessions.session_type = 'MOBILE'`. | sales-app auth L204-256 | Integrated | Critical |
| Token refresh | **Not found.** No refresh route exists under `app/api/**` (a glob for `*refresh*` matched nothing). The app must log in again after expiry, idle timeout or revocation. | — | Not found | High |
| Mobile logout | `POST /api/auth/session/logout` with a Bearer header revokes that `user_sessions` row. `assertBrowserOrigin` lets a request through without an `Origin` header when a Bearer header is present. | `app/api/auth/session/logout/route.ts` L21-73; `lib/auth/origin-check.ts` L52-62 | Integrated | High |
| Existing hybrid app | `sales-app/` is a Capacitor/Vite app that calls `/api/sales/app/auth`. It treats any response without a `token` as a failure, so **MFA-enabled users cannot sign in to it** (the `mfaRequired` branch shows "Invalid email or password."). | `sales-app/src/lib/auth.ts` L25-45; `sales-app/capacitor.config.ts` (exists) | Partial | Reference only |

### 1.4 How a Bearer request is authenticated server-side

`resolveApiAuth(req)` (`lib/auth/resolveApiAuth.ts` L103-173) tries three things in order:

1. The next-auth cookie session, re-validated with request context.
2. A demo-guest cookie.
3. A Bearer token (`verifyBearerToken`, L31-101).

All three paths call `validateAuthClaims` (`lib/auth/session-validation.ts` L88-198), which checks:

- the user exists and `is_active`;
- role, clientId and alsoSells match the DB;
- `session_version` matches (for impersonation, the real admin's version);
- the `user_sessions` row is present, not revoked, not expired and not idle (`validateUserSession`, `lib/auth/user-sessions.ts` L134-205);
- the client is not inactive, archived or security-suspended (L160-184).

After validation, `evaluateMfaAssurance` and `assertMfaApiAccess` run (`lib/auth/mfa/assurance.ts` L34-104).

**Important for Android:** only routes that call `getAuthFromRequest(req)`, `resolveApiAuth(req)` or the `*FromRequest` guards accept Bearer tokens:

- `requireSessionFromRequest` — `lib/api-guards.ts` L78-96
- `requireRolesFromRequest` — L131-155
- `requireSalesActorFromRequest` — L179-200

Routes that use `getServerSession(authOptions)`, `requireSession()`, `requireRoles()` or `requireSalesActor()` (L59-75, L110-128, L158-176) are **cookie-only**.

Examples of cookie-only routes that a salesperson would need:

| Route | Evidence |
|---|---|
| `POST /api/leads/[leadId]/claim` | `requireSalesActor()` at L10 |
| `GET /api/deals` | `getServerSession` at L11 |
| `/api/sales/quick-log` | — |
| `/api/leads/[leadId]/create-deal` | — |
| `GET/PATCH /api/users/me` | `requireSession()` at L36, L81 |
| `/api/clients/[clientId]/company-profile` | — |
| RE `listings`, `viewings` and `offers` routes | — |

Examples of Bearer-capable routes:

- `/api/sales/dashboard` (L7-22)
- `/api/sales/leads`
- `/api/sales/quotes`
- `/api/sales/tasks`
- `/api/sales/app/leads`
- `/api/leads/[leadId]`
- `/api/sales/solar-workflow` (`lib/sales/solar-workflow/http.ts` L5-9)

### 1.5 Middleware gates for pages (cookie)

| Gate | Behaviour | Evidence |
|---|---|---|
| API branch | For `/api/*`, middleware runs only the demo-guest API gate and the MFA enrolment gate. It does no role routing, session-alive check or billing check. | `middleware.ts` L37-42, L473-518 |
| Root `/` | Authenticated users are redirected to `homeForRole(role, clientMode)`. | L170-178 |
| Demo guest page gate | Runs before the next-auth token check. | L252-254; `lib/demo/guest-gate.ts` L148-176 |
| No token | Redirect to `/login?callbackUrl=…`. | L261-266 |
| MFA restricted session | Redirect to the enrolment page: `/sales/profile` for SALESPERSON, `/client/settings/security` for CLIENT_MANAGER. | L282-285, L424-440 |
| Session version | Edge PostgREST read of `users.session_version` (2 s timeout). A mismatch or missing user clears the cookie and redirects to `/login?reason=session`. Transient failure fails open. | L297-310; `lib/supabase/middleware-admin.ts` L11, L89-101; L391-422 |
| `user_sessions` alive | The row must exist, have a matching `user_id`, not be revoked, not be expired and not be idle; otherwise redirect to login. Transient failure fails open. | L311-315; `middleware-admin.ts` L116-147 |
| `/sales/*` | Allowed when `role === "SALESPERSON"` or (`CLIENT_MANAGER` and `alsoSells`); otherwise redirect to `homeForRole`. Solo users hitting `/sales/dashboard` go to `/solo/dashboard`. | L337-345 |
| `/solo/*` | Allowed only when `SALESPERSON` and `clientMode === "solo"`. | L332-336 |
| Billing | When `role` is `CLIENT_MANAGER` or `SALESPERSON`, the user is not impersonating, the path is not exempt and `clientId` is set, middleware calls `fetchMiddlewareCrmBillingAccessStatus`. If that returns `"suspended"`, the user goes to `/sales/blocked` (or `/solo/blocked`, or `/client/blocked`). Read failures fail open. | L286-295, L351-362; `middleware-admin.ts` L163-180 |

### 1.6 Post-login home resolution

- `homeForRole(role, clientMode)` (`lib/auth/impersonation.ts` L8-16) returns:
  - `/dashboard` for SUPER_ADMIN;
  - `/client/dashboard` for CLIENT_MANAGER, **even when `alsoSells` is true**;
  - `/solo/dashboard` for SALESPERSON in solo mode;
  - `/sales/dashboard` for SALESPERSON in team mode;
  - `/login` for anything else.
- `postLoginPath` (`lib/auth/post-login-redirect.ts` L25-41) uses a sanitized same-host `callbackUrl` when one is present. It returns `/login?reason=no_client` for SALESPERSON or CLIENT_MANAGER without a `clientId`.
- `/api/auth/home` (`app/api/auth/home/route.ts` L39-49) sends MFA-enrolment-required users to `/sales/profile` (SALESPERSON).
- Status: **Integrated**. For Android: the app has no web home resolution. It should use `user.role`, `user.alsoSells` and `user.clientMode` from the login response. The home decision itself (the dashboard variant) is described in section 7. Priority: **High**.

### 1.7 Session version, `user_sessions` and idle timeout

| Aspect | Value / behaviour | Evidence |
|---|---|---|
| Absolute TTL | 336 h (14 days) for all roles | `lib/auth/session-policy.ts` L16-22 |
| Idle TTL | 336 h (14 days) for all roles, measured from `last_seen_at` | L25-28 |
| Org override | `clients.security_policy.idleTtlHours` and `absoluteTtlHours` override the defaults at session creation and are stored in `user_sessions.metadata.idleTtlMs` | `lib/auth/user-sessions.ts` L65-83; `lib/auth/org-security-policy.ts` L79-80 |
| Activity touch | `last_seen_at` is updated at most every 5 min. Background paths (`/api/notifications*`, `/api/presence`, `/api/agent/jobs*`, `/api/whatsapp/gateway*`) and the header `x-segmiq-activity: 0` do **not** extend idle. | `session-policy.ts` L14, L64-86; `user-sessions.ts` L194-203 |
| Expiry / idle side effect | On expiry or idle, the server revokes the row with reason `SESSION_EXPIRED` or `IDLE_TIMEOUT` | `user-sessions.ts` L158-188 |
| Revoke-all | Bumping `users.session_version` invalidates every token (middleware L308; validation L136-138) | |

Status: **Integrated**. Android implications:

- Send `x-segmiq-activity: 0` on polling calls.
- Treat a 401 from any API as "re-login".
- The 14-day JWT expiry is the hard upper bound.
- Priority: **High**.

### 1.8 Impersonation

| Aspect | Detail | Evidence |
|---|---|---|
| Who can impersonate | Only an active `SUPER_ADMIN` with permission `PLATFORM_IMPERSONATE` | `app/api/agency/impersonate/route.ts` L79-94 |
| Who can be impersonated | Active `CLIENT_MANAGER` or `SALESPERSON` users who have a `client_id` | `lib/auth/impersonation.ts` L25-33 |
| Session mechanics | The admin's current session is revoked (`IMPERSONATION_START`). A new `user_sessions` row is created for the target with `metadata.realUserId` and an 8 h expiry. The cookie is rewritten with the target's claims plus `realUserId` and the admin's `sessionVersion`. | route L109-151; `IMPERSONATION_TTL_MS` L5 |
| Validation | `validateAuthClaims` requires the real user to be an active SUPER_ADMIN and checks that the admin's `session_version` matches | `session-validation.ts` L122-135 |
| Billing bypass | Impersonating admins skip the billing gate | `middleware.ts` L295 |
| Mobile | Web-only (it writes a cookie). The Bearer path has no impersonation. | — |

Status: **Integrated (web)**. Android priority: **Low**.

---

## 2. Roles, `/sales/*` access, solo/team and assignment modes

### 2.1 Role enum

| Value | Where defined | Can reach `/sales/*`? | Evidence |
|---|---|---|---|
| `SUPER_ADMIN` | `types/index.ts` L1; DB check in `supabase/migrations/083_super_admin_agency_managed.sql` L60 | No. Redirected to `/dashboard`. | `middleware.ts` L337-341 |
| `CLIENT_MANAGER` | same | Only when `users.also_sells = true` | L338 |
| `SALESPERSON` | same | Yes (team mode). In solo mode, `/sales/dashboard` redirects to `/solo/dashboard`. | L338-344 |
| `AGENCY_ADMIN` (legacy) | Original migration `001_initial_schema.sql` L32; normalised to SUPER_ADMIN in code | No | `lib/auth/roles.ts` L9-16 |

### 2.2 `CLIENT_MANAGER` with `also_sells`

- **Column:** `users.also_sells boolean default false`. A DB check allows it only when `role = 'CLIENT_MANAGER'` (`supabase/migrations/079_also_sells.sql` L3, L12-13).
- **Capability check:** `canActAsSalesperson()` returns true for SALESPERSON, or for CLIENT_MANAGER with `alsoSells` (`lib/auth/sales-capabilities.ts` L30-34). Every `/sales/*` page re-checks it server-side. For example, `app/sales/dashboard/page.tsx` L14-18 redirects to `/login` when the check fails.
- **Home page:** these managers still land on `/client/dashboard` (`homeForRole`). `/sales/*` is a secondary portal for them.
- **Lead ACL:** an `alsoSells` manager can *read* every lead in the client (`lib/auth/permissions.ts` L105 and L302-304), but can only *modify* leads assigned to them (`evaluateLeadModifyAccess` L77-90).
- **Solar board:** the board treats `CLIENT_MANAGER` as a manager (team-wide), because the API passes `mine` only for `SALESPERSON` (`app/api/sales/solar-workflow/route.ts` L22; `lib/sales/solar-workflow/service.ts` L138-140, L355-356).
- **RBAC profile:** `MANAGER_BASE` plus `ALSO_SELLS_EXTRAS` (`lib/auth/rbac/role-profiles.ts` L120-131, L144-147).
- **Toggling `also_sells` logs the user out**, because `validateAuthClaims` flags the claim mismatch (`target_mismatch`, `session-validation.ts` L112-120).
- Status: **Integrated**. Android priority: **High**. The app must support this role, and the sales-app login already accepts it (`app/api/sales/app/auth/route.ts` L97-102).

### 2.3 Solo mode compared with team mode

| Aspect | Solo | Team | Evidence |
|---|---|---|---|
| Storage | `clients.mode = 'solo'` | `clients.mode = 'team'` (default) | `supabase/migrations/046_client_mode.sql` L1-4 |
| Claim | `clientMode`, set at login and never refreshed | same | `lib/auth.ts` L88-89, L267, L282-283 |
| Home | `/solo/dashboard` | `/sales/dashboard` | `lib/auth/impersonation.ts` L12-13 |
| Pages | `/solo/dashboard`, `/solo/billing`, `/solo/blocked`; every other salesperson page is under `/sales/*` | `/sales/*` | `app/solo/**` (4 pages); `middleware.ts` L332-345 |
| Who | Only SALESPERSON. A CLIENT_MANAGER in a solo client still goes to `/client/dashboard`. | — | `middleware.ts` L333; `impersonation.ts` L11 |
| Dashboard | `fetchSoloDashboardData` + billing alert, inside `SalesAppShell` | `getSalesDashboardData` → `SalesDashboard` | `app/solo/dashboard/page.tsx` L19-70; `app/sales/dashboard/page.tsx` L13-67 |
| Billing | The solo salesperson can see company billing | Team salespeople are denied | `lib/billing/client-access.ts` L22-33 |
| Industry context | **None.** `app/solo/layout.tsx` (L1-5) does not mount `CompanyWorkspaceProvider`, so `/solo/dashboard` always renders the default context (`businessType:"trades"`, `solarWorkflow:false`). | Context comes from `app/sales/layout.tsx` | `components/company/CompanyWorkspaceContext.tsx` L18-23 |

Status: **Integrated, with the industry gap on `/solo/dashboard` (Partial)**. Android priority: **Medium**.

### 2.4 Lead assignment modes

| Mode | Meaning | Salesperson effect | Evidence |
|---|---|---|---|
| `direct` | The manager picks an assignee | A salesperson may read **unassigned** leads of their own client and may claim them | `evaluateLeadReadAccess` `lib/auth/permissions.ts` L108-111; claim route L61-67 |
| `pool` | Unassigned leads are claimable by anyone on the team | Same as `direct` for reading and claiming | same |
| `round_robin` | Leads are auto-assigned (DB default since migration 058) | Unassigned leads are **not** readable, and claim returns 403 | `supabase/migrations/049_clients_assignment_mode.sql` L8-10; `058_restore_round_robin_assignment.sql` L6-19; claim L61-67 |

Where the mode reaches the UI and APIs:

- The mode is passed into `SalesAppShell` as `assignmentMode` and into `useAddHubSheet` (`components/sales/shell/SalesAppShell.tsx` L192, L220-221). The leads page reads it from `clients.assignment_mode` (`app/sales/leads/page.tsx` L47-57).
- The salesperson **leads directory only lists leads assigned to the user** (`lib/sales/leads-directory/leads-data.ts` L3, L335).
- The only UI caller of the claim API is `components/inbox/TeamInbox.tsx` L241.
- The claim route is cookie-only.

Status: **Partial**. Pool and claim exist in the API, but the salesperson leads list never shows pool leads. Android priority: **Medium**.

---

## 3. Salesperson layouts and shells

| Component | Role | Evidence |
|---|---|---|
| `app/sales/layout.tsx` (`SalesRootLayout`) | Server layout for every `/sales/*` route. It reads `clients.business_type` and `clients.sales_workflow_preset` through the service-role client (or the pinned demo workspace for guests) and mounts `CompanyWorkspaceProvider businessType solarWorkflow`. It renders **no visual chrome**. | L9-33 |
| `components/company/CompanyWorkspaceContext.tsx` | Client context exposing `{businessType, terminology, isRealEstate, solarWorkflow}`. It normalises anything other than `real_estate` to `trades`. | L25-45; `lib/terminology.ts` L69-71 |
| `components/sales/shell/SalesAppShell.tsx` (`SalesAppShell`) | The visual shell. Each page renders it itself; it is not mounted by the layout. It includes the desktop `SalesSidebar`, `SalesMobileTopBar`, `SalesBottomNav`, `SalesMoreSheet`, the quick-actions sheet, `PresenceHeartbeat`, `NotificationBell`, `GlobalSearch`, the important-messages dock and the guided course. | L153-388 (sidebar L284-295, mobile top bar L297-307, bottom nav and more sheet L346-371) |
| `components/sales/pipeline/SalesAppShell.tsx` | Compatibility re-export of the shell above | L1-6 |
| `components/layouts/SalesLayout.tsx`, `components/layouts/SoloLayout.tsx` | Legacy pass-through wrappers that render `children` only | `SalesLayout.tsx` L7-19; `SoloLayout.tsx` L7-19 |
| `components/sales/pipeline/PipelinePageShell` | Pipeline page wrapper around `SalesAppShell` | Used at `app/sales/pipeline/page.tsx` L90, L128, L288 |
| `lib/sales/sales-shell-props.ts` `loadSalesShellProps` | Shared server loader for shell props (badges, unread count, avatar, `isSolo`) | L14-43 |
| `app/solo/layout.tsx` | Pass-through. **No industry provider.** | L1-5 |

### How the shell variant is chosen

There is one shell component. Its *contents* are chosen by these inputs:

- `isSolo`, a page prop derived from `session.clientMode`, e.g. `app/sales/dashboard/page.tsx` L62 and `lib/sales/sales-shell-props.ts` L40.
- `realEstate`, a page prop, OR-ed with `workspace.isRealEstate` (`SalesAppShell.tsx` L223-224).
- `demoGuest`, which hides search, notifications and quick actions (L235-249).
- The navigation components read `businessType` and `solarWorkflow` from context and call `resolveSalesNavItems(isSolo, businessType, {solarWorkflow})` and `salesNavSectionOrder(...)` (`components/sales/navigation/SalesSidebar.tsx` L49-58; `SalesBottomNav.tsx` L72-74; `lib/sales/navigation/sales-nav-config.ts` L367-532).

Status: **Integrated**. Android priority: **Critical**. The app needs the same three inputs (solo, real estate, solar) to build its navigation.

---

## 4. Organisation context and tenant isolation

### 4.1 Where `clientId` comes from

| Source | Detail | Evidence |
|---|---|---|
| Login | `users.client_id` goes into the JWT `clientId` | `lib/auth.ts` L87, L266 |
| Per-request re-validation | The claim must equal the DB `users.client_id`; otherwise `target_mismatch` | `lib/auth/session-validation.ts` L110-120 |
| Server pages | `getOperationalSession()` returns the next-auth session or a demo guest session, and refuses a request that has both | `lib/auth/operational-session.ts` L15-26 |
| APIs | `getAuthFromRequest` / `resolveApiAuth` (cookie, then demo, then Bearer) | `lib/auth/getAuthFromRequest.ts` L11-54; `lib/auth/resolveApiAuth.ts` L103-173 |
| Policy helpers | `requireTenantClientId`, `resolveAuthorizedClientId` (a body or query `clientId` that differs from the session's gives 404 for tenant users), `assertSameTenant` | `lib/auth/tenant-context.ts` L31-75 |
| `[clientId]` routes | `canAccessClient(role, sessionClientId, requestedClientId)`, where SUPER_ADMIN is always true | `lib/auth/permissions.ts` L212-219; `lib/api-guards.ts` L98-108 |

### 4.2 RLS compared with service role

- **Every DB access goes through the service-role key.**
  - `createAdminClient()` (`lib/supabase/admin.ts` L46-51) and the Edge PostgREST helpers (`lib/supabase/middleware-admin.ts` L61-77) both use `SUPABASE_SERVICE_ROLE_KEY`.
  - No anon or user-scoped Supabase client exists in `lib/`, `app/`, `components/` or `middleware.ts`. A grep for `createServerClient`, `createBrowserClient` and `SUPABASE_ANON_KEY` returned no matches.
- RLS is enabled on tables, e.g. `supabase/migrations/20261006023000_solar_sales_workflow.sql` L96-102, which also revokes `anon` and `authenticated` access. In practice, RLS is defence-in-depth against direct client access only.
- **Tenant isolation is enforced only in application code**, through explicit filters such as:

| Filter | Example |
|---|---|
| `.eq("client_id", session.clientId)` | `app/api/deals/route.ts` L43-44; `lib/sales/solar-workflow/service.ts` L293, L300, L306, L312 |
| `.eq("assigned_to_id", userId)` | `lib/sales/leads-directory/leads-data.ts` L335; `app/api/sales/app/leads/route.ts` L33 |
| `.eq("owner_id", userId)` | `lib/sales/get-sales-dashboard-data.ts` L729; `app/sales/pipeline/page.tsx` L171 |
| Post-load ACL | `canReadLead` / `canModifyLead`, `lib/auth/permissions.ts` L139-326 |

- Demo guests get a Proxy-wrapped admin client that restricts tables and denies `rpc`, `storage` and `auth` (`lib/supabase/admin.ts` L21-44).

Status: **Integrated (application-level)**. Android priority: **Critical**. Every API the app calls must derive the tenant from the token and never trust a client-supplied `clientId`.

### 4.3 Salesperson visibility (own records compared with all)

| Resource | Salesperson sees | `alsoSells` manager sees | Evidence |
|---|---|---|---|
| Leads (read) | Assigned to them. Unassigned leads of their client also readable when mode is `direct` or `pool`. | All leads in the client | `lib/auth/permissions.ts` L94-115, L290-325 |
| Leads (modify) | Only assigned to them | Only assigned to them | L57-92 |
| Leads directory / app list | `assigned_to_id = me` | same | `leads-data.ts` L335; `api/sales/app/leads/route.ts` L33 |
| Deals | `owner_id = me` | `/api/deals`: own by default, any owner via `?ownerId`. `/sales/deals/[id]` page: any deal in their client. | `app/api/deals/route.ts` L49-55; `app/sales/deals/[dealId]/page.tsx` L47-51 |
| Dashboard | Own deals and leads | same | `lib/sales/get-sales-dashboard-data.ts` L725-782 |
| Solar board | Leads or deals where they are assignee or owner | Team-wide | `lib/sales/solar-workflow/service.ts` L355-356 |
| RBAC labels | `LEADS_READ_ASSIGNED`, `DEALS_READ_ASSIGNED`, `PROJECTS_READ_ASSIGNED` | `*_READ_ALL` + extras | `lib/auth/rbac/role-profiles.ts` L16-50, L53-131 |

Note: dashboard and pipeline lead/deal queries filter by `assigned_to_id` or `owner_id` **without** an extra `client_id` filter (e.g. `get-sales-dashboard-data.ts` L764-782; pipeline `page.tsx` L168-172). They are scoped by user id, which is safe as long as a user belongs to exactly one client. That is true today, because `users.client_id` is a single column.

---

## 5. Industry identification

### 5.1 Every industry-like identifier found in code

| Identifier | Allowed values | Storage | Migration | Evaluated by | Drives salesperson UI? |
|---|---|---|---|---|---|
| `clients.business_type` | `trades` (default), `real_estate` | `clients.business_type text NOT NULL DEFAULT 'trades' CHECK IN ('trades','real_estate')` | `supabase/migrations/082_real_estate_vertical.sql` L6-8 | `normalizeBusinessType` / `isRealEstate` (`lib/terminology.ts` L65-71); `app/sales/layout.tsx` L18-24; `lib/sales/get-sales-dashboard-data.ts` L1120-1133; `app/sales/pipeline/page.tsx` L60-68; `lib/real-estate/gating.ts` L5-14 | **Yes.** It is the primary switch. |
| `clients.sales_workflow_preset` | `GENERAL_TRADES` (default), `SOLAR_INSTALLATION` | `clients.sales_workflow_preset text NOT NULL DEFAULT 'GENERAL_TRADES'` + check constraint | `supabase/migrations/20261006023000_solar_sales_workflow.sql` L6-14 | `isSalesWorkflowPreset` (`lib/sales/solar-workflow/types.ts` L86-88); `readSalesWorkflowPreset` / `companyUsesSolarWorkflow` (`service.ts` L142-157); `app/sales/layout.tsx` L25-26 | **Yes.** It is the secondary switch and is ignored when the company is real estate. |
| `clients.mode` | `team`, `solo` | `clients.mode` | `046_client_mode.sql` L1-4 | JWT `clientMode` | Yes (solo shell and home); not an industry |
| `clients.workspace_mode` + `demo_industry` + `demo_scenario` | mode `production` / `demo`. Industries in the catalogue: `tyres`/`rossi`, `vehicle_hire`/`bsa_mobility` | `clients` columns | `supabase/migrations/20260924120000_demo_workspaces.sql` L5-18 | `lib/demo/mode.ts` L42-108; `lib/demo/template-catalog.ts` L17-42; `lib/demo/provider.ts` L18-49 | Demo data only. See report 06. |
| `clients.industry` | Free text (`text not null`) | `clients.industry` | `001_initial_schema.sql` L9 | Settings dropdown `INDUSTRY_OPTIONS` (`lib/settings/company-settings-config.ts` L129-140). Read into lead joins (`app/api/sales/app/leads/route.ts` L32) and AI and company-brain context (`lib/company-brain/serialize.ts` L41). | **No** salesperson UI branching found |
| `company_brain_settings.business_kind` | `manufacturer, distributor, wholesaler, installer, service_provider, rental_company, contractor, dealership, property_agency, other` | `company_brain_settings.business_kind` | `099_company_brain.sql` L22-27 | `lib/company-brain/serialize.ts` L42, L53-55 (AI prompt guardrail) | **No.** AI agent context only. |
| Quotation `template_layout_key` | `standard`, `residential-premium-solar` | quotation template rows | — | `lib/quotations/layouts/types.ts` L1-2; `registry.ts` L82-96, L136-138; `QuotationWorkspace.tsx` L396, L1040 | Per-quotation layout only, not per company |
| Important-message audience `industry` | Compared with the viewer's `business_type` | `platform_announcements.industry` | `20261018160000_platform_announcements.sql` L11-12 | `lib/important-messages/model.ts` L163 | Message targeting only |

**Not found as identifiers anywhere in production code:** construction, wholesale/distribution, machinery sales/hire and automotive/tyres. The exceptions are:

- the free-text `clients.industry` dropdown label "Construction";
- `business_kind` values used for AI context;
- the demo templates `tyres` and `vehicle_hire`.

### 5.2 Precedence

1. **Demo data provider.** If `clients.workspace_mode = 'demo'`, data loaders return the demo dataset first. Examples: `getSalesDashboardData` (`lib/sales/get-sales-dashboard-data.ts` L706-712) and `/api/sales/leads` (L40-47).
   - Demo guests (`session.demoGuest`) skip the real-estate and solar page branches (`app/sales/pipeline/page.tsx` L68, L119).
   - The layout and navigation still use the pinned `business_type` and `sales_workflow_preset` (`app/sales/layout.tsx` L13-16).
2. **Real estate:** `business_type === 'real_estate'`. This wins over solar in:
   - navigation (`sales-nav-config.ts` L371, L390);
   - pipeline (`app/sales/pipeline/page.tsx` L68 runs before L119);
   - the deal page (`app/sales/deals/[dealId]/page.tsx` L83-86);
   - the shell grouping (`SalesSidebar.tsx` L56; `SalesMoreSheet.tsx` L141).
3. **Solar:** `sales_workflow_preset === 'SOLAR_INSTALLATION'` (only when not real estate).
4. **General / trades:** everything else, including all other industries.

---

## 6. Flags, plans, packages, billing and demo gating

| Mechanism | What it is | Affects salesperson nav or pages? | Evidence | Status |
|---|---|---|---|---|
| CRM plans `starter` / `growth` / `scale` | Pricing, seat limits and marketing feature lists | **No.** Seats are enforced only when a manager adds users. | `lib/billing/plans.ts` L10-58; seat check `app/api/clients/[clientId]/users/route.ts` L174-175 | Backend only (for salesperson purposes) |
| `subscriptions.status` + overdue invoices + `platform_grace_periods` | Billing access | **Yes, all or nothing.** Suspended → `/sales/blocked` or `/solo/blocked`. No partial feature gating. | `middleware.ts` L286-295, L351-362; `lib/supabase/middleware-admin.ts` L163-180 | Integrated |
| `/sales/blocked` page | Lock screen | It checks only `subscriptions.status === 'suspended'` and otherwise redirects to `/sales/dashboard`. Middleware also returns `"suspended"` for an overdue invoice past grace with no platform grace, even when the subscription row is still active. **That combination looks like a redirect loop** (not runtime-confirmed). | `app/sales/blocked/page.tsx` L16-26 vs `middleware-admin.ts` L172-179 | Broken (suspected) |
| `lib/packages/*` | **Quotation product packages** (component availability), not entitlements | No | `lib/packages/availability.ts` (type `PackageComponentAvailability`, L3-14), `lib/packages/service.ts` | N/A |
| `RE_AGENCY_OPERATIONS` env flag | Turns real-estate commissions, handover and participants on or off | Only RE agency API (`app/api/clients/[clientId]/agency/route.ts`). Nav items are not hidden by it. | `lib/real-estate/feature-flags.ts` L6-9 | Backend only |
| `WHATSAPP_TEMPORARY_WEB_ENABLED` | Temporary WhatsApp Web connect | Manager settings only | `lib/whatsapp/feature-flags.ts` L2 | N/A for salesperson |
| `PLATFORM_COMMERCIAL_WRITES_ENABLED` and similar | Platform admin commercial tooling | No | `lib/commercial/plan-change.ts` L80 | N/A |
| Generic feature-flag / entitlement / module system | — | **Not found.** A grep for `entitlement`, `feature_flag`, `enabled_modules` and `module_key` found only marketing pricing text. | — | Not found |
| Demo guest gating | A guest session (cookie `segmiq_demo_session`) may see only an allowlisted set of pages. SALESPERSON guests: dashboard, pipeline, deals, inbox, leads, quotes, tasks, followups, calendar, reports, won-lost, goals, command, toolbox, social-inbox. Other `/sales/*` pages redirect to `/demo/unavailable`. | **Yes, for demo guests only** | `lib/demo/allowlist.ts` L6-28; `lib/demo/guest-gate.ts` L148-176 | Integrated |
| RBAC permission profiles | Fixed role → permission lists | Used by API guards, not by navigation | `lib/auth/rbac/role-profiles.ts` L16-150 | Integrated (APIs) |

Conclusion: **no plan, package, flag or module setting changes the salesperson navigation or pages for production customers.** The only things that do are billing suspension (whole portal blocked) and demo-guest allowlisting.

---

## 7. Critical question: what determines the salesperson interface after login

### Answer

**It is a combination of role, client mode and two industry columns on `clients`, all evaluated server-side on every request. Plans, packages, feature flags and per-user permissions do not change the navigation or pages.**

### Precedence chain

| # | Input | Source | Decides | Functions / files |
|---|---|---|---|---|
| 0 | Authentication validity | JWT + `users` + `user_sessions` + `clients` (active / suspended) | Whether the user gets in at all | `middleware.ts` L256-315; `validateAuthClaims` `lib/auth/session-validation.ts` L88-198 |
| 1 | MFA enrolment | `mustEnrollMfa` (org `security_policy`) | Forced to `/sales/profile` only | `middleware.ts` L282-285; `lib/auth/mfa/service.ts` L389-425 |
| 2 | Billing | `subscriptions` + `invoices` + `platform_grace_periods` | Whole portal blocked | `middleware.ts` L351-362 |
| 3 | Role + `alsoSells` | `users.role`, `users.also_sells` | Whether `/sales/*` is reachable; home (`/client/dashboard` for managers); lead read scope | `middleware.ts` L337-341; `canActAsSalesperson` `lib/auth/sales-capabilities.ts` L30-34; `homeForRole` `lib/auth/impersonation.ts` L8-16 |
| 4 | Client mode | `clients.mode` (frozen in JWT at login) | Solo home `/solo/dashboard`; dashboard nav href; solo billing | `homeForRole`; `resolveSalesNavItems` `sales-nav-config.ts` L381-388 |
| 5 | Demo workspace | `clients.workspace_mode`, `demo_industry`, `demo_scenario` + guest cookie | Demo dataset; guest page allowlist; stage labels | `lib/demo/provider.ts` L105-120; `lib/demo/allowlist.ts` L6-28; `lib/demo/stage-labels.ts` L14-21 |
| 6 | Industry: real estate | `clients.business_type = 'real_estate'` | RE navigation (sections Main / Acquisition / Buyer & tenant / Agency / More tools / System); RE dashboard (`AgentDailyWorkspace`); RE pipeline; RE-only pages; "Inquiry/Agent/Viewing" terminology | `app/sales/layout.tsx` L18-24 → `CompanyWorkspaceContext.tsx` L34-40 → `resolveSalesNavItems` L390-532; `SalesDashboard.tsx` L63, L100-124; `get-sales-dashboard-data.ts` L1120-1133; `lib/real-estate/gating.ts` L5-7 |
| 7 | Industry: solar | `clients.sales_workflow_preset = 'SOLAR_INSTALLATION'` (when not real estate) | Solar navigation grouping (Overview / Sales / Field & delivery / Intelligence / Tools) including Projects and My Work; Solar Pipeline board; site-visit, project and work pages; deal → work-project handoff | `app/sales/layout.tsx` L25-26; `sales-nav-config.ts` L302-374; `app/sales/pipeline/page.tsx` L119-145; `app/sales/projects/page.tsx` L18; `app/sales/work/page.tsx` L19; `app/sales/deals/[dealId]/page.tsx` L83-86 |
| 8 | Lead assignment mode | `clients.assignment_mode` | The add-lead sheet's behaviour; whether unassigned leads are readable or claimable | `app/sales/leads/page.tsx` L47-57; `permissions.ts` L108-111 |
| — | Plan / packages / flags / RBAC | — | **No effect on salesperson UI** | Section 6 |

The `/sales/dashboard` variant is decided **only** by `business_type`: real estate gives `AgentDailyWorkspace`, anything else gives the general dashboard (`components/dashboard/sales/SalesDashboard.tsx` L63, L100-195). Solar does **not** change the dashboard.

Note that two code paths look at `business_type`:

- **Navigation** uses the layout context.
- **Dashboard content** uses `data.realEstate`, which comes from a separate `clients` read in `getSalesDashboardData`.

Both read the same column, so they agree. Android should still fetch the value once and drive both from it.

---

## Findings and risks

1. **Salespeople can change company-wide settings, including the industry.**
   - `PATCH /api/clients/[clientId]/company-profile` allows any role for which `canManageClientProfile` is true, and that function includes `SALESPERSON` (`lib/auth/permissions.ts` L222-224).
   - The request schema accepts `business_type`, `assignment_mode`, `slug`, `name`, `owner_email` and more (`app/api/clients/[clientId]/company-profile/route.ts` L9-34, L57-65, L100-101).
   - The error text says "Only managers can edit company profile", which contradicts the check. The RBAC profile for SALESPERSON has no `SETTINGS_MANAGE` (`role-profiles.ts` L16-50).
   - This is an in-tenant privilege escalation risk. It may be intentional for solo operators, but the route does not restrict it to solo. Not runtime-verified.
2. **Tenant isolation is application-only.**
   - All reads and writes use the service-role key (`lib/supabase/admin.ts`), so RLS is bypassed everywhere.
   - Any route that forgets a `client_id`, `owner_id` or `assigned_to_id` filter leaks data across tenants.
   - Many user-scoped queries rely on `assigned_to_id` / `owner_id` alone. That is safe today because each user has one `client_id`.
3. **Two auth families.**
   - Many salesperson-relevant APIs are cookie-only (`getServerSession`, `requireSession`, `requireRoles`, `requireSalesActor`), so they reject Bearer tokens.
   - Examples: claim lead (`app/api/leads/[leadId]/claim/route.ts` L10), `GET /api/deals` (L11), `/api/users/me` (L36), RE listings, viewings and offers.
   - Android cannot use these without server changes.
4. **`clientMode` is frozen in the JWT and never re-validated** (`lib/auth.ts` L282-283; `session-validation.ts` does not check it). Switching a client between solo and team takes effect only after re-login.
5. **`also_sells` changes force logout** (`session-validation.ts` L112-120). This is acceptable, but the app should show it as "session ended".
6. **There is no API that exposes workspace configuration to Bearer clients.**
   - `business_type` and `sales_workflow_preset` are read server-side in the layout and pages. `GET /api/clients/[clientId]/company-profile` returns `business_type`, `sales_workflow_preset` and `assignment_mode`, but it is cookie-only (`getServerSession`, `route.ts` L36-55).
   - The Bearer-capable proxies are `GET /api/sales/dashboard` (`realEstate` is non-null when the company is real estate) and `GET /api/sales/solar-workflow` (returns `preset`).
7. **`/solo/dashboard` has no industry context.** `app/solo/layout.tsx` does not mount `CompanyWorkspaceProvider`, so a real-estate or solar solo operator gets trades navigation on the solo home.
8. **Suspected redirect loop on billing.** Middleware can return `"suspended"` because of overdue invoices, while `/sales/blocked` only accepts `subscriptions.status === 'suspended'` and otherwise redirects to `/sales/dashboard` (see section 6).
9. **MFA-complete issues mobile tokens without checking the sales role.**
   - `/api/auth/mfa/login` with `channel:"mobile_sales"` returns a Bearer token for any role (L200-231).
   - The role check lives only in `/api/sales/app/auth`. A user can call `prepare`, then `complete` directly, and obtain a token for a non-selling role.
   - Server-side API guards still enforce roles, so impact is low.
10. **Pool and claim are not visible to salespeople.** The leads directory lists only assigned leads, and the claim API is cookie-only and called only by the team inbox.
11. **The existing Capacitor `sales-app` cannot complete MFA** (`sales-app/src/lib/auth.ts` L31-45).
12. **The idle timeout is effectively 14 days** unless the org sets `security_policy.idleTtlHours` (`session-policy.ts` L16-28). There is also no refresh-token flow.
13. **A real-estate agent can still reach `/sales/quotes`.** The navigation hides it (`sales-nav-config.ts` L509), but `app/sales/quotes/page.tsx` has no `business_type` guard (only `canActAsSalesperson` at L52). That is "UI only" hiding.

## Implications for Android

1. **Login (Critical).**
   - Use `POST /api/sales/app/auth`.
   - Handle three response shapes: `{token,user}`, `{mfaRequired, challengeId, challengeToken}` and `{mfaEnrolmentRequired:true, token}`.
   - Complete MFA with `POST /api/auth/mfa/login {action:"complete", channel:"mobile_sales", deviceId, deviceName}`.
   - Store the token in encrypted storage. There is no refresh, so re-login on 401 or after 14 days.
2. **Bootstrap call (Critical).**
   - After login you need `role`, `alsoSells`, `clientMode` (from the login response), plus `business_type`, `sales_workflow_preset` and `assignment_mode`.
   - No Bearer endpoint returns all three workspace values today. Request a small Bearer-capable `GET /api/sales/app/workspace` (or make `company-profile` GET accept Bearer) instead of inferring them from `/api/sales/dashboard` and `/api/sales/solar-workflow`.
3. **Interface resolution (Critical).** Mirror the server precedence:
   1. Demo workspace → demo data.
   2. Real estate → RE app.
   3. Solar → solar app.
   4. Otherwise → general app.
   5. Apply solo on top (solo home and billing).
   - Do not key anything off plan, packages or `clients.industry`.
4. **Role handling (High).** Support SALESPERSON and CLIENT_MANAGER with `alsoSells`. For managers, leads are readable team-wide but writable only when assigned, and the solar board is team-wide.
5. **API coverage (High).** Inventory each API the app needs against the cookie-only list in section 1.4. Cookie-only routes need migrating to `*FromRequest` guards before Android can use them.
6. **Session hygiene (High).**
   - Send `x-segmiq-activity: 0` on background polling.
   - Call `POST /api/auth/session/logout` with the Bearer token on sign-out.
   - Treat 401 as session end and 403 `MFA_ENROLMENT_REQUIRED` as "finish enrolment on the web".
7. **Billing (Medium).** Bearer APIs do **not** run the billing gate; it is page-middleware only. A suspended company's salesperson may keep using the APIs from Android. Decide whether the app should check billing status itself (needs an endpoint) or whether the server should enforce it in the API guards.
8. **Tenant safety (Critical).** Never send `clientId` as an authority. All new mobile endpoints must use `requireSalesActorFromRequest` and scope by `session.clientId` / `userId`.
