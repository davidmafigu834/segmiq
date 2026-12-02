package com.segmiq.sales.features.realestate

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.network.ApiError
import com.segmiq.sales.core.network.ApiResult
import com.segmiq.sales.core.network.errorOrNull
import com.segmiq.sales.core.network.valueOrNull
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

enum class ShareDirectoryFilter { All, Active, Revoked, Unavailable }

enum class ShareDirectorySort { Recent, Visits, Enquiries, Viewings }

data class MarketingDashboardState(
    val range: MarketingRange = MarketingRange(),
    val loading: Boolean = true,
    val blocked: String? = null,
    val error: ApiError? = null,
    val summary: MarketingSummaryDto? = null,
    val settings: ListingPageSettingsBody? = null,
    val shares: List<ShareLinkDto> = emptyList(),
    val analytics: Map<String, MarketingAnalyticsDto> = emptyMap(),
    val analyticsPartial: Boolean = false,
    val leads: List<AttributedLeadDto> = emptyList(),
)

class MarketingDashboardViewModel(private val repository: MarketingRepository) : ViewModel() {
    val apiHost: String = repository.apiHost
    var state = androidx.compose.runtime.mutableStateOf(MarketingDashboardState())
        private set
    private var job: Job? = null
    private var ticket = 0

    init { refresh() }

    fun setRange(range: MarketingRange) {
        if (!range.valid() || range == state.value.range) return
        state.value = state.value.copy(range = range, summary = null, analytics = emptyMap(), shares = emptyList(), leads = emptyList())
        refresh()
    }

    fun refresh() {
        val generation = ++ticket
        job?.cancel()
        val range = state.value.range
        job = viewModelScope.launch {
            val block = repository.access.readBlock()
            if (block != null) {
                if (generation == ticket) state.value = MarketingDashboardState(range = range, loading = false, blocked = block)
                return@launch
            }
            state.value = state.value.copy(loading = true, error = null, blocked = null)
            val summary = async { repository.summary(range) }
            val shares = async { repository.shares(limit = 8) }
            val leads = async { repository.leads() }
            val settings = async { repository.settings() }
            val shareRows = shares.await().valueOrNull()?.shares.orEmpty()
            val analytics = loadAnalytics(shareRows, range)
            if (generation != ticket) return@launch
            val summaryResult = summary.await()
            state.value = MarketingDashboardState(
                range = range,
                loading = false,
                error = summaryResult.errorOrNull() ?: shares.await().errorOrNull(),
                summary = summaryResult.valueOrNull(),
                settings = settings.await().valueOrNull()?.settings,
                shares = shareRows,
                analytics = analytics.filterValues { it != null }.mapValues { it.value!! },
                analyticsPartial = shareRows.isNotEmpty() && analytics.values.any { it == null },
                leads = leads.await().valueOrNull()?.leads.orEmpty(),
            )
        }
    }

    private suspend fun loadAnalytics(shares: List<ShareLinkDto>, range: MarketingRange): Map<String, MarketingAnalyticsDto?> = coroutineScope {
        shares.map { share ->
            async { share.id to repository.analytics(share.id, range).valueOrNull() }
        }.awaitAll().toMap()
    }
}

data class SharedListingsState(
    val loading: Boolean = true,
    val blocked: String? = null,
    val error: ApiError? = null,
    val filter: ShareDirectoryFilter = ShareDirectoryFilter.All,
    val sort: ShareDirectorySort = ShareDirectorySort.Recent,
    val page: Int = 1,
    val shares: List<ShareLinkDto> = emptyList(),
    val analytics: Map<String, MarketingAnalyticsDto> = emptyMap(),
    val leads: List<AttributedLeadDto> = emptyList(),
    val canLoadMore: Boolean = false,
)

class SharedListingsViewModel(private val repository: MarketingRepository) : ViewModel() {
    val apiHost: String = repository.apiHost
    var state = androidx.compose.runtime.mutableStateOf(SharedListingsState())
        private set
    private var job: Job? = null

    init { refresh() }

    fun filter(filter: ShareDirectoryFilter) {
        state.value = state.value.copy(filter = filter, page = 1, shares = emptyList())
        refresh()
    }

    fun sort(sort: ShareDirectorySort) {
        state.value = state.value.copy(sort = sort)
    }

