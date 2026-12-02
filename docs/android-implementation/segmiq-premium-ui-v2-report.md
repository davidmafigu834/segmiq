# SegmiQ Sales — premium UI 2.0

Device for this pass: **SolarCare_API_30**, `emulator-5554`, `ro.build.version.release` = **11** (SDK 30). Screenshots below were pulled from that emulator’s `Download/segmiq-premium-ui` folder. They are instrumented captures of the running app, not mockups.

Host copies: `docs/android-implementation/premium-ui-v2-android11/`.

## What changed

Live real-estate UI in `LiveSalesApp` / `EstateServerScreen`, not the demo-only catalogue.

- **Home.** Full-bleed `estate_home_feature` under the status bar, official wordmark (content description `SegmiQ Sales`), greeting, organisation, date, “Your property day”, and Review inquiries when leads are allowed. The photograph fades into the page colour at the bottom edge. Quick actions are a compact two-column grid with lime icons. Metrics stay on the existing lazy index so the shell test still finds them. Viewing counts come only from a successful `viewings` response.
- **Directories and detail.** Charcoal cards in dark theme instead of one forest rectangle. Property cards lead with price, then address, suburb, status, and facts. Missing photographs say “Photograph not available”. Buyer detail uses an initials avatar, Buy/Rent, and a facts grid. Private phone stays “Not returned for your account.”
- **Matching.** Cards say “Strong match”. Scoring is explained in “How matching works”: rules points are not a probability.
- **Schedule viewing.** UUID and offset fields are gone. The form uses searchable buyer and property lists and a date/time dialog when the release gate is open. The Android 11 fixture still shows the existing gate (“Viewing scheduling is not enabled for this Android release”), so the picker is not on that capture.
- **Tasks.** On Today, overdue work is listed under “Overdue” instead of being hidden behind a large empty card. The captured tasks screen is the visual-review fixture, which has items due today, so that overdue branch is not in the screenshot set.
- **Recorder, dialer, inbox, More.** Recorder shows a live idle baseline, not a fake waveform, and does not claim upload or transcription. Dialer still uses `ACTION_DIAL`. Copilot stays inside the thread and uses the Q mark with content description `Sales Copilot`. More and settings show the workspace timezone and currency; revision, host, and rollout sit under technical details.

Theme surface in dark mode is charcoal `#141816`. Light mode stays warm ivory. Type is Manrope, sizes in sp.

## Comparison

| Screen | Previous problem | Android 11 capture |
|---|---|---|
| Home | Flat hero card, white text washed out where the photo faded to ivory | `40-agent-home-synthetic-api-android11.png` — greeting and “0 open actions…” readable on a dark scrim, then a fade into the page |
| Properties | Repeated green rectangles; search placeholder wrapped into a narrow column beside the filter icons | `41-api-properties-android11.png` — full-width “Search properties”, wrapping status chips, “Photograph not available”, price `USD 175,000.5` |
| Buyer detail | One large green block; budgets shown as “Currency not configured” or a dash | `44-api-buyer-detail (5).png` — avatar, Buy, `USD 150,000 – USD 200,000`, redacted phone |
| Viewing scheduler | Salesperson typed a UUID and a timezone offset | `mf-07-schedule-viewing (8).png` — title and Harare zone from that fixture; booking form hidden by the release gate |
| Tasks | “Nothing due today” covered overdue work | `23-tasks-light-360dp (6).png` — visual-review follow-ups with a task due today. Overdue-first layout is in `LiveTaskScreens.kt` and was not separately captured |

Also inspected on this emulator: matched buyers (`mf-06-matched-buyers (8).png`), dialer (`p7-01-dialer (4).png`), recorder ready (`p7-07-recorder-ready (4).png`), copilot sheet (`mf-11-conversation-copilot (4).png`), buyers directory (`43-api-buyers (5).png`), 393dp properties (`27-properties-393dp (5).png`), 200% property action (`30-property-font200-action (5).png`).

## Components and assets

Reused: `SegmiqSearchField` (now submits on the keyboard Search key), `SegmiqMenuRow`, `SegmiqEmptyState`, `FilterChips`, `EstateFactRows`, `zoneCaption`, `budgetLabel` / `money`.

Decorative photography is the existing bundled `estate_*.jpg` set. Listing cards do not invent a photograph when the server has none.

**Manrope** variable font: `app/src/main/res/font/manrope.ttf`, from the Google Fonts OFL file `ofl/manrope/Manrope[wght].ttf`. Weights registered: Normal, Medium, SemiBold, Bold. SIL Open Font License.

## Navigation and data rules kept

Auth, MFA, Keystore session, organisation selection, General/Solar isolation, estate access gates, and idempotent viewing booking were not rewritten. Dialer still hands the number to the system phone app. Recorder copy still says audio stays on the phone. Match scores are not described as a probability. Inverted budgets are labelled “Budget needs a correction” and are not swapped. Currency and timezone are read from the workspace: a blank currency stays “Not set for your organisation”; the zone caption shows the configured id (New York when the org is `America/New_York`, Harare when the fixture is `Africa/Harare`).

## Accessibility and layout

Checked from the Android 11 suite captures already on the device: 360dp light home and properties, 393dp properties, 412dp buyer, 200% font on the property action and primary navigation, dark 360dp properties, keyboard captures from the same suite (`32-login-keyboard`, `33-thread-keyboard`). Edge-to-edge home uses `contentWindowInsets = 0` only on the cinematic home; the hero applies status-bar padding.

The properties search bug (placeholder broken into a ~40dp column because the field was squeezed under Material’s 280dp minimum) is fixed by giving the field the full content width and moving Filters, Search, and Refresh onto the next row. Status chips wrap instead of clipping “Under offer”.

## Tests

All of these ran on SolarCare_API_30 / Android 11 unless noted.

| Command | Result |
|---|---|
| `connectedDebugAndroidTest` (full) | 23 tests, 22 passed, 1 failed: `MobileFirstCaptureTest` could not find content description `Sales Copilot` |
| `MobileFirstCaptureTest` after the Q button semantics fix | Passed |
| `RealEstateShellTest` after the home scrim change | Passed |
| `EstateServerUiTest` after the properties search layout change | 2 passed |
| `lintDebug` | Passed earlier in this work (no lint errors). Not re-run after the search-row edit |
| `testDebugUnitTest` including `BudgetLabelTest` | Passed earlier in this work. Not re-run after the search-row edit |

The full 23-test connected suite was not repeated as one job after the scrim and search fixes. `RealEstateShellTest` and `EstateServerUiTest` cover those two edits.

## Backend config, not an Android hardcode

Owner screens that show `America/New_York`, currency not configured, rollout `NOT_ATTESTED`, and raw revision hashes are the workspace payload. The app now prints a readable zone caption and moves host, revision, and rollout into technical details. It does not substitute Africa/Harare or USD.

## Remaining defects

- Schedule viewing on this fixture is still the release-gate empty state, so the buyer/property pickers were not captured here.
- Tasks overdue-first layout has no new instrumented screenshot; the tasks capture is the visual-review list with work due today.
- Synthetic property price renders as `USD 175,000.5` when the fixture amount has a fractional unit.
- Demo visual-review properties still show the labelled fictional gallery. Live API cards do not.
- Light theme is still the system default on this emulator, so most captures are ivory rather than charcoal. Dark properties was captured (`24-properties-dark-360dp (6).png`).
- Home quick actions on the restricted shell capture show only Add Buyer and Add Property, which matches that workspace’s permissions.
