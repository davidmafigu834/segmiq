package com.segmiq.solarcare.ui.navigation

enum class NavGroup { HOME, ENERGY, PAYMENTS, SUPPORT, MORE }

/** Route patterns. Detail routes take a single validated `{id}` argument. */
enum class Destination(val route: String, val title: String, val group: NavGroup, val needsTelemetry: Boolean = false) {
    HOME("home", "Home", NavGroup.HOME, needsTelemetry = true),
    ENERGY("energy", "Energy", NavGroup.ENERGY, needsTelemetry = true),
    FLOW("flow", "Energy flow", NavGroup.ENERGY, needsTelemetry = true),
    BATTERY("battery", "Battery", NavGroup.ENERGY, needsTelemetry = true),
    INSIGHTS("insights", "Savings & insights", NavGroup.ENERGY, needsTelemetry = true),
    HEALTH("health", "System health", NavGroup.ENERGY),
    EQUIPMENT("equipment", "Equipment status", NavGroup.ENERGY),
    INSTALLATION("installation", "My installation", NavGroup.MORE),
    WARRANTIES("warranties", "Warranties", NavGroup.MORE),
    PROPERTY("property", "Property details", NavGroup.MORE),
    DOCUMENTS("documents", "Documents", NavGroup.MORE),
    DOCUMENT("document/{id}", "Document", NavGroup.MORE),
    PAYMENTS("payments", "Payments", NavGroup.PAYMENTS),
    INVOICE("invoice/{id}", "Invoice", NavGroup.PAYMENTS),
    PAYMENT_HISTORY("payments/history", "Payment history", NavGroup.PAYMENTS),
    PAYMENT_INSTRUCTIONS("payments/instructions", "How to pay", NavGroup.PAYMENTS),
    SUPPORT("support", "Support", NavGroup.SUPPORT),
    MAINTENANCE("maintenance", "Book maintenance", NavGroup.SUPPORT),
    FAULT("fault", "Report a problem", NavGroup.SUPPORT),
    QUESTION("question", "Ask a question", NavGroup.SUPPORT),
    REQUESTS("requests", "Service requests", NavGroup.SUPPORT),
    REQUEST("request/{id}", "Service request", NavGroup.SUPPORT),
    NOTIFICATIONS("notifications", "Notifications", NavGroup.MORE),
    PROFILE("profile", "More", NavGroup.MORE);

    val hasId: Boolean get() = route.endsWith("/{id}")
    /** Concrete route for a detail destination. IDs are restricted so they never alter the route. */
    fun path(id: String): String {
        require(hasId) { "$name has no id argument" }
        require(ID_PATTERN.matches(id)) { "Invalid id" }
        return route.replace("{id}", id)
    }
    companion object {
        const val ARG_ID = "id"
        private val ID_PATTERN = Regex("[A-Za-z0-9_-]{1,64}")
        fun fromRoute(route: String?): Destination? = entries.firstOrNull { it.route == route }
    }
}
val topDestinations = listOf(Destination.HOME, Destination.ENERGY, Destination.PAYMENTS, Destination.SUPPORT, Destination.PROFILE)
val Destination.isTopLevel: Boolean get() = this in topDestinations
val Destination.shortTitle: String get() = title
