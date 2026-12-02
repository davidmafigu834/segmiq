package com.segmiq.solarcare.domain

import kotlinx.coroutines.flow.Flow

enum class ThemePreference(val label: String) { DARK("Dark"), LIGHT("Light"), SYSTEM("Match device") }
/** Device-level choices for which push alerts to receive. Push delivery is not connected yet. */
data class NotificationPreferences(
    val systemAlerts: Boolean = true, val serviceUpdates: Boolean = true,
    val billingReminders: Boolean = true, val energyTips: Boolean = false
)
data class AppPreferences(
    val onboardingComplete: Boolean = false, val installationId: String? = null,
    val theme: ThemePreference = ThemePreference.DARK, val notifications: NotificationPreferences = NotificationPreferences()
)
interface AppPreferencesStore {
    val preferences: Flow<AppPreferences>
    suspend fun completeOnboarding()
    suspend fun selectInstallation(id: String)
    suspend fun setTheme(theme: ThemePreference)
    suspend fun setNotifications(value: NotificationPreferences)
}
interface CustomerCache { suspend fun clear() }
