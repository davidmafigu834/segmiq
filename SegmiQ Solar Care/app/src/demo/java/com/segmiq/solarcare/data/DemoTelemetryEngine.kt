package com.segmiq.solarcare.data

import com.segmiq.solarcare.domain.*
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.*

internal class TimeRange(val start: LocalDateTime, val endExclusive: LocalDateTime)

/** Physical and behavioural parameters for one simulated home. */
internal data class SimulationProfile(
    val seed: Long, val arrayKwp: Double, val inverterKw: Double, val batteryKwh: Double, val reservePercent: Int,
    val maxBatteryKw: Double, val exportAllowed: Boolean, val eastWest: Boolean, val performanceRatio: Double,
    val soiling: Double, val baseLoadKw: Double, val morningPeakKw: Double, val middayKw: Double,
    val eveningPeakKw: Double, val loadSheddingChance: Double, val monitoringStart: LocalDateTime,
    val monitoringGaps: List<TimeRange> = emptyList()
)

/**
 * Deterministic 5-minute simulation of a hybrid solar home. Every step satisfies
 * solar + grid import + battery discharge = home load + grid export + battery charge.
 * Conversion losses are not modelled. Output is illustrative and never live telemetry.
 */
internal class DemoTelemetryEngine(private val profile: SimulationProfile, private val maxHistoryDays: Long = 400) {
    private class DayData {
        val values = DoubleArray(STEPS * FIELDS) { Double.NaN }
        val simulated = BooleanArray(STEPS)
    }
    private class DayContext(
        val sunrise: Double, val sunset: Double, val seasonal: Double, val clearness: Double,
        val clouds: DoubleArray, val outageStart: Double, val outageEnd: Double, val weekend: Boolean, val winter: Boolean
    )
    private class Aggregate {
        var solar = 0.0; var load = 0.0; var imp = 0.0; var exp = 0.0; var chg = 0.0; var dis = 0.0
        var recorded = 0; var elapsed = 0; var socEnd: Int? = null
        val totals get() = EnergyTotals(solar, load, imp, exp, chg, dis)
        val coverage get() = if (elapsed == 0) 0.0 else recorded.toDouble() / elapsed
    }

    private val days = HashMap<LocalDate, DayData>()
    private var cursor: LocalDateTime? = null
    private var storedKwh = profile.batteryKwh * 0.6
    private var contextDate: LocalDate? = null
    private var context: DayContext? = null
    private val monitoringStartMinute = profile.monitoringStart.epochMinute()

    fun advanceTo(now: LocalDateTime) {
        var t = cursor ?: run {
            val earliest = now.toLocalDate().minusDays(maxHistoryDays).atStartOfDay()
            val start = if (profile.monitoringStart.isAfter(earliest)) profile.monitoringStart else earliest
            start.withSecond(0).withNano(0).withMinute(start.minute / STEP_MINUTES * STEP_MINUTES)
        }
        while (!t.plusMinutes(STEP_MINUTES.toLong()).isAfter(now)) { step(t); t = t.plusMinutes(STEP_MINUTES.toLong()) }
        cursor = t
    }

    fun snapshot(installationId: String, cutoff: LocalDateTime, now: LocalDateTime): TelemetrySnapshot {
        val latest = latestReading(cutoff)
        val day = cutoff.toLocalDate()
        val today = aggregate(day.atStartOfDay(), day.plusDays(1).atStartOfDay(), cutoff)
        return TelemetrySnapshot(installationId, latest, ReadingFreshness.freshness(latest?.at, now), true,
            today.totals, if (today.elapsed == 0) 1.0 else today.coverage, now)
    }

