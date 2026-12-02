# Inbox feature completion matrix

Evidence is the debug build on emulator `SolarCare_API_30` and JVM unit tests. Customer rows are synthetic. **Production Verified is No for every row.** A passing emulator fixture is not a live WhatsApp send.

| Feature | Before | After | Native UI | Backend Connected | Runtime Tested | Production Verified | Remaining Blocker |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Inbox directory | Plain list, repeated headings, raw status | Dark conversation rows, wordmark, lime unread | Yes | Yes, `GET /api/inbox/conversations` | Yes, `inbox-01-all.png` and unit filters | No | Server returns one list, no cursor |
| Unread filter and count | Weak distinction | Chip count is conversations with `unread > 0`. Row badge is the server count | Yes | Yes, uses `unread` | Yes, `inbox-02-unread.png`. Fixture unread is 2. Chip shows 1 conversation | No | None for the authorised list |
| Open and Mine filters | Not a compact chip row | Client filter on the loaded authorised rows | Yes | Partial. No dedicated query params. Mine uses assignee id | Yes, unit tests. Chips visible on the directory shots | No | Open hides `OPEN` and shows `RESOLVED` only |
| Search | Limited | Debounced field, clear, empty copy, keyboard | Yes | Searches only rows already returned for this user | Yes, `inbox-03-search.png` | No | Does not query a server search endpoint |
| Empty directory | Large explanatory card | Short empty state | Yes | Yes | Yes, `inbox-04-empty.png` | No | None |
| Conversation header | Generic title | Customer name, connection, call, overflow | Yes | Name and phone from the conversation and lead | Yes, `inbox-05-messages.png` | No | No presence. No video call |
| Message bubbles and order | Basic | Incoming left, outgoing right, date separators | Yes | Direction and `createdAt` from messages API | Yes, capture plus `InboxPremiumTest` | No | Previous bubble clips at the top when the latest message is tall |
| Composer, draft, send | Basic field | Sticky composer, pending guard, draft kept on failure | Yes | `POST /api/leads/{id}/send-message` | Yes, failure shot and draft assertion. Send fixture is HTTP 502 | No | Do not treat API success as delivery |
| Delivery status | Easy to over-claim | pending / sent / delivered / read / failed only when the payload says so | Yes | Status field | Yes, fixture status `sent` shows Sent. `Delivered` asserted absent | No | Provider must confirm later states |
| WhatsApp disconnected | Large blocking copy | Compact banner, history kept, Send disabled, draft kept | Yes | `sessionOpen` and `isWhatsApp` | Yes, `inbox-09-disconnected.png` | No | No phone reconnect route |
| Failed send | Easy to miss | Banner on the thread: message wasn't sent, Retry, Dismiss | Yes | Server error text | Yes, `inbox-10-failed-send.png` | No | None for text |
| Attachments out | Unclear | Honest unavailable sheet | Yes | No salesperson media-send contract | Dialog copy is in the app. Not a dedicated shot | No | Authorised upload contract |
| Attachments in | Easy to ignore | Label only. Token is not sent to external hosts | Yes | URL or mime when present | Unit and UI path. Fixture has no media | No | Authenticated preview |
| Inquiry context strip | Absent or oversized | Compact, expandable, text facts only | Yes | Conversation fields and lead | Yes, `inbox-07` and `inbox-11` | No | No listing photo in the message contract |
| Quick actions | Scattered | Horizontal strip. Viewing and properties only for real estate when allowed | Yes | Navigation into existing screens | Yes, strip on the thread. Viewing shot opens the real scheduler | No | On 360dp the last chips scroll off-screen |
| Schedule viewing from chat | Not from the thread | Opens `ScheduleViewingScreen` with buyer name | Yes | Existing viewing APIs, still behind the release pin | Yes, `inbox-21-viewing.png` shows `Not enabled yet` on the synthetic org | No | Estate release pin and a real buyer the agent manages |
| Follow-up from chat | Separate task flow | Existing date dialog, current lead | Yes | `PATCH /api/leads/{id}` date | Yes, `inbox-22-follow-up.png`. Dialog was cancelled | No | Date only, no time |
| Notes | Existing | Overflow and quick action. Copy says it is not a WhatsApp message | Yes | `POST /api/leads/{id}/internal-note` | Not submitted in the capture. API client unchanged | No | None for the existing note API |
| Lead Intelligence | Easy to leave the chat | Sheet on the open lead: Overview, Activity, Copilot | Yes | Lead, timeline, Copilot | Yes, shots 12–18 | No | None for the scoped sheet |
| Requirements | Easy to invent | Tiles only for present fields | Yes | Conversation and lead fields | Yes, on the overview shot. Redaction covered by unit tests | No | Private buyer fields stay subject to the lead API |
| Lead score | Risk of a fake percent | Omitted unless `score` or `scoreLabel` exists. Never a sale probability | Yes | Inbox qualification fields when present | Yes, no-score sentence on the overview. Unit test forbids `%` | No | Do not relabel rules points as conversion odds |
| Activity | Thin | Timeline, else system messages, else an empty sentence | Yes | `GET /api/leads/{id}/timeline` | Yes, `inbox-13-activity.png` | No | Empty space when only one event exists |
| Copilot analysis | Separate from the thread | Same lead, summary, evidence, freshness | Yes | `GET /api/sales/copilot/conversations/{leadId}` | Yes, `inbox-16-copilot.png`. Mismatched id rejected in unit tests | No | No open-ended question API |
| Work-item review | Easy to confuse with sending | Confirm dialog. Approve does not send WhatsApp | Yes | `POST /api/sales/copilot/work-items/{id}` | Yes, dialog captured. Confirm was not posted in the shot | No | `Choose` and web-only types stay off the phone. 409 handling is in the client |
| Suggested reply | Risk of auto-send | Insert into composer only | Yes | Payload `suggestedReply`, `replyText`, or `draftReply` | Yes, `inbox-18` and `inbox-19`. Send is a later tap | No | Most work items have no reply string. Quick replies are templates, not Copilot |
| Transfer to support | Tempting to call the web route | Disabled row. Phone session is not accepted | Yes | No | Text asserted in `InboxCaptureTest` | No | Needs a Bearer-compatible route |
| Realtime | None | Resume and pull-to-refresh | Yes | No websocket | Not a live push test | No | No authenticated realtime contract |
| General and Solar isolation | Shared inbox | Viewing and property actions hidden outside real estate | Yes | Experience from bootstrap | Unit test for solar actions. Capture walk is real estate | No | Do not invent Solar APIs |
| Session isolation | Existing | Generation token, lead id checks, drafts keyed by lead | Yes | Bearer and organisation id | Unit tests for foreign Copilot and lead rejection | No | Confirm on a real account switch |
