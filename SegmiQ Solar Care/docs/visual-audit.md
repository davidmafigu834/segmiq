# Visual audit · 29 October 2026

## Reference direction

The supplied twelve-screen image uses cinematic solar-home imagery, dense but legible energy summaries, consistent green/orange/blue energy colours, illustrated power flow, bright customer-service panels and five primary destinations (Home, Energy, Payments, Support, More). Native layouts will follow that direction without importing phone-screen crops.

## Existing implementation

- Home: no photography, large metric type, repeated full-width cards; 340 dp pair threshold turns almost every pair into a long vertical list on a 360 dp phone.
- Energy/consumption: static line chart, non-interactive points, manually repeated progress bars; consumption incorrectly uses blue rather than orange. Period summaries are explicitly demo calculations.
- Flow: a vertical text stack rather than a meaningful spatial diagram.
- Battery: basic arc with no visual battery object or history emphasis.
- Savings: honest disclosed assumptions, but presentation is mostly text.
- Health/installation: repeated text rows, generic checks, no equipment illustration or photographic identity.
- Payments/documents: useful filters and dialogs, but weak summary hierarchy and no visual distinction from telemetry.
- Support/maintenance: functional session forms without a human/support visual introduction.
- Notifications/profile: repeated cards and flat settings without meaningful grouping.
- Opening experience: oversized bolt glyph and text-only pages, excessive scroll before actions; no actual logo asset.
- Navigation: Home/Energy/System/Care/Profile differs from approved Home/Energy/Payments/Support/More. Some icons are arbitrary (star/menu/info/shopping cart).
- Theme: incomplete Material semantic palette leaves purple selected-navigation defaults. Typography reaches 56 sp and page padding is 24 dp.
- Assets/dependencies: only a placeholder solar vector exists. No photos, standalone logo, fonts or image-loading library.
- Motion: only platform spinners/progress exist; no designed chart, flow or entrance motion.
- Insets: activity uses dark edge-to-edge bars. Main content and auth scroll containers need careful IME/Scaffold handling, compact sizing and font-scale verification.

## Preserve

Keep domain models, ViewModel, repositories, tenant scoping, demo/production separation, service contracts, preferences, validation, filters and local-only support/booking behavior. Do not fabricate vendor models, monitoring, appliance usage, health or savings claims.

## Asset plan

Original generated illustrative home/technician imagery will be labelled as representative and optimized as local mobile assets. Official logo and exact approved product photographs remain asset gaps; do not redraw the wordmark or invent product model photos. Native vector icons and illustrations will carry equipment/status states.
