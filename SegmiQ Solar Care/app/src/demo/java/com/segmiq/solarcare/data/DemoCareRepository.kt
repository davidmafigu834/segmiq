package com.segmiq.solarcare.data

import com.segmiq.solarcare.domain.*
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.time.LocalDateTime
import java.time.ZoneId
import javax.inject.Singleton

/**
 * Simulated, explicitly labelled demo data. Never a vendor API or production telemetry source.
 * Session state (requests, read flags, profile edits) lives here so a backend can replace it later.
 */
class DemoCareRepository(
    private val clock: () -> LocalDateTime = { LocalDateTime.now(HARARE) },
    private val latencyMs: Long = 450,
    private val computeDispatcher: CoroutineDispatcher = Dispatchers.Default
) : CareRepository, DemoControls {
    @Volatile override var scenario: DemoScenario = DemoScenario.NORMAL
    override val demoControls: DemoControls get() = this

    private val fixtures = DemoFixtures(clock().toLocalDate())
    private val homes = fixtures.homes
    private val engines = homes.associate { it.installation.id to DemoTelemetryEngine(it.simulation) }
    private val engineLock = Mutex()
    private val sessionLock = Mutex()
    private val sessionRequests = HashMap<String, MutableList<ServiceRequest>>()
    private val readIds = HashMap<String, MutableSet<String>>()
    private var editedProfile: CustomerProfile? = null
    private var requestCounter = 100

    override fun today() = clock().toLocalDate()

    private suspend fun network() {
        val ms = if (scenario == DemoScenario.SLOW_NETWORK) 5_000L else latencyMs
        if (ms > 0) delay(ms)
    }
    private fun home(scope: CustomerScope): DemoHome =
        requireNotNull(homes.firstOrNull { it.installation.scope == scope }) { "Unknown demo scope" }
    private fun home(installation: Installation): DemoHome =
        requireNotNull(homes.firstOrNull { it.installation == installation }) { "Unknown demo installation" }

    override suspend fun signIn(email: String, password: String) =
        Result.failure<Unit>(IllegalStateException("Real sign-in is unavailable. Use Explore demo."))
    override suspend fun signOut() = sessionLock.withLock {
        sessionRequests.clear(); readIds.clear(); editedProfile = null; scenario = DemoScenario.NORMAL
    }

    override suspend fun installations(): List<Installation> {
        network()
        return if (scenario == DemoScenario.NO_INSTALLATIONS) emptyList() else homes.map { it.installation }
    }
    override suspend fun details(installation: Installation): InstallationDetails { network(); return home(installation).details }

    override suspend fun snapshot(installation: Installation, forceRefresh: Boolean): TelemetrySnapshot {
        network()
        val home = home(installation)
        when (scenario) {
            DemoScenario.MONITORING_UNAVAILABLE -> throw CareException.MonitoringUnavailable()
            DemoScenario.REFRESH_FAILS -> if (forceRefresh) throw CareException.RefreshFailed()
            DemoScenario.OFFLINE -> if (forceRefresh) throw CareException.Offline()
            else -> Unit
        }
        val now = clock()
        if (scenario == DemoScenario.NO_READINGS)
            return TelemetrySnapshot(installation.id, null, Freshness.UNAVAILABLE, true, EnergyTotals.ZERO, 0.0, now)
        val cutoff = if (scenario == DemoScenario.OFFLINE) now.minusHours(2) else now
        return compute(home) { engine -> engine.advanceTo(now); engine.snapshot(installation.id, cutoff, now) }
    }

    override suspend fun energy(installation: Installation, period: EnergyPeriod): EnergySeries {
        network()
        val home = home(installation)
        if (scenario == DemoScenario.MONITORING_UNAVAILABLE) throw CareException.MonitoringUnavailable()
        val now = clock()
        if (scenario == DemoScenario.NO_READINGS)
            return EnergySeries(installation.id, period, period.label, emptyList(), EnergyTotals.ZERO, 0.0, null, true)
        val cutoff = if (scenario == DemoScenario.OFFLINE) now.minusHours(2) else now
        return compute(home) { engine -> engine.advanceTo(now); engine.series(installation.id, period, cutoff) }
    }

    private suspend fun <T> compute(home: DemoHome, block: (DemoTelemetryEngine) -> T): T =
        withContext(computeDispatcher) { engineLock.withLock { block(engines.getValue(home.installation.id)) } }

    override suspend fun invoices(scope: CustomerScope): List<Invoice> { network(); return home(scope).invoices }
    override suspend fun payments(scope: CustomerScope): List<Payment> { network(); return home(scope).payments }
    override suspend fun paymentInstructions(scope: CustomerScope): PaymentInstructions { network(); return home(scope).instructions }
    override suspend fun documents(scope: CustomerScope): List<CareDocument> { network(); return home(scope).documents }

    override suspend fun requests(scope: CustomerScope): List<ServiceRequest> {
        network()
        val home = home(scope)
        return sessionLock.withLock { sessionRequests[home.installation.id].orEmpty() + home.requests }.sortedByDescending { it.createdAt }
    }
    override suspend fun requestMaintenance(scope: CustomerScope, draft: MaintenanceDraft): Result<ServiceRequest> {
        network()
        val home = home(scope)
        if (scenario == DemoScenario.OFFLINE) return Result.failure(CareException.Offline())
        if (draft.preferredDate.isBefore(today())) return Result.failure(IllegalArgumentException("Choose a date from today onwards."))
        return record(home, RequestType.MAINTENANCE, draft.service, draft.notes.ifBlank { "No notes added." },
            preferredDate = draft.preferredDate, timeWindow = draft.timeWindow)
    }
    override suspend fun reportFault(scope: CustomerScope, draft: FaultDraft): Result<ServiceRequest> {
        network()
        val home = home(scope)
        if (scenario == DemoScenario.OFFLINE) return Result.failure(CareException.Offline())
        if (draft.description.trim().length < 10) return Result.failure(IllegalArgumentException("Describe the problem in at least 10 characters."))
        if (draft.attachments.size > MAX_ATTACHMENTS) return Result.failure(IllegalArgumentException("Attach up to $MAX_ATTACHMENTS photos."))
        return record(home, RequestType.FAULT, draft.category, "${draft.description.trim()}\n\nStarted: ${draft.startedWhen}",
            faultCode = draft.faultCode.trim().ifBlank { null }, attachments = draft.attachments)
    }
    override suspend fun askQuestion(scope: CustomerScope, draft: QuestionDraft): Result<ServiceRequest> {
        network()
        val home = home(scope)
        if (scenario == DemoScenario.OFFLINE) return Result.failure(CareException.Offline())
        if (draft.message.trim().length < 10) return Result.failure(IllegalArgumentException("Write at least 10 characters."))
        return record(home, RequestType.QUESTION, draft.topic, draft.message.trim())
    }
    private suspend fun record(
        home: DemoHome, type: RequestType, title: String, description: String, preferredDate: java.time.LocalDate? = null,
        timeWindow: String? = null, faultCode: String? = null, attachments: List<Attachment> = emptyList()
    ): Result<ServiceRequest> = sessionLock.withLock {
        val now = clock()
        val request = ServiceRequest("DEMO-SR-${++requestCounter}", type, title, description, now, RequestStatus.SIMULATED,
            listOf(RequestEvent(now, "Saved on this device",
                "Simulated confirmation. Nothing was sent to ${home.installation.installerName}" +
                    if (type == RequestType.MAINTENANCE) " and no appointment is reserved." else ".")),
            preferredDate, timeWindow, faultCode, attachments, simulatedSubmission = true)
        sessionRequests.getOrPut(home.installation.id) { mutableListOf() }.add(0, request)
        Result.success(request)
    }

    override suspend fun notifications(scope: CustomerScope): List<CareNotification> {
        network()
        val home = home(scope)
        if (scenario == DemoScenario.EMPTY_NOTIFICATIONS) return emptyList()
        val read = sessionLock.withLock { readIds[home.installation.id].orEmpty().toSet() }
        return home.notifications.map { it.copy(read = it.read || it.id in read) }.sortedByDescending { it.at }
    }
    override suspend fun markRead(scope: CustomerScope, ids: Set<String>) {
        val home = home(scope)
        sessionLock.withLock { readIds.getOrPut(home.installation.id) { mutableSetOf() }.addAll(ids) }
    }

    override suspend fun profile(scope: CustomerScope): CustomerProfile {
        network()
        home(scope)
        return sessionLock.withLock { editedProfile } ?: fixtures.account
    }
    override suspend fun updateProfile(scope: CustomerScope, preferredName: String, contact: ContactMethod): Result<CustomerProfile> {
        network()
        home(scope)
        val name = preferredName.trim()
        if (name.isEmpty() || name.length > 40) return Result.failure(IllegalArgumentException("Use 1 to 40 characters for your preferred name."))
        return sessionLock.withLock {
            val updated = (editedProfile ?: fixtures.account).copy(preferredName = name, preferredContact = contact)
            editedProfile = updated
            Result.success(updated)
        }
    }

    companion object {
        val HARARE: ZoneId = ZoneId.of("Africa/Harare")
        const val MAX_ATTACHMENTS = 3
    }
}
@Module @InstallIn(SingletonComponent::class)
object RepositoryModule {
    @Provides @Singleton fun repository(): CareRepository = DemoCareRepository()
}
