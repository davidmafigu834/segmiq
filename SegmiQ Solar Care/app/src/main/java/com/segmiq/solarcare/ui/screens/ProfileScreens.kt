package com.segmiq.solarcare.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.BuildConfig
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.CareUiState
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.CareNavigator
import com.segmiq.solarcare.ui.navigation.Destination
import com.segmiq.solarcare.ui.navigation.destination
import com.segmiq.solarcare.ui.theme.*

@Composable fun ProfileScreen(
    state: CareUiState, nav: CareNavigator, onUpdateProfile: (String, ContactMethod) -> Unit, onTheme: (ThemePreference) -> Unit,
    onNotifications: (NotificationPreferences) -> Unit, onScenario: (DemoScenario) -> Unit, onSignOut: () -> Unit
) {
    val profile = state.profile
    val installation = state.selected
    var editing by rememberSaveable { mutableStateOf(false) }
    var confirmSignOut by rememberSaveable { mutableStateOf(false) }
    if (profile != null) CareCard {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Avatar(profile.fullName)
            Column(Modifier.weight(1f)) {
                Text(profile.fullName, style = MaterialTheme.typography.titleLarge)
                Text(profile.email, color = Muted, style = MaterialTheme.typography.bodySmall)
            }
        }
        DetailRow("Preferred name", profile.preferredName)
        DetailRow("Phone", profile.phone)
        DetailRow("Preferred contact", profile.preferredContact.label)
        if (profile.illustrative) Text("Example customer · changes last for this demo session.", color = Muted, style = MaterialTheme.typography.bodySmall)
        OutlinedButton({ editing = true }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Edit preferences") }
    }
    if (installation != null) CareCard {
        Text("Your home", style = MaterialTheme.typography.titleLarge)
        ActionRow("Installation", "${installation.brand.label} ${decimal(installation.inverterKw)} kW · ${installation.location}", CareIcons.Solar,
            { nav.open(Destination.INSTALLATION) })
        ActionRow("Property details", installation.property.type, CareIcons.Pin, { nav.open(Destination.PROPERTY) })
        ActionRow("Documents", "${state.documents.size} documents", CareIcons.Document, { nav.open(Destination.DOCUMENTS) })
        ActionRow("Service requests", "${state.openRequests} open", CareIcons.Tool, { nav.open(Destination.REQUESTS) })
        ActionRow("Notifications", if (state.unreadCount > 0) "${state.unreadCount} unread" else "All caught up", CareIcons.Bell,
            { nav.open(Destination.NOTIFICATIONS) })
    }
    CareCard {
        Text("Appearance", style = MaterialTheme.typography.titleLarge)
        Column(Modifier.selectableGroup()) {
            listOf(ThemePreference.DARK to "Dark", ThemePreference.LIGHT to "Light", ThemePreference.SYSTEM to "Match system").forEach { (value, label) ->
                RadioRow(label, state.preferences.theme == value) { onTheme(value) }
            }
        }
    }
    CareCard {
        Text("Notifications", style = MaterialTheme.typography.titleLarge)
        val n = state.preferences.notifications
        SwitchRow("System alerts", "Faults, outages and monitoring problems", n.systemAlerts) { onNotifications(n.copy(systemAlerts = it)) }
        SwitchRow("Service updates", "Maintenance and request progress", n.serviceUpdates) { onNotifications(n.copy(serviceUpdates = it)) }
        SwitchRow("Billing reminders", "Upcoming and overdue invoices", n.billingReminders) { onNotifications(n.copy(billingReminders = it)) }
        SwitchRow("Energy tips", "Ideas for using more of your solar", n.energyTips) { onNotifications(n.copy(energyTips = it)) }
        Text("Saved on this device. Push notifications are not enabled in the demo.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    if (BuildConfig.IS_DEMO) CareCard {
        Text("Demo scenarios", style = MaterialTheme.typography.titleLarge)
        Text("Preview how the app behaves in different conditions. This section does not exist for real customers.", color = Muted,
            style = MaterialTheme.typography.bodySmall)
        Column(Modifier.selectableGroup()) {
            DemoScenario.entries.forEach { scenario -> RadioRow(scenario.label, state.scenario == scenario, scenario.detail) { onScenario(scenario) } }
        }
    }
    CareCard {
        Text("About", style = MaterialTheme.typography.titleLarge)
        DetailRow("App", "SegmiQ Solar Care ${BuildConfig.VERSION_NAME}")
        DetailRow("Mode", if (BuildConfig.IS_DEMO) "Demo · simulated data" else "Production")
        Text("Readings, invoices, documents and contacts in the demo are examples. Nothing here is connected to a real Deye or Growatt account.",
            color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    OutlinedButton({ confirmSignOut = true }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = CareTheme.colors.critical)) { Text("Sign out of demo") }

    if (editing && profile != null) EditProfileDialog(profile, state.formError, { editing = false }) { name, contact ->
        onUpdateProfile(name, contact); editing = false
    }
    if (confirmSignOut) AlertDialog(onDismissRequest = { confirmSignOut = false },
        title = { Text("Sign out of the demo?") },
        text = { Text("This ends the demo session on this device and clears requests and changes you made. There is no real account to sign out of.") },
        confirmButton = { TextButton({ confirmSignOut = false; onSignOut() }) { Text("Sign out") } },
        dismissButton = { TextButton({ confirmSignOut = false }) { Text("Cancel") } })
}

@Composable private fun EditProfileDialog(profile: CustomerProfile, error: String?, onDismiss: () -> Unit, onSave: (String, ContactMethod) -> Unit) {
    var name by rememberSaveable { mutableStateOf(profile.preferredName) }
    var contact by rememberSaveable { mutableStateOf(profile.preferredContact) }
    val valid = name.trim().length in 1..40
    AlertDialog(onDismissRequest = onDismiss, title = { Text("Edit preferences") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it.take(40) }, Modifier.fillMaxWidth(), singleLine = true, label = { Text("Preferred name") },
                    isError = !valid, supportingText = { Text(if (valid) "${name.trim().length}/40" else "Use 1 to 40 characters") })
                Text("How should your installer contact you?", style = MaterialTheme.typography.titleSmall)
                Column(Modifier.selectableGroup()) { ContactMethod.entries.forEach { RadioRow(it.label, contact == it) { contact = it } } }
                error?.let { Text(it, color = CareTheme.colors.critical, style = MaterialTheme.typography.bodySmall) }
            }
        },
        confirmButton = { TextButton({ onSave(name.trim(), contact) }, enabled = valid) { Text("Save") } },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}

