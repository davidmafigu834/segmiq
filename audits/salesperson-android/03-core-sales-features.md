# 03 — Core sales features

**Scope:** the salesperson's core CRM work in the SegmiQ web app — leads and contacts, pipeline and deals, quotations (Part A), and the WhatsApp Sales Hub, Social Inbox, Sales Copilot, tasks/follow-ups/calendar and notifications (Part B). Real-estate and solar specialisations are covered in `04-real-estate-module.md` and `05-solar-module.md`; endpoint-level auth detail is in `07-apis-database-and-permissions.md`.

**Method:** read-only static inspection of source and migrations. Every claim cites the files and lines that were read. Runtime verification was **not performed**, apart from one dashboard observation (2026-10-29), which is quoted where used.

**Status vocabulary (used throughout this audit):** Integrated (UI calls the backend, traced in code) · Backend only · UI only · Partial · Placeholder/hardcoded · Broken · Not found.
**Android priority:** Critical · High · Medium · Low.

**Mobile authentication note:** "Bearer" means the route accepts the mobile JWT issued by `POST /api/sales/app/auth`. "Cookie-only" means it accepts only the web next-auth session, so it needs a backend change before a native client can call it.

## Contents

- Part A — Leads, contacts, pipeline, deals and quotations
- Part B — WhatsApp Sales Hub, Social Inbox, Sales Copilot, tasks and notifications

---



---

## Part A — Leads, contacts, pipeline, deals and quotations

**Scope:** salesperson-facing lead → contact → deal → quotation functionality of the SegmiQ web app (Next.js 14 App Router, next-auth, Supabase/Postgres), as input for the native Android "SegmiQ Sales" app.

**Method:** read-only code inspection. Every claim cites files/lines actually read. Docs (`SEGMIQ_LEAD_TO_DEAL_ARCHITECTURE.md`, `SEGMIQ_COMPANY_LEADS.md`, …) were treated as hints only.

**Runtime verification: Not performed (code inspection only).**

Status vocabulary: Integrated | Backend only | UI only | Partial | Placeholder/hardcoded | Broken | Not found.
Android priority: Critical | High | Medium | Low.

---

### A.0 Auth model relevant to every route below

| Helper | File / line | Accepts |
|---|---|---|
| `requireSession` | `lib/api-guards.ts` L59 | Cookie only (`getServerSession`) |
| `requireRoles` | `lib/api-guards.ts` L110 | Cookie only |
| `requireSalesActor` | `lib/api-guards.ts` L158 | Cookie only |
| `requireSessionFromRequest` | `lib/api-guards.ts` L78 | Cookie **or Bearer JWT** |
| `requireClientAccessFromRequest` | `lib/api-guards.ts` L98 | Cookie or Bearer |
| `requireRolesFromRequest` | `lib/api-guards.ts` L131 | Cookie or Bearer |
| `requireSalesActorFromRequest` | `lib/api-guards.ts` L179 | Cookie or Bearer |
| `getAuthFromRequest(req)` | `lib/auth/getAuthFromRequest.ts` | "Cookie session first (web), then Bearer JWT (mobile apps)" via `resolveApiAuth` |
| Raw `getServerSession(authOptions)` in a route | various | Cookie only |

- **Mobile login already exists:** `POST /api/sales/app/auth` (`app/api/sales/app/auth/route.ts`).
  - Takes email/password/deviceId/deviceName; rate limited to 10 per 15 min (L67-81).
  - Requires `canActAsSalesperson` (L97).
  - MFA challenge returns `challengeId`/`challengeToken` (L111-120); an enrolment-required restricted-token variant is at L140-201.
  - Creates a `user_sessions` row (`sessionType "MOBILE"`) and issues an HS256 JWT signed with the server's NextAuth secret (L242-255).
- `canActAsSalesperson` = `SALESPERSON`, or `CLIENT_MANAGER` with `alsoSells` (`lib/auth/sales-capabilities.ts` L30-34).
- **Lead access policy** (`lib/auth/permissions.ts`):
  - `evaluateLeadModifyAccess` L57-92:
    - Non-impersonating SUPER_ADMIN is denied.
    - Tenant mismatch returns 404.
    - Non-selling CLIENT_MANAGER is read-only.
    - A sales actor must be the assignee.
  - `evaluateLeadReadAccess` L94-115: a salesperson reads assigned leads, plus unassigned leads when `clients.assignment_mode` is `pool`/`direct`.
  - `canModifyLead` (L138-180) and `canReadLead` (L248-326) are Bearer-capable. SUPER_ADMIN read needs a LEADS support-access grant (L290-296).
  - `canReassignLeads` L117-127.
- **Database access:** all server code uses the Supabase service-role admin client. RLS is enabled without policies, so authorization lives entirely in app code (`supabase/migrations/048_customer_hub_contacts.sql` L25-26; `028_lead_events.sql` L53-56).
- **Demo short-circuit:** many `/api/sales/*` routes call `loadDemoDatasetForClient` and return demo data (e.g. `app/api/sales/won-lost/route.ts` L34-40, `app/api/sales/tasks/route.ts` L20-26).

---

### A.1 Lead lifecycle

#### A.1.1 Lead statuses

Code (`types/index.ts` L34-44) and DB (`088_deals_lead_to_deal_architecture.sql` L95-108 `leads_status_check`) define:

| Status | Meaning in current model |
|---|---|
| `NEW` | Default on insert (`lib/leads/createLead.ts` L439 `initialStatus ?? NEW`) |
| `CONTACTED` | First real contact (call log `reached` while NEW → `lib/call-log-save.ts` L56) |
| `QUALIFIED` | Call result `qualified` (`lib/call-log-save.ts` L53) — required before deal creation |
| `CONVERTED_TO_DEAL` | Set by RPC `create_deal_from_lead` (088 L377-386) |
| `NOT_QUALIFIED` | Call result `not_qualified` (L52), stores `not_qualified_reason` (L161) |
| `NEGOTIATING`, `PROPOSAL_SENT`, `WON`, `LOST` | Marked deprecated in types, **still written** (see A.4 and A.6) |

`LeadLifecycleStatus` is at `types/index.ts` L47-52.

**Call-log transitions** (`resolveNextStatus`, `lib/call-log-save.ts` L42-63):
- `no_answer` and `call_back` never change status.
- `won`/`lost` call results deliberately do **not** close the lead ("Won/Lost belong on Deals", L54-55).

**Legacy usage still in the codebase:**
- The older `sales-app/src/lib/types.ts` (L1-8, L10-22) uses the legacy statuses.
- The salesperson leads-directory stage filter (`lib/sales/leads-directory/filters.ts` L29-38) uses `NEGOTIATING/PROPOSAL_SENT/WON/LOST` and has no `QUALIFIED`/`CONVERTED_TO_DEAL` filter.

**Status: Partial.** The new model is integrated, but legacy statuses are still written and filtered.

#### A.1.2 Lead sources

| Layer | Values |
|---|---|
| DB enum (latest `leads_source_check`, `20261004140000_customer_portal.sql` L4-10) and `types/index.ts` L5-14 | `LANDING_PAGE, FACEBOOK, MANUAL, REFERRAL, WHATSAPP_INBOUND, WEBSITE, FACEBOOK_AD, INSTAGRAM, CUSTOMER_PORTAL` |
| Earlier versions of the constraint | `026`, `056`, `082`, `20260919120000_social_inbox.sql` |
| Original `supabase/schema.sql` L97-122 | Outdated: only `LANDING_PAGE/FACEBOOK/MANUAL` |
| UI "hub source" labels (`components/sales/AddToHubSheet.tsx` L40) | `Referral, Walk-in, Phone call, WhatsApp, Repeat customer, Other` (free-text `source` in `POST /api/contacts`) |
| Real-estate hub sources | `HUB_RE_SOURCES` (`lib/real-estate/marketing.ts` L307-319), mapped by `hubSourceToReType` L321-322 / `leadSourceFromReType` L100-106 |
| Directory filter buckets | `LEADS_SOURCES` (`lib/sales/leads-directory/filters.ts` L19-27) |

More source details:
- "In-person" hub sources `Walk-in` and `Phone call` default to `CONTACTED` (`lib/customer-hub/recent-status.ts` L155).
- Walk-in requires an `intakeOutcome` (`app/api/contacts/route.ts` L211-223; `lib/walk-in-intake.ts` L23, L39+).

#### A.1.3 Creation and ingest paths

**Core helper:** `createLead` in `lib/leads/createLead.ts`. Steps in order:
1. Facebook lead-id dedup (L262-272).
2. Client inactive/archived checks (L274-283).
3. Phone normalisation via `normalizePhoneForWhatsApp` (L287-294).
4. Open-lead dedup with re-enquiry merge (L310-332, handler L118-231).
5. Assignment (L334-370).
6. Contact find-or-create (L372-415).
7. Insert (L435-464).
8. `logLeadCreated` (L494-503).
9. Notifications (L505-550).
10. Prospect WhatsApp confirmation for non-MANUAL sources (L553-598).

| Path | Method + route | Auth | Bearer? | Notes | Status | Android |
|---|---|---|---|---|---|---|
| Salesperson manual lead/customer (Customer Hub) | `POST /api/contacts` | `requireSessionFromRequest` (L65) | **Yes** | Details below | Integrated | **Critical** |
| Duplicate lookup before create | `GET /api/contacts/lookup` | `requireSessionFromRequest` (L12) | Yes | Called by `AddToHubSheet.tsx` L128 | Integrated | High |
| Manager/admin manual lead | `POST /api/leads/manual` | `requireRoles(["SUPER_ADMIN","CLIENT_MANAGER"])` (L23) | No | Schema L8-20; `normalizeToE164` (L51); source `MANUAL` (L80). **Salespeople cannot use it** | Integrated (manager) | Low |
| Event capture | `GET/POST /api/events/capture` | `requireSessionFromRequest` | Yes | See A.5 | Integrated | High |
| Website/integration API | `POST /api/external-leads/submit` | API key via `Authorization: Bearer sk_live_…` or `x-api-key` (L43-52), hashed vs `clients.website_integration_api_key_hash` | n/a (server-to-server) | Rate limit 120/min (L80-90); soft-fails with HTTP 200; calls `createLead` (L208) | Integrated | Low (not app-facing) |
| Public profile form | `POST /api/leads/submit` | Public (`profileSlug`, L30) | n/a | `createLead` | Integrated | Low |
| Facebook webhook/backfill, instant forms, public submit, social inbox | `app/api/facebook/webhook`, `facebook/backfill`, `public/submit-lead`, `instant-forms/[slug]/submit`, `lib/social-inbox/actions.ts` | various | n/a | All call `createLead` | Integrated | Low |
| WhatsApp inbound | (webhook) `lib/whatsapp/inbound.ts` | n/a | n/a | Direct insert L318-330; `findOpenLeadByPhone` + `pickAssigneeForInbound` | Integrated | Low |
| Customer portal | `lib/portal/service.ts` L822 | n/a | n/a | Direct insert | Integrated | Low |
| CSV import | `POST /api/leads/import` | `requireSession` | No | Direct insert L136 | Integrated (web) | Low |

**`POST /api/contacts` details** (`app/api/contacts/route.ts`):
- Body (L36-62): `type lead|customer`, `phone` (required), `source`, `priority`, `assignMode`, `forceNew`, `intakeOutcome`, `followUpDate`, `dealValue`, `referredBy`, `portalName`, `initialStatus`.
- A duplicate returns 409 `{error:"duplicate", existing:{…ownedByYou}}` (L148-180).
- SALESPERSON is always self-assigned (L229-234); managers can use specific/pool/round_robin (L235-249).
- Real-estate first-touch attribution: L313-330.
- `initialStatus: "WON"` marks the contact as a customer and notifies deal won (L367-423).

**Required fields:**
- `POST /api/contacts`: `phone` (L36-62).
- Walk-in sources also need `intakeOutcome`.
- Event capture: `eventName`, `name`, `phone` (`app/api/events/capture/route.ts` L14-21).

**Priority:** `manual_priority` is hot/warm/cold (`050` L7-9). It maps to score 75/55/30 via `scoreFromManualPriority` (`lib/customer-hub/manual-lead-intake.ts` L29-36).

**Initial status risk:** `MANUAL_LEAD_INITIAL_STATUSES` (`lib/customer-hub/manual-lead-intake.ts` L39-48) accepts **all nine** statuses at creation, including `WON`, `CONVERTED_TO_DEAL` and legacy values. The UI stage list `MANUAL_LEAD_STAGES` (L4-17) is only NEW/CONTACTED/QUALIFIED/NOT_QUALIFIED.

#### A.1.4 Assignment modes

`clients.assignment_mode` drives assignment in `createLead` L334-370:

| Mode | Behaviour |
|---|---|
| `direct` | Inbound auto-sources (`AUTO_INBOUND_SOURCES` L85-91) are routed like round-robin |
| `round_robin` | Next eligible user via `clients.round_robin_index` (advanced L360-366). Eligibility: `lib/auth/sales-capabilities.ts` L5-6, L105-119 |
| `pool` | The lead stays unassigned; salespeople **claim** it |
| Sticky assignment | `findReturningAssignee` keeps a returning contact with the same rep |
| Override | `assignmentModeOverride` / `overrideAssigneeId` (must be eligible, L339-344) |

When nobody is eligible, admins are notified (`notifyAdminsNoSalesperson`, L505-550).

| Action | Route | Auth | Bearer? | Status | Android |
|---|---|---|---|---|---|
| Claim unassigned lead | `POST /api/leads/[leadId]/claim` | `requireSalesActor` | **No (cookie)** | Integrated (web). Atomic `.is("assigned_to_id", null)`; pool/direct only; logs `LEAD_ASSIGNED` | High |
| Transfer lead | `POST /api/leads/[leadId]/transfer` | raw `getServerSession` | **No** | Partial. Updates only `leads.assigned_to_id` (L74-77), **not `deals.owner_id`** | Medium |
| Bulk reassign | `POST /api/leads/bulk/reassign` | raw `getServerSession` (L19) | No | Integrated (manager web) | Low |
| Reassign via PATCH | `PATCH /api/leads/[leadId]` `assigned_to_id` | role must be SUPER_ADMIN (L90-94), and `canModifyLead` denies non-impersonating SUPER_ADMIN | Yes | Effectively only usable while impersonating | Low |

#### A.1.5 Dedup and merge

