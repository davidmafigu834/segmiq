package com.segmiq.solarcare.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.theme.*
import kotlin.math.abs

/**
 * Power flow between solar, grid, battery and home around the inverter. Dots move only along links
 * the reading supports, and only while the reading is current and system animations are enabled.
 */
@Composable fun EnergyFlowDiagram(reading: PowerReading?, freshness: Freshness, inverterLabel: String, modifier: Modifier = Modifier) {
    val flow = EnergyFlow.of(reading, freshness)
    val colors = CareTheme.colors
    val animate = LocalCareMotion.current && flow.anyMotion
    val phase: State<Float>? = if (animate) {
        rememberInfiniteTransition(label = "Energy flow").animateFloat(0f, 1f,
            infiniteRepeatable(tween(1600, easing = LinearEasing), RepeatMode.Restart), label = "Flow phase")
    } else null
    val idle = colors.divider
    val summary = flowSummary(reading, freshness)
    BoxWithConstraints(modifier.fillMaxWidth().height(320.dp).semantics { contentDescription = summary }) {
        // Nodes sit in the corners so every link keeps a visible length on narrow phones.
        val nodeWidth = ((maxWidth - INVERTER_WIDTH) / 2 - 8.dp).coerceIn(84.dp, 124.dp)
        Canvas(Modifier.matchParentSize().clearAndSetSemantics { }) {
            val nodeHalfHeight = NODE_HEIGHT.toPx() / 2
            val nodeHalfWidth = nodeWidth.toPx() / 2
            val center = Offset(size.width / 2, size.height / 2)
            val solar = Offset(nodeHalfWidth, nodeHalfHeight)
            val grid = Offset(size.width - nodeHalfWidth, nodeHalfHeight)
            val battery = Offset(nodeHalfWidth, size.height - nodeHalfHeight)
            val home = Offset(size.width - nodeHalfWidth, size.height - nodeHalfHeight)
            val stroke = 2.dp.toPx()
            val dash = PathEffect.dashPathEffect(floatArrayOf(6f, 8f))
            fun link(from: Offset, to: Offset, active: Boolean, color: Color) {
                drawLine(if (active) color.copy(alpha = .55f) else idle, from, to, stroke, pathEffect = if (active) null else dash)
                val p = phase?.value ?: return
                if (!active) return
                repeat(3) { k ->
                    val t = (p + k / 3f) % 1f
                    drawCircle(color, 4.dp.toPx(), Offset(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t))
                }
            }
            link(solar, center, flow.solarToInverter, colors.solar)
            if (flow.gridExport) link(center, grid, true, colors.grid) else link(grid, center, flow.gridImport, colors.grid)
            if (flow.batteryDischarging) link(battery, center, true, colors.battery) else link(center, battery, flow.batteryCharging, colors.battery)
            link(center, home, flow.toHome, colors.consumption)
        }
        val r = reading?.takeIf { freshness != Freshness.UNAVAILABLE }
        FlowNode("Solar", CareIcons.Sun, colors.solar, r?.let { kw(it.solarKw) },
            r?.let { if (flow.solarToInverter || freshness != Freshness.CURRENT && it.solarKw > EnergyFlow.THRESHOLD_KW) "Producing" else "Not producing" },
            nodeWidth, Modifier.align(Alignment.TopStart))
        FlowNode("Grid", CareIcons.Grid, colors.grid, r?.let { kw(abs(it.gridKw)) }, r?.let {
            when {
                !it.gridAvailable -> "Unavailable"
                it.gridKw > EnergyFlow.THRESHOLD_KW -> "Importing"
                it.gridKw < -EnergyFlow.THRESHOLD_KW -> "Exporting"
                else -> "Idle"
            }
        }, nodeWidth, Modifier.align(Alignment.TopEnd))
        FlowNode("Home", CareIcons.Home, colors.consumption, r?.let { kw(it.loadKw) }, r?.let { "Using" }, nodeWidth, Modifier.align(Alignment.BottomEnd))
        FlowNode("Battery", CareIcons.Battery, colors.battery, r?.let { kw(abs(it.batteryKw)) },
            r?.let { "${EnergyFlow.battery(it).label} · ${it.batteryPercent}%" }, nodeWidth, Modifier.align(Alignment.BottomStart))
        Surface(Modifier.align(Alignment.Center).width(INVERTER_WIDTH), color = MaterialTheme.colorScheme.surfaceVariant,
            shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(horizontal = 6.dp, vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(CareIcons.Inverter, null, Modifier.size(22.dp), tint = colors.accent)
                Text(inverterLabel, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center, maxLines = 2)
            }
        }
    }
}
private fun kw(value: Double) = "${decimal(value)} kW"
private val INVERTER_WIDTH = 76.dp
private val NODE_HEIGHT = 96.dp

@Composable private fun FlowNode(title: String, icon: ImageVector, color: Color, value: String?, detail: String?, width: Dp, modifier: Modifier) {
    Surface(modifier.width(width).heightIn(min = NODE_HEIGHT), color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(16.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, color.copy(alpha = .35f))) {
        Column(Modifier.padding(vertical = 8.dp, horizontal = 6.dp), horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Icon(icon, null, Modifier.size(20.dp), tint = color)
            Text(title, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(value ?: "—", style = MaterialTheme.typography.titleSmall)
            Text(detail ?: "Unknown", style = MaterialTheme.typography.labelSmall, color = color, textAlign = TextAlign.Center, maxLines = 2)
        }
    }
}

fun flowSummary(reading: PowerReading?, freshness: Freshness): String {
    if (reading == null || freshness == Freshness.UNAVAILABLE) return "Energy flow unavailable. No current reading."
    val prefix = if (freshness == Freshness.STALE) "Saved simulated reading, not current. " else "Simulated reading. "
    val grid = when {
        !reading.gridAvailable -> "Grid unavailable"
        reading.gridKw > EnergyFlow.THRESHOLD_KW -> "Grid importing ${decimal(reading.gridKw)} kilowatts"
        reading.gridKw < -EnergyFlow.THRESHOLD_KW -> "Grid exporting ${decimal(-reading.gridKw)} kilowatts"
        else -> "Grid idle"
    }
    return prefix + "Solar ${decimal(reading.solarKw)} kilowatts. Home using ${decimal(reading.loadKw)} kilowatts. " +
        "Battery ${EnergyFlow.battery(reading).label.lowercase()} at ${decimal(abs(reading.batteryKw))} kilowatts, ${reading.batteryPercent} percent. $grid."
}