@Composable private fun RadioRow(label: String, selected: Boolean, detail: String? = null, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = Spacing.touch).selectable(selected, role = Role.RadioButton, onClick = onClick).padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        RadioButton(selected, onClick = null)
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.bodyLarge)
            detail?.let { Text(it, color = Muted, style = MaterialTheme.typography.bodySmall) }
        }
    }
}

@Composable private fun SwitchRow(title: String, detail: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = Spacing.touch).toggleable(checked, role = Role.Switch, onValueChange = onChange),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge)
            Text(detail, color = Muted, style = MaterialTheme.typography.bodySmall)
        }
        Switch(checked, onCheckedChange = null)
    }
}

@Composable fun NotificationsScreen(state: CareUiState, nav: CareNavigator, onRead: (Set<String>) -> Unit, onReadAll: () -> Unit) {
    var filter by rememberSaveable { mutableStateOf("All") }
    if (state.notifications.isEmpty()) {
        StateCard("No notifications", "You're all caught up. Alerts about your system, service and billing will appear here.", icon = CareIcons.Bell, tone = Tone.INFO)
        return
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f)) { FilterRow(listOf("All", "Unread"), filter) { filter = it } }
        if (state.unreadCount > 0) TextButton(onReadAll, Modifier.heightIn(min = Spacing.touch)) { Text("Mark all as read") }
    }
    val shown = state.notifications.filter { filter == "All" || !it.read }.sortedByDescending { it.at }
    if (shown.isEmpty()) CareCard { Text("No unread notifications", style = MaterialTheme.typography.titleMedium) }
    shown.forEach { notification ->
        val link = notification.target?.destination(notification.targetId)
        CareCard(onClick = {
            if (!notification.read) onRead(setOf(notification.id))
            link?.let { (destination, id) -> if (id != null) nav.open(destination, id) else nav.open(destination) }
        }, onClickLabel = if (link != null) "Open" else "Mark as read") {
            Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                IconDisk(notificationIcon(notification.category), if (notification.read) CareTheme.colors.muted else Lime)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(notification.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        if (!notification.read) StatusPill("New", Lime)
                    }
                    Text(notification.body, style = MaterialTheme.typography.bodyMedium)
                    Text("${notification.category.label} · ${notification.at.display()}", color = Muted, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
    Text("Example notifications for the demo.", color = Muted, style = MaterialTheme.typography.bodySmall)
}
private fun notificationIcon(category: NotificationCategory) = when (category) {
    NotificationCategory.SYSTEM -> CareIcons.Shield
    NotificationCategory.SERVICE -> CareIcons.Tool
    NotificationCategory.BILLING -> CareIcons.Payment
    NotificationCategory.TIP -> CareIcons.Leaf
}
