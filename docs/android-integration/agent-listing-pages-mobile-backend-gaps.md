# Agent listing pages — verified mobile gaps

These are fields and behaviours checked against the listing-share JSON the Android client parses. They are not guesses about routes that were never called. Routes that exist and are simply unused by Android are listed at the end and are not gaps.

## Analytics has no source counts

`GET /listing-shares/{shareId}/analytics` returns totals, a sparse human-visit `series`, `insights` and `outcomeNote`. It does not return a map of visits by source. Android therefore does not draw source bars or percentages. A sentence inside `insights` may name a leading source. That sentence is shown as a server note. Opening the Android share sheet is not sent as a visit.

## Summary does not estimate unique visitors and has no series

`GET /listing-shares/summary` returns `uniqueVisitors: null` and no daily series. Android shows an em dash and "Not calculated in this summary." The dashboard chart is the sum of the series on the links loaded in that response, and the screen says it is not the summary total.

## List rows have no metrics and no caption

`GET /listing-shares` rows include status, the public URL and a listing snapshot (`hasAuthorisedPhoto`, not a signed image URL). They do not include visit counts or the share caption. Card counts are a second analytics request per visible link. The caption is present on the create response only, so a link opened later is shared without that caption.

## Attributed leads have no customer identity

`GET /listing-shares/leads` rows are `id`, `lead_id`, `share_id`, `listing_id`, `marketing_agent_id`, `operational_owner_id`, `kind` and `created_at`. There is no name, phone or message. Android does not invent one and does not load the CRM record just to fill the marketing row. Opening the lead uses the existing lead screen, which applies its own access check.

## No activity feed and no aggregation time

The mobile payloads do not include events such as "link created" or "link revoked", and they do not include an aggregation timestamp. The activity list is the attributed-lead rows only. The analytics screen says the response did not include an aggregation time. It does not say the figures are live.

## Day buckets stay on the boundary the server returns

The client sends the organisation timezone (`Africa/Harare` on the synthetic fixture, and the workspace zone in production). The response `dayBoundary` observed from the service is `UTC`. Android prints that value and does not relabel the days as organisation-local.

## Not gaps

- `GET /listing-shares/{shareId}/qr` returns a PNG. Android does not download it because the HTTP client is JSON. That is an app limitation.
- `PATCH /listing-pages/settings` is the manager settings write. Android reads settings with GET and does not edit them. Editing stays on the web for this release.
- Revoke does not offer reactivate. The default-link unique index keeps the revoked row, and a later POST returns that row. Hiding Reactivate matches that behaviour.
