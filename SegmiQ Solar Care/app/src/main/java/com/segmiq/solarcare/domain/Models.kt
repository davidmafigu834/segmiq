package com.segmiq.solarcare.domain

import java.time.LocalDate
import java.time.LocalDateTime

enum class InverterBrand(val label: String) { DEYE("Deye"), GROWATT("Growatt") }

/** How current a reading is. Simulated readings carry [TelemetrySnapshot.simulated] and are never live. */
enum class Freshness { CURRENT, STALE, UNAVAILABLE }

enum class DemoScenario(val label: String, val detail: String) {
    NORMAL("Normal", "Simulated readings refresh normally."),
    SLOW_NETWORK("Slow connection", "Every request takes several seconds."),
    OFFLINE("No internet", "Saved readings from two hours ago; refresh and new requests fail."),
    MONITORING_UNAVAILABLE("Monitoring unavailable", "The monitoring service does not respond."),
    NO_READINGS("No readings yet", "The installation has not reported any readings."),
    REFRESH_FAILS("Refresh fails", "Readings load, but every refresh fails."),
    EMPTY_NOTIFICATIONS("Empty inbox", "No notifications have been sent."),
    NO_INSTALLATIONS("No installation linked", "This account has no installation yet.")
}
enum class EnergyPeriod(val label: String) { DAY("Day"), WEEK("Week"), MONTH("Month"), YEAR("Year") }
enum class EnergyMetric(val label: String) { PRODUCTION("Production"), CONSUMPTION("Consumption") }

data class CustomerScope(val installerId: String, val customerId: String)

/** [illustrative] contacts must never launch a real call, message or email. */
data class InstallerContact(val phone: String?, val whatsApp: String?, val email: String?, val hours: String, val illustrative: Boolean)
data class Installer(val id: String, val name: String, val contact: InstallerContact)

enum class GridExport(val label: String) {
    APPROVED("Net metering approved · surplus exported"),
    PENDING("Net metering pending · export limited to zero")
}
data class Property(
    val suburb: String, val city: String, val type: String, val roof: String,
    val arrayOrientation: String, val meterReference: String, val gridExport: GridExport
)
data class Installation(
    val id: String, val scope: CustomerScope, val installer: Installer, val customerName: String,
    val property: Property, val brand: InverterBrand, val inverterLabel: String, val inverterKw: Double,
    val arrayKwp: Double, val panelSummary: String, val batteryCapacityKwh: Double, val batterySummary: String,
    val batteryReservePercent: Int, val commissionedOn: LocalDate
) {
    val location: String get() = "${property.suburb}, ${property.city}"
    val installerName: String get() = installer.name
}

/** Instantaneous power in kW. Battery is positive while charging; grid is positive while importing. */
data class PowerReading(
    val at: LocalDateTime, val solarKw: Double, val loadKw: Double, val batteryKw: Double,
    val gridKw: Double, val batteryPercent: Int, val gridAvailable: Boolean
)
/** Accumulated energy in kWh over a period. Battery and grid flows are kept as separate directions. */
data class EnergyTotals(
    val solarKwh: Double = 0.0, val loadKwh: Double = 0.0, val gridImportKwh: Double = 0.0,
    val gridExportKwh: Double = 0.0, val batteryChargeKwh: Double = 0.0, val batteryDischargeKwh: Double = 0.0
) {
    operator fun plus(other: EnergyTotals) = EnergyTotals(
        solarKwh + other.solarKwh, loadKwh + other.loadKwh, gridImportKwh + other.gridImportKwh,
        gridExportKwh + other.gridExportKwh, batteryChargeKwh + other.batteryChargeKwh,
        batteryDischargeKwh + other.batteryDischargeKwh)
    /** Sources minus sinks. Zero for a consistent series; conversion losses are not modelled. */
    val balanceErrorKwh: Double get() =
        solarKwh + gridImportKwh + batteryDischargeKwh - loadKwh - gridExportKwh - batteryChargeKwh
    /** Share of home energy not imported from the grid. */
    val selfSufficiency: Double? get() = if (loadKwh <= 0.0) null else ((loadKwh - gridImportKwh) / loadKwh).coerceIn(0.0, 1.0)
    companion object { val ZERO = EnergyTotals() }
}
data class TelemetrySnapshot(
    val installationId: String, val latest: PowerReading?, val freshness: Freshness, val simulated: Boolean,
    val today: EnergyTotals, val todayCoverage: Double, val checkedAt: LocalDateTime
)
enum class BucketState { COMPLETE, PARTIAL, IN_PROGRESS, NO_DATA, FUTURE, BEFORE_MONITORING }
/** [recordedHours] is the duration with readings, so average power = kWh / recordedHours. */
data class EnergyBucket(
    val label: String, val detailLabel: String, val totals: EnergyTotals?, val recordedHours: Double,
    val coverage: Double, val socEndPercent: Int?, val state: BucketState
)
data class EnergySeries(
    val installationId: String, val period: EnergyPeriod, val title: String, val buckets: List<EnergyBucket>,
    val totals: EnergyTotals, val coverage: Double, val monitoringStartedInPeriod: LocalDate?, val simulated: Boolean
)

