package com.segmiq.solarcare.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.CareUiState
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.CareNavigator
import com.segmiq.solarcare.ui.navigation.Destination
import com.segmiq.solarcare.ui.theme.*
import kotlin.math.abs

private fun EnergyBucket.averageKw(select: (EnergyTotals) -> Double): Float? =
    totals?.takeIf { recordedHours > 0 }?.let { (select(it) / recordedHours).toFloat() }
private fun EnergyBucket.note(): String? = when (state) {
    BucketState.COMPLETE -> null
    BucketState.PARTIAL -> "Incomplete · readings cover ${coveragePercent(coverage)}"
    BucketState.IN_PROGRESS -> "In progress"
    BucketState.NO_DATA -> "Readings missing for this period"
    BucketState.FUTURE -> "Not reached yet"
    BucketState.BEFORE_MONITORING -> "Before monitoring started"
}
private fun EnergyMetric.select(t: EnergyTotals) = if (this == EnergyMetric.PRODUCTION) t.solarKwh else t.loadKwh

@Composable fun EnergyScreen(state: CareUiState, nav: CareNavigator, onPeriod: (EnergyPeriod) -> Unit, onMetric: (EnergyMetric) -> Unit,
    onRefresh: () -> Unit, onRetry: () -> Unit) {
    val colors = CareTheme.colors
    TelemetryNotice(state, onRefresh)
    PeriodFilter(state.period, onPeriod)
    ChoiceTabs(EnergyMetric.entries.map { it.label }, state.metric.label, { label -> onMetric(EnergyMetric.entries.first { it.label == label }) }, "Energy measure")
    val series = state.energy?.takeIf { it.period == state.period }
    when {
        state.energyLoading || (series == null && state.energyError == null) -> LoadingState("Loading ${state.period.label.lowercase()} readings…")
        state.energyError != null -> StateCard("Energy history unavailable", "${state.energyError} Your saved totals will appear when monitoring responds.",
            "Try again", onRetry, CareIcons.Alert)
        series == null || series.buckets.isEmpty() -> StateCard("No readings yet",
            "This installation hasn't reported any energy readings. Once it does, production and consumption will appear here.",
            "Check again", onRefresh, CareIcons.Chart, Tone.INFO)
        else -> EnergyContent(state, series, nav)
    }
    if (series != null && series.buckets.isNotEmpty()) {
        CareCard {
            Text("Explore your energy", style = MaterialTheme.typography.titleLarge)
            ActionRow("Energy flow", "Where power is going right now", CareIcons.Flow, { nav.open(Destination.FLOW) })
            ActionRow("Battery", "Charge level, power and reserve", CareIcons.Battery, { nav.open(Destination.BATTERY) })
            ActionRow("Equipment status", "Inverter, battery, panels and monitoring", CareIcons.Inverter, { nav.open(Destination.EQUIPMENT) })
            ActionRow("Savings & insights", "Estimated grid energy avoided", CareIcons.Leaf, { nav.open(Destination.INSIGHTS) })
            ActionRow("System health", "Monitoring and equipment checks", CareIcons.Shield, { nav.open(Destination.HEALTH) })
        }
    }
    Text("Simulated demo readings. Power is instantaneous (kW); energy is accumulated over time (kWh).",
        color = colors.textSecondary, style = MaterialTheme.typography.bodySmall)
}

