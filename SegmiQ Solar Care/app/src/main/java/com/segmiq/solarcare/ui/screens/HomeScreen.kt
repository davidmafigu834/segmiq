package com.segmiq.solarcare.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.CareUiState
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.CareNavigator
import com.segmiq.solarcare.ui.navigation.Destination
import com.segmiq.solarcare.ui.theme.*
import java.time.Duration
import java.time.LocalTime
import kotlin.math.abs

@Composable fun HomeScreen(state: CareUiState, nav: CareNavigator, onSelect: (Installation) -> Unit, onRefresh: () -> Unit) {
    val installation = state.selected ?: return
    val telemetry = state.telemetry
    val reading = telemetry?.latest
    val freshness = state.freshness
    val colors = CareTheme.colors
    val name = state.profile?.preferredName ?: installation.customerName.substringBefore(' ')
    val hour = telemetry?.checkedAt?.hour ?: LocalTime.now().hour
    val greeting = when (hour) { in 5..11 -> "Good morning,"; in 12..17 -> "Good afternoon,"; else -> "Good evening," }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(greeting, color = Muted, style = MaterialTheme.typography.bodyMedium)
                Text(name, style = MaterialTheme.typography.headlineLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            NotificationBell(state.unreadCount) { nav.open(Destination.NOTIFICATIONS) }
            Spacer(Modifier.width(4.dp))
            Avatar(state.profile?.fullName ?: installation.customerName) { nav.openTopLevel(Destination.PROFILE) }
        }
        PropertySelector(state, onSelect)
    }
    SolarCarePhotoHeader(height = 172.dp) {
        Column(Modifier.align(Alignment.BottomStart).padding(16.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            val (badge, badgeColor) = statusBadge(state)
            StatusBadge(badge, badgeColor)
            Text("My solar home", style = MaterialTheme.typography.headlineSmall, color = CarePalette.Text)
            Text("${installation.inverterLabel} · ${decimal(installation.arrayKwp)} kWp solar", style = MaterialTheme.typography.bodySmall, color = CarePalette.Text)
        }
    }
    TelemetryNotice(state, onRefresh)
    ServicePanel(onClick = { nav.open(Destination.FLOW) }, onClickLabel = "Open energy flow") {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("Your system at a glance", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
            if (state.refreshing) CircularProgressIndicator(Modifier.padding(12.dp).size(24.dp), strokeWidth = 2.dp)
            else IconButton(onClick = onRefresh) { Icon(CareIcons.Refresh, "Refresh demo readings", Modifier.size(20.dp)) }
        }
        if (reading != null) {
            val current = freshness == Freshness.CURRENT
            MetricPair(
                first = { HomeMetric(if (current) "Solar now" else "Solar (saved)", decimal(reading.solarKw), "kW", CareIcons.Solar, CarePalette.DeepGreen, it) },
                second = { HomeMetric("Home usage", decimal(reading.loadKw), "kW", CareIcons.Home, Color(0xFFB45F00), it) })
            HorizontalDivider()
            MetricPair(
                first = { HomeMetric("Battery charge", reading.batteryPercent.toString(), "%", CareIcons.Battery, Color(0xFF5A7300), it) },
                second = {
                    val label = when {
                        !reading.gridAvailable -> "Grid unavailable"
                        reading.gridKw < -EnergyFlow.THRESHOLD_KW -> "ZESA export"
                        else -> "ZESA import"
                    }
                    HomeMetric(label, if (reading.gridAvailable) decimal(abs(reading.gridKw)) else "—", if (reading.gridAvailable) "kW" else "",
                        CareIcons.Grid, Color(0xFF1F6FC4), it)
                })
        } else Text(if (state.telemetryError != null) "Monitoring is unavailable. Current output is unknown." else "No readings have been received yet.",
            style = MaterialTheme.typography.bodyMedium)
        if (reading != null && freshness == Freshness.CURRENT && isExportLimited(installation, reading))
            Text("Solar is matching your home's use: the battery is full and export waits for net-metering approval.",
                style = MaterialTheme.typography.bodySmall, color = CarePalette.InkSecondary)
        Text(sampleLabel(telemetry), style = MaterialTheme.typography.bodySmall, color = CarePalette.InkSecondary)
    }
    if (reading != null) {
        val activity = EnergyFlow.battery(reading)
        val current = freshness == Freshness.CURRENT
        CareCard(onClick = { nav.open(Destination.BATTERY) }, onClickLabel = "Open battery details") {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                IconDisk(CareIcons.Battery, colors.battery)
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(if (!current) "Battery status may have changed" else when (activity) {
                        BatteryActivity.CHARGING -> "Your battery is charging"
                        BatteryActivity.DISCHARGING -> "Your battery is powering your home"
                        BatteryActivity.IDLE -> if (reading.batteryPercent <= installation.batteryReservePercent) "Battery is holding its reserve" else "Your battery is resting"
                    }, style = MaterialTheme.typography.titleMedium)
                    val usable = EnergyCalculations.usableBatteryKwh(installation.batteryCapacityKwh, reading.batteryPercent, installation.batteryReservePercent)
                    Text("${reading.batteryPercent}% · ${decimal(abs(reading.batteryKw))} kW · ${decimal(usable)} kWh usable above reserve",
                        color = Muted, style = MaterialTheme.typography.bodySmall)
                }
                Icon(CareIcons.Chevron, null, Modifier.size(18.dp), tint = Muted)
            }
        }
    }
    val health = state.healthStatus
    CareCard(onClick = { nav.open(Destination.HEALTH) }, onClickLabel = "Open system health") {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            IconDisk(CareIcons.Shield, health.color())
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("System health", style = MaterialTheme.typography.titleMedium)
                Text(when (health) {
                    HealthStatus.NORMAL -> "All monitored equipment looks normal in this simulation."
                    HealthStatus.ATTENTION -> attentionSummary(
                        state.details?.equipment?.count { SystemHealth.effective(it, freshness) == HealthStatus.ATTENTION } ?: 0,
                        state.requests.count { it.type == RequestType.FAULT && it.status.open })
                    HealthStatus.UNKNOWN -> "Unknown without a current reading."
                }, color = Muted, style = MaterialTheme.typography.bodySmall)
            }
            StatusPill(health.label, health.color())
        }
    }
    SectionTitle("Today's energy", "Energy") { nav.openTopLevel(Destination.ENERGY) }
    CareCard(onClick = { nav.openTopLevel(Destination.ENERGY) }, onClickLabel = "Open energy monitoring") {
        val today = telemetry?.today
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Eyebrow("SOLAR PRODUCED TODAY")
                Measurement(today?.let { decimal(it.solarKwh) } ?: "—", "kWh", color = EnergyColors.Solar)
            }
            IconDisk(CareIcons.Sun, EnergyColors.Solar)
        }
        state.energy?.takeIf { it.period == EnergyPeriod.DAY && it.buckets.isNotEmpty() }?.let { series ->
            MiniProductionChart(series.buckets.map { b -> b.totals?.let { t -> (t.solarKwh / b.recordedHours.coerceAtLeast(1e-6)).toFloat() } })
        }
        if (telemetry != null && today != null) {
            DetailRow("Home used", "${decimal(today.loadKwh)} kWh")
            DetailRow("Bought from grid", "${decimal(today.gridImportKwh)} kWh")
            if (installation.property.gridExport == GridExport.APPROVED) DetailRow("Exported to grid", "${decimal(today.gridExportKwh)} kWh")
            today.selfSufficiency?.let { DetailRow("Self-sufficiency", percent(it)) }
            if (telemetry.todayCoverage < .999) Text("Incomplete: readings cover ${coveragePercent(telemetry.todayCoverage)} of today so far.",
                color = colors.warning, style = MaterialTheme.typography.bodySmall)
        }
        Text("Energy accumulated since midnight, in kWh · simulated.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    SectionTitle("Everything within reach")
    MetricPair(
        first = { ActionTile("Energy flow", CareIcons.Flow, { nav.open(Destination.FLOW) }, it, EnergyColors.Solar) },
        second = { ActionTile("My installation", CareIcons.Solar, { nav.open(Destination.INSTALLATION) }, it) })
    MetricPair(
        first = { ActionTile("Report a problem", CareIcons.Alert, { nav.open(Destination.FAULT) }, it, colors.warning) },
        second = { ActionTile("Book a service", CareIcons.Calendar, { nav.open(Destination.MAINTENANCE) }, it, EnergyColors.Grid) })
    CareCard {
        ActionRow(installation.installerName, "Your installation partner · ${installation.installer.contact.hours}", CareIcons.Support,
            { nav.openTopLevel(Destination.SUPPORT) })
    }
}

