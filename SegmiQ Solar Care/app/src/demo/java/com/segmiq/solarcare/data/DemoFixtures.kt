package com.segmiq.solarcare.data

import com.segmiq.solarcare.domain.*
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Everything one illustrative home needs. Companies, people, numbers and documents are fictional. */
internal class DemoHome(
    val installation: Installation, val simulation: SimulationProfile, val details: InstallationDetails,
    val documents: List<CareDocument>, val invoices: List<Invoice>, val payments: List<Payment>,
    val instructions: PaymentInstructions, val requests: List<ServiceRequest>,
    val notifications: List<CareNotification>
)

/** Fixtures are anchored to [today] so dates stay coherent whenever the demo is opened. */
internal class DemoFixtures(private val today: LocalDate) {
    private val dateFormat = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK)
    private fun LocalDate.text() = format(dateFormat)
    private fun day(offset: Long, hour: Int = 9, minute: Int = 0): LocalDateTime = today.plusDays(offset).atTime(hour, minute)

    /** The demo account owns both homes, each installed and serviced by a different company. */
    val account = CustomerProfile("Tariro Moyo", "Tariro", "tariro.moyo@example.com", "+263 77 000 0142", ContactMethod.WHATSAPP, illustrative = true)
    val homes: List<DemoHome> = listOf(borrowdale(), westgate())

    private fun borrowdale(): DemoHome {
        val commissioned = today.minusDays(590)
        val c = { offset: Long -> commissioned.plusDays(offset) }
        val installer = Installer("demo-sunrise", "Sunrise Solar Zimbabwe",
            InstallerContact("+263 24 200 0000", "+263 77 200 0000", "care@sunrise-solar.example",
                "Mon–Fri 08:00–17:00 · Sat 08:00–12:00", illustrative = true))
        val installation = Installation("demo-borrowdale", CustomerScope("demo-sunrise", "demo-tariro"), installer,
            "Tariro Moyo", Property("Borrowdale", "Harare", "Single-storey brick home", "Concrete tile · 22° pitch",
                "North-facing", "ZESA prepaid ••••4821", GridExport.APPROVED),
            InverterBrand.DEYE, "Deye 5 kW hybrid inverter", 5.0, 5.5, "10 × 550 W mono panels",
            10.24, "2 × 5.12 kWh LiFePO4", 20, commissioned)
        val simulation = SimulationProfile(seed = 4101, arrayKwp = 5.5, inverterKw = 5.0, batteryKwh = 10.24,
            reservePercent = 20, maxBatteryKw = 3.0, exportAllowed = true, eastWest = false, performanceRatio = 0.8,
            soiling = 1.0, baseLoadKw = 0.35, morningPeakKw = 1.1, middayKw = 0.5, eveningPeakKw = 1.2,
            loadSheddingChance = 0.35, monitoringStart = commissioned.atTime(11, 0))
        val milestones = listOf(
            Milestone("a-survey", "Site survey", c(-34), MilestoneStatus.DONE, "Roof, shading and electrical board assessed.",
                listOf("North-facing roof plane confirmed with no significant shading", "Main board and earthing checked", "Typical daily use estimated from token purchase history")),
            Milestone("a-quote", "Quotation accepted", c(-28), MilestoneStatus.DONE, "5 kW hybrid system agreed.",
                listOf("Deye 5 kW hybrid inverter, 5.5 kWp array and 10.24 kWh battery", "Deposit invoice INV-A-1001 issued")),
            Milestone("a-deposit", "Deposit received", c(-25), MilestoneStatus.DONE, "Deposit of US$1,850.00 recorded.", listOf("Equipment ordered")),
            Milestone("a-delivery", "Equipment delivered", c(-6), MilestoneStatus.DONE, "All equipment checked on arrival.", listOf("Serial numbers recorded for warranty registration")),
            Milestone("a-install", "Installation", c(-2), MilestoneStatus.DONE, "Panels, inverter and battery installed.",
                listOf("Panels mounted on the concrete tile roof", "DC isolators and surge protection fitted", "Automatic changeover wired for grid outages")),
            Milestone("a-commission", "Commissioning", c(0), MilestoneStatus.DONE, "System tested and switched on.",
                listOf("Inverter configured for self-consumption", "Battery reserve set to 20%", "Wi-Fi data logger connected")),
            Milestone("a-handover", "Customer handover", c(1), MilestoneStatus.DONE, "Operation and safety walkthrough completed.",
                listOf("Safe shutdown procedure explained", "Warranty documents shared")),
            Milestone("a-netmeter", "Net metering approved", c(75), MilestoneStatus.DONE, "Surplus solar can be exported.",
                listOf("Bidirectional meter installed by the utility", "Export enabled on the inverter")),
            Milestone("a-service1", "First annual service", c(365), MilestoneStatus.DONE, "Annual maintenance visit completed.",
                listOf("Panels cleaned", "Connections torque-checked", "Battery health within the expected range")),
            Milestone("a-service2", "Second annual service", c(730), MilestoneStatus.UPCOMING, "Due around ${c(730).text()}.",
                listOf("Prepaid through INV-A-1004", "Book a visit from Support when convenient")))
        val warranties = listOf(
            Warranty("a-w-inv", "Inverter", "Deye via Sunrise Solar Zimbabwe", commissioned, commissioned.plusYears(5),
                "Manufacturing defects and component failure", "Installation and servicing by an accredited installer; firmware changes through the installer only.", "a-doc-inv"),
            Warranty("a-w-bat", "Battery modules", "Battery manufacturer via installer", commissioned, commissioned.plusYears(10),
                "Capacity retention of at least 70% or 6,000 cycles, whichever comes first", "Operate within the configured temperature and reserve limits.", "a-doc-bat"),
            Warranty("a-w-pv", "Solar panels", "Panel manufacturer via installer", commissioned, commissioned.plusYears(12),
                "12-year product warranty · 25-year performance warranty", "Excludes physical damage and unapproved cleaning methods.", "a-doc-pv"),
            Warranty("a-w-work", "Workmanship", "Sunrise Solar Zimbabwe", commissioned, commissioned.plusYears(2),
                "Installation workmanship, wiring and mounting", "Excludes damage from unauthorised alterations.", "a-doc-coc"))
        val equipment = listOf(
            Equipment("a-eq-inv", EquipmentCategory.INVERTER, "Deye 5 kW hybrid inverter", "Single-phase hybrid · 5 kW AC output", 1,
                "DEMO-DY5K-0417", "a-w-inv", HealthStatus.NORMAL, "Operating normally in this simulation."),
            Equipment("a-eq-bat", EquipmentCategory.BATTERY, "LiFePO4 battery modules", "2 × 5.12 kWh · 10.24 kWh total", 2,
                "DEMO-LFP-2211, DEMO-LFP-2212", "a-w-bat", HealthStatus.NORMAL, "Reserve set to 20%."),
            Equipment("a-eq-pv", EquipmentCategory.PANELS, "Mono PERC solar panels", "10 × 550 W · 5.5 kWp · north-facing", 10,
                "DEMO-PV-A01 to A10", "a-w-pv", HealthStatus.NORMAL, "Cleaned at the last annual service."),
            Equipment("a-eq-log", EquipmentCategory.MONITORING, "Wi-Fi data logger", "Reports every 5 minutes", 1,
                "DEMO-LOG-7781", null, HealthStatus.NORMAL, "Connected."),
            Equipment("a-eq-prot", EquipmentCategory.PROTECTION, "Protection and changeover", "DC isolators, surge arresters, automatic changeover", 1,
                "—", "a-w-work", HealthStatus.NORMAL, "Inspected at the last annual service."))
        val documents = listOf(
            CareDocument("a-doc-inv", "Inverter warranty certificate", DocumentCategory.WARRANTY, c(1), installer.name, "Warranty registration for the Deye 5 kW hybrid inverter, serial DEMO-DY5K-0417.", 2),
            CareDocument("a-doc-bat", "Battery warranty certificate", DocumentCategory.WARRANTY, c(1), installer.name, "Warranty registration for two 5.12 kWh LiFePO4 modules.", 2),
            CareDocument("a-doc-pv", "Solar panel warranty", DocumentCategory.WARRANTY, c(1), installer.name, "Product and performance warranty terms for ten 550 W panels.", 4),
            CareDocument("a-doc-coc", "Electrical certificate of compliance", DocumentCategory.CERTIFICATE, c(0), "Registered electrical contractor (example)", "Confirms the installation was inspected and tested before switch-on.", 1),
            CareDocument("a-doc-guide", "System handover guide", DocumentCategory.GUIDE, c(1), installer.name, "Safe operation, shutdown procedure, battery reserve and what to do during grid outages.", 12),
            CareDocument("a-doc-quote", "Accepted quotation", DocumentCategory.QUOTATION, c(-28), installer.name, "Equipment and installation breakdown for the 5 kW hybrid system.", 3),
            CareDocument("a-doc-nm", "Net metering approval", DocumentCategory.CERTIFICATE, c(75), "Utility (example)", "Approval to export surplus solar through the bidirectional meter.", 1),
            CareDocument("a-doc-svc1", "First annual service report", DocumentCategory.REPORT, c(365), installer.name, "Panel cleaning, connection checks and battery health results.", 3))
        val invoices = listOf(
            Invoice("INV-A-1004", "Second annual service (prepaid plan)", today.minusDays(6), today.plusDays(12),
                listOf(InvoiceLine("Annual maintenance visit", 1, 80.0), InvoiceLine("Panel cleaning", 1, 20.0)), 0.0),
            Invoice("INV-A-1003", "First annual service", c(360), c(374),
                listOf(InvoiceLine("Annual maintenance visit", 1, 75.0), InvoiceLine("Panel cleaning", 1, 20.0)), 95.0),
            Invoice("INV-A-1002", "Equipment and installation balance", c(-1), c(14), listOf(
                InvoiceLine("Deye 5 kW hybrid inverter", 1, 1450.0), InvoiceLine("LiFePO4 battery module 5.12 kWh", 2, 1150.0),
                InvoiceLine("550 W solar panel", 10, 135.0), InvoiceLine("Mounting, cabling and protection", 1, 620.0),
                InvoiceLine("Installation and commissioning", 1, 450.0), InvoiceLine("Less deposit (INV-A-1001)", 1, -1850.0)), 4320.0),
            Invoice("INV-A-1001", "Installation deposit", c(-27), c(-20), listOf(InvoiceLine("Deposit · 5 kW hybrid system", 1, 1850.0)), 1850.0))
        val payments = listOf(
            Payment("PAY-A-04", "INV-A-1003", c(366), 95.0, "Cash at office", "INV-A-1003"),
            Payment("PAY-A-03", "INV-A-1002", c(12), 1820.0, "EcoCash USD", "INV-A-1002"),
            Payment("PAY-A-02", "INV-A-1002", c(3), 2500.0, "Bank transfer (USD)", "INV-A-1002"),
            Payment("PAY-A-01", "INV-A-1001", c(-25), 1850.0, "Bank transfer (USD)", "INV-A-1001"))
        val requests = listOf(
            ServiceRequest("SR-A-0009", RequestType.FAULT, "Inverter alarm after a grid outage",
                "The inverter showed an alarm and beeped when grid power returned after load-shedding.", day(-96, 19, 40), RequestStatus.RESOLVED,
                listOf(RequestEvent(day(-96, 19, 40), "Report received", "Logged by ${installer.name}."),
                    RequestEvent(day(-95, 10, 15), "Reviewed remotely", "Grid settings checked through the data logger. No damage found."),
                    RequestEvent(day(-95, 15, 0), "Resolved", "Changeover timing adjusted. Report again if the alarm returns.")),
                faultCode = "F13 (example)", simulatedSubmission = false),
            ServiceRequest("SR-A-0007", RequestType.MAINTENANCE, "First annual service",
                "Annual inspection and panel cleaning.", c(350).atTime(9, 12), RequestStatus.RESOLVED,
                listOf(RequestEvent(c(350).atTime(9, 12), "Request received", "Preferred date ${c(365).text()}, morning."),
                    RequestEvent(c(357).atTime(14, 0), "Visit scheduled", "Technician assigned for ${c(365).text()}."),
                    RequestEvent(c(365).atTime(11, 30), "Visit completed", "Panels cleaned, connections checked, battery health normal."),
                    RequestEvent(c(365).atTime(16, 0), "Report added", "The service report is in Documents.")),
                preferredDate = c(365), timeWindow = "Morning", simulatedSubmission = false))
        val notifications = listOf(
            CareNotification("a-n1", NotificationCategory.BILLING, "Invoice INV-A-1004 issued",
                "Your prepaid second annual service invoice of US$100.00 is due on ${today.plusDays(12).text()}.", day(-6), false, LinkTarget.INVOICE, "INV-A-1004"),
            CareNotification("a-n2", NotificationCategory.SERVICE, "Second annual service coming up",
                "Your next service is due around ${c(730).text()}. Book a visit when convenient.", day(-3, 8, 30), false, LinkTarget.MAINTENANCE),
            CareNotification("a-n3", NotificationCategory.TIP, "Use daylight for flexible tasks",
                "Running flexible loads in the middle of the day uses more of your own solar energy.", day(-14, 12), false, LinkTarget.ENERGY),
            CareNotification("a-n4", NotificationCategory.SERVICE, "Fault report resolved",
                "Changeover timing was adjusted after the grid outage alarm.", day(-95, 15, 5), true, LinkTarget.REQUEST, "SR-A-0009"),
            CareNotification("a-n5", NotificationCategory.SERVICE, "Service report added",
                "The first annual service report is in Documents.", c(365).atTime(16, 5), true, LinkTarget.DOCUMENT, "a-doc-svc1"))
        return DemoHome(installation, simulation, InstallationDetails(milestones, equipment, warranties), documents, invoices, payments,
            instructions("Sunrise Solar Zimbabwe", "Borrowdale", "INV-A-1004"), requests, notifications)
    }

    private fun westgate(): DemoHome {
        val commissioned = today.minusDays(68)
        val c = { offset: Long -> commissioned.plusDays(offset) }
        val installer = Installer("demo-matobo", "Matobo Energy Solutions",
            InstallerContact("+263 24 300 0000", "+263 71 300 0000", "support@matobo-energy.example",
                "Mon–Fri 07:30–16:30", illustrative = true))
        val installation = Installation("demo-westgate", CustomerScope("demo-matobo", "demo-tariro"), installer,
            "Tariro Moyo", Property("Westgate", "Harare", "Double-storey cluster home", "IBR metal sheet · 10° pitch",
                "East–west split", "ZESA prepaid ••••0675", GridExport.PENDING),
            InverterBrand.GROWATT, "Growatt 6 kW hybrid inverter", 6.0, 4.4, "8 × 550 W mono panels",
            5.12, "1 × 5.12 kWh LiFePO4", 30, commissioned)
        val gapDay = today.minusDays(2)
        val simulation = SimulationProfile(seed = 7207, arrayKwp = 4.4, inverterKw = 6.0, batteryKwh = 5.12,
            reservePercent = 30, maxBatteryKw = 2.5, exportAllowed = false, eastWest = true, performanceRatio = 0.78,
            soiling = 0.9, baseLoadKw = 0.28, morningPeakKw = 0.8, middayKw = 0.7, eveningPeakKw = 1.5,
            loadSheddingChance = 0.3, monitoringStart = commissioned.atTime(12, 0),
            monitoringGaps = listOf(TimeRange(gapDay.atTime(10, 5), gapDay.atTime(13, 20))))
        val milestones = listOf(
            Milestone("b-survey", "Site survey", c(-30), MilestoneStatus.DONE, "Roof and electrical board assessed.",
                listOf("East and west roof planes both usable", "Home office daytime use noted")),
            Milestone("b-quote", "Quotation accepted", c(-24), MilestoneStatus.DONE, "6 kW hybrid system agreed.",
                listOf("Growatt 6 kW hybrid inverter, 4.4 kWp east–west array and 5.12 kWh battery", "Second battery module quoted as a future option")),
            Milestone("b-deposit", "Deposit received", c(-21), MilestoneStatus.DONE, "Deposit of US$1,500.00 recorded.", listOf("Equipment ordered")),
            Milestone("b-install", "Installation", c(-1), MilestoneStatus.DONE, "Panels, inverter and battery installed.",
                listOf("East–west mounting on the IBR sheet roof", "Export limiter configured until net metering is approved")),
            Milestone("b-commission", "Commissioning", c(0), MilestoneStatus.DONE, "System tested and switched on.",
                listOf("Battery reserve set to 30%", "Wi-Fi dongle connected to the home router")),
            Milestone("b-handover", "Customer handover", c(1), MilestoneStatus.DONE, "Operation and safety walkthrough completed.",
                listOf("Safe shutdown procedure explained", "Payment plan for the balance agreed")),
            Milestone("b-netmeter", "Net metering application", c(9), MilestoneStatus.IN_PROGRESS, "Submitted to the utility; awaiting meter inspection.",
                listOf("Application submitted ${c(9).text()}", "Until approval the inverter limits export to zero",
                    "When the battery is full, solar output is reduced to match the home's use")),
            Milestone("b-check", "Three-month check", c(90), MilestoneStatus.UPCOMING, "Planned for ${c(90).text()}.",
                listOf("Inspect mounting, cabling and battery settings")),
            Milestone("b-expansion", "Battery expansion (optional)", null, MilestoneStatus.UPCOMING, "Quoted, not yet accepted.",
                listOf("Second 5.12 kWh module would extend evening backup", "See the accepted quotation for the option price")))
        val warranties = listOf(
            Warranty("b-w-inv", "Inverter", "Growatt via Matobo Energy Solutions", commissioned, commissioned.plusYears(5),
                "Manufacturing defects and component failure", "Installation and servicing by an accredited installer.", "b-doc-inv"),
            Warranty("b-w-bat", "Battery module", "Battery manufacturer via installer", commissioned, commissioned.plusYears(10),
                "Capacity retention of at least 70% or 6,000 cycles, whichever comes first", "Operate within the configured temperature and reserve limits.", "b-doc-bat"),
            Warranty("b-w-pv", "Solar panels", "Panel manufacturer via installer", commissioned, commissioned.plusYears(12),
                "12-year product warranty · 25-year performance warranty", "Excludes physical damage and unapproved cleaning methods.", "b-doc-pv"),
            Warranty("b-w-work", "Workmanship", "Matobo Energy Solutions", commissioned, commissioned.plusYears(1),
                "Installation workmanship, wiring and mounting", "Excludes damage from unauthorised alterations.", "b-doc-coc"))
        val equipment = listOf(
            Equipment("b-eq-inv", EquipmentCategory.INVERTER, "Growatt 6 kW hybrid inverter", "Single-phase hybrid · export limited to zero", 1,
                "DEMO-GW6K-1180", "b-w-inv", HealthStatus.NORMAL, "Operating normally in this simulation."),
            Equipment("b-eq-bat", EquipmentCategory.BATTERY, "LiFePO4 battery module", "1 × 5.12 kWh", 1,
                "DEMO-LFP-3301", "b-w-bat", HealthStatus.NORMAL, "Reserve set to 30%."),
            Equipment("b-eq-pv", EquipmentCategory.PANELS, "Mono PERC solar panels", "8 × 550 W · 4.4 kWp · east–west split", 8,
                "DEMO-PV-B01 to B08", "b-w-pv", HealthStatus.ATTENTION, "Dust from nearby road works is reducing output. Cleaning is scheduled."),
            Equipment("b-eq-log", EquipmentCategory.MONITORING, "Wi-Fi dongle", "Reports every 5 minutes", 1,
                "DEMO-DGL-5520", null, HealthStatus.ATTENTION, "Stopped reporting for about 3 hours on ${gapDay.text()}. Readings for that period are missing."),
            Equipment("b-eq-prot", EquipmentCategory.PROTECTION, "Protection and changeover", "DC isolators, surge arresters, automatic changeover", 1,
                "—", "b-w-work", HealthStatus.NORMAL, "Checked at commissioning."))
        val documents = listOf(
            CareDocument("b-doc-inv", "Inverter warranty certificate", DocumentCategory.WARRANTY, c(1), installer.name, "Warranty registration for the Growatt 6 kW hybrid inverter, serial DEMO-GW6K-1180.", 2),
            CareDocument("b-doc-bat", "Battery warranty certificate", DocumentCategory.WARRANTY, c(1), installer.name, "Warranty registration for one 5.12 kWh LiFePO4 module.", 2),
            CareDocument("b-doc-pv", "Solar panel warranty", DocumentCategory.WARRANTY, c(1), installer.name, "Product and performance warranty terms for eight 550 W panels.", 4),
            CareDocument("b-doc-coc", "Electrical certificate of compliance", DocumentCategory.CERTIFICATE, c(0), "Registered electrical contractor (example)", "Confirms the installation was inspected and tested before switch-on.", 1),
            CareDocument("b-doc-guide", "System handover guide", DocumentCategory.GUIDE, c(1), installer.name, "Safe operation, export limiting, battery reserve and what to do during grid outages.", 10),
            CareDocument("b-doc-quote", "Accepted quotation", DocumentCategory.QUOTATION, c(-24), installer.name, "Equipment breakdown, plus the optional second battery module.", 3),
            CareDocument("b-doc-nm", "Net metering application receipt", DocumentCategory.CERTIFICATE, c(9), "Utility (example)", "Acknowledges the export application. Approval is pending.", 1))
        val invoices = listOf(
            Invoice("INV-B-2003", "Panel cleaning call-out", today.minusDays(2), today.plusDays(12),
                listOf(InvoiceLine("Panel cleaning visit", 1, 45.0)), 0.0),
            Invoice("INV-B-2002", "Installation balance · payment plan", c(-1), today.minusDays(4), listOf(
                InvoiceLine("Growatt 6 kW hybrid inverter", 1, 1380.0), InvoiceLine("LiFePO4 battery module 5.12 kWh", 1, 1150.0),
                InvoiceLine("550 W solar panel", 8, 135.0), InvoiceLine("East–west mounting, cabling and protection", 1, 690.0),
                InvoiceLine("Installation and commissioning", 1, 420.0), InvoiceLine("Less deposit (INV-B-2001)", 1, -1500.0)), 2620.0),
            Invoice("INV-B-2001", "Installation deposit", c(-23), c(-16), listOf(InvoiceLine("Deposit · 6 kW hybrid system", 1, 1500.0)), 1500.0))
        val payments = listOf(
            Payment("PAY-B-03", "INV-B-2002", today.minusDays(35), 1120.0, "Bank transfer (USD)", "INV-B-2002"),
            Payment("PAY-B-02", "INV-B-2002", c(2), 1500.0, "Bank transfer (USD)", "INV-B-2002"),
            Payment("PAY-B-01", "INV-B-2001", c(-21), 1500.0, "EcoCash USD", "INV-B-2001"))
        val requests = listOf(
            ServiceRequest("SR-B-0003", RequestType.MAINTENANCE, "Panel cleaning",
                "Dust from road works nearby is settling on the panels.", day(-2, 8, 40), RequestStatus.SCHEDULED,
                listOf(RequestEvent(day(-2, 8, 40), "Request received", "Logged by ${installer.name}."),
                    RequestEvent(day(-1, 11, 10), "Visit scheduled", "Technician visit planned for ${today.plusDays(3).text()}, morning.")),
                preferredDate = today.plusDays(3), timeWindow = "Morning", simulatedSubmission = false),
            ServiceRequest("SR-B-0002", RequestType.QUESTION, "Why does solar output flatten at midday?",
                "On sunny days the production chart goes flat around noon.", day(-30, 13, 5), RequestStatus.RESOLVED,
                listOf(RequestEvent(day(-30, 13, 5), "Question received", "Logged by ${installer.name}."),
                    RequestEvent(day(-29, 9, 30), "Installer replied", "Export is limited to zero until net metering is approved. When the battery is full, the inverter reduces solar output to match your home's use.")),
                simulatedSubmission = false))
        val notifications = listOf(
            CareNotification("b-n1", NotificationCategory.BILLING, "Balance overdue",
                "INV-B-2002 has US$600.00 outstanding. It was due on ${today.minusDays(4).text()}.", day(-3, 8), false, LinkTarget.INVOICE, "INV-B-2002"),
            CareNotification("b-n2", NotificationCategory.SYSTEM, "Monitoring gap",
                "Your Wi-Fi dongle stopped reporting for about 3 hours on ${gapDay.text()}. Totals for that day are incomplete.", gapDay.atTime(13, 30), false, LinkTarget.HEALTH),
            CareNotification("b-n3", NotificationCategory.SERVICE, "Panel cleaning scheduled",
                "A technician visit is planned for ${today.plusDays(3).text()}, morning.", day(-1, 11, 15), false, LinkTarget.REQUEST, "SR-B-0003"),
            CareNotification("b-n4", NotificationCategory.BILLING, "Invoice INV-B-2003 issued",
                "Panel cleaning call-out, US$45.00, due ${today.plusDays(12).text()}.", day(-2, 9, 0), true, LinkTarget.INVOICE, "INV-B-2003"),
            CareNotification("b-n5", NotificationCategory.SERVICE, "Net metering application submitted",
                "We'll let you know when the utility inspects the meter.", c(9).atTime(15, 0), true, LinkTarget.INSTALLATION))
        return DemoHome(installation, simulation, InstallationDetails(milestones, equipment, warranties), documents, invoices, payments,
            instructions("Matobo Energy Solutions", "Westgate", "INV-B-2002"), requests, notifications)
    }

    private fun instructions(payee: String, branch: String, example: String) = PaymentInstructions(
        payee = "$payee (example)",
        methods = listOf(
            PaymentMethod("Bank transfer (USD)", listOf("Bank" to "Example Bank Zimbabwe", "Account name" to payee,
                "Account number" to "0000 0000 0000", "Branch" to "$branch (example)")),
            PaymentMethod("EcoCash USD", listOf("Merchant name" to payee, "Merchant code" to "000000 (example)")),
            PaymentMethod("At the office", listOf("Address" to "Example address, Harare", "Hours" to "Mon–Fri 08:00–16:30"))),
        referenceHint = "Use your invoice number, for example $example, as the payment reference.",
        illustrative = true)
}
