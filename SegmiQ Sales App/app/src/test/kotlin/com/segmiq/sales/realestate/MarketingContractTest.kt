package com.segmiq.sales.realestate

import com.segmiq.sales.core.bootstrap.BackendRelease
import com.segmiq.sales.core.bootstrap.LiveWorkspace
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.network.ApiResult
import com.segmiq.sales.core.network.TokenProvider
import com.segmiq.sales.live.Fake
import com.segmiq.sales.live.bootstrap
import com.segmiq.sales.live.config
import com.segmiq.sales.live.http
import com.segmiq.sales.live.json
import com.segmiq.sales.live.next
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

/** Synthetic marketing contracts. No production acceptance is implied. */
class MarketingContractTest {
    private val server = MockWebServer()
    private val ref = "abcdefghijklmnopqrstuvwxyz0123456789ABCDE"
    private val publicUrl = "https://www.segmiq.com/property/borrowdale-a1b2c3d4?ref=$ref"
    private val listingId = "4b1c2d3e-1111-4222-8333-444444444444"
    private val shareId = "8d2c2c4e-1c0a-4d1e-9c1a-0d0c6e0a1111"

    @Before fun setup() { server.start() }
    @After fun cleanup() { server.shutdown() }

    private fun workspace(role: String = "SALESPERSON", alsoSells: Boolean = false, revision: String = "synthetic-marketing"): LiveWorkspace {
        val base = bootstrap("experience" to "REAL_ESTATE", "modules" to listOf("LISTINGS", "LEADS", "VIEWINGS", "WHATSAPP"))
        return LiveWorkspace.from(base.copy(
            release = BackendRelease(1, revision),
            user = base.user.copy(role = role, alsoSells = alsoSells),
        ))
    }

    private fun repository(writes: Boolean = true, accepted: Boolean = true, role: String = "SALESPERSON", alsoSells: Boolean = false): MarketingRepository {
        val http = server.http(TokenProvider { Fake.TOKEN })
        val url = server.config().baseUrl
        val w = workspace(role, alsoSells)
        val evidence = if (accepted) listOf(MarketingAcceptance(
            "${url.scheme}://${url.host}:${url.port}", "synthetic-marketing", reads = true, writes = writes,
        )) else emptyList()
        return MarketingRepository(http, w, MarketingAccess(w, url, evidence))
    }

    private fun shareJson(status: String = "active", agentId: String = Fake.USER, campaign: String? = null, listingStatus: String = "available") = """
        {"id":"$shareId","listingId":"$listingId","agentId":"$agentId","agentName":"Test Seller","campaignLabel":${campaign?.let { "\"$it\"" } ?: "null"},
        "status":"$status","createdAt":"2026-11-02T18:00:00.000Z","revokedAt":null,
        "publicPath":"/property/borrowdale-a1b2c3d4?ref=$ref","publicUrl":"$publicUrl","canonicalPath":"/property/borrowdale-a1b2c3d4",
        "listing":{"address":"12 Stonechat Lane","suburb":"Borrowdale","status":"$listingStatus","approvalStatus":"approved","price":250000,"hasAuthorisedPhoto":false}}
    """.trimIndent()

    @Test fun unverifiedReleaseDoesNotCallTheServer() = runBlocking {
        val result = repository(accepted = false).summary(MarketingRange())
        assertTrue(result is ApiResult.Failure)
        assertEquals("MOBILE_RELEASE_UNVERIFIED", (result as ApiResult.Failure).error.code)
        assertEquals(0, server.requestCount)
        assertTrue(acceptedMarketingReleases.none { it.revision == "6d6600df9087bb193c29edf0cade06da292e5b93" })
    }

    @Test fun currentProductionRevisionCanReadAndWrite() {
        val url = okhttp3.HttpUrl.Builder().scheme("https").host("www.segmiq.com").build()
        val access = MarketingAccess(workspace(revision = "9cf189cf48fbbb48923e00a818d9ce7198d48f41"), url)
        assertNull(access.readBlock())
        assertNull(access.writeBlock())
        assertNotNull(MarketingAccess(workspace(revision = "7e743eb43fd2995636c8b2f7133d606a1d2c3cb6"), url).readBlock())
    }

    @Test fun estateRevisionDoesNotUnlockMarketingWrites() = runBlocking {
        val http = server.http(TokenProvider { Fake.TOKEN })
        val w = workspace(revision = "6d6600df9087bb193c29edf0cade06da292e5b93")
        val repo = MarketingRepository(http, w)
        assertTrue(repo.generate(listingId) is ApiResult.Failure)
        assertEquals(0, server.requestCount)
    }

