package com.segmiq.sales.features.realestate

import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.segmiq.sales.R
import com.segmiq.sales.core.bootstrap.*
import com.segmiq.sales.core.design.*
import com.segmiq.sales.core.estate.EstateAccess
import com.segmiq.sales.core.estate.EstateRepository
import com.segmiq.sales.core.estate.EstateResource
import com.segmiq.sales.core.estate.ViewingDto
import com.segmiq.sales.core.estate.estateQuickActions
import com.segmiq.sales.core.network.ApiResult
import com.segmiq.sales.features.live.*
import com.segmiq.sales.ui.theme.Ink
import com.segmiq.sales.ui.theme.Lime
import com.segmiq.sales.ui.theme.WarmWhite
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter

val EstateIvory = Color(0xFFF7F4EF)
private val EstateNight = Color(0xFF0C0C0C)

@Composable
fun RealEstateHome(vm: MyDayViewModel, workspace: LiveWorkspace, go: (String) -> Unit, access: EstateAccess? = null, repository: EstateRepository? = null, marketing: com.segmiq.sales.core.estate.MarketingRepository? = null) {
    val state by vm.state.collectAsStateWithLifecycle()
    RealEstateHomeContent(state, workspace, { vm.load() }, go, access, repository, marketing)
}

/** Counts are shown only when that module's own response marks them complete. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RealEstateHomeContent(state: MyDayState, workspace: LiveWorkspace, refresh: () -> Unit, go: (String) -> Unit, access: EstateAccess? = null, repository: EstateRepository? = null, marketing: com.segmiq.sales.core.estate.MarketingRepository? = null) {
    var todayViewings by remember { mutableStateOf<List<ViewingDto>>(emptyList()) }
    var viewingsKnown by remember { mutableStateOf(false) }
    var viewingsPartial by remember { mutableStateOf(false) }
    LaunchedEffect(repository, access) {
        val repo = repository ?: return@LaunchedEffect
        if (access?.reason(EstateResource.VIEWINGS) != null || access == null) return@LaunchedEffect
        val zone = workspace.zone
        val start = LocalDate.now(zone).atStartOfDay(zone).toInstant()
        val end = LocalDate.now(zone).plusDays(1).atStartOfDay(zone).toInstant()
        (repo.viewings(from = start, to = end) as? ApiResult.Success)?.let { result ->
            viewingsKnown = true
            viewingsPartial = result.value.incomplete
            todayViewings = result.value.viewings
        }
    }
    var marketingSummary by remember { mutableStateOf<com.segmiq.sales.core.estate.MarketingSummaryDto?>(null) }
    LaunchedEffect(marketing) {
        val repo = marketing ?: return@LaunchedEffect
        if (repo.access.readBlock() != null) return@LaunchedEffect
        marketingSummary = (repo.summary(com.segmiq.sales.core.estate.MarketingRange()) as? ApiResult.Success)?.value
    }
    val allowed: (LiveModule) -> Boolean = workspace.navigation::allows
    val daily = state.workspace
    val metrics = state.dashboard
    val part = daily.value?.greetingPart ?: when (LocalTime.now(workspace.zone).hour) {
        in 0..11 -> "morning"; in 12..16 -> "afternoon"; else -> "evening"
    }
    val summary = if (daily.loading && daily.value == null) "Loading your daily priorities"
        else daily.value?.let { "${it.openCount} open actions in your daily workspace" }
            ?: "Your daily workspace is temporarily unavailable"
    val page = MaterialTheme.colorScheme.background
    val listState = rememberLazyListState()
    val heroFade = if (listState.firstVisibleItemIndex > 0) 0.2f
        else (1f - listState.firstVisibleItemScrollOffset / 720f).coerceIn(0.35f, 1f)
    val dark = androidx.compose.foundation.isSystemInDarkTheme()

    PullToRefreshBox(state.refreshing, refresh, Modifier.fillMaxSize().background(page)) {
        LazyColumn(
            state = listState,
            modifier = Modifier.widthIn(max = 840.dp).fillMaxSize().align(Alignment.TopCenter).testTag("home-feed"),
            contentPadding = PaddingValues(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item("hero") {
                HomeHero(
                    name = workspace.userName.substringBefore(' '),
                    organisation = workspace.organisationName,
                    part = part,
                    zone = workspace.zone.id,
                    summary = summary,
                    demo = workspace.isDemoWorkspace,
                    photoAlpha = heroFade,
                    page = page,
                    showInquiries = allowed(LiveModule.LEADS),
                    onProfile = { go(LiveModule.SETTINGS.route) },
                    onInquiries = { go(LiveModule.LEADS.route) },
                )
            }
            item("quick") {
                Box(Modifier.padding(horizontal = 20.dp)) { EstateQuickActionGrid(go) }
            }
            item("glance") {
                Text("At a glance", Modifier.padding(horizontal = 20.dp).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium)
            }
            item("metrics") {
                Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    when {
                        metrics.value?.commercial != null -> {
                            val c = metrics.value?.commercial ?: return@Column
                            val ivory = dark
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                CompactStat("New inquiries", c.newEnquiriesToday.toString(), "Today", Icons.Rounded.Forum,
                                    Modifier.weight(1f), ivory, allowed(LiveModule.LEADS)) { go(LiveModule.LEADS.route) }
                                CompactStat("Follow-ups", c.followUpsDueToday.toString(),
                                    if (c.followUpsOverdue > 0) "${c.followUpsOverdue} overdue" else "Due today",
                                    Icons.Rounded.Schedule, Modifier.weight(1f), ivory, allowed(LiveModule.TASKS)) { go(LiveModule.TASKS.route) }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                CompactStat("Viewings", if (viewingsKnown && !viewingsPartial) todayViewings.size.toString() else "–",
                                    if (!viewingsKnown) "Not loaded" else if (viewingsPartial) "Partial schedule" else "Today",
                                    Icons.Rounded.Event, Modifier.weight(1f), ivory, allowed(LiveModule.VIEWINGS) && viewingsKnown && !viewingsPartial) {
                                    go(LiveModule.VIEWINGS.route)
                                }
                                CompactStat("Open work", daily.value?.openCount?.toString() ?: "–", "In your workspace",
                                    Icons.Rounded.AssignmentLate, Modifier.weight(1f), ivory, allowed(LiveModule.TASKS)) { go(LiveModule.TASKS.route) }
                            }
                        }
                        metrics.loading -> SegmiqSkeleton(3)
                        metrics.error != null -> SegmiqErrorCard(metrics.error.message, refresh)
                        else -> EstateNotice("Metrics not available", "No daily sales metrics were returned for this workspace.", Icons.Rounded.Insights)
                    }
                    if (metrics.value != null && metrics.error != null) {
                        SegmiqErrorCard("Showing previously loaded metrics. ${metrics.error.message}", refresh)
                    }
                }
            }
            marketingSummary?.let { summary ->
                val show = summary.activeLinks > 0 || summary.totals.visits > 0 || summary.totals.enquiries > 0
                if (show) item("marketing") {
                    Surface(
                        { go(ROUTE_MARKETING) },
                        Modifier.padding(horizontal = 20.dp).fillMaxWidth().testTag("marketing-performance"),
                        shape = RoundedCornerShape(16.dp),
                        color = Color(0xFF14271E),
                        contentColor = WarmWhite,
                    ) {
                        Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
                            Text("Marketing performance", style = MaterialTheme.typography.titleSmall)
                            Text("${summary.totals.visits} human visits · ${summary.totals.enquiries} enquiries · ${summary.activeLinks} active links",
                                style = MaterialTheme.typography.bodySmall, color = Lime, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text("Past 30 days. Visits are human page views.", style = MaterialTheme.typography.labelSmall, color = WarmWhite.copy(alpha = 0.7f))
                        }
                    }
                }
            }
            item("today") {
                Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionTitle("Today's priorities", if (allowed(LiveModule.TASKS)) "All tasks" else null) { go(LiveModule.TASKS.route) }
                    when {
                        daily.value != null -> {
                            val actions = daily.value.actions
                            if (actions.isEmpty()) EstateNotice("A little breathing room", "No open actions need your attention right now.", Icons.Rounded.CheckCircleOutline)
                            actions.take(4).forEach { task ->
                                if (allowed(LiveModule.LEADS)) TaskSummaryRow(task, workspace) { go("live/lead/${task.leadId}") }
                                else SegmiqCard { Text(task.title, style = MaterialTheme.typography.titleMedium) }
                            }
                            daily.error?.let { SegmiqErrorCard("Previously loaded priorities. ${it.message}", refresh) }
                        }
                        daily.loading -> SegmiqSkeleton(4)
                        daily.error != null -> SegmiqErrorCard(daily.error.message, refresh)
                    }
                }
            }
            if (allowed(LiveModule.VIEWINGS)) item("viewings") {
                Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionTitle("Today's viewings", "Schedule") { go(LiveModule.VIEWINGS.route) }
                    when {
                        access?.reason(EstateResource.VIEWINGS) != null ->
                            Text("Your viewing schedule is not connected on this phone yet.",
                                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        todayViewings.isEmpty() ->
                            Text(if (viewingsPartial) "Today's schedule is still incomplete." else "No viewings are booked for today.",
                                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        else -> todayViewings.take(3).forEach { viewing ->
                            ViewingTimelineCard(viewing, workspace.zone) { go(estateServerRoute(EstateLink(EstateResource.VIEWINGS, viewing.id))) }
                        }
                    }
                }
            }
            item("freshness") {
                Text(
                    listOfNotNull(updatedLabel(state.updatedAt, workspace.zone), zoneCaption(workspace.zone)).joinToString(" · "),
                    Modifier.padding(horizontal = 20.dp),
                    style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun HomeHero(
    name: String,
    organisation: String,
    part: String,
    zone: String,
    summary: String,
    demo: Boolean,
    photoAlpha: Float,
    page: Color,
    showInquiries: Boolean,
    onProfile: () -> Unit,
    onInquiries: () -> Unit,
) {
    val short = LocalConfiguration.current.screenHeightDp < 700
    val date = java.time.LocalDate.now(java.time.ZoneId.of(zone)).format(DateTimeFormatter.ofPattern("EEEE, d MMM"))
    Box(Modifier.fillMaxWidth().height(if (short) 360.dp else 430.dp).testTag("home-hero")) {
        SegmiqArtwork(R.drawable.estate_home_feature, Modifier.matchParentSize().graphicsLayer { alpha = photoAlpha }, "Decorative architecture")
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(
            0f to Color.Black.copy(alpha = 0.18f),
            0.42f to Color(0xCC07140E),
            0.78f to Color(0xF207140E),
            0.94f to page,
            1f to page,
        )))
        Column(
            Modifier.fillMaxSize().statusBarsPadding().padding(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                SegmiqBrandLogo(Modifier.width(108.dp).height(32.dp), description = "SegmiQ Sales")
                Spacer(Modifier.weight(1f))
                if (demo) SegmiqLabel("DEMO", lime = true)
                IconButton(onProfile, Modifier.size(48.dp)) { SegmiqAvatar(name) }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(date.uppercase(), style = MaterialTheme.typography.labelSmall, color = Lime, letterSpacing = 1.sp)
                Text("Good $part, $name", style = MaterialTheme.typography.headlineSmall, color = Color.White,
                    modifier = Modifier.semantics { heading() })
                Text(organisation, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.92f))
                Text("Your property day", style = MaterialTheme.typography.headlineLarge, color = Color.White)
                Text(summary, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.92f), maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (showInquiries) {
                    Button(onInquiries,
                        colors = ButtonDefaults.buttonColors(containerColor = Lime, contentColor = EstateNight),
                        shape = RoundedCornerShape(14.dp), modifier = Modifier.heightIn(min = 48.dp)) {
                        Text("Review inquiries", fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.width(8.dp))
                        Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun EstateQuickActionGrid(go: (String) -> Unit) {
    val view = LocalView.current
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Quick actions", style = MaterialTheme.typography.titleLarge, modifier = Modifier.semantics { heading() })
        estateQuickActions().chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { action ->
                    val interaction = remember(action.title) { MutableInteractionSource() }
                    val pressed by interaction.collectIsPressedAsState()
                    val scale by androidx.compose.animation.core.animateFloatAsState(if (pressed) 0.97f else 1f, androidx.compose.animation.core.tween(SegmiqMotion.Press), label = "Quick action")
                    Surface(
                        onClick = {
                            view.performHapticFeedback(android.view.HapticFeedbackConstants.CONTEXT_CLICK)
                            go(action.route)
                        },
                        modifier = Modifier.weight(1f).heightIn(min = 72.dp).graphicsLayer { scaleX = scale; scaleY = scale },
                        shape = RoundedCornerShape(18.dp),
                        color = MaterialTheme.colorScheme.surface,
                        interactionSource = interaction,
                    ) {
                        Row(Modifier.padding(horizontal = 12.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Icon(quickActionIcon(action.title), null, tint = Lime, modifier = Modifier.size(22.dp))
                            Text(action.title, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

private fun quickActionIcon(title: String): ImageVector = when (title) {
    "Add Buyer" -> Icons.Rounded.PersonAddAlt
    "Add Property" -> Icons.Rounded.AddHome
    "Schedule Viewing" -> Icons.Rounded.EventAvailable
    "Add Inquiry" -> Icons.Rounded.EditNote
    "Record Meeting" -> Icons.Rounded.Mic
    "Call Customer" -> Icons.Rounded.Call
    else -> Icons.Rounded.ChevronRight
}

@Composable
private fun CompactStat(title: String, value: String, caption: String, icon: ImageVector,
                        modifier: Modifier, ivory: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val container = if (ivory) WarmWhite else MaterialTheme.colorScheme.surface
    val content = if (ivory) Ink else MaterialTheme.colorScheme.onSurface
    val muted = if (ivory) Color(0xFF5C675F) else MaterialTheme.colorScheme.onSurfaceVariant
    Surface(onClick, modifier, enabled = enabled, shape = RoundedCornerShape(16.dp), color = container, contentColor = content) {
        Column(Modifier.padding(horizontal = 12.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Icon(icon, null, tint = if (ivory) Color(0xFF3D5C2E) else Lime, modifier = Modifier.size(18.dp))
            Text(value, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
            Text(title, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(caption, style = MaterialTheme.typography.labelSmall, color = muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun ViewingTimelineCard(viewing: ViewingDto, zone: java.time.ZoneId, onClick: () -> Unit) {
    val whenText = runCatching {
        Instant.parse(viewing.scheduled_at).atZone(zone).format(DateTimeFormatter.ofPattern("HH:mm"))
    }.getOrDefault("Time unavailable")
    Surface(onClick, shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface) {
        Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(whenText, style = MaterialTheme.typography.titleMedium, color = Lime)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(viewing.listing?.address ?: "Property viewing", style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                val buyer = if (viewing.access == "full") viewing.contact?.name else null
                Text(listOfNotNull(buyer, viewing.status.replace('_', ' ')).joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            TextButton(onClick) { Text("Details") }
        }
    }
}

@Composable
fun EstateModuleRow(title: String, subtitle: String, icon: ImageVector, onClick: () -> Unit) {
    Surface(onClick, shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(icon, null, Modifier.size(22.dp), tint = Lime)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
fun EstateNotice(title: String, message: String, icon: ImageVector) {
    Surface(shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface) {
        Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(icon, null, tint = Lime, modifier = Modifier.size(22.dp))
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, style = MaterialTheme.typography.titleSmall)
                Text(message, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
