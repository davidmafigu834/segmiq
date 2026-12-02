package com.segmiq.solarcare.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.segmiq.solarcare.BuildConfig
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.*
import com.segmiq.solarcare.ui.screens.*
import com.segmiq.solarcare.ui.theme.*

@Composable
fun SolarCareApp(viewModel: CareViewModel = hiltViewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val inApp = state.ready && state.onboardingComplete && state.sessionActive
    // The welcome screens keep the dark brand presentation; the theme preference applies inside the app.
    SolarCareTheme(dark = if (inApp) isDarkTheme(state.preferences.theme) else true) {
        when {
            !state.ready -> SplashScreen()
            !state.onboardingComplete -> OnboardingScreen(viewModel::completeOnboarding)
            !state.sessionActive -> LoginScreen(onDemo = viewModel::startDemo, onSignIn = viewModel::signIn)
            else -> MainNavigation(state, viewModel)
        }
        state.dialog?.let { message ->
            AlertDialog(onDismissRequest = viewModel::dismissDialog,
                title = { Text(if (BuildConfig.IS_DEMO) "Demo experience" else "Solar Care") },
                text = { Text(message) },
                confirmButton = { TextButton(viewModel::dismissDialog) { Text("Got it") } })
        }
    }
}

val Destination.icon: ImageVector get() = when (group) {
    NavGroup.HOME -> CareIcons.Home
    NavGroup.ENERGY -> CareIcons.Chart
    NavGroup.PAYMENTS -> CareIcons.Payment
    NavGroup.SUPPORT -> CareIcons.Support
    NavGroup.MORE -> CareIcons.More
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MainNavigation(state: CareUiState, vm: CareViewModel) {
    val controller = rememberNavController()
    val nav: CareNavigator = remember(controller) { NavControllerNavigator(controller) }
    val entry by controller.currentBackStackEntryAsState()
    val current = Destination.fromRoute(entry?.destination?.route) ?: Destination.HOME
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) { vm.refreshQuietly(); delay(60_000) }
        }
    }
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(state.snackbar) {
        val message = state.snackbar ?: return@LaunchedEffect
        vm.consumeSnackbar()
        snackbar.showSnackbar(message)
    }
    val colors = CareTheme.colors
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth >= 600.dp
        Row(Modifier.fillMaxSize()) {
            if (wide) NavigationRail(containerColor = colors.background) {
                Spacer(Modifier.height(16.dp))
                topDestinations.forEach { destination ->
                    NavigationRailItem(selected = current.group == destination.group, onClick = { nav.openTopLevel(destination) },
                        icon = { Icon(destination.icon, null, Modifier.size(24.dp)) }, label = { Text(destination.shortTitle) },
                        modifier = Modifier.testTag("nav_${destination.route}"),
                        colors = NavigationRailItemDefaults.colors(selectedIconColor = colors.accent, selectedTextColor = colors.accent,
                            indicatorColor = colors.cardAlt))
                }
            }
            Scaffold(
                modifier = Modifier.weight(1f), containerColor = colors.background,
                snackbarHost = { SnackbarHost(snackbar) },
                topBar = {
                    if (current != Destination.HOME) TopAppBar(
                        title = { Text(current.title, style = MaterialTheme.typography.headlineSmall) },
                        navigationIcon = {
                            if (!current.isTopLevel) IconButton(onClick = nav::back, Modifier.testTag("back")) { Icon(CareIcons.Back, "Back") }
                        },
                        actions = {
                            if (current != Destination.NOTIFICATIONS && state.selected != null)
                                NotificationBell(state.unreadCount) { nav.open(Destination.NOTIFICATIONS) }
                        },
                        colors = TopAppBarDefaults.topAppBarColors(containerColor = colors.background))
                },
                bottomBar = {
                    if (!wide) NavigationBar(containerColor = colors.background, tonalElevation = 0.dp) {
                        topDestinations.forEach { destination ->
                            NavigationBarItem(selected = current.group == destination.group, onClick = { nav.openTopLevel(destination) },
                                icon = { Icon(destination.icon, null, Modifier.size(23.dp)) },
                                label = { Text(destination.shortTitle, style = MaterialTheme.typography.labelSmall) },
                                modifier = Modifier.testTag("nav_${destination.route}"),
                                colors = NavigationBarItemDefaults.colors(selectedIconColor = colors.accent, selectedTextColor = colors.accent,
                                    indicatorColor = colors.cardAlt, unselectedIconColor = colors.textSecondary, unselectedTextColor = colors.textSecondary))
                        }
                    }
                }
            ) { padding ->
                NavHost(controller, startDestination = Destination.HOME.route, modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
                    Destination.entries.forEach { destination ->
                        val arguments = if (destination.hasId) listOf(navArgument(Destination.ARG_ID) { type = NavType.StringType }) else emptyList()
                        composable(destination.route, arguments) { backStackEntry ->
                            val id = backStackEntry.arguments?.getString(Destination.ARG_ID)
                            RoutePage(destination, state, vm, nav, id)
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RoutePage(destination: Destination, state: CareUiState, vm: CareViewModel, nav: CareNavigator, id: String?) {
    val scroll = rememberScrollState()
    val body: @Composable () -> Unit = {
        Box(Modifier.fillMaxSize().verticalScroll(scroll).imePadding(), contentAlignment = Alignment.TopCenter) {
            Column(Modifier.widthIn(max = 720.dp).fillMaxWidth().padding(horizontal = Spacing.page).padding(top = 8.dp, bottom = 24.dp)
                .testTag("page_${destination.route}"), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                if (destination == Destination.HOME && state.selected == null) BrandLockup(Modifier.width(180.dp).padding(top = 16.dp))
                if (destination != Destination.HOME || state.selected == null) DemoBanner()
                RouteContent(destination, state, vm, nav, id)
            }
        }
    }
    if (destination.needsTelemetry && state.selected != null) {
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = vm::refresh, modifier = Modifier.fillMaxSize()) { body() }
    } else body()
}

@Composable
private fun RouteContent(destination: Destination, state: CareUiState, vm: CareViewModel, nav: CareNavigator, id: String?) {
    val clearError: () -> Unit = { if (state.formError != null) vm.clearFormError() }
    if (destination in setOf(Destination.MAINTENANCE, Destination.FAULT, Destination.QUESTION)) LaunchedEffect(Unit) { vm.clearFormError() }
    val allowedWithoutHome = destination == Destination.PROFILE
    when {
        state.loadError != null && !allowedWithoutHome ->
            StateCard("We couldn't load your installation", state.loadError, "Try again", vm::retry, CareIcons.Wifi)
        state.noInstallations && !allowedWithoutHome -> StateCard("No installation linked yet",
            "Once your installer links your solar system to your account, it will appear here.", "Check again", vm::retry, CareIcons.Solar, Tone.INFO,
            secondaryAction = if (BuildConfig.IS_DEMO) "Demo scenarios" else null, onSecondary = { nav.openTopLevel(Destination.PROFILE) })
        (state.selected == null || (state.contentLoading && state.details == null)) && !allowedWithoutHome -> LoadingState()
        state.telemetry == null && state.telemetryError != null && destination in setOf(Destination.FLOW, Destination.BATTERY) ->
            StateCard("Monitoring unavailable", "${state.telemetryError} Current power flow and battery status are unknown.", "Try again", vm::retry)
        else -> Screen(destination, state, vm, nav, id, clearError)
    }
}

@Composable
private fun Screen(destination: Destination, state: CareUiState, vm: CareViewModel, nav: CareNavigator, id: String?, clearError: () -> Unit) {
    when (destination) {
        Destination.HOME -> HomeScreen(state, nav, vm::selectInstallation, vm::refresh)
        Destination.ENERGY -> EnergyScreen(state, nav, vm::setPeriod, vm::setMetric, vm::refresh, vm::retry)
        Destination.FLOW -> FlowScreen(state, nav, vm::refresh)
        Destination.BATTERY -> BatteryScreen(state, nav, vm::refresh, vm::setPeriod)
        Destination.INSIGHTS -> InsightsScreen(state, nav, vm::setPeriod, vm::setMetric, vm::retry)
        Destination.HEALTH -> HealthScreen(state, nav, vm::refresh)
        Destination.EQUIPMENT -> EquipmentScreen(state, nav, vm::refresh)
        Destination.INSTALLATION -> InstallationScreen(state, nav)
        Destination.WARRANTIES -> WarrantiesScreen(state, nav)
        Destination.PROPERTY -> PropertyScreen(state, nav)
        Destination.DOCUMENTS -> DocumentsScreen(state, nav)
        Destination.DOCUMENT -> DocumentScreen(state, id, nav)
        Destination.PAYMENTS -> PaymentsScreen(state, nav)
        Destination.INVOICE -> InvoiceScreen(state, id, nav)
        Destination.PAYMENT_HISTORY -> PaymentHistoryScreen(state, nav)
        Destination.PAYMENT_INSTRUCTIONS -> PaymentInstructionsScreen(state)
        Destination.SUPPORT -> SupportScreen(state, nav)
        Destination.MAINTENANCE -> MaintenanceScreen(state, nav, vm::requestMaintenance, vm::consumeCreatedRequest, clearError)
        Destination.FAULT -> FaultScreen(state, nav, vm::reportFault, vm::consumeCreatedRequest, clearError)
        Destination.QUESTION -> QuestionScreen(state, nav, vm::askQuestion, vm::consumeCreatedRequest, clearError)
        Destination.REQUESTS -> RequestsScreen(state, nav)
        Destination.REQUEST -> RequestScreen(state, id, nav)
        Destination.NOTIFICATIONS -> NotificationsScreen(state, nav, vm::markRead, vm::markAllRead)
        Destination.PROFILE -> ProfileScreen(state, nav, vm::updateProfile, vm::setTheme, vm::setNotificationPreferences, vm::setScenario, vm::signOut)
    }
}
