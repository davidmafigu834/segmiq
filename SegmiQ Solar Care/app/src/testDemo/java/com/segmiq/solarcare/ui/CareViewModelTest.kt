package com.segmiq.solarcare.ui

import androidx.lifecycle.SavedStateHandle
import com.segmiq.solarcare.data.DemoCareRepository
import com.segmiq.solarcare.domain.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.*
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.time.LocalDateTime

@OptIn(ExperimentalCoroutinesApi::class)
class CareViewModelTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val now = LocalDateTime.of(2026, 10, 29, 14, 7)
    private lateinit var repository: DemoCareRepository
    private lateinit var preferences: Preferences
    private lateinit var cache: Cache

    private class Preferences : AppPreferencesStore {
        override val preferences = MutableStateFlow(AppPreferences(onboardingComplete = true))
        override suspend fun completeOnboarding() { preferences.value = preferences.value.copy(onboardingComplete = true) }
        override suspend fun selectInstallation(id: String) { preferences.value = preferences.value.copy(installationId = id) }
        override suspend fun setTheme(theme: ThemePreference) { preferences.value = preferences.value.copy(theme = theme) }
        override suspend fun setNotifications(value: NotificationPreferences) { preferences.value = preferences.value.copy(notifications = value) }
    }
    private class Cache : CustomerCache {
        var clears = 0
        override suspend fun clear() { clears++ }
    }

    @Before fun setup() {
        Dispatchers.setMain(dispatcher)
        repository = DemoCareRepository(clock = { now }, latencyMs = 0, computeDispatcher = dispatcher)
        preferences = Preferences()
        cache = Cache()
    }
    @After fun teardown() { Dispatchers.resetMain() }

    private fun viewModel(saved: SavedStateHandle = SavedStateHandle()) = CareViewModel(repository, preferences, cache, saved)
    private fun TestScope.started(saved: SavedStateHandle = SavedStateHandle()) = viewModel(saved).also { it.startDemo(); advanceUntilIdle() }
    private val CareViewModel.s get() = state.value

    @Test fun startingTheDemoLoadsTheFirstInstallation() = runTest(dispatcher) {
        val vm = started()
        assertTrue(vm.s.sessionActive)
        assertEquals("demo-borrowdale", vm.s.selected?.id)
        assertEquals(2, vm.s.installations.size)
        assertFalse(vm.s.contentLoading)
        assertEquals("demo-borrowdale", vm.s.telemetry?.installationId)
        assertEquals(EnergyPeriod.DAY, vm.s.energy?.period)
        assertNotNull(vm.s.details)
        assertTrue(vm.s.invoices.isNotEmpty() && vm.s.notifications.isNotEmpty() && vm.s.documents.isNotEmpty())
        assertEquals("demo-borrowdale", preferences.preferences.value.installationId)
    }

    @Test fun switchingInstallationUpdatesEveryScreenConsistently() = runTest(dispatcher) {
        val vm = started()
        val clearsBefore = cache.clears
        vm.selectInstallation(vm.s.installations.first { it.id == "demo-westgate" })
        advanceUntilIdle()
        assertEquals(InverterBrand.GROWATT, vm.s.selected?.brand)
        assertEquals("demo-westgate", vm.s.telemetry?.installationId)
        assertEquals("demo-westgate", vm.s.energy?.installationId)
        assertTrue(vm.s.invoices.all { it.id.startsWith("INV-B") })
        assertTrue(vm.s.requests.none { it.id.startsWith("SR-A") })
        assertEquals("Westgate", vm.s.selected?.property?.suburb)
        assertEquals("Tariro", vm.s.profile?.preferredName)
        assertEquals(clearsBefore + 1, cache.clears)
        assertEquals("demo-westgate", preferences.preferences.value.installationId)
    }

    @Test fun preferredInstallationIsRestoredOnStart() = runTest(dispatcher) {
        preferences.preferences.value = preferences.preferences.value.copy(installationId = "demo-westgate")
        val vm = started()
        assertEquals("demo-westgate", vm.s.selected?.id)
    }

    @Test fun simulatedRequestsAndReadStateSurviveSwitching() = runTest(dispatcher) {
        val vm = started()
        vm.reportFault(FaultDraft("Inverter alarm", "F13", "Today", "Alarm beeping since this morning", emptyList()))
        advanceUntilIdle()
        val id = requireNotNull(vm.s.createdRequestId)
        assertTrue(vm.s.snackbar!!.contains("not sent"))
        assertEquals(RequestStatus.SIMULATED, vm.s.requests.first { it.id == id }.status)
        vm.consumeCreatedRequest()
        assertNull(vm.s.createdRequestId)

        val unread = vm.s.unreadCount
        vm.markRead(setOf(vm.s.notifications.first { !it.read }.id))
        assertEquals(unread - 1, vm.s.unreadCount)

        val home = vm.s.selected!!
        vm.selectInstallation(vm.s.installations.first { it.id != home.id }); advanceUntilIdle()
        assertTrue(vm.s.requests.none { it.id == id })
        vm.selectInstallation(home); advanceUntilIdle()
        assertTrue(vm.s.requests.any { it.id == id })
        assertEquals(unread - 1, vm.s.unreadCount)
        vm.markAllRead()
        assertEquals(0, vm.s.unreadCount)
    }

    @Test fun invalidFormsReportErrorsWithoutCreatingRequests() = runTest(dispatcher) {
        val vm = started()
        val before = vm.s.requests.size
        vm.askQuestion(QuestionDraft("Billing", "short")); advanceUntilIdle()
        assertNotNull(vm.s.formError)
        assertNull(vm.s.createdRequestId)
        assertEquals(before, vm.s.requests.size)
        vm.clearFormError()
        assertNull(vm.s.formError)
    }

    @Test fun periodAndMetricAreRestoredAfterProcessRecreation() = runTest(dispatcher) {
        val saved = SavedStateHandle()
        val vm = started(saved)
        vm.setPeriod(EnergyPeriod.YEAR); vm.setMetric(EnergyMetric.CONSUMPTION); advanceUntilIdle()
        assertEquals(EnergyPeriod.YEAR, vm.s.energy?.period)
        assertEquals(12, vm.s.energy?.buckets?.size)

        val restored = viewModel(saved); advanceUntilIdle()
        assertTrue(restored.s.sessionActive)
        assertEquals(EnergyPeriod.YEAR, restored.s.period)
        assertEquals(EnergyMetric.CONSUMPTION, restored.s.metric)
        assertEquals(EnergyPeriod.YEAR, restored.s.energy?.period)
    }

    @Test fun failedRefreshKeepsLastReadingAndFlagsFailure() = runTest(dispatcher) {
        val vm = started()
        vm.setScenario(DemoScenario.REFRESH_FAILS); advanceUntilIdle()
        val before = vm.s.telemetry
        assertNotNull(before?.latest)
        vm.refresh(); advanceUntilIdle()
        assertTrue(vm.s.lastRefreshFailed)
        assertFalse(vm.s.refreshing)
        assertEquals(before, vm.s.telemetry)
        assertTrue(vm.s.snackbar!!.contains("Refresh failed"))
    }

    @Test fun successfulRefreshReportsSimulatedSample() = runTest(dispatcher) {
        val vm = started()
        vm.refresh(); advanceUntilIdle()
        assertFalse(vm.s.lastRefreshFailed)
        assertTrue(vm.s.snackbar!!.contains("simulated"))
    }

    @Test fun offlineShowsStaleReadingsAndBlocksSubmission() = runTest(dispatcher) {
        val vm = started()
        vm.setScenario(DemoScenario.OFFLINE); advanceUntilIdle()
        assertEquals(Freshness.STALE, vm.s.freshness)
        assertEquals(HealthStatus.UNKNOWN, vm.s.healthStatus)
        vm.requestMaintenance(MaintenanceDraft("Panel cleaning", now.toLocalDate().plusDays(2), "Morning", "")); advanceUntilIdle()
        assertTrue(vm.s.formError!!.contains("offline"))
    }

    @Test fun monitoringOutageStillLoadsCustomerContent() = runTest(dispatcher) {
        val vm = started()
        vm.setScenario(DemoScenario.MONITORING_UNAVAILABLE); advanceUntilIdle()
        assertNull(vm.s.telemetry)
        assertNotNull(vm.s.telemetryError)
        assertNotNull(vm.s.energyError)
        assertNotNull(vm.s.details)
        assertTrue(vm.s.invoices.isNotEmpty())
        assertEquals(Freshness.UNAVAILABLE, vm.s.freshness)
    }

    @Test fun noInstallationsAndEmptyNotificationStates() = runTest(dispatcher) {
        val vm = started()
        vm.setScenario(DemoScenario.EMPTY_NOTIFICATIONS); advanceUntilIdle()
        assertTrue(vm.s.notifications.isEmpty())
        assertEquals(0, vm.s.unreadCount)
        vm.setScenario(DemoScenario.NO_INSTALLATIONS); advanceUntilIdle()
        assertTrue(vm.s.noInstallations)
        assertNull(vm.s.selected)
        assertTrue(vm.s.invoices.isEmpty())
    }

    @Test fun profileAndPreferencesUpdate() = runTest(dispatcher) {
        val vm = started()
        vm.updateProfile("", ContactMethod.EMAIL); advanceUntilIdle()
        assertNotNull(vm.s.formError)
        vm.updateProfile("Tari", ContactMethod.WHATSAPP); advanceUntilIdle()
        assertEquals("Tari", vm.s.profile?.preferredName)
        assertEquals(ContactMethod.WHATSAPP, vm.s.profile?.preferredContact)
        assertNull(vm.s.formError)
        vm.setTheme(ThemePreference.LIGHT)
        vm.setNotificationPreferences(NotificationPreferences(energyTips = true)); advanceUntilIdle()
        assertEquals(ThemePreference.LIGHT, vm.s.preferences.theme)
        assertTrue(vm.s.preferences.notifications.energyTips)
    }

    @Test fun signingOutClearsCustomerDataAndSession() = runTest(dispatcher) {
        val saved = SavedStateHandle()
        val vm = started(saved)
        vm.setScenario(DemoScenario.OFFLINE); advanceUntilIdle()
        vm.signOut(); advanceUntilIdle()
        assertFalse(vm.s.sessionActive)
        assertNull(vm.s.selected)
        assertNull(vm.s.telemetry)
        assertTrue(vm.s.invoices.isEmpty() && vm.s.requests.isEmpty() && vm.s.installations.isEmpty())
        assertEquals(DemoScenario.NORMAL, vm.s.scenario)
        assertEquals(false, saved.get<Boolean>("session_active"))
    }
}
