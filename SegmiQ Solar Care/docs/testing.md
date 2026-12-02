# Testing strategy and status

The foundation uses JUnit 4 and coroutines-test. Hilt injects repositories and storage; tests construct the ViewModel with in-memory preference/cache fakes. Production and demo repositories are compiled from separate source sets.

## Automated checks

- `EnergyCalculationsTest`, `EnergyLogicTest`: savings, battery energy, reading freshness, flow direction (stale readings never animate), idle threshold, health rules, reserve and period balance.
- `FormattingTest`: coverage never rounds up to 100%, chart axis maxima with round midpoints, and health summaries.
- `DestinationTest`: unique routes, safe IDs, detail routes, tab coverage and notification links.
- `DemoRepositoryTest` (demo): both homes, per-step and per-period energy balance, bucket counts and future buckets, battery limits, zero export, monitoring gaps and pre-monitoring months, determinism, every scenario, foreign scopes, request validation, and session state with sign-out reset.
- `CareViewModelTest` (demo): start, home switching, the preferred home, forms, `SavedStateHandle` restoration, refresh failures, offline, monitoring outage, empty states, profile, preferences and sign-out.
- `ProductionRepositoryTest`: unconfigured services fail closed.
- `CareAppUiTest` (instrumented, demo): bottom navigation and back, home switching, fault report to simulated request, mark all notifications read, theme change and demo sign-out.

Run:
```powershell
./gradlew.bat :app:testDemoDebugUnitTest :app:testProductionDebugUnitTest
./gradlew.bat :app:connectedDemoDebugAndroidTest
./gradlew.bat :app:assembleDemoDebug :app:assembleProductionDebug
./gradlew.bat :app:lintDemoDebug :app:lintProductionDebug
```

## Phase 4 verification on 29 October 2026

- JVM tests: 49 passed in the demo flavor and 21 in the production flavor, with 0 failures.
- Instrumented tests: 5 of 5 passed on the SolarCare_API_30 emulator (Android 11, 360 dp wide).
- `assembleDemoDebug` and `assembleProductionDebug` succeeded.
- Manual emulator walkthrough with screenshots in [`screenshots/phase4`](screenshots/phase4):
  - every tab and detail screen for both homes;
  - each demo scenario, including offline, monitoring unavailable, empty inbox and no installation;
  - light theme;
  - landscape with the navigation rail, where scroll position and screen survived rotation.

## Verification performed on 28 October 2026

- Gradle help and the full build task dry-run completed successfully.
- Both demoDebug and productionDebug APKs were assembled successfully.
- Demo JVM suite: 11 tests passed. Production JVM suite: 5 tests passed (including the four shared domain tests).
- Both debug lint tasks completed successfully with zero blocking errors. Advisory warnings remain for the pinned SDK/dependency set.
- The IDE preview renderer returned "Failed to find preview element" for HomePreview. Visual appearance has not been verified by a rendered preview.
- adb reported no connected devices. No emulator or physical-device tests were performed.
- Release/R8 builds, Android Studio Gradle sync and connected backend behavior were not verified.

## Emulator smoke check on 29 October 2026

Windows Hypervisor Platform was confirmed installed and usable. The existing API 37 emulator timed out. An Android 11 / API 30 Google APIs x86_64 image was installed, and a separate SolarCare_API_30 AVD was created with a 720×1280 display, two CPU cores and software graphics. The emulator enforces 2 GB guest RAM; its display density was set to 320 dpi for a 360 dp-wide viewport.

The demo APK was installed and launched successfully. Device screenshots and UI hierarchy confirmed the onboarding screen, demo dashboard, simulated Deye readings and energy chart. The emulator was left running for interactive testing. This was an observed smoke check, not an automated end-to-end navigation suite.

Physical devices, complete screen/navigation coverage, release/R8 output and the remaining cases below are still unverified.

## Visual and device checks

HomePreview includes phone and tablet configurations. Preview rendering is separate from emulator/device execution. No screenshot baseline framework is installed: this phase keeps stable build dependencies, and automated screenshot infrastructure remains follow-on work.

Still pending: TalkBack walkthrough, 1.5–2× font scaling, tablets and split-screen, process-death restoration on a device, physical devices, release/R8 builds, Room on actual SQLite, and real network transitions (offline is simulated). No physical-device testing is implied by a successful build or Compose preview.
