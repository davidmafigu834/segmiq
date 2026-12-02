# 04 — Real Estate Module (Salesperson / Agent Experience)

Audience: Android team building the native **SegmiQ Sales** app.
Scope: everything a real-estate salesperson (role `SALESPERSON`, labelled "Agent") can see or do in the web app, traced from UI → API → service → table.
Method: static read-only code review of `d:\Users\ddsta\Documents\segmiq`. **Runtime verification: Not performed.** No files other than this report were created or modified.

Status legend: **Fully implemented (integrated)** · **Partially implemented** · **UI only** · **Backend only** · **Planned but not implemented** · **Not found**.
Android priority legend: **Critical** · **High** · **Medium** · **Low**.
Auth legend: **Bearer-capable** = route uses `requireClientAccessFromRequest` (cookie first, then Bearer JWT — `lib/auth/resolveApiAuth.ts` L103 comment "Cookie session first (web unchanged), then Bearer JWT for the field app"); **Cookie-only** = route uses `getServerSession(authOptions)` directly.

---

## 1. Real estate mode resolution, navigation, hidden/relabelled pages

### 1.1 Detection logic

| Layer | Evidence | Behaviour |
|---|---|---|
| DB column | `supabase/migrations/082_real_estate_vertical.sql` L6-8 | `clients.business_type text NOT NULL DEFAULT 'trades' CHECK (business_type IN ('trades','real_estate'))` |
| Type + helper | `lib/terminology.ts` L9 (`BusinessType = "trades" \| "real_estate"`), L65-67 `isRealEstate()` | Single source of truth for "is RE" |
| Terminology | `lib/terminology.ts` L45-49 | Lead→**Inquiry/Inquiries**, Salesperson→**Agent/Agents**, Project→**Property/Properties**, Appointment→**Viewing/Viewings** |
| Sales layout | `app/sales/layout.tsx` L10-31 | Reads `business_type` (+ `sales_workflow_preset`) from `clients`, or from the pinned demo workspace for demo guests; wraps children in `CompanyWorkspaceProvider` |
| Client context | `components/company/CompanyWorkspaceContext.tsx` L25-45 | Exposes `businessType`, `isRealEstate` via `useCompanyWorkspace()` |
| Page gating | `lib/real-estate/gating.ts` L5-14 `shouldRedirectFromRealEstateRoute` | Every RE page under `app/sales/*` re-reads `clients.business_type` with the admin client and redirects non-RE to `/sales/dashboard` |
| API gating | e.g. `app/api/clients/[clientId]/leads/[leadId]/real-estate/route.ts` L34-41; `acquisition-service.ts` L249 `assertRealEstateClient` | RE APIs return 403 for non-RE tenants |

Notes for Android:
- The decision is **tenant-level** (company), not user-level. Android needs `clients.business_type` in its session/bootstrap payload. A dedicated "workspace mode" API endpoint was **not found**; the web resolves it server-side per page.
- Demo guests: `app/sales/layout.tsx` and `app/sales/pipeline/page.tsx` L60-68 handle `session.demoGuest` via `readPinnedDemoWorkspace`, but the RE-only pages (e.g. listings, buyers) use `getServerSession` + a direct `clients` read. Demo-guest support on RE-only pages: **not confirmed**. The RE pipeline board is explicitly skipped for demo guests (`pipeline/page.tsx` L68 `!session.demoGuest`).

### 1.2 Navigation resolution

`lib/sales/navigation/sales-nav-config.ts`:
- L377-532 `resolveSalesNavItems(isSolo, businessType, …)`: for RE **removes** `quotes`, `projects`, `myWork`; **relabels** `leads` → "Inquiries"; **inserts** RE items.
- L286-296 `salesMobilePrimaryItems`: RE bottom bar = **dashboard, whatsapp, listings ("Properties"), tasks**; non-RE = dashboard, pipeline, whatsapp, tasks.
- L534-559 sections; L561-565 RE labels (Dashboard/Home, "Sales Inbox"/Inbox, "My Activities"/Activities); L567-588 RE section order and labels: "Property acquisition", "Buyer & tenant sales", "Agency operations", "More tools", "System".
- `components/sales/navigation/SalesSidebar.tsx` L140-186: RE renders `ReWorkspaceContext` ("Agent workspace" / "Real Estate") + `ReSidebarSections` (collapsible, persisted under `segmiq-re-nav-groups-sales`).
- `components/sales/navigation/SalesMoreSheet.tsx` L94-131: RE uses `ReMobileMenuSheet`.
- `components/sales/navigation/SalesBottomNav.tsx` L73-160: RE label "Menu" instead of "More"; WhatsApp badge special case only for non-RE (L91).
- `components/sales/navigation/SalesMobileTopBar.tsx` L57-79: RE-specific top bar, theme toggle hidden for RE.

### 1.3 RE-only routes (all under `app/sales/`)

All pages: `getServerSession` + `canActAsSalesperson` + `shouldRedirectFromRealEstateRoute` + `SalesLayout`/`SalesAppShell`.

| Route | Page component (props) | Nav label / section | Status | Android priority |
|---|---|---|---|---|
| `/sales/buyers` | `BuyerSalesWorkspace basePath="/sales/buyers"` | Buyers & Tenants / Buyer & tenant sales | Fully implemented | **Critical** |
| `/sales/buyers/[searchId]` | `BuyerSearchDetail offersHref="/sales/offers"` | (detail) | Fully implemented | **Critical** |
| `/sales/buyers/introductions` | `IntroductionQueue basePath="/sales"` | Introductions | Fully implemented | High |
| `/sales/matching` | `MatchingWorkspace buyersPath="/sales/buyers"` | Property Matching | Fully implemented | High |
| `/sales/viewings` | `SalesViewingsList` | Viewings | Fully implemented | **Critical** |
| `/sales/acquisitions` | `AcquisitionWorkspace basePath="/sales/acquisitions"` | Property Opportunities / Property acquisition | Fully implemented | High |
| `/sales/acquisitions/[opportunityId]` | `AcquisitionDetail canReview={false} ownersPath="/sales/owners"` | (detail) | Fully implemented | High |
| `/sales/owners` | `OwnerList basePath="/sales/owners"` | Property Owners | Fully implemented | Medium |
| `/sales/inspections` | `InspectionList` (from `AcquisitionLists`) | Inspections | Fully implemented (list); edit via opportunity detail | High |
| `/sales/mandates` | `MandateList` | Mandates | Fully implemented | Medium |
| `/sales/listings` | `ListingsManager canApprove={false}` | Property Listings ("Properties" on mobile) / Agency operations | Fully implemented (no detail page in /sales) | **Critical** |
| `/sales/offers` | `OffersWorkspace variant="agent" inquiriesHref="/sales/pipeline" complianceHref={null}` | Offers & Deals | Fully implemented | **Critical** |
| `/sales/transactions` | `TransactionsWorkspace variant="agent"` | My Transactions | Fully implemented | High |
| `/sales/commissions` | `CommissionsWorkspace mineOnly` | My Commissions | Partially implemented (feature-flagged, see §9) | Medium |

