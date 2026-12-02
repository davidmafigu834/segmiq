package com.segmiq.solarcare.data
import android.content.Context
import com.segmiq.solarcare.domain.AppPreferences
import com.segmiq.solarcare.domain.AppPreferencesStore
import com.segmiq.solarcare.domain.NotificationPreferences
import com.segmiq.solarcare.domain.ThemePreference
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import androidx.datastore.preferences.core.emptyPreferences
import java.io.IOException
import javax.inject.Inject
import javax.inject.Singleton
private val Context.carePreferences by preferencesDataStore("solar_care_preferences")
@Singleton
class PreferencesStore @Inject constructor(@param:ApplicationContext private val context: Context) : AppPreferencesStore {
    private val onboarding = booleanPreferencesKey("onboarding_complete")
    private val installation = stringPreferencesKey("selected_installation")
    private val theme = stringPreferencesKey("theme")
    private val systemAlerts = booleanPreferencesKey("important_alerts")
    private val serviceUpdates = booleanPreferencesKey("service_updates")
    private val billingReminders = booleanPreferencesKey("billing_reminders")
    private val energyTips = booleanPreferencesKey("energy_tips")
    override val preferences = context.carePreferences.data.catch { if (it is IOException) emit(emptyPreferences()) else throw it }
        .map { prefs ->
            val defaults = NotificationPreferences()
            AppPreferences(
                onboardingComplete = prefs[onboarding] ?: false,
                installationId = prefs[installation],
                theme = ThemePreference.entries.firstOrNull { it.name == prefs[theme] } ?: ThemePreference.DARK,
                notifications = NotificationPreferences(
                    prefs[systemAlerts] ?: defaults.systemAlerts, prefs[serviceUpdates] ?: defaults.serviceUpdates,
                    prefs[billingReminders] ?: defaults.billingReminders, prefs[energyTips] ?: defaults.energyTips))
        }
    override suspend fun completeOnboarding() { context.carePreferences.edit { it[onboarding] = true } }
    override suspend fun selectInstallation(id: String) { context.carePreferences.edit { it[installation] = id } }
    override suspend fun setTheme(theme: ThemePreference) { context.carePreferences.edit { it[this.theme] = theme.name } }
    override suspend fun setNotifications(value: NotificationPreferences) {
        context.carePreferences.edit {
            it[systemAlerts] = value.systemAlerts; it[serviceUpdates] = value.serviceUpdates
            it[billingReminders] = value.billingReminders; it[energyTips] = value.energyTips
        }
    }
}