@Composable fun NotificationBell(unread: Int, onClick: () -> Unit) {
    val description = if (unread > 0) "Notifications, $unread unread" else "Notifications"
    IconButton(onClick = onClick, modifier = Modifier.semantics { contentDescription = description }) {
        BadgedBox(badge = { if (unread > 0) Badge(containerColor = CareTheme.colors.accent, contentColor = CareTheme.colors.onAccent) { Text(unread.toString()) } }) {
            Icon(CareIcons.Bell, null, Modifier.size(23.dp))
        }
    }
}

@Composable private fun statusBadge(state: CareUiState): Pair<String, Color> {
    val telemetry = state.telemetry
    return when {
        state.telemetryError != null -> "Monitoring unavailable" to CarePalette.Warning
        telemetry?.latest == null -> "No readings yet" to CarePalette.Secondary
        telemetry.freshness == Freshness.STALE -> "Saved reading · not current" to CarePalette.Warning
        else -> "Simulated · ${telemetry.latest.at.time()} · not live" to CarePalette.Lime
    }
}
fun attentionSummary(equipment: Int, openFaults: Int): String {
    val parts = buildList {
        if (equipment > 0) add(if (equipment == 1) "1 equipment item needs attention" else "$equipment equipment items need attention")
        if (openFaults > 0) add(if (openFaults == 1) "1 fault report is open" else "$openFaults fault reports are open")
    }
    return if (parts.isEmpty()) "Needs attention." else parts.joinToString(" · ") + "."
}

