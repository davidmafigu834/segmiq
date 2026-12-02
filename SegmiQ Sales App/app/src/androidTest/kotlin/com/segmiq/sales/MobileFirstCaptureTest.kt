package com.segmiq.sales

import androidx.activity.ComponentActivity
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.test.platform.app.InstrumentationRegistry
import com.segmiq.sales.core.bootstrap.BackendRelease
import com.segmiq.sales.core.bootstrap.BootstrapCapabilities
import com.segmiq.sales.core.bootstrap.BootstrapExperience
import com.segmiq.sales.core.bootstrap.BootstrapNavigation
import com.segmiq.sales.core.bootstrap.BootstrapOrganisation
import com.segmiq.sales.core.bootstrap.BootstrapSubscription
import com.segmiq.sales.core.bootstrap.BootstrapUser
import com.segmiq.sales.core.bootstrap.CurrencyConfig
import com.segmiq.sales.core.bootstrap.FeatureFlags
import com.segmiq.sales.core.bootstrap.LiveWorkspace
import com.segmiq.sales.core.bootstrap.NavDestination
import com.segmiq.sales.core.bootstrap.SalesAppBootstrap
import com.segmiq.sales.core.bootstrap.SalesConfiguration
import com.segmiq.sales.core.bootstrap.TimeZoneConfig
import com.segmiq.sales.core.estate.EstateAcceptance
import com.segmiq.sales.core.estate.EstateAccess
import com.segmiq.sales.core.estate.EstateRepository
import com.segmiq.sales.core.estate.EstateResource
import com.segmiq.sales.core.live.LiveSalesApi
import com.segmiq.sales.core.network.ApiConfig
import com.segmiq.sales.core.network.SegmiqHttp
import com.segmiq.sales.core.network.TokenProvider
import com.segmiq.sales.features.inbox.InboxThreadScreen
import com.segmiq.sales.features.inbox.InboxViewModel
import com.segmiq.sales.features.live.MyDayState
import com.segmiq.sales.features.realestate.AddBuyerScreen
import com.segmiq.sales.features.realestate.AddPropertyScreen
import com.segmiq.sales.features.realestate.EstateIntroductionSheet
import com.segmiq.sales.features.realestate.EstateLink
import com.segmiq.sales.features.realestate.EstateServerScreen
import com.segmiq.sales.features.realestate.EstateServerViewModel
import com.segmiq.sales.features.realestate.ListingPhotosScreen
import com.segmiq.sales.features.realestate.RealEstateHomeContent
import com.segmiq.sales.features.realestate.ScheduleViewingScreen
import com.segmiq.sales.ui.theme.SegmiQSalesTheme
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import java.util.concurrent.atomic.AtomicInteger