- **Inbound dedup:** `findOpenLeadByPhone` (`lib/leads/findOpenLeadByPhone.ts` L61-134).
  - Matches on contact first, then phone.
  - "Open" means status not in WON/LOST/NOT_QUALIFIED, and not archived.
  - A re-enquiry merges `form_data` into the open lead and logs `RE_ENQUIRY` (`createLead.ts` L118-231). This is used for `DEDUP_INBOUND_SOURCES` (L92-98).
- **Manual dedup:** `POST /api/contacts` returns 409 duplicate; `forceNew` overrides it (L36-62, L148-180).
- **Contact dedup:**
  - Canonical E.164 phone on `contacts.phone` (`048` L7-23, backfill/dedup L40-99).
  - Normalisation: `lib/phone-validate.ts` `normalizeToE164` L13; `lib/whatsapp-opener.ts` `normalizePhoneForWhatsApp` L152.
  - The client `dial_code` default is "263".
- **Explicit lead/contact merge:** no route matching `app/api/**/*merge*`, and no `mergeLead`/`merge_contacts` symbol in `app`, `lib` or `supabase`. **Status: Not found.**

#### A.1.6 Contacts / Customer Hub

- **Table `contacts`** (`048` L7-23): name, phone, email, location, source, `lead_origin`, lifecycle, notes, tags.
  - Lifecycle `cold/aware/pipeline/customer`, default `cold` (`073` L11-14).
  - Recomputed by `recompute_contact_lifecycle` (`088` L175-230).
  - `customer_type`, `primary_contact_name`, `industry`, `relationship_owner_id` (`20260814090000` L5-9).
  - `whatsapp_profile_name`, `whatsapp_wa_id` (`068`).
  - `leads.contact_id` (`048` L33-35).

| Feature | Route | Auth | Bearer? | Status | Android |
|---|---|---|---|---|---|
| Hub list | `GET /api/contacts/list` | `requireSession` (L16) + `requireClientDataAccess` (L29). SALESPERSON rows filtered by `canViewBuyerInDirectory` (L85-100) | **No** | Integrated (web) | High |
| Create / lookup | `POST /api/contacts`, `GET /api/contacts/lookup` | see A.1.3 | Yes | Integrated | Critical |
| Contact timeline | `GET /api/contacts/[contactId]/timeline` | raw `getServerSession` (L11) | **No** | Integrated (web) | Medium |
| Export / import | `/api/contacts/export`, `/api/contacts/import` | `requireSession` | No | Integrated (web) | Low |
| Portal invite | `/api/contacts/[contactId]/portal` | not inspected | not confirmed | not confirmed | Low |

#### A.1.7 Salesperson lead list, search and filtering

| Route | Auth | Bearer? | Behaviour | Status | Android |
|---|---|---|---|---|---|
| `GET /api/sales/leads` | `requireSalesActorFromRequest` | **Yes** | Details below | Integrated | **Critical** |
| `GET /api/sales/app/leads` | `requireSalesActorFromRequest` | **Yes** | All non-archived leads assigned to the user, with client name/industry and log context (existing mobile endpoint) | Integrated | High |
| `GET /api/leads/client` | `requireSession` | No | Client-wide list (web) | Integrated (web) | Low |

**`GET /api/sales/leads` details:**
- Params: `period`, `source`, `stage`, `intent`, `attention`, `search`, `page`, `pageSize`, `from`, `to`.
- Data comes from `fetchSalespersonLeadsDirectory`, own leads only (`lib/sales/leads-directory/leads-data.ts` L335 `.eq("assigned_to_id", userId)`).
- It loads everything and filters/paginates **in memory** (L354, L440).
- It shows `NEW` as `CONTACTED` after the first contact (L151-153).
- Filters: intent L40-45, attention L65-74 (`filters.ts`).

**Visibility enforcement:**
- The list endpoints are assignee-scoped.
- Unassigned pool/direct leads are readable via `canReadLead`, but they don't appear in `/api/sales/leads` because it filters on `assigned_to_id`.
- No Bearer endpoint listing claimable pool leads was found (**not confirmed** beyond the routes read).

#### A.1.8 Lead detail, update, notes, timeline, calls

| Feature | Route | Auth | Bearer? | Status | Android |
|---|---|---|---|---|---|
| Lead detail | `GET /api/leads/[leadId]` | `canReadLead` | Yes | Integrated | Critical |
| Update lead | `PATCH /api/leads/[leadId]` | `canModifyLead` | Yes | Integrated (details below) | Critical |
| Log call | `POST /api/leads/[leadId]/log-call` | magic token or `canModifyLead` | Yes | Integrated (details below) | **Critical** |
| Call history | `GET /api/leads/[leadId]/call-logs` | not inspected | not confirmed | Used by `LogCallForm.tsx` L304 | High |
| Timeline | `GET /api/leads/[leadId]/timeline` | `canReadLead` | Yes | Integrated (details below) | High |
| Internal note | `POST /api/leads/[leadId]/internal-note` | `canModifyLead` (Bearer) + cookie fallback for managers | Yes for assignee | Integrated. Logs `NOTE_ADDED` (internal), optional `pinToTop` | High |
| Timeline pin | `/api/leads/[leadId]/timeline` pin route | raw `getServerSession` | No | Integrated (web) | Low |
| Quick log | `POST /api/sales/quick-log` | `requireSalesActor` | No | Integrated (web) | Medium |
| WhatsApp-open log | `/api/leads/[leadId]/log-whatsapp-open` | `requireSalesActor` | No | Integrated (web) | Medium |
| Recovery message, handover summary, intelligence | `/api/leads/[leadId]/recovery-message`, `/handover-summary`, `/intelligence` | raw `getServerSession` | No | Integrated (web) | Low–Medium |
| New-enquiry assist | `POST /api/sales/attention/new-enquiry` | `requireSalesActorFromRequest` | Yes | Integrated. `summarize`/`draft`/`send`; send needs explicit text (`sendWhatsAppTextToLead`) | Medium |
| Send asset / message / media | `/api/leads/[leadId]/send-asset`, `send-message`, `send-media` | not inspected | not confirmed | not confirmed | High |

**`PATCH /api/leads/[leadId]` details:**
- Schema L49-76: `status` (incl. legacy), `follow_up_date`, `expected_close_date`, `deal_value`, `assigned_to_id`, `is_archived`, `handover_notes`, `is_convert_later_pick`, `not_qualified_reason`.
- Real-estate follow-up discipline (L121-135).
- Proposal-sourced deal value is locked, returns 409 (L137-145).
- WON compliance gate (L147-156).
- Event logging L196-295.

**`POST /api/leads/[leadId]/log-call` details:**
- Real estate requires `listingId` (L60-80).
- `saveCallLog`: reach outcome `reached/no_answer/call_back` (`lib/call-log-constants.ts` L6); result `qualifying/qualified/follow_up/not_qualified/won/lost` (L20-27).
- It sets `follow_up_date`, `lost_reason`, `not_qualified_reason` (`lib/call-log-save.ts` L149-162).

**Timeline details:**
- Filters `all/calls/whatsapp/notes/tasks/documents/quotes/system`, plus cursor/limit/search; uses `buildLeadTimeline`.
- Source table `lead_events` (`028` L5-41): actor_id, actor_name, actor_role, event_type, event_data. `deal_id` added in `088` L145-163.
- Event types include `LEAD_CREATED, LEAD_ASSIGNED, LEAD_REASSIGNED, STATUS_CHANGED, CALL_LOGGED, NOTE_ADDED, DOCUMENT_SENT, FOLLOW_UP_SET`, plus `RE_ENQUIRY`, `DEAL_CREATED`, `DEAL_STAGE_CHANGED`, `DEAL_WON`, `DEAL_LOST` from the code paths cited elsewhere.

#### A.1.9 Conversion (lead → deal, lead → won customer)

**Create deal:** `POST /api/leads/[leadId]/create-deal` (body schema L8-33).
- Auth: `canModifyLead` (Bearer) for the assignee; the manager fallback uses `getServerSession` (cookie).
- Implementation: `lib/sales/deals/create-deal.ts` L101-259.
  - `name` required; `NOT_QUALIFIED` blocked; idempotent.
  - Readiness gate unless `force` (`lib/sales/deals/readiness.ts` L71-151): required items are requirement, project, interest and next_step; timeframe and value are optional.
  - `interestConfirmed: true` is always passed (`create-deal.ts` L149), so that check is a no-op.
- Calls RPC `create_deal_from_lead` (`088` L268-413):
  - Raises `LEAD_NOT_QUALIFIED` (L306-308); idempotent (L310-318); coerces stage (L320-322).
  - Sets lead `CONVERTED_TO_DEAL`, `converted_at`, `active_deal_id` (L377-386).
  - Logs `DEAL_CREATED` (L392-409).
- One active deal per lead (unique index `088` L76-78).
- **Status: Integrated. Android: Critical.**

**Convert straight to won customer:** `POST /api/leads/[leadId]/convert-won-customer` (`app/api/leads/[leadId]/convert-won-customer/route.ts`).
- Auth: `getAuthFromRequest` + `canModifyLead` (L22-30), so **Bearer**.
- Body L10-19; `wonValue > 0` required (L48-53).
- Calls `convertLeadToWonCustomer`.
- **Status: Integrated. Android: High.**

---

### A.2 Lead fields (schema) and industry-specific fields

**Base table** (`supabase/schema.sql` L97-122): `id, client_id, assigned_to_id, source, status, form_data jsonb, name, phone, email, budget, project_type, timeline, magic_token, magic_token_expires_at, not_qualified_reason, lost_reason, deal_value, follow_up_date, facebook_lead_id, is_archived, created_at, updated_at`. Unique Facebook index at L130-132.

**Added by migrations:**

| Migration | Columns |
|---|---|
| `032_lead_scoring` L4-19 | `score` (0-100), `score_updated_at`, `score_breakdown`, `is_stale`, `stale_since` |
| `044` L25-27 | `is_convert_later_pick`, `convert_later_note` |
| `048` L33-35 | `contact_id` |
| `050` L7-9 | `manual_priority` hot/warm/cold |
| `055` | `is_archived` |
| `061` L8-9 | `expected_close_date` |
| `062` L4-6 | `deal_value_source` manual/proposal |
| `082_real_estate_vertical` L88-100 | `deal_side` (buy/sell/landlord/tenant_side), `linked_listing_id`, `offer_amount`, `offer_status` submitted/countered/accepted/rejected, `listing_agent_commission_pct`, `selling_agent_commission_pct` |
| `088` L85-91 | `qualified_at`, `converted_at`, `customer_need`, `decision_maker_status`, `buying_timeframe`, `active_deal_id` |
| `090` L3-7 | `whatsapp_conversation_status` OPEN/RESOLVED, `whatsapp_resolved_at`, `whatsapp_resolved_by_id` |
| `092` L5-8 | `whatsapp_conversation_type`, `whatsapp_queue`, `whatsapp_collaborator_ids` |
| `100_agent_proactive` L37-45 | `follow_up_source` HUMAN_CREATED/CUSTOMER_COMMITMENT/AGENT_CREATED/SYSTEM_POLICY, `follow_up_execution_mode` |
| `20261016013000_real_estate_phase1` L225-226 | `buyer_search_id` |

**Industry-specific behaviour:**

- **Business type:** `BusinessType = "trades" | "real_estate"` (`types/index.ts` L16).
- **Real estate:**
  - Columns in `082` above.
  - Log-call requires `listingId` (`log-call/route.ts` L60-80).
  - Separate lost reasons (`REAL_ESTATE_LOST_REASONS`, `lib/call-log-constants.ts` L87-93).
  - First-touch attribution on manual create (`app/api/contacts/route.ts` L313-330).
  - Pipeline derived from lead fields (A.3.2).
- **Solar:**
  - `clients.sales_workflow_preset` `GENERAL_TRADES | SOLAR_INSTALLATION` (`20261006023000_solar_sales_workflow.sql` L6-17).
  - `deals.sales_commercial_intent` `SITE_VISIT_REQUIRED | NEGOTIATING` (L19-30).
  - Table `sales_site_visits` (L35+).
- **Free-form intake:** stored in `leads.form_data` (jsonb). There is no typed per-industry field schema on `leads` beyond the above (**not confirmed** for every vertical).

---

### A.3 Pipeline, deals, follow-ups, won/lost

#### A.3.1 Deal model

**Table `deals`** (`088` L8-60):
- `stage`: CHECK L18-22, default `QUALIFIED`.
- `value_status` / `value_basis`: L24-30.
- Other columns: `estimated_value`, min/max, `customer_budget`, `sales_estimate`, `expected_decision_at`, `location`, `buying_timeframe`, `decision_maker_status/name`, `next_action_at/label`, `won_value`, `won_at`, `lost_at`, `lost_reason`, `last_meaningful_activity_at`, `metadata`.

**Types:** `DealStage` (`types/index.ts` L54-60), `DealValueStatus` L62, `DealValueBasis` L64-68, `DecisionMakerStatus` L70, `DealValueSource` L72.

#### A.3.2 Pipeline stages and how they are configured

Stages are **hard-coded in code**. There is no tenant-configurable stage table. The board variant is chosen per client in `app/sales/pipeline/page.tsx`:

| Variant | Selector | Stages source | Data |
|---|---|---|---|
| Default (trades/general) | fallback (L159-192) | `DEAL_ACTIVE_STAGES` QUALIFIED → SCOPING → PROPOSAL_SENT → NEGOTIATING (`lib/sales/deals/display.ts` L8-13); closed WON/LOST (L17); labels L19-26; `getNextDealStage` L48-52 | Server query `deals` where `owner_id = user`. Demo labels L310 |
| Real estate | `isRealEstate(business_type)` (L68-117) | `RE_ACTIVE_STAGES` (`lib/real-estate/pipeline.ts` L8-20), `RE_CLOSED_STAGES` L22, `RE_BOARD_COLUMNS` L25+, `RE_MANUAL_STAGES` L151-158 | **Leads, not deals** (`lib/sales/get-real-estate-pipeline-data.ts` L47-66, assignee-scoped, limit 400). Stage derived by `resolveRePipelineStage` (L118+) from lead status + `offer_status` + viewings; manual moves map back via `leadStatusForReStage` (L167) |
| Solar | `readSalesWorkflowPreset === "SOLAR_INSTALLATION"` (L119-145) | `SOLAR_SALES_STAGES` (`lib/sales/solar-workflow/types.ts` L12-23), labels `labels.ts` L1-12 | Derived from deal + quotes + site visits + intent (`derive.ts` L1-80) |

**Board APIs:**