    fun series(installationId: String, period: EnergyPeriod, cutoff: LocalDateTime): EnergySeries {
        val today = cutoff.toLocalDate()
        val ranges: List<Triple<String, String, Pair<LocalDateTime, LocalDateTime>>> = when (period) {
            EnergyPeriod.DAY -> (0 until 24).map { h ->
                val start = today.atTime(h, 0)
                Triple("%02d:00".format(Locale.US, h), "%02d:00–%02d:00".format(Locale.US, h, (h + 1) % 24), start to start.plusHours(1))
            }
            EnergyPeriod.WEEK, EnergyPeriod.MONTH -> {
                val count = if (period == EnergyPeriod.WEEK) 7L else 30L
                (count - 1 downTo 0).map { back ->
                    val date = today.minusDays(back)
                    val label = if (period == EnergyPeriod.WEEK) date.format(DAY_NAME) else date.dayOfMonth.toString()
                    Triple(label, date.format(DAY_DETAIL), date.atStartOfDay() to date.plusDays(1).atStartOfDay())
                }
            }
            EnergyPeriod.YEAR -> (11L downTo 0).map { back ->
                val month = YearMonth.from(today).minusMonths(back)
                Triple(month.format(MONTH_NAME), month.format(MONTH_DETAIL), month.atDay(1).atStartOfDay() to month.plusMonths(1).atDay(1).atStartOfDay())
            }
        }
        var totals = EnergyTotals.ZERO
        var recorded = 0
        var elapsed = 0
        val cutMinute = cutoff.epochMinute()
        val buckets = ranges.map { (label, detail, range) ->
            val agg = aggregate(range.first, range.second, cutoff)
            totals += agg.totals; recorded += agg.recorded; elapsed += agg.elapsed
            val startMinute = range.first.epochMinute()
            val endMinute = range.second.epochMinute()
            val state = when {
                startMinute >= cutMinute -> BucketState.FUTURE
                endMinute <= monitoringStartMinute -> BucketState.BEFORE_MONITORING
                agg.elapsed == 0 -> if (startMinute < monitoringStartMinute) BucketState.BEFORE_MONITORING else BucketState.NO_DATA
                agg.recorded == 0 -> BucketState.NO_DATA
                endMinute > cutMinute -> BucketState.IN_PROGRESS
                agg.recorded < agg.elapsed || startMinute < monitoringStartMinute -> BucketState.PARTIAL
                else -> BucketState.COMPLETE
            }
            val hasData = agg.recorded > 0
            EnergyBucket(label, detail, if (hasData) agg.totals else null, agg.recorded * STEP_HOURS,
                agg.coverage, agg.socEnd, state)
        }
        val periodStart = ranges.first().third.first.toLocalDate()
        val monitoringDate = profile.monitoringStart.toLocalDate()
        val title = when (period) {
            EnergyPeriod.DAY -> "Today · ${today.format(DAY_DETAIL)}"
            EnergyPeriod.WEEK -> "Last 7 days"
            EnergyPeriod.MONTH -> "Last 30 days"
            EnergyPeriod.YEAR -> "Last 12 months"
        }
        return EnergySeries(installationId, period, title, buckets, totals,
            if (elapsed == 0) 0.0 else recorded.toDouble() / elapsed,
            monitoringDate.takeIf { !it.isBefore(periodStart) }, simulated = true)
    }

    private fun latestReading(cutoff: LocalDateTime): PowerReading? {
        val cutMinute = cutoff.epochMinute()
        var date = cutoff.toLocalDate()
        repeat(3) {
            days[date]?.let { day ->
                val base = date.toEpochDay() * MINUTES_PER_DAY
                for (i in STEPS - 1 downTo 0) {
                    val end = base + (i + 1) * STEP_MINUTES
                    if (end > cutMinute || !day.simulated[i]) continue
                    val o = i * FIELDS
                    if (day.values[o].isNaN()) continue
                    return PowerReading(date.atStartOfDay().plusMinutes(((i + 1) * STEP_MINUTES).toLong()),
                        day.values[o], day.values[o + 1], day.values[o + 2], day.values[o + 3],
                        day.values[o + 4].roundToInt(), day.values[o + 5] > 0.5)
                }
            }
            date = date.minusDays(1)
        }
        return null
    }

