# SegmiQ Sales — premium real estate forms v3

Android implementation of the property detail and listing-creation redesign, plus the shared form language used by buyer, viewing, introduction, and offer flows.

This is a Jetpack Compose change in the existing Sales app. It does not change authentication, MFA, the keystore, organisation scope, `EstateAccess`, buyer redaction, introduction permissions, release revision acceptance, document storage acceptance, or financial guards.

## What was upgraded

| Screen | What changed |
| --- | --- |
| Property details | Forest hero with address as the heading, suburb, availability, approval, transaction, category, organisation currency, beds, baths, size, description, and share of the address text. Sticky **Schedule viewing** when booking is allowed. |
| Matched buyers | Strength, reasons, relationship, and introduction status in plain language. Another agent's buyer stays redacted. **Request introduction** only when that card allows it. **How matching works** says the score is rules, not a probability. |
| Compliance | A real section on the property. It shows the access message or an honest “not loaded” state. No checklist, percentage, or verified row is invented. |
| Add property | Four steps: Essentials, Details, Photos, Review. Labels replace enum names. Amenities are written into the description for review. Photos are staged on the phone and uploaded only after the listing exists and private-image write is accepted. |
| Edit property | Same field language as create, in the existing listing sheet, with an unsaved-changes confirmation. |
| Add buyer | Customer, then requirements. No contact UUID field. Duplicate-phone confirmation is unchanged. |
| Schedule viewing | Buyer and property search, organisation timezone, date and time. Preselected context is shown as chips. No buyer-search or listing ID fields. |
| Viewing outcome, introductions, offers | Readable labels. Sheets name the property and buyer instead of raw ids. Decline still requires a reason when the decision is a decline. |
| Inquiry link | Owned buyer is chosen from search results, not typed as an id. |
| Recorder | Property search when listings are already loaded. |

Real-estate experience screens use the dark SegmiQ theme (near-black ground, forest panels, lime for the selected or primary action). General and Solar stay on the system theme.

## Components

Shared pieces live in `EstatePremium.kt` and copy rules in `EstateFormCopy.kt`.

Reused or added:

- `SegmiqStepProgress`, `WizardHeader`
- `SegmiqChoiceChips`, `SegmiqMultiChips`, `SegmiqCountStepper`
- `SegmiqFormSection`, `SegmiqStickyActionBar`, `SegmiqReviewLines`
- `ForestPanel`, `PropertyPriceLine`, `PropertyAttribute`
- `ComplianceDocumentsCard`
- `StagedPhotoThumb` / `MemoryPhotoThumb` with an honest stage label: Selected, Queued, Uploading, Uploaded, Failed

Existing `EstateEntry`, sheets, and `EstateAccess` gates were kept.

## Navigation

Property and buyer record titles in the live shell are **Property details** and **Buyer details**. The directory titles stay **Properties** and **Buyers**. There is no favourite control, because there is no persistence contract for it. Share sends the address text. It does not invent a public listing URL.

## API compatibility

- Listing heading remains the address. There is no separate title field.
- Currency comes from the organisation configuration. A missing currency is stated. It is not printed as “Currency not configured” glued to the amount, and it is not hardcoded to USD or ZAR. The USD figures in the screenshots below exist only because the synthetic fixture sets the organisation currency to USD.
- Transaction types and categories are the existing enums. `residential_stand` is shown as **Residential stand**. `new_development` is shown as **New development**.
- Create listing is still not idempotent. A failed create is not retried automatically.
- Photo upload remains `POST /api/clients/{clientId}/listings/{listingId}/images`, after a listing id exists, and only when an image host is accepted. Limit stays 50 photos and 20 MiB. JPEG, PNG, WebP, and AVIF. A selected file is not labelled uploaded.
- Amenities are not a new database column. Chosen phrases are appended under “Features to mention:” inside the description.
- Buyer features, duplicate-phone 409 handling, and budget min/max checks are unchanged. A minimum above the maximum is rejected, not swapped.
- Offers, transactions, compliance mutations, calendar writes, and private photos stay closed unless that release already accepts them.
- A salesperson still cannot approve their own listing. **Save draft** sends approval `draft`. **Submit for approval** sends a null approval status for server review. **Publish** is not offered.

## Media

Authorised listing photos still come from the private image client. With no image host, the hero shows **No photograph** in the same frame. Decorative architecture from the design references is not used as a listing photo. Staged create-flow files sit in app cache under `listing-drafts/` until upload is accepted.

## Compliance