enum class EquipmentCategory(val label: String) {
    INVERTER("Inverter"), BATTERY("Battery"), PANELS("Solar array"), MONITORING("Monitoring"), PROTECTION("Protection")
}
enum class HealthStatus(val label: String) { NORMAL("Normal"), ATTENTION("Needs attention"), UNKNOWN("Unknown") }
data class Equipment(
    val id: String, val category: EquipmentCategory, val name: String, val detail: String, val quantity: Int,
    val serial: String, val warrantyId: String?, val status: HealthStatus, val statusNote: String
)
enum class MilestoneStatus(val label: String) { DONE("Complete"), IN_PROGRESS("In progress"), UPCOMING("Upcoming") }
data class Milestone(val id: String, val title: String, val date: LocalDate?, val status: MilestoneStatus, val summary: String, val details: List<String>)
data class Warranty(
    val id: String, val component: String, val provider: String, val start: LocalDate, val end: LocalDate,
    val coverage: String, val conditions: String, val documentId: String?
)
data class InstallationDetails(val milestones: List<Milestone>, val equipment: List<Equipment>, val warranties: List<Warranty>)

enum class DocumentCategory(val label: String) {
    WARRANTY("Warranty"), CERTIFICATE("Certificate"), GUIDE("Guide"), QUOTATION("Quotation"), REPORT("Service report")
}
/** [fileAvailable] is false until an authorized download exists; the demo bundles no document files. */
data class CareDocument(
    val id: String, val title: String, val category: DocumentCategory, val issuedOn: LocalDate,
    val issuedBy: String, val summary: String, val pages: Int, val fileAvailable: Boolean = false
)

enum class InvoiceStatus(val label: String) { DUE("Due"), OVERDUE("Overdue"), PART_PAID("Part paid"), PAID("Paid") }
data class InvoiceLine(val description: String, val quantity: Int, val unitUsd: Double) { val totalUsd: Double get() = quantity * unitUsd }
data class Invoice(val id: String, val title: String, val issuedOn: LocalDate, val dueOn: LocalDate, val lines: List<InvoiceLine>, val paidUsd: Double) {
    val totalUsd: Double get() = lines.sumOf { it.totalUsd }
    val balanceUsd: Double get() = (totalUsd - paidUsd).coerceAtLeast(0.0)
    fun status(today: LocalDate): InvoiceStatus = when {
        balanceUsd < 0.005 -> InvoiceStatus.PAID
        today.isAfter(dueOn) -> InvoiceStatus.OVERDUE
        paidUsd > 0.0 -> InvoiceStatus.PART_PAID
        else -> InvoiceStatus.DUE
    }
}
data class Payment(val id: String, val invoiceId: String, val paidOn: LocalDate, val amountUsd: Double, val method: String, val reference: String)
data class PaymentMethod(val title: String, val lines: List<Pair<String, String>>)
data class PaymentInstructions(val payee: String, val methods: List<PaymentMethod>, val referenceHint: String, val illustrative: Boolean)

