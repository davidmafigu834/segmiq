package com.segmiq.sales.features.live

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.isSystemInDarkTheme
import com.segmiq.sales.features.realestate.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.TrendingUp
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.segmiq.sales.app.NotFoundPage
import com.segmiq.sales.core.bootstrap.Experience
import com.segmiq.sales.core.bootstrap.LiveModule
import com.segmiq.sales.core.bootstrap.LiveWorkspace
import com.segmiq.sales.core.bootstrap.NavIcon
import com.segmiq.sales.core.design.SegmiqMotion
import com.segmiq.sales.core.design.SegmiqBottomNavigation
import com.segmiq.sales.core.design.SegmiqNavigationLabel
import com.segmiq.sales.core.design.SegmiqLabel
import com.segmiq.sales.core.design.SegmiqOfflineBanner
import androidx.navigation.NavType
import androidx.navigation.navArgument
import com.segmiq.sales.appContainer
import com.segmiq.sales.core.estate.ROUTE_ADD_BUYER
import com.segmiq.sales.core.estate.ROUTE_ADD_PROPERTY
import com.segmiq.sales.core.estate.ROUTE_LISTING_PHOTOS
import com.segmiq.sales.core.estate.ROUTE_SCHEDULE_VIEWING
import com.segmiq.sales.core.live.LiveSalesApi
import com.segmiq.sales.core.live.ScopedCache
import com.segmiq.sales.core.notify.SalesNotifier
import com.segmiq.sales.features.inbox.InboxDirectoryScreen
import com.segmiq.sales.features.inbox.InboxThreadScreen
import com.segmiq.sales.features.inbox.InboxViewModel
import com.segmiq.sales.features.recorder.LiveRecorderScreen
import com.segmiq.sales.features.recorder.LiveRecordingDetail
import com.segmiq.sales.features.recorder.LiveRecordingsScreen
import com.segmiq.sales.ui.theme.Ink
import com.segmiq.sales.ui.theme.Lime
import kotlinx.coroutines.flow.StateFlow

fun NavIcon.vector(): ImageVector = when (this) {
    NavIcon.HOME -> Icons.Rounded.Home
    NavIcon.INBOX -> Icons.AutoMirrored.Rounded.Chat
    NavIcon.DIALER -> Icons.Rounded.Dialpad
    NavIcon.PIPELINE -> Icons.AutoMirrored.Rounded.TrendingUp
    NavIcon.LEADS -> Icons.Rounded.PeopleOutline
    NavIcon.TASKS -> Icons.Rounded.CheckCircleOutline
    NavIcon.COPILOT -> Icons.Rounded.AutoAwesome
    NavIcon.MORE -> Icons.Rounded.MoreHoriz
    NavIcon.PROPERTY -> Icons.Rounded.HomeWork
    NavIcon.VIEWING -> Icons.Rounded.Event
    NavIcon.SOLAR -> Icons.Rounded.WbSunny
    NavIcon.VISIT -> Icons.Rounded.Place
    NavIcon.DOCUMENT -> Icons.Rounded.Description
    NavIcon.PROJECT -> Icons.Rounded.Construction
    NavIcon.PEOPLE -> Icons.Rounded.Groups
    NavIcon.HANDSHAKE -> Icons.Rounded.Handshake
    NavIcon.OFFER -> Icons.Rounded.LocalOffer
    NavIcon.TRANSACTION -> Icons.Rounded.ReceiptLong
}

const val ROUTE_LEAD = "live/lead/{id}"
const val ROUTE_ADD_LEAD = "live/lead-new"

/** Singular/plural lead terminology for the experience (Real Estate calls leads inquiries). */
data class LeadTerms(val singular: String, val plural: String)
fun LiveWorkspace.leadTerms() = if (experience == Experience.REAL_ESTATE) LeadTerms("Inquiry", "Inquiries") else LeadTerms("Lead", "Leads")

