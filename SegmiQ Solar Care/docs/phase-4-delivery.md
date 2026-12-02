# Phase 4 — Interactive customer experience (demo)

Every customer screen in the `demo` flavor is now interactive and backed by a deterministic simulation. Nothing in the demo is live: every reading is labelled "Simulated", "Saved" or "Unavailable", and every submission is labelled as a simulated confirmation.

## Demo account and homes

One example customer, Tariro Moyo, owns two homes in Harare. Each home has its own installer, so each carries its own installer/customer scope. The selected home drives every screen, and switching homes clears home-bound state.

| | Borrowdale | Westgate |
|---|---|---|
| Inverter | Deye 5 kW hybrid | Growatt 6 kW hybrid |
| Solar / battery | 5.5 kWp north-facing · 10.24 kWh LiFePO4, 20% reserve | 4.4 kWp east–west · 5.12 kWh LiFePO4, 30% reserve |
| Installer | Sunrise Solar Zimbabwe | Matobo Energy Solutions |
| Grid export | Approved | Pending (zero export, solar curtailed when the battery is full) |
| History | Commissioned 590 days ago, first annual service done, a closed inverter-alarm fault | Commissioned 68 days ago, a 3-hour monitoring gap two days ago, an overdue invoice, a panel-cleaning visit booked |

## Simulation rules

- The simulation advances in 5-minute steps. In every step, solar + import + battery discharge = home load + export + battery charge.
- kW is instantaneous power and kWh is accumulated energy. Period totals are sums of step energy, and the period balance closes exactly.
- Energy-flow lines animate only when the current reading is fresh and above 0.05 kW in that direction. Stale or missing readings never animate.
- Only whole-home consumption is shown; there is no per-appliance breakdown.
- Monitoring gaps and days before monitoring started are shown as "Incomplete" or "Before monitoring". Coverage percentages round down, so an incomplete period never reads 100%.
- Battery backup time is only estimated while the battery is discharging, using energy above the reserve.
- Savings are shown as avoided grid cost from an illustrative tariff. Verified savings are shown as "Unavailable".

## Screens

- **Home**:
  - Greeting, home switcher, simulated-sample badge and an at-a-glance card. Tiles read "Solar (saved)" when the reading is stale, and a curtailment note appears when relevant.
  - Battery and system health cards, today's energy, the next milestone, an outstanding balance and recent notifications.
  - Refresh by button or pull-to-refresh, plus a quiet 60-second refresh while the app is visible.
- **Energy**:
  - Day, Week, Month and Year views; production or consumption; tappable chart points with arrows.
  - Per-bucket breakdown and energy balance with self-sufficiency.
  - Live energy flow, battery (gauge, reserve, today's charge/discharge, state-of-charge chart), insights, system health and equipment.
- **Installation**:
  - Progress with a summary line and expandable milestones.
  - Equipment, documents (search and category filter), warranties with the time remaining, and property details.
- **Payments**:
  - Outstanding balance and overdue banner; Open, Paid and All filters.
  - Invoice details with line items, payment history grouped by year, and example payment instructions.
  - No downloads, because no demo files exist.
- **Support**:
  - Maintenance booking with a date picker (today onwards), fault report with up to 3 photos from the system picker, and general questions.
  - Request list (Open, Closed, All) and request detail with a timeline and a "Simulated" banner.
  - Installer contact buttons open a "Demo contact" dialog instead of calling, messaging or emailing.
- **More / Profile**:
  - Profile editing for the session; theme (Dark, Light or Match system); four notification-preference switches; demo scenarios; about.
  - "Sign out of demo" with a confirmation.
- **Notifications**: All and Unread filters, "Mark all as read", and deep links to the related screen.

The demo scenarios are Normal, Slow connection, No internet (saved readings, refresh and submissions fail), Monitoring unavailable, No readings yet, Refresh fails, Empty inbox and No installation linked.

Navigation uses a bottom bar on phones and a navigation rail at 600 dp and wider. Each tab opens at its root, and detail screens have a back button. ViewModel state and `SavedStateHandle` restore the selected home, filters and form drafts after rotation.

## Verification on 29 October 2026

- `assembleDemoDebug` and `assembleProductionDebug` succeed.
- JVM unit tests pass: 49 in the demo flavor and 21 in the production flavor. They cover energy logic, formatting, destinations, the demo repository, the ViewModel and fail-closed production.
- 5 Compose UI tests pass on the SolarCare_API_30 emulator. They cover navigation and back, home switching, fault reporting, notifications, and theme plus sign-out.
- Emulator screenshots are in [`screenshots/phase4`](screenshots/phase4). They cover both homes, every tab, the scenario states, light theme and landscape.

## Not implemented (by design for this phase)

- Real sign-in, push notifications, payments, document files and downloads, and real request submission.
- Persistence beyond the session for requests, attached photos, read state and profile edits.
- Notification preferences are stored locally only and send nothing.
- Deye and Growatt integration. This belongs on the backend; the app holds no vendor credentials. The production flavor fails closed with `CareException.NotConfigured` until a SegmiQ backend repository is provided.
