@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package com.segmiq.sales.features.realestate

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apartment
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.ui.theme.Forest
import com.segmiq.sales.ui.theme.ForestDeep
import com.segmiq.sales.ui.theme.Ink
import com.segmiq.sales.ui.theme.Lime
import com.segmiq.sales.ui.theme.Muted
import com.segmiq.sales.ui.theme.WarmWhite
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
@Composable
fun MarketingMetricCard(label: String, value: String, note: String, emphasis: Boolean, modifier: Modifier = Modifier) {
    val background = if (emphasis) Forest else MaterialTheme.colorScheme.surface
    val primary = if (emphasis) Lime else MaterialTheme.colorScheme.onSurface
    val secondary = if (emphasis) WarmWhite.copy(alpha = 0.72f) else MaterialTheme.colorScheme.onSurfaceVariant
    Surface(modifier, shape = RoundedCornerShape(18.dp), color = background) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(label, style = MaterialTheme.typography.labelLarge, color = secondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(value, style = if (emphasis) MaterialTheme.typography.headlineMedium else MaterialTheme.typography.titleLarge,
                color = primary, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(note, style = MaterialTheme.typography.labelSmall, color = secondary, maxLines = 3, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
fun MarketingMetricGrid(totals: MarketingTotalsDto, activeLinks: Int? = null, summaryUnique: Boolean = false) {
    val stacked = LocalDensity.current.fontScale >= 1.4f
    val visitsNote = buildString {
        append("Human page visits.")
        if (totals.previewFetches > 0) append(" ${totals.previewFetches} preview fetches excluded.")
    }
    val visitors = when {
        summaryUnique -> "—"
        totals.uniqueVisitors == null -> "—"
        else -> totals.uniqueVisitors.toString()
    }
    val visitorNote = when {
        summaryUnique -> "Not calculated in this summary."
        totals.uniqueVisitors == null -> "No estimate was returned."
        else -> "Estimate, not a verified person count."
    }
    val rate = enquiryRateLabel(totals)
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        MetricPair(stacked,
            Triple("Page visits", totals.visits.toString(), visitsNote),
            Triple("Enquiries", totals.enquiries.toString(), "Submitted through a property page."),
            emphasis = true,
        )
        if (stacked) {
            MarketingMetricCard("WhatsApp taps", totals.whatsappClicks.toString(), "Button taps, not messages.", false)
            MarketingMetricCard("Viewing requests", totals.viewingRequests.toString(), "Not confirmed bookings.", false)
            MarketingMetricCard("Estimated visitors", visitors, visitorNote, false)
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                MarketingMetricCard("WhatsApp taps", totals.whatsappClicks.toString(), "Button taps, not messages.", false, Modifier.weight(1f))
                MarketingMetricCard("Viewing requests", totals.viewingRequests.toString(), "Not confirmed bookings.", false, Modifier.weight(1f))
                MarketingMetricCard("Estimated visitors", visitors, visitorNote, false, Modifier.weight(1f))
            }
        }
        if (activeLinks != null) {
            Text("$activeLinks active marketing links", style = MaterialTheme.typography.labelLarge, color = Lime)
        }
        Text(
            if (rate == null) "Enquiry rate is hidden until there is at least one human page visit."
            else "Enquiry rate $rate · enquiry submissions divided by human page visits.",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (totals.confirmedWhatsappLeads == 0) {
            Text("Confirmed WhatsApp conversations: 0. A tap is not a linked message.",
                style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        } else {
            Text("${totals.confirmedWhatsappLeads} confirmed WhatsApp conversations, from linked inbound messages.",
                style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun MetricPair(stacked: Boolean, first: Triple<String, String, String>, second: Triple<String, String, String>, emphasis: Boolean) {
    if (stacked) {
        MarketingMetricCard(first.first, first.second, first.third, emphasis)
        MarketingMetricCard(second.first, second.second, second.third, emphasis)
    } else {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MarketingMetricCard(first.first, first.second, first.third, emphasis, Modifier.weight(1f))
            MarketingMetricCard(second.first, second.second, second.third, emphasis, Modifier.weight(1f))
        }
    }
}

@Composable
fun MarketingPerformanceChart(points: List<MarketingDayDto>, partial: Boolean, modifier: Modifier = Modifier) {
    var selected by remember(points) { mutableStateOf<Int?>(null) }
    val caption = points.joinToString(". ") { "${formatReportingDay(it.day)}: ${it.visits} human visits" }
        .ifBlank { "No human page visits were returned for this period." }
    Surface(modifier.fillMaxWidth().testTag("marketing-chart").semantics { contentDescription = caption },
        shape = RoundedCornerShape(22.dp), color = ForestDeep, contentColor = WarmWhite) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Human page visits", style = MaterialTheme.typography.titleMedium)
            Text(
                if (partial) "Days with recorded visits on the links loaded here. Missing days are omitted, not drawn as zero."
                else "Only days returned by SegmiQ are shown. Missing days are omitted, not drawn as zero.",
                style = MaterialTheme.typography.labelSmall, color = WarmWhite.copy(alpha = 0.7f),
            )
            if (points.isEmpty()) {
                Text("No human page visits in this period.", Modifier.padding(vertical = 28.dp), color = Muted)
            } else {
                val max = points.maxOf { it.visits }.coerceAtLeast(1)
                Canvas(Modifier.fillMaxWidth().height(168.dp).pointerInput(points) {
                    detectTapGestures { offset ->
                        val slot = size.width / points.size
                        selected = (offset.x / slot).toInt().coerceIn(0, points.lastIndex)
                    }
                }) {
                    val left = 8.dp.toPx()
                    val bottom = size.height - 8.dp.toPx()
                    val top = 12.dp.toPx()
                    val width = size.width - left * 2
                    repeat(3) { index ->
                        val y = top + (bottom - top) * index / 2f
                        drawLine(WarmWhite.copy(alpha = 0.08f), Offset(left, y), Offset(size.width - left, y))
                    }
                    val coords = points.mapIndexed { index, point ->
                        val x = left + if (points.size == 1) width / 2 else width * index / (points.size - 1)
                        val y = bottom - (bottom - top) * (point.visits / max.toFloat())
                        Offset(x, y)
                    }
                    val area = Path().apply {
                        moveTo(coords.first().x, bottom)
                        coords.forEach { lineTo(it.x, it.y) }
                        lineTo(coords.last().x, bottom)
                        close()
                    }
                    drawPath(area, Brush.verticalGradient(listOf(Lime.copy(alpha = 0.28f), Color.Transparent)))
                    for (index in 0 until coords.lastIndex) {
                        drawLine(Lime, coords[index], coords[index + 1], strokeWidth = 3.dp.toPx(), cap = StrokeCap.Round)
                    }
                    coords.forEachIndexed { index, point ->
                        drawCircle(if (selected == index) WarmWhite else Lime, radius = if (selected == index) 6.dp.toPx() else 3.5.dp.toPx(), center = point)
                    }
                }
                val chosen = selected?.let { points.getOrNull(it) }
                Text(
                    chosen?.let { "${formatReportingDay(it.day)} · ${it.visits} human visits" }
                        ?: "${formatReportingDay(points.first().day)} – ${formatReportingDay(points.last().day)}",
                    style = MaterialTheme.typography.bodyMedium, color = Lime,
                )
            }
        }
    }
}

@Composable
fun MarketingConversionFunnel(totals: MarketingTotalsDto, modifier: Modifier = Modifier) {
    val stages = marketingFunnel(totals)
    val peak = stages.maxOf { it.value }.coerceAtLeast(1)
    Column(modifier.fillMaxWidth().testTag("marketing-funnel"), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("What happened after the page opened", style = MaterialTheme.typography.titleMedium)
        if (stages.all { it.value == 0 }) {
            Text("No human visits, taps, enquiries or viewing requests in this period.",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        stages.forEach { stage ->
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(stage.label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(stage.value.toString(), fontWeight = FontWeight.SemiBold)
                }
                Box(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(8.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                    Box(Modifier.fillMaxWidth((stage.value / peak.toFloat()).coerceIn(0f, 1f)).fillMaxHeight().background(Lime, RoundedCornerShape(8.dp)))
                }
                Text(stage.note, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
            }
        }
    }
}

@Composable
fun LinkStatusBadge(status: String, listing: MarketingListingSnapshotDto?) {
    val revoked = status != "active"
    val closed = listingUnavailable(listing)
    val label = when {
        revoked -> "Revoked"
        closed -> "Listing unavailable"
        listing?.status != null && listing.status != "available" -> listing.status.replace('_', ' ')
        else -> "Active"
    }
    val color = when {
        revoked || closed -> MaterialTheme.colorScheme.surfaceVariant
        else -> Lime
    }
    Surface(color = color, contentColor = if (color == Lime) Ink else MaterialTheme.colorScheme.onSurface, shape = RoundedCornerShape(8.dp)) {
        Text(label, Modifier.padding(horizontal = 8.dp, vertical = 4.dp).testTag("link-status"), style = MaterialTheme.typography.labelMedium)
    }
}

@Composable
fun MarketingPhotoFallback(authorised: Boolean, modifier: Modifier = Modifier) {
    Box(modifier.clip(RoundedCornerShape(16.dp)).background(Brush.linearGradient(listOf(ForestDeep, Forest))), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Icon(Icons.Rounded.Apartment, null, tint = WarmWhite.copy(alpha = 0.8f))
            Text(
                if (authorised) "Photograph stays in the private library" else "No photograph",
                style = MaterialTheme.typography.labelSmall, color = WarmWhite.copy(alpha = 0.75f),
            )
        }
    }
}

@Composable
fun MarketingEmptyState(title: String, message: String, action: String?, onAction: () -> Unit) {
    Surface(Modifier.fillMaxWidth().testTag("marketing-empty"), shape = RoundedCornerShape(22.dp), color = Forest) {
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Icon(Icons.Rounded.Campaign, null, tint = Lime)
            Text(title, style = MaterialTheme.typography.titleLarge, color = WarmWhite)
            Text(message, style = MaterialTheme.typography.bodyMedium, color = WarmWhite.copy(alpha = 0.78f))
            if (action != null) Button(onAction, colors = ButtonDefaults.buttonColors(containerColor = Lime, contentColor = Ink)) { Text(action) }
        }
    }
}

@Composable
fun MarketingEnquiryRow(
    lead: AttributedLeadDto,
    zone: ZoneId,
    selfId: String,
    onOpen: () -> Unit,
    onMessage: (() -> Unit)?,
) {
    val managedElsewhere = lead.operationalOwnerId != null && lead.operationalOwnerId != selfId
    val title = if (lead.kind == "viewing_request") "Viewing requested" else "Enquiry submitted"
    Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(formatInstant(lead.createdAt, zone), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(
                if (managedElsewhere) "Attributed to your link · Managed by another agent"
                else "Attributed to your link · Assigned to you",
                style = MaterialTheme.typography.bodySmall,
            )
            if (lead.kind == "viewing_request") {
                Text("This is a requested time, not a confirmed viewing.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(onOpen) { Text("Open enquiry") }
                if (!managedElsewhere && onMessage != null) TextButton(onMessage) { Text("Open conversation") }
            }
        }
    }
}

fun formatInstant(iso: String?, zone: ZoneId): String {
    if (iso.isNullOrBlank()) return "Time not returned"
    return runCatching {
        Instant.parse(iso).atZone(zone).format(DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.US))
    }.getOrDefault(iso)
}

@Composable
fun MarketingRangeControl(range: MarketingRange, onChange: (MarketingRange) -> Unit) {
    var custom by remember { mutableStateOf(false) }
    var from by remember(range) { mutableStateOf(range.from.orEmpty()) }
    var to by remember(range) { mutableStateOf(range.to.orEmpty()) }
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(MarketingPreset.D7, MarketingPreset.D30, MarketingPreset.D90).forEach { preset ->
            FilterChip(range.preset == preset, { onChange(MarketingRange(preset)) }, label = { Text(preset.label) })
        }
        FilterChip(range.preset == MarketingPreset.CUSTOM, { custom = true }, label = { Text("Custom") })
    }
    if (custom) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(from, { from = it.take(10) }, label = { Text("From YYYY-MM-DD") }, singleLine = true)
            OutlinedTextField(to, { to = it.take(10) }, label = { Text("To YYYY-MM-DD") }, singleLine = true)
            val next = MarketingRange(MarketingPreset.CUSTOM, from, to)
            TextButton({ if (next.valid()) { onChange(next); custom = false } }, enabled = next.valid()) { Text("Apply range") }
        }
    }
}