@Composable private fun EnergyContent(state: CareUiState, series: EnergySeries, nav: CareNavigator) {
    val colors = CareTheme.colors
    val metric = state.metric
    val production = metric == EnergyMetric.PRODUCTION
    val color = if (production) colors.solar else colors.consumption
    val otherColor = if (production) colors.consumption else colors.solar
    val day = series.period == EnergyPeriod.DAY
    val defaultIndex = series.buckets.indexOfLast { it.totals != null }.coerceAtLeast(0)
    var selected by rememberSaveable(series.installationId, series.period) { mutableIntStateOf(defaultIndex) }
    val total = metric.select(series.totals)
    CareCard {
        Eyebrow("${series.title.uppercase()} · SIMULATED")
        Measurement(decimal(total), "kWh", color = color, style = MaterialTheme.typography.headlineLarge)
        Text(if (production) "Solar energy produced" else "Energy used by your home", color = Muted)
        if (series.coverage < .999) Text("Incomplete: readings cover ${coveragePercent(series.coverage)} of this period.",
            color = colors.warning, style = MaterialTheme.typography.bodySmall)
        series.monitoringStartedInPeriod?.let { Text("Monitoring started ${it.display()}.", color = Muted, style = MaterialTheme.typography.bodySmall) }
        val points = series.buckets.map { b ->
            ChartPoint(b.label, if (day) b.averageKw(metric::select) else b.totals?.let { metric.select(it).toFloat() }, b.detailLabel, b.note())
        }
        SolarCareEnergyChart(points, selected, { selected = it }, if (day) "kW" else "kWh", color, bars = !day,
            secondary = if (day) series.buckets.map { b -> b.averageKw { t -> if (production) t.loadKwh else t.solarKwh } } else null,
            secondaryColor = otherColor, secondaryLabel = if (production) "Home use" else "Solar",
            primaryLabel = if (production) "Solar" else "Home use",
            description = if (day) "Simulated hourly average power in kilowatts" else "Simulated energy per ${if (series.period == EnergyPeriod.YEAR) "month" else "day"} in kilowatt hours")
        series.buckets.getOrNull(selected)?.let { bucket -> BucketBreakdown(bucket, day) }
    }
    CareCard {
        Eyebrow("${series.title.uppercase()} · ENERGY BALANCE")
        val t = series.totals
        Text("Where your energy came from", style = MaterialTheme.typography.titleMedium)
        DetailRow("Solar", "${decimal(t.solarKwh)} kWh", colors.solar)
        DetailRow("Battery discharge", "${decimal(t.batteryDischargeKwh)} kWh", colors.battery)
        DetailRow("Grid import", "${decimal(t.gridImportKwh)} kWh", colors.grid)
        HorizontalDivider()
        Text("Where it went", style = MaterialTheme.typography.titleMedium)
        DetailRow("Home", "${decimal(t.loadKwh)} kWh", colors.consumption)
        DetailRow("Battery charge", "${decimal(t.batteryChargeKwh)} kWh", colors.battery)
        DetailRow("Grid export", "${decimal(t.gridExportKwh)} kWh", colors.grid)
        t.selfSufficiency?.let { DetailRow("Self-sufficiency", percent(it)) }
        if (state.selected?.property?.gridExport == GridExport.PENDING) Text(
            "Export is limited to zero until net metering is approved, so solar output is reduced once the battery is full.",
            color = Muted, style = MaterialTheme.typography.bodySmall)
        Text("Totals balance without conversion losses, which are not modelled in the demo.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable private fun BucketBreakdown(bucket: EnergyBucket, day: Boolean) {
    val colors = CareTheme.colors
    val t = bucket.totals
    Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = MaterialTheme.shapes.medium) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(bucket.detailLabel, style = MaterialTheme.typography.titleSmall)
            if (t == null) { Text(bucket.note() ?: "No readings", color = Muted, style = MaterialTheme.typography.bodySmall); return@Column }
            if (day) {
                val h = bucket.recordedHours
                DetailRow("Solar (average)", "${decimal(t.solarKwh / h)} kW", colors.solar)
                DetailRow("Home (average)", "${decimal(t.loadKwh / h)} kW", colors.consumption)
            }
            DetailRow("Solar produced", "${decimal(t.solarKwh)} kWh", colors.solar)
            DetailRow("Home used", "${decimal(t.loadKwh)} kWh", colors.consumption)
            DetailRow("Battery charged / discharged", "${decimal(t.batteryChargeKwh)} / ${decimal(t.batteryDischargeKwh)} kWh", colors.battery)
            DetailRow("Grid import / export", "${decimal(t.gridImportKwh)} / ${decimal(t.gridExportKwh)} kWh", colors.grid)
            if (day) bucket.socEndPercent?.let { DetailRow("Battery at end of hour", "$it%") }
            bucket.note()?.let { Text(it, color = colors.warning, style = MaterialTheme.typography.bodySmall) }
        }
    }
}

