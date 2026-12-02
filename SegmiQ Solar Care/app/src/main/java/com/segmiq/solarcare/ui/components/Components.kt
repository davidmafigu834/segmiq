package com.segmiq.solarcare.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.*
import coil3.compose.AsyncImage
import coil3.request.ImageRequest
import coil3.request.crossfade
import com.segmiq.solarcare.R
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.theme.*
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.*

fun decimal(value: Double) = String.format(Locale.US, "%.1f", value)
fun dollars(value: Double) = String.format(Locale.US, "US$%,.2f", value)
fun percent(fraction: Double) = String.format(Locale.US, "%.0f%%", fraction * 100)
/** Rounds down so an incomplete period never reads as 100%. */
fun coveragePercent(fraction: Double): String {
    val whole = floor(fraction * 100).toInt().coerceIn(0, 100)
    return if (whole == 0 && fraction > 0) "under 1%" else "$whole%"
}
private val DATE = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK)
private val SHORT_DATE = DateTimeFormatter.ofPattern("d MMM", Locale.UK)
private val TIME = DateTimeFormatter.ofPattern("HH:mm", Locale.UK)
fun LocalDate.display(): String = format(DATE)
fun LocalDate.short(): String = format(SHORT_DATE)
fun LocalDateTime.time(): String = format(TIME)
fun LocalDateTime.display(): String = "${toLocalDate().display()} · ${time()}"

