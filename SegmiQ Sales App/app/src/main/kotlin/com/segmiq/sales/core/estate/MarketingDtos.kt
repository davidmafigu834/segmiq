package com.segmiq.sales.core.estate

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** Human page visits, taps, submissions and requests stay separate. Null rates are omitted, not zero. */
@Serializable
data class MarketingTotalsDto(
    val visits: Int = 0,
    val previewFetches: Int = 0,
    val engagedViews: Int = 0,
    val uniqueVisitors: Int? = null,
    val whatsappClicks: Int = 0,
    val confirmedWhatsappLeads: Int = 0,
    val enquiries: Int = 0,
    val viewingRequests: Int = 0,
    val linkToEnquiryRate: Double? = null,
)

@Serializable
data class MarketingDayDto(val day: String, val visits: Int = 0)

@Serializable
data class MarketingListingSnapshotDto(
    val address: String? = null,
    val suburb: String? = null,
    val status: String? = null,
    val approvalStatus: String? = null,
    val price: Decimal? = null,
    val hasAuthorisedPhoto: Boolean = false,
)

@Serializable
data class ShareLinkDto(
    val id: String,
    val listingId: String,
    val agentId: String,
    val agentName: String? = null,
    val campaignLabel: String? = null,
    val status: String = "",
    val createdAt: String? = null,
    val revokedAt: String? = null,
    val publicPath: String = "",
    val publicUrl: String = "",
    val canonicalPath: String = "",
    val listing: MarketingListingSnapshotDto? = null,
)

@Serializable
data class ShareListDto(
    val ok: Boolean = false,
    val page: Int = 1,
    val limit: Int = 0,
    val shares: List<ShareLinkDto> = emptyList(),
)

@Serializable
data class ShareCreateDto(
    val ok: Boolean = false,
    val reused: Boolean = false,
    val caption: String? = null,
    val share: ShareLinkDto,
)

@Serializable
data class ShareOneDto(val ok: Boolean = false, val share: ShareLinkDto)

@Serializable
data class ShareRevokeDto(val ok: Boolean = false, val status: String = "")

@Serializable
data class MarketingAnalyticsDto(
    val ok: Boolean = false,
    val from: String? = null,
    val to: String? = null,
    val dayBoundary: String? = null,
    val totals: MarketingTotalsDto = MarketingTotalsDto(),
    val series: List<MarketingDayDto> = emptyList(),
    val insights: List<String> = emptyList(),
    val outcomeNote: String? = null,
)

@Serializable
data class AgentLinkCountDto(val agentId: String = "", val agentName: String? = null, val links: Int = 0)

@Serializable
data class MarketingSummaryDto(
    val ok: Boolean = false,
    val from: String? = null,
    val to: String? = null,
    val dayBoundary: String? = null,
    val uniqueVisitors: Int? = null,
    val activeLinks: Int = 0,
    val listingsMarketed: Int = 0,
    val totals: MarketingTotalsDto = MarketingTotalsDto(),
    val insights: List<String> = emptyList(),
    val byAgent: List<AgentLinkCountDto> = emptyList(),
)

@Serializable
data class AttributedLeadDto(
    val id: String,
    @SerialName("lead_id") val leadId: String,
    @SerialName("share_id") val shareId: String,
    @SerialName("listing_id") val listingId: String,
    @SerialName("marketing_agent_id") val marketingAgentId: String,
    @SerialName("operational_owner_id") val operationalOwnerId: String? = null,
    val kind: String = "",
    @SerialName("created_at") val createdAt: String? = null,
)

@Serializable
data class AttributedLeadsDto(val ok: Boolean = false, val leads: List<AttributedLeadDto> = emptyList())

@Serializable
data class ListingPageSettingsBody(
    val enabled: Boolean = false,
    val agentsMayGenerate: Boolean = false,
    val publicAgencyName: String? = null,
    val showAgentName: Boolean = false,
    val showAgentPhoto: Boolean = false,
    val showAgentPhone: Boolean = false,
    val publicContactPolicy: String = "",
    val enquiryRouting: String = "",
    val catalogueUrl: String? = null,
    val verifiedWebsite: String? = null,
    val attributionWindowDays: Int = 30,
    val maxCampaignLinks: Int = 8,
)

@Serializable
data class ListingPageSettingsDto(
    val ok: Boolean = false,
    val stored: Boolean = false,
    val suggestedWebsite: String? = null,
    val settings: ListingPageSettingsBody = ListingPageSettingsBody(),
)
