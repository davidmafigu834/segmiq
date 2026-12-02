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
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.dp
import com.segmiq.sales.core.bootstrap.*
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.network.*
import com.segmiq.sales.features.realestate.*
import com.segmiq.sales.ui.theme.SegmiQSalesTheme
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Rule
import org.junit.Test

/** Synthetic fixture captures of the premium forms. No production account or live listing. */
class PremiumFormsCaptureTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val server = MockWebServer()
    @After fun stop() = server.shutdown()

    @Test fun capturePremiumPropertyAndForms() {
        val propertyId = "11111111-1111-4111-8111-111111111111"
        val searchId = "22222222-2222-4222-8222-222222222222"
        val property = """{"id":"$propertyId","client_id":"qa-org","address":"12 Belvedere Avenue","suburb":"Belvedere","price":98000,"bedrooms":2,"bathrooms":1,"size_sqm":95,"status":"available","approval_status":"approved","transaction_type":"sale","property_category":"apartment","images":[],"description":"Affordable sectional title flat.","permittedActions":{"read":true,"edit":true}}"""
        val buyer = """{"id":"$searchId","contact_name":"Buyer in Belvedere","budget_min":80000,"budget_max":120000,"currency":"USD","locations":["Belvedere"],"intent":"purchase","bedrooms":2,"status":"active","property_type":"apartment"}"""
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.path.orEmpty()
                val body = when {
                    path.contains("listingId=") -> """{"ok":true,"matches":[{"searchId":"$searchId","listingId":"$propertyId","strength":"strong","reasons":["Looking for a 2-bedroom property in Belvedere","Within the stated budget"],"relationship":"other_agent","managedBy":"Another agent's buyer","introductionStatus":"requested","permittedActions":["request_introduction"],"canRequestIntroduction":true}]}"""
                    path.contains("/listings/$propertyId") -> """{"listing":$property}"""
                    path.contains("/listings") -> """{"listings":[$property],"page":1,"limit":20,"total":1}"""
                    path.contains("/buyer-searches") -> """{"searches":[$buyer],"page":1,"pageSize":25,"total":1}"""
                    else -> """{"ok":false}"""
                }
                return MockResponse().setHeader("Content-Type", "application/json").setBody(body)
            }
        }
        server.start()
        val mods = listOf("LISTINGS", "BUYERS", "VIEWINGS", "INTRODUCTIONS")
        val flags = FeatureFlags(
            realEstateWorkflow = true, realEstatePropertiesRead = true, realEstateBuyerSearchRead = true,
            realEstateViewingsRead = true, realEstateViewingsWrite = true, realEstateIntroductions = true,
        )
        val workspace = LiveWorkspace.from(SalesAppBootstrap(1,
            release = BackendRelease(1, "synthetic-forms"),
            user = BootstrapUser("qa-agent", "Synthetic Agent", "SALESPERSON"),
            organisation = BootstrapOrganisation("qa-org", "Synthetic Agency"),
            subscription = BootstrapSubscription(),
            experience = BootstrapExperience("REAL_ESTATE"),
            capabilities = BootstrapCapabilities(mods, featureFlags = flags),
            navigation = BootstrapNavigation(destinations = mods.map { NavDestination(it, it) }),
            salesConfiguration = SalesConfiguration(
                timeZone = TimeZoneConfig(effective = "Africa/Harare"),
                currency = CurrencyConfig(quotationDefault = "USD"),
            )))
        val url = server.url("/")
        val access = EstateAccess(workspace, url, listOf(EstateAcceptance(
            "${url.scheme}://${url.host}:${url.port}", "synthetic-forms",
            reads = setOf(EstateResource.PROPERTIES, EstateResource.BUYERS, EstateResource.VIEWINGS, EstateResource.INTRODUCTIONS),
            writes = setOf(EstateResource.PROPERTIES, EstateResource.BUYERS, EstateResource.VIEWINGS, EstateResource.INTRODUCTIONS),
        )))
        val repository = EstateRepository(SegmiqHttp(ApiConfig(url, "Synthetic-forms"), TokenProvider { "synthetic-token" }), workspace, access)
        var screen by mutableStateOf("property")
        compose.setContent {
            SegmiQSalesTheme(darkTheme = true) {
                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                Column(Modifier.fillMaxSize()) {
                    Text("SYNTHETIC FIXTURE · NOT A LIVE LISTING", Modifier.padding(12.dp), style = MaterialTheme.typography.labelMedium)
                    when (screen) {
                        "property" -> EstateServerScreen(androidx.lifecycle.viewmodel.compose.viewModel { EstateServerViewModel(repository, EstateLink(EstateResource.PROPERTIES, propertyId)) }) {}
                        "add-property" -> AddPropertyScreen(repository) {}
                        "add-buyer" -> AddBuyerScreen(repository) {}
                        "viewing" -> ScheduleViewingScreen(repository, searchId, propertyId) {}
                    }
                }
                }
            }
        }
        compose.waitUntil(20000) { compose.onAllNodesWithText("12 Belvedere Avenue").fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("12 Belvedere Avenue").assertIsDisplayed()
        shot("v3-01-property-detail")
        compose.onNodeWithTag("estate-server-list").performScrollToNode(hasText("Strong match"))
        compose.onNodeWithText("Strong match").assertIsDisplayed()
        shot("v3-02-matched-buyers")
        compose.onNodeWithTag("estate-server-list").performScrollToNode(hasText("Your organisation has not granted access to this module."))
        compose.onNodeWithText("Your organisation has not granted access to this module.").assertIsDisplayed()
        shot("v3-03-compliance")
        compose.onNodeWithTag("estate-server-list").performScrollToNode(hasText("Edit property"))
        compose.onNodeWithText("Edit property").performClick()
        compose.waitUntil(8000) { compose.onAllNodesWithTag("listing-form-open").fetchSemanticsNodes().isNotEmpty() }
        shot("v3-09-edit-property")
        compose.runOnIdle { screen = "add-property" }
        compose.waitUntil(10000) { compose.onAllNodesWithText("Create listing").fetchSemanticsNodes().isNotEmpty() }
        shot("v3-05-add-essentials")
        compose.onNodeWithText("Address").performTextInput("12 Belvedere Avenue")
        shot("v3-28-form-keyboard")
        androidx.test.espresso.Espresso.closeSoftKeyboard()
        compose.onNodeWithText("Continue").performClick()
        shot("v3-06-add-details")
        compose.onNodeWithText("Continue").performClick()
        shot("v3-07-add-photos")
        compose.onNodeWithText("Continue").performClick()
        shot("v3-08-add-review")
        compose.runOnIdle { screen = "add-buyer" }
        compose.waitUntil(10000) { compose.onAllNodesWithText("Name").fetchSemanticsNodes().isNotEmpty() }
        shot("v3-10-add-buyer")
        compose.onNodeWithText("Name").performTextInput("Buyer in Belvedere")
        compose.onNodeWithText("Continue").performClick()
        shot("v3-11-add-buyer-requirements")
        compose.runOnIdle { screen = "viewing" }
        compose.waitUntil(10000) { compose.onAllNodesWithText("Select buyer").fetchSemanticsNodes().isNotEmpty() }
        androidx.test.espresso.Espresso.closeSoftKeyboard()
        shot("v3-14-schedule-viewing")
    }

    private fun shot(name: String) {
        compose.waitForIdle()
        val instrumentation = androidx.test.platform.app.InstrumentationRegistry.getInstrumentation()
        instrumentation.waitForIdleSync()
        val image = checkNotNull(instrumentation.uiAutomation.takeScreenshot())
        savePremiumCapture(compose.activity, name, image)
        image.recycle()
    }
}
