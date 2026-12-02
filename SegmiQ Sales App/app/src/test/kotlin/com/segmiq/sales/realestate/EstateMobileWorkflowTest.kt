package com.segmiq.sales.realestate

import com.segmiq.sales.core.bootstrap.*
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.live.LiveSalesApi
import com.segmiq.sales.core.network.*
import com.segmiq.sales.live.*
import java.time.Instant
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.math.BigDecimal

/** Synthetic fixtures only. Production writes stay closed. */
class EstateMobileWorkflowTest {
    private val server = MockWebServer()
    @Before fun setup() { server.start() }
    @After fun cleanup() { server.shutdown() }

    private fun workspace(imageDelivery: Boolean = false): LiveWorkspace {
        val mods = listOf("LISTINGS", "BUYERS", "VIEWINGS", "INTRODUCTIONS", "OFFERS", "TRANSACTIONS", "TASKS", "CALENDAR", "LEADS")
        val b = bootstrap("experience" to "REAL_ESTATE", "modules" to mods)
        return LiveWorkspace.from(b.copy(
            release = BackendRelease(1, "synthetic-reviewed-release"),
            navigation = b.navigation.copy(destinations = mods.map { NavDestination(it, it) }),
            capabilities = b.capabilities.copy(featureFlags = b.capabilities.featureFlags.copy(
                realEstatePropertiesRead = true, realEstateBuyerSearchRead = true, realEstateViewingsRead = true,
                realEstateViewingsWrite = true, realEstateOffers = true, realEstateTransactionsRead = true,
                realEstateTransactionsWrite = true, realEstateIntroductions = true, salespersonCalendarRead = true,
                privateListingImageDelivery = imageDelivery,
            )),
        ))
    }

    private fun repository(acceptedWrites: Boolean, imageHost: String? = null, imageDelivery: Boolean = false): EstateRepository {
        val http = server.http(TokenProvider { Fake.TOKEN })
        val url = server.config().baseUrl
        val evidence = if (!acceptedWrites && imageHost == null) emptyList() else listOf(EstateAcceptance(
            "${url.scheme}://${url.host}:${url.port}", "synthetic-reviewed-release",
            EstateResource.entries.toSet(),
            if (acceptedWrites) EstateResource.entries.toSet() else emptySet(),
            privateImageHost = imageHost,
        ))
        return EstateRepository(http, workspace(imageDelivery), EstateAccess(workspace(imageDelivery), url, evidence))
    }

    @Test fun buyerCreateStaysOffProductionAndSendsTheDocumentedBodyWhenAccepted() = runBlocking {
        val search = "11111111-1111-1111-1111-111111111111"
        assertTrue(repository(false).createBuyer("Amina", "+263700000001", null, false, "purchase", "house",
            listOf("house"), listOf("Avondale"), BigDecimal("40000"), BigDecimal("90000"), "USD", 3, 2, "Garden", "Parking") is ApiResult.Failure)
        assertEquals(0, server.requestCount)
        server.enqueue(json("""{"search":{"id":"$search","intent":"purchase","currency":"USD","contact_name":"Amina"}}"""))
        val created = repository(true).createBuyer("Amina", "+263700000001", null, false, "purchase", "house",
            listOf("house"), listOf("Avondale"), BigDecimal("40000"), BigDecimal("90000"), "USD", 3, 2, "Garden", "Parking").valueOrNull()!!
        assertEquals(search, created.search.id)
        val body = server.next().body.readUtf8()
        assertTrue(body.contains("\"intent\":\"purchase\""))
        assertTrue(body.contains("\"currency\":\"USD\""))
        assertFalse(body.contains("assignedAgentId"))
        assertFalse(body.contains("title"))
    }

    @Test fun duplicateContactIsParsedAndNotMerged() {
        val error = ErrorMapper.fromHttp(409, """{"error":"A contact with this phone already exists.","duplicates":[{"id":"contact-1","name":"Amina"}]}""", "application/json")
        val rows = buyerDuplicates(error)
        assertEquals("contact-1", rows.single().id)
        assertEquals("Amina", rows.single().name)
    }

