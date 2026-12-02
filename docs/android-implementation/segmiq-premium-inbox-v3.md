# SegmiQ Sales — premium WhatsApp inbox 3.0

Native Jetpack Compose inbox, conversation, lead intelligence, and Sales Copilot. Implemented in `SegmiQ Sales App` on the existing Bearer inbox and Copilot clients. This is not a second messaging backend and not a second AI service.

Screenshots in `docs/android-implementation/screenshots/premium-inbox-v3/` are framebuffer captures from the debug APK on emulator `SolarCare_API_30` (720×1280, three-button navigation). The customer, messages, and Copilot payload are synthetic MockWebServer fixtures. No customer WhatsApp message was sent. Nothing in this document is production-verified.

## Screens

| Screen | What changed |
| --- | --- |
| Inbox directory | Dark Ink surface, official SegmiQ wordmark, compact title, search, refresh, All / Unread / Open / Mine chips. Conversation rows show initials, name, preview, time, WhatsApp mark, assignee, and a lime unread count taken from the server `unread` field. |
| Conversation | Customer name as the title, connection subtitle, call when a phone number exists, overflow menu. Charcoal incoming bubbles and forest outgoing bubbles. Date separators. Sticky composer. Quick actions. Lead Intelligence entry. |
| Lead Intelligence | Conversation-scoped bottom sheet, expanded, with Overview, Activity, and Sales Copilot. All three stay on the open lead id. |
| Sales Copilot | Summary, evidence, work-item review, and a suggested reply that is inserted into the composer as a draft. Approval asks for confirmation and does not send WhatsApp. |

The directory no longer uses a second scaffold title. The conversation route hides the bottom navigation because it is not a tab.

## Components

These live in `app/src/main/kotlin/com/segmiq/sales/features/inbox/InboxScreens.kt`. They use the existing `SegmiQSalesTheme`, Manrope type, and `Ink` / `Lime` / `WarmWhite` / `Muted` / `ForestHighlight` tokens. No second theme was added.

`InboxListHeader`, `InboxFilters`, `ConversationRow`, `InitialsAvatar`, `UnreadBadge`, `ConversationHeader`, `ContextStrip`, `MessageBubble`, `QuickActions`, `IntelligenceBar`, `Composer`, `IntelligenceSheet`, `OverviewPane`, `ActivityPane`, `ActivityLine`, `CopilotPane`, `ChatWallpaper`, `InboxEmpty`, `InboxSkeleton`.

The wordmark and Q mark are `SegmiqBrandLogo` (`segmiq_official_logo_transparent`, `segmiq_official_q_transparent`). Customer photos are not drawn. Avatars are initials. Listing photographs are not invented.

## Existing code kept

- `LiveSalesApi` inbox, lead, note, follow-up, and Copilot methods.
- `InboxViewModel` session, send, and organisation checks, extended with a generation token so a slow response for one lead cannot paint another.
- `describeSend`, `deliveryLabel`, `inboxVisible`, and the Copilot policy in `TaskRules.kt`.
- `FollowUpDateDialog` and `PATCH /api/leads/{id}` for the follow-up date.
- `ScheduleViewingScreen`. The chat passes `buyerName` so the scheduler can prefill the buyer search. The agent is not asked for a buyer-search UUID.
- Keystore session, MFA, and the Bearer client. Unchanged.
- Quick replies stay organisation templates. They are chips that fill the composer. They are not treated as Copilot drafts.

## Backend routes in use

| Route | Use |
| --- | --- |
| `GET /api/inbox/conversations` | Authorised WhatsApp leads. The server returns one list (up to its own cap, historically 500). The app does not invent a page cursor. |
| `GET /api/inbox/conversations/{leadId}/messages?limit=50&before=` | Older messages. `before` is the earliest loaded `createdAt`. |
| `GET /api/inbox/quick-replies` | Template chips. |
| `POST /api/leads/{leadId}/send-message` | Body `{text}`. Retries are 0. |
| `GET /api/leads/{id}` | Inquiry context. A foreign `client_id` is rejected when the session organisation is known. |
| `GET /api/leads/{id}/timeline` | Activity tab. |
| `POST /api/leads/{id}/internal-note` | Note. The success copy says it was not sent on WhatsApp. |
| `PATCH /api/leads/{id}` `{follow_up_date}` | Date only. No time field exists on this contract. |
| `GET /api/sales/copilot/conversations/{leadId}` | Analysis and work items for that lead. |
| `POST /api/sales/copilot/work-items/{itemId}` | `approve`, `dismiss`, `snooze`, `retry`, `complete`. |

