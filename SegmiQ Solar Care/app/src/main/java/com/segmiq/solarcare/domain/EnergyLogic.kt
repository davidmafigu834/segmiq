package com.segmiq.solarcare.domain

import java.time.Duration
import java.time.LocalDateTime

object EnergyCalculations {
    fun estimatedSavingsUsd(generatedKwh: Double, selfConsumedFraction: Double = 0.78, tariffUsdPerKwh: Double = 0.14): Double {
        require(generatedKwh >= 0 && generatedKwh.isFinite())
        require(selfConsumedFraction in 0.0..1.0 && tariffUsdPerKwh >= 0 && tariffUsdPerKwh.isFinite())
        return generatedKwh * selfConsumedFraction * tariffUsdPerKwh
    }
    /** Grid energy the home did not have to buy: home use minus grid import, priced at an assumed tariff. */
    fun avoidedGridCostUsd(totals: EnergyTotals, tariffUsdPerKwh: Double = 0.14): Double {
        require(tariffUsdPerKwh >= 0 && tariffUsdPerKwh.isFinite())
        return (totals.loadKwh - totals.gridImportKwh).coerceAtLeast(0.0) * tariffUsdPerKwh
    }
    fun batteryEnergyKwh(capacityKwh: Double, percent: Int): Double {
        require(capacityKwh >= 0 && percent in 0..100)
        return capacityKwh * percent / 100.0
    }
    /** Energy available above the reserve, in kWh. */
    fun usableBatteryKwh(capacityKwh: Double, percent: Int, reservePercent: Int): Double {
        require(reservePercent in 0..100)
        return (batteryEnergyKwh(capacityKwh, percent) - batteryEnergyKwh(capacityKwh, reservePercent)).coerceAtLeast(0.0)
    }
    /** Hours the usable battery energy would last at a constant load. Null when the battery is not covering load. */
    fun backupHours(usableKwh: Double, loadKw: Double): Double? = if (loadKw <= 0.05 || usableKwh <= 0.0) null else usableKwh / loadKw
}

object ReadingFreshness {
    val STALE_AFTER: Duration = Duration.ofMinutes(15)
    fun freshness(latestAt: LocalDateTime?, now: LocalDateTime): Freshness = when {
        latestAt == null -> Freshness.UNAVAILABLE
        Duration.between(latestAt, now) > STALE_AFTER -> Freshness.STALE
        else -> Freshness.CURRENT
    }
}

enum class BatteryActivity(val label: String) { CHARGING("Charging"), DISCHARGING("Discharging"), IDLE("Idle") }

/** Directions supported by a reading. Nothing moves unless the reading is current. */
data class FlowState(
    val solarToInverter: Boolean = false, val gridImport: Boolean = false, val gridExport: Boolean = false,
    val batteryCharging: Boolean = false, val batteryDischarging: Boolean = false, val toHome: Boolean = false
) { val anyMotion: Boolean get() = solarToInverter || gridImport || gridExport || batteryCharging || batteryDischarging || toHome }

object EnergyFlow {
    const val THRESHOLD_KW = 0.05
    fun of(reading: PowerReading?, freshness: Freshness): FlowState {
        if (reading == null || freshness != Freshness.CURRENT) return FlowState()
        return FlowState(
            solarToInverter = reading.solarKw > THRESHOLD_KW,
            gridImport = reading.gridKw > THRESHOLD_KW,
            gridExport = reading.gridKw < -THRESHOLD_KW,
            batteryCharging = reading.batteryKw > THRESHOLD_KW,
            batteryDischarging = reading.batteryKw < -THRESHOLD_KW,
            toHome = reading.loadKw > THRESHOLD_KW)
    }
    fun battery(reading: PowerReading): BatteryActivity = when {
        reading.batteryKw > THRESHOLD_KW -> BatteryActivity.CHARGING
        reading.batteryKw < -THRESHOLD_KW -> BatteryActivity.DISCHARGING
        else -> BatteryActivity.IDLE
    }
}

object SystemHealth {
    /** Monitored components cannot be shown as normal without a current reading. */
    fun effective(equipment: Equipment, freshness: Freshness): HealthStatus {
        val monitored = equipment.category in setOf(EquipmentCategory.INVERTER, EquipmentCategory.BATTERY, EquipmentCategory.MONITORING)
        return if (monitored && freshness != Freshness.CURRENT && equipment.status == HealthStatus.NORMAL) HealthStatus.UNKNOWN else equipment.status
    }
    fun overall(equipment: List<Equipment>, freshness: Freshness, openFaults: Int): HealthStatus {
        val statuses = equipment.map { effective(it, freshness) }
        return when {
            openFaults > 0 || HealthStatus.ATTENTION in statuses -> HealthStatus.ATTENTION
            freshness != Freshness.CURRENT || HealthStatus.UNKNOWN in statuses -> HealthStatus.UNKNOWN
            else -> HealthStatus.NORMAL
        }
    }
}
