# 08 — Mobile web and UI patterns (Salesperson)

Audience: Android team building **SegmiQ Sales** (Kotlin / Jetpack Compose).
Scope: code audit of the salesperson mobile web UI in this repo (Next.js 14 app router, Tailwind 3). Read-only. No servers were run.
Visual testing at 360 / 393 / 412 px was **not performed**: the local server was stopped at the owner's request before those captures ran. Anything that depends on rendering is marked **not confirmed**. The only runtime evidence is in section 0 below.

Status vocabulary: **Integrated** | **Partial** | **UI only** | **Placeholder** | **Broken** | **Not found**.

---

## 0. Runtime evidence (limited)

On 2026-10-29 a SALESPERSON account (a general-business company, not real estate or solar) logged in on a local development server. `/sales/dashboard` was captured with headless Chrome at **1440 × 900 (desktop)** and **390 × 844 (mobile emulation)**. These are the only rendered observations in this audit.

| Observation | Width | Relates to |
|---|---|---|
| Mobile shell rendered: top bar (wordmark, search, bell with "9+", theme toggle, avatar) and bottom bar **Dashboard · Pipeline · WhatsApp (badge 79) · Tasks · More** | 390 | Sections 2–3 |
| The floating **"Messages"** trigger (`ImportantMessagesDock`) rendered over page content on the right, beside the secondary KPI strip, above the bottom bar | 390 | Section 7: overlap risk confirmed for this screen |
| The last row of the secondary KPI strip ("Pipeline value $9,850", subtext) sat partly behind the fixed bottom bar in the first viewport. Not confirmed whether the scroll container's bottom padding clears it after scrolling | 390 | Section 3, `--sales-mobile-nav-height` padding |
| "Your sales today" (Sales Copilot workspace) still showed its skeleton ("Loading your sales today") when the KPI cards below had already rendered. The workspace loads client-side from `GET /api/sales/dashboard/workspace` after mount | 390 and 1440 | Section 18: client-only mount and late loading |
| Desktop: the featured Copilot card sits alone in the left column with a large empty area below it, because the two secondary cards stack in the right column (`.sales-copilot-board` grid, `app/company-dashboard.css` 1379–1385) | 1440 | Dashboard layout |
| Desktop sidebar: Dashboard, My Pipeline, WhatsApp Sales Hub (79), Social Inbox, Leads, Quotations, Calendar, Tasks, Command, Reports, Won & Lost, Goals; Tools: Toolbox, Help & Support | 1440 | Report 02, A2 |

The dev server compiles each route on first request, so render timing is not representative of production.

---

## 1. Breakpoints and how the shell switches

