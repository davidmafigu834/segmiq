package com.segmiq.sales.core.estate

import com.segmiq.sales.core.bootstrap.LiveWorkspace
import com.segmiq.sales.core.network.ApiError
import com.segmiq.sales.core.network.ApiResult
import com.segmiq.sales.core.network.ErrorKind
import com.segmiq.sales.core.network.HttpMethod
import com.segmiq.sales.core.network.SegmiqHttp
import kotlinx.serialization.DeserializationStrategy
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** Authenticated listing-share calls. No Supabase client and no public-page cookies. */
class MarketingRepository(
    private val http: SegmiqHttp,
    val workspace: LiveWorkspace,
    val access: MarketingAccess = MarketingAccess(workspace, http.config.baseUrl),
) {
    val apiHost: String get() = http.config.baseUrl.host
    val stateKey: String = workspace.scope.organisationId + ":" + workspace.scope.salespersonId + ":" +
        http.config.baseUrl + ":" + (workspace.bootstrap.release?.revision ?: "unreleased")

    private val prefix get() = "/api/clients/${segment(workspace.scope.organisationId)}"
    private val zone get() = workspace.zone.id

    private fun segment(id: String): String {
        require(id.isNotBlank() && id.length <= 80 && id.none { it in "/?#%\\" || it.isWhitespace() }) { "Invalid record identifier" }
        return id
    }

    private fun blocked(write: Boolean): ApiResult.Failure? {
        if (!access.bindsTo(http.config.baseUrl)) {
            return ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, "This mobile release does not match your server.", code = "MOBILE_RELEASE_UNVERIFIED"))
        }
        val reason = if (write) access.writeBlock() else access.readBlock()
        return reason?.let { ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, it, code = "MOBILE_RELEASE_UNVERIFIED")) }
    }

    private suspend fun <T> get(path: String, serializer: DeserializationStrategy<T>, query: Map<String, String?> = emptyMap()): ApiResult<T> =
        blocked(false) ?: http.request(HttpMethod.GET, path, serializer, query = query)

    private fun <T> scopedShares(result: ApiResult<T>, shares: (T) -> List<ShareLinkDto>, listingId: String?): ApiResult<T> {
        if (result is ApiResult.Failure) return result
        val rows = shares((result as ApiResult.Success).value)
        val foreign = rows.any { row ->
            (listingId != null && row.listingId != listingId) ||
                (!access.seesAgencyLinks() && row.agentId != workspace.scope.salespersonId)
        }
        return if (foreign) ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, "This response does not belong to your workspace.", code = "SCOPE_MISMATCH"))
        else result
    }

    suspend fun shares(
        page: Int = 1,
        limit: Int = 20,
        status: String? = null,
        listingId: String? = null,
        query: String? = null,
    ): ApiResult<ShareListDto> {
        require(page in 1..1000 && limit in 1..40)
        if (status != null) require(status in setOf("active", "revoked"))
        val result = get("$prefix/listing-shares", ShareListDto.serializer(), mapOf(
            "page" to page.toString(),
            "limit" to limit.toString(),
            "status" to status,
            "listingId" to listingId?.let(::segment),
            "q" to query?.trim()?.takeIf { it.isNotEmpty() },
        ))
        return scopedShares(result, { it.shares }, listingId).let { scoped ->
            if (scoped is ApiResult.Success && (scoped.value.page != page || scoped.value.shares.size > limit)) {
                ApiResult.Failure(ApiError(ErrorKind.DECODING, "The marketing list did not match the requested page."))
            } else scoped
        }
    }

    suspend fun share(id: String): ApiResult<ShareOneDto> {
        val result = get("$prefix/listing-shares/${segment(id)}", ShareOneDto.serializer())
        return scopedShares(result, { listOf(it.share) }, null).let { scoped ->
            if (scoped is ApiResult.Success && scoped.value.share.id != id) {
                ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, "This response does not belong to your workspace.", code = "SCOPE_MISMATCH"))
            } else scoped
        }
    }

    suspend fun generate(listingId: String, campaignLabel: String? = null): ApiResult<ShareCreateDto> {
        if (!access.bindsTo(http.config.baseUrl)) return blocked(true)!!
        access.generateBlock()?.let { return ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, it, code = "MOBILE_RELEASE_UNVERIFIED")) }
        val label = campaignLabel?.trim()?.takeIf { it.isNotEmpty() }
        if (label != null && (label.length > 40 || label.any { it.isISOControl() })) {
            return ApiResult.Failure(ApiError(ErrorKind.VALIDATION, "Campaign name must be 1 to 40 characters."))
        }
        val result = http.request(HttpMethod.POST, "$prefix/listing-shares", ShareCreateDto.serializer(), retries = 0, body = buildJsonObject {
            put("listingId", segment(listingId))
            put("campaignLabel", label?.let(::JsonPrimitive) ?: JsonNull)
        })
        return scopedShares(result, { listOf(it.share) }, listingId).let { scoped ->
            if (scoped is ApiResult.Success && scoped.value.share.listingId != listingId) {
                ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, "This response does not belong to your workspace.", code = "SCOPE_MISMATCH"))
            } else scoped
        }
    }

    suspend fun revoke(shareId: String, reason: String): ApiResult<ShareRevokeDto> {
        blocked(true)?.let { return it }
        val note = reason.trim()
        if (note.length > 200) return ApiResult.Failure(ApiError(ErrorKind.VALIDATION, "The reason must be 200 characters or fewer."))
        return http.request(HttpMethod.POST, "$prefix/listing-shares/${segment(shareId)}/revoke", ShareRevokeDto.serializer(), retries = 0, body = buildJsonObject {
            if (note.isNotEmpty()) put("reason", note)
        })
    }

    suspend fun analytics(shareId: String, range: MarketingRange): ApiResult<MarketingAnalyticsDto> {
        if (!range.valid()) return ApiResult.Failure(ApiError(ErrorKind.VALIDATION, "Choose a reporting period of 366 days or fewer."))
        return get("$prefix/listing-shares/${segment(shareId)}/analytics", MarketingAnalyticsDto.serializer(), range.query(zone))
    }

    suspend fun summary(range: MarketingRange): ApiResult<MarketingSummaryDto> {
        if (!range.valid()) return ApiResult.Failure(ApiError(ErrorKind.VALIDATION, "Choose a reporting period of 366 days or fewer."))
        val result = get("$prefix/listing-shares/summary", MarketingSummaryDto.serializer(), range.query(zone))
        if (result is ApiResult.Success && !access.seesAgencyLinks() && result.value.byAgent.isNotEmpty()) {
            return ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, "Agency link counts are not part of your workspace.", code = "SCOPE_MISMATCH"))
        }
        return result
    }

    suspend fun leads(shareId: String? = null): ApiResult<AttributedLeadsDto> {
        val result = get("$prefix/listing-shares/leads", AttributedLeadsDto.serializer(), mapOf("shareId" to shareId?.let(::segment)))
        if (result is ApiResult.Failure) return result
        val rows = (result as ApiResult.Success).value.leads
        val foreign = rows.any { row ->
            (shareId != null && row.shareId != shareId) ||
                (!access.seesAgencyLinks() && row.marketingAgentId != workspace.scope.salespersonId) ||
                row.kind !in setOf("enquiry", "viewing_request")
        }
        return if (foreign) ApiResult.Failure(ApiError(ErrorKind.FORBIDDEN, "This response does not belong to your workspace.", code = "SCOPE_MISMATCH"))
        else result
    }

    suspend fun settings(): ApiResult<ListingPageSettingsDto> =
        get("$prefix/listing-pages/settings", ListingPageSettingsDto.serializer())
}
