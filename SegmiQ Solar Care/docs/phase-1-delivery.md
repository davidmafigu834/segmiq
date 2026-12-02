# Phase 1 delivery

## Implemented

- Android Studio-compatible Gradle Kotlin DSL project with wrapper, SDK 36 and API 26 minimum.
- Kotlin / Compose Material 3 / MVVM / Hilt / Coroutines / StateFlow / Navigation Compose.
- Near-black and lime theme with centralized typography, dimensions, shared cards, power charts and battery indicators.
- Splash, onboarding, login and dashboard, plus initial screens for every requested energy, installation and customer-care workflow.
- Bottom navigation, wider-window navigation rail, detail navigation, saved form/filter state and lifecycle-aware UI collection.
- Separate Deye and Growatt demo profiles under separate illustrative installers.
- Local support requests, maintenance date selection, invoice/document filters, document summary dialogs, notification read state and persistent alert preference.
- Demo loading, empty, error and offline/stale scenarios in Profile.
- Separate demo and production source sets and Hilt repository bindings.
- Domain interfaces and proposed Retrofit services for future secure SegmiQ backend integration.
- Prepared tenant-keyed Room cache; DataStore preferences. Backup and device-transfer exclusions.

## Demo-only and unconnected

All readings, companies, installation milestones, documents, notifications and invoice summaries are examples. Period summaries are illustrative. Offline/stale behavior is simulated rather than loaded from Room. Savings use explicitly disclosed assumptions; verified savings are unavailable.

Real authentication, Deye/Growatt monitoring, push delivery, document download, payment collection, installer messaging and appointment confirmation are not implemented. Production fails closed with no demo repository.

Vendor credentials and integration logic belong on the backend. Backend authorization must enforce customer/installer ownership; client scope IDs alone are not authorization. No vendor credentials, service-role keys or API secrets are included.

## Validation

Both debug flavors assemble. Both JVM suites pass (11 demo tests, 5 production tests). Both debug lint tasks pass with advisory warnings. Gradle help and a full build dry-run pass.

The IDE renderer could not locate HomePreview. On 29 October 2026, the demo APK was installed and launched on the SolarCare_API_30 Android 11 emulator. Onboarding, the demo dashboard and energy chart were observed through device screenshots/UI hierarchy. Full visual/navigation QA, physical-device testing, release/R8 output and IDE Gradle synchronization remain unverified.

## Run

Open the project root in Android Studio, link/sync the Gradle project if prompted, select app/demoDebug and run on an Android 8+ device or emulator. Select Explore demo after onboarding.

See ../README.md, architecture.md and testing.md for setup and next phases.
