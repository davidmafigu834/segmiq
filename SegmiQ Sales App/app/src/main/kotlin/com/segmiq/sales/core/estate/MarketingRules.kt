package com.segmiq.sales.core.estate

import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

enum class MarketingPreset(val wire: String, val label: String) {
    D7("7d", "7 days"),
    D30("30d", "30 days"),
    D90("90d", "90 days"),
    CUSTOM("custom", "Custom"),
}

data class MarketingRange(
    val preset: MarketingPreset = MarketingPreset.D30,
    val from: String? = null,
    val to: String? = null,
) {
    fun valid(): Boolean {
        if (preset != MarketingPreset.CUSTOM) return true
        val start = from ?: return false
        val end = to ?: return false
        if (!DAY.matches(start) || !DAY.matches(end) || start > end) return false
        val span = ChronoUnit.DAYS.between(LocalDate.parse(start), LocalDate.parse(end))
        return span <= 366
    }

    fun query(timeZone: String): Map<String, String?> = buildMap {
        put("preset", preset.wire)
        put("timeZone", timeZone)
        if (preset == MarketingPreset.CUSTOM) {
            put("from", from)
            put("to", to)
        }
    }

    private companion object {
        val DAY = Regex("\\d{4}-\\d{2}-\\d{2}")
    }
}

enum class ListingMarketability { Eligible, Unapproved, NotPublic, NotAvailable }

private val PUBLIC_LISTING_STATUSES = setOf(
    "available", "under_offer", "reserved", "sold", "let", "rented", "under_management",
)

fun listingMarketability(approvalStatus: String?, status: String?): ListingMarketability {
    if ((approvalStatus ?: "approved") != "approved") return ListingMarketability.Unapproved
    if (status !in PUBLIC_LISTING_STATUSES) return ListingMarketability.NotPublic
    if (status != "available") return ListingMarketability.NotAvailable
    return ListingMarketability.Eligible
}

fun marketabilityMessage(kind: ListingMarketability, status: String?, approval: String?): String = when (kind) {
    ListingMarketability.Eligible -> "This listing can have a personal marketing link."
    ListingMarketability.Unapproved -> "Marketing is unavailable until this listing is approved. Approval status: ${approval ?: "not set"}."
    ListingMarketability.NotPublic -> "This listing status cannot be published, so no public link will be created."
    ListingMarketability.NotAvailable -> "New marketing links are only created while a listing is available. This listing is ${status ?: "not available"}."
}

data class SharePayload(val url: String, val text: String)

/**
 * Accepts only an https SegmiQ property URL with an opaque ref.
 * The canonical page without ref is not a personal marketing link.
 */
fun acceptedPublicListingUrl(raw: String, apiHost: String): String? {
    val url = raw.trim().toHttpUrlOrNull() ?: return null
    if (url.scheme != "https") return null
    if (url.username.isNotEmpty() || url.password.isNotEmpty()) return null
    if (url.host != "www.segmiq.com" && url.host != apiHost) return null
    val slug = url.encodedPath.removePrefix("/").removeSuffix("/")
    if (!slug.matches(Regex("property/[A-Za-z0-9_-]{1,80}"))) return null
    if (url.queryParameterNames != setOf("ref")) return null
    val ref = url.queryParameter("ref") ?: return null
    if (!ref.matches(Regex("^[A-Za-z0-9_-]{32,80}$"))) return null
    if (url.fragment != null) return null
    return url.toString()
}

fun sharePayload(url: String, caption: String?, addressLine: String?, apiHost: String): SharePayload? {
    val safe = acceptedPublicListingUrl(url, apiHost) ?: return null
    val lead = caption?.trim()?.takeIf { it.isNotEmpty() }
        ?: addressLine?.trim()?.takeIf { it.isNotEmpty() }
    val text = listOfNotNull(lead, safe).joinToString("\n")
    if (text.contains("Bearer ", ignoreCase = true) || text.contains("access_token", ignoreCase = true)) return null
    return SharePayload(safe, text)
}

fun friendlyShareUrl(url: String): String {
    val parsed = url.toHttpUrlOrNull() ?: return url
    return parsed.host + parsed.encodedPath + "?ref=…"
}

fun enquiryRateLabel(totals: MarketingTotalsDto): String? {
    val rate = totals.linkToEnquiryRate ?: return null
    if (totals.visits <= 0 || rate.isNaN() || rate < 0.0 || rate > 100.0) return null
    val number = if (rate % 1.0 == 0.0) rate.toInt().toString() else String.format(Locale.US, "%.1f", rate)
    return "$number%"
}

data class FunnelStage(val label: String, val value: Int, val note: String)

fun marketingFunnel(totals: MarketingTotalsDto): List<FunnelStage> = listOf(
    FunnelStage("Human page visits", totals.visits, "Page views classified as human. Preview fetches are excluded."),
    FunnelStage("WhatsApp taps", totals.whatsappClicks, "Taps on the page button. Not confirmed messages."),
    FunnelStage("Enquiries submitted", totals.enquiries, "Stored enquiry submissions. Not the same event as a WhatsApp tap."),
    FunnelStage("Viewing requests", totals.viewingRequests, "A preferred time was submitted. This is not a confirmed booking."),
)

fun combineVisitDays(series: Collection<List<MarketingDayDto>>): List<MarketingDayDto> {
    val totals = sortedMapOf<String, Int>()
    series.forEach { points ->
        points.forEach { point ->
            if (point.day.matches(Regex("\\d{4}-\\d{2}-\\d{2}")) && point.visits >= 0) {
                totals[point.day] = (totals[point.day] ?: 0) + point.visits
            }
        }
    }
    return totals.map { MarketingDayDto(it.key, it.value) }
}

fun formatReportingDay(day: String): String = runCatching {
    LocalDate.parse(day).format(DateTimeFormatter.ofPattern("d MMM", Locale.US))
}.getOrDefault(day)

fun listingUnavailable(snapshot: MarketingListingSnapshotDto?): Boolean {
    val kind = listingMarketability(snapshot?.approvalStatus, snapshot?.status)
    return kind == ListingMarketability.Unapproved || kind == ListingMarketability.NotPublic
}

fun canOfferShare(link: ShareLinkDto): Boolean =
    link.status == "active" && !listingUnavailable(link.listing)

val CAMPAIGN_PRESETS = listOf("WhatsApp Status", "WhatsApp Community", "Facebook", "Direct Outreach")
