package com.segmiq.solarcare.data

import com.segmiq.solarcare.domain.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDateTime
import kotlin.math.abs

class DemoRepositoryTest {
    private val now = LocalDateTime.of(2026, 10, 29, 14, 7)
    private val repo = DemoCareRepository(clock = { now }, latencyMs = 0, computeDispatcher = Dispatchers.Unconfined)

    private suspend fun borrowdale() = repo.installations().first { it.id == "demo-borrowdale" }
    private suspend fun westgate() = repo.installations().first { it.id == "demo-westgate" }
    private fun assertBalanced(t: EnergyTotals) = assertEquals("energy balance", 0.0, t.balanceErrorKwh, 1e-6)

    @Test fun twoHarareHomesWithDistinctScopesAndBrands() = runTest {
        val list = repo.installations()
        assertEquals(2, list.size)
        val a = borrowdale(); val b = westgate()
        assertEquals(InverterBrand.DEYE, a.brand); assertEquals(5.0, a.inverterKw, 0.0); assertEquals("Borrowdale", a.property.suburb)
        assertEquals(InverterBrand.GROWATT, b.brand); assertEquals("Westgate", b.property.suburb)
        list.forEach { assertEquals("Harare", it.property.city); assertTrue(it.batteryCapacityKwh > 0) }
        assertNotEquals(a.scope, b.scope)
        assertTrue(repo.documents(a.scope).isNotEmpty())
        assertNotEquals(repo.requests(a.scope).map { it.id }, repo.requests(b.scope).map { it.id })
    }

    @Test fun latestReadingIsSimulatedCurrentAndBalanced() = runTest {
        repo.installations().forEach { installation ->
            val s = repo.snapshot(installation)
            assertTrue(s.simulated)
            assertEquals(Freshness.CURRENT, s.freshness)
            val r = requireNotNull(s.latest)
            assertTrue(r.at <= now)
            assertTrue(r.batteryPercent in 0..100)
            assertEquals(0.0, r.solarKw + r.gridKw - r.loadKw - r.batteryKw, 1e-6)
            assertTrue(r.solarKw >= 0 && r.loadKw >= 0 && r.solarKw <= installation.inverterKw + 1e-9)
            assertBalanced(s.today)
        }
    }

    @Test fun everyPeriodBalancesAndBucketsSumToTotals() = runTest {
        repo.installations().forEach { installation ->
            EnergyPeriod.entries.forEach { period ->
                val series = repo.energy(installation, period)
                assertTrue(series.simulated)
                assertBalanced(series.totals)
                val sum = series.buckets.mapNotNull { it.totals }.fold(EnergyTotals.ZERO) { acc, t -> acc + t }
                assertEquals(series.totals.solarKwh, sum.solarKwh, 1e-6)
                assertEquals(series.totals.loadKwh, sum.loadKwh, 1e-6)
                series.buckets.forEach { b ->
                    b.totals?.let(::assertBalanced)
                    b.socEndPercent?.let { assertTrue(it in 0..100) }
                    assertTrue(b.coverage in 0.0..1.0)
                }
            }
        }
    }

    @Test fun bucketCountsAndFutureHours() = runTest {
        val a = borrowdale()
        assertEquals(24, repo.energy(a, EnergyPeriod.DAY).buckets.size)
        assertEquals(7, repo.energy(a, EnergyPeriod.WEEK).buckets.size)
        assertEquals(30, repo.energy(a, EnergyPeriod.MONTH).buckets.size)
        assertEquals(12, repo.energy(a, EnergyPeriod.YEAR).buckets.size)
        val day = repo.energy(a, EnergyPeriod.DAY).buckets
        assertEquals(BucketState.IN_PROGRESS, day[14].state)
        assertTrue(day.drop(15).all { it.state == BucketState.FUTURE && it.totals == null })
        assertTrue(day[2].totals!!.solarKwh == 0.0)
    }

    @Test fun batteryNeverDropsBelowOutageFloor() = runTest {
        repo.installations().forEach { installation ->
            val month = repo.energy(installation, EnergyPeriod.MONTH)
            month.buckets.mapNotNull { it.socEndPercent }.forEach { assertTrue("SOC $it", it >= 5) }
        }
    }

    @Test fun westgateHasZeroExportAndBorrowdaleExports() = runTest {
        assertEquals(0.0, repo.energy(westgate(), EnergyPeriod.YEAR).totals.gridExportKwh, 0.0)
        assertTrue(repo.energy(borrowdale(), EnergyPeriod.YEAR).totals.gridExportKwh > 0.0)
    }

    @Test fun productionPatternsDifferBetweenHomes() = runTest {
        val a = repo.energy(borrowdale(), EnergyPeriod.MONTH).totals
        val b = repo.energy(westgate(), EnergyPeriod.MONTH).totals
        assertTrue(abs(a.solarKwh - b.solarKwh) > 1.0)
    }

    @Test fun monitoringGapProducesPartialDay() = runTest {
        val month = repo.energy(westgate(), EnergyPeriod.MONTH).buckets
        val gapDay = month[month.size - 3]
        assertEquals(BucketState.PARTIAL, gapDay.state)
        assertTrue(gapDay.coverage < 1.0)
        assertEquals(BucketState.COMPLETE, month[month.size - 2].state)
    }

    @Test fun westgateYearShowsMonthsBeforeMonitoring() = runTest {
        val year = repo.energy(westgate(), EnergyPeriod.YEAR)
        assertTrue(year.buckets.any { it.state == BucketState.BEFORE_MONITORING && it.totals == null })
        assertNotNull(year.monitoringStartedInPeriod)
        assertTrue(year.coverage < 1.0)
        assertNull(repo.energy(borrowdale(), EnergyPeriod.YEAR).monitoringStartedInPeriod)
    }