There is no websocket client. The directory and the open thread refresh when the screen resumes and already has data. Pull-to-refresh reloads the directory. Returning from a thread does not clear the list.

## Conversation model and send behaviour

Direction comes from the message: `customer` / `inbound` is left, `rep` / `outbound` is right, anything else is a centred system row. Messages are merged by id, earliest text wins, then ordered by `createdAt` and id.

Send is refused when the text is blank, the lead does not match the open thread, a send is already in flight, or `sessionOpen` is false. Success stores the server description and reloads the thread. Success is not shown as Delivered. Failure keeps the draft and shows `Message wasn't sent.` plus the server message, with Retry and Dismiss. The draft is cleared only when the send succeeded and the composer still holds the text that was sent.

`sessionOpen == false` on a WhatsApp thread shows `WhatsApp is disconnected. Reconnect to send messages.`, leaves history visible, and disables Send. There is no control that claims Send will reopen a QR session. Call still uses `ACTION_DIAL` when a number is present.

Statuses rendered from the server are pending, sent, delivered, read, and failed. Other values are omitted. The demo provider id is not treated as a WhatsApp delivery.

## Lead intelligence

Overview shows the recorded summary, requirement tiles from fields the payload actually contains, and the follow-up date when the lead has one. Empty requirements say `No requirements are recorded.`

A qualification line is shown only when the conversation JSON includes `score` and/or `scoreLabel`. The caption is Hot, Warm, or Cold with the note `Inbox qualification from SegmiQ. Not a probability of sale.` If those fields are absent the sheet says `No qualification score is available for this conversation.` There is no percent gauge. The reference 87% figure is not a SegmiQ metric and is not drawn.

Activity is the lead timeline. If the timeline is empty, system and internal messages are listed. If neither exists, the sheet says no activity is recorded. Timestamps use the device zone in the capture test and the organisation zone in the live app.

Facts are labelled by experience: property type for real estate, project for solar, interest otherwise. Blank values are omitted. Real-estate-only actions (Schedule viewing, Find properties) are hidden unless the experience is `REAL_ESTATE` and the access flags allow them.

## Sales Copilot

The sheet loads `GET /api/sales/copilot/conversations/{leadId}`. A response whose `leadId` does not match the open conversation is discarded. Work items whose lead id is set and different are hidden. `Choose` is not offered because it requires a `productId` the phone does not collect. Web-only types (`quotation_draft`, `quotation_choice`, `quotation_missing`, `listing_shortlist`, `appointment`) are not given an Approve button.

Review shows a confirmation that the action updates the suggestion and does not send WhatsApp. The result uses the existing presenter, including `notice` and `simulated`. A 409 tells the agent the item changed on the server. Snooze sends an until-time of 24 hours from now.

A suggested reply is taken only from payload strings `suggestedReply`, `replyText`, or `draftReply`. `Insert into message` writes that text into the composer and closes the sheet. Send stays a separate tap. There is no Ask Sales Copilot field: no conversation-scoped question API is wired, and a local answer would be a fake assistant.

## Security boundaries

- Bearer token stays on SegmiQ hosts. External media URLs are labelled, not downloaded with the token.
- Profile-picture URLs are not rendered.
- Switching leads bumps a generation counter, cancels in-flight work, and clears thread, Copilot, and lead context.
- Drafts are `rememberSaveable` keyed by lead id.
- A Copilot payload for another conversation is rejected in the client and still depends on the server for permission.
- Internal notes are not inserted as outgoing WhatsApp bubbles.
- Transfer to support remains a disabled overflow row: `Transfer to support stays on SegmiQ web. This phone session is not accepted by that route.`
- Tests use synthetic fixtures. The send fixture returns 502. No live customer send runs in the suite.

## Unsupported, on purpose

- Voice notes, camera capture, and salesperson media upload. Attachment opens a short sheet: sending photos and documents is not available from the phone.
- Video call, presence ("Online"), typing, and read receipts that the payload does not carry.
- WhatsApp reconnect from the phone.
- Open-ended Copilot chat.
- Listing photo cards. The context strip uses text fields (summary, type, budget, location, timeframe, stage) when they exist.
- Cursor pagination of the inbox directory.
- Follow-up time of day.
- Solar-specific APIs. Solar conversations keep the shared inbox and Copilot and do not gain viewing or property actions.

## Screenshots

All twenty-two are from the passing `InboxCaptureTest` run on `SolarCare_API_30`.

