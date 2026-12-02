# Solar Care visual system

## Direction

The approved twelve-screen reference is used for composition and identity: a personal solar-home hero, compact grouped readings, consistent energy colours, diagram-led energy views and light customer-service panels inside a dark shell. All screens remain native Compose.

## Semantic colours

Background #0C1010, elevated #131A19, surface #1B2422, lime #D4FF4F, solar/positive #36CB82, consumption/warning #FFAA45, grid #5FAEFF, critical #FF6666, foreground #F7F9F6, secondary #A8B5AF and divider #2D3833.

Paper service panels use a coordinated dark-ink/white palette for contrast. Energy colours retain their meaning on every screen; the light panels use dark icon discs so luminous colours remain legible.

## Typography

Locally bundled Manrope, SIL OFL 1.1. Body 14–16 sp, section titles 18 sp, screen/greeting 25–28 sp, hero figures 42 sp and metric figures 23–25 sp. Measurement styles request tabular numerals. API 28+ font resources specify variable-font weights; API 26–27 use the compatible family fallback.

## Structure and accessibility

20 dp page gutters, 16 dp major vertical rhythm, 18 dp panel padding, 22 dp panel/photo corners. Minimum 48 dp controls. Metric pairs stack when space or font scale requires it. Navigation becomes a rail at 720 dp. Scroll content consumes Scaffold insets and remains accessible with the IME.

## Icons and imagery

CareIcons is an original normalized 24 dp outline family with 1.75-unit rounded strokes. No emojis or improvised vendor logos are used.

Local optimized WebP illustrations are loaded asynchronously using Coil. Photo components accept an image model so an authorized real installation photograph can replace the illustrative fallback when the backend supplies one. No remote photo URLs are invented.

## Motion

Optional motion is governed by the Android animator duration setting and lifecycle. It stops when the app is backgrounded and is disabled when system animations are disabled. Chart inspection also has explicit previous/next controls and screen-reader actions.

## Data honesty

Demo badges remain visible. Stale samples are labelled with age and never called online/live. Missing yearly history, source metering, equipment health, contacts, payment processing and backend-supported attachments must remain unavailable rather than fabricated.