`COMPLIANCE` has no property-level document projection in the Android repository. The section therefore does not show seller ID, mandate, or municipal rows, and it does not show a completion fraction. When access is missing, the card repeats that reason. When access exists but there is still no checklist, the card says documents stay with the listing, owner, or transaction in the web workspace and that nothing on the phone is marked verified.

## Permissions

Buttons follow `permittedActions` and `EstateAccess.reason`. Request introduction is per matched buyer. Schedule viewing is hidden from the sticky bar when booking is not accepted, and the screen explains why. Another agent's phone number is not rendered.

## Accessibility notes from this pass

- Choice chips are two per row, so they do not overlap fields.
- Step labels sit under the circles, not through the connectors.
- Sticky bars use navigation-bar and IME padding.
- Wizard and buyer forms scroll, with the primary action outside the scroll.
- Large-font property heroes stack the photo above the facts (`fontScale >= 1.3`).
- This pass did not complete a separate 360 / 393 / 412 dp or 150% / 200% instrumented run of the new wizard. The capture device is a 720×1280 Android 11 emulator (about 360 dp wide).

## Screenshots

All `v3-*` files are emulator captures from `PremiumFormsCaptureTest` on AVD `SolarCare_API_30` (Android 11). The fixture is MockWebServer. The banner reads **SYNTHETIC FIXTURE · NOT A LIVE LISTING**. None of them are live organisation reads, and none of them are design mockups.

Folder: `docs/android-implementation/screenshots/premium-forms-v3/`

| File | Screen |
| --- | --- |
| `v3-01-property-detail.png` | Property details, top |
| `v3-02-matched-buyers.png` | Matched buyers |
| `v3-03-compliance.png` | Compliance section |
| `v3-05-add-essentials.png` | Add property, Essentials |
| `v3-06-add-details.png` | Add property, Details |
| `v3-07-add-photos.png` | Add property, Photos |
| `v3-08-add-review.png` | Add property, Review |
| `v3-09-edit-property.png` | Edit property sheet, when the sheet is on screen |
| `v3-10-add-buyer.png` | Add buyer, Customer |
| `v3-11-add-buyer-requirements.png` | Add buyer, Requirements |
| `v3-14-schedule-viewing.png` | Schedule viewing |
| `v3-28-form-keyboard.png` | Add property with the keyboard open |

Not captured in this run: full-screen gallery, edit requirements, reschedule, viewing outcome, introduction request, introduction review, offer creation, offer detail, transaction detail, add inquiry, follow-up, call review, recorder setup, and the copilot sheet. Those flows keep their existing gates. They were not given fake data for a screenshot.

### Previous versus updated

Previous property detail (`premium-ui-v2-android11/42-api-property-detail (5).png`, also synthetic): a light page, a pale photo placeholder, and separate fact tiles.

Updated (`v3-01-property-detail.png`, synthetic): dark ground, forest hero, address, status, approval, sale/apartment, price, beds, baths, size, description, and **Schedule viewing**.

Previous add property (`mobile-first-screenshots/add-property.png`): one long form, raw values such as `residential_stand`, and a disabled release notice.

Updated (`v3-05` through `v3-08`, synthetic): stepped Essentials, Details, Photos, and Review, with **Residential stand**, **Save draft**, and **Submit for approval**.

Buyer detail, the older schedule-viewing ID form, and the older introduction sheet were not re-captured side by side in this run. The new schedule-viewing capture (`v3-14`) shows **Select buyer**, **Select property**, the Harare zone, and **Confirm viewing**, with the opened records already chosen.

## Tests

- `:app:testDebugUnitTest` — passed, including `EstatePremiumCopyTest` (labels, amenity text, wizard readiness, photo stages, compliance copy).
- `:app:connectedDebugAndroidTest` filtered to `PremiumFormsCaptureTest` — passed on Android 11. That filter does not run the rest of the instrumentation suite.
- `:app:lintDebug` — passed (no failing issues).
- `:app:assembleDebug` — the capture run packages a debug APK. That package succeeded.

## Remaining blockers

- Private listing photos stay gated until an image host is accepted. The hero placeholder is intentional.
- Property compliance documents are not available as a mobile checklist. The card must stay honest until that contract exists.
- Agent listing pages, share links, and view analytics are not shown. That backend is not available.
- Offers, transactions, and compliance writes stay on their existing release gates.
- The full instrumentation suite, a second API level, and large-text captures of every wizard step were not completed in this pass.
- The edit form is a full-screen dialog so a tap cannot dismiss it before the agent can read it. Close, and the unsaved-changes confirmation, are still there. `v3-09` shows the populated address, suburb, price, and room steppers.
