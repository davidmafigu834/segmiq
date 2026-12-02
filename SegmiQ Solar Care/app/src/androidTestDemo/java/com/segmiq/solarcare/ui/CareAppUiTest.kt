package com.segmiq.solarcare.ui

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.lifecycle.SavedStateHandle
import androidx.test.espresso.Espresso
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.segmiq.solarcare.data.DemoCareRepository
import com.segmiq.solarcare.domain.*
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDateTime

@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class CareAppUiTest {
    @get:Rule val rule = createComposeRule()

    private class Preferences : AppPreferencesStore {
        override val preferences = MutableStateFlow(AppPreferences(onboardingComplete = true))
        override suspend fun completeOnboarding() { preferences.value = preferences.value.copy(onboardingComplete = true) }
        override suspend fun selectInstallation(id: String) { preferences.value = preferences.value.copy(installationId = id) }
        override suspend fun setTheme(theme: ThemePreference) { preferences.value = preferences.value.copy(theme = theme) }
        override suspend fun setNotifications(value: NotificationPreferences) { preferences.value = preferences.value.copy(notifications = value) }
    }
    private object NoCache : CustomerCache { override suspend fun clear() = Unit }

    private fun launch(): CareViewModel {
        val vm = CareViewModel(DemoCareRepository(clock = { NOW }, latencyMs = 0), Preferences(), NoCache, SavedStateHandle())
        rule.setContent { SolarCareApp(vm) }
        rule.onNodeWithText("Explore demo").performScrollTo().performClick()
        rule.waitUntil(15_000) { vm.state.value.run { telemetry != null && !contentLoading } }
        rule.waitForIdle()
        return vm
    }

    @Test fun bottomNavigationDetailRoutesAndBack() {
        val vm = launch()
        rule.onNodeWithTag("page_home").assertExists()
        rule.onNodeWithTag("nav_energy").performClick()
        rule.onNodeWithTag("page_energy").assertExists()
        rule.onNodeWithText("Week").performClick()
        rule.waitUntil(15_000) { vm.state.value.energy?.period == EnergyPeriod.WEEK }

        rule.onNodeWithTag("nav_payments").performClick()
        rule.onNodeWithTag("page_payments").assertExists()
        rule.onNodeWithText("INV-A-1004", substring = true).performScrollTo().performClick()
        rule.onNodeWithTag("page_invoice/{id}").assertExists()
        rule.onNodeWithText("Payments applied").performScrollTo().assertIsDisplayed()
        Espresso.pressBack()
        rule.onNodeWithTag("page_payments").assertExists()
        rule.onNodeWithTag("nav_home").performClick()
        rule.onNodeWithTag("page_home").assertExists()
    }

    @Test fun switchingInstallationUpdatesHome() {
        val vm = launch()
        rule.onNodeWithText("Switch home").performClick()
        rule.onNodeWithText("Westgate, Harare").performClick()
        rule.waitUntil(15_000) { vm.state.value.run { selected?.id == "demo-westgate" && telemetry?.installationId == "demo-westgate" } }
        rule.onNodeWithText("Westgate, Harare · Growatt", substring = true).assertExists()
        rule.onNodeWithTag("nav_payments").performClick()
        rule.onNodeWithText("Payment overdue").assertIsDisplayed()
        rule.onNodeWithText("INV-B-2002 · issued", substring = true).performScrollTo().assertIsDisplayed()
    }

    @Test fun faultReportCreatesSimulatedRequest() {
        val vm = launch()
        rule.onNodeWithTag("nav_support").performClick()
        rule.onNodeWithText("Report an inverter problem").performScrollTo().performClick()
        rule.onNodeWithTag("page_fault").assertExists()
        rule.onAllNodes(hasSetTextAction())[1].performScrollTo().performTextInput("The inverter is beeping and shows an alarm")
        rule.onNodeWithText("Save fault report").performScrollTo().performClick()
        rule.waitUntil(15_000) { vm.state.value.requests.any { it.simulatedSubmission } }
        rule.waitUntil(5_000) { rule.onAllNodesWithTag("page_request/{id}").fetchSemanticsNodes().isNotEmpty() }
        rule.onNodeWithText("Simulated request").assertExists()
        Espresso.closeSoftKeyboard()
        Espresso.pressBack()
        rule.onNodeWithTag("page_support").assertExists()
        rule.onNodeWithText("The inverter is beeping", substring = true).assertDoesNotExist()
        val id = vm.state.value.requests.first { it.simulatedSubmission }.id
        rule.onNodeWithText("$id ·", substring = true).performScrollTo().assertIsDisplayed()
    }

    @Test fun notificationsCanBeMarkedRead() {
        val vm = launch()
        assertTrue(vm.state.value.unreadCount > 0)
        rule.onNodeWithContentDescription("Notifications", substring = true).performClick()
        rule.onNodeWithTag("page_notifications").assertExists()
        rule.onNodeWithText("Mark all as read").performClick()
        rule.waitUntil(5_000) { vm.state.value.unreadCount == 0 }
        rule.onNodeWithText("Mark all as read").assertDoesNotExist()
    }

    @Test fun themePreferenceCanBeChanged() {
        val vm = launch()
        rule.onNodeWithTag("nav_profile").performClick()
        rule.onNodeWithText("Light").performScrollTo().performClick()
        rule.waitUntil(5_000) { vm.state.value.preferences.theme == ThemePreference.LIGHT }
        rule.onNodeWithText("Sign out of demo").performScrollTo().performClick()
        rule.onNodeWithText("Sign out").performClick()
        rule.waitUntil(5_000) { !vm.state.value.sessionActive }
        rule.onNodeWithText("Explore demo").assertExists()
    }

    companion object { val NOW: LocalDateTime = LocalDateTime.of(2026, 10, 29, 12, 7) }
}
