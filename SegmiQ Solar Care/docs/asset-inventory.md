# Asset inventory

All images are independent local assets, not flattened UI screenshots or hotlinks.

| Asset | Use | Source / rights | Status | Resolution / size |
|---|---|---|---|---|
| res/drawable-nodpi/hero_solar_home_illustrative.webp | Home, installation, opening experience, energy-flow context | Original built-in imagegen output, generated for this project; no stock source | Representative illustrative fallback, not a customer's installation photo | 1200×675, ~142 KiB |
| res/drawable-nodpi/support_technician_illustrative.webp | Support, maintenance, onboarding | Original built-in imagegen output, generated for this project; no stock source | Representative illustrative fallback, not an employee/client photograph | 1000×667, ~75 KiB |
| res/drawable-nodpi/photo_placeholder.xml | Loading/error image fallback | Original project vector | Placeholder | 160×90 dp, <1 KiB |
| res/font/manrope_variable.ttf | Entire app | Google Fonts / Manrope Project Authors, SIL OFL 1.1 | Bundled original font | ~160 KiB |
| res/font/manrope_family.xml and font-v28/manrope_family.xml | Typeface weights and API compatibility | Project resource configuration | Final implementation | <2 KiB |
| assets/licenses/manrope_ofl.txt | Font redistribution notice | Manrope authors / SIL OFL 1.1 | Required bundled notice | ~4.5 KiB |
| ui/components/CareIcons.kt | Navigation, energy, equipment, support, services and states | Original project vector code | Reusable icon family | 24 dp viewport, 1.75-unit rounded strokes |
| res/drawable-nodpi/segmiq_solar_care_lockup.png | Splash, brand lockup | Supplied SegmiQ Solar Care lockup, imported unchanged (master in branding/) | Imported; not yet referenced by screens | 1024×480, ~31 KiB |
| res/mipmap-anydpi-v26/ic_launcher.xml, res/mipmap-*dpi/ic_launcher_art.png | Launcher icon (manifest icon/roundIcon) | Adaptive icon: supplied dark launcher artwork resized to 72 dp per density, inset 18 dp on a #0D1412 background so the arc and "SOLAR CARE" text stay in the safe zone | Final implementation; no monochrome (themed icon) layer yet | 72–288 px, 5–44 KiB |
| branding/ | Source masters: lockup, dark launcher 1024, Play Store icon 512 (dark), light launcher 512 | Supplied brand files, unchanged | Not packaged in the APK | 1024×480, 1024², 512², 512² |
| Exact Deye/Growatt model photographs | Equipment details | Not supplied; permission/model identity unknown | Missing; use generic labelled native equipment illustrations | Pending |

Font source: https://github.com/google/fonts/tree/main/ofl/manrope
License source: https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt

The generated PNG originals remain in the imagegen output directory. Mobile derivatives were encoded with Google's cwebp 1.6.0, quality 82, retaining the originals. Only the small WebP derivatives are referenced by the app. Coil resolves display size and provides asynchronous decoding/caching.

## Generation prompts (built-in imagegen mode)

Home:
“Use case: photorealistic-natural. Asset type: a single standalone wide hero photograph-style illustration for SegmiQ Solar Care Android app, not a UI mockup. Create an original representative Zimbabwean suburban solar home at blue hour, a comfortable modest single-storey brick and warm cream plaster house with dark tiled pitched roof, neatly aligned photovoltaic panels accurately mounted on one roof plane, warm welcoming interior lights, a small veranda, indigenous garden greenery and a jacaranda silhouette. Relatable Harare suburban architecture, aspirational but not a mansion. Architectural editorial photography, believable proportions, natural textures, sophisticated deep blue dusk and restrained warm amber light. Wide cinematic 16:9 composition, house and solar roof fully readable within the central 80%, enough sky above for cropping, no people. No words, no logos, no watermarks, no interface, no frame. This is clearly representative original illustration rather than an actual customer's installation. Save the resulting project-bound image asset; return its local saved file path.”

Support:
“Use case: photorealistic-natural. Asset type: standalone 3:2 landscape editorial photographic illustration for a solar customer support screen. An original representative Black Zimbabwean female solar service technician, early thirties, calm approachable professional, in a plain charcoal work shirt with discreet lime safety trim and no logo, holding a tablet at waist level, standing safely at ground level outside a comfortable modest Harare brick-and-plaster suburban home. A roof with correctly aligned solar panels is softly out of focus behind her. Natural late-afternoon light, real skin texture, authentic warm human expression, premium editorial photography, restrained greens and warm neutrals. Three-quarter waist-up portrait with the technician on the right half and softer clean garden space on the left for crop flexibility. No words, no logos, no watermark, no brand-specific equipment, no invented client identity. This is representative generated illustration, not an actual installer or customer photograph. No UI or screen frame.”

## Replacement policy

Authorized real installation imagery should be supplied by a customer-scoped backend record and passed as the photo component's image model. Show its actual provenance. Never relabel illustrative images as customer photographs. Import the official logo unchanged when its standalone file is available; never regenerate the wordmark.