enum class RequestType(val label: String) { MAINTENANCE("Maintenance"), FAULT("Fault report"), QUESTION("Question") }
enum class RequestStatus(val label: String, val open: Boolean) {
    SIMULATED("Simulated · not sent", true), RECEIVED("Received", true), SCHEDULED("Scheduled", true),
    IN_PROGRESS("In progress", true), RESOLVED("Resolved", false)
}
data class RequestEvent(val at: LocalDateTime, val title: String, val detail: String)
data class Attachment(val uri: String, val label: String)
/** [simulatedSubmission] marks requests created in this demo session; they were not sent to anyone. */
data class ServiceRequest(
    val id: String, val type: RequestType, val title: String, val description: String, val createdAt: LocalDateTime,
    val status: RequestStatus, val events: List<RequestEvent>, val preferredDate: LocalDate? = null,
    val timeWindow: String? = null, val faultCode: String? = null, val attachments: List<Attachment> = emptyList(),
    val simulatedSubmission: Boolean
)
data class MaintenanceDraft(val service: String, val preferredDate: LocalDate, val timeWindow: String, val notes: String)
data class FaultDraft(val category: String, val faultCode: String, val startedWhen: String, val description: String, val attachments: List<Attachment>)
data class QuestionDraft(val topic: String, val message: String)

enum class NotificationCategory(val label: String) { SYSTEM("System"), SERVICE("Service"), BILLING("Billing"), TIP("Tip") }
enum class LinkTarget { ENERGY, BATTERY, HEALTH, INSTALLATION, INVOICE, DOCUMENT, REQUEST, MAINTENANCE }
data class CareNotification(
    val id: String, val category: NotificationCategory, val title: String, val body: String,
    val at: LocalDateTime, val read: Boolean, val target: LinkTarget? = null, val targetId: String? = null
)

enum class ContactMethod(val label: String) { PHONE("Phone call"), WHATSAPP("WhatsApp"), EMAIL("Email") }
data class CustomerProfile(
    val fullName: String, val preferredName: String, val email: String, val phone: String,
    val preferredContact: ContactMethod, val illustrative: Boolean
)

sealed class CareException(message: String) : Exception(message) {
    class Offline : CareException("No internet connection.")
    class MonitoringUnavailable : CareException("Monitoring is unavailable right now.")
    class RefreshFailed : CareException("The monitoring service did not respond.")
    class NotConfigured : CareException("SegmiQ services are not configured in this build.")
}

/** Tenant IDs supplied by clients are selectors only. The backend must derive authorization
 * from the authenticated principal and validate every resource against that principal. */
interface AuthenticationRepository {
    suspend fun signIn(email: String, password: String): Result<Unit>
    suspend fun signOut()
}
interface InstallationRepository {
    suspend fun installations(): List<Installation>
    suspend fun details(installation: Installation): InstallationDetails
}
interface TelemetryRepository {
    suspend fun snapshot(installation: Installation, forceRefresh: Boolean = false): TelemetrySnapshot
    suspend fun energy(installation: Installation, period: EnergyPeriod): EnergySeries
}
interface PaymentsRepository {
    suspend fun invoices(scope: CustomerScope): List<Invoice>
    suspend fun payments(scope: CustomerScope): List<Payment>
    suspend fun paymentInstructions(scope: CustomerScope): PaymentInstructions
}
interface DocumentsRepository { suspend fun documents(scope: CustomerScope): List<CareDocument> }
interface SupportRepository {
    suspend fun requests(scope: CustomerScope): List<ServiceRequest>
    suspend fun requestMaintenance(scope: CustomerScope, draft: MaintenanceDraft): Result<ServiceRequest>
    suspend fun reportFault(scope: CustomerScope, draft: FaultDraft): Result<ServiceRequest>
    suspend fun askQuestion(scope: CustomerScope, draft: QuestionDraft): Result<ServiceRequest>
}
interface NotificationsRepository {
    suspend fun notifications(scope: CustomerScope): List<CareNotification>
    suspend fun markRead(scope: CustomerScope, ids: Set<String>)
}
interface ProfileRepository {
    suspend fun profile(scope: CustomerScope): CustomerProfile
    suspend fun updateProfile(scope: CustomerScope, preferredName: String, contact: ContactMethod): Result<CustomerProfile>
}
/** Demo-only switches. Production repositories return null. */
interface DemoControls { var scenario: DemoScenario }
interface CareRepository : AuthenticationRepository, InstallationRepository, TelemetryRepository,
    PaymentsRepository, DocumentsRepository, SupportRepository, NotificationsRepository, ProfileRepository {
    val demoControls: DemoControls?
    /** Reference "today" for due dates and warranty status; the device clock in production. */
    fun today(): LocalDate
}