    @Test fun generateReusesTheServerLinkAndDoesNotSendAnAgentId() = runBlocking {
        server.enqueue(json("""{"ok":true,"reused":true,"caption":"Borrowdale. Enquire with Haven Properties.","share":${shareJson()}}"""))
        val created = repository().generate(listingId).let { (it as ApiResult.Success).value }
        assertTrue(created.reused)
        assertEquals(publicUrl, created.share.publicUrl)
        val request = server.next()
        assertEquals("POST", request.method)
        assertEquals("Bearer ${Fake.TOKEN}", request.getHeader("Authorization"))
        val body = request.body.readUtf8()
        assertTrue(body.contains(listingId))
        assertTrue(body.contains("\"campaignLabel\":null"))
        assertFalse(body.contains(Fake.USER))
        assertFalse(body.contains("Bearer"))
    }

    @Test fun campaignLinkUsesTheLabelOnly() = runBlocking {
        server.enqueue(json("""{"ok":true,"reused":false,"caption":"Borrowdale.","share":${shareJson(campaign = "WhatsApp Status")}}""", 201))
        val created = (repository().generate(listingId, "WhatsApp Status") as ApiResult.Success).value
        assertEquals("WhatsApp Status", created.share.campaignLabel)
        assertFalse(created.reused)
        assertTrue(server.next().body.readUtf8().contains("WhatsApp Status"))
    }

    @Test fun anotherAgentsLinkIsRejected() = runBlocking {
        server.enqueue(json("""{"ok":true,"page":1,"limit":20,"shares":[${shareJson(agentId = "other-agent")}]}"""))
        assertTrue(repository().shares() is ApiResult.Failure)
        assertEquals(1, server.requestCount)
    }

    @Test fun revokeSendsTheReasonAndKeepsTheRecordId() = runBlocking {
        server.enqueue(json("""{"ok":true,"status":"revoked"}"""))
        val revoked = (repository().revoke(shareId, "Campaign ended") as ApiResult.Success).value
        assertEquals("revoked", revoked.status)
        val request = server.next()
        assertEquals("/api/clients/${Fake.ORG}/listing-shares/$shareId/revoke", request.path?.substringBefore("?"))
        assertTrue(request.body.readUtf8().contains("Campaign ended"))
    }

    @Test fun writesStayClosedWhenOnlyReadsAreAccepted() = runBlocking {
        assertTrue(repository(writes = false).generate(listingId) is ApiResult.Failure)
        assertEquals(0, server.requestCount)
        server.enqueue(json("""{"ok":true,"page":1,"limit":20,"shares":[]}"""))
        assertTrue(repository(writes = false).shares() is ApiResult.Success)
        assertEquals("GET", server.next().method)
    }

    @Test fun analyticsKeepWhatsAppTapsSeparateFromEnquiries() = runBlocking {
        server.enqueue(json("""{"ok":true,"from":"2026-10-04T22:00:00.000Z","to":"2026-11-03T22:00:00.000Z","dayBoundary":"UTC",
            "totals":{"visits":24,"previewFetches":11,"engagedViews":9,"uniqueVisitors":16,"whatsappClicks":4,"confirmedWhatsappLeads":0,"enquiries":3,"viewingRequests":1,"linkToEnquiryRate":12.5},
            "series":[{"day":"2026-11-02","visits":6}],"insights":["Your link received 24 visits in this period."],"outcomeNote":null}"""))
        val analytics = (repository().analytics(shareId, MarketingRange()) as ApiResult.Success).value
        assertEquals(24, analytics.totals.visits)
        assertEquals(11, analytics.totals.previewFetches)
        assertEquals(4, analytics.totals.whatsappClicks)
        assertEquals(3, analytics.totals.enquiries)
        assertEquals(0, analytics.totals.confirmedWhatsappLeads)
        assertEquals("12.5%", enquiryRateLabel(analytics.totals))
        val funnel = marketingFunnel(analytics.totals)
        assertEquals(24, funnel[0].value)
        assertEquals(4, funnel[1].value)
        assertEquals(3, funnel[2].value)
        assertEquals(1, funnel[3].value)
        val request = server.next()
        assertTrue(request.path!!.contains("preset=30d"))
        assertTrue(request.path!!.contains("timeZone=Africa%2FHarare") || request.path!!.contains("timeZone=Africa/Harare"))
    }

    @Test fun zeroVisitsHideTheRate() {
        assertNull(enquiryRateLabel(MarketingTotalsDto(visits = 0, enquiries = 0, linkToEnquiryRate = 12.5)))
        assertNull(enquiryRateLabel(MarketingTotalsDto(visits = 4, linkToEnquiryRate = null)))
    }

    @Test fun seriesDoesNotInventMissingDays() {
        val combined = combineVisitDays(listOf(
            listOf(MarketingDayDto("2026-11-01", 2)),
            listOf(MarketingDayDto("2026-11-03", 4), MarketingDayDto("2026-11-01", 1)),
        ))
        assertEquals(listOf("2026-11-01", "2026-11-03"), combined.map { it.day })
        assertEquals(3, combined[0].visits)
        assertEquals(4, combined[1].visits)
    }