| Board | Route | Auth | Bearer? | Status | Android |
|---|---|---|---|---|---|
| Default | `GET /api/deals?scope=active\|closed\|all` | raw `getServerSession` | **No** | Integrated (web). Salesperson sees own deals; limit 500 | **Critical** (needs Bearer) |
| Default | Page is server-rendered with no JSON API | – | – | – | – |
| Solar | `GET/PUT/POST /api/sales/solar-workflow` | `solarActor` → `getAuthFromRequest` (`lib/sales/solar-workflow/http.ts`) | **Yes** | Integrated. GET board, PUT preset, POST transition `{leadId,target}` | High (solar tenants) |
| Real estate | No dedicated JSON board API found | – | – | Partial (server-rendered only) | Medium |

#### A.3.3 Transitions and gates

- **Stage change:** `PATCH /api/deals/[dealId]`, schema L86-122. `stage` is restricted to the 4 active stages.
  - Auth: `canModifyDeal` (Bearer), from `lib/sales/deals/permissions.ts` L97-174.
  - Implementation: `updateDealStage` (`lib/sales/deals/close-deal.ts` L41-106).
  - It blocks closed stages ("Use Mark won or Mark lost") and already-closed deals, and logs `DEAL_STAGE_CHANGED`.
  - **No sequential gating**: any active stage can jump to any other.
- **Close:** the same PATCH with `close: {outcome WON|LOST, wonValue, wonAt, lostReason, notes}`.
  - `closeDealWon` (L108-195): `wonValue` defaults to `0` in the route (L206). It clears `active_deal_id`, logs `DEAL_WON` and calls `recordWinAnalysis`.
  - `closeDealLost` (L197-263) requires only a non-empty free-text reason and logs `DEAL_LOST`.
  - WON↔LOST re-closing is not explicitly blocked in these functions (not runtime-verified).
- **Deal detail:** `GET /api/deals/[dealId]` returns deal, lead, quotes, commercial, completeness, nextAction and timeline. Auth `canReadDeal` (L20-95), Bearer.
- **Field edits / owner:** `updateDealFields` L265, `reassignDealOwner` L331.
- **Lead-level WON gate:** compliance check on `PATCH /api/leads/[leadId]` status WON (L147-156).

**Status: Integrated (default pipeline). Android: Critical.**

#### A.3.4 Value, products, forecasting, payments

- **Value:**
  - Deal: `estimated_value`, min/max, `value_status`/`value_basis` (`088` L24-30).
  - Lead: `deal_value` plus `deal_value_source` (`062`). It is locked when proposal-sourced (`PATCH lead` L137-145).
  - Accepting a quote writes the proposal value to the lead (`proposalDealValueUpdate`, `app/api/quotations/[quotationId]/route.ts` L144-150).
- **Products:**
  - `product_catalog` (`051` L9-21) and `products`/`product_variants`/inventory (`20260826140000_commercial_foundation.sql` L82, L175, L204-330).
  - These are attached via quotation line items, not directly to deals (no deal-product table found; **not confirmed**).
- **Forecasting:** `lead.expected_close_date` (`061`), `deals.expected_decision_at` (`088`). No dedicated forecast API was found in the routes inspected (**not confirmed**).
- **Payments:**
  - Only quotation `payment_terms_label`/`payment_schedule` (`093` L27-47).
  - No payment-collection table or flow was found for deals (**Not found** in inspected scope).

#### A.3.5 Follow-ups

- `leads.follow_up_date` is set via `PATCH /api/leads/[leadId]` (logs `FOLLOW_UP_SET` plus a proactive hook) or via log-call `callbackAt`.
- `deals.next_action_at/label` holds the deal's next action.
- `follow_up_source` / `follow_up_execution_mode` columns: `100` L37-45.
- The salesperson task list is `GET /api/sales/tasks?view=mine|assigned|created|all` (`requireSalesActorFromRequest`, L10-13, so Bearer).
- **Status: Integrated. Android: Critical.**

#### A.3.6 Won/lost and lost reasons

- **Lost reasons** (`lib/call-log-constants.ts`):
  - `LOST_REASONS` L80-85: Chose a competitor, No longer needed, Went cold, Never serious.
  - `REAL_ESTATE_LOST_REASONS` L87-93; `NOT_QUALIFIED_REASONS` L95-100.
  - They are UI picklists (`components/leads/LogCallForm.tsx` L222-223).
  - Server-side, the deal lost reason is free text (`closeDealLost`).
- **Won & Lost analytics:** see A.5.

---

### A.4 Quotations

#### A.4.1 Data model

| Table | Source |
|---|---|
| `quotations` | `051` L48-75: subtotal, tax_rate, tax_amount, other_amount, total, `currency` default `USD`, valid_until, notes, terms, prepared_by, `pdf_url`/`pdf_key`, sent_at, accepted_at. Extended in `093` L27-47 (payment terms/schedule, sections, note_blocks, timeline_milestones, discount_percent, approval_status, …). `deal_id` added in `088` L145-163 |
| `quotation_line_items` | `051` L85-96; `093` L61-72 adds unit, sku, discount, tax_rate, tax_inclusive, is_optional, cost_price |
| `quotation_settings` | `051` L30-43 (quote_prefix, next_number, default_tax_rate); `093` L94-104 adds default_currency, default_validity_days 14, max_discount_percent 10, approval_value_threshold, salesperson_can_see_margin/cost |
| `quote_templates` | `060` L7 |
| `quotation_events` | `093` L109-120 |
| Approvals | `094`: approval_status check L116-124, `quotation_approval_requests` L190, `quotation_approval_steps` L221 |

- **Statuses** (`types/index.ts` L452-461; DB `093` L9-22): `draft, pending_approval, approved, sent, viewed, accepted, rejected, expired, superseded`.
- **Approval statuses:** `types/index.ts` L463-469.

#### A.4.2 Creation flow

**API:** `GET/POST /api/leads/[leadId]/quotations`. Auth `canManageQuotationForLead` (`lib/quotations/quote-access.ts` L31-91), Bearer:
- SALESPERSON must be the lead assignee.
- CLIENT_MANAGER has full access within the client.
- SUPER_ADMIN is read-only with a QUOTATIONS grant.

**POST behaviour:**
- **Requires a deal**: `dealId` from the body, or `lead.active_deal_id`, otherwise 400 "Select a Deal before creating a quotation" (L118-128). The deal must match the client and lead (L130-145).
- Templates, including virtual built-ins (L66-109). Tax and validity defaults (L111-116). Currency from settings, default USD (L188).
- `allocateQuoteNumber` at creation (L170); legacy insert fallback (L176-238); `saveItemsAndTotals` (L240-249).
- Logs a `CREATED` event.

**Web UI:** `components/sales/quotes/CreateQuoteDialog.tsx` calls:
- `GET /api/deals?scope=active` (L67, **cookie-only**)
- `GET /api/clients/{id}/quote-templates` (L111, Bearer via `requireClientAccessFromRequest`)
- `POST /api/leads/{leadId}/quotations` (L155)

**Workspace editor:** `components/sales/quotes/workspace/QuotationWorkspace.tsx` and `app/sales/quotes/[quotationId]/page.tsx` (server `canManageQuotation` + `loadQuotationWorkspace`).
- Calls workspace, catalog, quotation-packages, inventory, quote-items live-check/resolve, commercial-search, products, PATCH, revise, duplicate, pdf, DELETE, send, compare, request-approval and `/api/deals?scope=active` (L3353).

**Catalog auth:**
- Bearer: `commercial-search`/`products` via `commercialContext` → `requireClientAccessFromRequest` plus a `products.view` permission (`lib/commercial/api.ts` L21-60); catalog GET and quote-templates GET.
- **Cookie-only:** `quotation-packages` GET and `clients/[id]/users` GET.
- Not inspected: inventory, quote-items.

**Status: Integrated (web). Android: High** (the create step is Critical if quoting on mobile is in scope).

#### A.4.3 Editing, line items, tax, currency

`PATCH /api/quotations/[quotationId]` (`canManageQuotation`, L94-134, Bearer):
- The body is a TypeScript type only, with no runtime schema (L32-62).
- Optimistic concurrency only if `expected_updated_at` is supplied (L72-77).
- Content edits are blocked on non-draft quotes ("Sent quotations are locked", L79-111).
- `deal_id` is written with no client/lead re-check (L114-130).
- **`status` is written verbatim with no transition rules, even on non-draft quotes** (L142-143). Setting `accepted` stamps `accepted_at`, writes the lead proposal value and logs an event (L144-160).
- `approval_status` is not writable.
- Calls `invalidateApprovalIfStale`.

`DELETE` is draft-only (L262-270).

Tax handling:
- Per-quote `tax_rate`, `discount_percent`, `other_amount`.
- Per-line `tax_rate` / `tax_inclusive` / `discount` (`093`).
- Currency per quote, defaulting from `quotation_settings.default_currency`.

#### A.4.4 PDF renderer and routes

- **Renderer:** `@react-pdf/renderer` (`package.json` L30).
  - `lib/quotations/layouts/render-output.ts` L9-30: solar layouts use `renderLayoutPdf` (`residential-premium-solar-pdf.tsx`); everything else uses `renderQuotationPdf` (`quotation-pdf.tsx`).
  - Puppeteer/`@sparticuz/chromium-min` is used only for cloud project PDFs (`lib/cloud/render-project-pdf.ts` L1-2, L153-159), **not quotations**.
- **Internal PDF:** `GET /api/quotations/[quotationId]/pdf`, Bearer, inline PDF.
- **Public PDF:** `GET /api/quotes/[token]/pdf`. Drafts give 404; revoked links give 410.
- The PDF is uploaded to R2 at send time when configured (send route); the URL is otherwise the public page.

#### A.4.5 Sending, sharing and WhatsApp

`POST /api/quotations/[quotationId]/send` with body `{expected_close_date, sendViaWhatsApp}` (L26-32):
- `gateQuotationSend` and approval checks (L57-85).
- Allowed from `draft`/`approved`; resend from `sent`/`viewed`.
- Generates a 32-byte hex `public_token`; the link is `${base}/quote/${token}` (L150, L443).
- Sets `sent`, supersedes the parent revision, logs `DOCUMENT_SENT`/`SENT`.
- **Writes legacy lead status `PROPOSAL_SENT`** when the lead is NEW/CONTACTED/NEGOTIATING (L19, L416-435).
- **Does not move `deals.stage`** (only `reconcileSolarQuoteSent` for solar).
- WhatsApp: sent if `sendViaWhatsApp` is true or the lead source is `WHATSAPP_INBOUND` (L161, L458). An explicit WhatsApp send that fails returns 502 and reverts to draft (L479-500).

**Share URLs:**
- `app/q/[token]/page.tsx` redirects to `/quote/[token]`.
- `app/quote/[token]/page.tsx` is the customer page.
- `app/proposal/[token]/page.tsx` also exists.

**Other routes** (exist; Bearer via `canManageQuotation` assumed, **not fully read**): `request-approval`, `revoke-link`, `compare`, `revise`, `duplicate`, `workspace`.

**Approve:** `POST /api/quotations/[quotationId]/approve`. SALESPERSON is forbidden (L20-22). `approve` sets `status "draft"` + `approval_status "approved"`; also `request_changes` and `reject`.

#### A.4.6 Customer acceptance (public)

`GET/POST /api/quotes/[token]`, public, token-only:

- **GET:**
  - Marks the quote expired or viewed; internal viewers are excluded via `getServerSession`.
  - Returns a branded payload with `customerActions` flags.
- **POST actions:**
  - `select_option` (L196)
  - `request_changes` (L271-311)
  - `ask_question` (L314)
  - `accept` (L345+), with checkbox/name per settings and an `accepted_snapshot`
  - `reject`/`decline` (L450)
- **Accept side effects:** the lead is set to legacy `NEGOTIATING` (L416-429), plus the deal next action. `deals.stage` is not changed.
- No rate limiting found in this route.

#### A.4.7 Salesperson quote list

`GET /api/sales/quotes` (Bearer) uses `fetchSalespersonQuotes`, scoped to leads assigned to the user (`lib/sales/quotes/quotes-data.ts` L4, L492). **Status: Integrated. Android: High.**

---

### A.5 Specific salesperson pages

| Page | Implementation | Backend | Bearer? | Status | Android |
|---|---|---|---|---|---|
| **Won & Lost** `/sales/won-lost` (nav `lib/sales/navigation/sales-nav-config.ts` L258) | `WonLostClient` | `GET /api/sales/won-lost?period&source&outcome&granularity&from&to` via `requireSalesActorFromRequest` (`app/api/sales/won-lost/route.ts` L18-50) → `fetchSalespersonWonLost` | **Yes** | **Partial**: currency hard-coded `"USD"` (`lib/sales/outcomes/won-lost-data.ts` L435); `wonReasons` is `available:false` (L458-463) | Medium |
| **Recover** `/sales/recover` (not in nav; linked from `components/sales/PriorityLanes.tsx` L19) | Server page: `getServerSession` + `fetchSalespersonDashboardData(userId).allActiveLeads` → `RecoverClient` | Client-side `filterByLane(leads,"recover")` + `excludeGraduatedLeads`; age tabs week/1–2w/2–4w/1m+ (`lib/lead-lanes.ts` L92-100, L555-561; `RecoverClient.tsx` L40-59). Actions go through the log sheet → `POST /api/leads/[id]/log-call` | **No JSON API** (server-rendered) | Integrated (web), UI-derived | Medium |
| **Call now** `/sales/call-now` | Redirects to `/sales/leads` (legacy; `components/shell/AppShell.tsx` L110 maps it to leads) | `GET /api/sales/leads` | Yes | Legacy redirect | Low (use leads) |
| **Followups** `/sales/followups` | Redirects to `/sales/tasks`. Still linked from reports (`SalesReportsClient.tsx` L450, L744-758) and reminders (`lib/follow-up-reminders.ts` L326) | `GET /api/sales/tasks` | Yes | Legacy redirect → Integrated tasks | High (as Tasks) |
| **Event capture** `/sales/event-capture` (opened from Toolbox, `SalesToolboxClient.tsx` L327) | `EventCaptureClient` | Details below | **Yes** | Integrated | High (good offline-friendly candidate) |

**Event capture backend** (`GET/POST /api/events/capture`):
- Roles CLIENT_MANAGER/SALESPERSON/SUPER_ADMIN.
- Self-assigns for sales actors; leaves the lead unassigned for a non-selling manager (L158-165).
- A returning contact gets a `RE_ENQUIRY` event or a new lead (L175-276).
- A new contact gets `contacts.event_name` and a `createLead` with MANUAL/CONTACTED/`hubIntake "event_capture"` (L280-319).
- GET returns today's stats.