| Breakpoint | Where defined | Used for |
|---|---|---|
| `layout` = 1100px | `tailwind.config.ts` L12-14 (custom screen) | The shell switch: desktop sidebar vs mobile top bar + bottom nav |
| `(max-width:1099.98px)` / `(min-width:1100px)` | `app/globals.css` L4773-4797 | Hides mobile chrome at ≥1100; mobile scroll padding; toast anchor |
| `--sales-shell-breakpoint: 1100px` | `app/globals.css` light token block (L3973+) | Documentation token only (CSS media queries can't read vars) |
| `md` 768 | Tailwind default | Leads table vs cards (`SalesLeadsClient.tsx` L698, L764-789), calendar views (`SalesCalendarPage.tsx` L66), lead detail sheet vs panel (`LeadDetailPanel.tsx`), quote line cards (`QuotationWorkspace.tsx` L2173-2185) |
| `(max-width:767px)` via `useMediaQuery` | `DealsBoard.tsx` L92-93, `DealDetailDrawer.tsx` L104, `SolarSalesBoard.tsx` L97 | Phone pipeline and phone deal sheet |
| `(max-width:900px)` `isNarrow` | `DealsBoard.tsx` L92, L992-1030 | Tablet stage-chip list (no drag and drop) |
| `sm` 640 | Tailwind default | `PremiumSheet` becomes a centred modal or right drawer; quote sticky CTA `sm:hidden` |
| `lg` 1024 | Tailwind default | Quote summary rail (`QuotationWorkspace.tsx` L971, L1148) |
| 860 / 1099 | `lib/inbox/use-inbox-mobile.ts` L6, L9 (`INBOX_MOBILE_BP`, `INBOX_COMPACT_BP`) | Inbox single-pane vs split |

**How the shell switches** (`components/sales/shell/SalesAppShell.tsx`):
- The root is `sales-dashboard-premium dashboard-shell flex h-[100dvh] max-h-[100dvh] … overflow-hidden` (L262-275). It carries `data-hide-mobile-nav`, `data-content-flush`, `data-mobile-full-bleed` and `data-re-workspace`.
- The desktop sidebar is wrapped in `hidden layout:contents` (L284-295).
- The mobile top bar, floating Messages trigger, bottom nav, More sheet and Quick actions sheet are rendered in the DOM at every width (L297-370). They hide at ≥1100 through `layout:hidden` and CSS `display:none !important` (`globals.css` L4773-4777).
- Keyboard handling: `useVisualViewportFrame(shellRef)` (L218; `lib/shell/use-visual-viewport-frame.ts`). Below 1100px, when `visualViewport.height < innerHeight - 80` or `offsetTop > 0`, it resizes the shell to the visual viewport and translates it.
- Status: **Integrated**.

Note for Android: there are **three different "mobile" thresholds** in use: 767, 900 and 1100. A tablet in the 768–1099 range gets the mobile chrome (bottom nav) but the desktop pipeline (drag and drop at >900). Android should use **WindowSizeClass** (Compact / Medium / Expanded) instead of copying these pixel breakpoints.

---

## 2. Mobile header

`components/sales/navigation/SalesMobileTopBar.tsx` (89 lines). Status: **Integrated**.
- `header.sales-mobile-top-bar sticky top-0 z-[30] … layout:hidden` (L56). Height is `calc(var(--sales-mobile-header-height) + env(safe-area-inset-top))`, i.e. 56px plus inset (`globals.css` L4767-4771).
- Left side: the SegmiQ wordmark image, which swaps by theme (L36-37). Real estate shows `ReMobileHeaderTitle` instead.
- Right side: `GlobalSearch appearance="icon"`, `NotificationBell`, `SalesThemeToggle size="mobile"` (h-11 w-11, `SalesThemeToggle.tsx` L24; hidden for real estate, which moves it into the Menu sheet, `ReMobileMenuSheet.tsx` L143-146), and `SalesProfileMenu compact`. Demo guests see `DemoWorkspaceChip`; search and bell are hidden.
- Rendered only when `!hideMobileChrome && !hideBottomNav` (`SalesAppShell.tsx` L297). It is hidden in the WhatsApp workspace by CSS `:has(.salesperson-wa-workspace)` (`globals.css` L5646-5648). With `contentFlush` the top bar is 44px (`globals.css` L5620+).
- Page titles: `SalesPageHeader` (`SalesAppShell.tsx` L43-92). The breadcrumb and actions row is `hidden layout:flex`, so on phones only the H1 shows (22/24/26px responsive).
- `NotificationBell.tsx` does not poll. It fetches on open (L69-98) and seeds the count from the server prop `initialUnread`.

---

## 3. Bottom navigation

`components/sales/navigation/SalesBottomNav.tsx` (165 lines). Status: **Integrated**; badges **Partial** (see below).

**Structure**
- `nav.sales-mobile-bottom-nav fixed inset-x-0 bottom-0 z-[40] … pb-[env(safe-area-inset-bottom)] layout:hidden`. Height is `calc(var(--sales-mobile-nav-height) + env(safe-area-inset-bottom))`, i.e. 64px plus inset (L81-85).
- `grid-cols-5 max-w-lg` (L86): four route items plus a More/Menu button.
- Items come from `salesMobilePrimaryItems(resolveSalesNavItems(isSolo, businessType, {solarWorkflow}), businessType)` (L73).
- Icon pill is h-8 w-11. The active item uses `bg-[var(--sales-sidebar-active)]` and `aria-current="page"`. Labels are `text-[10px]` (11px for real estate).
- The WhatsApp item is visually emphasised as an h-9 w-9 brand tile, for non-real-estate only (L28-39, L91).
- Badge (L112-119): h-4 lime pill capped at "99+", `aria-hidden`, plus sr-only "N pending" text (L122-124).
- More button (L129-161): label "Menu" for real estate, "More" otherwise. It has `aria-haspopup="dialog"` and `aria-expanded`, and emits the course event `MOBILE_MORE_OPENED`.

**Items and conditional logic** (`lib/sales/navigation/sales-nav-config.ts`)

| Variant | Slot 1 | Slot 2 | Slot 3 | Slot 4 | Slot 5 | Evidence |
|---|---|---|---|---|---|---|
| Default trades / team | Dashboard | Pipeline ("My Pipeline") | WhatsApp (badge `whatsapp`) | Tasks (badge `tasks`) | More | `SALES_MOBILE_PRIMARY_IDS` L284; items L132-282 |
| Solo | Same as default, but the Dashboard href is `/solo/dashboard` | | | | More | L377-389 |
| Solar (`solarWorkflow`) | Dashboard | "Solar Pipeline" | WhatsApp | Tasks | More | Label and section reorder L308-366 |
| Real estate | Home | Inbox ("Sales Inbox") | Properties (`listings`) | Activities ("My Activities") | Menu | Order L286-296; labels L561-565 |

**Badges**
- `whatsappBadge` and `tasksBadge` are computed **on the server per page load**, not pushed live.
- The formulas differ by page:
  - `app/sales/inbox/SalesInboxPageView.tsx` L75-79 and `app/sales/dashboard/page.tsx` L48-52 use `hotLeads+needsReply+followUpDue` and `followUpsToday || callNow`.
  - `lib/sales/sales-shell-props.ts` L38-39 uses `needsReply+hotLeads` and `followUpsToday+callNow`.
- So the same badge can show different numbers depending on the page. The design doc claims "live" badges (`docs/SEGMIQ_SALES_DESIGN_SYSTEM.md` L254), but the code does not do this.

---

## 4. More / Menu sheet

`components/sales/navigation/SalesMoreSheet.tsx` (279 lines). Status: **Integrated**.

The More sheet is driven by `moreOpen` in `SalesMobileChromeContext.tsx`. It returns `null` when closed (L90).

**Non real estate** (L140-218): a `PremiumSheet` titled "More" with description "Sales pages, tools and account.", size md.
1. **Quick actions** button (min-h-12), which opens the Quick actions sheet.
2. Grouped links from `salesMobileMoreItems` (items with `mobileSlot: "more"`, L298-300). Rows are min-h-11 with `aria-current`.
   - Default trades, **Sales** group: Social Inbox, Leads, Quotations, Calendar, Command, Reports, Won/Lost, Goals.
   - Default trades, **Tools** group: Toolbox, then a **Training** link (`/sales/training`).
   - Solar groups: **Field** (My Work, Projects, Calendar), **Sales** (Social Inbox, Leads, Quotations, Won/Lost), **Intelligence** (Command, Reports), **Tools** (Goals, Toolbox). Training moves into Account.
   - `projects` and `myWork` are removed unless `solarWorkflow` (L302-305).
3. **Account**: My profile.

**Real estate** (L94-138): uses `ReMobileMenuSheet` (`components/real-estate/navigation/ReMobileMenuSheet.tsx`), a **full-height `ReSheet` drawer** titled "Menu".
- Quick actions button.
- Collapsible groups from `REAL_ESTATE_SALES_SECTION_ORDER` minus `main`. Each group header is `aria-expanded`. "More tools" starts collapsed, and the group holding the current page starts open (L24-49). In code order the groups are acquisition, buyer sales, agency, more tools and system.
- Items include Inquiries, Buyers & Tenants, Introductions, Property Matching, Viewings, Property Opportunities, Property Owners, Inspections, Mandates, Offers & Deals, My Transactions, My Commissions, and Pipeline (`sales-nav-config.ts` L390-532).
- Quotes, Projects and My Work are removed for real estate.
- "Help & Support" (`/sales/training`) and "My profile" are added to System. An "Appearance" theme toggle row sits at the bottom (L143-146).

**Quick actions sheet**: `SalesMobileQuickActionsSheet` (L221-278), a `PremiumSheet` of size sm with min-h-12 rows.
- Non real estate: Add lead, Log call, Create quote, Schedule follow-up.
- Real estate: Add inquiry, Log call, Schedule follow-up.
- Wiring is in `SalesAppShell.tsx` L358-369:
  - Add lead opens `AddToHubSheet`.
  - Log call uses `onLogCall`, or falls back to `router.push("/sales/leads")`.
  - Create quote goes to `/sales/quotes` (or `/sales/listings`).
  - Schedule goes to `/sales/calendar`.

**Doc drift:** the design doc says More contains "Help (mailto)" (`SEGMIQ_SALES_DESIGN_SYSTEM.md` L255); the code has a Training link instead.

---

## 5. Mobile sidebars and drawers

| Component | Status | Notes |
|---|---|---|
| `SalesSidebar.tsx` mobile drawer (`mobileOpen`, `w-[min(88vw,280px)]`, z-50, L289-299) | **Placeholder** | `SalesAppShell` never passes `mobileOpen`, and no caller was found. Desktop aside only (`hidden layout:block`, L279-286). |
| `ReMobileMenuSheet` (real estate Menu) | **Integrated** | Full-height `ReSheet` drawer (see §4). |
| Calendar "Options" drawer (`SalesCalendarPage.tsx` L372-395) | **Partial** | Not portaled, left drawer, z-50. No `role="dialog"` and no focus trap seen. |
| `SalesCommandDrawer` | **Integrated** | Not portaled, z-60. Full-screen on phone, 440px right panel from md; `role="dialog"`. |
| Inbox intel/context pane (`TeamInbox.tsx` L711-718; `globals.css` L5907-5910) | **Integrated** | Full-screen pane at z-45 with a backdrop at z-[44]. |

---

## 6. Bottom sheets and modals

The codebase has **three sheet systems** plus several one-off overlays.

**System A: `components/sales/PremiumSheet.tsx`** (193 lines; `components/sales/ui/Modal.tsx` re-exports it as `Modal`).
- `placement: "modal"` is a bottom sheet on phone and centred from `sm`. `"drawer"` is a bottom sheet on phone and a 400px right panel from `sm`.
- Dismissal: `useFocusTrap`, body `overflow:hidden` (L71-77), Escape closes (L79-85), backdrop button closes when `dismissOnBackdrop`, and `closeDisabled` blocks closing while busy.
- Accessibility: `role="dialog"` or `"alertdialog"`, `aria-modal`, and `aria-labelledby` / `aria-describedby`.
- Stacking: z `var(--sales-z-modal,80)`, or 91 with `elevateForCourse`.
- Layout: `rounded-t-[16px]`, max-h `calc(100dvh-64px)`, a sticky footer with `calc(16px + env(safe-area-inset-bottom))`, and a close `IconButton` of size md.
- **No drag handle and no swipe to dismiss.**

**System B: `components/real-estate/ui/ReSheet.tsx`** (202 lines).
- `"drawer"` is full height on phone. `"bottom"` is a bottom sheet with max-h 88dvh and a decorative handle that cannot be dragged.
- Focus trap, scroll lock, Escape, and a close `IconButton` of size lg.
- `ReFilterSheet` (L159-202) has a Clear all / Apply footer (min-h-11).

**System C: `PhoneSheet` in `components/sales/pipeline/MobilePipeline.tsx`** (L914-986).
- Portaled, z-80, `rounded-t-[22px]`, max-h 70dvh or 88dvh, with a safe-area footer.
- Its drag handle button (`aria-label="Drag to close"`) closes when the pointer moves down more than 48px. **This is the only swipe-to-dismiss in the salesperson UI.**
- The pipeline integrates browser history: `history.pushState({pipelineSheet:true})` on open, `popstate` closes the top layer, and closing calls `history.back()` (L147-184). **This is the only place the Android hardware/gesture back closes a sheet.**

**Inventory (trigger → purpose)**

| Sheet / modal | System | Trigger | Purpose |
|---|---|---|---|
| More | PremiumSheet md | Bottom nav More | Secondary navigation (§4) |
| Menu (real estate) | ReSheet drawer | Bottom nav Menu | Real estate navigation |
| Quick actions | PremiumSheet sm | More → Quick actions | Add lead, log call, quote, schedule |
| Add lead / Log walk-in / Add Customer (`AddToHubSheet.tsx` L256) | PremiumSheet | Quick actions, dashboard | Lead capture |
| Log a call / Log WhatsApp contact (`SalesLogFab.tsx` → QuickLogSheet) | PremiumSheet | Dashboard; desktop FAB | Activity log |
| Important messages (`ImportantMessagesDock.tsx`) | ReSheet bottom (phone); panel ≥1100 | Floating Messages trigger | Manager/system announcements |
| Deal actions / Move deal / Filter deals (`MobilePipeline.tsx` L651-685, L687-735, L737+) | PhoneSheet | ⋯ on card; filter icon | Deal actions; stage change; sort and filter |
| Deal detail (`DealDetailDrawer.tsx`) | Custom, portaled z-70 | Tap deal (`?deal=`) | Bottom sheet up to 96dvh on phone; 400px panel on desktop |
| Deal close won/lost (`DealWorkspaceClient.tsx` L1006-1009) | Custom, **not portaled**, z-70 | `?close=won|lost` | Close deal; no `role="dialog"` seen |
| Lead detail (`app/sales/leads/LeadDetailPanel.tsx`) | Custom, portaled (L865) z-60 | Tap lead (`?lead=`) | Bottom sheet up to 96dvh on phone; 520px panel at md+ |
| Create deal / Convert won customer / Confirm | PremiumSheet / alertdialog | From lead detail | Lead → deal flows |
| Task detail (`TaskDetailDrawer.tsx` L124) | PremiumSheet, `closeDisabled={busy}` | Tap task | Dismiss, snooze, review draft, draft reply, primary action |
| Add task, Set goal, Add/Edit event, Deal details editor, Won/Lost, Quotes list | PremiumSheet | Page buttons | CRUD |
| Solar: Schedule site visit / Mark lost / Mark deal won (`SolarSalesBoard.tsx` L513, L574, L630) | PremiumSheet | Card actions | Solar stage transitions |
| Chat Tools (`ChatThread.tsx` L1649-1756) | PremiumSheet | Composer "Tools" (phone) | Quick replies, send asset, Command SegmiQ, photo/file, view customer, view or create deal |
| Pricing picker / Internal note / Log call (`ChatThread.tsx` L1776, L1800, L1843) | PremiumSheet | Chat tools | Chat side actions |
| Quote summary rail (`QuotationWorkspace.tsx` L1195-1220) | Custom, **not portaled**, z-50, max-h 85vh | "Summary" button (`lg:hidden`, L971) | Totals and actions; close has no `aria-label`, no `role="dialog"` |
| Quote inline `Modal` (`QuotationWorkspace.tsx` L3420-3442) | Custom, not portaled | Builder actions | Bottom sheet on phone |
| Create quote (`CreateQuoteDialog` L177) | Custom, fixed z-60 | Quotes list | New quote |
| Focus mode (`FocusModeOverlay`) | Custom, z-80 full screen | Dashboard | Focus session |
| Course coachmark / spotlight / completion | Custom, z-90–95 | Guided training | Onboarding |

---

## 7. Floating buttons and widgets

| Widget | Where | Visible on phone? | Status |
|---|---|---|---|
| **Messages trigger** (`ImportantMessagesTrigger floating`, `ImportantMessagesDock.tsx` L156-215) | Portaled to body. Inline `position:fixed; right:16; bottom: calc(64px + env(safe-area-inset-bottom) + 12px); zIndex:60`. 48×48 triangle SVG with **hard-coded hex** `#101828` / `#d4ff4f`, a "Messages" label pill above, and a lime unread count | Yes (`layout:hidden` at ≥1100). Hidden when the keyboard is open (threshold >140px, L412-422) and when the bottom nav is hidden (`SalesAppShell.tsx` L346) | **Integrated** |
| **Log call FAB** (`SalesLogFab.tsx` L26) | `hidden … layout:flex` | **No**, desktop only (matches doc L269) | **Integrated** (desktop) |
| **Toasts** (`components/sales/ui/Toast.tsx` L87) | `fixed right-4 top-4 z-[var(--sales-z-toast,100)]`, `aria-live="polite"`, role `alert` for errors, 4200ms, max 4 | Intended to move to `bottom: var(--sales-mobile-fab-bottom)` on phone (`globals.css` L4789-4796) | **Broken (inferred from code)**: see risk R1 |
| **Quote sticky CTA** (`QuotationWorkspace.tsx` L1182-1192) | `fixed inset-x-0 bottom-0 z-40 … sm:hidden`, no safe-area padding | Yes | **Partial**: see risk R3 |
| Chat "new messages below" pill (`ChatThread.tsx` L1303) | sticky `bottom-3` inside the thread | Yes | **Integrated** |

**Overlap risks with the bottom nav** (all inferred from code; visual result **not confirmed**):
- **Messages trigger vs page content.** Content bottom padding is `--sales-mobile-content-pb = calc(nav + safe + 28px)`, about 92px (`globals.css` L4112-4121). The trigger occupies 76–124px above the bottom edge, and its label pill sits above that. So the trigger can cover right-edge card actions at the end of scroll lists.
- **Messages trigger vs toasts.** If the mobile toast override worked, toasts at `nav + safe + 10px` (about 74px) would sit in the same band as the trigger.
- **Quote CTA vs bottom nav.** Both are `fixed bottom-0 z-40`. The quote page (`app/sales/quotes/[quotationId]/page.tsx` L64-75) does not pass `hideMobileChrome`, so the CTA is likely covered by the nav.
- **Messages trigger vs non-portaled overlays.** The shell is its own stacking context (`.dashboard-shell { isolation:isolate }`, `company-dashboard.css` L7-10). The trigger is portaled to `<body>` at z-60. It therefore likely paints **above** non-portaled in-shell overlays: quote rail, calendar options drawer, deal close dialog, `SalesCommandDrawer` and `CreateQuoteDialog`.
- The trigger hard-codes `64px` instead of `var(--sales-mobile-nav-height)`, so the two drift if the token changes.

---

## 8. Filters

| Screen | Phone pattern | Evidence | Status |
|---|---|---|---|
| Pipeline (phone) | Filter icon (h-11 w-11, L212) opens a `FilterDealsSheet` PhoneSheet with sort options, `ChipButton aria-pressed` and Clear/Apply (min-h-11). Search is debounced 280ms (`DealsBoard.tsx` L121-124). | `MobilePipeline.tsx` L200-212, L737+ | **Integrated** |
| Leads | Filter `PremiumSheet` wrapped in `md:hidden` (L490-606); table `hidden md:block`; `MobileLeadCard` `md:hidden`; pagination | `SalesLeadsClient.tsx` | **Integrated** (but see note below) |
| Tasks | Mobile radiogroup chips `.sales-task-filter` (height 44, `company-dashboard.css` L1545-1553), plus a Filters icon opening a PremiumSheet inside `<div className="layout:hidden">` | `SalesTasksClient.tsx` L494-517, L583-729, L835-870 | **Broken (inferred)**: `PremiumSheet` portals to `<body>`, so the `layout:hidden` wrapper does not hide it. Opening filters on desktop likely shows both the popover and the sheet (not visually confirmed). The same pattern exists in Leads (`md:hidden` wrapper), but there the trigger may be phone-only (not confirmed). |
| Inbox | Horizontally scrolling tabs, `role="tablist"`, min-h-11; mobile pills h-11; "Search conversations…" | `ConversationList.tsx` L293-306 | **Integrated** |
| Real estate | `ReFilterSheet` with Clear all / Apply | `ReSheet.tsx` L159-202 | **Integrated** |
| Solar | Inline `<select>` and date inputs, min-h-11 (L309-323); stage selector in "select" mode on phone (L291-296) | `SolarSalesBoard.tsx` | **Integrated** |

---

## 9. Customer / lead detail on mobile

- **There is no dedicated lead detail route.** Only `app/sales/leads/page.tsx` exists, and detail opens as an overlay deep-linked by `?lead=`.
- `LeadDetailPanel.tsx`:
  - Portaled (L865), z-[60], `role="dialog"`, `aria-modal={isMobileDrawer}`.
  - Phone (below md): bottom sheet, max-h 96dvh, safe-area padding, `[touch-action:pan-y]`, close button h-11 w-11 (L310).
  - md and up: 520px right panel with an h-9 close button.
  - Hides the bottom nav below 1100 (L134-138) and locks scroll on phone (L140+).
  - Hosts CreateDealSheet, ConvertWonCustomerSheet and ConfirmDialog.
  - Status: **Integrated**.
- Deal detail (`DealDetailDrawer.tsx`):
  - Same idea, deep-linked by `?deal=`, portaled at z-70.
  - Hides the nav on phone (L117-121), locks scroll (L123-130), Escape closes (L132-139).
  - **No `useFocusTrap`**, and the close button is **h-9 w-9 (36px)** with `aria-label="Back"`.
  - Status: **Integrated**; accessibility **Partial**.
- Full deal page (`DealWorkspaceClient.tsx`): card layout, `tel:` dialling (L326), won/lost dialog (L1006-1009).

---

## 10. Pipeline on mobile: drag and drop vs stage list

Three tiers (`components/sales/pipeline/DealsBoard.tsx`):
1. **Below 768 → `MobilePipeline`** (L736-797; `MobilePipeline.tsx`, 986 lines).
   - Header "My pipeline".
   - Horizontally scrolling stage chips: `role="tablist"` / `role="tab"`, `h-11 rounded-full`, showing stage name and count. There are extra "Picks" and "Closed" tabs (L253-345).
   - One stage at a time.
   - `MobileDealCard` (L495-596): avatar, name (17px), ⋯ actions (h-11 w-11), value, `NextActionNote` (overdue / today / none), "Plan follow-up" / "View follow-up" (→ `/sales/calendar?deal=`), and WhatsApp.
   - **Stage change goes through a list sheet (`MoveDealSheet`), not drag and drop.**
   - Won/lost go to `/sales/deals/[id]?close=won|lost`.
   - Status: **Integrated**.
2. **768–900 → `isNarrow`** (L992-1030): chip row (min-h-10, soft lime when active) plus a card list. No drag and drop. **Integrated**.
3. **Above 900 → `@hello-pangea/dnd`** 4-column grid (L1035-1120). Desktop only.

Other boards:
- **Solar** (`SolarSalesBoard.tsx`): on phone it shows one stage at a time chosen via a stage selector (L104, L156, L291-296). `Draggable` is `isDragDisabled={compact || busy}` (L357). Stage moves happen through card actions (site visit, won, lost). A generic "move stage" control on phone is **not confirmed**.
- **Real estate** uses `RealEstatePipelineBoard` (`app/sales/pipeline/page.tsx` L104). Not audited in depth here; see report 04.
- `app/sales/leads/SalesBoard.tsx` has horizontal swipe-between-columns (L253-270, 60px threshold), but **no importer was found**: **Placeholder / unused**.

Note: the selected mobile stage chip uses a **solid lime fill** (`bg-sales-brand`, `MobilePipeline.tsx` L270-274). This conflicts with the doc rule that active nav and tabs use a soft lime wash. Low severity.

---

## 11. Task layouts

`components/sales/tasks/SalesTasksClient.tsx` (1636 lines). Status: **Integrated**.
- Phone header `.sales-tasks-mobile layout:hidden` (L494-517) with a Filters icon and an Add button. Both are 44px (`company-dashboard.css` L1458-1480).
- Radiogroup filter chips (L835-870).
- Phone task cards with a `.sales-task-primary` action and a "View chat" link (min-height 44, `company-dashboard.css` L1708-1716; `SalesTasksClient.tsx` L1606-1615), plus `tel:` (L1523).
- Desktop: `TaskTableRow` (L1366+) with a Checkbox and an h-9 open button. There is no swipe to complete on phone.
- Data: fetches `/api/sales/tasks?view=` (L259) with no polling. Skeleton `TasksSkeleton` (L1621-1636).
- Task detail: `TaskDetailDrawer.tsx` PremiumSheet. Inputs are min-h-11 with `text-[16px]` to avoid iOS zoom.

---

## 12. Chat screens

`components/inbox/TeamInbox.tsx` (731) and `components/inbox/ChatThread.tsx` (1950).

**Panes**
- `mobilePane` is either list or thread, and `paneNav = isCompact && whatsappMode` (`TeamInbox.tsx` L330).
- The bottom nav is hidden when not on the list (L333-338). The top bar is hidden by CSS in the WA workspace (`globals.css` L5646-5648).
- The selection is persisted to localStorage and `?conversation=`.
- **The back arrow only sets React state.** There is no `pushState`/`popstate`, so Android system back probably leaves the inbox instead of returning to the list (inferred; **not confirmed**).
- Status: **Partial** for back handling.

**Thread header**
- Sticky, with safe-area top on phone.
- Back `ArrowLeft` (L837-850) uses `.wa-icon-btn-muted` (36px), forced to 2.75rem (44px) on phone (`globals.css` L1906-1920).

**Scroll**
- Stick-to-bottom with a 96px threshold.
- Loads older messages when `scrollTop < 48` and preserves the anchor (L312-434).
- A "new below" pill (L1303).
- Preserves position when the keyboard opens or closes (L456-464).

**Composer** (L1510-1611)
- A **single-line `<input type="text">`**: Enter sends, pasting a file attaches it, and there is no multiline.
- `text-[16px]` on phone; `aria-label="Type a WhatsApp reply"`.
- Send button 44px on phone (`globals.css` L5900-5905); composer min-h 44 and radius 22 (`globals.css` L5797-5806).
- Padding `max(0.5rem, env(safe-area-inset-bottom))` (L1510).
- A read-only claim banner appears when the conversation isn't claimed.

**Attachments**
- A hidden file input with `COMPOSER_ACCEPT = "image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"` (L73-74).
- On phone the paperclip is hidden and "Photo or file" lives in the Tools sheet (L1649-1756).
- No camera capture attribute or voice notes were found in the files reviewed.

**Keyboard**
- The shell-level `useVisualViewportFrame` handles it, with an 80px threshold.
- The Messages trigger uses its own `useKeyboardOpen` with a 140px threshold. These are two heuristics for the same thing.

**Polling** (see §18): messages every 2.5s and conversations every 3s.

---

## 13. Calendar

`components/sales/calendar/SalesCalendarPage.tsx`. Status: **Integrated**; Options drawer **Partial**.
- `isMdUp` is ≥768 (L66). Below md, the only view is **Agenda** (L173-179). The page shows a compact `MiniCalendar` (L291-301), `TodayAgenda`, `UpcomingReminders` and `SelectedEventCard` (L336-351), plus an overdue banner.
- Toolbar controls are **40px** (`.sd-icon-btn`, `globals.css` L4723-4728). Today and Add event are h-10. Both are below the 44px rule.
- The Options drawer (L372-395) is non-portaled, z-50, with no role or focus trap.
- Add and Edit event use PremiumSheet.
- The comment at L67-69 acknowledges a `useMediaQuery` hydration race, because `lib/hooks/useMediaQuery.ts` starts at `false`.

---

## 14. Quotation builder on mobile

`components/sales/quotes/workspace/QuotationWorkspace.tsx` (3391 lines). Status: **Partial**.
- Section tabs scroll horizontally (L986-995). The "Summary" button is `lg:hidden` (L971) and opens a non-portaled rail sheet (L1195-1220). The desktop rail is `lg` sticky (L1148).
- Line items render as `MobileLineCard` below md (L2173-2185).
- Mobile sticky CTA (L1182-1192): `fixed bottom-0 z-40 sm:hidden`, with **no safe-area padding** and **the same z/position as the bottom nav** (risk R3).
- `tel:` (L1161, L1223). `CreateQuoteDialog` (L177) is custom at z-60.
- A 3.4k-line client component. Android should split it into screen-level composables (lines, customer, terms, summary) rather than port it as one screen.

---

## 15. Theming tokens and the lime rule

- **Theme switch:**
  - A pre-hydration inline script (`app/layout.tsx` L96-101) reads `localStorage["segmiq-crm-theme"]`, falls back to `"segmiq-marketing-theme"` and then defaults to **dark**. It sets `html[data-crm]`, adds `data-crm-theme="light"` for light, and sets `color-scheme`.
  - `CrmThemeProvider` / `lib/crm-theme.ts` L9-19 keep it in sync.
  - **The theme does not follow the system setting** (no `prefers-color-scheme` default).
- **Scope:** tokens are defined on `.sales-dashboard-premium, .pipeline-drawer-light, .sales-modal-premium, .calendar-modal-premium, .sales-menu-surface` (`globals.css` L3973-3977), **not `:root`**. Portaled overlays must re-add one of these classes to get tokens. PremiumSheet and PhoneSheet do; Toast does not (R1). Dark overrides use `html[data-crm]:not([data-crm-theme="light"]) .sales-dashboard-premium, …` (L4291-4297).
- **Lime rule:** `--sales-brand: #d4ff4f` is commented "lime accent — not page background". The doc rules are that lime is an accent, never a page wash (`SEGMIQ_SALES_DESIGN_SYSTEM.md` L16, L371-373), and `design.md` says it is not a surface colour. Primary buttons use a lime fill with a near-black label. On light surfaces, lime text uses `--sales-brand-fg #4d7c0f` for contrast.
- **Drift:**
  - `lib/sales/design-tokens.ts` `SALES_COLORS_DARK` disagrees with the CSS: bg `#050F22` vs `#070814`, surface `#081831` vs `#081a35`, textSecondary `#A8B5D0` vs `#e4ebf6`, textMuted `#7182A7` vs `#cfd8ea`.
  - The design doc cites canvas `#F7F8FC` / `#06152E`, which differs from both.
  - `company-dashboard.css` L14-41 and L74-103 paint dark canvases `#070814` and `#050F22` with radial gradients.
  - **Android should take the CSS values as the source of truth**, because that is what renders.

---

## 16. Touch targets (44px)

- **Rules in code:**
  - `SALES_MENU.itemHeightTouch 44`, `SALES_FIELD_HEIGHT` touch 44, `SALES_CONTROL_SIZE.segmentTouch 44` (`lib/sales/design-tokens.ts`).
  - Button `md` is h-11 below sm and h-10 from sm; `lg` is h-12 (`components/sales/ui/Button.tsx`).
  - `IconButton` uses a `::before` pseudo-element to give a 44×44 hit area below `sm` while the visual stays h-8/9/10 (L232-233, comment "44×44 hit target on touch widths").
  - Design doc L122, L185.
- **Compliant examples:** bottom nav cells; More rows (min-h-11 / min-h-12); pipeline chips and ⋯ (h-11); task chips, add and chat buttons (44); chat send and back on phone (44); lead detail close on phone (h-11); theme toggle (h-11).
- **Exceptions:**
  - `DealDetailDrawer` close is 36px.
  - Calendar toolbar is 40px.
  - Tablet pipeline chips are min-h-10.
  - The quote rail close has no explicit size or label.
  - Bottom nav labels are 10px.
  - The `IconButton` hit expansion switches off at `sm` (640px), so larger phones in landscape lose it.

---

## 17. Accessibility

**Positives**
- Skip link (`SalesAppShell.tsx` L276-281).
- `#sales-main-content` is focused on every route change (L226-231).
- `useFocusTrap` (`components/sales/ui/useFocusTrap.ts`) in PremiumSheet and ReSheet.
- `aria-current="page"` in nav, sr-only badge text, and `aria-haspopup` / `aria-expanded` on More.
- `role="tablist"` / `role="tab"` on pipeline chips and inbox tabs, and a radiogroup on task filters.
- Toast `aria-live`, with `role="alert"` for errors.
- `alertdialog` for confirms; `IconButton` requires `aria-label`.
- Focus ring 2px lime outline / `--sales-focus-ring`.
- `prefers-reduced-motion` handling (`globals.css` L4874-4931; Button `motion-reduce`).

**Gaps**
- No focus trap in `DealDetailDrawer`, and `aria-modal` is applied only on phone.
- Non-portaled custom overlays (quote rail, calendar options, deal close dialog) lack `role="dialog"`.
- The quote rail close has no `aria-label`.
- Pipeline chip tabs have no `aria-controls` / tabpanel pairing (not seen).

---

## 18. Performance patterns

**Client-only mount gates**
- `SalesDashboard.tsx` returns `SalesDashboardSkeletonShell` until `mounted` (L54-82, L207-227). That renders a whole-page skeleton without the shell chrome, which contradicts the design doc rule "Do not gate the shell on mounted" (doc L266).
- There is also a Suspense fallback on the dashboard page and a route skeleton (`app/sales/loading.tsx`, `role="status"`, `aria-busy`).
- `useMediaQuery` starts `false`, which causes the phone/desktop flicker acknowledged in the calendar.

**Polling inventory** (no realtime transport and no push found)

| What | Interval | Pauses when hidden? | Evidence |
|---|---|---|---|
| Chat messages (WhatsApp inbound) | 2,500ms | Not seen | `ChatThread.tsx` L396-404 |
| Conversation list | 3,000ms | **No** | `TeamInbox.tsx` L148-152 |
| WhatsApp connection status | 10,000ms | Not seen | `TeamInbox.tsx` L265-283 |
| Sales copilot workspace | 20,000ms | Not seen | `SalesCopilotWorkspace` L45 |
| Presence heartbeat | 60,000ms | **Yes** (`visibilitychange`) | `hooks/usePresenceHeartbeat.ts` |
| Important messages | 90,000ms, **only while open** | n/a | `ImportantMessagesDock.tsx` L99-103 |
| Notifications, tasks, badges | No polling (on open / per page load) | n/a | `NotificationBell.tsx` L69-98; `SalesTasksClient.tsx` L259 |

**Other**
- 280ms search debounce in the pipeline.
- Older messages load on demand in chat.
- Leads use pagination, not infinite scroll.

---

## 19. Patterns that work well and should inform Android

| Web pattern (evidence) | Why it works | Native equivalent |
|---|---|---|
| 4 primary destinations + More, with config-driven variants (`sales-nav-config.ts` L284-305, L390-575) | One nav model drives sidebar, bottom nav and More; industry/solar/solo are data, not forks | Material 3 `NavigationBar` (≤5 items) fed by a shared `NavDestination` list keyed by business type; `NavigationRail` on Medium/Expanded |
| Badge with "99+" cap and sr-only text (`SalesBottomNav.tsx` L112-124) | Readable and accessible | `BadgedBox` + `Badge`; `contentDescription` / `semantics { stateDescription }` |
| Phone pipeline as stage chips + card list + "Move to stage" sheet (`MobilePipeline.tsx` L253-345, L687-735) | No drag and drop on touch; explicit and undoable | `ScrollableTabRow` or `FilterChip` row + `LazyColumn`; a stage list in a `ModalBottomSheet` |
| Next-action note on cards (overdue / today / none) (`MobilePipeline.tsx` L495-596) | Puts the salesperson's next step on the card | Same card content; consider a `SwipeToDismissBox` for quick actions |
| History-backed sheets in the pipeline (`MobilePipeline.tsx` L147-184) | System back closes the top sheet first | `ModalBottomSheet` + `BackHandler` / predictive back; Navigation Compose back stack |
| Drag-handle swipe close (`PhoneSheet`, L914-986) | Expected bottom-sheet gesture | `ModalBottomSheet` (built-in drag, `skipPartiallyExpanded` as needed) |
| Detail as an overlay with deep links (`?lead=`, `?deal=`) | List context stays alive; links are shareable | Navigation Compose deep links (`segmiq://lead/{id}`) to a detail destination; list-detail scaffold on tablets |
| 44px touch rule + `IconButton` hit expansion (`Button.tsx` L232-233) | Accessible targets without bloating visuals | Material's 48dp minimum (`minimumInteractiveComponentSize`) is built in |
| 16px inputs, safe-area padding everywhere (`globals.css` L1906-1920; PremiumSheet footer) | No zoom; nothing under system bars | `WindowInsets.safeDrawing`, `imePadding()`, `navigationBarsPadding()` |
| Chat stick-to-bottom, older-page loading with an anchor, "new below" pill (`ChatThread.tsx` L312-434, L1303) | Correct chat ergonomics | `LazyColumn(reverseLayout = true)` + Paging 3 + a "jump to latest" FAB |
| Chat Tools sheet consolidating attachments and actions (`ChatThread.tsx` L1649-1756) | Keeps the composer uncluttered | `ModalBottomSheet` from a composer "+" button; Photo Picker / `GetContent` |
| Agenda-only calendar on phones (`SalesCalendarPage.tsx` L173-179) | Month grids don't fit 360dp | Agenda `LazyColumn` + compact week strip; month view only on Expanded |
| Quick actions sheet (`SalesMoreSheet.tsx` L221-278) | Fast capture from anywhere | `FloatingActionButton` / `LargeFloatingActionButton` in the `Scaffold` slot, or an app shortcut |
| Visibility-paused presence heartbeat (`usePresenceHeartbeat.ts`) | Saves battery and requests | Lifecycle-aware collection (`repeatOnLifecycle(STARTED)`) |
| Semantic tokens + lime-as-accent rule (`globals.css` L3973-4553) | Consistent brand, accessible contrast | `MaterialTheme` `ColorScheme` with lime as `primary`/`primaryContainer`; never `background`/`surface` |
| Reduced motion and focus management (`globals.css` L4874-4931; `SalesAppShell.tsx` L226-231) | Accessibility | Respect the system animator duration scale; TalkBack traversal and focus on screen entry |

## 20. Patterns that should NOT be copied to native Android

| Web pattern (evidence) | Why not | Native alternative |
|---|---|---|
| Polling chat at 2.5s and conversations at 3s without a visibility pause (`ChatThread.tsx` L396-404; `TeamInbox.tsx` L148-152) | Battery, data and server load; no delivery when the app is backgrounded | **FCM** data messages for new messages and badges; a WebSocket/SSE only while the chat is foreground; **WorkManager** for periodic sync |
| Server-rendered, per-page badge counts with inconsistent formulas (`SalesInboxPageView.tsx` L75-79 vs `sales-shell-props.ts` L38-39) | Numbers change by screen and go stale | A single badge source (repository `StateFlow`) refreshed by FCM; define the formula once in the API |
| `visualViewport` shell resizing and two keyboard heuristics (80px vs 140px) (`use-visual-viewport-frame.ts`; `ImportantMessagesDock.tsx` L412-422) | A browser workaround | `WindowCompat.setDecorFitsSystemWindows(false)` + `Modifier.imePadding()` / `WindowInsets.ime` |
| Three sheet systems plus custom overlays, mostly without swipe (`PremiumSheet`, `ReSheet`, `PhoneSheet`, `DealDetailDrawer`, quote rail…) | Inconsistent dismiss, back and focus behaviour | One `ModalBottomSheet` wrapper (drag, scrim, predictive back); full-screen dialogs for long forms |
| In-memory pane switching in the inbox with no back integration (`TeamInbox.tsx` L330-338) | System back exits the screen | Navigation Compose destinations (list → thread) or `ListDetailPaneScaffold` with `BackHandler` |
| Floating Messages trigger with hard-coded `bottom: 64px+12px`, z-60, hex colours (`ImportantMessagesDock.tsx` L176-212) | Fragile overlap with nav, toasts and sheets; ignores tokens | Put announcements in the top app bar (icon + `Badge`) or a `Scaffold` FAB slot; never manual absolute offsets |
| Toast anchor relying on CSS scoped outside its DOM (`Toast.tsx` L87; `globals.css` L4789-4796) | Ends up at the wrong position or unstyled | `SnackbarHost` in the `Scaffold`, which sits above the `NavigationBar` automatically |
| Fixed sticky CTA stacked on the bottom nav (`QuotationWorkspace.tsx` L1182-1192) | Collides with nav and gesture bar | Hide `NavigationBar` on editor screens and use the `Scaffold` `bottomBar` for the CTA (+ `navigationBarsPadding`) |
| Global "hide bottom nav" boolean, last writer wins (`SalesMobileChromeContext.tsx` L61-69) | Race when overlays stack | Nav visibility derived from the current destination in the back stack |
| Portal-escaping wrappers like `layout:hidden` around portaled sheets (`SalesTasksClient.tsx` L583-729) | The sheet leaks onto desktop | Window size class decides which composable is shown at all |
| Pixel breakpoints 767/900/1100/860 | Inconsistent tablet behaviour | `WindowSizeClass` Compact / Medium / Expanded |
| Cascade overrides: 232 `!important` and `:has()` selectors in `globals.css` (6035 lines) | Unmaintainable; per-page hacks | Component parameters + `CompositionLocal` theme; no global overrides |
| Mount-gated full-page skeleton without chrome (`SalesDashboard.tsx` L54-82) | Layout jump; hides nav while loading | Render the `Scaffold` immediately; per-section placeholder/shimmer with `LoadState` |
| Theme default dark regardless of the system; localStorage keys (`app/layout.tsx` L96-101) | Ignores the user's OS setting | `isSystemInDarkTheme()` default with a user override in DataStore |
| Drag and drop Kanban (`@hello-pangea/dnd`, `DealsBoard.tsx` L1035-1120) | Poor on touch; already disabled on phone | Stage chips + move-to-stage sheet (phone); optional DnD only on Expanded |
| Single-line chat `<input>`, Enter to send (`ChatThread.tsx` L1565-1611) | Can't compose multi-line WhatsApp replies on a phone keyboard | Multi-line `TextField` (maxLines 5), explicit send button, `ImeAction.Default` |
| `tel:` links scattered per screen | Fine on web; no call logging hook | `Intent.ACTION_DIAL` plus an automatic "log call?" prompt on return (call-state aware) |

---

## 21. Design token table

Source: `app/globals.css` light block L3973-4289 and dark block L4291-4553. Tailwind aliases are in `tailwind.config.ts` L92-176, type L-scale is in `tailwind.config.ts`, and fonts are in `app/layout.tsx`.

**Colours**

| Token | Light | Dark | Notes |
|---|---|---|---|
| `--sales-bg` | `#f4f6fb` | `#070814` | Page canvas (dark canvas also gets gradients, `company-dashboard.css` L14-41) |
| `--sales-surface` | `#f9fafc` | `#081a35` | Cards, nav, top bar (L4555-4565) |
| `--sales-surface-subtle` | `#f1f4fa` | `#12131f` | |
| `--sales-surface-hover` / active | `#e8edf6` / `#e0e7f2` | `#18132a` / raised `#141522` | |
| `--sales-text-primary` | `#101828` | `#ffffff` | |
| `--sales-text-secondary` | `#475467` | `#e4ebf6` | TS mirror says `#A8B5D0` (drift) |
| `--sales-text-muted` | `#667085` | `#cfd8ea` | TS mirror says `#7182A7` (drift) |
| text disabled / label | `#98a2b3` / `#344054` | — | |
| `--sales-border` / subtle / strong | `#e2e8f0` / `#eef1f6` / `#d0d7e4` | `rgba(126,150,205,.2)` | |
| `--sales-brand` (lime) | `#d4ff4f` | `#d4ff4f` | Accent only, never a page background |
| brand hover / active | `#c6f23f` / `#b8e935` | — | |
| brand ink (text on lime) | `#101828` | `#101828` | |
| `--sales-brand-soft` | `rgba(212,255,79,.22)` | `rgba(212,255,79,.12)` | Active nav and tab wash |
| `--sales-brand-fg` | `#4d7c0f` | `#d4ff4f` | Lime-family text on light surfaces |
| sidebar icon active | `#4e6400` | `#d4ff4f` | |
| success / warning / danger / info | `#16a34a` / `#f59e0b` / `#ef4444` / `#2563eb` | `#3ddc97` / `#f5b82e` / `#ff5d73` / `#4d8dff` | |
| purple / teal / cyan / orange / whatsapp | `#8b5cf6` / `#14b8a6` / `#20d4d2` / `#ea580c` / `#25d366` | — | |
| focus ring | `0 0 0 3px rgba(212,255,79,.25)` | `.24` alpha | |
| overlay | `rgba(2,8,20,.58)` + blur 3px | — | Scrim |

**Radii** (`globals.css` L4154-4159): xs 6, sm 8, md 10, lg 12, xl 14, pill 999. Buttons use 8, sheets use `rounded-t-[16px]` (PremiumSheet) or 22 (PhoneSheet), and the chat composer uses 22.

**Layout**: topbar 56, mobile header 56, mobile nav 64, mobile page padding 16, `--sales-mobile-content-pb = nav + safe + 28px`, `--sales-mobile-fab-bottom = nav + safe + 10px` (L4112-4121), table row 58, sidebar 228 / 68 collapsed (`sales-nav-config.ts` L90-92).

**Z-index** (L4208-4219): sticky 20, dropdown 40, popover 50, drawer 60, modal-backdrop 70, modal 80, course 90–95, toast 100, tooltip 110. In practice the bottom nav is 40, the top bar 30, and the Messages trigger 60 (inline).

**Motion**: toast 4200ms, modal 180ms ease-out, drawer 220ms ease-out, button 140ms. Reduced motion is respected.

**Type** (`tailwind.config.ts`): xs 11, sm 13, base 15, lg 17, xl 22, 2xl 28, 3xl 40, 4xl 56.
- Fonts (`app/layout.tsx`): Inter (`--font-inter`, body), Geist (display, weight 600), Geist Mono, DM Serif, Instrument Serif, Roboto (`--font-quotation`, quote documents).
- Phone inputs are 16px; bottom nav labels are 10/11px.

---

## Findings and risks

| # | Finding | Severity | Status | Evidence |
|---|---|---|---|---|
| R1 | The mobile toast anchor is rendered by `ToastProvider` **outside** `.sales-dashboard-premium` (`SalesAppShell.tsx` L379-388; `GuidedCourseMount.tsx` adds no wrapper). So the phone-bottom override (`globals.css` L4789-4796) and the `--sales-*` colour tokens used by toast items (`Toast.tsx` L113-115) likely don't apply. Toasts probably stay top-right and may be unstyled. | Medium | Broken (inferred; not visually confirmed) | as cited |
| R2 | The tasks filter `PremiumSheet` portals out of its `layout:hidden` wrapper, so it likely also opens on desktop. | Low–Medium | Broken (inferred) | `SalesTasksClient.tsx` L583-729 |
| R3 | The quote sticky CTA (`fixed bottom-0 z-40`, no safe area) shares its position and z-index with the bottom nav, and the quote page doesn't hide chrome. | High (primary action may be hidden) | Partial (not visually confirmed) | `QuotationWorkspace.tsx` L1182-1192; `quotes/[quotationId]/page.tsx` L64-75 |
| R4 | The floating Messages trigger (body portal, z-60, hard-coded 64px offset) can cover list-end actions and non-portaled overlays. | Medium | Inferred | `ImportantMessagesDock.tsx` L176-212; `company-dashboard.css` L7-10 |
| R5 | Inbox system back is not integrated: the thread → list step is React state only. | Medium | Partial | `TeamInbox.tsx` L330-338 |
| R6 | Aggressive polling (2.5s / 3s) with no visibility pause; no push at all. | High for native (battery) | Integrated (as polling) | §18 |
| R7 | Badge formulas differ between pages and badges are not live. | Medium | Partial | §3 |
| R8 | Fragmented overlays: 3 sheet systems plus at least 6 custom ones. Only PhoneSheet supports swipe and history-backed back. Some lack role, focus trap or label. | Medium | Partial | §6, §17 |
| R9 | Token drift: the TS dark tokens and the design doc canvas colours differ from the CSS. | Low | — | §15 |
| R10 | Doc drift: More "Help (mailto)" vs Training; content-pb 12px (doc L248) vs 28px (CSS); "live" badges claim. | Low | — | §3, §4 |
| R11 | Dead code: `SalesSidebar` mobile drawer and `app/sales/leads/SalesBoard.tsx` (swipe board) have no callers. | Low | Placeholder | §5, §10 |
| R12 | Sub-44px targets: deal drawer close 36px, calendar toolbar 40px, tablet chips 40px, quote rail close unspecified. | Low | Partial | §16 |
| R13 | The dashboard mount gate hides the chrome until hydration, contradicting the doc. | Low | Integrated (contradicts doc L266) | `SalesDashboard.tsx` L54-82 |
| R14 | Three inconsistent "mobile" thresholds (767 / 900 / 1100). Tablets get the bottom nav plus a desktop drag-and-drop board. | Low | — | §1 |
| R15 | The selected phone stage chip uses a solid lime fill, against the soft-wash rule for tabs. | Low | — | `MobilePipeline.tsx` L270-274 |

---

## Implications for Android

1. **Navigation model.**
   - Port `SALES_NAVIGATION` (`sales-nav-config.ts`) as data: id, labels (default / mobile / real estate / solar), section, `mobileSlot`, `badgeKey`.
   - Render it as an M3 `NavigationBar` with 4 destinations + "More" on Compact, and a `NavigationRail` on Medium/Expanded.
   - Real estate: Home / Inbox / Properties / Activities / Menu. Solar: rename Pipeline and add Field. Solo: different dashboard endpoint only.
2. **More / Menu** should be a `ModalBottomSheet` (or a full-screen destination for real estate's long grouped list with collapsible sections). Keep "Quick actions" at the top. Use Training/Help (not mailto), Profile and Appearance (system default + override).
3. **One sheet component.**
   - `ModalBottomSheet` with drag, scrim, IME insets and predictive back for all pickers and short forms (move stage, filters, quick log, chat tools, task actions).
   - Full-screen destinations for lead detail, deal detail and quote editing. On phone these are heavy enough to be screens, not sheets.
4. **Back stack.** Every sheet and pane must respond to system back, as the web pipeline does (`MobilePipeline.tsx` L147-184) and unlike the inbox. Inbox becomes list → thread destinations, or `ListDetailPaneScaffold`.
5. **Realtime.**
   - Replace all polling with FCM for new WhatsApp messages, task reminders, important messages and badge updates.
   - Use a foreground-only socket in an open thread, and WorkManager for background sync.
   - Badge counts should come from one API field, which also fixes R7.
6. **Layout insets.**
   - Edge-to-edge with `WindowInsets`. `imePadding()` on the chat composer and forms replaces `useVisualViewportFrame`.
   - `SnackbarHost` in the `Scaffold` replaces the toast anchor (R1).
   - On editors (quote builder, chat thread) hide the `NavigationBar` and use `bottomBar` for the primary CTA (R3).
7. **Floating widgets.** Don't reproduce the floating Messages triangle. Put announcements behind a top-app-bar icon with a `Badge`, or in the notification inbox. If there is a FAB at all, it should be one `Scaffold` FAB per screen (e.g. Quick log on Dashboard/Leads).
8. **Pipeline.** Use stage `FilterChip`s/tabs + a `LazyColumn` of deal cards with next-action notes + a "Move to stage" sheet. Optionally use `SwipeToDismissBox` for quick actions (call, WhatsApp, follow-up). No drag and drop on phone.
9. **Chat.**
   - Reverse `LazyColumn` + Paging 3 + "jump to latest".
   - Multi-line composer; attachment sheet using Photo Picker / document picker. The web MIME whitelist is in `ChatThread.tsx` L73-74.
   - Keep the claim/read-only banner and the Tools sheet actions.
10. **Calendar.** Agenda-first on Compact with a week strip; month grid only on Expanded.
11. **Theme.**
    - Build `ColorScheme`s from the CSS values in §21 (not `design-tokens.ts`, which drifts).
    - Lime `#d4ff4f` is `primary` with `onPrimary #101828`. On light surfaces use `#4d7c0f` for lime-family text.
    - Never use lime as `background`/`surface`. Use the soft lime container for selected nav and tab states.
    - Default to the system theme.
12. **Touch and accessibility.** Rely on the M3 48dp minimum, which covers the web's 36–40px exceptions. Add `contentDescription` for every icon button, `semantics` for badges ("N pending"), headings for screen titles, and focus on screen entry.
13. **Loading.** Show the `Scaffold` and navigation immediately, with per-section shimmer. Don't gate the whole screen on hydration-like states.
14. **Existing Capacitor shell.** `sales-app/` (`capacitor.config.ts`: `com.segmiq.sales`, "Segmiq Sales") already reserves that application ID. Coordinate the package name and Play listing with the team before shipping the native app.