    @Test fun ineligibleListingsAreDescribedWithoutALink() {
        assertEquals(ListingMarketability.Unapproved, listingMarketability("draft", "available"))
        assertEquals(ListingMarketability.NotPublic, listingMarketability("approved", "withdrawn"))
        assertEquals(ListingMarketability.NotAvailable, listingMarketability("approved", "sold"))
        assertEquals(ListingMarketability.Eligible, listingMarketability(null, "available"))
        assertFalse(canOfferShare(ShareLinkDto("id", listingId, Fake.USER, status = "revoked", publicUrl = publicUrl)))
    }

    @Test fun sharePayloadRejectsUnsafeUrlsAndKeepsTheServerUrl() {
        val host = "www.segmiq.com"
        val payload = sharePayload(publicUrl, "Borrowdale. Enquire with Haven Properties.", null, host)
        assertEquals(publicUrl, payload!!.url)
        assertTrue(payload.text.startsWith("Borrowdale. Enquire with Haven Properties."))
        assertFalse(payload.text.contains("Bearer"))
        assertNull(acceptedPublicListingUrl("http://www.segmiq.com/property/borrowdale-a1b2c3d4?ref=$ref", host))
        assertNull(acceptedPublicListingUrl("https://evil.example/property/borrowdale-a1b2c3d4?ref=$ref", host))
        assertNull(acceptedPublicListingUrl("https://www.segmiq.com/property/borrowdale-a1b2c3d4", host))
        assertNull(acceptedPublicListingUrl("https://user:secret@www.segmiq.com/property/borrowdale-a1b2c3d4?ref=$ref", host))
        assertNull(acceptedPublicListingUrl("https://www.segmiq.com/property/borrowdale-a1b2c3d4?ref=$ref&access_token=abc", host))
        assertNull(sharePayload(publicUrl, "Bearer secret", null, host))
    }

    @Test fun salespersonDoesNotReceiveAgencyAgentCounts() = runBlocking {
        server.enqueue(json("""{"ok":true,"activeLinks":2,"listingsMarketed":1,"totals":{"visits":1,"enquiries":0,"whatsappClicks":0,"viewingRequests":0},"byAgent":[{"agentId":"other","agentName":"Other","links":2}]}"""))
        assertTrue(repository().summary(MarketingRange()) is ApiResult.Failure)
    }

    @Test fun managerCanReadAgencyCountsButCannotGenerateWithoutSellingAccess() = runBlocking {
        server.enqueue(json("""{"ok":true,"activeLinks":1,"listingsMarketed":1,"totals":{"visits":2,"enquiries":1,"whatsappClicks":0,"viewingRequests":0},"byAgent":[{"agentId":"agent","agentName":"Tariro","links":1}]}"""))
        val summary = (repository(role = "CLIENT_MANAGER").summary(MarketingRange()) as ApiResult.Success).value
        assertEquals("Tariro", summary.byAgent.single().agentName)
        assertTrue(repository(role = "CLIENT_MANAGER", alsoSells = false).generate(listingId) is ApiResult.Failure)
        assertEquals(1, server.requestCount)
    }

    @Test fun attributedLeadForAnotherAgentIsRejected() = runBlocking {
        server.enqueue(json("""{"ok":true,"leads":[{"id":"attr","lead_id":"lead-1","share_id":"$shareId","listing_id":"$listingId","marketing_agent_id":"someone-else","operational_owner_id":"someone-else","kind":"enquiry","created_at":"2026-11-02T18:04:00.000Z"}]}"""))
        assertTrue(repository().leads(shareId) is ApiResult.Failure)
    }

    @Test fun ownedEnquiryWithAnotherAssigneeIsKept() = runBlocking {
        server.enqueue(json("""{"ok":true,"leads":[{"id":"attr","lead_id":"lead-1","share_id":"$shareId","listing_id":"$listingId","marketing_agent_id":"${Fake.USER}","operational_owner_id":"other-owner","kind":"viewing_request","created_at":"2026-11-02T18:04:00.000Z"}]}"""))
        val lead = (repository().leads(shareId) as ApiResult.Success).value.leads.single()
        assertEquals("viewing_request", lead.kind)
        assertEquals("other-owner", lead.operationalOwnerId)
        assertNotEquals(lead.marketingAgentId, lead.operationalOwnerId)
    }

    @Test fun customRangeIsSentAsDates() = runBlocking {
        server.enqueue(json("""{"ok":true,"activeLinks":0,"listingsMarketed":0,"totals":{"visits":0,"enquiries":0,"whatsappClicks":0,"viewingRequests":0},"byAgent":[]}"""))
        repository().summary(MarketingRange(MarketingPreset.CUSTOM, "2026-10-01", "2026-10-07"))
        val path = server.next().path!!
        assertTrue(path.contains("preset=custom"))
        assertTrue(path.contains("from=2026-10-01"))
        assertTrue(path.contains("to=2026-10-07"))
    }
}
