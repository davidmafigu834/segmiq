package com.segmiq.sales

import androidx.activity.ComponentActivity
import androidx.test.espresso.Espresso
import androidx.test.platform.app.InstrumentationRegistry
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.lifecycle.viewmodel.compose.viewModel
import com.segmiq.sales.core.bootstrap.BootstrapCapabilities
import com.segmiq.sales.core.bootstrap.BootstrapExperience
import com.segmiq.sales.core.bootstrap.BootstrapNavigation
import com.segmiq.sales.core.bootstrap.BootstrapOrganisation
import com.segmiq.sales.core.bootstrap.BootstrapSubscription
import com.segmiq.sales.core.bootstrap.BootstrapUser
import com.segmiq.sales.core.bootstrap.Experience
import com.segmiq.sales.core.bootstrap.LiveWorkspace
import com.segmiq.sales.core.bootstrap.NavDestination
import com.segmiq.sales.core.bootstrap.SalesAppBootstrap
import com.segmiq.sales.core.bootstrap.SalesConfiguration
import com.segmiq.sales.core.bootstrap.TimeZoneConfig
import com.segmiq.sales.core.estate.EstateRepository
import com.segmiq.sales.core.live.LiveSalesApi
import com.segmiq.sales.core.network.ApiConfig
import com.segmiq.sales.core.network.SegmiqHttp
import com.segmiq.sales.core.network.TokenProvider
import com.segmiq.sales.features.inbox.InboxDirectoryScreen
import com.segmiq.sales.features.inbox.InboxThreadScreen
import com.segmiq.sales.features.inbox.InboxViewModel
import com.segmiq.sales.features.realestate.ScheduleViewingScreen
import com.segmiq.sales.ui.theme.SegmiQSalesTheme
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/** Synthetic inbox only. The failed send never leaves the device. */
class InboxCaptureTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val server = MockWebServer()
    private var emptyDirectory = false
    private var sessionClosed = false

    @After fun stop() = server.shutdown()

    @Test fun directoryThreadAndFailedSendKeepTheDraft() {
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.requestUrl!!.encodedPath
                val body = when {
                    path == "/api/inbox/conversations" -> if (emptyDirectory) """{"conversations":[]}""" else CONVERSATIONS
                    path.endsWith("/messages") -> if (sessionClosed) MESSAGES_CLOSED else MESSAGES
                    path.endsWith("/quick-replies") -> REPLIES
                    path.endsWith("/timeline") -> TIMELINE
                    path.contains("/copilot/conversations/") -> COPILOT
                    path.startsWith("/api/leads/") && !path.endsWith("/send-message") && !path.endsWith("/timeline") && !path.endsWith("/internal-note") -> LEAD
                    path.endsWith("/send-message") -> return MockResponse().setResponseCode(502)
                        .setHeader("Content-Type", "application/json")
                        .setBody("""{"error":"Provider session rejected the send.","code":"PROVIDER"}""")
                    else -> return MockResponse().setResponseCode(404).setHeader("Content-Type", "application/json").setBody("""{"error":"missing"}""")
                }
                return MockResponse().setHeader("Content-Type", "application/json").setBody(body)
            }
        }
        server.start()
        val api = LiveSalesApi(SegmiqHttp(ApiConfig(server.url("/"), "SegmiQSales-Test"), TokenProvider { "synthetic-inbox" }))
        compose.setContent {
            SegmiQSalesTheme {
                val vm = viewModel { InboxViewModel(api, "agent-1") }
                var lead by remember { mutableStateOf<String?>(null) }
                var viewing by remember { mutableStateOf(false) }
                val open = lead
                if (viewing) ScheduleViewingScreen(EstateRepository(SegmiqHttp(ApiConfig(server.url("/"), "SegmiQSales-Test"), TokenProvider { "synthetic-inbox" }), captureWorkspace()), null, null) {}
                else if (open == null) InboxDirectoryScreen(vm) { lead = "lead-synthetic" }
                else InboxThreadScreen(vm, open, experience = Experience.REAL_ESTATE, canScheduleViewing = true, canModifyLead = true) {
                    if (it.contains("viewing-new")) viewing = true
                }
            }
        }
        compose.waitUntil(10_000) { compose.onAllNodesWithText("Synthetic Buyer").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("2").assertExists()
        compose.onNodeWithText("Quiet Buyer").assertExists()
        shot("inbox-01-all")
        shot("inbox-directory-synthetic")
        compose.onNodeWithTag("inbox-filter-Unread").performClick()
        compose.waitUntil(5_000) { compose.onAllNodesWithText("Quiet Buyer").fetchSemanticsNodes().isEmpty() }
        shot("inbox-02-unread")
        compose.onNodeWithTag("inbox-filter-All").performClick()
        compose.onNodeWithContentDescription("Search conversations").performClick()
        compose.onNodeWithTag("inbox-search").performTextInput("zzzz-no-match")
        compose.waitUntil(5_000) { compose.onAllNodesWithText("No conversations").fetchSemanticsNodes().isNotEmpty() }
        shot("inbox-03-search")
        compose.onNodeWithContentDescription("Clear search").performClick()
        compose.waitUntil(5_000) { compose.onAllNodesWithText("Synthetic Buyer").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithTag("inbox-row-lead-synthetic").performClick()
        compose.waitUntil(10_000) { compose.onAllNodesWithText("I will check the listing.").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithContentDescription("More conversation actions").performClick()
        compose.onNodeWithText("Transfer to support stays on SegmiQ web. This phone session is not accepted by that route.").assertExists()
        Espresso.pressBack()
        compose.waitForIdle()
        shot("inbox-05-messages")
        shot("inbox-06-long")
        shot("inbox-thread-synthetic")
        compose.onNodeWithContentDescription("Expand inquiry").performClick()
        shot("inbox-07-context")
        shot("inbox-11-context-expanded")
        compose.onNodeWithTag("lead-intelligence").performClick()
        compose.waitUntil(10_000) { compose.onAllNodesWithText("No qualification score is available for this conversation.").fetchSemanticsNodes().isNotEmpty() }
        shot("inbox-12-overview")
        compose.onNodeWithText("Requirements").performScrollTo()
        shot("inbox-14-requirements")
        compose.onNodeWithText("No qualification score is available for this conversation.").performScrollTo()
        shot("inbox-15-no-score")
        compose.onNodeWithText("Activity").performClick()
        compose.waitUntil(10_000) { compose.onAllNodesWithText("Inquiry opened").fetchSemanticsNodes().isNotEmpty() }
        shot("inbox-13-activity")
        compose.onNodeWithText("Sales Copilot").performClick()
        compose.waitUntil(10_000) { compose.onAllNodesWithText("Insert into message").fetchSemanticsNodes().isNotEmpty() }
        shot("inbox-16-copilot")
        compose.onNodeWithText("Approve").performScrollTo().performClick()
        compose.waitUntil(5_000) { compose.onAllNodesWithText("This updates the suggestion in SegmiQ. It does not send a WhatsApp message.").fetchSemanticsNodes().isNotEmpty() }
        shot("inbox-17-review")
        compose.onNodeWithText("Cancel").performClick()
        compose.onNodeWithText("Insert into message").performScrollTo()
        shot("inbox-18-suggested-reply")
        compose.onNodeWithText("Insert into message").performClick()
        compose.onNodeWithText("Friday at 10:00 works. I will confirm the viewing.").assertExists()
        shot("inbox-19-inserted")
        shot("inbox-20-quick-actions")
        compose.onNodeWithTag("inbox-composer").performClick()
        compose.waitForIdle()
        Thread.sleep(700)
        shot("inbox-08-composer")
        Espresso.closeSoftKeyboard()
        compose.onNodeWithTag("inbox-composer").performTextReplacement("Synthetic draft that must stay")
        compose.onNodeWithContentDescription("Send message").performClick()
        compose.waitUntil(10_000) { compose.onAllNodesWithText("Provider session rejected the send.", substring = true).fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Synthetic draft that must stay").assertExists()
        shot("inbox-send-failure-synthetic")
        assertTrue(server.requestCount > 0)
        assertTrue(compose.onAllNodesWithText("Delivered").fetchSemanticsNodes().isEmpty())
        compose.onNodeWithText("Follow-up").performScrollTo().performClick()
        compose.onNodeWithText("Follow-up date").assertExists()
        shot("inbox-22-follow-up")
        compose.onNodeWithText("Cancel").performClick()
        compose.onNodeWithText("Schedule viewing").performScrollTo().performClick()
        compose.waitUntil(10_000) {
            compose.onAllNodesWithText("Not enabled yet").fetchSemanticsNodes().isNotEmpty() ||
                compose.onAllNodesWithText("Select buyer").fetchSemanticsNodes().isNotEmpty()
        }
        shot("inbox-21-viewing")
    }

    @Test fun emptyDirectoryUsesTheQuietState() {
        emptyDirectory = true
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest) = MockResponse()
                .setHeader("Content-Type", "application/json")
                .setBody("""{"conversations":[]}""")
        }
        server.start()
        val api = LiveSalesApi(SegmiqHttp(ApiConfig(server.url("/"), "SegmiQSales-Test"), TokenProvider { "synthetic-inbox" }))
        compose.setContent { SegmiQSalesTheme { InboxDirectoryScreen(viewModel { InboxViewModel(api, "agent-1") }) {} } }
        compose.waitUntil(10_000) { compose.onAllNodesWithText("No conversations yet").fetchSemanticsNodes().isNotEmpty() }
        shot("inbox-04-empty")
    }

    @Test fun closedWhatsAppSessionKeepsHistoryAndBlocksSend() {
        sessionClosed = true
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.requestUrl!!.encodedPath
                val body = when {
                    path.endsWith("/messages") -> MESSAGES_CLOSED
                    path == "/api/inbox/conversations" -> CONVERSATIONS
                    path.endsWith("/quick-replies") -> REPLIES
                    else -> """{}"""
                }
                return MockResponse().setHeader("Content-Type", "application/json").setBody(body)
            }
        }
        server.start()
        val api = LiveSalesApi(SegmiqHttp(ApiConfig(server.url("/"), "SegmiQSales-Test"), TokenProvider { "synthetic-inbox" }))
        compose.setContent {
            SegmiQSalesTheme { InboxThreadScreen(viewModel { InboxViewModel(api, "agent-1") }, "lead-synthetic") {} }
        }
        compose.waitUntil(10_000) { compose.onAllNodesWithText("WhatsApp is disconnected. Reconnect to send messages.").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Is the house still available?").assertExists()
        compose.onNodeWithContentDescription("Send message").assertIsNotEnabled()
        shot("inbox-09-disconnected")
    }

    private fun captureWorkspace(): LiveWorkspace {
        val modules = listOf("LISTINGS", "VIEWINGS", "WHATSAPP", "LEADS")
        return LiveWorkspace.from(SalesAppBootstrap(
            schemaVersion = 1,
            user = BootstrapUser("agent-1", "Preview Agent", "SALESPERSON"),
            organisation = BootstrapOrganisation("org-synthetic", "Synthetic Agency"),
            subscription = BootstrapSubscription(),
            experience = BootstrapExperience("REAL_ESTATE"),
            capabilities = BootstrapCapabilities(modules),
            navigation = BootstrapNavigation(destinations = modules.map { NavDestination(it, it) }),
            salesConfiguration = SalesConfiguration(timeZone = TimeZoneConfig(effective = "Africa/Harare")),
        ))
    }

    private fun shot(name: String) {
        compose.waitForIdle()
        val image = InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
            ?: compose.onRoot(useUnmergedTree = true).captureToImage().asAndroidBitmap()
        savePremiumCapture(compose.activity, name, image)
        image.recycle()
    }

    private companion object {
        const val CONVERSATIONS = """{"conversations":[{"id":"lead-synthetic","name":"Synthetic Buyer","phone":"+263770000111","source":"whatsapp","status":"NEW","stageLabel":"New","projectType":"3-bed rental","location":"Belvedere","leadBudget":"1200","leadTimeline":"This week","leadSummary":"Looking for a furnished 3-bedroom rental","assignee":{"id":"agent-1","name":"Preview Agent"},"assignedToId":"agent-1","lastMessage":"Is the house still available?","lastMessageAt":"2026-10-31T08:00:00Z","unread":2,"conversationStatus":"OPEN"},{"id":"lead-quiet","name":"Quiet Buyer","phone":"+263770000222","lastMessage":"Thanks, I will view it on Friday.","lastMessageAt":"2026-10-30T08:00:00Z","unread":0,"conversationStatus":"OPEN","assignedToId":"agent-1"}],"agentEnabled":true}"""
        const val MESSAGES = """{"messages":[{"id":"m1","direction":"customer","text":"Is the house still available?","createdAt":"2026-10-31T08:00:00Z","kind":"message"},{"id":"m2","direction":"rep","text":"I will check the listing.","createdAt":"2026-10-31T08:05:00Z","kind":"message","status":"sent"},{"id":"m3","direction":"customer","text":"We are relocating for work and need a furnished three-bedroom this week, close to Belvedere if possible. Please send the monthly rent, what is included, and whether we can view it on Friday morning before I confirm with my family.","createdAt":"2026-10-31T08:08:00Z","kind":"message"}],"sessionOpen":true,"isWhatsApp":true,"hasMore":false}"""
        const val MESSAGES_CLOSED = """{"messages":[{"id":"m1","direction":"customer","text":"Is the house still available?","createdAt":"2026-10-31T08:00:00Z","kind":"message"}],"sessionOpen":false,"isWhatsApp":true,"hasMore":false}"""
        const val REPLIES = """{"replies":[{"id":"qr1","title":"Viewing","body":"I can arrange a viewing.","isDefault":false}]}"""
        const val LEAD = """{"lead":{"id":"lead-synthetic","client_id":"org-synthetic","name":"Synthetic Buyer","phone":"+263770000111","status":"NEW","budget":"1200","project_type":"3-bed rental"}}"""
        const val TIMELINE = """{"items":[{"id":"ev1","title":"Inquiry opened","summary":"WhatsApp inquiry created","occurredAt":"2026-10-31T08:00:00Z","actorName":"SegmiQ"}],"hasMore":false}"""
        const val COPILOT = """{"conversation":{"leadId":"lead-synthetic","scope":"assigned_conversation"},"sendsCustomerMessage":false,"customerDelivery":"NOT_PERFORMED","suggestedResponsesAreDrafts":true,"analysis":{"status":"ready","summary":"The buyer asked whether a furnished rental is available this week.","updatedAt":"2026-10-31T08:10:00Z"},"items":[{"id":"wi-1","leadId":"lead-synthetic","actionType":"follow_up","title":"Offer a viewing time","explanation":"The message asks about availability.","reviewStatus":"pending","evidence":["Customer asked if the house is still available."],"payload":{"replyText":"Friday at 10:00 works. I will confirm the viewing."}}]}"""
    }
}