    @Test fun simulationIsDeterministic() = runTest {
        val other = DemoCareRepository(clock = { now }, latencyMs = 0, computeDispatcher = Dispatchers.Unconfined)
        val a = borrowdale()
        assertEquals(repo.snapshot(a).latest, other.snapshot(other.installations().first { it.id == a.id }).latest)
    }

    @Test fun offlineScenarioShowsStaleDataAndBlocksRefreshAndSubmissions() = runTest {
        val a = borrowdale()
        repo.scenario = DemoScenario.OFFLINE
        val s = repo.snapshot(a)
        assertEquals(Freshness.STALE, s.freshness)
        assertThrows(CareException.Offline::class.java) { kotlinx.coroutines.runBlocking { repo.snapshot(a, forceRefresh = true) } }
        assertTrue(repo.askQuestion(a.scope, QuestionDraft("Billing", "Is my invoice correct?")).exceptionOrNull() is CareException.Offline)
    }

    @Test fun failureScenarios() = runTest {
        val a = borrowdale()
        repo.scenario = DemoScenario.REFRESH_FAILS
        assertNotNull(repo.snapshot(a).latest)
        assertThrows(CareException.RefreshFailed::class.java) { kotlinx.coroutines.runBlocking { repo.snapshot(a, forceRefresh = true) } }
        repo.scenario = DemoScenario.MONITORING_UNAVAILABLE
        assertThrows(CareException.MonitoringUnavailable::class.java) { kotlinx.coroutines.runBlocking { repo.snapshot(a) } }
        assertThrows(CareException.MonitoringUnavailable::class.java) { kotlinx.coroutines.runBlocking { repo.energy(a, EnergyPeriod.DAY) } }
        repo.scenario = DemoScenario.NO_READINGS
        assertNull(repo.snapshot(a).latest)
        assertEquals(Freshness.UNAVAILABLE, repo.snapshot(a).freshness)
        assertTrue(repo.energy(a, EnergyPeriod.WEEK).buckets.isEmpty())
        repo.scenario = DemoScenario.EMPTY_NOTIFICATIONS
        assertTrue(repo.notifications(a.scope).isEmpty())
        repo.scenario = DemoScenario.NO_INSTALLATIONS
        assertTrue(repo.installations().isEmpty())
    }

    @Test fun foreignScopesAreRejected() = runTest {
        val foreign = CustomerScope("foreign", "customer")
        assertThrows(IllegalArgumentException::class.java) { kotlinx.coroutines.runBlocking { repo.invoices(foreign) } }
        assertThrows(IllegalArgumentException::class.java) { kotlinx.coroutines.runBlocking { repo.askQuestion(foreign, QuestionDraft("x", "long enough message")) } }
    }

    @Test fun requestsAreValidatedSimulatedAndKeptPerInstallation() = runTest {
        val a = borrowdale(); val b = westgate()
        val today = now.toLocalDate()
        assertTrue(repo.requestMaintenance(a.scope, MaintenanceDraft("Panel cleaning", today.minusDays(1), "Morning", "")).isFailure)
        assertTrue(repo.reportFault(a.scope, FaultDraft("No power", "", "Today", "short", emptyList())).isFailure)
        val tooMany = (1..4).map { Attachment("content://photo/$it", "Photo $it") }
        assertTrue(repo.reportFault(a.scope, FaultDraft("No power", "", "Today", "The inverter shows an alarm", tooMany)).isFailure)

        val created = repo.reportFault(a.scope, FaultDraft("Inverter alarm", "F13", "Today", "The inverter shows an alarm", tooMany.take(2))).getOrThrow()
        assertEquals(RequestStatus.SIMULATED, created.status)
        assertTrue(created.simulatedSubmission)
        assertEquals("F13", created.faultCode)
        assertEquals(2, created.attachments.size)
        assertEquals(created.id, repo.requests(a.scope).first().id)
        assertTrue(repo.requests(b.scope).none { it.id == created.id })

        val booking = repo.requestMaintenance(b.scope, MaintenanceDraft("Battery health check", today.plusDays(2), "Midday", "Gate code 12")).getOrThrow()
        assertEquals(today.plusDays(2), booking.preferredDate)
        assertNotEquals(created.id, booking.id)
    }

    @Test fun readStateAndProfileEditsLastForTheSession() = runTest {
        val a = borrowdale(); val b = westgate()
        val unread = repo.notifications(a.scope).first { !it.read }
        repo.markRead(a.scope, setOf(unread.id))
        assertTrue(repo.notifications(a.scope).first { it.id == unread.id }.read)
        assertTrue(repo.updateProfile(a.scope, "", ContactMethod.EMAIL).isFailure)
        assertEquals("Tari", repo.updateProfile(a.scope, " Tari ", ContactMethod.WHATSAPP).getOrThrow().preferredName)
        assertEquals("Tari", repo.profile(a.scope).preferredName)
        assertEquals("One account owns both homes", "Tari", repo.profile(b.scope).preferredName)

        repo.scenario = DemoScenario.OFFLINE
        repo.signOut()
        assertEquals(DemoScenario.NORMAL, repo.scenario)
        assertFalse(repo.notifications(a.scope).first { it.id == unread.id }.read)
        assertNotEquals("Tari", repo.profile(a.scope).preferredName)
    }

    @Test fun realSignInNeverSucceedsInDemo() = runTest {
        assertTrue(repo.signIn("example@example.invalid", "not-a-secret").isFailure)
    }
}