### 1.4 Shared pages that change behaviour for RE

| Route | RE behaviour | Evidence | Status | Priority |
|---|---|---|---|---|
| `/sales/dashboard` | Agent "My Day" workspace instead of KPI dashboard | `components/dashboard/sales/SalesDashboard.tsx` L63-123 | Fully implemented | **Critical** |
| `/sales/pipeline` | `RealEstatePipelineBoard` "My pipeline" (inquiries by stage), skipped for demo guests | `app/sales/pipeline/page.tsx` L68-116 | Fully implemented | High |
| `/sales/leads` | Relabelled "Inquiries"; opens `RealEstateInquiryWorkspace` panel with working Call/WhatsApp | `components/sales/leads-directory/SalesLeadsClient.tsx` L149, L880-894 | Fully implemented | **Critical** |
| `/sales/calendar` | **Unchanged** — no viewings/inspections (only `leads`, `deals`, `quotations`) | `app/sales/calendar/page.tsx` L95-248 | Partially implemented for RE | High |
| Quick actions | "Add lead"→"Add inquiry", "View quotations"→"View listings" | `components/sales/shell/SalesAppShell.tsx` L94-151, L366-368 | Fully implemented | Medium |
| Add-to-hub sheet | RE source list (`HUB_RE_SOURCES`), "How did this client hear about us?", Referred-by / Portal fields | `components/sales/AddToHubSheet.tsx` L87, L191-192, L451-483 | Fully implemented | High |
| Hidden for RE | `/sales/quotes`, projects, `/sales/work` (solar-only, `companyUsesSolarWorkflow`) | `sales-nav-config.ts` L377-532 | n/a | n/a |
| `/sales/compliance` | **Not found** — compliance is only reachable via panels | Glob of `app/sales` | Not found (page) | — |

---

## 2. Real estate dashboard

**Status: Fully implemented (integrated)**, with defects listed below. **Android priority: Critical.**

- Route: `/sales/dashboard` → `app/sales/dashboard/page.tsx` L13-67 → `getSalesDashboardData` (`lib/sales/get-sales-dashboard-data.ts` L1120-1133 reads `business_type`, calls `getAgentRealEstateDashboard`; `realEstate: AgentReDashboard | null` at L103).
- Branch: `SalesDashboard.tsx` L100-123 renders `DashboardHeader` ("Here's what needs attention across your inquiries and viewings today.", `showQuickActions=false`) then `AgentDailyWorkspace` with an embedded `SalesCopilotDailyWorkspace` (`copilot` prop). Role label "Agent" (L66).

### 2.1 Server data (`lib/sales/get-agent-real-estate-dashboard.ts`)
| Data | Source | Evidence |
|---|---|---|
| Assigned inquiries (≤300) | `leads` where assigned to user | L82-91 |
| Listings | all client `listings` | L96 |
| Viewings yesterday→today | `viewings` where `agent_id = user` | L110-118 |
| Priorities (top 12) | `derivePriorityItem`/`rankPriorityItems` | L161-204 |
| Follow-ups | `leads.follow_up_date` | L206-220 |
| New inquiries count | leads with status `NEW` — **no date filter** | L222 |
| Offers in progress | `real_estate_offers` where `buyer_agent_id = user` only | L230 |
| Compliance actions | `listAgentComplianceActions` | L269 |
| Transactions needing attention | `listAgentTransactionActions` | L274 |

### 2.2 Client fetches (`components/real-estate/AgentDailyWorkspace.tsx`)
- `useReFetch` GET `/api/clients/{id}/buyer-reports`, `/buyer-searches?metrics=1`, `/acquisitions/overview`, `/transactions?tab=active` (L204-207).
- Complete follow-up: PATCH `/api/clients/{id}/leads/{leadId}/real-estate` `{follow_up_date:null}` (L210-222).
- Attention groups: overdue / today / awaiting / opportunity, combining inquiries, offers, compliance, transactions, buyer priorities (L224-369).
- Quick actions (L417-470): New opportunity → `/sales/acquisitions?new=1`; Add buyer or tenant → `/sales/buyers?new=1`; Add inquiry; Find properties → `/sales/matching`; Schedule viewing → `/sales/buyers` (no direct viewing creation); Log call. `onAddInquiry`/`onLogCall` undefined for demo guests.
- Metric cards (L578-596): New inquiries → `/sales/leads`; Follow-ups due → `/sales/tasks`; Viewings today → `/sales/viewings`; Offers in progress → `/sales/offers`.
- Today's schedule → `/sales/calendar` (L600-645); "My active work": buyers, opportunities, transactions (L647-801); Copilot (L803).
- Overlays: `RealEstateInquiryWorkspace` (L807-815), `OfferDetailPanel` (`complianceHref` null), `ComplianceCasePanel`.

### 2.3 Dashboard defects
1. "New inquiries" card subtitle is **"Received today"** (L579) but the count is all `NEW` leads ever (dashboard lib L222).
2. Dashboard inquiry overlay passes `onCall={() => undefined}` and `onWhatsApp={() => undefined}` (L811-812); `RealEstateInquiryWorkspace` renders **Call** and **WhatsApp** buttons wired to those props (L131-134, L290). The buttons are visible and **do nothing**. The same no-op wiring exists in `RealEstatePipelineBoard.tsx` L292-293. `/sales/leads` wires them correctly (`SalesLeadsClient.tsx` L888-894).
3. "Offers in progress" only counts offers where the agent is **buyer agent**; listing-agent offers are excluded (L230).
4. "Today's schedule" links to `/sales/calendar`, which has no viewings (see §8).

---

## 3. Listings

**Status: Fully implemented (integrated)** for list/create/edit/photos/status; **no listing detail page in /sales**. **Android priority: Critical.**