/** Zero-export curtailment: no export allowed, battery full and solar only covering the home. */
fun isExportLimited(installation: Installation, reading: PowerReading): Boolean =
    installation.property.gridExport == GridExport.PENDING && reading.batteryPercent >= 99 &&
        reading.solarKw > EnergyFlow.THRESHOLD_KW && abs(reading.gridKw) <= EnergyFlow.THRESHOLD_KW &&
        abs(reading.solarKw - reading.loadKw) <= EnergyFlow.THRESHOLD_KW

fun sampleLabel(telemetry: TelemetrySnapshot?): String {
    val latest = telemetry?.latest ?: return "No sample received"
    return when (telemetry.freshness) {
        Freshness.CURRENT -> "Simulated sample · ${latest.at.time()} · no live connection"
        Freshness.STALE -> "Saved simulated sample from ${latest.at.time()} · ${age(latest, telemetry)} old"
        Freshness.UNAVAILABLE -> "No current sample"
    }
}
fun age(reading: PowerReading, telemetry: TelemetrySnapshot): String {
    val minutes = Duration.between(reading.at, telemetry.checkedAt).toMinutes().coerceAtLeast(0)
    return if (minutes < 60) "$minutes min" else "${minutes / 60} h ${minutes % 60} min"
}

/** Shared banner for unavailable, missing, stale and failed-refresh telemetry. */
@Composable fun TelemetryNotice(state: CareUiState, onRefresh: () -> Unit) {
    val telemetry = state.telemetry
    when {
        state.telemetryError != null -> NoticeBanner("Monitoring unavailable",
            "${state.telemetryError} Current output and system health are unknown.", Tone.WARNING, CareIcons.Alert, "Retry", onRefresh)
        telemetry == null -> Unit
        telemetry.latest == null -> NoticeBanner("No readings yet",
            "This installation hasn't reported any readings. Your installer can check the monitoring connection.", Tone.INFO, CareIcons.Wifi, "Check again", onRefresh)
        telemetry.freshness == Freshness.STALE -> NoticeBanner("Showing saved readings",
            "Last simulated sample ${telemetry.latest.at.time()}, ${age(telemetry.latest, telemetry)} old. Current output is unknown.",
            Tone.WARNING, CareIcons.Wifi, "Retry", onRefresh)
        state.lastRefreshFailed -> NoticeBanner("Refresh failed",
            "Showing readings from ${telemetry.latest.at.time()}.", Tone.WARNING, CareIcons.Refresh, "Retry", onRefresh)
    }
}

@Composable private fun HomeMetric(label: String, value: String, unit: String, icon: ImageVector, color: Color, modifier: Modifier) {
    Column(modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            IconDisk(icon, color, size = 28.dp)
            Text(label, style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
        }
        Measurement(value, unit, style = MaterialTheme.typography.headlineSmall)
    }
}

@Composable fun PropertySelector(state: CareUiState, onSelect: (Installation) -> Unit) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    val selected = state.selected ?: return
    Box {
        Row(Modifier.fillMaxWidth().heightIn(min = Spacing.touch)
            .clickable(role = Role.Button, onClickLabel = "Change installation", enabled = state.installations.size > 1) { expanded = true },
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(CareIcons.Pin, null, Modifier.size(16.dp), tint = Muted)
            Text("${selected.location} · ${selected.brand.label}", style = MaterialTheme.typography.bodySmall, color = Muted,
                modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (state.installations.size > 1) Text("Switch home", style = MaterialTheme.typography.labelMedium, color = Lime)
        }
        DropdownMenu(expanded, { expanded = false }) {
            state.installations.forEach { item ->
                DropdownMenuItem(
                    text = {
                        Column {
                            Text(item.location, style = MaterialTheme.typography.titleSmall)
                            Text("${item.inverterLabel} · ${item.installerName}", style = MaterialTheme.typography.bodySmall)
                        }
                    },
                    leadingIcon = { if (item.id == selected.id) Icon(CareIcons.Check, "Selected", Modifier.size(18.dp)) else Spacer(Modifier.size(18.dp)) },
                    onClick = { expanded = false; onSelect(item) })
            }
        }
    }
}