---

### A.6 Feature status summary

| Feature | Status | Key API (auth) | Bearer? | Android |
|---|---|---|---|---|
| Mobile login | Integrated | `POST /api/sales/app/auth` | issues JWT | Critical |
| My leads list/search/filter | Integrated (in-memory filtering) | `GET /api/sales/leads` | Yes | Critical |
| Lead detail/update | Integrated | `GET/PATCH /api/leads/[id]` | Yes | Critical |
| Log call / outcome | Integrated | `POST /api/leads/[id]/log-call` | Yes | Critical |
| Manual lead (salesperson) | Integrated | `POST /api/contacts` (+ `GET /api/contacts/lookup`) | Yes | Critical |
| Timeline / notes | Integrated | `GET /api/leads/[id]/timeline`, `POST …/internal-note` | Yes | High |
| Claim pool lead | Integrated (web only) | `POST /api/leads/[id]/claim` (`requireSalesActor`) | **No** | High |
| Transfer | Partial | `POST /api/leads/[id]/transfer` (cookie) | **No** | Medium |
| Merge | Not found | – | – | Low |
| Customer hub list | Integrated (web only) | `GET /api/contacts/list` (`requireSession`) | **No** | High |
| Create deal | Integrated | `POST /api/leads/[id]/create-deal` | Yes (assignee) | Critical |
| Deal detail/stage/close | Integrated | `GET/PATCH /api/deals/[id]` | Yes | Critical |
| Deals list / default pipeline | Integrated (web only) | `GET /api/deals` (cookie) | **No** | Critical |
| Real-estate pipeline | Partial (server-rendered) | none | – | Medium |
| Solar pipeline | Integrated | `/api/sales/solar-workflow` | Yes | High (solar) |
| Tasks / follow-ups | Integrated | `GET /api/sales/tasks` | Yes | Critical |
| Quote list | Integrated | `GET /api/sales/quotes` | Yes | High |
| Quote create/edit | Integrated | `POST /api/leads/[id]/quotations`, `PATCH /api/quotations/[id]` | Yes | High |
| Quote PDF | Integrated | `GET /api/quotations/[id]/pdf` | Yes | High |
| Quote send (link/WhatsApp) | Integrated | `POST /api/quotations/[id]/send` | Yes (assumed via `canManageQuotation`; not fully read) | High |
| Customer accept | Integrated (public) | `/api/quotes/[token]` | public | n/a |
| Won & Lost analytics | Partial | `GET /api/sales/won-lost` | Yes | Medium |
| Recover | Integrated (web, server-rendered) | none | – | Medium |
| Event capture | Integrated | `/api/events/capture` | Yes | High |
| Payments | Not found | – | – | Low |
| Forecasting | not confirmed | – | – | Low |

---

### Findings and risks

1. **Legacy lead statuses are still written by core flows.**
   - Quote send sets `PROPOSAL_SENT` (`app/api/quotations/[quotationId]/send/route.ts` L19, L416-435).
   - Customer accept sets `NEGOTIATING` (`app/api/quotes/[token]/route.ts` L416-429).
   - The leads-directory stage filter uses legacy values and lacks `QUALIFIED`/`CONVERTED_TO_DEAL` (`lib/sales/leads-directory/filters.ts` L29-38).
   - Meanwhile `create_deal_from_lead` sets `CONVERTED_TO_DEAL` (`088` L377-386).
   - Result: a lead's status can move from `CONVERTED_TO_DEAL` back to a legacy value, and deal stage and lead status drift apart.
2. **Quote send/accept do not move `deals.stage`**: send only reconciles solar, and accept sets next action only. The default board can show `QUALIFIED` while a quote is accepted.
3. **Quotation PATCH accepts any `status` with no transition validation**, including on sent quotes, and `accepted` triggers lead value writes (`app/api/quotations/[quotationId]/route.ts` L142-160). `deal_id` is written without a tenant/lead check (L114-130). There is no runtime body schema (L32-62).
4. **Manual create accepts any status:** `MANUAL_LEAD_INITIAL_STATUSES` allows `WON`/`CONVERTED_TO_DEAL`/legacy values at creation (`lib/customer-hub/manual-lead-intake.ts` L39-48), bypassing deal creation. `initialStatus WON` marks the contact a customer (`app/api/contacts/route.ts` L367-423).
5. **Transfer drift:** `POST /api/leads/[leadId]/transfer` updates only `leads.assigned_to_id` (L74-77). Deal access uses `deals.owner_id` (`lib/sales/deals/permissions.ts` L97-174) while quote access uses the lead assignee (`lib/quotations/quote-access.ts` L31-91), so a transferred rep can quote but not edit the deal.
6. **Super-admin deal access has no support grant:** `canReadDeal`/`canModifyDeal` allow SUPER_ADMIN read/write without a support grant or impersonation (`lib/sales/deals/permissions.ts` L69-71, L154-156). This is inconsistent with `canReadLead` (`lib/auth/permissions.ts` L290-296).
7. **Cookie-only routes Android will need:**
   - `GET /api/deals` (default pipeline, and the deal picker in `CreateQuoteDialog.tsx` L67 / `QuotationWorkspace.tsx` L3353)
   - claim, transfer, `GET /api/contacts/list`, contact timeline, quick-log, log-whatsapp-open, quotation-packages, `clients/[id]/users`
   - Pipeline (default and real-estate) and Recover pages are server-rendered, with no JSON API.
8. **Weak deal close/readiness gates:**
   - `wonValue` defaults to `0` on deal close (`app/api/deals/[dealId]/route.ts` L206).
   - No sequential stage gating (`close-deal.ts` L41-106).
   - The readiness "interest" item is always true (`create-deal.ts` L149).
9. **Lead reassignment via PATCH is unreachable for managers:** it is restricted to SUPER_ADMIN (`app/api/leads/[leadId]/route.ts` L90-94), but `canModifyLead` denies non-impersonating SUPER_ADMIN.
10. **Leads directory doesn't scale:** it loads all of a rep's leads and filters/paginates in memory (`lib/sales/leads-directory/leads-data.ts` L335, L354, L440).
11. **Won & Lost placeholders:** currency is hard-coded `USD` (`lib/sales/outcomes/won-lost-data.ts` L435) and `wonReasons` is a placeholder (L458-463).
12. **Public quote endpoint has no visible rate limiting** (`app/api/quotes/[token]/route.ts`). Protection relies on the 32-byte token.
13. **Authorization is app-only:** RLS is enabled without policies and all access uses the service role (`048` L25-26). Any missed check in a route is a direct data exposure.
14. **No merge feature:** only automatic re-enquiry merge into an open lead (`lib/leads/createLead.ts` L118-231).
15. **Stale artefacts:** `supabase/schema.sql` (L97-122) is outdated versus migrations, and the existing `sales-app/` uses legacy statuses (`sales-app/src/lib/types.ts` L1-22).

### Implications for Android

- **Auth:**
  - Reuse `POST /api/sales/app/auth` (JWT + MFA challenge + device session).
  - Only call routes built on `*FromRequest`, `getAuthFromRequest`, `canReadLead`/`canModifyLead`, `canReadDeal`/`canModifyDeal` or `canManageQuotation*`; these accept Bearer.
  - Treat everything else in item 7 as **unavailable until it is ported to Bearer guards** (backend work).
- **Minimum backend additions before launch:**
  - A Bearer deals list (or Bearer support on `GET /api/deals`).
  - A Bearer claimable-pool list plus claim.
  - Bearer contact list/timeline.
  - A JSON pipeline endpoint covering the three variants (default/real estate/solar), so Android doesn't re-implement `resolveRePipelineStage` or solar `derive.ts`.
- **Status model:**
  - Android should treat `NEW/CONTACTED/QUALIFIED/CONVERTED_TO_DEAL/NOT_QUALIFIED` as lead statuses and deal `stage` as the pipeline.
  - It must still **tolerate legacy values** (`PROPOSAL_SENT`, `NEGOTIATING`, `WON`, `LOST`), because send/accept write them.
  - Don't offer `WON`/`CONVERTED_TO_DEAL` as manual initial statuses even though the API permits them.
- **Stages are code constants**, not tenant config. Hard-code per variant (or better, fetch them from a new endpoint), and branch on `business_type` and `sales_workflow_preset`.
- **Manual lead creation:**
  - Use `POST /api/contacts` with `GET /api/contacts/lookup` first.
  - Handle the 409 `duplicate` response (with `ownedByYou`) and the walk-in `intakeOutcome` requirement.
  - Normalise phones to E.164 with the client dial code (default "263").
- **Call logging** is the main status-transition mechanism (`resolveNextStatus`). Won/lost must go through deals (`PATCH /api/deals/[id]` close) or `convert-won-customer`.
- **Quotations:**
  - A deal is required before creating one.
  - PDFs are server-rendered (`@react-pdf`). Android should download `GET /api/quotations/[id]/pdf` with Bearer rather than render locally, and share `/quote/{token}` links or use `send` with `sendViaWhatsApp`.
  - Expect a 502 when WhatsApp delivery fails.
  - Send `expected_updated_at` on every PATCH to get concurrency protection.
- **Event capture and tasks** are Bearer-ready and good early mobile features. Recover and Won & Lost need either the existing Bearer won-lost API (with its USD/placeholder caveats) or a new JSON endpoint for Recover lanes.
- **Not inspected or confirmed:** auth of send-asset/send-message/send-media, call-logs, magic-token routes, inventory/quote-items, request-approval/revise/duplicate internals, and forecasting. Verify these before scoping them into the app.


---

## Part B — WhatsApp Sales Hub, Social Inbox, Sales Copilot, tasks and notifications

> Draft section for merge into `03-core-sales-features.md`. Read-only static audit of the web app source.
> **Runtime verification: Not performed**, except the single observation supplied by the requester (2026-10-29): a salesperson dashboard rendered the Sales Copilot daily workspace with cards such as "Send the quotation — Suggested time has passed: Sat 24 Oct 9:00 AM — Needs review", buttons "Save reminder" / "Add missing details" and "View chat", "View all Tasks 34", and "Recent updates"; the sidebar WhatsApp Sales Hub badge was 79. The strings match code in `lib/sales/dashboard/daily-workspace.ts` (l.201 "Needs review", l.283 "Suggested time has passed: …") and `lib/sales-copilot/present.ts` `primaryLabel` (l.52-67). The badge 79 is a sum, not an unread count (see B.1.13).
>
> Status vocabulary: Integrated | Backend only | UI only | Partial | Placeholder/hardcoded | Broken | Not found. Android priority: Critical | High | Medium | Low.

### B.0 Auth styles referenced in this part

Android will authenticate with the mobile JWT from `POST /api/sales/app/auth` (`app/api/sales/app/auth/route.ts`; HS256 Bearer, creates a `user_sessions` row with `sessionType: "MOBILE"`, restricted to `canActAsSalesperson`, MFA challenge supported). Whether a route accepts that token depends on its guard:

| Guard | File | Accepts Bearer? |
|---|---|---|
| `resolveApiAuth(req)` | `lib/auth/resolveApiAuth.ts` | Yes (cookie first, then Bearer; claims validated, MFA enforced) |
| `getAuthFromRequest(req)` | `lib/auth/getAuthFromRequest.ts` | Yes (wraps `resolveApiAuth`) |
| `requireSessionFromRequest` (l.78), `requireSalesActorFromRequest` (l.179), `requireClientAccessFromRequest` | `lib/api-guards.ts` | Yes |
| `canReadLead` (l.248), `canModifyLead` (l.138) | `lib/auth/permissions.ts` | Yes (use `getAuthFromRequest`) |
| `requirePermission(…, req)` | `lib/auth/rbac/require.ts` (l.45, l.88) | Yes when `req` is passed |
| `requireSession` (l.59), `requireRoles` (l.110), `requireSalesActor` (l.158) | `lib/api-guards.ts` | **No — cookie only** (`getServerSession`) |
| Direct `getServerSession` / `lib/whatsapp/connection-auth.ts` (l.37, l.56) | — | **No — cookie only** |
| `getOperationalSession` (server pages) | `lib/auth/operational-session` | Pages only; not an API |

"Bearer OK" below means the route's guard accepts the mobile JWT. "Cookie only" means Android cannot call it with the current code.

---

### B.1 WhatsApp Sales Hub

#### B.1.1 Routes and page composition

- `app/sales/inbox/page.tsx` → `SalesInboxPageView` (title "WhatsApp Sales Hub").
- `app/sales/inbox/SalesInboxPageView.tsx`: `getOperationalSession`; users failing `canActAsSalesperson` redirect to `/login` (l.50-52). Unread bell count is a `notifications` count (l.63-70). Renders `WhatsAppSalesHubShell` + `TeamInbox` with role `CLIENT_MANAGER` or `SALESPERSON`.
- Sub-routes exist (`app/sales/inbox/needs-reply`, `hot-leads`, `follow-up-due`) — **not read; contents not confirmed**.
- Main client components (`components/inbox/`): `TeamInbox.tsx` (list), `ChatThread.tsx` (thread + composer), right-hand rails `SalesIntelligenceRail`, `LeadIntelligencePanel`, `SolarOpportunityPanel`, `SupportIntelligenceRail`, `CompanyConversationInsightRail`, `RealEstateIntelligenceRail`, agent widgets `AgentComposerAssist`, `AgentActionCards`, `AgentConversationCard`, and `SalesCopilotWorkspace`.

#### B.1.2 Data model (conversation = lead)

There is **no `conversations` table for WhatsApp**. A conversation is a `leads` row with `source = 'WHATSAPP_INBOUND'`.

