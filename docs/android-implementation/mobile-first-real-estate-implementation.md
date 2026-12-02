# Mobile-first Real Estate implementation

Native SegmiQ Sales Android workflows for buyer creation, listing creation, photographs, matched buyers, viewings, introductions, inquiry links, and conversation-scoped Sales Copilot.

Production writes stay closed. `EstateAccess.acceptedEstateReleases` is unchanged: origin `https://www.segmiq.com:443`, revision `7e743eb43fd2995636c8b2f7133d606a1d2c3cb6`, salesperson reads only, empty writes, `privateImageHost` null. A documented backend contract is not treated as a deployed or accepted operation.

## Files changed

New:

- `SegmiQ Sales App/app/src/main/kotlin/com/segmiq/sales/core/estate/EstateMobileContracts.kt`
- `SegmiQ Sales App/app/src/main/kotlin/com/segmiq/sales/features/realestate/EstateCaptureScreens.kt`
- `SegmiQ Sales App/app/src/test/kotlin/com/segmiq/sales/realestate/EstateMobileWorkflowTest.kt`
- `SegmiQ Sales App/app/src/androidTest/kotlin/com/segmiq/sales/MobileFirstCaptureTest.kt`

Updated for these workflows:

- `EstateDtos.kt`, `EstateRepository.kt`
- `EstateServerScreens.kt`, `EstateWriteForms.kt`, `EstateLiveWorkspaces.kt`, `RealEstateHome.kt`
- `LiveSalesApp.kt`, `LiveWorkspace.kt`, `BootstrapTest.kt`
- `LiveDtos.kt`, `LiveSalesApi.kt`, `TaskRules.kt`, `SegmiqHttp.kt`
- `InboxScreens.kt`, `InboxViewModel.kt`
- `RealEstateShellTest.kt`

## Native features

- Real Estate Home opens with a compact Quick Actions grid: Add Buyer, Add Property, Schedule Viewing, Add Inquiry, Record Meeting, Call Customer. The decorative day card sits below the grid. Sales Copilot is no longer a Real Estate Home or Real Estate More destination. General and Solar navigation still include it.
- Add Buyer is a two-step form for `POST /api/clients/{clientId}/buyer-searches`. A 409 duplicate lists the returned contacts. The agent can select one or explicitly confirm a new contact. Nothing is merged automatically. Success opens the returned search id and offers matching properties for that search.
- Add Property posts to `POST /api/clients/{clientId}/listings`. The address is the heading. There is no title, listing currency, or features field. Save Draft sends `approval_status: draft`. Submit for Approval omits `approval_status` so the server applies the role rule. The result shows the returned approval status. Matched buyers are offered only when the returned listing is `approved` and `available`.
- Photographs use the system photo picker and an optional camera preview. The client checks signatures, converts an incompatible bitmap to JPEG, caps the file at 20 MiB and the set at 50, lets the agent mark a cover and move a photo earlier or later, and retries with a stable idempotency id. Upload uses `POST /api/clients/{clientId}/listings/{listingId}/images` as multipart. If `imageHost()` is null, no request is made.
- Property detail loads `GET /api/clients/{clientId}/matching?listingId=`. Cards show strength, labelled rules points, reasons, relationship, and introduction status. Name and phone render only for `open_buyer` or `view_introduced_contact`. Another agent's buyer stays redacted. The app does not fetch that private buyer search.
- Schedule Viewing is reachable from Home, property detail, buyer detail, the calendar, and an authorised match. It posts `buyer-sales/actions` with action `viewing`, an offset-aware future time, `confirmationStatus: awaiting_confirmation`, and a stable `Idempotency-Key`. A 409 conflict asks for an explicit overlap confirmation before a second submit. `customerNotification: NOT_REQUESTED` is shown as no customer notification. A private search the agent does not own is not booked from the match card; the introduction path stays in place. Reschedule and outcome remain on the viewing record through the existing actions.
- Introductions use the existing list, detail, `introduction`, and `review_introduction` actions. The request sheet stays visible when writes are gated and does not submit. Approval and decline still require a server decision, a decline reason, and no customer WhatsApp.
- Inquiry detail reads `GET /api/clients/{clientId}/leads/{leadId}/real-estate` and opens the returned buyer search, listing, and viewing ids. Offer status is shown as text when no offer id is supplied. Linking uses `link_enquiry` and does not guess an id from a name or phone.
- The WhatsApp thread keeps the existing SegmiQ inbox. A Copilot control beside the composer loads `GET /api/sales/copilot/conversations/{leadId}` for that thread only. A mismatched `conversation.leadId` is discarded. Approve, dismiss, snooze, retry, complete, and choose call the existing work-item action. Suggested replies stay drafts. A simulated response is described as simulated. No WhatsApp send is triggered by Copilot.