| Aspect | Evidence |
|---|---|
| Page | `/sales/listings` → `ListingsManager canApprove={false}` (`components/real-estate/ListingsManager.tsx`, 1164 lines) |
| List | GET `/api/clients/{id}/listings` (Bearer-capable): filters `status`, `development_id`, `q`, `suburb`, `transaction_type`, min/max price, `bedrooms`, limit ≤1000; embeds agent & development. **No approval/agent filter** — every agent sees all drafts and pending listings |
| Register metrics | POST `/api/clients/{id}/listings/register` (Bearer-capable, `listings/register/route.ts` L172-173), RPC `re_listing_register_metrics` (`20261016220000_real_estate_final_corrections.sql` L721) — interest/search/viewing/offer counts, active transaction, mandate status |
| Create | POST `/api/clients/{id}/listings` (cookie-only). `canSubmitListings` (L97) includes SALESPERSON; non-managers get `pending_approval` or `draft` (L122-123); `agent_id: body.agent_id ?? (SALESPERSON ? userId : null)` (L129) — **an agent can create a listing in another agent's name**; live listings trigger `discoverMatchesForListing` (L167-168) |
| Edit | PATCH `/api/clients/{id}/listings/{listingId}` (cookie-only). Non-managers only their own draft/pending listings; no approve; manual status changes via `assertManualListingStatusChange` (409); `sold/let/rented` gated by `assertComplianceProgressAllowed("listing_completion")`; re-runs match discovery |
| Detail | GET `/api/clients/{id}/listings/{listingId}` (Bearer-capable); buyers shown filtered by `canViewBuyerOnListing` |
| Delete | DELETE — managers only (cookie-only) |
| Edit button | Shown for any draft/pending listing, not ownership-aware (`ListingsManager.tsx` L717-728); server enforces |
| Photos | `uploadProjectMediaFile(file, clientId, "real-estate-listing-{id}")` → `/api/storage/upload` or `/api/storage/presign` → R2; public URL stored in `listings.photos` jsonb (max 50) (`ListingsManager.tsx` L440-450; `app/cloud/lib/upload-project-media.ts` L34, L50, L82) |
| Register details | `components/real-estate/listings/ListingRegisterDetails.tsx`: "Match buyers" (GET `/matching?listingId`), request introduction (POST `/buyer-sales/actions` `introduction`), "Request collaboration" (POST `/agency` `collaboration`, `listing_assistance`) |
| Send to buyer | POST `/api/clients/{id}/listings/{listingId}/send-match` (cookie-only) — WhatsApp `PROPERTY_MATCH_ALERT`; SALESPERSON gated by `canSendPropertyMatch` + own search/lead (L55-92) |
| Marketing | GET `/listings/{listingId}/marketing` (cookie-only) — manager-oriented; agent UI usage not confirmed |

Fields (`lib/real-estate/listings.ts` L28-51): `agent_id, development_id, transaction_type (sale|rental|new_development|property_management), status, price, bedrooms, bathrooms, size_sqm, address, suburb, description, photos, mandate_type (sole|joint|open), mandate_expiry_date, lease_term_months, external_reference, property_category`.
Statuses: `available, under_offer, reserved, sold, let, rented, under_management`. Approval: `draft, pending_approval, approved, rejected`. `isListingLive` = approved + available. `canManageListings` = SUPER_ADMIN or CLIENT_MANAGER (`lib/real-estate/helpers.ts` L103-105).
Availability: status-driven (`assertManualListingStatusChange`), plus `lib/real-estate/listing-availability.ts` (not read in detail — **not confirmed**).
Developments: GET `/developments` (Bearer-capable), POST/PATCH/DELETE (cookie-only) — agent use limited to picking a development.

---

## 4. Owners and mandates (seller side / acquisition)

**Status: Fully implemented (integrated).** **Android priority: High** (opportunities, inspections) / **Medium** (owners, mandates).

Pipeline (`lib/real-estate/acquisition-plan.ts`):
- Stages (L8-19): `new_opportunity → owner_contacted → owner_interested → inspection_scheduled → inspection_completed → pricing_discussion → mandate_negotiation → mandate_secured → listing_preparation → submitted_for_approval`.
- Statuses (L23-30): `active, on_hold, nurturing, not_interested, lost, converted`. Sources (L34-43): referral, whatsapp, phone, walk_in, facebook, website, agent_prospecting, other. Intents: sale, rent, unknown.
- Inspection statuses (L50-59), price types (L63-69), mandate types sole/joint/open (L74), mandate statuses (L76-86) `draft, awaiting_evidence, submitted, approved, rejected, expired, revoked, superseded, legacy_unverified`.
- Evidence-gated stages (L114-120).

APIs (all **Bearer-capable**):
| Method + path | Purpose | Scope |
|---|---|---|
| GET `/api/clients/{id}/acquisitions` | list (q, stage, intent, source, agentId, overdue) | SALESPERSON: `assigned_agent_id = me OR sourced_by_agent_id = me` (`acquisition-service.ts` L261-262) |
| POST `/api/clients/{id}/acquisitions` | create opportunity (owner name/phone, location, intent, source, notes, category, leadId, `confirmNewContact`), `Idempotency-Key` header, 409 with duplicates | own |
| GET `/acquisitions/overview` | counts for dashboard | own |
| GET `/acquisitions/{opportunityId}` | bundle: opportunity, contact (name/phone/email), events, inspections, photos, prices, mandates (`acquisition-service.ts` L287-316) | `guard()` → `canAccessAcquisition` (L78-96) |
| POST `/acquisitions/{opportunityId}/actions` | `stage, outcome, assign, contact, price, inspection, photo, mandate, review_mandate, renew_mandate, revoke_mandate, prepare_listing` (`actions/route.ts` L23-37) | per-service checks; `assign`/`review_mandate` manager-level (service internals not fully read — **not confirmed** for each) |
| GET `/api/clients/{id}/owners` | owner portfolio (`listOwnerPortfolio`) | actor-scoped |
| GET `/api/clients/{id}/inspections` | inspections for the agent's visible opportunities (≤5000) | via `listAcquisitionOpportunities` |
| GET/POST `/api/clients/{id}/mandates` | list (agent: visible opportunities or `responsible_agent_id = me`), `?mandateId` history; POST review/renew/revoke | `mandates/route.ts` L24-50 |

UI: `components/real-estate/acquisition/AcquisitionWorkspace.tsx`, `AcquisitionDetail.tsx` (`canReview={false}` for agents), `AcquisitionLists.tsx` (`OwnerList`, `InspectionList`, `MandateList`; `canReview` from API L348), `MandateActions.tsx`.
- Inspection photos: POST `/api/clients/{id}/company-documents/presign` (Bearer-capable) → PUT to presigned URL → `action:"photo"` with `documentId` (`AcquisitionDetail.tsx` L643-664). Camera capture input ("Take or upload a photo", L632).
- Price/mandate evidence: `uploadCompanyDocument` (`MandateActions.tsx` L27-28) → document id attached.
- Conversion: `prepare_listing` creates a listing from the opportunity; listing approval calls `markAcquisitionConvertedFromListing` (`acquisition-service.ts` L1276).