@Composable fun CareCard(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, onClickLabel: String? = null,
    content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(Spacing.radius)
    val clickModifier = if (onClick != null) Modifier.clip(shape).clickable(role = Role.Button, onClickLabel = onClickLabel, onClick = onClick) else Modifier
    Surface(modifier.fillMaxWidth().then(clickModifier), color = MaterialTheme.colorScheme.surface, shape = shape) {
        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
    }
}
@Composable fun ServicePanel(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, onClickLabel: String? = null,
    content: @Composable ColumnScope.() -> Unit) {
    val panel = CareTheme.colors.panel
    val shape = RoundedCornerShape(Spacing.radius)
    MaterialTheme(colorScheme = CareLightColors.copy(surface = panel, background = panel), typography = CareTypography) {
        val clickModifier = if (onClick != null) Modifier.clip(shape).clickable(role = Role.Button, onClickLabel = onClickLabel, onClick = onClick) else Modifier
        Surface(modifier.fillMaxWidth().then(clickModifier), color = panel, shape = shape) {
            Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp), content = content)
        }
    }
}
@Composable fun Eyebrow(text: String, color: Color = Color.Unspecified) {
    Text(text, style = MaterialTheme.typography.labelSmall,
        color = if (color == Color.Unspecified) MaterialTheme.colorScheme.onSurfaceVariant else color)
}
@Composable fun SectionTitle(title: String, action: String? = null, onClick: () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().semantics { heading() }, verticalAlignment = Alignment.CenterVertically) {
        Text(title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
        if (action != null) TextButton(onClick) { Text(action); Icon(CareIcons.Chevron, null, Modifier.size(16.dp)) }
    }
}
@Composable fun DemoBanner(text: String = "Demo · simulated data, no live connection") {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(CareIcons.Shield, null, Modifier.size(14.dp), tint = Lime)
        Text(text, style = MaterialTheme.typography.labelSmall, color = Muted)
    }
}
/** Badge drawn over photography, so it stays dark in both themes. */
@Composable fun StatusBadge(text: String, color: Color = CarePalette.Lime, modifier: Modifier = Modifier) {
    Surface(modifier, color = CarePalette.Background.copy(alpha = .86f), shape = RoundedCornerShape(50)) {
        Row(Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Canvas(Modifier.size(6.dp)) { drawCircle(color) }
            Text(text, color = color, style = CareTypography.labelSmall)
        }
    }
}
/** Small status label on cards. */
@Composable fun StatusPill(text: String, color: Color, modifier: Modifier = Modifier) {
    Surface(modifier, color = color.copy(alpha = .14f), contentColor = color, shape = RoundedCornerShape(50)) {
        Row(Modifier.padding(horizontal = 10.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Canvas(Modifier.size(6.dp)) { drawCircle(color) }
            Text(text, style = MaterialTheme.typography.labelSmall, maxLines = 1)
        }
    }
}
@Composable fun HealthStatus.color(): Color = when (this) {
    HealthStatus.NORMAL -> CareTheme.colors.positive
    HealthStatus.ATTENTION -> CareTheme.colors.warning
    HealthStatus.UNKNOWN -> CareTheme.colors.muted
}
@Composable fun IconDisk(icon: ImageVector, color: Color = Lime, modifier: Modifier = Modifier, size: Dp = 40.dp) {
    Box(modifier.size(size).background(MaterialTheme.colorScheme.surfaceVariant, CircleShape), contentAlignment = Alignment.Center) {
        Icon(icon, null, Modifier.size(size * .53f), tint = color)
    }
}
@Composable fun Avatar(name: String, onClick: (() -> Unit)? = null) {
    val initials = name.trim().split(" ").filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1).uppercase() }
    Box(Modifier.size(48.dp).clip(CircleShape).background(Lime)
        .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClickLabel = "Open profile", onClick = onClick) else Modifier)
        .semantics { contentDescription = "$name profile" }, contentAlignment = Alignment.Center) {
        Text(initials, color = CareTheme.colors.onAccent, style = CareTypography.titleMedium)
    }
}
@Composable fun Measurement(value: String, unit: String, modifier: Modifier = Modifier,
    color: Color = MaterialTheme.colorScheme.onSurface, style: TextStyle = MaterialTheme.typography.headlineMedium) {
    Row(modifier, verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(value, color = color, style = style.copy(fontFeatureSettings = "tnum"), modifier = Modifier.alignByBaseline())
        if (unit.isNotEmpty()) Text(unit, color = color, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.alignByBaseline())
    }
}
@Composable fun Metric(label: String, value: String, detail: String, modifier: Modifier = Modifier, accent: Color = Lime) {
    CareCard(modifier) {
        Eyebrow(label)
        Text(value, style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"), color = accent)
        Text(detail, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
    }
}
@Composable fun MetricPair(first: @Composable (Modifier) -> Unit, second: @Composable (Modifier) -> Unit) {
    val fontScale = LocalDensity.current.fontScale
    BoxWithConstraints {
        if (maxWidth < 275.dp || (fontScale > 1.3f && maxWidth < 440.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { first(Modifier); second(Modifier) }
        } else Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { first(Modifier.weight(1f)); second(Modifier.weight(1f)) }
    }
}
@Composable fun ChoiceTabs(options: List<String>, selected: String, onSelect: (String) -> Unit, label: String? = null) {
    val columns = if (LocalDensity.current.fontScale > 1.3f) 2 else options.size.coerceAtMost(4)
    val colors = CareTheme.colors
    Column(Modifier.semantics { if (label != null) contentDescription = label }, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        options.chunked(columns).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                row.forEach { option ->
                    val isSelected = selected == option
                    Surface(Modifier.weight(1f).heightIn(min = Spacing.touch).clip(RoundedCornerShape(12.dp))
                        .semantics { this.selected = isSelected }
                        .clickable(role = Role.Tab) { onSelect(option) },
                        color = if (isSelected) colors.accent else MaterialTheme.colorScheme.surfaceVariant,
                        contentColor = if (isSelected) colors.onAccent else MaterialTheme.colorScheme.onSurface,
                        shape = RoundedCornerShape(12.dp)) {
                        Box(Modifier.padding(horizontal = 6.dp, vertical = 12.dp), contentAlignment = Alignment.Center) {
                            Text(option, style = MaterialTheme.typography.labelMedium, maxLines = 1)
                        }
                    }
                }
                repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}
@Composable fun PeriodFilter(selected: EnergyPeriod, onSelect: (EnergyPeriod) -> Unit) =
    ChoiceTabs(EnergyPeriod.entries.map { it.label }, selected.label, { label -> onSelect(EnergyPeriod.entries.first { it.label == label }) }, "Period")

@Composable fun FilterRow(options: List<String>, selected: String, onSelect: (String) -> Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { option -> FilterChip(selected == option, { onSelect(option) }, label = { Text(option) }, modifier = Modifier.heightIn(min = Spacing.touch)) }
    }
}

@Composable fun SolarCarePhotoHeader(
    modifier: Modifier = Modifier, image: Any = R.drawable.hero_solar_home_illustrative,
    description: String = "Representative illustration of a Zimbabwean solar home", height: Dp = 184.dp,
    caption: String = "Illustrative solar home", content: @Composable BoxScope.() -> Unit = {}
) {
    val request = ImageRequest.Builder(LocalContext.current).data(image).crossfade(if (LocalCareMotion.current) 220 else 0).build()
    Box(modifier.fillMaxWidth().height(height).clip(RoundedCornerShape(Spacing.radius)).background(CarePalette.Surface)) {
        AsyncImage(request, description, Modifier.matchParentSize(), placeholder = painterResource(R.drawable.photo_placeholder),
            error = painterResource(R.drawable.photo_placeholder), contentScale = ContentScale.Crop)
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(listOf(CarePalette.Background.copy(alpha = .08f),
            CarePalette.Background.copy(alpha = .02f), CarePalette.Background.copy(alpha = .9f)))))
        Surface(Modifier.align(Alignment.TopEnd).padding(10.dp), color = CarePalette.Background.copy(alpha = .7f), shape = RoundedCornerShape(6.dp)) {
            Text(caption, Modifier.padding(horizontal = 7.dp, vertical = 4.dp), color = CarePalette.Text, style = CareTypography.labelSmall)
        }
        content()
    }
}
@Composable fun ActionTile(title: String, icon: ImageVector, onClick: () -> Unit, modifier: Modifier = Modifier, color: Color = Lime) {
    Surface(modifier.heightIn(min = 100.dp).clip(RoundedCornerShape(18.dp)).clickable(role = Role.Button, onClick = onClick),
        color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Icon(icon, null, Modifier.size(25.dp), tint = color)
            Text(title, style = MaterialTheme.typography.titleSmall)
        }
    }
}
@Composable fun ActionRow(title: String, subtitle: String, icon: ImageVector, onClick: () -> Unit, modifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null) {
    Row(modifier.fillMaxWidth().heightIn(min = 60.dp).clip(RoundedCornerShape(12.dp))
        .clickable(role = Role.Button, onClick = onClick).padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, Modifier.size(23.dp), tint = MaterialTheme.colorScheme.onSurface)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            if (subtitle.isNotEmpty()) Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
        }
        trailing?.invoke()
        Icon(CareIcons.Chevron, null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Smallest 1, 2, 3, 4, 5, 6 or 8 × 10ⁿ at or above [value], so the axis maximum and its midpoint are round numbers. */
fun niceCeiling(value: Float): Float {
    if (value <= 0f) return 1f
    val magnitude = 10.0.pow(floor(log10(value.toDouble()))).toFloat()
    return listOf(1f, 2f, 3f, 4f, 5f, 6f, 8f, 10f).first { it * magnitude >= value * 0.999f } * magnitude
}

/** A chart value; [value] is null when there is no reading for that bucket. */
data class ChartPoint(val label: String, val value: Float?, val detail: String = label, val note: String? = null)

@Composable fun SolarCareEnergyChart(
    points: List<ChartPoint>, selectedIndex: Int, onSelect: (Int) -> Unit, unit: String, color: Color, bars: Boolean,
    modifier: Modifier = Modifier, secondary: List<Float?>? = null, secondaryColor: Color = Color.Unspecified,
    secondaryLabel: String? = null, height: Dp = 168.dp, description: String = "Simulated energy chart in $unit",
    primaryLabel: String? = null
) {
    if (points.isEmpty()) {
        Text("No readings for this period.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    val index = selectedIndex.coerceIn(points.indices)
    val point = points[index]
    val peak = (points.mapNotNull { it.value } + secondary.orEmpty().filterNotNull()).maxOrNull()?.coerceAtLeast(.5f) ?: 1f
    val maxValue = niceCeiling(peak)
    val axisLabel: (Float) -> String = { v -> if (maxValue >= 10f) v.roundToInt().toString() else decimal(v.toDouble()) }
    val motion = LocalCareMotion.current
    val progress = remember(points.size, bars) { Animatable(if (motion) 0f else 1f) }
    LaunchedEffect(points.size, bars) { if (motion) progress.animateTo(1f, tween(360)) else progress.snapTo(1f) }
    val grid = MaterialTheme.colorScheme.outlineVariant
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    val valueText = point.value?.let { "${decimal(it.toDouble())} $unit" } ?: "No reading"
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(point.detail, color = muted, style = MaterialTheme.typography.labelSmall)
            Text(valueText, color = if (point.value == null) muted else color,
                style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"))
            point.note?.let { Text(it, color = muted, style = MaterialTheme.typography.bodySmall) }
        }
        IconButton(onClick = { onSelect((index - 1).coerceAtLeast(0)) }, enabled = index > 0) {
            Icon(CareIcons.Back, "Previous reading", Modifier.size(18.dp))
        }
        IconButton(onClick = { onSelect((index + 1).coerceAtMost(points.lastIndex)) }, enabled = index < points.lastIndex) {
            Icon(CareIcons.Chevron, "Next reading", Modifier.size(18.dp))
        }
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Column(Modifier.height(height).width(32.dp), verticalArrangement = Arrangement.SpaceBetween) {
            Text(axisLabel(maxValue), style = MaterialTheme.typography.labelSmall, color = muted)
            Text(axisLabel(maxValue / 2), style = MaterialTheme.typography.labelSmall, color = muted)
            Text("0", style = MaterialTheme.typography.labelSmall, color = muted)
        }
        Column(Modifier.weight(1f)) {
            Canvas(modifier.fillMaxWidth().height(height)
                .semantics {
                    contentDescription = description
                    stateDescription = "${point.detail}, $valueText"
                    customActions = listOf(
                        CustomAccessibilityAction("Previous reading") { onSelect((index - 1).coerceAtLeast(0)); true },
                        CustomAccessibilityAction("Next reading") { onSelect((index + 1).coerceAtMost(points.lastIndex)); true })
                }
                .pointerInput(points.size, bars) {
                    detectTapGestures { offset ->
                        val selected = if (bars) (offset.x / size.width * points.size).toInt()
                            else (offset.x / size.width * (points.size - 1)).roundToInt()
                        onSelect(selected.coerceIn(0, points.lastIndex))
                    }
                }) {
                val p = progress.value
                repeat(3) { i -> val y = size.height * i / 2f
                    drawLine(grid.copy(alpha = .65f), Offset(0f, y), Offset(size.width, y), 1.dp.toPx()) }
                if (bars) {
                    val gap = size.width / points.size
                    points.forEachIndexed { i, pt ->
                        val x = gap * i + gap * .2f
                        val w = gap * .6f
                        val v = pt.value
                        if (v == null) drawCircle(muted.copy(alpha = .5f), 1.6.dp.toPx(), Offset(x + w / 2, size.height - 2.dp.toPx()))
                        else {
                            val h = (v / maxValue * size.height * p).coerceAtLeast(2.dp.toPx())
                            drawRoundRect(color.copy(alpha = if (i == index) 1f else .55f), Offset(x, size.height - h), Size(w, h), CornerRadius(3.dp.toPx()))
                        }
                    }
                    val cx = gap * index + gap / 2
                    drawLine(grid, Offset(cx, 0f), Offset(cx, size.height), 1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 5f)))
                } else {
                    val step = size.width / (points.size - 1).coerceAtLeast(1)
                    fun drawSeries(values: List<Float?>, c: Color, fill: Boolean, width: Float) {
                        var segment = mutableListOf<Offset>()
                        val segments = mutableListOf<List<Offset>>()
                        values.forEachIndexed { i, v ->
                            if (v == null) { if (segment.isNotEmpty()) segments += segment; segment = mutableListOf() }
                            else segment += Offset(i * step, size.height * (1 - v / maxValue * p))
                        }
                        if (segment.isNotEmpty()) segments += segment
                        segments.forEach { coords ->
                            if (coords.size == 1) { drawCircle(c, width, coords.first()); return@forEach }
                            val path = Path().apply {
                                moveTo(coords.first().x, coords.first().y)
                                coords.zipWithNext().forEach { (a, b) -> val m = (a.x + b.x) / 2; cubicTo(m, a.y, m, b.y, b.x, b.y) }
                            }
                            if (fill) {
                                val area = Path().apply { addPath(path); lineTo(coords.last().x, size.height); lineTo(coords.first().x, size.height); close() }
                                drawPath(area, Brush.verticalGradient(listOf(c.copy(alpha = .22f), c.copy(alpha = .015f))))
                            }
                            drawPath(path, c, style = Stroke(width, cap = StrokeCap.Round, join = StrokeJoin.Round))
                        }
                    }
                    secondary?.let { drawSeries(it, secondaryColor.copy(alpha = .7f), false, 1.6.dp.toPx()) }
                    drawSeries(points.map { it.value }, color, true, 2.5.dp.toPx())
                    val x = index * step
                    drawLine(grid, Offset(x, 0f), Offset(x, size.height), 1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 5f)))
                    point.value?.let { drawCircle(color, 4.dp.toPx(), Offset(x, size.height * (1 - it / maxValue * p))) }
                }
            }
            Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                val ticks = listOf(0, points.lastIndex / 3, points.lastIndex * 2 / 3, points.lastIndex).distinct()
                ticks.forEach { Text(points[it].label, style = MaterialTheme.typography.labelSmall, color = muted) }
            }
        }
    }
    if (secondary != null && secondaryLabel != null) Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        LegendDot(color, primaryLabel ?: "Selected"); LegendDot(secondaryColor, secondaryLabel)
    }
    Text("Tap the chart or use the arrows to inspect each reading.", color = muted, style = MaterialTheme.typography.bodySmall)
}
@Composable private fun LegendDot(color: Color, label: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Canvas(Modifier.size(8.dp)) { drawCircle(color) }
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
@Composable fun MiniProductionChart(values: List<Float?>, modifier: Modifier = Modifier) {
    val solar = EnergyColors.Solar
    val accent = CareTheme.colors.battery
    val muted = MaterialTheme.colorScheme.outlineVariant
    val peak = values.filterNotNull().maxOrNull()?.coerceAtLeast(.5f) ?: 1f
    Canvas(modifier.fillMaxWidth().height(68.dp).semantics { contentDescription = "Simulated hourly solar power today, not live" }) {
        val gap = size.width / values.size.coerceAtLeast(1)
        values.forEachIndexed { index, v ->
            if (v == null) drawCircle(muted, 1.5.dp.toPx(), Offset(index * gap + gap / 2, size.height - 2.dp.toPx()))
            else {
                val h = (v / peak * size.height).coerceAtLeast(2.dp.toPx())
                drawRoundRect(Brush.verticalGradient(listOf(accent, solar)), Offset(index * gap + gap * .18f, size.height - h),
                    Size(gap * .64f, h), CornerRadius(2.dp.toPx()))
            }
        }
    }
}
@Composable fun BatteryGauge(percent: Int?, modifier: Modifier = Modifier, status: String = "Battery charge") {
    val charge by animateFloatAsState((percent ?: 0) / 100f, tween(if (LocalCareMotion.current) 700 else 0), label = "Battery charge")
    val track = MaterialTheme.colorScheme.surfaceVariant
    val solar = EnergyColors.Solar
    val battery = EnergyColors.Battery
    val label = percent?.let { "$it percent battery state of charge. $status." } ?: "Battery state of charge unknown."
    Box(modifier.size(210.dp).semantics(mergeDescendants = true) { contentDescription = label }, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize().padding(12.dp)) {
            drawArc(track, 135f, 270f, false, style = Stroke(13.dp.toPx(), cap = StrokeCap.Round))
            if (percent != null) drawArc(Brush.sweepGradient(listOf(solar, battery, solar)),
                135f, 270f * charge, false, style = Stroke(13.dp.toPx(), cap = StrokeCap.Round))
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Icon(CareIcons.Battery, null, Modifier.size(24.dp), tint = battery)
            Text(percent?.let { "$it%" } ?: "—", style = MaterialTheme.typography.displayLarge)
            Text(status, color = battery, style = MaterialTheme.typography.labelMedium)
        }
    }
}
@Composable fun DetailRow(title: String, value: String, valueColor: Color = Color.Unspecified) {
    Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(title, Modifier.weight(1f), color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
        Text(value, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium,
            color = if (valueColor == Color.Unspecified) MaterialTheme.colorScheme.onSurface else valueColor)
    }
}
enum class Tone { INFO, WARNING, CRITICAL }
@Composable private fun Tone.color(): Color = when (this) {
    Tone.INFO -> CareTheme.colors.accent
    Tone.WARNING -> CareTheme.colors.warning
    Tone.CRITICAL -> CareTheme.colors.critical
}
@Composable fun StateCard(title: String, body: String, action: String? = null, onAction: () -> Unit = {},
    icon: ImageVector = CareIcons.Wifi, tone: Tone = Tone.WARNING, secondaryAction: String? = null, onSecondary: () -> Unit = {}) {
    CareCard {
        IconDisk(icon, tone.color(), size = 56.dp)
        Text(title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.semantics { heading() })
        Text(body, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (action != null || secondaryAction != null) Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (action != null) Button(onAction, Modifier.heightIn(min = Spacing.touch)) {
                Icon(CareIcons.Refresh, null, Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)); Text(action)
            }
            if (secondaryAction != null) TextButton(onSecondary, Modifier.heightIn(min = Spacing.touch)) { Text(secondaryAction) }
        }
    }
}
/** Compact banner for stale, failed or simulated states at the top of a screen. */
@Composable fun NoticeBanner(title: String, body: String, tone: Tone = Tone.WARNING, icon: ImageVector = CareIcons.Wifi,
    action: String? = null, onAction: () -> Unit = {}) {
    val color = tone.color()
    Surface(Modifier.fillMaxWidth(), color = color.copy(alpha = .12f), shape = RoundedCornerShape(16.dp)) {
        Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, null, Modifier.size(22.dp), tint = color)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                Text(body, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (action != null) TextButton(onAction, Modifier.heightIn(min = Spacing.touch)) { Text(action, maxLines = 1, overflow = TextOverflow.Ellipsis) }
        }
    }
}
@Composable fun LoadingState(message: String = "Loading your installation…") {
    CareCard(Modifier.semantics(mergeDescendants = true) { contentDescription = message }) {
        Eyebrow("GETTING YOUR SYSTEM READY")
        listOf(.8f, 1f, .6f).forEach { fraction ->
            Box(Modifier.fillMaxWidth(fraction).height(if (fraction == 1f) 100.dp else 16.dp).clip(RoundedCornerShape(10.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant))
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
            Text(message, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

    }
}
