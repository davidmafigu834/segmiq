# SegmiQ Solar Care

Native customer-facing Android foundation for Zimbabwean solar installers. Kotlin, Compose Material 3, MVVM, Hilt, StateFlow, Navigation Compose, Retrofit/OkHttp, Room and DataStore.

## Open and run

Open this directory in Android Studio and sync Gradle. Select **app → demoDebug**, then run. Complete onboarding and select **Explore demo**. Use **Switch home** on Home to move between the demo customer's Deye home in Borrowdale and Growatt home in Westgate, Harare. **More → Demo scenarios** shows offline, monitoring-unavailable, empty and no-installation states.

Requires Android SDK 36, build tools installed by Gradle, and JDK 17 or newer supported by Gradle 9.1 (the installed Studio JDK 25 works). Minimum device version: Android 8 / API 26. Gradle wrapper is included. Set your local SDK path in ignored `local.properties`.

PowerShell with the installed Studio:
```powershell
$env:JAVA_HOME = 'C:/Program Files/Android/Android Studio/jbr'
./gradlew.bat :app:assembleDemoDebug :app:assembleProductionDebug
./gradlew.bat :app:testDemoDebugUnitTest :app:testProductionDebugUnitTest
./gradlew.bat :app:connectedDemoDebugAndroidTest   # needs an emulator or device
```

## Current scope (Phase 4)

Every customer screen is interactive in the demo flavor: Home, Energy (periods, chart inspection, live flow, battery, insights, health, equipment), Installation (milestones, equipment, documents, warranties, property), Payments (balance, invoices, history, instructions), Support (maintenance booking, fault report with photos, questions, request tracking), Notifications and More (profile, theme, notification preferences, demo scenarios, demo sign-out). See [Phase 4 delivery](docs/phase-4-delivery.md) for the simulation rules, verification and screenshots.

- **demo**: deterministic simulated telemetry and illustrative records; fixtures exist only in `src/demo`. Every reading is labelled simulated, saved or unavailable, and every submission is a labelled simulated confirmation.
- **production**: no demo repository; sign-in and service access fail closed until secure SegmiQ backend services are configured.
- Preferences (onboarding, selected home, theme, notification preferences) use DataStore. Requests, photos, read state and profile edits are session-only.
- No real sign-in, inverter monitoring, push delivery, payment collection, file downloads, messaging or appointment reservation.

## Architecture

`ui/` holds Compose screens, navigation and ViewModel; `domain/` holds models, calculations and service contracts; `data/` holds local storage; flavor data packages bind demo or unconfigured repositories; `network/` holds proposed Retrofit contracts and an uninstantiated HTTPS client factory. No API host, credentials or secrets are embedded.

The UI distinguishes instantaneous kW, accumulated kWh, battery charge %, illustrative estimated savings and unavailable verified savings.
See [architecture](docs/architecture.md) and [testing](docs/testing.md) for the security boundary and remaining validation.
