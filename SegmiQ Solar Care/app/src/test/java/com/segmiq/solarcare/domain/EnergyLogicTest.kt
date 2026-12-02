package com.segmiq.solarcare.domain

import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDateTime

class EnergyLogicTest {
    private val now = LocalDateTime.of(2026, 10, 29, 14, 7)
    private fun reading(solar: Double, load: Double, battery: Double, grid: Double, soc: Int = 60) =
        PowerReading(now.minusMinutes(2), solar, load, battery, grid, soc, gridAvailable = true)
    private fun equipment(category: EquipmentCategory, status: HealthStatus = HealthStatus.NORMAL) =
        Equipment(category.name, category, category.label, "", 1, "S", null, status, "")

    @Test fun freshnessDependsOnReadingAge() {
        assertEquals(Freshness.UNAVAILABLE, ReadingFreshness.freshness(null, now))
        assertEquals(Freshness.CURRENT, ReadingFreshness.freshness(now.minusMinutes(15), now))
        assertEquals(Freshness.STALE, ReadingFreshness.freshness(now.minusMinutes(16), now))
    }

    @Test fun flowFollowsTheDirectionOfEachReading() {
        val exporting = EnergyFlow.of(reading(solar = 4.0, load = 1.0, battery = 1.5, grid = -1.5), Freshness.CURRENT)
        assertTrue(exporting.solarToInverter && exporting.batteryCharging && exporting.gridExport && exporting.toHome)
        assertFalse(exporting.gridImport || exporting.batteryDischarging)

        val night = EnergyFlow.of(reading(solar = 0.0, load = 1.2, battery = -0.8, grid = 0.4), Freshness.CURRENT)
        assertTrue(night.batteryDischarging && night.gridImport && night.toHome)
        assertFalse(night.solarToInverter || night.batteryCharging || night.gridExport)
    }

    @Test fun flowNeverAnimatesForStaleOrMissingReadings() {
        val active = reading(solar = 3.0, load = 1.0, battery = 1.0, grid = -1.0)
        assertFalse(EnergyFlow.of(active, Freshness.STALE).anyMotion)
        assertFalse(EnergyFlow.of(active, Freshness.UNAVAILABLE).anyMotion)
        assertFalse(EnergyFlow.of(null, Freshness.CURRENT).anyMotion)
    }

    @Test fun tinyPowerIsTreatedAsIdle() {
        val r = reading(solar = 0.01, load = 0.5, battery = 0.02, grid = 0.49)
        assertEquals(BatteryActivity.IDLE, EnergyFlow.battery(r))
        assertFalse(EnergyFlow.of(r, Freshness.CURRENT).solarToInverter)
    }

    @Test fun monitoredEquipmentIsUnknownWithoutCurrentReadings() {
        val inverter = equipment(EquipmentCategory.INVERTER)
        val panels = equipment(EquipmentCategory.PANELS)
        assertEquals(HealthStatus.NORMAL, SystemHealth.effective(inverter, Freshness.CURRENT))
        assertEquals(HealthStatus.UNKNOWN, SystemHealth.effective(inverter, Freshness.STALE))
        assertEquals(HealthStatus.NORMAL, SystemHealth.effective(panels, Freshness.STALE))
        assertEquals(HealthStatus.UNKNOWN, SystemHealth.overall(listOf(inverter, panels), Freshness.UNAVAILABLE, 0))
    }

    @Test fun attentionAndOpenFaultsDominateOverallHealth() {
        val list = listOf(equipment(EquipmentCategory.INVERTER), equipment(EquipmentCategory.PANELS, HealthStatus.ATTENTION))
        assertEquals(HealthStatus.ATTENTION, SystemHealth.overall(list, Freshness.CURRENT, 0))
        assertEquals(HealthStatus.ATTENTION, SystemHealth.overall(listOf(equipment(EquipmentCategory.INVERTER)), Freshness.CURRENT, 1))
        assertEquals(HealthStatus.NORMAL, SystemHealth.overall(listOf(equipment(EquipmentCategory.INVERTER)), Freshness.CURRENT, 0))
    }

    @Test fun batteryEstimatesRespectTheReserve() {
        assertEquals(4.096, EnergyCalculations.usableBatteryKwh(10.24, 60, 20), 1e-9)
        assertEquals(0.0, EnergyCalculations.usableBatteryKwh(10.24, 15, 20), 0.0)
        assertEquals(4.0, EnergyCalculations.backupHours(4.0, 1.0)!!, 1e-9)
        assertNull(EnergyCalculations.backupHours(4.0, 0.0))
    }

    @Test fun avoidedCostUsesHomeUseMinusImport() {
        val totals = EnergyTotals(solarKwh = 20.0, loadKwh = 15.0, gridImportKwh = 5.0, gridExportKwh = 4.0, batteryChargeKwh = 6.0, batteryDischargeKwh = 0.0)
        assertEquals(1.4, EnergyCalculations.avoidedGridCostUsd(totals), 1e-9)
        assertEquals(0.0, totals.balanceErrorKwh, 1e-9)
        assertEquals(2.0 / 3.0, totals.selfSufficiency!!, 1e-9)
        assertNull(EnergyTotals.ZERO.selfSufficiency)
    }
}
