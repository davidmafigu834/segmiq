package com.segmiq.solarcare.domain
import org.junit.Assert.*
import org.junit.Test
class EnergyCalculationsTest {
    @Test fun savingsUseEnergySelfConsumptionAndTariff() {
        assertEquals(2.68632, EnergyCalculations.estimatedSavingsUsd(24.6), 0.00001)
        assertEquals(0.0, EnergyCalculations.estimatedSavingsUsd(0.0), 0.0)
    }
    @Test fun batteryPercentageMapsToStoredEnergy() {
        assertEquals(8.3968, EnergyCalculations.batteryEnergyKwh(10.24, 82), .00001)
        assertEquals(0.0, EnergyCalculations.batteryEnergyKwh(10.24, 0), 0.0)
    }
    @Test(expected = IllegalArgumentException::class) fun invalidChargeRejected() {
        EnergyCalculations.batteryEnergyKwh(10.24, 101)
    }
    @Test(expected = IllegalArgumentException::class) fun invalidSavingsRejected() {
        EnergyCalculations.estimatedSavingsUsd(Double.NaN)
    }
}
