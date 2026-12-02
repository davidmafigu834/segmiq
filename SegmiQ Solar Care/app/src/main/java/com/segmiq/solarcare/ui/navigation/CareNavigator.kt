package com.segmiq.solarcare.ui.navigation

import androidx.compose.runtime.Stable
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import com.segmiq.solarcare.domain.LinkTarget

@Stable interface CareNavigator {
    fun open(destination: Destination)
    fun open(destination: Destination, id: String)
    /** Opens a detail screen in place of the current one, e.g. a submitted form's confirmation. */
    fun replace(destination: Destination, id: String)
    fun openTopLevel(destination: Destination)
    fun back()
}

class NavControllerNavigator(private val controller: NavHostController) : CareNavigator {
    override fun open(destination: Destination) = controller.navigate(destination.route) { launchSingleTop = true }
    override fun open(destination: Destination, id: String) = controller.navigate(destination.path(id)) { launchSingleTop = true }
    override fun replace(destination: Destination, id: String) {
        val current = controller.currentBackStackEntry?.destination?.id
        controller.navigate(destination.path(id)) {
            if (current != null) popUpTo(current) { inclusive = true }
            launchSingleTop = true
        }
    }
    /** Tabs always open at their root, so a tab never shows a screen from another section. */
    override fun openTopLevel(destination: Destination) {
        val start = controller.graph.findStartDestination().id
        if (destination == Destination.HOME) { controller.popBackStack(start, inclusive = false); return }
        controller.navigate(destination.route) {
            popUpTo(start)
            launchSingleTop = true
        }
    }
    override fun back() { controller.popBackStack() }
}

/** Where a notification leads. Returns null when the target needs an id that is missing. */
fun LinkTarget.destination(id: String?): Pair<Destination, String?>? = when (this) {
    LinkTarget.ENERGY -> Destination.ENERGY to null
    LinkTarget.BATTERY -> Destination.BATTERY to null
    LinkTarget.HEALTH -> Destination.HEALTH to null
    LinkTarget.INSTALLATION -> Destination.INSTALLATION to null
    LinkTarget.MAINTENANCE -> Destination.MAINTENANCE to null
    LinkTarget.INVOICE -> id?.let { Destination.INVOICE to it }
    LinkTarget.DOCUMENT -> id?.let { Destination.DOCUMENT to it }
    LinkTarget.REQUEST -> id?.let { Destination.REQUEST to it }
}
