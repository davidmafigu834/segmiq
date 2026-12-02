# 11 — Salesperson feature matrix

**Scope:** one matrix covering every major salesperson capability in the SegmiQ web app across the general, solar and real estate experiences.
**Method:** consolidated from reports 01–08 (read-only code inspection). Evidence and file references live in the source report named in the last column.

## Column definitions (Part 16 of the brief)

- **UI:** a visible route or component exists.
- **Backend:** handlers and data logic exist.
- **Integrated:** the UI calls and handles the backend operation (traced in code).
- **Verified:** behaviour confirmed at runtime with reliable evidence. Only one item has any runtime evidence (the general dashboard rendering on 2026-10-29), and that confirms rendering only, not correctness. Everything else is **Not performed**.
- **Mobile auth:** **Bearer** (accepts the mobile JWT), **Mixed** (some operations Bearer, some cookie-only), **Cookie** (web session only), **New** (no JSON endpoint).
- **Status** uses: Integrated · Partial · UI only · Backend only · Placeholder · Broken · Not found.
- **Experiences:** G = general (all non-RE, non-solar industries), S = solar, RE = real estate. ✓ = present, — = absent or hidden, ≈ = present with different behaviour.

---

## 1. Core sales (all experiences)

| Feature | G | S | RE | UI | Backend | Integrated | Verified | Mobile auth | Status | Android priority | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Mobile login (Bearer) + MFA challenge | ✓ | ✓ | ✓ | Yes (Capacitor app) | Yes | Yes | Not performed | Bearer issuer | Integrated (MFA path lacks role check) | Critical | 07 |
| Web login + MFA + session liveness | ✓ | ✓ | ✓ | Yes | Yes | Yes | Partial: a salesperson login succeeded on 2026-10-29 | n/a | Integrated | — | 01 |
| Sales dashboard KPIs, snapshot, funnel, source mix, recent activity | ✓ | ✓ | ≈ (agent My Day) | Yes | Yes | Yes | Rendering observed only | Bearer | Integrated, inconsistent metrics | Critical | 02 |
| Sales Copilot daily workspace (briefing, top actions, recent updates) | ✓ | ✓ | ≈ (embedded) | Yes | Yes | Yes | Rendering observed only | Bearer | Integrated | Critical | 02, 03 B |
| Copilot work items: approve / dismiss / snooze / complete / choose | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated (suggest-and-approve; auto-creates draft quotes only) | Critical | 03 B |
| Command Center (natural-language assistant) | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Not confirmed | Partial (off by default; future commands not built) | Low | 03 B |
| Customer-facing AI agent (auto-reply) | ✓ | ✓ | ✓ | Yes (pause/takeover/approve drafts) | Yes | Yes | Not performed | Bearer (`PATCH /api/agent/conversations/{leadId}`) | Integrated, off by default | Medium | 03 B |
| Leads directory + detail | ✓ | ✓ | ≈ "Inquiries" | Yes | Yes | Yes | Not performed | Bearer | Integrated (no paging) | Critical | 03 A |
| Manual lead / contact create + duplicate lookup | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated (any start status allowed) | Critical | 03 A |
| Lead ingest (WhatsApp, Facebook, forms, website, portal) | ✓ | ✓ | ✓ | n/a | Yes | n/a | Not performed | Server-only | Backend only (by design) | — | 03 A |
| Call logging + status progression | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated | Critical | 03 A |
| Notes + activity timeline | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated | High | 03 A |
| Pool claim / lead transfer | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Cookie | Integrated (transfer doesn't move deal) | High | 03 A |
| Lead merge | — | — | — | No | Partial (auto re-enquiry merge) | — | Not performed | — | Not found (manual) | Low | 03 A |
| Lead → deal conversion | ✓ | ✓ | ≈ | Yes | Yes | Yes | Not performed | Bearer | Integrated | Critical | 03 A |
| Pipeline board (general stages, hard-coded) | ✓ | — | — | Yes | Yes | Yes | Not performed | New (board) / Cookie (list) / Bearer (PATCH) | Integrated | Critical | 03 A, 02 |
| Deal workspace + close won/lost | ✓ | ✓ | ≈ | Yes | Yes | Yes | Not performed | Bearer | Integrated ("Open customer" link broken; won value defaults 0) | Critical | 02, 03 A |
| Quotations list, builder, PDF, send, public accept/decline | ✓ | ✓ | — (hidden, not blocked) | Yes | Yes | Yes | Not performed | Bearer (public token for customer) | Integrated (no status transition rules; deal stage not updated) | High | 03 A |
| Quotation approval request / revise / duplicate | ✓ | ✓ | — | Yes | Yes | Yes | Not performed | Not confirmed | Integrated (internals not fully traced) | Medium | 03 A |
| Products / catalogue / inventory in quotes | ✓ | ✓ | — | Yes | Yes | Yes | Not performed | Not confirmed | Integrated; stock reservation at quote time not wired | Medium | 03 A, 05 |
| Won & Lost | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Partial (USD hard-coded; won-reasons placeholder) | Medium | 03 A |
| Recover (slipped leads) | ✓ | ✓ | ✓ | Yes (orphan) | Yes | Yes | Not performed | New | Integrated, not linked from sales nav | Low | 02 |
| Event capture | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated | Medium | 03 A |
| Goals, daily plan, execution settings | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated | Medium | 02, 07 |
| Reports | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Not confirmed | Integrated | Low | 02 |
| Tasks (follow-up dates + Copilot items; no tasks table) | ✓ | ✓ | ≈ "My Activities" | Yes | Yes | Yes | Not performed | Bearer | Integrated | Critical | 03 B |
| Calendar (derived from follow-ups and deal next actions) | ✓ | ✓ | ≈ (viewings missing) | Yes | Yes | Yes | Not performed | New | Integrated, no external calendar sync | High | 03 B, 04 |
| Follow-up reminders (WhatsApp + in-app) | ✓ | ✓ | ✓ | n/a | Yes | n/a | Not performed | Server-only | Partial (silently fails for QR companies) | High | 03 B |
| WhatsApp Sales Hub: list + thread + send text/media | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated (polling; 500-row cap) | Critical | 03 B |
| WhatsApp: claim / transfer / resolve / support / quick-reply create | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Cookie | Integrated | High | 03 B |
| WhatsApp internal notes | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated | High | 03 B |
| WhatsApp providers: Meta Cloud, coexistence, QR gateway | ✓ | ✓ | ✓ | Settings (manager) | Yes | Yes | Not performed | Server-only | Integrated (QR: no templates, broadcast or system messages) | — | 03 B |
| Twilio messaging | — | — | — | No | Code present | No | — | — | Dead code | — | 03 B |
| Clear chat permanently | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Not confirmed | Integrated (risk) | — | 03 B |
| Social Inbox (Messenger / Instagram) | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Integrated (channels link broken for salespeople) | Medium | 02, 03 B |
| Real-time updates | — | — | — | — | — | — | — | — | Not found (polling only) | Critical (push) | 03 B |
| Notifications feed (bell) | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Bearer | Partial (no per-item read; no polling; some links blocked) | Critical | 03 B |
| Important Messages (introductions, announcements) | ✓ | ✓ | ✓ | Yes (floating dock) | Yes | Yes | Not performed | Bearer | Integrated | Medium | 03 B |
| Push notifications (FCM / web push) | — | — | — | — | — | — | — | — | Not found | Critical | 03 B, 07 |
| Global search (my leads) | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Cookie | Integrated | High | 02, 07 |
| Profile, password, avatar, MFA enrolment | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Cookie | Integrated | High | 02, 07 |
| Mobile quick actions | ✓ | ✓ | ✓ | Yes | n/a | No | Not performed | n/a | Placeholder (navigate only) | High | 02 |
| Toolbox, Training | ✓ | ✓ | ✓ | Yes | Yes | Yes | Not performed | Mixed | Integrated | Low | 02 |
| Recordings (call recordings) | — | — | — | — | — | — | — | — | Not found | — | 07 |
| Company profile editing by salesperson | ✓ | ✓ | ✓ | Settings | Yes | Yes | Not performed | Cookie | Integrated, but should be manager-only (security risk S1) | — | 01, 10 |
| Billing blocked screen | ✓ | ✓ | ✓ | Yes | Pages only | Partial | Not performed | Not enforced on API | Partial | Medium | 01, 07 |
| Solo mode dashboard + billing | ✓ | ≈ | ≈ | Yes | Yes | Yes | Not performed | Not confirmed | Integrated (ignores industry) | Medium | 01, 02 |

## 2. Solar only (`sales_workflow_preset='SOLAR_INSTALLATION'`)

| Feature | UI | Backend | Integrated | Verified | Mobile auth | Status | Android priority | Source |
|---|---|---|---|---|---|---|---|---|
| Solar pipeline (10 derived stages, gated transitions) | Yes | Yes | Yes | Not performed | Bearer | Integrated ("Follow up" button contradicts rules) | Critical | 05 |
| Solar stage cue (lead page, WhatsApp panel) | Yes | Yes | Yes | Not performed | Bearer | Integrated | High | 05 |
| Pre-sale site visit + assessment + photos | Yes | Yes | Yes | Not performed | Bearer | Partial (only Scheduled and Completed; no reschedule/cancel) | High | 05 |
| Visit assignee notification / "my visits" | — | — | — | — | — | Not found | Medium | 05 |
| Projects (read-only to salesperson) | Yes | Yes | Yes | Not performed | Bearer | Integrated | Medium | 05 |
| My work (assigned delivery tasks/visits) | Yes | Yes | Yes | Not performed | Not confirmed | Integrated | Medium | 05 |
| Deal → project conversion (won, owned deal) | Yes | Yes | Yes | Not performed | Bearer | Integrated | Medium | 05 |
| Payments (record pending; confirm is manager) | Yes | Yes | Yes | Not performed | Bearer | Integrated (role split) | Low | 05 |
| Equipment, stock reservation, installation, QA, commissioning, handover | Manager | Yes | Yes | Not performed | — | Not salesperson features | — | 05 |
| Customer portal | Customer | Yes | Yes | Not performed | Separate login | Not a salesperson feature | — | 05 |
| Solar dashboard | — | — | — | — | — | Not found (uses the general dashboard) | — | 01, 05 |

## 3. Real estate only (`business_type='real_estate'`)

Classification per brief: Fully implemented = Integrated.

| Feature | UI | Backend | Integrated | Verified | Mobile auth | Status | Android priority | Source |
|---|---|---|---|---|---|---|---|---|
| Agent My Day dashboard | Yes | Yes | Yes | Not performed | Not confirmed | Integrated (Call/WhatsApp buttons dead; "today" count wrong) | Critical | 04 |
| Inquiries + inquiry workspace | Yes | Yes | Yes | Not performed | Cookie | Integrated | Critical | 04 |
| Listings (create, edit, photos, status) | Yes | Yes | Yes | Not performed | Mixed (writes Cookie) | Integrated (no listing detail page; drafts visible to all) | Critical | 04 |
| Buyers & tenants, buyer searches | Yes | Yes | Yes | Not performed | Mixed | Integrated | Critical | 04 |
| Viewings | Yes | Yes | Yes | Not performed | Cookie | Integrated (books any contact; not in calendar) | Critical | 04 |
| Offers & negotiation | Yes | Yes | Yes | Not performed | Cookie | Integrated (competing offers exposed) | Critical | 04 |
| Property matching + send to buyer | Yes | Yes | Yes | Not performed | Cookie (send) | Integrated (ignores minimum budget) | High | 04 |
| Introductions / agent collaboration | Yes | Yes | Partial | Not performed | Mixed | Partial (review action has no UI; requester picks approver) | High | 04 |
| Acquisitions / property opportunities | Yes | Yes | Yes | Not performed | Not confirmed | Integrated | High | 04 |
| Inspections (with photos) | Yes | Yes | Yes | Not performed | Not confirmed | Integrated | High | 04 |
| Transactions + documents | Yes | Yes | Yes | Not performed | Cookie | Integrated | High | 04 |
| Compliance (due diligence, documents) | Panels only | Yes | Partial | Not performed | Cookie | Partial (no dedicated page; unassigned cases visible to all) | High | 04 |
| Owners, mandates | Yes | Yes | Yes | Not performed | Not confirmed | Integrated | Medium | 04 |
| Commissions | Yes | Yes | Partial | Not performed | Not confirmed | Partial (requires `RE_AGENCY_OPERATIONS`) | Medium | 04 |
| RE pipeline board (from lead fields) | Yes | Yes | Yes | Not performed | New | Integrated | High | 04 |
| Background match discovery (on listing go-live/edit) | Not confirmed | Yes | Not confirmed | Not performed | n/a | Backend only (agent-facing feed not confirmed) | Medium | 04 §6 |
| External portal search / sourcing; external agent contact directory | — | — | — | — | — | Not found ("property_portal" is only a lead-source label) | Low | 04 §6 |

## 4. Other industries

| Industry | Identifier | Experience | Dedicated features | Source |
|---|---|---|---|---|
| Construction, wholesale/distribution, machinery sales/hire, automotive, HVAC, legal, others | None read by the UI (free-text `clients.industry`; AI-only `company_brain_settings.business_kind`) | General | None | 06 |
| Tyres (demo) | `demo_industry='tyres'` | General with demo data | None | 06 |
| Vehicle hire (demo) | `demo_industry='vehicle_hire'` | General with relabelled stages ("Booking pipeline") | Stage labels only (`lib/demo/stage-labels.ts`) | 06 |

## 5. Summary by classification

| Classification | Rows in sections 1–3 |
|---|---|
| Integrated (including integrated-with-defects) | All other rows: the large majority of core, solar and RE features |
| Partial | Copilot Command, Won & Lost, follow-up reminders, notifications feed, billing, site visits, introductions, compliance, commissions |
| Placeholder | Mobile quick actions; Won & Lost won-reasons panel |
| Not found | Push notifications, real-time updates, recordings, manual lead merge, solar dashboard, visit assignee notifications, external calendar sync |
| Verified at runtime | Dashboard rendering and salesperson web login only |