| Table | Evidence | Role |
|---|---|---|
| `leads` | `lib/inbox/fetch-conversations.ts` l.134, l.159-165 | Conversation header; columns used: `whatsapp_conversation_status` (OPEN/RESOLVED), `whatsapp_resolved_at`, `whatsapp_resolved_by_id`, `whatsapp_conversation_type` (sales/support), `whatsapp_queue`, `whatsapp_collaborator_ids`, `assigned_to_id`, `follow_up_date` |
| `whatsapp_messages` | `supabase/migrations/056_whatsapp_inbox.sql` l.17-30; columns added in `074_whatsapp_media_storage_key.sql` l.3, `075_marketing_hub_foundation.sql` l.147, `20260814160000_whatsapp_provider_connections.sql` l.75-80 (`provider_type`, `connection_id`, `sender_source` CUSTOMER/SEGMIQ_USER/EXTERNAL_BUSINESS_DEVICE/SYSTEM) | Message store (direction, body, message_type, status pending/sent/delivered/read/failed, actor_id, media) ; unique `(client_id, provider_type, provider_id)` (l.84-86) |
| `whatsapp_external_messages` | `20260814160000_whatsapp_provider_connections.sql` l.92 | Inbound dedupe reservation |
| `whatsapp_connections` | same migration l.8 | Company connection (provider type, status) |
| `message_logs` | `012_message_logs.sql` l.3; `supabase/schema.sql` l.228-249 | Send log (channel whatsapp/sms/email; status pending/sent/failed/delivered/read) |
| `lead_events` | `028_lead_events.sql` l.5 | Timeline incl. MESSAGE_SENT/RECEIVED, NOTE_ADDED (internal notes), FOLLOW_UP_SET, transfers, resolve/reopen |
| `support_cases` | `092_whatsapp_conversation_type_support.sql` l.33 | Support categorisation |
| `whatsapp_quick_replies` | `071_whatsapp_quick_replies.sql` l.3 | Quick replies |
| `notifications` | `supabase/schema.sql` l.210-220 | Source of the per-conversation unread count |

#### B.1.3 Conversation list

- **API:** `GET /api/inbox/conversations` (`app/api/inbox/conversations/route.ts`) — `requireSessionFromRequest` (**Bearer OK**), roles SALESPERSON / CLIENT_MANAGER / SUPER_ADMIN, plus `requireClientDataAccess` scope `CONVERSATIONS`. Returns `{ conversations, agentEnabled }`.
- **Query:** `lib/inbox/fetch-conversations.ts` — `leads` where `source='WHATSAPP_INBOUND'`, not archived, `limit(500)`, **no pagination or cursor** (l.159-165). Joins `lead_intelligence`, `contacts`, `users`, `deals`, `whatsapp_messages`, `quotations`, `support_cases`, `agent_conversation_state`.
- **Visibility rules (l.142-149):** SALESPERSON in `direct` or `pool` assignment mode sees own + unassigned (`assigned_to_id.is.null`); in `round_robin` sees own only. Non-managers do not see WON/LOST/NOT_QUALIFIED.
- **Filters:** `InboxFilter` in `lib/inbox/types.ts` l.9-31 (all, open, new, resolved, unread, unassigned, mine, hot/warm/cold, deal stages, follow_up_due, awaiting_reply, waiting_customer, quotes_sent, human_needed, ai_handling, viewing_requests). Filtering is done client-side over the 500-row payload (the route takes no filter parameter — based on the route read; not separately confirmed for every filter).
- **Shape:** `InboxConversation` (`lib/inbox/types.ts` l.46-114) includes `conversationType`, `conversationQueue`, `collaboratorIds`, `supportCase`, `conversationStatus` OPEN/RESOLVED, `agentStatus`, unread count.
- **Status: Integrated. Android priority: Critical.**

#### B.1.4 Message view

- **API:** `GET /api/inbox/conversations/[leadId]/messages?limit=20..100&before=<cursor>` (default 80) — `canReadLead` with scope `CONVERSATIONS` (**Bearer OK**). Returns `{ messages, sessionOpen, isWhatsApp, campaignContext, hasMore, nextBefore }`. **No POST on this route.**
- **Merge of five sources (l.88-148):** `whatsapp_messages`; `lead_events` timeline types (CALL_LOGGED, LEAD_ASSIGNED, LEAD_REASSIGNED, FOLLOW_UP_SET, STATUS_CHANGED, NOTE_ADDED, DOCUMENT_SENT, DEAL_CREATED, SUPPORT_CASE_OPENED, CONVERSATION_TRANSFERRED_TO_SUPPORT); `lead_events` MESSAGE_SENT/RECEIVED; `message_logs` (`WHATSAPP_SESSION`, sent); `quotation_events` + `quotations`. Items are typed `InboxChatMessage` with `kind` = message | system | internal (`lib/inbox/types.ts` l.158-172).
- **Side effect on GET:** marks the caller's `WHATSAPP_MESSAGE` and `NEW_LEAD` notifications for that lead as read (l.68-74). This is the only read/unread mechanism for conversations.
- `sessionOpen` = `isWhatsAppSessionOpen` (last inbound within 24 h; `lib/whatsapp/inbound.ts` l.112-157).
- **Status: Integrated. Android priority: Critical.**

#### B.1.5 Composer — text

- **API:** `POST /api/leads/[leadId]/send-message` body `{ text }` — `canModifyLead` (**Bearer OK**) → `sendWhatsAppTextToLead` (`lib/whatsapp/send-text.ts`).
- Requires `lead.source === "WHATSAPP_INBOUND"` (l.35).
- **Session open OR provider TEMPORARY_WEB:** `sendWhatsAppSessionMessage` → `sendCanonicalWhatsAppText` (l.59-69).
- **Session closed on Meta:** Meta template `SEND_CUSTOM_MESSAGE` via `sendWhatsApp`, logs DOCUMENT_SENT, `persistOutboundWhatsAppMessage` (l.86-121).
- Non-WhatsApp leads use `POST /api/leads/[leadId]/send-asset` (`canModifyLead`) — `ChatThread.tsx` chooses between the two at l.503-514.
- **Status: Integrated. Android priority: Critical.**

#### B.1.6 Canonical send path (all providers)

`lib/whatsapp/message-service.ts`:
1. Recipient resolved from the lead record, **not** from client input (l.11-39).
2. `resolveWhatsAppProvider` (`lib/whatsapp/providers/resolver.ts`, primary connection via `getPrimaryWhatsAppConnection`, default META_CLOUD). TEMPORARY_WEB not CONNECTED/DEGRADED → `CONNECTION_UNAVAILABLE`.
3. `provider.sendText` → `logMessage` (`message_logs`) → `persistOutboundWhatsAppMessage` (`whatsapp_messages`) → `logLeadEvent MESSAGE_SENT` with dedupe key `wa:sent:{providerId}` (`sendCanonicalWhatsAppText` l.92-185).
4. `afterHumanOutbound` (l.45-90): `markConversationHumanTakeover`, `markLeadContactedIfNew`, background `extractAndPersistCommitmentsFromMessages`, `invalidateConversationSummary`.
5. Documents/media: `sendCanonicalWhatsAppDocument` / `sendCanonicalWhatsAppMedia` (l.187-371), same pattern.

#### B.1.7 Attachments, storage and file security

- **Send:** `POST /api/leads/[leadId]/send-media` — multipart ≤ 4 MB, or JSON `{ storageKey, filename, mimeType, size, caption }` after `POST /api/leads/[leadId]/send-media/presign`. Storage key must start with `whatsapp/{client}/outbound/{lead}/`. `canModifyLead` (**Bearer OK**). Client flow in `lib/inbox/send-composer-media.ts` (multipart, or presign → PUT → send-media).
- **Limits:** `lib/whatsapp/outbound-media.ts` — images 5 MB, video 16 MB, documents 20 MB, direct upload 4 MB; MIME allowlist; filename sanitising.
- **Gateway fetch of outbound media:** `lib/whatsapp/gateway-media-url.ts` — HMAC-signed URL, 10-minute TTL, `/api/internal/whatsapp/outbound-media?key&exp&sig`, keyed by env `WHATSAPP_GATEWAY_SHARED_SECRET`.
- **Storage:** Cloudflare R2 via `lib/storage/r2` (`putObject`, `getPublicUrl`, `getObject`).
- **Inbound QR media:** `app/api/internal/whatsapp/gateway-events/route.ts` — MIME allowlist, 20 MB check in persist step (l.93), stored at `whatsapp/{client}/temporary/{conn}/…` and given a **public URL** via `getPublicUrl` (l.83-100). Avatars ≤ 512 KB.
- **Read:** `GET /api/inbox/whatsapp-media/[messageId]` — `canReadLead` scope FILES (**Bearer OK**). If `media_url` exists → **302 to the public URL**; else streams R2 object with `private, max-age=3600` (l.27-46).
- **Status: Integrated. Android priority: High.** Risk: public R2 URLs for inbound QR media (see Findings).

#### B.1.8 Quick replies, templates, quotation sharing

| Feature | API | Auth | Status | Priority |
|---|---|---|---|---|
| List quick replies | `GET /api/inbox/quick-replies` (company + own `whatsapp_quick_replies`, else `DEFAULT_QUICK_REPLIES`) | `requireSessionFromRequest` — Bearer OK | Integrated | Medium |
| Create quick reply | `POST /api/inbox/quick-replies` | `requireSession` — **cookie only** | Integrated (web only) | Low |
| Meta templates | used internally by `sendWhatsApp` (`lib/messaging/provider.ts`) when the 24 h window is closed; capability `templates:false` on TEMPORARY_WEB (`lib/whatsapp/providers/capabilities.ts`) | — | Backend only (no salesperson template picker found in `ChatThread.tsx` fetch list) | Low |
| Send quotation | `POST /api/quotations/[quotationId]/send` | `canManageQuotation` (Bearer status of this helper not re-verified here; the existing `sales-app` already calls it) | Integrated | High |
| Packages/assets | `POST /api/leads/[leadId]/send-asset` (ChatThread l.608; packages l.640) | `canModifyLead` — Bearer OK | Integrated | Medium |

#### B.1.9 Assignment, unassigned, claim, transfer, collaborators

- **Inbound assignment:** `pickAssigneeForInbound` in `lib/whatsapp/inbound.ts`; new lead → `notifyNewLead`; no assignee → `notifyAdminsNoSalesperson`. `lib/whatsapp/assignment.ts` **not read**.
- **Claim unassigned:** `POST /api/leads/[leadId]/claim` — `requireSalesActor` (**cookie only**). UI: `TeamInbox.tsx` l.241.
- **Transfer:** `POST /api/leads/[leadId]/transfer` — `getServerSession` first (**cookie only**); only the assigned rep or a manager; target must pass `isRoundRobinEligibleUserId`; notifies via `notifyBulkReassignment`. UI: `ChatThread.tsx` l.695.
- **Collaborators:** `leads.whatsapp_collaborator_ids` is read by `fetch-conversations.ts` (l.134); a salesperson-facing API to edit collaborators was **not found**.
- **Status: Partial for Android** (claim/transfer cookie-only). **Priority: High.**

#### B.1.10 Internal notes

- `POST /api/leads/[leadId]/internal-note` — `canModifyLead` (**Bearer OK**; falls back to cookie for managers). Writes `lead_events` NOTE_ADDED with `internal: true`, `visibility: "internal"`, optional pin. Rendered as `kind: "internal"` in the message view. UI: `ChatThread.tsx` l.675.
- **Status: Integrated. Priority: Medium.**

#### B.1.11 Sales/support categorisation, close/reopen, clear

| Action | API | Auth | Effect | Status |
|---|---|---|---|---|
| Resolve / reopen | `PATCH /api/inbox/conversations/[leadId]/status` `{status: OPEN\|RESOLVED}` | `getServerSession` — **cookie only** | Sets `whatsapp_conversation_status`, `whatsapp_resolved_at`, `whatsapp_resolved_by_id`; logs CONVERSATION_RESOLVED/REOPENED. Inbound auto-reopens (`inbound.ts` l.464-476) | Integrated (web) |
| Support case GET/POST/PATCH; transfer to support | `/api/inbox/conversations/[leadId]/support-case`, `POST …/transfer-support` | `getServerSession` — **cookie only** | `support_cases`, `whatsapp_conversation_type` | Integrated (web) |
| Company context | `GET /api/inbox/conversations/[leadId]/company-context` | `canReadLead` — Bearer OK | Read-only context | Integrated |
| **Clear chat** | `POST /api/inbox/conversations/[leadId]/clear` | `canModifyLead` or same-company manager | **Permanently deletes** `whatsapp_messages`, `message_logs` WHATSAPP_SESSION, `lead_events` MESSAGE_*, all `sales_copilot_*` rows and Copilot `call_logs` for the lead | Integrated; exposed to anyone who can send (`ChatThread.tsx` l.1097-1100, `window.confirm` l.728-744) |

Android priority: resolve/reopen High; support Medium; clear **Low / do not expose**.

#### B.1.12 Customer timeline

Timeline is the merged message view (B.1.4) plus `GET /api/leads/{id}/timeline` (already called by `sales-app`; route body not re-read in this part). **Status: Integrated. Priority: High.**

#### B.1.13 Read/unread and badges

- Per-conversation unread = count of unread `notifications` rows of type WHATSAPP_MESSAGE or NEW_LEAD for that lead (`fetch-conversations.ts` l.449-462, l.522-525). Cleared only by the messages GET side effect (B.1.4).
- WhatsApp read receipts from customers update `whatsapp_messages.status` (Meta: `lib/facebook/whatsapp-events.ts` l.82-127; QR: gateway receipts, `services/whatsapp-gateway/index.ts` l.477-501). No "mark conversation unread" API was found.
- Sidebar badge: `whatsappBadge = hotLeads + needsReply + followUpDue` (`SalesInboxPageView.tsx` l.75-78; `app/sales/calendar/page.tsx` l.313-316) from `fetchSalesNavBadges` (`lib/sales/nav-badges.ts` l.83-85: `inboxCounts.hot`, `inboxCounts.awaiting_reply`, `inboxCounts.follow_up_due`). The observed "79" is therefore **a sum of three overlapping lane counts, not unread messages**. `tasksBadge = followUpsToday || callNow`. No API exposes the badge object directly (server-rendered only).
- **Status: Integrated (web). Priority: High** (Android needs a badge endpoint or must recompute from the list).

#### B.1.14 Real-time mechanism

**Polling only.** No Supabase `.channel(`, `postgres_changes`, SSE or `EventSource` was found in `components/`, `app/` or `lib/`.

| Surface | Interval | Evidence |
|---|---|---|
| Conversation list | 3 s | `components/inbox/TeamInbox.tsx` l.150 |
| Connection status | 10 s | `TeamInbox.tsx` l.278 |
| Open thread messages | 2.5 s (WhatsApp only) | `components/inbox/ChatThread.tsx` l.396-398 |
| Sales Copilot panel | 20 s | `components/inbox/SalesCopilotWorkspace.tsx` l.45 |
| Important Messages | 90 s, only while panel is open (initial fetch on mount) | `components/important-messages/ImportantMessagesDock.tsx` l.95-103 |
| Notification bell | No polling — server-rendered count, refetch on open | `components/NotificationBell.tsx` l.55-58, l.95-98 |
| Social Inbox | No interval found; sync + workspace refetch on demand | `components/social-inbox/useSocialInboxSession.ts` l.213-249 |
| WhatsApp connection settings | 2 s / 12 s | `WhatsAppConnectionSettings` l.58 |