| File | State |
| --- | --- |
| `inbox-01-all.png` | Directory, two synthetic conversations, unread 2 |
| `inbox-02-unread.png` | Unread chip, Quiet Buyer hidden |
| `inbox-03-search.png` | Search `zzzz-no-match`, empty copy, keyboard |
| `inbox-04-empty.png` | No conversations yet |
| `inbox-05-messages.png` | Incoming and outgoing bubbles. The long customer message is in this frame |
| `inbox-06-long.png` | Same frame as 05. The long message already fills the thread, so a second scroll was not taken |
| `inbox-07-context.png` | Related-inquiry strip |
| `inbox-08-composer.png` | Composer focused, keyboard open, inserted draft |
| `inbox-09-disconnected.png` | Closed WhatsApp session, history kept, Send disabled |
| `inbox-10-failed-send.png` | `Message wasn't sent. Provider session rejected the send.` Draft retained |
| `inbox-11-context-expanded.png` | Expanded inquiry facts |
| `inbox-12-overview.png` | Intelligence overview, requirements, and the no-score sentence together |
| `inbox-13-activity.png` | Timeline event `Inquiry opened` |
| `inbox-14-requirements.png` | Same overview frame. Requirements fit without a separate page |
| `inbox-15-no-score.png` | Same overview frame. The fixture has no score |
| `inbox-16-copilot.png` | Summary, evidence, Approve / Dismiss / Snooze |
| `inbox-17-review.png` | Approve confirmation. Confirm was not submitted in the shot |
| `inbox-18-suggested-reply.png` | Draft text and Insert into message |
| `inbox-19-inserted.png` | Draft in the composer, not sent |
| `inbox-20-quick-actions.png` | Same frame as 19. View lead, Call, Add note, and the start of Follow-up are on the strip. Schedule viewing is reached by scrolling that strip; the test then opens it |
| `inbox-21-viewing.png` | Real `ScheduleViewingScreen`. The synthetic workspace has no estate release pin, so the screen shows `Not enabled yet` |
| `inbox-22-follow-up.png` | Existing follow-up date dialog. Cancelled, not saved |

## Tests

| Check | Result |
| --- | --- |
| `assembleDebug` | Passed. Debug APK packaged |
| `testDebugUnitTest` | Passed. 170 tests, 0 failures, including `InboxPremiumTest` (9) and `CompletionSprintTest` |
| `lintDebug` | Passed. Report at `SegmiQ Sales App/app/build/reports/lint-results-debug.html` |
| `InboxCaptureTest` on `SolarCare_API_30` | Passed. Directory, thread, failed send, closed session, empty directory |
| `connectedDebugAndroidTest` | 26 tests on `SolarCare_API_30`. 23 passed, including all 3 `InboxCaptureTest` cases and `LiveFoundationTest`. 3 failed outside the inbox |

The three instrumented failures are not inbox screens:

- `EstateFormsUiTest.requirementsAndExactOfferReviewStayUsableAcrossSizes` could not find `Property type` after the 150% font step on the demo buyer form.
- `EstateFormsUiTest.confirmedRescheduleRemainsVisibleWhenRefreshFails` could not find `Choose date and time` on the viewing server screen.
- `MobileFirstCaptureTest` could not find a `Choose` control on the gated listing-photo screen. That screen currently only states that uploads are unavailable.

`InboxPremiumTest` checks filters, message side, merge order, that a qualification caption never contains `%` and says it is not a probability of sale, Copilot lead matching, that a `question` payload is not a reply, and that solar quick actions omit viewing and properties.

## Performance

The directory filters and searches the authorised list on the device. Search waits 180ms. The thread uses a `LazyColumn` and only requests older messages when the user asks. Resume refresh runs when data is already loaded, not on the first composition. No frame-time trace was captured. The API 30 emulator stayed responsive through the capture walk. Reduced motion follows the animator duration scale.

## Remaining blockers

- No production login was used. Do not treat the synthetic shots as a live WhatsApp session.
- No realtime channel. New messages appear on resume, pull-to-refresh, or after a send reload.
- Media send and authenticated media preview are not available.
- Reconnect of a closed WhatsApp QR session is not a phone action.
- `Choose` and web-only Copilot actions stay on the web.
- Transfer to support stays on the web.
- The viewing screen opened from chat still obeys the estate release gate. A synthetic org without the pin cannot book.
- Follow-up is a date.
- On a 360dp width the quick-action strip scrolls. The last chips are not all visible at once.
- A long latest message leaves the previous outgoing bubble clipped at the top of the message viewport. That is the list end position, not a second message hidden by a bug.
