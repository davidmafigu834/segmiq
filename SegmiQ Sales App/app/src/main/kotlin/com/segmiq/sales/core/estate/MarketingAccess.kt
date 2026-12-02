package com.segmiq.sales.core.estate

import com.segmiq.sales.core.bootstrap.Experience
import com.segmiq.sales.core.bootstrap.LiveWorkspace
import com.segmiq.sales.core.bootstrap.WorkspaceGate
import com.segmiq.sales.core.bootstrap.gateFor
import okhttp3.HttpUrl

/**
 * Marketing reads and writes are accepted per origin and bootstrap revision.
 * This list does not inherit the property, buyer or viewing pins.
 * The entries below are the production commits that contain the listing-share routes,
 * through origin/main 9cf189c on 3 Nov 2026. Older estate pins stay closed.
 */
data class MarketingAcceptance(
    val origin: String,
    val revision: String,
    val reads: Boolean = true,
    val writes: Boolean = false,
)

val acceptedMarketingReleases: List<MarketingAcceptance> = listOf(
    "dd2e821aea36456d93acf6dad2bfab2656871565",
    "885523b5aacab2cda6da0bdefecb74899892f190",
    "88bb66b17a27b5828c4cdee977f0b3fea7a82ad6",
    "9cf189cf48fbbb48923e00a818d9ce7198d48f41",
).map { revision ->
    MarketingAcceptance(
        origin = "https://www.segmiq.com:443",
        revision = revision,
        reads = true,
        writes = true,
    )
}

class MarketingAccess(
    private val workspace: LiveWorkspace,
    private val origin: HttpUrl,
    private val accepted: List<MarketingAcceptance> = acceptedMarketingReleases,
) {
    fun bindsTo(url: HttpUrl): Boolean =
        origin.scheme == url.scheme && origin.host == url.host && origin.port == url.port

    private fun evidence(): MarketingAcceptance? {
        val release = workspace.bootstrap.release ?: return null
        if (release.contractVersion != 1 || release.revision.isNullOrBlank()) return null
        val exactOrigin = "${origin.scheme}://${origin.host}:${origin.port}"
        return accepted.firstOrNull { it.origin == exactOrigin && it.revision == release.revision }
    }

    fun readBlock(): String? {
        if (!workspaceReady()) return "This operation is not available for your workspace."
        val evidence = evidence()
        if (evidence == null || !evidence.reads) {
            return "Mobile access is waiting for deployed security verification. No marketing records have been requested."
        }
        return null
    }

    fun writeBlock(): String? {
        readBlock()?.let { return it }
        val evidence = evidence()
        if (evidence == null || !evidence.writes) {
            return "Creating or revoking marketing links is waiting for deployed security verification. No change has been sent."
        }
        return null
    }

    fun generateBlock(): String? {
        writeBlock()?.let { return it }
        if (!canGeneratePersonalLink()) return "Personal marketing links are for agents and selling managers."
        return null
    }

    fun canGeneratePersonalLink(): Boolean {
        val user = workspace.bootstrap.user
        return user.role == "SALESPERSON" || (user.role == "CLIENT_MANAGER" && user.alsoSells)
    }

    fun seesAgencyLinks(): Boolean = workspace.bootstrap.user.role == "CLIENT_MANAGER"

    private fun workspaceReady(): Boolean {
        val user = workspace.bootstrap.user
        return workspace.experience == Experience.REAL_ESTATE &&
            gateFor(workspace.bootstrap) == WorkspaceGate.Open &&
            workspace.bootstrap.subscription.salesAccess == "ALLOWED" &&
            workspace.bootstrap.capabilities.restrictions.salesOperations == "ALLOWED" &&
            user.role in setOf("SALESPERSON", "CLIENT_MANAGER")
    }
}