    fun loadMore() {
        if (!state.value.canLoadMore || state.value.loading) return
        state.value = state.value.copy(page = state.value.page + 1)
        refresh(append = true)
    }

    fun refresh(append: Boolean = false) {
        job?.cancel()
        val snapshot = state.value
        job = viewModelScope.launch {
            val block = repository.access.readBlock()
            if (block != null) {
                state.value = SharedListingsState(loading = false, blocked = block, filter = snapshot.filter, sort = snapshot.sort)
                return@launch
            }
            state.value = snapshot.copy(loading = true, error = null, blocked = null)
            val status = when (snapshot.filter) {
                ShareDirectoryFilter.Active -> "active"
                ShareDirectoryFilter.Revoked -> "revoked"
                else -> null
            }
            val result = repository.shares(page = snapshot.page, limit = 20, status = status)
            val incoming = result.valueOrNull()?.shares.orEmpty()
            val merged = if (append) snapshot.shares + incoming else incoming
            val analytics = loadAnalytics(merged)
            val leads = repository.leads().valueOrNull()?.leads.orEmpty()
            state.value = SharedListingsState(
                loading = false,
                error = result.errorOrNull(),
                filter = snapshot.filter,
                sort = snapshot.sort,
                page = snapshot.page,
                shares = merged,
                analytics = analytics,
                leads = leads,
                canLoadMore = result is ApiResult.Success && incoming.size == 20,
            )
        }
    }

    private suspend fun loadAnalytics(shares: List<ShareLinkDto>): Map<String, MarketingAnalyticsDto> = coroutineScope {
        shares.map { share -> async { share.id to repository.analytics(share.id, MarketingRange()).valueOrNull() } }
            .awaitAll().mapNotNull { (id, row) -> row?.let { id to it } }.toMap()
    }
}

data class PropertyMarketingState(
    val loading: Boolean = true,
    val blocked: String? = null,
    val writeBlocked: String? = null,
    val revokeBlocked: String? = null,
    val error: ApiError? = null,
    val pending: Boolean = false,
    val notice: String? = null,
    val listing: ListingDto? = null,
    val settings: ListingPageSettingsBody? = null,
    val shares: List<ShareLinkDto> = emptyList(),
    val caption: String? = null,
    val analytics: Map<String, MarketingAnalyticsDto> = emptyMap(),
) {
    val defaultLink: ShareLinkDto? get() = shares.firstOrNull { it.campaignLabel.isNullOrBlank() }
    val campaigns: List<ShareLinkDto> get() = shares.filter { !it.campaignLabel.isNullOrBlank() }
}