    private fun aggregate(from: LocalDateTime, to: LocalDateTime, cutoff: LocalDateTime): Aggregate {
        val agg = Aggregate()
        val fromMinute = from.epochMinute()
        val toMinute = to.epochMinute()
        val cutMinute = cutoff.epochMinute()
        var date = from.toLocalDate()
        val last = to.minusMinutes(1).toLocalDate()
        while (!date.isAfter(last)) {
            val day = days[date]
            if (day != null) {
                val base = date.toEpochDay() * MINUTES_PER_DAY
                for (i in 0 until STEPS) {
                    val start = base + i * STEP_MINUTES
                    if (start < fromMinute || start >= toMinute || start + STEP_MINUTES > cutMinute || !day.simulated[i]) continue
                    agg.elapsed++
                    val o = i * FIELDS
                    val solar = day.values[o]
                    if (solar.isNaN()) continue
                    agg.recorded++
                    agg.solar += solar * STEP_HOURS
                    agg.load += day.values[o + 1] * STEP_HOURS
                    val battery = day.values[o + 2]
                    if (battery > 0) agg.chg += battery * STEP_HOURS else agg.dis -= battery * STEP_HOURS
                    val grid = day.values[o + 3]
                    if (grid > 0) agg.imp += grid * STEP_HOURS else agg.exp -= grid * STEP_HOURS
                    agg.socEnd = day.values[o + 4].roundToInt()
                }
            }
            date = date.plusDays(1)
        }
        return agg
    }

    private fun step(t: LocalDateTime) {
        val date = t.toLocalDate()
        val index = (t.hour * 60 + t.minute) / STEP_MINUTES
        val ctx = contextFor(date)
        val hour = t.hour + (t.minute + STEP_MINUTES / 2.0) / 60.0
        val available = solarAvailable(ctx, hour)
        val demand = loadDemand(ctx, hour, date.toEpochDay(), index)
        val gridUp = !(hour >= ctx.outageStart && hour < ctx.outageEnd)
        val capacity = profile.batteryKwh
        val reserveKwh = capacity * profile.reservePercent / 100.0
        val floorKwh = capacity * 0.05

        var solar = available
        var load = demand
        var charge = 0.0
        var discharge = 0.0
        var gridImport = 0.0
        var gridExport = 0.0
        if (available >= demand) {
            val surplus = available - demand
            charge = minOf(surplus, profile.maxBatteryKw, (capacity - storedKwh) / STEP_HOURS).coerceAtLeast(0.0)
            val rest = surplus - charge
            if (profile.exportAllowed && gridUp) gridExport = rest else solar = available - rest
        } else {
            val deficit = demand - available
            val minimum = if (gridUp) reserveKwh else floorKwh
            discharge = minOf(deficit, profile.maxBatteryKw, ((storedKwh - minimum) / STEP_HOURS).coerceAtLeast(0.0))
            val remaining = deficit - discharge
            if (gridUp) {
                gridImport = remaining
                if (storedKwh < reserveKwh && discharge == 0.0) {
                    charge = minOf(profile.maxBatteryKw * 0.5, (reserveKwh - storedKwh) / STEP_HOURS)
                    gridImport += charge
                }
            } else load = available + discharge
        }
        storedKwh = (storedKwh + (charge - discharge) * STEP_HOURS).coerceIn(0.0, capacity)

        val day = days.getOrPut(date) { DayData() }
        day.simulated[index] = true
        if (recorded(t)) {
            val o = index * FIELDS
            day.values[o] = solar
            day.values[o + 1] = load
            day.values[o + 2] = charge - discharge
            day.values[o + 3] = gridImport - gridExport
            day.values[o + 4] = storedKwh / capacity * 100.0
            day.values[o + 5] = if (gridUp) 1.0 else 0.0
        }
    }

    private fun recorded(t: LocalDateTime) = !t.isBefore(profile.monitoringStart) &&
        profile.monitoringGaps.none { !t.isBefore(it.start) && t.isBefore(it.endExclusive) }