@Composable fun FlowScreen(state: CareUiState, nav: CareNavigator, onRefresh: () -> Unit) {
    val installation = state.selected ?: return
    val telemetry = state.telemetry
    val reading = telemetry?.latest
    val freshness = state.freshness
    val colors = CareTheme.colors
    TelemetryNotice(state, onRefresh)
    CareCard {
        Eyebrow(when (freshness) {
            Freshness.CURRENT -> "SIMULATED FLOW · NOT LIVE"
            Freshness.STALE -> "SAVED SIMULATED FLOW · NOT CURRENT"
            Freshness.UNAVAILABLE -> "FLOW UNAVAILABLE"
        }, if (freshness == Freshness.CURRENT) Lime else colors.warning)
        Text("Where your power is going", style = MaterialTheme.typography.headlineMedium)
        Text(reading?.let { "Instantaneous power in kW · sample ${it.at.time()}" } ?: "No reading available.", color = Muted)
        EnergyFlowDiagram(reading, freshness, "${installation.brand.label} ${decimal(installation.inverterKw)} kW")
        when {
            freshness == Freshness.STALE -> Text("Animation paused because this reading is not current.", color = colors.warning, style = MaterialTheme.typography.bodySmall)
            !LocalCareMotion.current && reading != null -> Text("Animation is off because system animations are disabled.", color = Muted, style = MaterialTheme.typography.bodySmall)
        }
        if (reading != null) {
            HorizontalDivider()
            val sources = reading.solarKw + reading.gridKw.coerceAtLeast(0.0) + (-reading.batteryKw).coerceAtLeast(0.0)
            val uses = reading.loadKw + (-reading.gridKw).coerceAtLeast(0.0) + reading.batteryKw.coerceAtLeast(0.0)
            DetailRow("Power in (solar + grid + battery)", "${decimal(sources)} kW")
            DetailRow("Power out (home + export + charging)", "${decimal(uses)} kW")
            if (!reading.gridAvailable) Text("The grid is unavailable (load-shedding in this simulation). Solar and battery are supplying the home.",
                color = colors.warning, style = MaterialTheme.typography.bodySmall)
            if (freshness == Freshness.CURRENT && isExportLimited(installation, reading)) Text(
                "Solar output is limited to your home's use because the battery is full and export waits for net-metering approval.",
                color = Muted, style = MaterialTheme.typography.bodySmall)
        }
        Text("Conversion losses are not shown. There is no direct Deye or Growatt connection.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    MetricPair(
        first = { m -> OutlinedButton({ nav.open(Destination.BATTERY) }, m.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Battery details") } },
        second = { m -> OutlinedButton({ nav.openTopLevel(Destination.ENERGY) }, m.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Energy history") } })
}

@Composable fun BatteryScreen(state: CareUiState, nav: CareNavigator, onRefresh: () -> Unit, onPeriod: (EnergyPeriod) -> Unit) {
    val installation = state.selected ?: return
    val telemetry = state.telemetry
    val reading = telemetry?.latest
    val current = state.freshness == Freshness.CURRENT
    val colors = CareTheme.colors
    TelemetryNotice(state, onRefresh)
    CareCard {
        Eyebrow(if (current) "BATTERY · SIMULATED" else "SAVED BATTERY STATUS", Lime)
        val activity = reading?.let { EnergyFlow.battery(it) }
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            BatteryGauge(reading?.batteryPercent, status = if (current) activity?.label ?: "Unknown" else "Not current")
        }
        Text(when {
            reading == null -> "Battery charge is unknown"
            !current -> "Current charge is unknown"
            activity == BatteryActivity.CHARGING -> "Charging at ${decimal(reading.batteryKw)} kW"
            activity == BatteryActivity.DISCHARGING -> "Supplying your home at ${decimal(-reading.batteryKw)} kW"
            reading.batteryPercent <= installation.batteryReservePercent -> "Holding the ${installation.batteryReservePercent}% reserve"
            reading.batteryPercent >= 99 -> "Full"
            else -> "Resting"
        }, style = MaterialTheme.typography.titleLarge)
        DetailRow("Battery", installation.batterySummary)
        DetailRow("Nominal capacity", "${decimal(installation.batteryCapacityKwh)} kWh")
        if (reading != null) {
            DetailRow("Approximate stored energy", "${decimal(EnergyCalculations.batteryEnergyKwh(installation.batteryCapacityKwh, reading.batteryPercent))} kWh")
            val usable = EnergyCalculations.usableBatteryKwh(installation.batteryCapacityKwh, reading.batteryPercent, installation.batteryReservePercent)
            DetailRow("Usable above reserve", "${decimal(usable)} kWh")
            if (current && activity == BatteryActivity.DISCHARGING) EnergyCalculations.backupHours(usable, reading.loadKw)?.let {
                DetailRow("Rough time at current use", "≈ ${decimal(it)} h at ${decimal(reading.loadKw)} kW")
            }
        }
        DetailRow("Reserve setting", "${installation.batteryReservePercent}%")
        Text("Stored energy is an estimate before conversion losses. Backup time depends on demand, temperature and battery condition.",
            color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    telemetry?.let { t ->
        CareCard {
            Eyebrow("TODAY · ACCUMULATED")
            DetailRow("Charged", "${decimal(t.today.batteryChargeKwh)} kWh", colors.battery)
            DetailRow("Discharged", "${decimal(t.today.batteryDischargeKwh)} kWh", colors.battery)
        }
    }
    val day = state.energy?.takeIf { it.period == EnergyPeriod.DAY && it.buckets.isNotEmpty() }
    CareCard {
        Text("Charge level today", style = MaterialTheme.typography.titleLarge)
        if (day != null) {
            var selected by rememberSaveable(day.installationId) { mutableIntStateOf(day.buckets.indexOfLast { it.socEndPercent != null }.coerceAtLeast(0)) }
            SolarCareEnergyChart(day.buckets.map { ChartPoint(it.label, it.socEndPercent?.toFloat(), it.detailLabel, it.note()) },
                selected, { selected = it }, "%", colors.battery, bars = false, description = "Simulated battery charge level at the end of each hour")
        } else {
            Text("The hourly charge curve is part of the Day view.", color = Muted)
            OutlinedButton({ onPeriod(EnergyPeriod.DAY) }, Modifier.heightIn(min = Spacing.touch)) { Text("Show today's charge level") }
        }
    }
    CareCard {
        Eyebrow("BATTERY CARE")
        Text("Keep ventilation clear and ask your installer before changing battery settings.", color = Muted)
        ActionRow("Equipment status", "Battery modules and warranty", CareIcons.Inverter, { nav.open(Destination.EQUIPMENT) })
    }
}

@Composable fun InsightsScreen(state: CareUiState, nav: CareNavigator, onPeriod: (EnergyPeriod) -> Unit, onMetric: (EnergyMetric) -> Unit, onRetry: () -> Unit) {
    PeriodFilter(state.period, onPeriod)
    val series = state.energy?.takeIf { it.period == state.period }
    when {
        state.energyLoading || (series == null && state.energyError == null) -> LoadingState("Calculating estimates…")
        state.energyError != null -> StateCard("Estimates unavailable", state.energyError, "Try again", onRetry, CareIcons.Alert)
        series == null || series.buckets.isEmpty() -> StateCard("No readings yet", "Estimates need energy readings from your installation.", icon = CareIcons.Leaf, tone = Tone.INFO)
        else -> {
            val t = series.totals
            val avoided = (t.loadKwh - t.gridImportKwh).coerceAtLeast(0.0)
            CareCard {
                Eyebrow("ESTIMATED GRID COST AVOIDED · ${series.title.uppercase()}", Lime)
                Text(dollars(EnergyCalculations.avoidedGridCostUsd(t)), style = MaterialTheme.typography.displayLarge)
                Text("Illustrative estimate from simulated readings", color = Muted)
                if (series.coverage < .999) Text("Based on ${coveragePercent(series.coverage)} of readings for this period.", color = CareTheme.colors.warning,
                    style = MaterialTheme.typography.bodySmall)
                HorizontalDivider()
                DetailRow("Home energy not bought from the grid", "${decimal(avoided)} kWh")
                t.selfSufficiency?.let { DetailRow("Self-sufficiency", percent(it)) }
                DetailRow("Solar exported", "${decimal(t.gridExportKwh)} kWh · credit not included")
                DetailRow("Assumed tariff", "US$0.14 / kWh")
                DetailRow("Verified savings", "Unavailable")
                Text("Estimate = (home use − grid import) × assumed tariff. This is not a bill, tariff confirmation, payment credit or financial return.",
                    color = Muted, style = MaterialTheme.typography.bodySmall)
            }
        }
    }
    CareCard {
        Text("Let sunshine do more", style = MaterialTheme.typography.titleLarge)
        Text("Compare when your home uses energy with when solar is producing. Shifting flexible tasks into daylight raises self-sufficiency.", color = Muted)
        TextButton(onClick = { onMetric(EnergyMetric.CONSUMPTION); onPeriod(EnergyPeriod.DAY); nav.openTopLevel(Destination.ENERGY) },
            modifier = Modifier.heightIn(min = Spacing.touch)) { Text("Compare consumption with solar") }
    }
}

@Composable fun HealthScreen(state: CareUiState, nav: CareNavigator, onRefresh: () -> Unit) {
    val details = state.details ?: return
    val telemetry = state.telemetry
    val freshness = state.freshness
    val overall = state.healthStatus
    TelemetryNotice(state, onRefresh)
    CareCard {
        Eyebrow("SIMULATED HEALTH CHECK")
        StatusPill(overall.label, overall.color())
        Text(when (overall) {
            HealthStatus.NORMAL -> "Your demo system looks good"
            HealthStatus.ATTENTION -> "Something needs attention"
            HealthStatus.UNKNOWN -> "Health is unknown without a current reading"
        }, style = MaterialTheme.typography.headlineMedium)
        Text("This screen does not diagnose a real installation.", color = Muted)
        DetailRow("Monitoring", when (freshness) {
            Freshness.CURRENT -> "Reporting · ${telemetry?.latest?.at?.time()}"
            Freshness.STALE -> "Not current · last ${telemetry?.latest?.at?.time()}"
            Freshness.UNAVAILABLE -> if (state.telemetryError != null) "Unavailable" else "No readings yet"
        })
        telemetry?.takeIf { it.latest != null }?.let { DetailRow("Readings received today", percent(it.todayCoverage)) }
        DetailRow("Open fault reports", state.requests.count { it.type == RequestType.FAULT && it.status.open }.toString())
        DetailRow("Real active faults", "Unavailable in demo")
    }
    CareCard {
        Text("Equipment", style = MaterialTheme.typography.titleLarge)
        details.equipment.forEach { item ->
            val status = SystemHealth.effective(item, freshness)
            ActionRow(item.name, item.category.label, equipmentIcon(item.category), { nav.open(Destination.EQUIPMENT) }) { StatusPill(status.label, status.color()) }
        }
    }
    CareCard {
        Text("Something doesn't look right?", style = MaterialTheme.typography.titleLarge)
        Text("Report it to your installer for diagnosis and safe servicing. Never open the inverter or battery yourself.", color = Muted)
        Button(onClick = { nav.open(Destination.FAULT) }, modifier = Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Report a problem") }
        OutlinedButton(onClick = { nav.openTopLevel(Destination.SUPPORT) }, modifier = Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Contact your installer") }
    }
}

fun equipmentIcon(category: EquipmentCategory): ImageVector = when (category) {
    EquipmentCategory.INVERTER -> CareIcons.Inverter
    EquipmentCategory.BATTERY -> CareIcons.Battery
    EquipmentCategory.PANELS -> CareIcons.Solar
    EquipmentCategory.MONITORING -> CareIcons.Wifi
    EquipmentCategory.PROTECTION -> CareIcons.Shield
}

@Composable fun EquipmentScreen(state: CareUiState, nav: CareNavigator, onRefresh: () -> Unit) {
    val installation = state.selected ?: return
    val details = state.details ?: return
    val freshness = state.freshness
    val reading = state.telemetry?.latest
    var expanded by rememberSaveable(installation.id) { mutableStateOf(details.equipment.firstOrNull()?.id ?: "") }
    TelemetryNotice(state, onRefresh)
    details.equipment.forEach { item ->
        val status = SystemHealth.effective(item, freshness)
        val open = expanded == item.id
        CareCard(onClick = { expanded = if (open) "" else item.id }, onClickLabel = if (open) "Collapse" else "Expand") {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                IconDisk(equipmentIcon(item.category), status.color())
                Column(Modifier.weight(1f)) {
                    Text(item.name, style = MaterialTheme.typography.titleMedium)
                    Text(item.detail, color = Muted, style = MaterialTheme.typography.bodySmall)
                }
                StatusPill(status.label, status.color())
            }
            AnimatedVisibility(open) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    HorizontalDivider()
                    DetailRow("Category", item.category.label)
                    DetailRow("Quantity", item.quantity.toString())
                    DetailRow("Serial (demo)", item.serial)
                    DetailRow("Status note", if (status == HealthStatus.UNKNOWN) "No current reading to confirm status." else item.statusNote)
                    equipmentReading(item, reading, freshness, state)?.let { DetailRow("Latest reading", it) }
                    item.warrantyId?.let { id ->
                        details.warranties.firstOrNull { it.id == id }?.let { w ->
                            DetailRow("Warranty until", w.end.display())
                            TextButton({ nav.open(Destination.WARRANTIES) }, Modifier.heightIn(min = Spacing.touch)) { Text("View warranty") }
                        }
                    }
                }
            }
        }
    }
    Text("Status is simulated for the demo. Real equipment status will come from your installer's monitoring service.",
        color = Muted, style = MaterialTheme.typography.bodySmall)
}
private fun equipmentReading(item: Equipment, reading: PowerReading?, freshness: Freshness, state: CareUiState): String? {
    if (reading == null) return null
    val suffix = if (freshness == Freshness.CURRENT) "" else " (not current)"
    return when (item.category) {
        EquipmentCategory.INVERTER -> "${decimal(reading.solarKw)} kW solar · ${decimal(reading.loadKw)} kW to home$suffix"
        EquipmentCategory.BATTERY -> "${reading.batteryPercent}% · ${decimal(abs(reading.batteryKw))} kW ${EnergyFlow.battery(reading).label.lowercase()}$suffix"
        EquipmentCategory.PANELS -> state.telemetry?.today?.let { t ->
            "${decimal(t.solarKwh)} kWh today · ${decimal(t.solarKwh / (state.selected?.arrayKwp ?: 1.0))} kWh per kWp"
        }
        EquipmentCategory.MONITORING -> "Last sample ${reading.at.time()}$suffix"
        EquipmentCategory.PROTECTION -> "Not monitored"
    }
}