Gated forms stay on screen for review. Submit does not call the repository. People see sentences such as "Buyer creation is not enabled for this Android release." Permission failures are not retried as server errors. Revision and acceptance details stay in `EstateAccess`, not in those sentences.

## DTO and transport contracts

- `BuyerCreatedDto`, `BuyerDuplicateDto`, `ListingBuyerMatchDto`, `ListingMatchesDto`
- `PhotoUploadDto` and multipart body helper
- `InquiryWorkspaceDto` with `buyerSearchId`, `linkedListing`, `viewings`, and `offerStatus`
- `CopilotConversationDto` with `sendsCustomerMessage`, `suggestedResponsesAreDrafts`, `customerDelivery`, and `simulated`
- `ListingCreatedDto.listing` is a `ListingDto`, so `approval_status` is readable
- `SegmiqHttp.request` accepts an optional raw body for multipart
- `CopilotAction` includes `retry` and `choose`

## Verification

Synthetic only. No production buyer, listing, photograph, match, introduction, viewing, or WhatsApp message was created.

| Check | Result |
|---|---|
| `testDebugUnitTest` | 152 tests, 0 failures, 0 errors |
| `lintDebug` | Passed with `assembleDebug` |
| `assembleDebug` | Passed. Debug APK rebuilt |
| `connectedDebugAndroidTest` on Android 11 (`SolarCare_API_30`) | 23 tests. 20 passed. 3 failed, then the causes were fixed and those classes were rerun |

The three connected failures were local regressions:

- Property detail called listing-to-buyer matching for synthetic ids such as `nav-property`. `UUID.fromString` threw and the screen crashed. The load now treats an invalid id as no match list.
- The shell test waited for the dashboard count `7` in the first viewport. Quick Actions sit above that count, so the test scrolls to it and back.
- After those fixes, `RealEstateShellTest`, `EstateServerUiTest`, and `MobileFirstCaptureTest` passed on the Android 11 emulator. The other 20 connected tests were not repeated after the fix.

`EstateMobileWorkflowTest` covers buyer creation with the gate closed (zero requests), the documented buyer body, duplicate 409 parsing, draft versus omitted approval, multipart upload and the closed image host, other-agent redaction, viewing confirmation and `NOT_REQUESTED`, introduction action body, listing-match redaction, conversation-scoped Copilot, and Solar still keeping Copilot while Real Estate does not. Existing contract tests still cover overlap confirmation, introduction self-approval, stale decisions, and private-image host denial.

## Screenshots

Captured on the Android 11 emulator. The forms are the gated release state. Matched buyers, the introduction review, the thread, and Copilot use a synthetic server, not production.

| Screen | File |
|---|---|
| Home Quick Actions | `docs/android-implementation/mobile-first-screenshots/home-quick-actions.png` |
| Add Buyer, blocked | `docs/android-implementation/mobile-first-screenshots/add-buyer.png` |
| Add Property, blocked | `docs/android-implementation/mobile-first-screenshots/add-property.png` |
| Photographs, blocked | `docs/android-implementation/mobile-first-screenshots/photographs.png` |
| System photo picker | `docs/android-implementation/mobile-first-screenshots/photo-picker.png` |
| Property detail matched buyers | `docs/android-implementation/mobile-first-screenshots/matched-buyers.png` |
| Schedule viewing, blocked | `docs/android-implementation/mobile-first-screenshots/schedule-viewing.png` |
| Introduction request, blocked | `docs/android-implementation/mobile-first-screenshots/introduction-request.png` |
| Introduction review | `docs/android-implementation/mobile-first-screenshots/introduction-review.png` |
| WhatsApp thread | `docs/android-implementation/mobile-first-screenshots/whatsapp-thread.png` |
| Conversation Copilot | `docs/android-implementation/mobile-first-screenshots/conversation-copilot.png` |

The blocked production state is the Add Buyer screen: "Buyer creation is not enabled for this Android release." The same gate is visible on Add Property, photographs, viewing, and the introduction sheet. The capture made zero non-GET requests.

## Production activation

Not accepted.

- Read pin remains `7e743eb43fd2995636c8b2f7133d606a1d2c3cb6`.
- Writes remain empty.
- `privateImageHost` remains null, so photograph upload does not leave the phone.
- `deployedVerification` remains `NOT_ATTESTED` in the app's release record.

When a deployment is independently verified, activation is an `EstateAccess` acceptance entry for that exact origin, revision, role, and operation. The typed clients, forms, and gates are already in place.

## Remaining deployment dependencies

- Authorised deploy of the mobile-first backend, then a bootstrap revision from that deployment. Do not copy the old read pin onto a newer SHA.
- Isolated salesperson and manager checks for buyer create, listing create, approval behaviour, introductions, owned-search viewings, and inquiry linking.
- Private listing bucket, host, and expiry acceptance before `privateListingImageDelivery` can be true.
- No public-bucket fallback.