---

## 5. Buyers and tenants (demand side)

**Status: Fully implemented (integrated).** **Android priority: Critical.**

| Aspect | Evidence |
|---|---|
| List / metrics | GET `/api/clients/{id}/buyer-searches` (`?metrics=1`, `?status`, `?contactId`) — Bearer-capable. SALESPERSON sees only `assigned_agent_id = self` (`buyer-sales-service.ts` L357); phone only for manager/owner (L390) |
| Create | POST `/buyer-searches`: contactId or name/phone, intent `purchase|rental`, categories, locations (≤12), budgetMin/Max, currency, beds, baths, land/building size, features, amenities, timeframe, readiness, leaseMonths, moveInDate, notes, nextAction, allowAboveBudget, leadId. Phone duplicate → 409 with duplicates; `assigned_agent_id` = actor; upserts `real_estate_contact_roles`, writes `real_estate_buyer_search_events`, links lead `deal_side` (`createBuyerSearch` L139-327) |
| Detail | GET `/buyer-searches/{searchId}` bundle: contact, roles, interests, events, rental applications, viewings, offers (`getBuyerSearchBundle` L480-518); 403 on others' searches (`loadOwnedSearch` L463-478) |
| Update | PATCH `/buyer-searches/{searchId}`: stage, fields; `assignedAgentId` manager-only |
| Actions | POST `/buyer-sales/actions` (`Idempotency-Key` supported): `interest, viewing, reschedule_viewing, viewing_outcome, rental_application, deposit, link_enquiry, introduction, review_introduction` |
| Stages | `SEARCH_STAGES` (`buyer-match.ts` L10-19); categories house, apartment, townhouse, residential_stand, commercial, industrial, agricultural, other |
| Contact access | `lib/real-estate/buyer-contact-access.ts`: `canViewBuyerInDirectory`, `canViewBuyerOnListing`, `canSendPropertyMatch`, `canCreateOfferForPrivateBuyer`. A buyer is "private" when they have a search in active/paused/needs_review; an accepted introduction reveals name + phone for that listing only |
| Legacy prefs | `contacts.buyer_budget_min/max, buyer_bedrooms_wanted, buyer_area_preference, buyer_timeline, interested_listing_ids` (`082_real_estate_vertical.sql` L75-82); PATCH `/contacts/{contactId}/requirements` (cookie-only) from the inquiry workspace (`RealEstateInquiryWorkspace.tsx` L609) |
| Call / WhatsApp | `tel:` and `wa.me` links in `BuyerSearchDetail.tsx` L371-372, L610-611; `BuyerSalesWorkspace.tsx` L432-433 |
| Daily priorities | `buyerDailyPriorities` scoped to self (L1444-1486) |

---

## 6. Property search and buyer–property matching