@Composable
fun LiveSalesApp(
    workspace: LiveWorkspace,
    api: LiveSalesApi,
    cache: ScopedCache,
    online: StateFlow<Boolean>,
    onSignOut: () -> Unit,
) {
    val repository = remember(api, workspace) { api.estate(workspace) }
    if (workspace.experience == Experience.REAL_ESTATE) {
        com.segmiq.sales.ui.theme.SegmiQSalesTheme(darkTheme = true) {
            com.segmiq.sales.core.design.SegmiqDarkSystemBars()
            Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                LiveSalesWorkspace(workspace, api, cache, online, onSignOut, repository)
            }
        }
    } else LiveSalesWorkspace(workspace, api, cache, online, onSignOut, repository)
}

/** Same native workspace with explicit repository injection; production uses the wrapper above. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun LiveSalesWorkspace(
    workspace: LiveWorkspace,
    api: LiveSalesApi,
    cache: ScopedCache,
    online: StateFlow<Boolean>,
    onSignOut: () -> Unit,
    estateRepository: com.segmiq.sales.core.estate.EstateRepository,
) {
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route ?: LiveModule.MY_DAY.route
    val isOnline by online.collectAsStateWithLifecycle()
    val tabs = workspace.navigation.tabs
    val onTab = tabs.any { it.route == route }
    val estate = workspace.experience == Experience.REAL_ESTATE
    val preview = route == ESTATE_PREVIEW_ROUTE
    val context = LocalContext.current
    val pending by context.appContainer.pendingRoute.collectAsStateWithLifecycle()
    val darkWorkspace = route == LiveModule.DIALER.route || route.startsWith("live/recorder")
    val inboxSurface = route == LiveModule.INBOX.route || route.startsWith("live/inbox/")
    val cinematicHome = estate && route == LiveModule.MY_DAY.route
    val terms = workspace.leadTerms()
    val marketing = remember(api, workspace) { api.marketing(workspace) }
    val go: (String) -> Unit = { destination ->
        nav.navigate(destination) {
            // Record routes share one destination pattern; keep each record's parent on the stack.
            launchSingleTop = !destination.startsWith("live/estate/") &&
                !destination.startsWith("live/marketing/property/") &&
                !destination.startsWith("live/marketing/share/")
        }
    }
    LaunchedEffect(workspace.scope.salespersonId, workspace.scope.organisationId) {
        SalesNotifier.rememberAccount(context, workspace.scope.salespersonId, workspace.scope.organisationId)
        SalesNotifier.ensureChannels(context)
    }
    LaunchedEffect(pending) {
        val destination = pending ?: return@LaunchedEffect
        context.appContainer.pendingRoute.value = null
        if (SalesNotifier.accountMatches(context, workspace.scope.salespersonId, workspace.scope.organisationId)) go(destination)
    }

    val title = screenTitle(route, workspace, terms)

    Scaffold(
        containerColor = if (darkWorkspace || cinematicHome) Ink else MaterialTheme.colorScheme.background,
        contentWindowInsets = if (cinematicHome) WindowInsets(0) else WindowInsets.safeDrawing,
        topBar = {
            Column {
                if (!isOnline) Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).statusBarsPadding()) { SegmiqOfflineBanner() }
            if (!preview && !cinematicHome && !inboxSurface) Column {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = if (darkWorkspace) Ink else MaterialTheme.colorScheme.background,
                        titleContentColor = if (darkWorkspace) com.segmiq.sales.ui.theme.WarmWhite else MaterialTheme.colorScheme.onSurface,
                        navigationIconContentColor = if (darkWorkspace) com.segmiq.sales.ui.theme.WarmWhite else MaterialTheme.colorScheme.onSurface),
                    title = {
                        if (estate && route == LiveModule.MY_DAY.route) EstateBrandTitle()
                        else Text(title, style = MaterialTheme.typography.titleLarge)
                    },
                    navigationIcon = {
                        if (!onTab) IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back") }
                    },
                    actions = {
                        if (route == LiveModule.MY_DAY.route && workspace.navigation.allows(LiveModule.LEADS)) {
                            IconButton({ go(LiveModule.LEADS.route) }) { Icon(Icons.Rounded.Search, "Search ${terms.plural.lowercase()}") }
                        }
                        if (estate && route == LiveModule.MY_DAY.route) {
                            IconButton({ go(LiveModule.SETTINGS.route) }) { Icon(Icons.Rounded.AccountCircle, "Profile and settings") }
                        }
                        if (route == LiveModule.LEADS.route && workspace.canModifyLeads) {
                            FilledIconButton({ go(ROUTE_ADD_LEAD) },
                                colors = IconButtonDefaults.filledIconButtonColors(containerColor = Lime, contentColor = Ink)) {
                                Icon(Icons.Rounded.Add, "Add ${terms.singular.lowercase()}")
                            }
                        }
                    },
                )
                if (workspace.isDemoWorkspace) {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        SegmiqLabel("DEMO WORKSPACE", lime = true)
                        Spacer(Modifier.width(10.dp))
                        Text("Sample organisation provided by SegmiQ", style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            }
        },
        bottomBar = {
            if (onTab) SegmiqBottomNavigation(containerColor = MaterialTheme.colorScheme.surface) {
                tabs.forEach { tab ->
                    NavigationBarItem(
                        selected = route == tab.route,
                        onClick = {
                            nav.navigate(tab.route) {
                                popUpTo(LiveModule.MY_DAY.route) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(tab.icon.vector(), tab.label) },
                        label = { SegmiqNavigationLabel(tab.label) },
                        colors = NavigationBarItemDefaults.colors(indicatorColor = Lime, selectedIconColor = Ink),
                    )
                }
            }
        },
    ) { padding ->
        NavHost(nav, enterTransition = { SegmiqMotion.enter() }, exitTransition = { SegmiqMotion.exit() },
            popEnterTransition = { SegmiqMotion.backEnter() }, popExitTransition = { SegmiqMotion.backExit() }, startDestination = LiveModule.MY_DAY.route, modifier = Modifier.padding(padding).consumeWindowInsets(padding)) {
            composable(LiveModule.MY_DAY.route) {
                val vm = viewModel { MyDayViewModel(api, cache, workspace) }
                if (estate) RealEstateHome(vm, workspace, go, estateRepository.access, estateRepository, marketing) else LiveMyDayScreen(vm, workspace, go)
            }
            composable(LiveModule.LEADS.route) {
                if (!workspace.navigation.allows(LiveModule.LEADS)) NotPermitted { nav.popBackStack() }
                else if (estate) EstateInquiries(viewModel { LeadsViewModel(api) }, workspace, go)
                else LiveLeadsScreen(viewModel { LeadsViewModel(api) }, workspace, go)
            }
            composable(ROUTE_LEAD) { e ->
                val id = e.arguments?.getString("id")
                if (id.isNullOrBlank()) NotFoundPage(terms.singular.lowercase()) { nav.popBackStack() }
                else if (estate) EstateInquiryDetail(viewModel(key = "lead-$id") { LeadDetailViewModel(api, id, workspace.scope.organisationId) }, workspace, go, estateRepository.access, estateRepository)
                else LeadDetailScreen(viewModel(key = "lead-$id") { LeadDetailViewModel(api, id) }, workspace, go)
            }
            composable(ROUTE_ADD_LEAD) {
                LiveAddLeadScreen(viewModel { AddLeadViewModel(api) }, workspace) { leadId ->
                    nav.navigate("live/lead/$leadId") { popUpTo(ROUTE_ADD_LEAD) { inclusive = true } }
                }
            }
            composable(ROUTE_ADD_BUYER) { AddBuyerScreen(estateRepository, go) }
            composable(ROUTE_ADD_PROPERTY) { AddPropertyScreen(estateRepository, go) }
            composable(
                "$ROUTE_SCHEDULE_VIEWING?searchId={searchId}&listingId={listingId}&buyerName={buyerName}",
                arguments = listOf(
                    navArgument("searchId") { type = NavType.StringType; nullable = true; defaultValue = null },
                    navArgument("listingId") { type = NavType.StringType; nullable = true; defaultValue = null },
                    navArgument("buyerName") { type = NavType.StringType; nullable = true; defaultValue = null },
                ),
            ) { entry ->
                ScheduleViewingScreen(
                    estateRepository,
                    entry.arguments?.getString("searchId"),
                    entry.arguments?.getString("listingId"),
                    buyerName = entry.arguments?.getString("buyerName"),
                    go = go,
                )
            }
            composable(ROUTE_LISTING_PHOTOS, arguments = listOf(navArgument("listingId") { type = NavType.StringType })) { entry ->
                ListingPhotosScreen(estateRepository, entry.arguments?.getString("listingId").orEmpty())
            }
            composable(LiveModule.TASKS.route) {
                if (!workspace.navigation.allows(LiveModule.TASKS)) NotPermitted { nav.popBackStack() }
                else LiveTasksScreen(viewModel { TasksViewModel(api, cache, workspace) }, workspace, go)
            }
            composable(LiveModule.COPILOT.route) {
                if (!workspace.navigation.allows(LiveModule.COPILOT)) NotPermitted { nav.popBackStack() }
                else LiveCopilotScreen(viewModel { TasksViewModel(api, cache, workspace) }, workspace, go)
            }
            composable(LiveModule.PIPELINE.route) {
                if (!workspace.navigation.allows(LiveModule.PIPELINE)) NotPermitted { nav.popBackStack() }
                else LivePipelineScreen(viewModel { PipelineViewModel(api, cache, workspace) }, workspace)
            }
            composable(LiveModule.DIALER.route) { LiveDialerScreen(workspace, api, go) }
            composable("live/recordings") {
                LiveRecordingsScreen(workspace.scope.salespersonId, workspace.scope.organisationId,
                    { go("live/recording/$it") }, { go("live/recorder") })
            }
            composable(
                "live/recorder?customerId={customerId}&customerLabel={customerLabel}",
                arguments = listOf(
                    navArgument("customerId") { type = NavType.StringType; nullable = true; defaultValue = null },
                    navArgument("customerLabel") { type = NavType.StringType; nullable = true; defaultValue = null },
                ),
            ) { entry ->
                LiveRecorderScreen(workspace.scope.salespersonId, workspace.scope.organisationId,
                    entry.arguments?.getString("customerId"), entry.arguments?.getString("customerLabel"),
                    if (estate && estateRepository.access.reason(com.segmiq.sales.core.estate.EstateResource.PROPERTIES) == null) estateRepository else null) { id ->
                    nav.navigate("live/recording/$id") { launchSingleTop = true }
                }
            }
            composable("live/recording/{id}") { entry ->
                val id = entry.arguments?.getString("id").orEmpty()
                LiveRecordingDetail(workspace.scope.salespersonId, workspace.scope.organisationId, id,
                    { nav.popBackStack() }, { go(LiveModule.COPILOT.route) })
            }
            composable("live/notifications") { LiveNotificationScreen(workspace, api, go) }
            composable(LiveModule.MORE.route) { LiveMoreScreen(workspace, api.baseUrl(), go, onSignOut) }
            composable(ROUTE_MARKETING) {
                if (!estate) NotPermitted { nav.popBackStack() }
                else key(marketing.stateKey) {
                    MarketingDashboardScreen(viewModel(key = "mkt-dash-${marketing.stateKey}") { MarketingDashboardViewModel(marketing) }, estateRepository, go)
                }
            }
            composable(ROUTE_MARKETING_LISTINGS) {
                if (!estate) NotPermitted { nav.popBackStack() }
                else key(marketing.stateKey) {
                    SharedListingsScreen(viewModel(key = "mkt-list-${marketing.stateKey}") { SharedListingsViewModel(marketing) }, go)
                }
            }
            composable(ROUTE_MARKETING_PROPERTY, arguments = listOf(navArgument("listingId") { type = NavType.StringType })) { entry ->
                val listingId = entry.arguments?.getString("listingId").orEmpty()
                if (!estate || listingId.isBlank()) NotPermitted { nav.popBackStack() }
                else key(marketing.stateKey, listingId) {
                    PropertyMarketingScreen(viewModel(key = "mkt-prop-$listingId-${marketing.stateKey}") {
                        PropertyMarketingViewModel(marketing, estateRepository, listingId)
                    }, go)
                }
            }
            composable(ROUTE_MARKETING_SHARE, arguments = listOf(
                navArgument("shareId") { type = NavType.StringType },
                navArgument("preset") { type = NavType.StringType; defaultValue = "30d" },
                navArgument("tab") { type = NavType.StringType; defaultValue = "performance" },
            )) { entry ->
                val shareId = entry.arguments?.getString("shareId").orEmpty()
                val preset = when (entry.arguments?.getString("preset")) {
                    "7d" -> com.segmiq.sales.core.estate.MarketingPreset.D7
                    "90d" -> com.segmiq.sales.core.estate.MarketingPreset.D90
                    else -> com.segmiq.sales.core.estate.MarketingPreset.D30
                }
                val tab = if (entry.arguments?.getString("tab") == "enquiries") AnalyticsTab.Enquiries else AnalyticsTab.Performance
                if (!estate || shareId.isBlank()) NotPermitted { nav.popBackStack() }
                else key(marketing.stateKey, shareId) {
                    LinkAnalyticsScreen(viewModel(key = "mkt-share-$shareId-${marketing.stateKey}") {
                        LinkAnalyticsViewModel(marketing, shareId, initial = com.segmiq.sales.core.estate.MarketingRange(preset), initialTab = tab)
                    }, go)
                }
            }
            composable(LiveModule.SETTINGS.route) {
                if (estate) EstateSettings(workspace, api.baseUrl().host, onSignOut, { go(estatePreviewRoute("properties")) }) else NotPermitted { nav.popBackStack() }
            }
            composable(LiveModule.ACTIVITIES.route) {
                if (estate && estateRepository.access.reason(com.segmiq.sales.core.estate.EstateResource.CALENDAR) == null)
                    key(estateRepository.stateKey) {
                        EstateServerScreen(viewModel(key = "estate-calendar-${estateRepository.stateKey}") { EstateServerViewModel(estateRepository, EstateLink(com.segmiq.sales.core.estate.EstateResource.CALENDAR)) }, marketing, go)
                    }
                else if (estate && workspace.navigation.allows(LiveModule.ACTIVITIES) && workspace.navigation.allows(LiveModule.TASKS))
                    EstateCalendar(viewModel { TasksViewModel(api, cache, workspace) }, workspace, go)
                else EstateGateNotice("Calendar coverage unavailable", "No authorised task feed is available for this workspace.")
            }
            composable(ESTATE_SERVER_ROUTE) { e ->
                val resource = runCatching { com.segmiq.sales.core.estate.EstateResource.valueOf(e.arguments?.getString("resource").orEmpty()) }.getOrNull()
                val id = e.arguments?.getString("id")?.takeUnless { it == "_directory" }
                if (!estate || resource == null) NotPermitted { nav.popBackStack() }
                else {
                    val target = EstateLink(resource, id, e.arguments?.getString("buyer"))
                    key(estateRepository.stateKey, target) {
                        EstateServerScreen(viewModel(key = "estate-${estateRepository.stateKey}-$target") {
                            EstateServerViewModel(estateRepository, target)
                        }, marketing, go)
                    }
                }
            }
            composable(ESTATE_PREVIEW_ROUTE) { e ->
                if (estate) EstateDemoApp(e.arguments?.getString("section") ?: "properties", { nav.popBackStack() })
                else NotPermitted { nav.popBackStack() }
            }
            composable(LiveModule.INBOX.route) {
                if (!workspace.navigation.allows(LiveModule.INBOX)) NotPermitted { nav.popBackStack() }
                else InboxDirectoryScreen(viewModel(key = "inbox-${workspace.scope.salespersonId}") {
                    InboxViewModel(api, workspace.scope.salespersonId, workspace.scope.organisationId)
                }, go)
            }
            composable("live/inbox/{leadId}") { entry ->
                val leadId = entry.arguments?.getString("leadId").orEmpty()
                if (!workspace.navigation.allows(LiveModule.INBOX)) NotPermitted { nav.popBackStack() }
                else InboxThreadScreen(
                    viewModel(key = "inbox-thread-${workspace.scope.salespersonId}-$leadId") {
                        InboxViewModel(api, workspace.scope.salespersonId, workspace.scope.organisationId)
                    },
                    leadId,
                    onBack = { nav.popBackStack() },
                    experience = workspace.experience,
                    zone = workspace.zone,
                    canScheduleViewing = estate && estateRepository.access.reason(com.segmiq.sales.core.estate.EstateResource.VIEWINGS, write = true) == null,
                    canOpenProperties = estate && estateRepository.access.reason(com.segmiq.sales.core.estate.EstateResource.PROPERTIES) == null,
                    canModifyLead = workspace.canModifyLeads,
                    go = go,
                )
            }
            LiveModule.entries.filter { it.route.startsWith("live/module/") && it != LiveModule.INBOX }.forEach { module ->
                composable(module.route) {
                    val item = workspace.navigation.find(module)
                    if (item == null) NotPermitted { nav.popBackStack() }
                    else if (estate && estateResource(module)?.let { estateRepository.access.reason(it) == null } == true)
                        key(estateRepository.stateKey, module) {
                            EstateServerScreen(viewModel(key = "estate-module-${estateRepository.stateKey}-${module.name}") {
                                EstateServerViewModel(estateRepository, EstateLink(estateResource(module)!!))
                            }, marketing, go)
                        }
                    else if (estate) EstateModuleEntry(item, workspace, api.baseUrl(),
                        if (module in setOf(LiveModule.PROPERTIES, LiveModule.BUYERS_TENANTS, LiveModule.VIEWINGS, LiveModule.INTRODUCTIONS, LiveModule.OFFERS, LiveModule.TRANSACTIONS))
                            { { go(estatePreviewRoute(if (module == LiveModule.BUYERS_TENANTS) "buyers" else module.name.lowercase())) } } else null)
                    else UnavailableModuleScreen(item, workspace, api.baseUrl())
                }
            }
        }
    }
}

@Composable
private fun NotPermitted(onBack: () -> Unit) = NotFoundPage("page") { onBack() }

private fun screenTitle(route: String, workspace: LiveWorkspace, terms: LeadTerms): String {
    LiveModule.entries.firstOrNull { it.route == route }?.let { module ->
        return workspace.navigation.find(module)?.label ?: module.name.lowercase().replaceFirstChar { it.uppercase() }
    }
    return when {
        route == ROUTE_LEAD -> terms.singular
        route == ROUTE_ADD_LEAD -> "Add ${terms.singular.lowercase()}"
        route == "live/account" -> "Account"
        route == ROUTE_ADD_BUYER -> "Add buyer"
        route == ROUTE_ADD_PROPERTY -> "Add property"
        route.startsWith(ROUTE_SCHEDULE_VIEWING) -> "Schedule viewing"
        route.startsWith("live/estate/photos/") -> "Photographs"
        route.startsWith("live/recorder") -> "Meeting recorder"
        route == "live/recordings" -> "Recordings"
        route.startsWith("live/recording/") -> "Recording"
        route == "live/notifications" -> "Notifications"
        route == ROUTE_MARKETING -> "My Property Marketing"
        route == ROUTE_MARKETING_LISTINGS -> "My Shared Listings"
        route.startsWith("live/marketing/property/") -> "Property marketing"
        route.startsWith("live/marketing/share/") -> "Listing analytics"
        route.startsWith("live/inbox/") -> "Conversation"
        route.startsWith("live/estate/") -> {
            val tail = route.removePrefix("live/estate/").substringBefore("?")
            val name = tail.substringBefore("/")
            val hasRecord = tail.substringAfter("/", "").let { it.isNotBlank() && it != "_directory" }
            when (name) {
                "PROPERTIES" -> if (hasRecord) "Property details" else "Properties"
                "BUYERS" -> if (hasRecord) "Buyer" else "Buyers"
                "VIEWINGS" -> "Viewing"
                "INTRODUCTIONS" -> "Introduction"
                "OFFERS" -> "Offer"
                "TRANSACTIONS" -> "Transaction"
                "CALENDAR" -> "Calendar"
                else -> "Details"
            }
        }
        else -> "SegmiQ"
    }
}