**Status: Integrated (polling). Android priority: Critical** — 3 s polling of a 500-row unpaginated list is not viable on mobile data/battery.

#### B.1.15 Provider architecture: QR (Baileys) vs Meta Cloud API vs Twilio

Capability matrix (`lib/whatsapp/providers/capabilities.ts`):

| Provider | manualText | manualDocument | templates | broadcast | automated | receipts | 24 h window | limitedHistory |
|---|---|---|---|---|---|---|---|---|
| `META_CLOUD` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| `TEMPORARY_WEB` (QR/Baileys) | ✓ | ✓ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ |
| `META_COEXISTENCE` | same as META_CLOUD; shares Meta transport (`lib/whatsapp/providers/meta-cloud.ts` l.125-132) |||||||| 

**Send paths**
- *Manual (human) sends* — all providers: `sendCanonicalWhatsApp*` → provider adapter.
  - Meta: `lib/whatsapp/providers/meta-cloud.ts` → Graph `/{phoneNumberId}/messages` using `resolveWhatsAppSendConfig(clientId)`; non-JPEG/PNG images sent as documents (`metaCloudMediaType`).
  - QR: `lib/whatsapp/providers/temporary-web.ts` → `callWhatsAppGateway` → gateway `/v1/connections/{id}/messages/text|document|media`; falls back to the document route on `GATEWAY_OUTDATED` / `INVALID_MEDIA_HOST`.
- *System sends* (templates, campaigns, follow-up reminders, new-lead WhatsApp alerts): `sendWhatsApp` in `lib/messaging/provider.ts` → `sendWhatsAppViaMeta`; **returns `UNSUPPORTED` when the company connection is TEMPORARY_WEB** (l.36-44).
- *Twilio:* legacy only. `lib/messaging/twilio.ts` is **not imported anywhere**; referenced only in a comment (`lib/messaging/provider.ts` l.22). **Status: Not found (as a live path).**

**Receive paths**
- Meta: `POST /api/facebook/webhook` (`app/api/facebook/webhook/route.ts`) → `verifyFacebookSignature` (l.279) → `whatsapp_business_account` → `handleWhatsAppEvent` (l.320-321) → `lib/facebook/whatsapp-events.ts` → statuses update `message_logs` + `whatsapp_messages.status` (l.82-127); messages → `handleInboundWhatsAppMessage`.
- QR: `services/whatsapp-gateway/index.ts` (Baileys `makeWASocket`, `syncFullHistory:false`, `shouldSyncHistoryMessage:()=>false`, `markOnlineOnConnect:false`, l.439-452; session persisted via app routes `/api/internal/whatsapp/connections/{id}/session`, l.414-423; HTTP `/health`, `/v1/connections/{id}/connect|messages/*`, DELETE, l.679-780; env keys `WHATSAPP_GATEWAY_PORT`, `WHATSAPP_GATEWAY_MAX_SENDS_PER_MINUTE` (default 30), `WHATSAPP_GATEWAY_HEARTBEAT_SECONDS`, `WHATSAPP_GATEWAY_MEDIA_HOSTS`) → HMAC-signed `POST /api/internal/whatsapp/gateway-events` (`verifyInternalWhatsAppRequest`; event types QR/STATUS/MESSAGE/RECEIPT/HEARTBEAT) → `ingestNormalizedWhatsAppMessage` (`lib/whatsapp/normalized-inbound.ts`: ignores group/broadcast/newsletter l.10-20; mirrors messages sent from the linked phone as `EXTERNAL_BUSINESS_DEVICE` l.57-122) → `handleInboundWhatsAppMessage`. RECONNECT_REQUIRED → `notifyWhatsAppReconnectRequired`.
- Shared inbound core `handleInboundWhatsAppMessage` (`lib/whatsapp/inbound.ts` l.159-545): dedupe on `whatsapp_messages` + reserve `whatsapp_external_messages` (23505 = duplicate) → match campaign recipient / `findOpenLeadByPhone` / create contact + lead (`WHATSAPP_INBOUND`, NEW) → assign → insert `whatsapp_messages` → `enqueueCopilotAnalysis` (l.430-438) → `MESSAGE_RECEIVED` event → reopen conversation (l.464-476) → opt-out / campaign reply handling → `notifyWhatsAppInboundMessage` for existing assignee (l.500-521) → `dispatchInboundToAgentOrQualification` (l.523-544).

**What Android must call:** only the app's REST routes (`send-message`, `send-media`(+`presign`), `messages`, `conversations`, `whatsapp-media`). Android never talks to Meta or the gateway directly, and the provider is transparent except: (a) `sessionOpen` / template fallback on Meta, (b) TEMPORARY_WEB returns `CONNECTION_UNAVAILABLE` when the QR session is down, (c) connection status is only exposed by `/api/whatsapp/connection` which is **cookie only** (`requireWhatsAppTenantMember`).

---

### B.2 Social Inbox (Facebook Messenger / Instagram)

- **Page:** `app/sales/social-inbox/page.tsx` → `SocialInboxSalesHost` (`components/social-inbox/SocialInboxWorkspace.tsx`); demo tenants get `DemoSocialPreview`.
- **Tables:** `supabase/migrations/20260919120000_social_inbox.sql` — `social_channel_connections` l.39, `social_identities` l.75, `social_conversations` l.100, `social_messages` l.168, `social_opportunities` l.205, `social_intent_signals` l.248, `social_identity_links` l.267, `social_webhook_events` l.289, `social_audit_events` l.312. Adds lead source `INSTAGRAM` and notification type `SOCIAL_INBOX` (l.8-34). Header comment: "Service role bypasses RLS; anon/authenticated are denied."
- **Inbound:** Meta webhook objects `page` / `instagram` → `ingestSocialWebhook` (`app/api/facebook/webhook/route.ts` l.17, l.310; `lib/social-inbox/webhook.ts` l.241, handles `entry.messaging` l.249 and `feed`/`comments` changes l.255). Pull sync: `POST /api/social-inbox/sync` → `syncSocialInbox` (`lib/social-inbox/sync.ts` l.49, 20 s per-client cooldown l.46-54) imports Graph conversations, messages and post comments.
- **Outbound:** `POST /api/social-inbox/conversations/[id]/reply` body `{ text, visibility: public|private, idempotencyKey, internalNote, aiDraft }` → `replyToConversation` → `sendSocialMessage` (`lib/social-inbox/providers.ts` l.50-103): public comment reply via Graph `/{commentId}/comments`, private DM via `/me/messages` with `messaging_type: "RESPONSE"`. **Text only — no attachment send.** Fails closed without a page token.
- **Other APIs:** `GET /api/social-inbox/workspace`, `GET /api/social-inbox/conversations/[id]`, `POST …/actions` (read, assign, resolve, convert to lead, create deal, follow-up, link identity — `lib/social-inbox/actions.ts`), `POST …/suggest-reply` (AI draft), `POST /api/social-inbox/bulk`, `GET/POST /api/social-inbox/connections`, `GET /api/social-inbox/oauth/start|callback`.
- **Auth:** `requireSocialInbox` (`lib/social-inbox/api-auth.ts`) → `requirePermission` with `P.SOCIAL_INBOX_*` (**Bearer OK**); `loadVisibleConversation` / `canSeeConversation` enforce assignment visibility.
- **Notifications:** `notifySocialInbox` (`lib/social-inbox/notifications.ts`) inserts type `SOCIAL_INBOX` but **drops `conversationId`** (stores `lead_id: null`, l.12-19), so the bell can only link to `/sales/social-inbox` (`NotificationBell.tsx` l.149-152).
- **Realtime:** none — no polling interval found in `components/social-inbox`; data refreshes on load/actions/manual sync (`useSocialInboxSession.ts` l.213-249).
- **Status: Integrated (Meta Graph, text only, no realtime). Android priority: Medium.** Not a separate backend; Android can reuse the same routes.

---

### B.3 Sales Copilot and agentic AI

There are **three distinct AI systems** relevant to a salesperson. Only one of them sends to customers.

#### B.3.1 Sales Copilot (conversation work items) — suggest + approve

- **Displayed:** dashboard daily workspace (`components/dashboard/sales/SalesCopilotDailyWorkspace.tsx`, mounted by `SalesDashboard.tsx` l.122, l.139), inbox side panel (`components/inbox/SalesCopilotWorkspace.tsx`, 20 s poll), and Tasks (projected tasks, B.4).
- **Tables:** `supabase/migrations/20261010113000_sales_copilot.sql` — `sales_copilot_analyses` l.36, `sales_copilot_work_items` l.53, `sales_copilot_jobs` l.111; RLS enabled. Work item columns: `action_type`, `queue` (needs_review/todo/waiting), `review_status` (pending/approved/dismissed/snoozed/stale), `execution_status` (none/running/succeeded/failed), `fulfilment_status` (open/fulfilled/obsolete), `priority` (high/medium/low), `proposed_at`, `current_due_at`, `snooze_until`, `evidence_message_ids`, `proposed_payload`, `payload_hash`, `missing_information`, `linked_quotation_id`, `linked_follow_up`, `audit`; unique open key `(client_id, lead_id, semantic_key)`. Adds `clients.copilot_contact_later_days` (default 7) and `copilot_checkin_offset_days` (default 1), `quotations.copilot_fingerprint`, creation source `SALES_COPILOT`. Migration comment: "Follow-ups stay on leads.follow_up_date. Quotations stay on quotations."
- **Trigger:** `enqueueCopilotAnalysis` (`lib/sales-copilot/jobs.ts`; 8 s debounce, upsert `sales_copilot_jobs`, then in-process `setTimeout(runDueCopilotJobs)`), called from inbound (`lib/whatsapp/inbound.ts` l.432) and outbound persist (`lib/whatsapp/persist-outbound.ts` l.73). `runDueCopilotJobs` is otherwise only run lazily from `GET /api/sales/copilot/conversations/[leadId]` (l.45). **No cron drains the job table.**
- **Analysis:** `runCopilotAnalysis` (`lib/sales-copilot/runtime.ts`) reads `leads`, last 40 `whatsapp_messages`, `clients`, `sales_execution_settings.work_start_time`, `quotations`, `products` (ACTIVE, ≤200), `listings` (≤80) and Company Brain (`loadCompanyBrainSnapshot`: playbook required fields, appointment types). `analyseConversation` (`lib/sales-copilot/analyse.ts` l.173) is **deterministic regex/heuristics** (needs/objections l.210-223; opt-out → no proposals l.188-203). Optional LLM enrichment `enrichAnalysis` (`lib/sales-copilot/ai.ts`, tool `submit_copilot_reading`, temperature 0, last 30 messages truncated to 400 chars, untrusted-content system prompt) only adds needs/objections/questions.
- **Action types:** open_commitment, customer_checkin, create_reminder/update_reminder, answer_question, contact_later, listing_shortlist, appointment, quotation_choice, quotation_draft, quotation_missing.
- **Industry differences:** real_estate enables listings and appointments; quotations enabled when a catalogue exists or the company is not real_estate (`runtime.ts` l.156-163).
- **Autonomous action:** **creates draft quotations** (actor "Sales Copilot") when products are clear and a deal exists (`runtime.ts` l.214-267). Drafts are never sent automatically.
- **Approval flow:** `POST /api/sales/copilot/work-items/[itemId]` body `{ action: approve|dismiss|snooze|retry|complete|choose, proposedAt?, snoozeUntil?, productId? }` — `canManageQuotationForLead` for quote actions else `canModifyLead` (**Bearer OK**). Before executing it re-runs analysis with `persist:false` and returns **409 stale** if `payload_hash` changed; `claimWorkItem` gives idempotency; `complete` on send_quotation requires the quote to be non-draft (l.79-91); `complete` on a linked follow-up clears `follow_up_date` (l.70-77).
- **Execution on approve** (`lib/sales-copilot/execute.ts` `executeWorkItem`): follow-up → `applyFollowUp` sets `leads.follow_up_date`, `follow_up_source`, `follow_up_execution_mode 'HUMAN_ONLY'`, logs FOLLOW_UP_SET (source sales_copilot), upserts `call_logs.callback_at` with notes `Sales Copilot reminder:{id}`; quotation_draft → `prepareQuotationDraft` (needs a deal + catalogue prices); **appointment only saves a follow-up — "No separate appointment was booked"** (l.311-336); send_quotation / answer_question / open_commitment are just marked approved (no customer message sent).
- **Read APIs:** `GET /api/sales/copilot/conversations/[leadId]` (`canReadLead`, Bearer OK) → `{ feature, analysis{status, summary, updatedAt, error}, items }`. `GET/PATCH /api/sales/copilot/settings` (`requireSalesActorFromRequest`; PATCH forbidden for SALESPERSON).
- **Labels:** `primaryLabel` (`present.ts` l.52-67): "Save reminder", "Add missing details", "Review draft", "Choose product", "Approve follow-up", "Draft reply", "Retry".
- **Status: Integrated (suggest + human approve; drafts quotes autonomously). Android priority: High.**

#### B.3.2 Dashboard daily workspace and daily plan / attention engine