/** Emulator pixels of the mobile-first screens. The server is synthetic and writes stay closed on the gated forms. */
class MobileFirstCaptureTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val server = MockWebServer()
    private val listingId = "22222222-2222-2222-2222-222222222222"
    private val org = "capture-org"

    @After fun stop() = server.shutdown()

    @Test fun captureMobileFirstScreensWithoutProductionWrites() {
        val posts = AtomicInteger(0)
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                if (request.method != "GET") posts.incrementAndGet()
                val path = request.path.orEmpty()
                val body = when {
                    path.contains("/listings/$listingId") && !path.contains("/images") ->
                        """{"listing":{"id":"$listingId","client_id":"$org","address":"12 Second Street","suburb":"Avondale","approval_status":"approved","status":"available","price":85000,"bedrooms":3}}"""
                    path.contains("/matching") ->
                        """{"ok":true,"matches":[{"searchId":"11111111-1111-1111-1111-111111111111","listingId":"$listingId","strength":"strong","score":70,"scoreMeaning":"rules_points","reasons":["Location matches"],"relationship":"other_agent","managedBy":"Another agent","contactName":"Secret","phone":"+263700000001","permittedActions":["request_introduction"]}]}"""
                    path.contains("/introductions/intro-1") ->
                        """{"introduction":{"id":"intro-1","status":"requested","listingId":"$listingId","listingLabel":"12 Second Street","searchId":"11111111-1111-1111-1111-111111111111","createdAt":"2026-11-01T09:00:00Z","requestingAgentName":"Other agent","responsibleAgentName":"You","requirementsSummary":"Three bedrooms in Avondale","ownRequest":false,"canApprove":true,"canDecline":true}}"""
                    path.contains("/inbox/conversations/lead-a/messages") ->
                        """{"messages":[{"id":"m1","direction":"inbound","text":"Is 12 Second Street still available?","createdAt":"2026-11-01T09:00:00Z"}],"sessionOpen":true,"isWhatsApp":true}"""
                    path.contains("/inbox/conversations") ->
                        """{"conversations":[{"id":"lead-a","name":"Synthetic buyer","phone":"+263700000001","lastMessage":"Is 12 Second Street still available?","conversationStatus":"open"}]}"""
                    path.contains("/quick-replies") ->
                        """{"replies":[{"id":"r1","title":"Viewing time","body":"I can arrange a viewing.","isDefault":true}]}"""
                    path.contains("/copilot/conversations/lead-a") ->
                        """{"conversation":{"leadId":"lead-a","scope":"assigned_conversation"},"sendsCustomerMessage":false,"customerDelivery":"NOT_PERFORMED","suggestedResponsesAreDrafts":true,"analysis":{"status":"ready","summary":"The buyer asked whether the Avondale house is available."},"items":[{"id":"wi-1","title":"Offer a viewing time","explanation":"The message asks about availability.","evidence":["Customer asked if the house is still available."]}]}"""
                    path.contains("/introductions/") ->
                        """{"introduction":{"id":"intro-1","status":"requested","listingId":"$listingId","listingLabel":"12 Second Street","searchId":"11111111-1111-1111-1111-111111111111","createdAt":"2026-11-01T09:00:00Z","requestingAgentName":"Other agent","responsibleAgentName":"You","requirementsSummary":"Three bedrooms in Avondale","ownRequest":false,"canApprove":true,"canDecline":true}}"""
                    path.contains("/introductions") -> """{"items":[]}"""
                    path.contains("/buyer-searches") -> """{"searches":[],"page":1,"pageSize":25,"total":0}"""
                    path.contains("/listings") -> """{"listings":[],"page":1,"limit":20,"total":0}"""
                    else -> """{}"""
                }
                return MockResponse().setHeader("Content-Type", "application/json").setBody(body)
            }
        }
        server.start()
        val url = server.url("/")
        val http = SegmiqHttp(ApiConfig(url, "Synthetic-capture"), TokenProvider { "synthetic-token" })
        val workspace = workspace()
        val origin = "${url.scheme}://${url.host}:${url.port}"
        val reads = EstateResource.entries.toSet()
        fun access(writes: Boolean) = EstateAccess(workspace, url, listOf(EstateAcceptance(
            origin, "synthetic-capture", reads, if (writes) reads else emptySet(),
        )))
        val gated = EstateRepository(http, workspace, access(false))
        val accepted = EstateRepository(http, workspace, access(true))
        val api = LiveSalesApi(http)
        var screen by mutableStateOf("home")
        compose.setContent {
            SegmiQSalesTheme {
                when (screen) {
                    "home" -> RealEstateHomeContent(MyDayState(), workspace, {}, {}, gated.access, null)
                    "buyer" -> AddBuyerScreen(gated) {}
                    "property" -> AddPropertyScreen(gated) {}
                    "photos" -> ListingPhotosScreen(gated, listingId)
                    "detail" -> EstateServerScreen(viewModel(key = "detail") {
                        EstateServerViewModel(accepted, EstateLink(EstateResource.PROPERTIES, listingId))
                    }) {}
                    "viewing" -> ScheduleViewingScreen(gated, "11111111-1111-1111-1111-111111111111", listingId) {}
                    "intro" -> EstateIntroductionSheet(viewModel(key = "intro") {
                        EstateServerViewModel(gated, EstateLink(EstateResource.INTRODUCTIONS))
                    }) {}
                    "review" -> EstateServerScreen(viewModel(key = "review") {
                        EstateServerViewModel(accepted, EstateLink(EstateResource.INTRODUCTIONS, "intro-1"))
                    }) {}
                    else -> {
                        val inbox = viewModel(key = "inbox") { InboxViewModel(api, "capture-agent") }
                        LaunchedEffect(Unit) { inbox.open("lead-a") }
                        InboxThreadScreen(inbox, "lead-a") {}
                    }
                }
            }
        }
        compose.onNodeWithText("Quick actions").assertIsDisplayed()
        compose.onNodeWithText("Add Buyer").assertIsDisplayed()
        shot("mf-01-home-quick-actions")
        compose.runOnIdle { screen = "buyer" }
        compose.onNodeWithText("Buyer creation is not enabled for this Android release.").assertIsDisplayed()
        shot("mf-02-add-buyer")
        compose.runOnIdle { screen = "property" }
        compose.onNodeWithText("New properties are not enabled for this Android release.").assertIsDisplayed()
        shot("mf-03-add-property")
        compose.runOnIdle { screen = "photos" }
        compose.onNodeWithText("Listing photo uploads are not available for this workspace yet.").assertIsDisplayed()
        shot("mf-04-photographs")
        compose.onNodeWithText("Choose").performClick()
        compose.waitForIdle()
        android.os.SystemClock.sleep(1200)
        shot("mf-05-photo-picker")
        InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand("input keyevent 4").close()
        android.os.SystemClock.sleep(400)
        compose.runOnIdle { screen = "detail" }
        compose.waitUntil(15000) { compose.onAllNodesWithText("Location matches").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Matched buyers").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Another agent").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Strong match").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("How matching works").performScrollTo().performClick()
        compose.onNodeWithText("Rules points are not a probability.", substring = true).assertIsDisplayed()
        assertEquals(0, compose.onAllNodesWithText("Secret").fetchSemanticsNodes().size)
        assertEquals(0, compose.onAllNodesWithText("+263700000001").fetchSemanticsNodes().size)
        shot("mf-06-matched-buyers")
        compose.runOnIdle { screen = "viewing" }
        compose.onNodeWithText("Viewing scheduling is not enabled for this Android release.").assertIsDisplayed()
        shot("mf-07-schedule-viewing")
        compose.runOnIdle { screen = "intro" }
        compose.waitUntil(15000) { compose.onAllNodesWithText("Request introduction").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Introduction requests are not enabled for this Android release.").assertIsDisplayed()
        shot("mf-08-introduction-request")
        compose.runOnIdle { screen = "review" }
        compose.waitUntil(15000) { compose.onAllNodesWithText("Three bedrooms in Avondale").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithTag("estate-server-list").performScrollToNode(hasText("Review decline"))
        compose.onNodeWithText("Review decline").performClick()
        compose.onNodeWithText("Decline introduction?").assertIsDisplayed()
        shot("mf-09-introduction-review")
        compose.runOnIdle { screen = "thread" }
        compose.waitUntil(15000) { compose.onAllNodesWithText("Is 12 Second Street still available?").fetchSemanticsNodes().isNotEmpty() }
        shot("mf-10-whatsapp-thread")
        compose.onNodeWithContentDescription("Sales Copilot").performClick()
        compose.waitUntil(15000) { compose.onAllNodesWithText("Suggested replies stay drafts.", substring = true).fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("does not send a WhatsApp message.", substring = true).assertIsDisplayed()
        shot("mf-11-conversation-copilot")
        assertEquals(0, posts.get())
    }

    private fun workspace(): LiveWorkspace {
        val mods = listOf("LISTINGS", "BUYERS", "VIEWINGS", "INTRODUCTIONS", "LEADS", "WHATSAPP", "TASKS", "CALENDAR")
        return LiveWorkspace.from(SalesAppBootstrap(
            schemaVersion = 1,
            release = BackendRelease(1, "synthetic-capture"),
            user = BootstrapUser("capture-agent", "Preview Agent", "SALESPERSON"),
            organisation = BootstrapOrganisation(org, "Preview Agency"),
            subscription = BootstrapSubscription(),
            experience = BootstrapExperience("REAL_ESTATE"),
            capabilities = BootstrapCapabilities(mods, featureFlags = FeatureFlags(
                realEstateWorkflow = true,
                realEstatePropertiesRead = true,
                realEstateBuyerSearchRead = true,
                realEstateViewingsRead = true,
                realEstateViewingsWrite = true,
                realEstateIntroductions = true,
                realEstateOffers = true,
                realEstateTransactionsRead = true,
                salespersonCalendarRead = true,
            )),
            navigation = BootstrapNavigation(destinations = mods.map { NavDestination(it, it) }),
            salesConfiguration = SalesConfiguration(
                timeZone = TimeZoneConfig(effective = "Africa/Harare"),
                currency = CurrencyConfig(quotationDefault = "USD"),
            ),
        ))
    }

    private fun shot(name: String) {
        compose.waitForIdle()
        android.os.SystemClock.sleep(400)
        val image = checkNotNull(InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot())
        savePremiumCapture(compose.activity, name, image)
        image.recycle()
    }
}