| Feature | Status | Priority |
|---|---|---|
| Internal listing search (filters on `/listings`) | Fully implemented | Critical |
| Buyer→property matching | Fully implemented | High |
| Property→buyer matching (incl. other agents' buyers, masked) | Fully implemented | High |
| Background match discovery on listing go-live/edit | Backend only (writes `real_estate_match_notifications`; agent-facing feed **not confirmed**) | Medium |
| External portal search / sourcing | **Not found** ("property_portal" exists only as a lead-source label: `lib/real-estate/marketing.ts` L10, L69; `lead-sources.ts` L37) | Low |
| External agent contact directory | **Not found** | Low |

APIs: GET `/api/clients/{id}/matching?searchId=` / `?listingId=` (Bearer-capable, `matching/route.ts` L11-12); GET `/buyer-reports?report=demand|operations` (Bearer-capable). UI: `MatchingWorkspace.tsx` L111-182.

Algorithm (`lib/real-estate/buyer-match.ts`):
- Hard filters in `explainSearchListing` (L291-370): same client; search matchable; not previously rejected; listing live; intent (rental→`rental`, purchase→`sale`/`new_development`); category conflict; price above `budgetMax` unless `allowAboveBudget`; min beds/baths; location unless alternates allowed.
- Weights (L266-289): location 40, budget 25, bedrooms 20, bathrooms 10, type 5. Strength: strong / alternative / partial.
- **`budgetMin` is not used** in filtering or scoring.
- Fingerprint `price|suburb|status`; a price drop resets price-based rejections. Scan ceiling 5000, page size 500.
- `buyersForListing` (`buyer-sales-service.ts` L875-954) exposes `managedBy` (other agent's name) and reasons while masking contact unless owner/manager/accepted introduction.
- Legacy matcher `contactMatchesListing` (`helpers.ts` L37-71) still used for contact-level preferences (budget/bedrooms/suburb).

---

## 7. Introductions and agent-to-agent collaboration

### 7.1 Buyer introductions — **Fully implemented (integrated)**, Priority **High**
- Request: POST `/buyer-sales/actions` `{action:"introduction"}` → `requestBuyerIntroduction` (`buyer-sales-service.ts` L1086-1147). **No check that the search actually matches the listing**; declined requests cannot be re-requested (unique `(listing_id, search_id, requesting_agent_id)` in `20261016120000_real_estate_phase3_buyer_sales.sql` L144-155).
- Notification: `notifyIntroductionRequested` inserts `notifications` type `BUYER_INTRODUCTION` to the owning agent (or managers if inactive) (`buyer-introduction-service.ts` L72-113); surfaced as important messages (`lib/important-messages/model.ts` L55-97).
- Review: POST `/buyer-sales/actions` `{action:"review_introduction"}` → `reviewBuyerIntroduction` (L138-211): status must be `requested`; reviewer is not the requester and is a manager or the active assignee (`canReviewIntroduction`).
- Queue: GET `/buyer-sales/introductions` (Bearer-capable) — last 100 tenant-wide, filtered to incoming/own; UI `IntroductionQueue.tsx` L79-102.

### 7.2 Collaboration requests — **Partially implemented** (request UI only; review backend only), Priority **Medium**
- Create: POST `/api/clients/{id}/agency` `{action:"collaboration", kind, listingId|searchId|transactionId, owningUserId?, note}` (`agency/route.ts` L126, L252-253) → `createCollaborationRequest` (`agency-service.ts` L1354-1424). `owner = input.owningUserId ?? record owner` (L1366-1390): **the requester chooses the approver**. No notification inserted.
- Review: `review_collaboration` (L254-255) → `reviewCollaborationRequest` (L1426-1479) inserts a `real_estate_deal_participants` row. **No UI calls `review_collaboration`** (only `ListingRegisterDetails.tsx` creates requests).
- Kinds: `listing_assistance, buyer_introduction, transaction_participation, manager_intervention`.

---

## 8. Viewings, inspections, meetings, calendar

### 8.1 Viewings — **Fully implemented (integrated)**, Priority **Critical**
| Method + path | Auth | Behaviour |
|---|---|---|
| GET `/api/clients/{id}/viewings` | Cookie-only | Agent-scoped (`agent_id = me`, own listings, own searches; L104-128), masking for `listing_only` access |
| POST `/api/clients/{id}/viewings` | Cookie-only | `{contact_id, listing_id, agent_id, scheduled_at}`; only managers can book for others (L208-221); **any tenant contact allowed, no private-buyer check; `notifyCustomer: true` sends WhatsApp** (L192-235) |
| PATCH `/api/clients/{id}/viewings?id=` | Cookie-only | status (`scheduled/completed/cancelled/no_show`), reschedule with overlap check (L364-377), feedback text/sentiment, reassign (manager), confirmation, cancel reason, follow-up; RE completion requires an active lead follow-up (`validateActiveLeadFollowUp`), logs activity, background WhatsApp feedback request |
| POST `/buyer-sales/actions` `viewing` / `reschedule_viewing` / `viewing_outcome` | Bearer-capable | `scheduleSearchViewing` (L1159-1253): duplicate + 3-hour overlap warnings, **`notifyCustomer` false**, confirmation `awaiting_confirmation`, stage → `viewings_in_progress`; `completeSearchViewing` (L1316+) requires the actor be the viewing agent |
| GET `/api/cron/viewing-reminders` | `isAuthorizedCronRequest` | T-30 min WhatsApp `VIEWING_REMINDER` |

- Access model: `lib/real-estate/viewing-access.ts` — `full | listing_only | none`; listing-only may only change feedback; terminal statuses `completed`, `no_show`.
- Creation service: `lib/real-estate/viewing-service.ts` `createScheduledViewing` — records property interest, appends `contacts.interested_listing_ids`, WhatsApp `VIEWING_CONFIRMATION`, activity log; `idempotency_key` backed by unique index `idx_viewings_idempotency` (`20261016120000_real_estate_phase3_buyer_sales.sql` L112-114).
- Outcomes (`buyer-match.ts` `VIEWING_OUTCOMES`): interested, considering, second_viewing, wants_offer, too_expensive, location_unsuitable, condition, not_interested, no_show.
- UI: `SalesViewingsList.tsx` (GET L74, PATCH L106/L128/L173, outcome via actions L148).
- **Inconsistency:** two creation paths with different notification and privacy rules (POST `/viewings` notifies and has no private-buyer check; buyer-sales path does not notify).

### 8.2 Inspections (owner-side) — **Fully implemented**, Priority **High**
Via acquisition actions `inspection` / `photo` (§4); list GET `/inspections`.

### 8.3 Meetings — **Not found** as an RE-specific concept (general tasks/follow-ups only).

### 8.4 Calendar integration — **Partially implemented / Not found**, Priority **High**
- `/sales/calendar` reads `leads`, `deals`, `quotations` only (`app/sales/calendar/page.tsx` L95-248). **Viewings and inspections do not appear.**
- Google/Outlook/ICS export for viewings: **Not found** in `lib/real-estate`.

---

## 9. Deals: offers, negotiation, transactions, closing, commissions

### 9.1 Offers — **Fully implemented (integrated)**, Priority **Critical**
| Method + path | Auth | Notes |
|---|---|---|
| GET `/api/clients/{id}/offers?tab=` | Cookie-only | tabs active, submitted, negotiating, accepted, rejected, withdrawn, expired, closed, all; `scopeOwn` for SALESPERSON |
| POST `/api/clients/{id}/offers` | Cookie-only | `{listing_id, contact_id, lead_id, buyer_search_id, amount, currency, conditions, expiry_date, notes, submit}`; `createRealEstateOffer` (`offer-service.ts` L230-381) |
| GET `/offers/{offerId}` | Cookie-only | `getRealEstateOfferDetail` (L870-973) |
| PATCH `/offers/{offerId}` | Cookie-only | `submit, counter, revise, accept, reject, withdraw, note, edit_draft` with `expected_updated_at`; accept → RPC `re_accept_offer` (`20261016220000_real_estate_final_corrections.sql` L441) → `startOrGetTransactionFromOffer` (soft-fail) |
| POST `/offers/{offerId}/notify` | Cookie-only | opt-in WhatsApp `OFFER_UPDATE`, `canWriteOffer` |

- Rules: `lib/real-estate/offers.ts` statuses (L7-16), transitions (L82-91), expiry computed on read (L124-137) — **no expiry cron found**. `canWriteOffer` (L280-299): a SALESPERSON who is buyer **or listing** agent may perform any action, including accept.
- **Data exposure:** detail loads sibling active offers by escalating the actor to `CLIENT_MANAGER` (`offer-service.ts` L935-941) — buyer names and amounts from other agents' offers on the same listing are returned and rendered (`OfferDetailPanel` L362-371). The listing agent also receives the buyer's full name/phone/email.
- UI: `components/real-estate/offers/` (`OffersWorkspace`, `CreateOfferSheet`, `OfferDetailPanel`); `OfferDetailPanel` can open a compliance case (POST `/compliance/cases`).

### 9.2 Transactions / closing — **Fully implemented (integrated)**, Priority **High**
| Method + path | Auth | Notes |
|---|---|---|
| GET/POST `/api/clients/{id}/transactions` | Cookie-only | tabs active, pending_compliance, in_progress, completed, fallen_through, cancelled, all; POST `{offer_id}` |
| GET/PATCH `/transactions/{transactionId}` | Cookie-only | `start_progress` (RPC `re_start_transaction_progress_compliance_safe`, `20261022113000_compliance_phase1_safety_baseline.sql` L268; 503 if missing), `complete`, `fallen_through`, `cancel`, `record_deposit`, `sign_agreement`, `update_commission` (manager), `update_notes`, `set_expected_completion`, `update_milestone` (compliance-gated `milestone_completion`, `transaction-service.ts` L606-609) |
| GET/POST `/transactions/{transactionId}/documents` | Bearer-capable | multipart upload ≤4 MB (pdf/jpg/png/webp/heic/doc/docx) to private R2, visibility participants/managers/finance; GET returns 300-second signed URL (`documents/route.ts` L22-109) |

- Salesperson scope: own listings, buyer/listing agent, or deal participant (`transaction-service.ts` L310-330, L697-706).
- Statuses (`lib/real-estate/transactions.ts` L6-13) and milestone keys (L47-60).
- UI: `TransactionsWorkspace.tsx` (PATCH L452-481) + `TransactionOperations.tsx` (document upload L293, download L308, milestone assignment via `/agency` `assign_milestone`, document review buttons L377-381 — shown to agents or not: **not confirmed**).

### 9.3 Commissions — **Partially implemented** (feature-flagged), Priority **Medium**
- GET `/api/clients/{id}/agency` default view → `listCommissions` (`agency-service.ts` L943-1057): non-finance users see only their allocations (`beneficiary_id`). `isFinance` = manager or `approve_commission`/`confirm_payment` capability (L118-120).
- Flag `RE_AGENCY_OPERATIONS` (`lib/real-estate/feature-flags.ts`) gates commission/template/payout/dispute/handover actions and non-ungated views (`agency/route.ts` L180-201, L222-224). Ungated: `attention`, `staff`, `transaction`. Agent page: `CommissionsWorkspace mineOnly`.
- Disputes: POST `/agency` `dispute` (flagged); agent UI path **not confirmed**.

---

## 10. Compliance (KYC/CDD)

**Status: Fully implemented (integrated) via panels; no agent page.** **Android priority: High** (agents need to collect documents; review is manager-only).

| Method + path | Auth | Notes |
|---|---|---|
| GET/POST `/api/clients/{id}/compliance/cases` | Cookie + `requireClientDataAccess` scope `COMPLIANCE` | tabs attention, under_review, edd, approved, restricted, all; `scopeOwn` for SALESPERSON; POST `{contact_id, lead_id, offer_id, listing_id, entity_type}` |
| GET/PATCH `/compliance/cases/{caseId}` | same (L47-75) | actions update_profile, add_party, remove_party, submit_review, start_review, request_info, require_edd, set_risk, approve, restrict, reject, review_document, reopen, note |
| GET/POST `/compliance/cases/{caseId}/documents/{docId}` | same | multipart PDF/JPEG/PNG/WEBP/HEIC ≤20 MB with magic-byte check (`compliance.ts` L76-86) → R2 under `clients/{clientId}/compliance/` (`compliance-service.ts` L1134-1163); GET signed URL |
| GET/PATCH `/compliance/settings` | Cookie-only | company policy |

Rules (`lib/real-estate/compliance.ts`):
- Statuses (L7-19) with **agent-facing labels** (L38-50) — e.g. `restricted`/`rejected` both shown as "Compliance review required before this transaction can proceed". Android must use the agent label map.
- `canCollectCompliance` (L269-280): SALESPERSON only if `allow_agents_to_start_cdd` and they are the buyer agent (or no buyer agent).
- `canViewComplianceCase` (L284-295): SALESPERSON if buyer agent **or no buyer agent set** — unassigned cases are visible to every agent.
- `canReviewCompliance` (L299-304): CLIENT_MANAGER with review capability only.
- Doc types: individual (identification, proof_of_address, source_of_funds), seller (ownership docs, proof of ownership, seller ID), corporate (L119-136).
- Gates: listing completion, milestone completion, transaction start/complete (`re_assert_transaction_compliance`, `20261022113000_compliance_phase1_safety_baseline.sql` L222).
- UI: `components/real-estate/compliance/ComplianceCasePanel.tsx` (GET L100, PATCH L118, upload L142, download L155); opened from the dashboard and `OfferDetailPanel`. `/sales/offers` passes `complianceHref={null}`.

---

## 11. Data model summary

| Table | Purpose / key columns | Migration |
|---|---|---|
| `clients.business_type` | `trades` \| `real_estate` | `082_real_estate_vertical.sql` L6-8 |
| `developments` | name, total_units, completion_date, location | `082_real_estate_vertical.sql` L24-35 |
| `listings` | agent_id, development_id, transaction_type, status, price, beds, baths, size_sqm, address, suburb, photos jsonb, mandate_type, mandate_expiry_date, lease_term_months, external_reference (+ later approval_status, property_category) | `082_real_estate_vertical.sql` L41-65 (later columns: later migrations, exact file **not confirmed**) |
| `contacts` (RE cols) | buyer_budget_min/max, buyer_bedrooms_wanted, buyer_area_preference, buyer_timeline, interested_listing_ids | `082_real_estate_vertical.sql` L75-82 |
| `leads` (RE cols) | deal_side, linked_listing_id, offer_amount, offer_status, listing/selling_agent_commission_pct | `082_real_estate_vertical.sql` L87-100 |
| `viewings` | contact_id, listing_id, agent_id, scheduled_at, status, feedback (+ confirmation_status, buyer_search_id, idempotency_key) | `082_real_estate_vertical.sql` L107-121; `20261016120000_real_estate_phase3_buyer_sales.sql` L100-118 |
| `real_estate_migration_reviews`, `real_estate_listing_status_events`, `real_estate_contact_roles`, `real_estate_buyer_searches`, `real_estate_property_interests`, `real_estate_listing_parties` | foundation: role classification, buyer requirements, interests, listing parties | `20261016013000_real_estate_phase1_foundation.sql` L15, L120, L143, L158, L191, L209 |
| `real_estate_acquisition_opportunities`, `real_estate_acquisition_events`, `real_estate_inspections`, `real_estate_inspection_photos`, `real_estate_price_discussions`, `real_estate_mandates`, `real_estate_mandate_events` | seller-side acquisition | `20261016042000_real_estate_phase2_acquisition.sql` L9, L78, L97, L139, L157, L180, L218 |
| `real_estate_buyer_search_events`, `real_estate_match_notifications`, `real_estate_buyer_introductions`, `real_estate_rental_applications` | buyer sales | `20261016120000_real_estate_phase3_buyer_sales.sql` L51, L128, L144, L160 |
| `real_estate_deal_participants`, `real_estate_collaboration_requests`, `real_estate_commission_templates`, `real_estate_commissions`, `real_estate_commission_allocations`, `real_estate_commission_events`, `real_estate_commission_disputes`, `real_estate_transaction_documents`, `real_estate_handovers`, `real_estate_handover_items`, `real_estate_staff_capabilities` | agency operations | `20261016180000_real_estate_phase4_agency_operations.sql` L10, L39, L59, L75, L104, L128, L142, L156, L175, L186, L199 |
| `real_estate_commission_payouts` | payouts | `20261016220000_real_estate_final_corrections.sql` L251 |
| `real_estate_offers`, `real_estate_offer_events` | offers & negotiation | `20260829120000_real_estate_offers.sql` L6, L56 |
| `real_estate_transactions`, `real_estate_transaction_milestones`, `real_estate_transaction_events`, `real_estate_after_sales`, `real_estate_after_sales_events` | transactions & after-sales | `20260906220000_real_estate_transactions_after_sales.sql` L9, L71, L104, L148, L210 |
| `compliance_cases`, `compliance_related_parties`, `compliance_document_requirements`, `compliance_case_events` | CDD/KYC | `20260829140000_real_estate_compliance.sql` L17, L81, L101, L136 |
| `re_marketing_campaigns` | marketing (manager) | `20260829160000_real_estate_marketing.sql` L10 |
| `notifications` (type `BUYER_INTRODUCTION`) | in-app notifications | shared table; migration **not confirmed** in this audit |

RPCs (service-role only): `re_accept_offer`, `re_finish_transaction`, `re_listing_register_metrics` (`20261016220000_real_estate_final_corrections.sql` L441, L522, L721, grants L766-771); `re_assert_transaction_compliance`, `re_start_transaction_progress_compliance_safe`, `re_complete_transaction_compliance_safe` (`20261022113000_compliance_phase1_safety_baseline.sql` L222-302). Tenant-integrity triggers: `re_viewings_enforce_tenant`, `re_assert_contact_tenant`, `re_assert_listing_tenant` (phase1 L46-292), `re_acq_enforce_tenant` (`20261017210000_fix_acquisition_tenant_trigger.sql` L8).

RLS: tables enable RLS, but all app access is via the Supabase **service-role admin client** with manual `client_id` filters — Android must never talk to Supabase directly for RE data.

---

## 12. API inventory (agent-relevant)

| Method | Path (`/api/clients/{clientId}/…`) | Purpose | Auth | Role / tenant checks |
|---|---|---|---|---|
| GET | `listings` | list/search listings | Bearer-capable | tenant; **no agent/approval scoping** |
| POST | `listings` | create listing | Cookie-only | `canSubmitListings`, RE tenant |
| GET | `listings/{listingId}` | detail + buyers | Bearer-capable | buyers filtered by `canViewBuyerOnListing` |
| PATCH | `listings/{listingId}` | edit/status | Cookie-only | own draft/pending for agents; compliance gate |
| DELETE | `listings/{listingId}` | delete | Cookie-only | managers |
| POST | `listings/register` | register metrics | Bearer-capable | tenant |
| POST | `listings/{listingId}/send-match` | WhatsApp property to buyer | Cookie-only | `canSendPropertyMatch` |
| GET | `listings/{listingId}/marketing` | marketing data | Cookie-only | not confirmed |
| GET / POST | `developments` | list / create | Bearer / Cookie | create manager-level (not confirmed) |
| GET / PATCH | `leads/{leadId}/real-estate` | inquiry workspace / stage, listing link, interest, deal_side, follow-up | Cookie-only | `canReadLead` / `canModifyLead` or manager |
| PATCH | `contacts/{contactId}/requirements` | legacy buyer prefs | Cookie-only | not confirmed |
| GET / POST | `buyer-searches` | list, metrics / create | Bearer-capable | own searches for agents |
| GET / PATCH | `buyer-searches/{searchId}` | bundle / update | Bearer-capable | `loadOwnedSearch` |
| POST | `buyer-sales/actions` | interest, viewing, outcome, rental app, deposit, introduction, review | Bearer-capable | per action; Idempotency-Key |
| GET | `buyer-sales/introductions` | introduction queue | Bearer-capable | incoming/own |
| GET | `matching` | matches by search or listing | Bearer-capable | masking via contact access |
| GET | `buyer-reports` | demand / operations reports | Bearer-capable | not confirmed |
| GET / POST / PATCH | `viewings` | list / book / update | **Cookie-only** | agent scope; managers book for others |
| GET / POST | `acquisitions` | list / create | Bearer-capable | assigned or sourced-by |
| GET | `acquisitions/overview` | counts | Bearer-capable | own |
| GET | `acquisitions/{opportunityId}` | bundle | Bearer-capable | `canAccessAcquisition` |
| POST | `acquisitions/{opportunityId}/actions` | 12 actions | Bearer-capable | per service |
| GET | `owners` | owner portfolio | Bearer-capable | actor-scoped |
| GET | `inspections` | inspections | Bearer-capable | via visible opportunities |
| GET / POST | `mandates` | list, history / review, renew, revoke | Bearer-capable | agent visible set |
| POST | `company-documents/presign` | evidence/photo upload | Bearer-capable | document service |
| GET / POST | `offers` | list / create | **Cookie-only** | `scopeOwn` |
| GET / PATCH | `offers/{offerId}` | detail / negotiate | **Cookie-only** | `canWriteOffer` |
| POST | `offers/{offerId}/notify` | WhatsApp offer update | Cookie-only | `canWriteOffer` |
| GET / POST | `transactions` | list / start from offer | **Cookie-only** | `scopeOwn` |
| GET / PATCH | `transactions/{transactionId}` | detail / actions | **Cookie-only** | participant scope |
| GET / POST | `transactions/{transactionId}/documents` | signed download / upload | Bearer-capable | `assertTransactionWorkAccess` |
| GET / POST | `agency` | commissions, staff, collaboration, disputes, milestones | Bearer-capable | feature flag; finance checks |
| GET / POST | `compliance/cases` | list / open case | Cookie + data access | `scopeOwn`, `canCollectCompliance` |
| GET / PATCH | `compliance/cases/{caseId}` | detail / actions | Cookie + data access | reviewer = manager |
| GET / POST | `compliance/cases/{caseId}/documents/{docId}` | download / upload | Cookie + data access | case access |
| GET | `after-sales`; PATCH `after-sales/{caseId}` | after-sales | Cookie-only | agent use not confirmed |
| GET | `/api/cron/viewing-reminders` | reminders | cron secret | `isAuthorizedCronRequest` |

---

## 13. Android components

### 13.1 RE-only screens/components to build
| Android component | Web reference | Priority |
|---|---|---|
| Agent "My Day" home (attention groups, metric cards, schedule, active work, copilot) | `AgentDailyWorkspace` | Critical |
| Inquiry list + inquiry workspace (stage, linked/interested listings, requirements, viewings, send match) | `SalesLeadsClient` + `RealEstateInquiryWorkspace` | Critical |
| RE pipeline board | `RealEstatePipelineBoard` | High |
| Listings list/search, create/edit form, photo capture & upload, status change | `ListingsManager`, `ListingRegisterDetails` | Critical |
| Listing detail (not present on web /sales) | — | High |
| Buyer/tenant list, create (with duplicate handling), detail, stage updates | `BuyerSalesWorkspace`, `BuyerSearchDetail` | Critical |
| Matching (by buyer / by listing) + send to buyer | `MatchingWorkspace`, send-match | High |
| Introductions inbox (request / approve / decline) | `IntroductionQueue` | High |
| Viewings list, book, reschedule, confirm, outcome & feedback | `SalesViewingsList` | Critical |
| Acquisition opportunities list/detail/actions | `AcquisitionWorkspace`, `AcquisitionDetail` | High |
| Inspection capture with camera photos | `AcquisitionDetail` inspection section | High |
| Owners, Mandates lists | `OwnerList`, `MandateList`, `MandateActions` | Medium |
| Offers list, create sheet, detail with negotiation actions | `OffersWorkspace`, `CreateOfferSheet`, `OfferDetailPanel` | Critical |
| Transactions list/detail, milestones, document upload | `TransactionsWorkspace`, `TransactionOperations` | High |
| Compliance case panel (collect docs, agent labels) | `ComplianceCasePanel` | High |
| My commissions | `CommissionsWorkspace mineOnly` | Medium |
| RE navigation (bottom bar dashboard/inbox/properties/activities + grouped menu) | `ReSidebarSections`, `ReMobileMenuSheet` | Critical |

### 13.2 Shared components that change for RE
`SalesDashboard` (branch), `SalesAppShell`/`SalesQuickActions` (labels, routes), `SalesBottomNav` ("Menu", primary items), `SalesMoreSheet` (`ReMobileMenuSheet`), `SalesSidebar`, `SalesMobileTopBar` (no theme toggle), `AddToHubSheet` (RE sources, referral/portal fields), terminology everywhere (`lib/terminology.ts` L45-49), `/sales/pipeline`, `/sales/leads`.

---

## Findings and risks

| # | Severity | Finding | Evidence |
|---|---|---|---|
| 1 | High | Offer detail leaks competing offers (buyer names, amounts) from other agents by escalating the actor to `CLIENT_MANAGER` | `lib/real-estate/offer-service.ts` L935-941; `OfferDetailPanel` L362-371 |
| 2 | High | Viewing POST lets any agent book any tenant contact (including another agent's private buyer) and immediately WhatsApps them | `app/api/clients/[clientId]/viewings/route.ts` L192-235 |
| 3 | High | Collaboration requester chooses `owningUserId` (the approver); review has no UI; no notification | `agency/route.ts` L126, L252-255; `agency-service.ts` L1366-1390 |
| 4 | Medium | Listing GET returns all drafts/pending listings to every agent; POST lets an agent set any `agent_id` | `listings/route.ts` L129; GET without agent/approval filter |
| 5 | Medium | Listing agent can accept offers (`canWriteOffer` allows any action to buyer or listing agent) | `lib/real-estate/offers.ts` L280-299 |
| 6 | Medium | Dashboard and pipeline Call/WhatsApp buttons are no-ops | `AgentDailyWorkspace.tsx` L811-812; `RealEstatePipelineBoard.tsx` L292-293; `RealEstateInquiryWorkspace.tsx` L131-134 |
| 7 | Medium | "New inquiries — Received today" counts all NEW leads | `AgentDailyWorkspace.tsx` L579; `get-agent-real-estate-dashboard.ts` L222 |
| 8 | Medium | Calendar ignores viewings/inspections; dashboard links to it | `app/sales/calendar/page.tsx` L95-248 |
| 9 | Medium | Unassigned compliance cases are visible to every agent | `lib/real-estate/compliance.ts` L292-293 |
| 10 | Medium | Introduction requests do not verify the buyer matches the listing; declines are permanent | `buyer-sales-service.ts` L1086-1147; phase3 migration L154 |
| 11 | Low | Matching ignores `budgetMin` | `buyer-match.ts` L291-370 |
| 12 | Low | Dashboard offers only count buyer-agent side | `get-agent-real-estate-dashboard.ts` L230 |
| 13 | Low | Offer expiry is computed on read; no expiry job found | `lib/real-estate/offers.ts` L124-137 |
| 14 | Medium | Actor names default to "Agent"/"User" on Bearer-capable routes because the guard session has no `user.name` | `lib/api-guards.ts` L78-96; e.g. `acquisitions/route.ts` L30, `transactions/[transactionId]/documents/route.ts` L37 |
| 15 | Medium | Two viewing creation paths with different notify/privacy rules | `viewings/route.ts` L234 vs `scheduleSearchViewing` L1159-1253 |
| 16 | Low | Many 503 "apply migration" fallbacks; RPC-missing returns 503 | `transaction-service.ts` start_progress; `agency-service.ts` `migrationFail` |
| 17 | Info | Demo-guest behaviour on RE-only pages not confirmed | RE pages use `getServerSession` + direct `clients` read |

## Implications for Android

1. **Auth blocker (Critical):** offers, transactions, viewings, compliance, listing writes, `leads/{id}/real-estate`, `send-match` and `contacts/{id}/requirements` are **cookie-only**. A Bearer-token Android client cannot use them until they are moved to `requireClientAccessFromRequest` (or an equivalent mobile API layer). Bearer-capable today: listings reads, buyer searches/actions, matching, introductions, acquisitions/owners/inspections/mandates, agency, transaction documents, company-document presign.
2. **Bootstrap must include `business_type`** (and, for demo, the pinned workspace type) so the app can choose RE navigation, terminology and the home screen.
3. **Do not copy the web's UI-only permission hints.** Hide Edit on listings the agent doesn't own, hide Accept for listing agents if policy changes, and show agent-facing compliance labels (`COMPLIANCE_STATUS_AGENT_LABEL`).
4. **Wire Call/WhatsApp natively** (`tel:` / WhatsApp intents) everywhere; don't reproduce the dashboard no-ops.
5. **Use one viewing-booking path** (preferably `buyer-sales/actions` `viewing`, Bearer-capable, with idempotency) and make customer notifications explicit.
6. **Calendar:** Android should build its own agenda from `/viewings` + `/inspections` (+ follow-ups) and optionally write to the device calendar; there is no server ICS/Google sync.
7. **Uploads:** listing photos use the general storage presign/upload (public URLs); inspection photos and mandate evidence use `company-documents/presign`; transaction (≤4 MB) and compliance (≤20 MB) documents use multipart POST to private R2 with signed download URLs. Support camera capture, HEIC and retries.
8. **Idempotency:** send `Idempotency-Key` on acquisition create and buyer-sales actions; viewings have a DB unique index on `(client_id, idempotency_key)`.
9. **Feature flag:** commissions/payouts/disputes depend on `RE_AGENCY_OPERATIONS`; Android needs a capability flag from the server rather than hard-coding.
10. **Server fixes recommended before launch:** risks 1–4 and 9 (data exposure across agents) should be fixed server-side; Android cannot mitigate them.