    private fun contextFor(date: LocalDate): DayContext {
        if (contextDate == date) return context!!
        val day = date.toEpochDay()
        val doy = date.dayOfYear
        val halfDay = 6.2 + 0.45 * cos(2 * PI * (doy - 355) / 365.0)
        val rainy = date.monthValue in setOf(11, 12, 1, 2, 3)
        val u = noise(day, 0)
        val clearness = if (rainy) 0.45 + 0.5 * sqrt(u) else 0.86 + 0.12 * u
        val clouds = DoubleArray(25) { h ->
            val amplitude = when { !rainy -> 0.08; h >= 13 -> 0.6; else -> 0.3 }
            1.0 - amplitude * noise(day, 1L + h)
        }
        val shed = noise(day, 500) < profile.loadSheddingChance
        val outageStart = if (shed) listOf(5.0, 10.0, 17.0, 20.0)[(noise(day, 501) * 4).toInt().coerceIn(0, 3)] else -1.0
        val outageEnd = if (shed) outageStart + 2.0 + 2.0 * noise(day, 502) else -1.0
        return DayContext(12.1 - halfDay, 12.1 + halfDay, 0.92 + 0.08 * cos(2 * PI * (doy - 290) / 365.0), clearness, clouds,
            outageStart, outageEnd, date.dayOfWeek == DayOfWeek.SATURDAY || date.dayOfWeek == DayOfWeek.SUNDAY,
            date.monthValue in 5..8).also { contextDate = date; context = it }
    }

    private fun solarAvailable(ctx: DayContext, hour: Double): Double {
        if (hour <= ctx.sunrise || hour >= ctx.sunset) return 0.0
        val x = (hour - ctx.sunrise) / (ctx.sunset - ctx.sunrise)
        val shape = if (profile.eastWest) sin(PI * x).pow(0.75) * 0.82 else sin(PI * x).pow(1.35)
        val h = hour.toInt().coerceIn(0, 23)
        val cloud = ctx.clouds[h] + (ctx.clouds[h + 1] - ctx.clouds[h]) * (hour - h)
        val kw = profile.arrayKwp * profile.performanceRatio * profile.soiling * shape * ctx.seasonal * ctx.clearness * cloud
        return kw.coerceIn(0.0, profile.inverterKw)
    }

    private fun loadDemand(ctx: DayContext, hour: Double, day: Long, index: Int): Double {
        val midday = if (ctx.weekend) profile.middayKw * 1.6 else profile.middayKw
        val coolEvenings = if (ctx.winter) 0.25 * gauss(hour, 20.5, 1.5) else 0.0
        val variation = 0.85 + 0.3 * noise(day, 100L + index)
        return (profile.baseLoadKw + profile.morningPeakKw * gauss(hour, 6.6, 0.8) +
            profile.eveningPeakKw * gauss(hour, 19.2, 1.4) + midday * gauss(hour, 13.0, 2.6) + coolEvenings) * variation
    }

    private fun gauss(x: Double, mean: Double, sd: Double) = exp(-((x - mean) * (x - mean)) / (2 * sd * sd))

    /** Deterministic value in [0, 1) for a day and key, independent of simulation order. */
    private fun noise(day: Long, key: Long): Double = (mix(profile.seed xor mix(day * 1_000_003L + key)) ushr 11) * (1.0 / (1L shl 53))
    private fun mix(value: Long): Long {
        var z = value + -0x61c8864680b583ebL
        z = (z xor (z ushr 30)) * -0x40a7b892e31b1a47L
        z = (z xor (z ushr 27)) * -0x6b2fb644ecceee15L
        return z xor (z ushr 31)
    }

    companion object {
        const val STEP_MINUTES = 5
        const val STEP_HOURS = STEP_MINUTES / 60.0
        private const val STEPS = 24 * 60 / STEP_MINUTES
        private const val FIELDS = 6
        private const val MINUTES_PER_DAY = 24L * 60
        private val DAY_NAME = DateTimeFormatter.ofPattern("EEE", Locale.UK)
        private val DAY_DETAIL = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
        private val MONTH_NAME = DateTimeFormatter.ofPattern("MMM", Locale.UK)
        private val MONTH_DETAIL = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.UK)
        private fun LocalDateTime.epochMinute(): Long = toEpochSecond(ZoneOffset.UTC) / 60
    }
}