- `GET /api/sales/dashboard/workspace?visitId=` — `requireSalesActorFromRequest` (**Bearer OK**) → `loadDailyWorkspace` (`lib/sales/dashboard/load-daily-workspace.ts`): `fetchSalespersonTasks(view mine)` → `buildWorkspaceBriefing` + `rankNextActions` (top 3); recent updates from `lead_events` (MESSAGE_RECEIVED, LEAD_ASSIGNED, LEAD_REASSIGNED, FOLLOW_UP_SET) and `quotation_events` (APPROVED, ACCEPTED) via `selectRecentUpdates(…,3)`. Payload `{ greetingPart, timezone, briefing, openCount, actions, viewAllHref:"/sales/tasks", copilotUnavailable, updates{heading "While you were away"|"Recent updates", timeframe, items, unavailable}, visitId, generatedAt }`. **GET side effect:** upserts `sales_dashboard_visits` (`supabase/migrations/20261011140000_sales_dashboard_visits.sql` l.4). UI actions: work-items POST (l.242), `PATCH /api/leads/{id}` (l.303, l.325), "View chat" (l.129), "View all Tasks" (l.420). **Status: Integrated. Priority: Critical** (this is the observed home screen).
- Daily plan: `GET /api/sales/daily-plan` and `POST /api/sales/daily-plan/actions` (body `{ idempotencyKey, actionType, reasonCode, sourceEntityType, sourceEntityId, action: complete|snooze|skip|resolve, snoozedUntil, skipReason, snoozePreset }`, skip requires a reason; `app/api/sales/daily-plan/actions/route.ts` l.13-23, l.63-65) — `requireSalesActorFromRequest` (**Bearer OK**); timezone from agency settings. Used by `TeamInbox.tsx` l.257, `ChatThread.tsx` l.803, `DailySalesIntelligencePanel`, `GoalsIntelligenceSection`. `TodaysFocusCard` / `TodaysPlanCard` exist but **are not mounted** anywhere (no JSX usage found). **Status: Integrated (secondary). Priority: Medium.**
- Attention engine: `sales_attention_items` (`20260902180000_sales_attention_engine.sql` l.8; states OPEN/SNOOZED/COMPLETED/DISMISSED/INVALIDATED, priority classes IMMEDIATE/TODAY/NEEDS_PROGRESS/WATCH; comment "Source of truth remains Tasks/Deals/Quotes/Conversations"), `sales_customer_commitments` l.77, `sales_conversation_summaries` l.137, `sales_attention_events` l.177. APIs `/api/sales/attention/*` (`requireSalesActorFromRequest`); UI `components/sales/command/TodaysFocusPanel.tsx` l.44-142 (`focus?enrich=1`, `enrich`, `new-enquiry`, `actions`). Morning digest `sendSalesFocusDigests` (`lib/sales/attention/morning-digest.ts`) inserts an in-app `SALES_FOCUS_DIGEST` notification once per day, run from `/api/cron/daily` (`app/api/cron/daily/route.ts` l.98-105). **Status: Integrated. Priority: Medium.**

#### B.3.3 Sales Command Center (`/sales/command`) — prepares, never sends

- Page `app/sales/command/page.tsx` → `SalesCommandWorkspace` ("Tell SegmiQ what you need done.").
- API `/api/agent/sales/command`: **POST** `{ message, sessionId, pageContext{conversationId, leadId, customerId, dealId, quotationId, ownerId, companyId, currentUserId}, commandId, surface: command_center|drawer, selection }`; **GET** `?flagsOnly=1` → flags, else bootstrap; **DELETE** cancels a session. Auth `resolveApiAuth` (**Bearer OK**) + `canUseSalesCommand`.
- Tables: `104_agent_sales.sql` — `agent_sales_sessions` (with `pending_input`), `agent_sales_messages`, `agent_executions` state WAITING_FOR_CONFIRMATION; `agent_company_settings.sales_agent_enabled` default **false**; adds `quotations.creation_source`.
- Supported intents (`lib/agent/sales/types.ts` l.8-22): CREATE_QUOTATION, UPDATE_DRAFT_QUOTATION, VIEW_QUOTATION, SEARCH_CUSTOMER/DEAL/PRODUCT/PACKAGE, COPY_LAST_QUOTATION, GET_TODAYS_FOCUS, NEXT_BEST_ACTION, DRAFT_FOLLOWUP, PREPARE_CALL_BRIEF. **Planned only** (`FUTURE_SALES_INTENTS` l.26-36): CREATE_FOLLOWUP, CREATE_TASK, CREATE_APPOINTMENT, UPDATE_DEAL_STAGE, ADD_INTERNAL_NOTE, TRANSFER_CONVERSATION, SHOW_MY_DEALS/FOLLOWUPS/APPOINTMENTS.
- Policy (`lib/agent/sales/policy.ts`): refuses deletes, user/role changes, product creation, stock, prices, quote approval, cost/margin; `salesActorCanAccessLead` (assigned, unassigned, collaborator, manager, or the open lead). Settings (`lib/agent/sales/settings.ts`): enabled only if `isSalesAgentGloballyEnabled() && salesAgentEnabled`; `allowDirectSend: false`. Confirmations via `pendingInput` incl. COPY_CONFIRM (`lib/agent/sales/runtime.ts` l.357-370).
- **Status: Integrated behind a default-off flag. Android priority: Medium.**

#### B.3.4 Customer-facing SegmiQ Agent — can act autonomously

- Entry: `dispatchInboundToAgentOrQualification` (`lib/agent/inbound-hook.ts`): if company setting `enabled` or `suggestReplies` → background `handleAgentInboundMessage` (l.88-108); else legacy scripted qualification unless learning mode is on or `allowLegacyQualification === false` (QR) (l.111-129). Sales Attention commitment extraction runs regardless (l.65-86).
- Settings table `agent_company_settings` (`098_segmiq_agent.sql` l.8-54): `enabled` default **false**, `autonomy_mode` ASSIST/COPILOT/AUTOPILOT default COPILOT, per-capability flags (e.g. `send_quotations` false, `send_follow_ups` true, `negotiate_discounts` false), rate limits.
- When it replies it calls `sendCanonicalWhatsAppText` with actor "SegmiQ Agent" / role SYSTEM (`lib/agent/runtime.ts` l.1094-1102) — i.e. **it sends to customers, on QR connections too** (canonical path, not `sendWhatsApp`). ASSIST mode restricts tools to an assist-safe set (l.713-718).
- Salesperson controls: `GET/PATCH /api/agent/conversations/[leadId]` (`resolveApiAuth`, **Bearer OK**) — actions pause, resume, disable, enable, takeover, release, set_mode (AI_HANDLING/AI_COPILOT/HUMAN_ONLY), send_draft, reject_draft, apply_suggestions, apply_action, approve_viewing, escalate, cancel_proactive (l.208-235). Access only for **managers or the assigned salesperson** (l.60-63) — so an unassigned conversation visible in pool mode returns 403 here. Human outbound sends also mark takeover (`afterHumanOutbound`).
- **Status: Integrated (default off). Android priority: High** for takeover/pause/draft approval when a tenant has it enabled.

#### B.3.5 Models and providers (names only)

`lib/agent/provider.ts` l.218-301: `AGENT_LLM_PROVIDERS = gemini | groq | anthropic | vercel`. Selection: `AGENT_LLM_PROVIDER` if set; else `AI_GATEWAY_API_KEY` → vercel, `GEMINI_API_KEY` → gemini, `GROQ_API_KEY` → groq, else anthropic (`ANTHROPIC_API_KEY`); fallback via `AGENT_LLM_FALLBACK`. Defaults: Gemini `gemini-3.6-flash` (`provider-gemini.ts` l.16, `GEMINI_MODEL`); Groq `openai/gpt-oss-20b` (`provider-groq.ts` l.23, `GROQ_MODEL`); Vercel AI Gateway `reflection/beam-free` with minimax models listed (`provider-gateway.ts` l.22-29, `AI_GATEWAY_MODEL`); Anthropic via `getAnthropicModel()` (`lib/ai/claude`). The same provider abstraction serves Copilot enrichment, the Command Center and the customer agent.

---

### B.4 Tasks, follow-ups, daily work and calendar

#### B.4.1 Data model — tasks are derived, not stored

- **There is no sales `tasks` table.** (`work_project_tasks` and `agency_tasks` exist but are unrelated.) Capabilities returned by the API say so explicitly (`lib/sales/tasks/sales-tasks-data.ts` l.456-465): `hasStandaloneTasks:false, hasTaskPriorities:false, hasTaskStatuses:false, hasTaskAssignees:false, hasCreatedBy:true, completionClearsFollowUp:true`, note "Tasks are lead follow-ups (leads.follow_up_date + call_logs.callback_at). Priority is derived from lead score/manual_priority. Completing a task clears the follow-up date."
- Sources of a task row (`fetchSalespersonTasks`): `leads.follow_up_date` (assigned to user) + latest `call_logs.callback_at` (`fetchLatestScheduledCallbacksByLeadId`); creator from latest FOLLOW_UP_SET event; plus Copilot work items projected by `loadCopilotTasksForOwner` / `copilotRowToTask` (`lib/sales-copilot/project.ts`; approved linked follow-ups suppress duplicate lead tasks). Types (`lib/sales/tasks/types.ts`): follow_up, call, quote_review, whatsapp.
- **Statuses:** open vs completed only (completed = FOLLOW_UP_SET with `completed` or null date). Copilot items carry their own review/execution/fulfilment statuses (B.3.1).
- **Priority:** derived (`priorityFromLead`: manual_priority or score). **Due date:** `follow_up_date` (+ callback time). **Overdue:** computed at read time (also in calendar adapters, `lib/sales/calendar/adapters.ts` l.72-74). Default timezone Africa/Harare.
- **Creation sources:** human (`PATCH /api/leads/{id}` sets `follow_up_source 'HUMAN_CREATED'`, `app/api/leads/[leadId]/route.ts` l.160-162), call logs (callback_at), Copilot approval (`applyFollowUp`), customer agent calendar tools (`lib/agent/tools/calendar.ts` header l.8-13: "No parallel agent calendar exists").
- **Approvals:** only for Copilot work items (B.3.1).

#### B.4.2 APIs

| Action | API | Auth | Status | Priority |
|---|---|---|---|---|
| List tasks | `GET /api/sales/tasks?view=mine\|assigned\|created\|all` | `requireSalesActorFromRequest` — Bearer OK | Integrated | Critical |
| Create / reschedule / complete | `PATCH /api/leads/{id}` `{ follow_up_date }` / `{ follow_up_date: null }` (`SalesTasksClient.tsx` l.440, l.465; `AddTaskSheet.tsx` l.71) | `canModifyLead` — Bearer OK | Integrated | Critical |
| Copilot task actions | `POST /api/sales/copilot/work-items/{id}` (`SalesTasksClient.tsx` l.350) | Bearer OK | Integrated | High |
| Quick log | `quick-log` route | `requireSalesActor` — cookie only | Integrated (web) | Medium |
| Legacy `/sales/followups` | redirect to `/sales/tasks` (`app/sales/followups/page.tsx`) | — | Redirect | — |

#### B.4.3 Calendar