    @Test fun draftListingSendsDraftAndSubmitOmitsApproval() = runBlocking {
        val id = "11111111-1111-1111-1111-111111111111"
        server.enqueue(json("""{"listing":{"id":"$id","address":"12 Second Street","approval_status":"draft","status":"available"}}"""))
        val draft = repository(true).createListing("sale", "12 Second Street", "Avondale", "Garden", BigDecimal("85000"), 3, 2, BigDecimal("180"), "house", "draft").valueOrNull()!!
        assertEquals("draft", draft.listing.approval_status)
        assertTrue(server.next().body.readUtf8().contains("\"approval_status\":\"draft\""))
        server.enqueue(json("""{"listing":{"id":"$id","address":"12 Second Street","approval_status":"pending_approval"}}"""))
        val submitted = repository(true).createListing("sale", "12 Second Street", null, null, null, null, null, null, "house", null).valueOrNull()!!
        assertEquals("pending_approval", submitted.listing.approval_status)
        assertFalse(server.next().body.readUtf8().contains("approval_status"))
    }

    @Test fun photoUploadIsMultipartAndRefusesThePublicPathWhileGated() = runBlocking {
        val jpeg = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 1, 2, 3)
        assertNull(listingPhotoMime("<html></html>".toByteArray()))
        assertEquals("image/jpeg", listingPhotoMime(jpeg))
        val part = listingPhotoMultipart(jpeg, true)
        assertEquals("multipart", part.type.type)
        assertTrue(repository(true).uploadListingPhoto("11111111-1111-1111-1111-111111111111", jpeg, true, "idem-photo-1") is ApiResult.Failure)
        assertEquals(0, server.requestCount)
        server.enqueue(json("""{"listing":{"id":"11111111-1111-1111-1111-111111111111","address":"12 Second Street"},"image":{"index":0,"cover":true,"endpoint":"/images/0"},"idempotent":false}"""))
        val uploaded = repository(true, "private.example.test", true).uploadListingPhoto(
            "11111111-1111-1111-1111-111111111111", jpeg, true, "idem-photo-1").valueOrNull()!!
        assertEquals(0, uploaded.image.index)
        val request = server.next()
        assertEquals("idem-photo-1", request.getHeader("Idempotency-Key"))
        assertTrue(request.getHeader("Content-Type")!!.startsWith("multipart/form-data"))
        assertTrue(request.path!!.contains("/images"))
        assertFalse(request.path!!.contains("public"))
    }

    @Test fun otherAgentMatchHidesNamePhoneAndBudget() {
        val hidden = ListingBuyerMatchDto("search", "listing", strength = "strong", score = 85, scoreMeaning = "rules_points",
            reasons = listOf("Location matches"), relationship = "other_agent", managedBy = "Other Agent",
            contactName = "Hidden", phone = "+263700000001", permittedActions = listOf("request_introduction"))
        assertNull(hidden.displayName())
        assertNull(hidden.displayPhone())
        assertTrue(hidden.mayRequestIntroduction())
        assertFalse(hidden.mayOpenBuyer())
        val owned = hidden.copy(relationship = "own", permittedActions = listOf("open_buyer"))
        assertEquals("Hidden", owned.displayName())
        assertEquals("rules_points", hidden.scoreMeaning)
    }

    @Test fun copilotNoticeNeverClaimsAWhatsAppSend() {
        assertTrue(CopilotDraftNotice(false, false).contains("does not send a WhatsApp"))
        assertTrue(CopilotDraftNotice(false, true).contains("simulated"))
        assertEquals(listOf("Add Buyer", "Add Property", "Schedule Viewing", "Add Inquiry", "Record Meeting", "Call Customer"),
            estateQuickActions().map { it.title })
        assertTrue(buildNavigation(bootstrap("experience" to "REAL_ESTATE", "modules" to listOf("LISTINGS", "TASKS", "WHATSAPP")).let {
            it.copy(navigation = it.navigation.copy(destinations = it.capabilities.modules.map { module -> NavDestination(module, module) }))
        }).allows(com.segmiq.sales.core.bootstrap.LiveModule.COPILOT).not())
        assertTrue(buildNavigation(bootstrap("experience" to "SOLAR", "modules" to listOf("TASKS"))).allows(com.segmiq.sales.core.bootstrap.LiveModule.COPILOT))
    }

    @Test fun gatedCopyNamesTheClosedOperation() {
        val access = repository(false).access
        assertEquals("Buyer creation is not enabled for this Android release.", access.availabilityMessage(EstateResource.BUYERS, true))
        assertEquals("Viewing scheduling is not enabled for this Android release.", access.availabilityMessage(EstateResource.VIEWINGS, true))
        assertEquals("Listing photo uploads are not available for this workspace yet.", access.photoAvailabilityMessage())
    }

    @Test fun viewingAndIntroductionUseBuyerSalesActionsWithoutCustomerSend() = runBlocking {
        val search = "11111111-1111-1111-1111-111111111111"
        val listing = "22222222-2222-2222-2222-222222222222"
        try { repository(true).scheduleViewing("not-a-uuid", listing, Instant.parse("2099-01-01T08:00:00Z"), "Gate", "view-key-01", false); fail() }
        catch (_: IllegalArgumentException) {}
        assertEquals(0, server.requestCount)
        server.enqueue(json("""{"ok":true,"notificationEffects":{"customerNotification":"NOT_REQUESTED"}}"""))
        val booked = repository(true).scheduleViewing(search, listing, Instant.parse("2099-01-01T08:00:00Z"), "Gate", "view-key-01", false).valueOrNull()!!
        assertEquals("NOT_REQUESTED", booked.notificationEffects!!.customerNotification)
        val viewing = server.next()
        val viewingBody = viewing.body.readUtf8()
        assertEquals("/api/clients/${Fake.ORG}/buyer-sales/actions", viewing.requestUrl!!.encodedPath)
        assertTrue(viewingBody.contains("\"action\":\"viewing\""))
        assertTrue(viewingBody.contains("\"confirmationStatus\":\"awaiting_confirmation\""))
        assertTrue(viewingBody.contains("\"confirmOverlap\":false"))
        assertFalse(viewingBody.contains("whatsapp"))
        server.enqueue(json("""{"ok":true,"introduction":{"id":"intro-1"}}"""))
        assertEquals("intro-1", repository(true).requestIntroduction(listing, search).valueOrNull()!!.introduction.id)
        val intro = server.next().body.readUtf8()
        assertTrue(intro.contains("\"action\":\"introduction\""))
        assertFalse(intro.contains("whatsapp"))
    }

    @Test fun listingMatchResponseKeepsAnotherAgentsBuyerRedacted() = runBlocking {
        val listing = "22222222-2222-2222-2222-222222222222"
        server.enqueue(json("""{"ok":true,"matches":[{"searchId":"11111111-1111-1111-1111-111111111111","listingId":"$listing","relationship":"other_agent","contactName":"Secret","phone":"+263700000001","budgetMin":10,"permittedActions":["request_introduction"],"score":40,"scoreMeaning":"rules_points"}]}"""))
        val card = repository(true).listingMatches(listing).valueOrNull()!!.matches.single()
        assertNull(card.displayName())
        assertNull(card.displayPhone())
        assertTrue(card.mayRequestIntroduction())
        assertTrue(server.next().path!!.contains("listingId=$listing"))
    }

    @Test fun copilotStaysOnTheRequestedConversationAndDoesNotSend() = runBlocking {
        server.enqueue(json("""{"conversation":{"leadId":"lead-a","scope":"assigned_conversation"},"sendsCustomerMessage":false,"customerDelivery":"NOT_PERFORMED","suggestedResponsesAreDrafts":true,"items":[]}"""))
        val value = LiveSalesApi(server.http(TokenProvider { Fake.TOKEN })).copilotConversation("lead-a").valueOrNull()!!
        assertFalse(value.sendsCustomerMessage)
        assertTrue(value.suggestedResponsesAreDrafts)
        assertEquals("lead-a", value.conversation!!.leadId)
        assertEquals("/api/sales/copilot/conversations/lead-a", server.next().requestUrl!!.encodedPath)
        val returned = value.conversation?.leadId
        assertTrue(returned == null || returned == "lead-a")
    }
}
