# Agent listing pages — mobile matrix

Production accepted means the Android release pin contains the deployed bootstrap revision. The pin covers `dd2e821` through `9cf189c` on `https://www.segmiq.com`, with reads and writes. A signed-in production session has not been exercised in this run. Runtime tested means the synthetic MockWebServer instrumentation on the Android 11 emulator, unless a row says otherwise.

| Feature | UI Built | Backend Connected | Production Accepted | Runtime Tested | Remaining Blocker |
| --- | --- | --- | --- | --- | --- |
| My Property Marketing dashboard | Yes | Summary, links, leads, per-link analytics | Yes, `dd2e821` through `9cf189c` | Synthetic emulator | Signed-in production session not exercised in this run |
| Date presets 7, 30, 90 and custom dates | Yes | Query sent as `preset`, `timeZone`, `from`, `to` | Yes | Unit test for the custom query | Signed-in production session not exercised in this run |
| Summary metrics | Yes | Summary totals | Yes | Synthetic emulator | Signed-in production session not exercised in this run |
| Estimated unique visitors on the summary | Yes, shown as not calculated | Summary returns null | Yes | Synthetic emulator | Summary does not estimate uniques |
| Visit chart | Yes, returned days only | Per-link `series` summed for loaded links | Yes | Synthetic emulator | Summary has no series of its own |
| Conversion funnel | Yes, four server stages | Analytics totals | Yes | Synthetic emulator | Signed-in production session not exercised in this run |
| Traffic source bars | Not drawn | No source-count field | No | Note and insights shown | Analytics JSON has no source counts |
| My Shared Listings, filters and sorts | Yes | List endpoint. Sort is inside the loaded page | Yes | Synthetic emulator | List payload has no per-link metrics. Card counts come from a separate analytics call |
| Empty state and property picker | Yes | Property list through the existing estate API | Yes | Synthetic emulator | Signed-in production session not exercised in this run |
| Market this property on detail and directory | Yes | Reads the existing default link only | Yes | Synthetic emulator | Signed-in production session not exercised in this run |
| Home marketing shortcut | Yes, only when the summary is non-zero | 30-day summary | Yes | Not in the capture test | Hidden until the summary has a real count |
| More menu row | Yes | Opens the workspace | Yes | Not in the capture test | Signed-in production session not exercised in this run |
| Generate and reuse default link | Yes | `POST /listing-shares` | Yes, writes included | Unit test and synthetic emulator | Signed-in production session not exercised in this run |
| Campaign link | Yes | Same POST with `campaignLabel` | Yes, writes included | Unit test and synthetic emulator | Signed-in production session not exercised in this run |
| Copy link | Yes | Server `publicUrl` only | Yes | Unit test for URL rules | Signed-in production session not exercised in this run |
| Android share sheet | Yes | Server URL and caption | Yes | Emulator chooser opened. Send was not completed | WhatsApp delivery is not claimed |
| WhatsApp target | Yes, when the package resolves | Same payload | Yes | Not installed on the capture emulator | WhatsApp delivery is not claimed |
| Public preview | Yes | `ACTION_VIEW` on the allow-listed https URL | Yes | Chrome launched on the emulator | Page render was still loading in the capture. No bearer token is attached |
| QR | Not built | `GET /listing-shares/{shareId}/qr` exists and returns PNG | No | No | Android JSON client does not fetch the PNG. Not a missing route |
| Listing analytics | Yes | Analytics endpoint | Yes | Synthetic emulator | Signed-in production session not exercised in this run |
| Captured enquiries and viewing requests | Yes | Leads endpoint | Yes | Synthetic emulator | Payload has no customer name or phone |
| Open enquiry and inbox | Yes, existing routes | Uses `lead_id` and `operational_owner_id` | Yes | Navigation actions are on the rows. Inbox itself was not re-tested here | Conversation action only when the owner is the signed-in user |
| Revoke | Yes, with confirmation | Revoke endpoint | Yes, writes included | Unit test and synthetic emulator | No reactivate, by design |
| Permission denied | Yes | No request when the pin does not match | Yes | Synthetic emulator | Older estate revisions stay closed on purpose |
| Manager agency counts | Yes, `byAgent` when the role allows | Summary | Yes | Unit test | A manager who does not also sell cannot generate a personal link |
| Agency settings edit | Not built | GET is read. PATCH is manager-only on the web | No | GET only, in the repository | Left on the web for this release |
| Push for new enquiries | Not a new channel | Existing notification rows still open `leadId` | No | Not re-tested | No new push registration |
| Account isolation | Repository is scoped to the workspace | Scope mismatch drops foreign rows | Yes | Unit tests | Signed-in production session not exercised in this run |