- `app/sales/calendar/page.tsx` (server page, cookie session) builds events from: leads with `follow_up_date` assigned to the user (l.93-100) + latest `call_logs.callback_at` (l.178-179), and open deals' `next_action_at` / `next_action_label` (l.109-115, l.256-272). Kinds inferred (`adapters.ts` l.34-44): FOLLOW_UP, CALL, QUOTE_REVIEW; SITE_VISIT / INSTALLATION_MEETING / PERSONAL exist as labels (l.9-19).
- Writes: `AddEventSheet.tsx` / `EditEventSheet.tsx` call `PATCH /api/deals/{id}` `{ next_action_at, next_action_label }` (l.136-142; `next_action_at` fixed at 10:00 local, `adapters.ts` l.143-145) or `PATCH /api/leads/{id}` `{ follow_up_date }` (l.165-169). The chosen **kind and notes are merged only into client state** (`onCreated({ ...event, kind, notes })`, l.158) — not persisted.
- **No calendar API** exists; the event list is server-rendered only. Copilot work items, real-estate `viewings` (`082_real_estate_vertical.sql` l.107) and attention items are not shown on this page (not found in the page's queries).
- **External calendar (Google/Outlook/ICS): Not found** (search for Google Calendar API, Microsoft Graph, `text/calendar`, `BEGIN:VCALENDAR` across `app`, `lib`, `components`, `supabase`, `services`, `sales-app/src` returned no matches).
- **Status: Partial (derived view, web-only). Android priority: Medium.**

#### B.4.4 Reminder delivery

| Channel | Evidence | Reality |
|---|---|---|
| Cron | `vercel.json`: `/api/cron/check-followups` every minute, `/api/cron/daily` `0 6 * * *`; both `isAuthorizedCronRequest` | Configured. Note `app/api/cron/daily/route.ts` l.17-20 comment says daily "for Vercel Hobby (free): cron schedules must run at most once per day" — whether the per-minute job actually runs on the deployed plan is **not confirmed**. |
| WhatsApp to salesperson | `executeFollowUpReminders` (`lib/follow-up-reminders.ts` l.675): morning digest (daily cron, `morningOnly`), T-30 rep + T-30 lead (`t30Only`, per-minute cron); `sendWhatsApp` template `FOLLOW_UP_REMINDER` to the **salesperson's phone** | Meta only. `sendWhatsApp` returns UNSUPPORTED for TEMPORARY_WEB (`lib/messaging/provider.ts` l.36-44). |
| In-app `FOLLOW_UP_DUE` | inserted **only after a successful WhatsApp send** (`lib/follow-up-reminders.ts` l.350-359, l.448-457) | QR-only tenants get **neither** WhatsApp nor in-app follow-up reminders. |
| In-app digest | `SALES_FOCUS_DIGEST` (morning, B.3.2) | Integrated, once/day. |
| Email (Resend) | `notifyNewLead` uses `sendEmailWithLog` | New-lead email only; no follow-up email path found. |
| Web push / FCM | — | **Not found** (B.5.4). |
| Capacitor `sales-app` | local notifications from 45 s polling of `/api/notifications` | Only while the app process runs (B.5.4). |

**Status: Partial. Android priority: Critical** (reminders are the core value of tasks on mobile).

---

### B.5 Important Messages and notifications

#### B.5.1 Data model

- `notifications` (`supabase/schema.sql` l.210-220): id, user_id, type, message, read, lead_id, created_at; later columns returned by the API: client_id, quotation_id, weekly_report_id, introduction_id. Targeting is **per user row** (one insert per recipient). Latest type CHECK (`20261018130000_buyer_introduction_decisions.sql` l.28-38): NEW_LEAD, WHATSAPP_MESSAGE, WHATSAPP_CONNECTION_ALERT, FOLLOW_UP_DUE, FOLLOW_UP_PREP, DEAL_WON, LEAD_FLAG, UNCONTACTED_MANAGER_ALERT, FB_TOKEN_EXPIRED, BACKFILL_COMPLETE, PHOTO_UPLOADED, STORAGE_WARNING, TEAM_MEMBER_JOINED, QUOTATION_ALERT, AGENT_ALERT, INVENTORY_ALERT, COMMERCIAL_IMPORT, LEARNING_ALERT, COMPLIANCE_ALERT, SALES_FOCUS_DIGEST, SOCIAL_INBOX, WEEKLY_TEAM_REPORT, WORK_PROJECT_ALERT, BUYER_INTRODUCTION. **No Copilot-specific type.**
- `platform_announcements` (`20261018160000_platform_announcements.sql` l.5) + `platform_announcement_reads` (l.24) for What's New.

#### B.5.2 Producers (alerts by event)

| Event | Producer | Channels |
|---|---|---|
| New lead | `notifyNewLead` (`lib/notifications.ts`) | WhatsApp (Meta), email (Resend), in-app NEW_LEAD |
| New WhatsApp message (assigned lead) | `notifyWhatsAppInboundMessage` (l.530-544) | In-app WHATSAPP_MESSAGE only |
| No salesperson available | `notifyAdminsNoSalesperson` | managers |
| Assignment / transfer | `notifyBulkReassignment` (transfer route) | in-app (detail of payload not re-read) |
| Follow-up due | `executeFollowUpReminders`, `notifyFollowUpReminder` | WhatsApp; in-app only if WhatsApp succeeded |
| Uncontacted lead | `checkUncontactedLeads` (daily cron) | LEAD_FLAG |
| Deal won | `notifyDealWon` | — |
| Social message | `notifySocialInbox` | in-app SOCIAL_INBOX (no conversation link) |
| QR disconnected | `notifyWhatsAppReconnectRequired` | WHATSAPP_CONNECTION_ALERT |
| Daily focus | `sendSalesFocusDigests` | SALES_FOCUS_DIGEST |
| Meeting / appointment | — | **Not found** (no appointment entity; Copilot "appointment" saves a follow-up) |
| Copilot proposal | — | **Not found** (Copilot surfaces only through polling panels) |

`createInAppNotification` (`lib/notifications.ts` l.210) is the generic helper.

#### B.5.3 APIs and UI

| API | Auth | Notes | Status | Priority |
|---|---|---|---|---|
| `GET /api/notifications?limit≤50` | `getAuthFromRequest` — Bearer OK | `{ notifications[…], unreadCount }` | Integrated | Critical |
| `POST /api/notifications/mark-read` | Bearer OK | Marks **all** read; **no per-id endpoint** | Partial | High |
| `GET /api/important-messages` | Bearer OK (demo guest rejected) | `{ items, unreadCount, announcementsAvailable }` — aggregates `notifications` of type BUYER_INTRODUCTION, pending `real_estate_buyer_introductions`, published `platform_announcements` by audience (`lib/important-messages/feed-service.ts`) | Integrated | Medium |
| `POST /api/important-messages/read` | Bearer OK | `{ notificationIds[], announcementIds[] }`, ≤40 each | Integrated | Medium |

- **Bell** `components/NotificationBell.tsx`: server-rendered unread count, fetch 15 on open (l.73), mark-all (l.104), **deep links computed client-side** in `leadHref` (l.117-165): QUOTATION_ALERT → `/sales/quotes/{id}`; AGENT_ALERT → `/sales/inbox?lead=`; any other row with `lead_id` (incl. WHATSAPP_MESSAGE) → `/sales/leads?lead=` (not the inbox); SOCIAL_INBOX → `/sales/social-inbox`; BUYER_INTRODUCTION → `/sales/buyers/introductions?open=`. Mounted in `SalesAppShell.tsx` l.244, `SalesMobileTopBar.tsx` l.78, `SalespersonHubHeader.tsx` l.71, and others.
- **Important Messages ("Messages" dock)** `components/important-messages/ImportantMessagesDock.tsx`: `ImportantMessagesProvider` in `SalesAppShell.tsx` l.261 and `CompanyWorkspaceShell.tsx` l.55; categories approvals / collaboration / whats_new and priorities action / notice / info (`lib/important-messages/model.ts`, `safeInternalPath` for links); only SUPER_ADMIN publishes announcements. Opened also by `ChatThread.tsx` l.1030 event. The feed **does not include** new messages, follow-ups or Copilot alerts.
- **Status:** bell Integrated; Important Messages Integrated (narrow scope).

#### B.5.4 Push reality

- **Web push / FCM / APNs: Not found.** No `web-push`, FCM or push subscription storage was found. `components/ServiceWorkerCleanup.tsx` unregisters old service workers outside `/cloud`; the only service worker registration is the `/cloud` PWA (`app/cloud/components/ServiceWorkerRegistration.tsx`, `InstallPrompt.tsx`), unrelated to sales.
- Existing Capacitor app `sales-app/` (package `segmiq-sales`, Capacitor 7, `@capacitor/local-notifications`, **no push plugin**) polls `/api/notifications` every 45 s (`sales-app/src/hooks/useNotificationAlerts.ts` l.13, l.76) and raises local tray notifications. It does **not** call inbox, WhatsApp or Copilot APIs.
- **Android push will need (new work, not existing):** a device-token table and registration endpoint, an FCM sender, and a fan-out hook at the existing producer points (`createInAppNotification`, `notifyWhatsAppInboundMessage`, `notifyNewLead`, follow-up reminders, `notifySocialInbox`, reconnect alerts). Payloads must carry entity ids (lead/quotation/introduction/social conversation) — the social producer currently drops its id.
- **Status: Not found. Android priority: Critical.**

---

### B.6 Feature summary

| Feature | Status | Key APIs (method path — auth) | Tables | Role rules | Android priority |
|---|---|---|---|---|---|
| Conversation list | Integrated | GET `/api/inbox/conversations` — Bearer | leads, whatsapp_messages, notifications, + joins | SP: own + unassigned (direct/pool) or own (round_robin); no WON/LOST/NQ | Critical |
| Message view | Integrated | GET `/api/inbox/conversations/{leadId}/messages` — Bearer | whatsapp_messages, lead_events, message_logs, quotation_events | `canReadLead` | Critical |
| Send text | Integrated | POST `/api/leads/{leadId}/send-message` — Bearer | message_logs, whatsapp_messages, lead_events | `canModifyLead` | Critical |
| Send media | Integrated | POST `/api/leads/{leadId}/send-media`(+`/presign`) — Bearer | whatsapp_messages, R2 | `canModifyLead` | High |
| Read media | Integrated | GET `/api/inbox/whatsapp-media/{messageId}` — Bearer | whatsapp_messages, R2 | `canReadLead` (FILES) | High |
| Quick replies | Integrated (read) | GET `/api/inbox/quick-replies` — Bearer; POST — cookie | whatsapp_quick_replies | — | Medium |
| Internal notes | Integrated | POST `/api/leads/{leadId}/internal-note` — Bearer | lead_events | `canModifyLead` | Medium |
| Claim / transfer | Integrated (web) / **cookie only** | POST `/claim`, POST `/transfer` | leads, lead_events | assigned rep or manager | High |
| Resolve / reopen | Integrated (web) / **cookie only** | PATCH `/api/inbox/conversations/{leadId}/status` | leads | — | High |
| Support categorisation | Integrated (web) / **cookie only** | support-case, transfer-support | support_cases, leads | — | Medium |
| Clear chat | Integrated (destructive) | POST `/api/inbox/conversations/{leadId}/clear` | deletes from several | anyone who can modify | Low (do not expose) |
| Realtime | Polling only | — | — | — | Critical |
| Social Inbox | Integrated (text, no realtime) | `/api/social-inbox/*` — Bearer (`requirePermission`) | social_* | `P.SOCIAL_INBOX_*` + assignment | Medium |
| Sales Copilot | Integrated (suggest + approve; auto-drafts quotes) | GET `/api/sales/copilot/conversations/{leadId}`, POST `/api/sales/copilot/work-items/{id}` — Bearer | sales_copilot_* | `canModifyLead` / `canManageQuotationForLead`; settings PATCH not SP | High |
| Daily workspace | Integrated | GET `/api/sales/dashboard/workspace` — Bearer | sales_dashboard_visits + reads | sales actor | Critical |
| Daily plan / attention | Integrated | `/api/sales/daily-plan*`, `/api/sales/attention/*` — Bearer | sales_attention_*, sales_daily_focus_log | sales actor | Medium |
| Command Center | Integrated, default off | POST/GET/DELETE `/api/agent/sales/command` — Bearer | agent_sales_* | `canUseSalesCommand` | Medium |
| Customer agent controls | Integrated, default off | GET/PATCH `/api/agent/conversations/{leadId}` — Bearer | agent_* | manager or assigned only | High |
| Tasks | Integrated (derived) | GET `/api/sales/tasks`, PATCH `/api/leads/{id}` — Bearer | leads, call_logs, lead_events, sales_copilot_work_items | sales actor / `canModifyLead` | Critical |
| Calendar | Partial | none (server page); writes via PATCH leads/deals | leads, call_logs, deals | own items | Medium |
| External calendar | Not found | — | — | — | Low |
| Reminders | Partial (Meta-only, cron) | cron routes | leads, call_logs, claim tables (`084`, `085`) | — | Critical |
| Notifications (bell) | Integrated | GET `/api/notifications`, POST `/mark-read` — Bearer | notifications | per user | Critical |
| Important Messages | Integrated (narrow) | GET `/api/important-messages`, POST `/read` — Bearer | notifications, platform_announcements(_reads), real_estate_buyer_introductions | per user / audience | Medium |
| Push | Not found | — | — | — | Critical |

---

### Findings and risks

1. **Follow-up reminders silently fail for QR (TEMPORARY_WEB) companies, including the in-app row.** `sendWhatsApp` returns UNSUPPORTED for TEMPORARY_WEB (`lib/messaging/provider.ts` l.36-44), and the `FOLLOW_UP_DUE` notification is only inserted after a successful send (`lib/follow-up-reminders.ts` l.350-359, l.448-457).
2. **No push of any kind.** Only polling and server-rendered counts; the Capacitor app relies on 45 s polling (`sales-app/src/hooks/useNotificationAlerts.ts` l.13, l.76). `ServiceWorkerCleanup.tsx` removes non-`/cloud` workers.
3. **Several Sales Hub mutations are cookie-only** and unusable with the mobile Bearer token: status resolve/reopen, transfer, claim, support-case, transfer-support, quick-replies POST, `/api/whatsapp/connection` (see B.1.9, B.1.11, B.1.8).
4. **Conversation list does not scale for mobile:** `limit(500)`, no pagination (`lib/inbox/fetch-conversations.ts` l.159-165), polled every 3 s (`TeamInbox.tsx` l.150).
5. **Copilot jobs have no durable worker:** in-process `setTimeout` after an 8 s debounce plus lazy runs on `GET /api/sales/copilot/conversations/{leadId}` (l.45); serverless instance recycling can leave `sales_copilot_jobs` pending until someone opens the conversation.
6. **Destructive clear-chat is exposed to salespeople** and wipes messages, logs, events and all Copilot rows (`app/api/inbox/conversations/[leadId]/clear/route.ts`; `ChatThread.tsx` l.1097-1100).
7. **Inbound QR media is stored with public R2 URLs** and the media endpoint 302-redirects to them (`gateway-events/route.ts` l.83-100; `whatsapp-media/[messageId]` l.27-46), so a leaked URL bypasses `canReadLead`.
8. **GET endpoints with side effects:** messages GET marks notifications read (l.68-74); workspace GET upserts `sales_dashboard_visits`. Android prefetching would clear unread state / move the "While you were away" window.
9. **Notifications:** no per-id mark-read; deep links exist only in web client code (`NotificationBell.tsx` l.117-165); WHATSAPP_MESSAGE links to the lead page not the inbox; social notifications drop the conversation id (`lib/social-inbox/notifications.ts` l.12-19); no Copilot or meeting notification types.
10. **The 79 badge is a sum of overlapping lane counts** (`hotLeads + needsReply + followUpDue`, `SalesInboxPageView.tsx` l.75-78), not unread messages; no API returns badge counts.
11. **Planned vs implemented AI:** Copilot "appointment" only saves a follow-up (`lib/sales-copilot/execute.ts` l.311-336); Command Center follow-up/task/appointment/deal-stage/note/transfer intents are `FUTURE_SALES_INTENTS` (`lib/agent/sales/types.ts` l.26-36). The customer-facing agent can send WhatsApp replies autonomously when enabled (`lib/agent/runtime.ts` l.1094-1102), including on QR connections.
12. **Agent controls 403 on unassigned conversations** for salespeople (`app/api/agent/conversations/[leadId]/route.ts` l.60-63), although pool-mode salespeople can see and reply to them.
13. **Calendar edits lose kind and notes** (client-state only, `AddEventSheet.tsx` l.136-169); no calendar API, no external sync.
14. **Cron cadence not confirmed:** `vercel.json` schedules check-followups every minute, while `app/api/cron/daily/route.ts` l.17-20 describes a Hobby-plan once-per-day limit.
15. **Twilio is dead code** (`lib/messaging/twilio.ts` unimported); do not plan around it.

### Implications for Android

- **Reuse, don't rebuild, the messaging backend.** All send/receive goes through the app's REST routes; providers (Meta Cloud, coexistence, QR gateway) are transparent to Android. Android must handle `sessionOpen=false` (Meta template fallback), `CONNECTION_UNAVAILABLE` (QR down) and the absence of templates/broadcast on QR.
- **Bearer-ready today:** conversation list, messages, send-message, send-media(+presign), whatsapp-media, internal-note, quick-replies GET, Copilot conversation + work-items, dashboard workspace, daily plan, attention, tasks, `PATCH /api/leads/{id}`, notifications, important-messages, social inbox, agent conversation controls, Command Center.
- **Need server changes before Android can ship them:** claim, transfer, resolve/reopen, support-case/transfer-support, quick-reply create, WhatsApp connection status (switch guards to the `*FromRequest` / `getAuthFromRequest` family — same backend, no new messaging service). Add pagination/`updatedSince` to the conversation list, a side-effect-free messages fetch (or explicit mark-read), per-id notification mark-read, and a badge-counts endpoint.
- **Push is greenfield:** device-token registration + FCM fan-out at the existing `notifications` producers, with entity ids for deep links. Until then, polling must be backed off (the web's 2.5–3 s cadence is not acceptable on mobile).
- **Reminders:** fix the "in-app only after WhatsApp success" coupling so QR tenants get reminders, then deliver `FOLLOW_UP_DUE` via push.
- **Copilot on mobile:** render work items with the same labels, use the approve/dismiss/snooze/complete/choose actions, and handle 409 stale by refetching. Treat Copilot as suggest-only except for its draft quotations. Expose agent takeover/pause/draft approval where tenants enable the customer agent.
- **Tasks:** model a task as a lead follow-up (+ callback time) or a Copilot work item; completion = clear `follow_up_date`. There is no task status/priority/assignee to sync.
- **Do not expose** clear-chat on mobile; avoid caching public R2 media URLs.
- The existing `sales-app` Capacitor client covers leads, quotations and notifications only; the inbox, Copilot and tasks are net-new for the native app.
