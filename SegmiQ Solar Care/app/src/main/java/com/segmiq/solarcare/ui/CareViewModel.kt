package com.segmiq.solarcare.ui
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.segmiq.solarcare.BuildConfig
import com.segmiq.solarcare.domain.*
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import javax.inject.Inject

data class CareUiState(
    val ready: Boolean = false,
    val preferences: AppPreferences = AppPreferences(),
    val sessionActive: Boolean = false,
    val installations: List<Installation> = emptyList(),
    val installationsLoaded: Boolean = false,
    val selected: Installation? = null,
    val contentLoading: Boolean = false,
    val loadError: String? = null,
    val telemetry: TelemetrySnapshot? = null,
    val telemetryError: String? = null,
    val refreshing: Boolean = false,
    val lastRefreshFailed: Boolean = false,
    val energy: EnergySeries? = null,
    val energyLoading: Boolean = false,
    val energyError: String? = null,
    val period: EnergyPeriod = EnergyPeriod.DAY,
    val metric: EnergyMetric = EnergyMetric.PRODUCTION,
    val details: InstallationDetails? = null,
    val invoices: List<Invoice> = emptyList(),
    val payments: List<Payment> = emptyList(),
    val instructions: PaymentInstructions? = null,
    val documents: List<CareDocument> = emptyList(),
    val requests: List<ServiceRequest> = emptyList(),
    val notifications: List<CareNotification> = emptyList(),
    val profile: CustomerProfile? = null,
    val today: LocalDate = LocalDate.now(),
    val scenario: DemoScenario = DemoScenario.NORMAL,
    val submitting: Boolean = false,
    val createdRequestId: String? = null,
    val formError: String? = null,
    val snackbar: String? = null,
    val dialog: String? = null
) {
    val onboardingComplete: Boolean get() = preferences.onboardingComplete
    val noInstallations: Boolean get() = installationsLoaded && installations.isEmpty()
    val unreadCount: Int get() = notifications.count { !it.read }
    val openRequests: Int get() = requests.count { it.status.open }
    val outstandingUsd: Double get() = invoices.sumOf { it.balanceUsd }
    val freshness: Freshness get() = telemetry?.freshness ?: Freshness.UNAVAILABLE
    val healthStatus: HealthStatus get() = SystemHealth.overall(details?.equipment.orEmpty(), freshness,
        requests.count { it.type == RequestType.FAULT && it.status.open })
}