class PropertyMarketingViewModel(
    private val marketing: MarketingRepository,
    val estate: EstateRepository,
    val listingId: String,
) : ViewModel() {
    val apiHost: String = marketing.apiHost
    val currencyCode: String? = marketing.workspace.currencyCode
    val organisationName: String = marketing.workspace.organisationName
    var state = androidx.compose.runtime.mutableStateOf(PropertyMarketingState())
        private set
    private var job: Job? = null
    private var stickyNotice: String? = null
    private var stickyCaption: String? = null

    init { refresh() }

    fun refresh() {
        job?.cancel()
        job = viewModelScope.launch {
            val read = marketing.access.readBlock()
            if (read != null) {
                state.value = PropertyMarketingState(loading = false, blocked = read)
                return@launch
            }
            state.value = state.value.copy(loading = true, error = null, blocked = null, notice = null)
            val listing = if (estate.access.reason(EstateResource.PROPERTIES) == null) estate.property(listingId).valueOrNull()?.listing else null
            val shares = marketing.shares(listingId = listingId, limit = 40)
            val settings = marketing.settings().valueOrNull()?.settings
            val rows = shares.valueOrNull()?.shares.orEmpty()
            val analytics = coroutineScope {
                rows.map { share ->
                    async { marketing.analytics(share.id, MarketingRange()).valueOrNull()?.let { share.id to it } }
                }.awaitAll().filterNotNull().toMap()
            }
            state.value = PropertyMarketingState(
                loading = false,
                writeBlocked = marketing.access.generateBlock(),
                revokeBlocked = marketing.access.writeBlock(),
                error = shares.errorOrNull(),
                notice = stickyNotice,
                listing = listing,
                settings = settings,
                shares = rows,
                caption = stickyCaption,
                analytics = analytics,
            )
        }
    }

    fun generate(campaignLabel: String? = null) {
        if (state.value.pending) return
        viewModelScope.launch {
            state.value = state.value.copy(pending = true, notice = null, error = null)
            when (val result = marketing.generate(listingId, campaignLabel)) {
                is ApiResult.Failure -> state.value = state.value.copy(pending = false, error = result.error)
                is ApiResult.Success -> {
                    val share = result.value.share
                    stickyCaption = result.value.caption ?: stickyCaption
                    stickyNotice = when {
                        share.status == "revoked" -> "This link stays revoked. SegmiQ did not create a replacement."
                        result.value.reused -> "Your existing link was opened. A second default link was not created."
                        campaignLabel.isNullOrBlank() -> "Your personal marketing link is ready."
                        else -> "The campaign link is ready."
                    }
                    state.value = state.value.copy(pending = false)
                    refresh()
                }
            }
        }
    }

    fun revoke(shareId: String, reason: String) {
        if (state.value.pending) return
        viewModelScope.launch {
            state.value = state.value.copy(pending = true, notice = null, error = null)
            when (val result = marketing.revoke(shareId, reason)) {
                is ApiResult.Failure -> state.value = state.value.copy(pending = false, error = result.error)
                is ApiResult.Success -> {
                    stickyNotice = "This marketing link is revoked. Earlier enquiries and analytics remain."
                    state.value = state.value.copy(
                        pending = false,
                        notice = stickyNotice,
                        shares = state.value.shares.map { if (it.id == shareId) it.copy(status = result.value.status.ifBlank { "revoked" }) else it },
                    )
                }
            }
        }
    }
}

enum class AnalyticsTab { Performance, Enquiries }

data class LinkAnalyticsState(
    val loading: Boolean = true,
    val blocked: String? = null,
    val error: ApiError? = null,
    val range: MarketingRange = MarketingRange(),
    val tab: AnalyticsTab = AnalyticsTab.Performance,
    val share: ShareLinkDto? = null,
    val analytics: MarketingAnalyticsDto? = null,
    val leads: List<AttributedLeadDto> = emptyList(),
    val loadedAtLabel: String? = null,
)

class LinkAnalyticsViewModel(
    private val repository: MarketingRepository,
    val shareId: String,
    val apiHost: String = repository.apiHost,
    val zone: java.time.ZoneId = repository.workspace.zone,
    val selfId: String = repository.workspace.scope.salespersonId,
    initial: MarketingRange = MarketingRange(),
    initialTab: AnalyticsTab = AnalyticsTab.Performance,
) : ViewModel() {
    var state = androidx.compose.runtime.mutableStateOf(LinkAnalyticsState(range = initial, tab = initialTab))
        private set
    private var job: Job? = null
    private var ticket = 0

    init { refresh() }

    fun setRange(range: MarketingRange) {
        if (!range.valid()) return
        state.value = state.value.copy(range = range, analytics = null, leads = emptyList())
        refresh()
    }

    fun tab(tab: AnalyticsTab) { state.value = state.value.copy(tab = tab) }

    fun refresh() {
        val generation = ++ticket
        job?.cancel()
        val range = state.value.range
        val tab = state.value.tab
        job = viewModelScope.launch {
            val block = repository.access.readBlock()
            if (block != null) {
                if (generation == ticket) state.value = LinkAnalyticsState(loading = false, blocked = block, range = range, tab = tab)
                return@launch
            }
            state.value = state.value.copy(loading = true, error = null, blocked = null)
            val share = repository.share(shareId)
            val analytics = repository.analytics(shareId, range)
            val leads = repository.leads(shareId)
            if (generation != ticket) return@launch
            state.value = LinkAnalyticsState(
                loading = false,
                error = share.errorOrNull() ?: analytics.errorOrNull() ?: leads.errorOrNull(),
                range = range,
                tab = tab,
                share = share.valueOrNull()?.share,
                analytics = analytics.valueOrNull(),
                leads = leads.valueOrNull()?.leads.orEmpty(),
                loadedAtLabel = "Loaded for this period. The response did not include an aggregation time.",
            )
        }
    }
}
