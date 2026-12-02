package com.segmiq.solarcare.ui.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathBuilder
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/** Original 24 dp outline family: 1.75 unit strokes, rounded caps and joins. */
object CareIcons {
    private fun icon(name: String, block: PathBuilder.() -> Unit) =
        ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = null, stroke = SolidColor(Color.Black), strokeLineWidth = 1.75f,
                strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round, pathBuilder = block)
        }.build()
    val Home by lazy { icon("Home") {
        moveTo(3f, 10f); lineTo(12f, 3f); lineTo(21f, 10f)
        moveTo(5f, 9f); verticalLineTo(21f); horizontalLineTo(19f); verticalLineTo(9f)
        moveTo(10f,21f); verticalLineTo(14f); horizontalLineTo(14f); verticalLineTo(21f)
    } }
    val Solar by lazy { icon("Solar panel") {
        moveTo(5f,7f); lineTo(19f,7f); lineTo(22f,17f); lineTo(2f,17f); close()
        moveTo(4f,12f); horizontalLineTo(20f)
        moveTo(9f,7f); lineTo(8f,17f); moveTo(15f,7f); lineTo(16f,17f)
        moveTo(12f,17f); verticalLineTo(21f); moveTo(7f,21f); horizontalLineTo(17f)
        moveTo(12f,2f); verticalLineTo(4f)
    } }
    val Sun by lazy { icon("Sun") {
        moveTo(16f,12f); arcTo(4f,4f,0f,true,true,8f,12f); arcTo(4f,4f,0f,true,true,16f,12f)
        moveTo(12f,2f); verticalLineTo(4f); moveTo(12f,20f); verticalLineTo(22f)
        moveTo(2f,12f); horizontalLineTo(4f); moveTo(20f,12f); horizontalLineTo(22f)
        moveTo(5f,5f); lineTo(6.5f,6.5f); moveTo(17.5f,17.5f); lineTo(19f,19f)
        moveTo(5f,19f); lineTo(6.5f,17.5f); moveTo(17.5f,6.5f); lineTo(19f,5f)
    } }
    val Battery by lazy { icon("Battery") {
        moveTo(9f,4f); verticalLineTo(2f); horizontalLineTo(15f); verticalLineTo(4f)
        moveTo(6f,4f); horizontalLineTo(18f); verticalLineTo(22f); horizontalLineTo(6f); close()
        moveTo(9f,8f); horizontalLineTo(15f); moveTo(9f,12f); horizontalLineTo(15f); moveTo(9f,16f); horizontalLineTo(15f)
    } }
    val Grid by lazy { icon("Electricity grid") {
        moveTo(12f,2f); lineTo(5f,22f); moveTo(12f,2f); lineTo(19f,22f)
        moveTo(5f,7f); horizontalLineTo(19f); moveTo(3f,11f); horizontalLineTo(21f)
        moveTo(8f,7f); lineTo(16f,11f); moveTo(16f,7f); lineTo(8f,11f)
        moveTo(8f,15f); lineTo(17f,19f); moveTo(16f,15f); lineTo(7f,19f)
        moveTo(4f,11f); verticalLineTo(14f); moveTo(20f,11f); verticalLineTo(14f)
    } }
    val Inverter by lazy { icon("Inverter") {
        moveTo(6f,3f); horizontalLineTo(18f); verticalLineTo(21f); horizontalLineTo(6f); close()
        moveTo(9f,7f); horizontalLineTo(15f); verticalLineTo(11f); horizontalLineTo(9f); close()
        moveTo(9f,15f); horizontalLineTo(10f); moveTo(14f,15f); horizontalLineTo(15f)
        moveTo(9f,21f); verticalLineTo(23f); moveTo(15f,21f); verticalLineTo(23f)
    } }
    val Bolt by lazy { icon("Energy") { moveTo(13f,2f); lineTo(5f,13f); horizontalLineTo(11f); lineTo(10f,22f); lineTo(20f,9f); horizontalLineTo(13f); close() } }
    val Flow by lazy { icon("Energy flow") {
        moveTo(12f,3f); verticalLineTo(9f); moveTo(9f,6f); lineTo(12f,9f); lineTo(15f,6f)
        moveTo(4f,18f); lineTo(9f,13f); moveTo(4f,14f); verticalLineTo(18f); horizontalLineTo(8f)
        moveTo(20f,18f); lineTo(15f,13f); moveTo(16f,18f); horizontalLineTo(20f); verticalLineTo(14f)
    } }
    val Chart by lazy { icon("Energy chart") { moveTo(3f,3f); verticalLineTo(21f); horizontalLineTo(22f); moveTo(7f,17f); verticalLineTo(12f); moveTo(12f,17f); verticalLineTo(7f); moveTo(17f,17f); verticalLineTo(10f) } }
    val Shield by lazy { icon("System health") { moveTo(12f,2f); lineTo(21f,6f); verticalLineTo(12f); curveTo(21f,17f,17f,21f,12f,23f); curveTo(7f,21f,3f,17f,3f,12f); verticalLineTo(6f); close(); moveTo(8f,12f); lineTo(11f,15f); lineTo(16f,9f) } }
    val Wifi by lazy { icon("Monitoring connection") { moveTo(2f,8f); curveTo(7f,3f,17f,3f,22f,8f); moveTo(5f,12f); curveTo(9f,8f,15f,8f,19f,12f); moveTo(9f,16f); curveTo(11f,14f,13f,14f,15f,16f); moveTo(12f,20f); lineTo(12.01f,20f) } }
    val Support by lazy { icon("Support") { moveTo(4f,13f); verticalLineTo(10f); curveTo(4f,-1f,20f,-1f,20f,10f); verticalLineTo(17f); curveTo(20f,20f,17f,21f,14f,21f); moveTo(4f,11f); horizontalLineTo(7f); verticalLineTo(17f); horizontalLineTo(4f); close(); moveTo(17f,11f); horizontalLineTo(20f); verticalLineTo(17f); horizontalLineTo(17f); close() } }
    val Chat by lazy { icon("Chat") { moveTo(4f,3f); horizontalLineTo(20f); verticalLineTo(17f); horizontalLineTo(9f); lineTo(4f,22f); close(); moveTo(8f,8f); horizontalLineTo(16f); moveTo(8f,12f); horizontalLineTo(13f) } }
    val Phone by lazy { icon("Call") { moveTo(5f,3f); horizontalLineTo(9f); lineTo(10f,8f); lineTo(7f,10f); curveTo(8f,13f,11f,16f,14f,17f); lineTo(16f,14f); lineTo(21f,15f); verticalLineTo(19f); curveTo(21f,25f,1f,17f,3f,5f); close() } }
    val Document by lazy { icon("Document") { moveTo(5f,2f); horizontalLineTo(15f); lineTo(20f,7f); verticalLineTo(22f); horizontalLineTo(5f); close(); moveTo(14f,2f); verticalLineTo(8f); horizontalLineTo(20f); moveTo(9f,12f); horizontalLineTo(16f); moveTo(9f,16f); horizontalLineTo(16f) } }
    val Payment by lazy { icon("Payments") { moveTo(3f,5f); horizontalLineTo(21f); verticalLineTo(20f); horizontalLineTo(3f); close(); moveTo(3f,10f); horizontalLineTo(21f); moveTo(7f,15f); horizontalLineTo(11f) } }
    val Calendar by lazy { icon("Maintenance booking") { moveTo(3f,5f); horizontalLineTo(21f); verticalLineTo(22f); horizontalLineTo(3f); close(); moveTo(7f,2f); verticalLineTo(7f); moveTo(17f,2f); verticalLineTo(7f); moveTo(3f,10f); horizontalLineTo(21f); moveTo(8f,15f); lineTo(11f,18f); lineTo(17f,13f) } }
    val Bell by lazy { icon("Notifications") { moveTo(4f,17f); horizontalLineTo(20f); lineTo(18f,14f); verticalLineTo(8f); curveTo(18f,0f,6f,0f,6f,8f); verticalLineTo(14f); close(); moveTo(9f,21f); curveTo(10f,23f,14f,23f,15f,21f) } }
    val Person by lazy { icon("Customer") { moveTo(16f,7f); arcTo(4f,4f,0f,true,true,8f,7f); arcTo(4f,4f,0f,true,true,16f,7f); moveTo(3f,22f); curveTo(3f,11f,21f,11f,21f,22f) } }
    val Pin by lazy { icon("Property location") { moveTo(19f,9f); curveTo(19f,15f,12f,22f,12f,22f); curveTo(12f,22f,5f,15f,5f,9f); curveTo(5f,-1f,19f,-1f,19f,9f); close(); moveTo(14f,9f); arcTo(2f,2f,0f,true,true,10f,9f); arcTo(2f,2f,0f,true,true,14f,9f) } }
    val Check by lazy { icon("Complete") { moveTo(5f,12f); lineTo(10f,17f); lineTo(20f,6f) } }
    val Chevron by lazy { icon("Open") { moveTo(9f,5f); lineTo(16f,12f); lineTo(9f,19f) } }
    val Back by lazy { icon("Back") { moveTo(14f,5f); lineTo(7f,12f); lineTo(14f,19f) } }
    val More by lazy { icon("More") { moveTo(4f,12f); lineTo(4.01f,12f); moveTo(12f,12f); lineTo(12.01f,12f); moveTo(20f,12f); lineTo(20.01f,12f) } }
    val Settings by lazy { icon("Settings") { moveTo(3f,6f); horizontalLineTo(21f); moveTo(3f,12f); horizontalLineTo(21f); moveTo(3f,18f); horizontalLineTo(21f); moveTo(8f,3f); verticalLineTo(9f); moveTo(16f,9f); verticalLineTo(15f); moveTo(10f,15f); verticalLineTo(21f) } }
    val Alert by lazy { icon("Attention") { moveTo(12f,2f); lineTo(23f,21f); horizontalLineTo(1f); close(); moveTo(12f,8f); verticalLineTo(13f); moveTo(12f,17f); lineTo(12.01f,17f) } }
    val Leaf by lazy { icon("Energy insight") { moveTo(4f,20f); curveTo(0f,5f,11f,3f,21f,3f); curveTo(22f,17f,13f,24f,4f,20f); close(); moveTo(3f,22f); lineTo(16f,9f) } }
    val Tool by lazy { icon("Service") { moveTo(15f,3f); curveTo(8f,1f,7f,9f,10f,12f); lineTo(3f,19f); lineTo(6f,22f); lineTo(13f,15f); curveTo(20f,18f,24f,11f,21f,7f); lineTo(17f,11f); lineTo(13f,7f); close() } }
    val Refresh by lazy { icon("Retry") { moveTo(21f,10f); curveTo(19f,0f,3f,1f,3f,12f); curveTo(3f,23f,20f,24f,21f,14f); moveTo(16f,10f); horizontalLineTo(21f); verticalLineTo(5f) } }
}