@HiltViewModel
class CareViewModel @Inject constructor(
    private val repository: CareRepository, private val preferences: AppPreferencesStore,
    private val cache: CustomerCache, private val savedState: SavedStateHandle
) : ViewModel() {
    private val mutable = MutableStateFlow(CareUiState(
        period = savedState.get<String>(KEY_PERIOD)?.let { name -> EnergyPeriod.entries.firstOrNull { it.name == name } } ?: EnergyPeriod.DAY,
        metric = savedState.get<String>(KEY_METRIC)?.let { name -> EnergyMetric.entries.firstOrNull { it.name == name } } ?: EnergyMetric.PRODUCTION,
        scenario = repository.demoControls?.scenario ?: DemoScenario.NORMAL,
        today = repository.today()))
    val state = mutable.asStateFlow()
    private var loadJob: Job? = null
    private var energyJob: Job? = null
    private var refreshJob: Job? = null

    init {
        viewModelScope.launch {
            preferences.preferences.collect { pref -> mutable.update { it.copy(ready = true, preferences = pref) } }
        }
        if (savedState.get<Boolean>(KEY_SESSION) == true) startDemo()
    }

    fun completeOnboarding() { viewModelScope.launch { preferences.completeOnboarding() } }

    fun startDemo() {
        if (!BuildConfig.IS_DEMO) { mutable.update { it.copy(dialog = "Demo mode is not available in this build.") }; return }
        savedState[KEY_SESSION] = true
        mutable.update { it.copy(sessionActive = true) }
        loadInstallations(mutable.value.selected?.id)
    }

    fun retry() = loadInstallations(mutable.value.selected?.id)

    private fun loadInstallations(preferredId: String?) {
        loadJob?.cancel(); energyJob?.cancel(); refreshJob?.cancel()
        loadJob = viewModelScope.launch {
            mutable.update { it.copy(contentLoading = true, loadError = null, refreshing = false) }
            try {
                val list = repository.installations()
                if (list.isEmpty()) {
                    cache.clear()
                    mutable.update { it.clearedContent().copy(installations = list, installationsLoaded = true, selected = null, contentLoading = false) }
                    return@launch
                }
                val preferred = preferredId ?: preferences.preferences.first().installationId
                mutable.update { it.copy(installations = list, installationsLoaded = true) }
                loadInstallation(list.firstOrNull { it.id == preferred } ?: list.first())
            } catch (e: CancellationException) { throw e }
            catch (e: Exception) { mutable.update { it.copy(contentLoading = false, loadError = "We couldn't load your installation. ${describe(e)}") } }
        }
    }

    fun selectInstallation(installation: Installation) {
        if (installation.id == mutable.value.selected?.id && mutable.value.loadError == null) return
        loadJob?.cancel(); energyJob?.cancel(); refreshJob?.cancel()
        loadJob = viewModelScope.launch {
            try { loadInstallation(installation) }
            catch (e: CancellationException) { throw e }
            catch (e: Exception) { mutable.update { it.copy(contentLoading = false, loadError = "This installation is unavailable. ${describe(e)}") } }
        }
    }

    private suspend fun loadInstallation(target: Installation) {
        val switching = mutable.value.selected?.id != target.id
        // Customer-bound content is cleared before another installation loads, so nothing leaks between homes.
        if (switching) cache.clear()
        mutable.update {
            (if (switching) it.clearedContent() else it).copy(selected = target, contentLoading = true, loadError = null,
                telemetryError = null, energyError = null, lastRefreshFailed = false, refreshing = false)
        }
        preferences.selectInstallation(target.id)
        val scope = target.scope
        val period = mutable.value.period
        coroutineScope {
            val telemetry = async { attempt { repository.snapshot(target) } }
            val energy = async { attempt { repository.energy(target, period) } }
            val details = async { repository.details(target) }
            val invoices = async { repository.invoices(scope) }
            val payments = async { repository.payments(scope) }
            val instructions = async { repository.paymentInstructions(scope) }
            val documents = async { repository.documents(scope) }
            val requests = async { repository.requests(scope) }
            val notifications = async { repository.notifications(scope) }
            val profile = async { repository.profile(scope) }
            val t = telemetry.await()
            val e = energy.await()
            val loaded = CareUiState(details = details.await(), invoices = invoices.await(), payments = payments.await(),
                instructions = instructions.await(), documents = documents.await(), requests = requests.await(),
                notifications = notifications.await(), profile = profile.await())
            mutable.update { current ->
                if (current.selected?.id != target.id) return@update current
                val samePeriod = current.period == period
                current.copy(
                    telemetry = t.getOrNull(), telemetryError = t.exceptionOrNull()?.let(::describe),
                    energy = if (samePeriod) e.getOrNull() else current.energy,
                    energyError = if (samePeriod) e.exceptionOrNull()?.let(::describe) else current.energyError,
                    details = loaded.details, invoices = loaded.invoices, payments = loaded.payments,
                    instructions = loaded.instructions, documents = loaded.documents, requests = loaded.requests,
                    notifications = loaded.notifications, profile = loaded.profile,
                    today = repository.today(), contentLoading = false)
            }
        }
    }

    fun refresh() {
        val target = mutable.value.selected ?: return
        if (mutable.value.refreshing || mutable.value.contentLoading) return
        refreshJob = viewModelScope.launch {
            mutable.update { it.copy(refreshing = true) }
            val result = attempt { repository.snapshot(target, forceRefresh = true) }
            val energy = if (result.isSuccess) attempt { repository.energy(target, mutable.value.period) } else null
            if (mutable.value.selected?.id != target.id) return@launch
            result.onSuccess { snapshot ->
                mutable.update {
                    it.copy(refreshing = false, telemetry = snapshot, telemetryError = null, lastRefreshFailed = false,
                        energy = energy?.getOrNull() ?: it.energy, energyError = energy?.exceptionOrNull()?.let(::describe),
                        today = repository.today(),
                        snackbar = snapshot.latest?.let { reading -> "Updated · latest simulated sample ${time(reading.at)}" }
                            ?: "Checked · no readings have been received yet.")
                }
            }.onFailure { error ->
                mutable.update {
                    val since = it.telemetry?.latest?.at?.let { at -> " Showing readings from ${time(at)}." } ?: ""
                    it.copy(refreshing = false, lastRefreshFailed = true, snackbar = describe(error) + since)
                }
            }
        }
    }

    /** Background re-read while the app is visible, so freshness and staleness labels stay accurate. Failures stay silent. */
    fun refreshQuietly() {
        val target = mutable.value.selected ?: return
        if (mutable.value.refreshing || mutable.value.contentLoading) return
        refreshJob = viewModelScope.launch {
            val result = attempt { repository.snapshot(target) }
            if (mutable.value.selected?.id != target.id || mutable.value.refreshing) return@launch
            result.onSuccess { snapshot -> mutable.update { it.copy(telemetry = snapshot, telemetryError = null, today = repository.today()) } }
        }
    }

    fun setPeriod(period: EnergyPeriod) {
        if (period == mutable.value.period && mutable.value.energy?.period == period) return
        savedState[KEY_PERIOD] = period.name
        mutable.update { it.copy(period = period) }
        loadEnergy()
    }
    fun setMetric(metric: EnergyMetric) {
        savedState[KEY_METRIC] = metric.name
        mutable.update { it.copy(metric = metric) }
    }
    private fun loadEnergy() {
        val target = mutable.value.selected ?: return
        val period = mutable.value.period
        energyJob?.cancel()
        energyJob = viewModelScope.launch {
            mutable.update { it.copy(energyLoading = true, energyError = null) }
            val result = attempt { repository.energy(target, period) }
            if (mutable.value.selected?.id != target.id || mutable.value.period != period) return@launch
            mutable.update { it.copy(energyLoading = false, energy = result.getOrNull(), energyError = result.exceptionOrNull()?.let(::describe)) }
        }
    }

    fun setScenario(scenario: DemoScenario) {
        val controls = repository.demoControls ?: return
        controls.scenario = scenario
        mutable.update { it.copy(scenario = scenario) }
        loadInstallations(mutable.value.selected?.id)
    }

    fun markRead(ids: Set<String>) {
        val scope = mutable.value.selected?.scope ?: return
        if (ids.isEmpty()) return
        mutable.update { state -> state.copy(notifications = state.notifications.map { if (it.id in ids) it.copy(read = true) else it }) }
        viewModelScope.launch { attempt { repository.markRead(scope, ids) } }
    }
    fun markAllRead() = markRead(mutable.value.notifications.filterNot { it.read }.map { it.id }.toSet())

    fun requestMaintenance(draft: MaintenanceDraft) = submit { repository.requestMaintenance(it, draft) }
    fun reportFault(draft: FaultDraft) = submit { repository.reportFault(it, draft) }
    fun askQuestion(draft: QuestionDraft) = submit { repository.askQuestion(it, draft) }
    private fun submit(block: suspend (CustomerScope) -> Result<ServiceRequest>) {
        val target = mutable.value.selected ?: return
        if (mutable.value.submitting) return
        viewModelScope.launch {
            mutable.update { it.copy(submitting = true, formError = null) }
            val result = attempt { block(target.scope) }.fold({ it }, { Result.failure(it) })
            if (mutable.value.selected?.id != target.id) { mutable.update { it.copy(submitting = false) }; return@launch }
            result.onSuccess { request ->
                val requests = attempt { repository.requests(target.scope) }.getOrNull()
                mutable.update {
                    it.copy(submitting = false, requests = requests ?: (listOf(request) + it.requests), createdRequestId = request.id,
                        snackbar = "Saved on this device only · not sent to ${target.installerName}")
                }
            }.onFailure { error -> mutable.update { it.copy(submitting = false, formError = describe(error)) } }
        }
    }
    fun consumeCreatedRequest() = mutable.update { it.copy(createdRequestId = null) }
    fun clearFormError() = mutable.update { it.copy(formError = null) }

    fun updateProfile(preferredName: String, contact: ContactMethod) {
        val target = mutable.value.selected ?: return
        viewModelScope.launch {
            val result = attempt { repository.updateProfile(target.scope, preferredName, contact) }.fold({ it }, { Result.failure(it) })
            if (mutable.value.selected?.id != target.id) return@launch
            result.onSuccess { profile -> mutable.update { it.copy(profile = profile, formError = null, snackbar = "Preferences saved for this demo session") } }
                .onFailure { error -> mutable.update { it.copy(formError = describe(error)) } }
        }
    }
    fun setTheme(theme: ThemePreference) { viewModelScope.launch { preferences.setTheme(theme) } }
    fun setNotificationPreferences(value: NotificationPreferences) { viewModelScope.launch { preferences.setNotifications(value) } }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            val result = repository.signIn(email, password)
            mutable.update { it.copy(dialog = result.exceptionOrNull()?.message ?: "Sign-in is not enabled yet.") }
        }
    }
    fun signOut() {
        loadJob?.cancel(); energyJob?.cancel(); refreshJob?.cancel()
        savedState[KEY_SESSION] = false
        mutable.update { it.clearedContent().copy(sessionActive = false, installations = emptyList(), installationsLoaded = false, selected = null) }
        viewModelScope.launch {
            repository.signOut(); cache.clear()
            mutable.update { it.copy(scenario = repository.demoControls?.scenario ?: DemoScenario.NORMAL) }
        }
    }
    fun consumeSnackbar() = mutable.update { it.copy(snackbar = null) }
    fun dismissDialog() = mutable.update { it.copy(dialog = null) }

    private fun CareUiState.clearedContent() = copy(
        telemetry = null, telemetryError = null, energy = null, energyError = null, energyLoading = false, details = null,
        invoices = emptyList(), payments = emptyList(), instructions = null, documents = emptyList(), requests = emptyList(),
        notifications = emptyList(), profile = null, lastRefreshFailed = false, refreshing = false, submitting = false,
        createdRequestId = null, formError = null, loadError = null)

    private suspend fun <T> attempt(block: suspend () -> T): Result<T> =
        try { Result.success(block()) } catch (e: CancellationException) { throw e } catch (e: Exception) { Result.failure(e) }

    private fun describe(error: Throwable): String = when (error) {
        is CareException.Offline -> "You're offline. Connect to the internet and try again."
        is CareException.MonitoringUnavailable -> "Monitoring is unavailable right now."
        is CareException.RefreshFailed -> "Refresh failed. The monitoring service did not respond."
        is CareException.NotConfigured -> "SegmiQ services are not configured in this build."
        is IllegalArgumentException -> error.message ?: "Check the details and try again."
        else -> "Something went wrong. Please try again."
    }

    companion object {
        private const val KEY_SESSION = "session_active"
        private const val KEY_PERIOD = "energy_period"
        private const val KEY_METRIC = "energy_metric"
        private val TIME = DateTimeFormatter.ofPattern("HH:mm")
        fun time(at: LocalDateTime): String = at.format(TIME)
    }
}
