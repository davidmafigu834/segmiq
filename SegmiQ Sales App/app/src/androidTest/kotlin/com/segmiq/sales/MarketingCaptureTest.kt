package com.segmiq.sales

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.CompositionLocalProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.test.espresso.Espresso
import androidx.test.platform.app.InstrumentationRegistry
import com.segmiq.sales.core.bootstrap.*
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.network.ApiConfig
import com.segmiq.sales.core.network.SegmiqHttp
import com.segmiq.sales.core.network.TokenProvider
import com.segmiq.sales.features.realestate.*
import com.segmiq.sales.ui.theme.SegmiQSalesTheme
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Rule
import org.junit.Test
import java.util.concurrent.TimeUnit

/** Synthetic marketing screens on a local mock server. No production link is created. */
class MarketingCaptureTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val server = MockWebServer()
    private val listingId = "4b1c2d3e-1111-4222-8333-444444444444"
    private val shareId = "8d2c2c4e-1c0a-4d1e-9c1a-0d0c6e0a1111"
    private val ref = "abcdefghijklmnopqrstuvwxyz0123456789ABCDE"
    private val publicUrl = "https://www.segmiq.com/property/borrowdale-a1b2c3d4?ref=$ref"
    private var generated = false
    private var revoked = false
    private var empty = false
    private var delayMs = 0L

    @After fun stop() = server.shutdown()

    @Test fun captureMarketingWorkspace() {
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.path.orEmpty()
                if (request.method == "POST" && path.contains("/listing-shares") && !path.contains("revoke")) {
                    generated = true
                    return json("""{"ok":true,"reused":false,"caption":"Borrowdale. Enquire with Synthetic Agency.","share":${share(campaign = null)}}""", 201)
                }
                if (path.contains("/revoke")) {
                    revoked = true
                    return json("""{"ok":true,"status":"revoked"}""")
                }
                val body = when {
                    path.contains("/listings/") -> """{"listing":${listing(long = path.contains("long"))}}"""
                    path.contains("/listings") -> """{"listings":[${listing(false)}],"page":1,"limit":20,"total":1}"""
                    path.contains("/analytics") -> analytics()
                    path.contains("/summary") -> if (empty) """{"ok":true,"dayBoundary":"UTC","activeLinks":0,"listingsMarketed":0,"uniqueVisitors":null,"totals":{"visits":0,"previewFetches":0,"engagedViews":0,"uniqueVisitors":null,"whatsappClicks":0,"confirmedWhatsappLeads":0,"enquiries":0,"viewingRequests":0,"linkToEnquiryRate":null},"insights":[],"byAgent":[]}"""
                        else """{"ok":true,"dayBoundary":"UTC","activeLinks":1,"listingsMarketed":1,"uniqueVisitors":null,"totals":{"visits":24,"previewFetches":11,"engagedViews":9,"uniqueVisitors":null,"whatsappClicks":4,"confirmedWhatsappLeads":0,"enquiries":3,"viewingRequests":1,"linkToEnquiryRate":12.5},"insights":["Your link received 24 visits in this period."],"byAgent":[]}"""
                    path.contains("/leads") -> """{"ok":true,"leads":[{"id":"attr-1","lead_id":"lead-1","share_id":"$shareId","listing_id":"$listingId","marketing_agent_id":"agent-1","operational_owner_id":"agent-1","kind":"enquiry","created_at":"2026-11-02T18:04:00.000Z"},{"id":"attr-2","lead_id":"lead-2","share_id":"$shareId","listing_id":"$listingId","marketing_agent_id":"agent-1","operational_owner_id":"other-agent","kind":"viewing_request","created_at":"2026-11-02T18:10:00.000Z"}]}"""
                    path.contains("/settings") -> """{"ok":true,"stored":true,"settings":{"enabled":true,"agentsMayGenerate":true,"publicAgencyName":"Synthetic Agency","showAgentName":true,"showAgentPhoto":false,"showAgentPhone":false,"publicContactPolicy":"enquiry_form","enquiryRouting":"assign_marketing_agent","attributionWindowDays":30,"maxCampaignLinks":8}}"""
                    path.contains("/listing-shares/") -> """{"ok":true,"share":${share(null)}}"""
                    path.contains("/listing-shares") -> when {
                        empty && !generated -> """{"ok":true,"page":1,"limit":20,"shares":[]}"""
                        generated && !revoked -> """{"ok":true,"page":1,"limit":40,"shares":[${share(null)},${share(campaign = "WhatsApp Status", id = "9d2c2c4e-1c0a-4d1e-9c1a-0d0c6e0a2222")}]}"""
                        revoked -> """{"ok":true,"page":1,"limit":40,"shares":[${share(null, status = "revoked")}]}"""
                        else -> """{"ok":true,"page":1,"limit":20,"shares":[${share(null)},${share(campaign = "WhatsApp Status", id = "9d2c2c4e-1c0a-4d1e-9c1a-0d0c6e0a2222")}]}"""
                    }
                    else -> """{"ok":true}"""
                }
                return json(body).setBodyDelay(delayMs, TimeUnit.MILLISECONDS)
            }
        }
        server.start()
        val http = SegmiqHttp(ApiConfig(server.url("/"), "SegmiQSales-Test"), TokenProvider { "synthetic-marketing" })
        val workspace = workspace()
        val origin = server.url("/")
        val evidence = "${origin.scheme}://${origin.host}:${origin.port}"
        val estate = EstateRepository(http, workspace, EstateAccess(workspace, origin, listOf(EstateAcceptance(
            evidence, "synthetic-marketing", setOf(EstateResource.PROPERTIES),
        ))))
        val marketing = MarketingRepository(http, workspace, MarketingAccess(workspace, origin, listOf(MarketingAcceptance(evidence, "synthetic-marketing", reads = true, writes = true))))
        val closed = MarketingRepository(http, workspace, MarketingAccess(workspace, origin, emptyList()))
        var screen by mutableStateOf("loading")
        var scale by mutableStateOf(1f)
        empty = true
        delayMs = 2500
        compose.setContent {
            CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, scale)) {
                SegmiQSalesTheme(darkTheme = true) {
                    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                        Column(Modifier.fillMaxSize()) {
                            Text(when (screen) {
                                "listings", "filtered" -> "My Shared Listings"
                                "workspace", "generate", "link", "sheet", "revoke", "revoked", "campaign" -> "Property marketing"
                                "analytics", "funnel", "sources", "enquiries", "viewings", "large" -> "Listing analytics"
                                "denied" -> "My Property Marketing"
                                "detail" -> "Property details"
                                else -> "My Property Marketing"
                            }, Modifier.padding(20.dp), style = MaterialTheme.typography.titleLarge)
                            when (screen) {
                                "loading", "empty" -> MarketingDashboardScreen(viewModel(key = "empty") { MarketingDashboardViewModel(marketing) }, estate) {}
                                "dashboard" -> MarketingDashboardScreen(viewModel(key = "data") { MarketingDashboardViewModel(marketing) }, estate) {}
                                "listings", "filtered" -> SharedListingsScreen(viewModel(key = "list") { SharedListingsViewModel(marketing) }) {}
                                "analytics", "funnel", "sources", "enquiries", "viewings", "large" -> LinkAnalyticsScreen(viewModel(key = "analytics") {
                                    LinkAnalyticsViewModel(marketing, shareId, initialTab = if (screen == "enquiries" || screen == "viewings") AnalyticsTab.Enquiries else AnalyticsTab.Performance)
                                }) {}
                                "denied" -> MarketingDashboardScreen(viewModel(key = "denied") { MarketingDashboardViewModel(closed) }, estate) {}
                                "detail" -> MarketThisPropertyModule(marketing, listingDto(), {})
                                else -> PropertyMarketingScreen(viewModel(key = "property") { PropertyMarketingViewModel(marketing, estate, listingId) }) {}
                            }
                        }
                    }
                }
            }
        }
        compose.waitUntil(8_000) { compose.onAllNodesWithText("See how your shared properties are performing.").fetchSemanticsNodes().isNotEmpty() }
        shot("23-loading")
        delayMs = 0
        compose.waitUntil(10_000) { compose.onAllNodesWithText("Your next enquiry could start with a property link.").fetchSemanticsNodes().isNotEmpty() }
        shot("03-dashboard-empty")
        empty = false
        compose.runOnIdle { screen = "dashboard" }
        compose.waitUntil(10_000) { compose.onAllNodesWithText("24").fetchSemanticsNodes().isNotEmpty() }
        shot("02-dashboard")
        reveal("marketing-dashboard", "What happened after the page opened")
        shot("13-dashboard-funnel")
        compose.runOnIdle { screen = "listings" }
        compose.waitUntil(10_000) { compose.onAllNodesWithText("12 Stonechat Lane", substring = true).fetchSemanticsNodes().isNotEmpty() }
        shot("04-shared-listings")
        compose.onNodeWithText("Revoked").performClick()
        shot("05-shared-filtered")
        compose.runOnIdle { screen = "detail" }
        compose.waitUntil(8_000) { compose.onAllNodesWithText("Market this property").fetchSemanticsNodes().isNotEmpty() }
        shot("01-property-detail")
        empty = true
        generated = false
        compose.runOnIdle { screen = "workspace" }
        reveal("property-marketing", "Generate link")
        shot("07-generate")
        compose.onNodeWithTag("marketing-generate").performClick()
        reveal("property-marketing", "Personal link")
        shot("08-personal-link")
        compose.onAllNodesWithTag("marketing-share")[0].performClick()
        compose.waitUntil(8_000) { compose.onAllNodesWithText("Share this property").fetchSemanticsNodes().isNotEmpty() }
        shot("09-share-sheet", composeIdle = false)
        compose.onNodeWithTag("open-sharesheet").performClick()
        awaitWindow("Chooser")
        shot("09b-android-sharesheet", composeIdle = false)
        dismissOverlay()
        compose.onNodeWithText("Preview public page").performClick()
        awaitWindow("chrome")
        Thread.sleep(2_500)
        shot("10-preview-launch", composeIdle = false)
        foregroundApp()
        compose.runOnIdle { screen = "analytics" }
        compose.waitUntil(10_000) { compose.onAllNodesWithText("Page visits").fetchSemanticsNodes().isNotEmpty() }
        shot("11-analytics")
        reveal("marketing-analytics", "Human page visits")
        shot("12-visits-chart")
        reveal("marketing-analytics", "What happened after the page opened")
        compose.onNodeWithTag("marketing-analytics").performTouchInput { swipeUp(startY = height * 0.8f, endY = height * 0.35f) }
        compose.waitForIdle()
        shot("13b-funnel")
        reveal("marketing-analytics", "This analytics response does not include a source breakdown.", substring = true)
        shot("14-traffic-sources")
        scrollToTop("marketing-analytics")
        compose.onNodeWithText("Captured enquiries").performClick()
        reveal("marketing-analytics", "Enquiry submitted")
        shot("15-enquiries")
        reveal("marketing-analytics", "Viewing requests")
        shot("16-viewing-requests")
        compose.runOnIdle { screen = "workspace" }
        reveal("property-marketing", "New campaign link")
        compose.onNodeWithText("New campaign link").performClick()
        compose.waitUntil(8_000) { compose.onAllNodesWithText("Campaign link").fetchSemanticsNodes().isNotEmpty() }
        shot("17-campaign", composeIdle = false)
        Espresso.pressBack()
        reveal("property-marketing", "Revoke link")
        compose.onAllNodesWithTag("revoke-link")[0].performClick()
        compose.waitUntil(8_000) { compose.onAllNodesWithText("Revoke this marketing link?").fetchSemanticsNodes().isNotEmpty() }
        shot("18-revoke-confirm", composeIdle = false)
        compose.onNodeWithTag("confirm-revoke").performClick()
        scrollToTop("property-marketing")
        compose.waitUntil(8_000) { compose.onAllNodesWithText("This link is revoked. Sharing is turned off. Analytics remain.").fetchSemanticsNodes().isNotEmpty() }
        shot("19-revoked")
        compose.runOnIdle { screen = "denied" }
        compose.waitUntil(8_000) { compose.onAllNodesWithText("Marketing is not available on this phone yet").fetchSemanticsNodes().isNotEmpty() }
        shot("20-permission-denied")
        compose.runOnIdle { screen = "analytics"; scale = 2f }
        compose.waitUntil(8_000) { compose.onAllNodesWithText("Performance").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Performance").performClick()
        reveal("marketing-analytics", "Page visits")
        shot("22-large-font")
        compose.runOnIdle { scale = 1f; screen = "listings" }
        compose.onNodeWithText("All").performClick()
        reveal("shared-listings", "Stonechat Lane", substring = true)
        shot("21-long-title")
    }

    private fun reveal(container: String, text: String, substring: Boolean = false) {
        ensureForeground()
        repeat(12) {
            val nodes = compose.onAllNodes(hasText(text, substring = substring)).fetchSemanticsNodes()
            val root = compose.onRoot().fetchSemanticsNode().boundsInRoot
            val visible = nodes.any { node ->
                val bounds = node.boundsInRoot
                bounds.top >= root.top && bounds.bottom <= root.bottom - 48f && bounds.height > 0f
            }
            if (visible) return
            compose.onNodeWithTag(container).performTouchInput { swipeUp(startY = height * 0.82f, endY = height * 0.22f) }
            compose.waitForIdle()
        }
    }

    private fun scrollToTop(container: String) {
        repeat(6) {
            compose.onNodeWithTag(container).performTouchInput { swipeDown(startY = height * 0.25f, endY = height * 0.85f) }
            compose.waitForIdle()
        }
    }

    private fun awaitWindow(marker: String) {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        val deadline = System.currentTimeMillis() + 8_000
        while (System.currentTimeMillis() < deadline) {
            val dump = android.os.ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand("dumpsys window windows")).bufferedReader().use { it.readText() }
            val focus = dump.lineSequence().firstOrNull { it.contains("mCurrentFocus") }.orEmpty()
            if (focus.contains(marker, ignoreCase = true)) {
                Thread.sleep(600)
                return
            }
            Thread.sleep(250)
        }
    }

    private fun dismissOverlay() {
        InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("input keyevent 4").close()
        compose.waitUntil(8_000) { hierarchyPresent() }
    }

    private fun foregroundApp() {
        if (hierarchyPresent()) return
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            compose.activity.startActivity(
                android.content.Intent(compose.activity, compose.activity.javaClass)
                    .addFlags(android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP),
            )
        }
        compose.waitUntil(8_000) { hierarchyPresent() }
    }

    private fun ensureForeground() {
        if (!hierarchyPresent()) foregroundApp()
    }

    private fun hierarchyPresent(): Boolean = runCatching {
        compose.onAllNodesWithText("My Property Marketing", substring = true).fetchSemanticsNodes().isNotEmpty() ||
            compose.onAllNodesWithText("Property marketing", substring = true).fetchSemanticsNodes().isNotEmpty() ||
            compose.onAllNodesWithText("Listing analytics", substring = true).fetchSemanticsNodes().isNotEmpty() ||
            compose.onAllNodesWithText("My Shared Listings", substring = true).fetchSemanticsNodes().isNotEmpty() ||
            compose.onAllNodesWithText("Property details", substring = true).fetchSemanticsNodes().isNotEmpty()
    }.getOrDefault(false)

    private fun shot(name: String, composeIdle: Boolean = true) {
        val image = if (composeIdle) {
            compose.waitForIdle()
            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            compose.onRoot(useUnmergedTree = true).captureToImage().asAndroidBitmap()
        } else {
            Thread.sleep(700)
            val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
            android.os.ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand("screencap -p /sdcard/Download/segmiq-premium-ui/marketing-$name.png")).use { it.readBytes() }
            return
        }
        savePremiumCapture(compose.activity, "marketing-$name", image)
        image.recycle()
    }

    private fun json(body: String, status: Int = 200) = MockResponse().setResponseCode(status).setHeader("Content-Type", "application/json").setBody(body)

    private fun listing(long: Boolean) = """{"id":"$listingId","client_id":"org-synthetic","address":"${if (long) "12 Stonechat Lane and the very long northern boundary of the Borrowdale Brooke estate" else "12 Stonechat Lane"}","suburb":"Borrowdale","status":"available","approval_status":"approved","price":250000,"images":[],"permittedActions":{"read":true,"edit":true}}"""

    private fun listingDto() = com.segmiq.sales.core.estate.ListingDto(
        id = listingId, client_id = "org-synthetic", address = "12 Stonechat Lane", suburb = "Borrowdale",
        status = "available", approval_status = "approved", price = "250000".toBigDecimal(),
    )

    private fun share(campaign: String?, id: String = shareId, status: String = "active") = """
        {"id":"$id","listingId":"$listingId","agentId":"agent-1","agentName":"Preview Agent","campaignLabel":${campaign?.let { "\"$it\"" } ?: "null"},
        "status":"$status","createdAt":"2026-11-02T18:00:00.000Z","revokedAt":null,"publicPath":"/property/borrowdale-a1b2c3d4?ref=$ref",
        "publicUrl":"$publicUrl","canonicalPath":"/property/borrowdale-a1b2c3d4",
        "listing":{"address":"12 Stonechat Lane and the very long northern boundary of the Borrowdale Brooke estate","suburb":"Borrowdale","status":"available","approvalStatus":"approved","price":250000,"hasAuthorisedPhoto":false}}
    """.trimIndent()

    private fun analytics() = """{"ok":true,"from":"2026-10-04T22:00:00.000Z","to":"2026-11-03T22:00:00.000Z","dayBoundary":"UTC",
        "totals":{"visits":24,"previewFetches":11,"engagedViews":9,"uniqueVisitors":16,"whatsappClicks":4,"confirmedWhatsappLeads":0,"enquiries":3,"viewingRequests":1,"linkToEnquiryRate":12.5},
        "series":[{"day":"2026-10-28","visits":2},{"day":"2026-11-01","visits":6},{"day":"2026-11-02","visits":9}],
        "insights":["Your link received 24 visits in this period.","3 enquiries came from this property page.","Most identifiable visits came from WhatsApp (4)."],"outcomeNote":null}"""

    private fun workspace(): LiveWorkspace {
        val modules = listOf("LISTINGS", "LEADS", "VIEWINGS", "WHATSAPP")
        return LiveWorkspace.from(SalesAppBootstrap(
            schemaVersion = 1,
            release = BackendRelease(1, "synthetic-marketing"),
            user = BootstrapUser("agent-1", "Preview Agent", "SALESPERSON", alsoSells = true),
            organisation = BootstrapOrganisation("org-synthetic", "Synthetic Agency"),
            subscription = BootstrapSubscription(salesAccess = "ALLOWED"),
            experience = BootstrapExperience("REAL_ESTATE"),
            capabilities = BootstrapCapabilities(modules, featureFlags = FeatureFlags(realEstateWorkflow = true, realEstatePropertiesRead = true)),
            navigation = BootstrapNavigation(destinations = modules.map { NavDestination(it, it) }),
            salesConfiguration = SalesConfiguration(currency = CurrencyConfig(quotationDefault = "USD"), timeZone = TimeZoneConfig(effective = "Africa/Harare")),
        ))
    }
}
