@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class, androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package com.segmiq.sales.features.realestate

import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.segmiq.sales.core.design.SegmiqErrorCard
import com.segmiq.sales.core.design.SegmiqPrimaryButton
import com.segmiq.sales.core.design.SegmiqSearchField
import com.segmiq.sales.core.design.SegmiqSkeleton
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.network.ApiResult
import com.segmiq.sales.ui.theme.Ink
import com.segmiq.sales.ui.theme.Lime

const val ROUTE_MARKETING = "live/marketing"
const val ROUTE_MARKETING_LISTINGS = "live/marketing/listings"
const val ROUTE_MARKETING_PROPERTY = "live/marketing/property/{listingId}"
const val ROUTE_MARKETING_SHARE = "live/marketing/share/{shareId}?preset={preset}&tab={tab}"

fun marketingPropertyRoute(listingId: String) = "live/marketing/property/${Uri.encode(listingId)}"
fun marketingShareRoute(shareId: String, preset: String = "30d", tab: String = "performance") =
    "live/marketing/share/${Uri.encode(shareId)}?preset=$preset&tab=$tab"

@Composable
fun MarketingDashboardScreen(vm: MarketingDashboardViewModel, estate: EstateRepository, go: (String) -> Unit) {
    val state = vm.state.value
    var picking by remember { mutableStateOf(false) }
    LazyColumn(Modifier.fillMaxSize().testTag("marketing-dashboard"), contentPadding = PaddingValues(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        item {
            Text("See how your shared properties are performing.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("Times follow ${estate.workspace.zone.id}. Visit days use the boundary SegmiQ returns.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (state.blocked != null) {
            item { EstateGateNotice("Marketing is not available on this phone yet", state.blocked) }
            return@LazyColumn
        }
        item { MarketingRangeControl(state.range) { vm.setRange(it) } }
        if (state.loading) item { SegmiqSkeleton(4) }
        state.error?.let { error -> item { SegmiqErrorCard(error.screenMessage()) { vm.refresh() } } }
        val summary = state.summary
        val quiet = !state.loading && summary != null && state.shares.isEmpty() && summary.activeLinks == 0 && summary.totals.visits == 0 && summary.totals.enquiries == 0
        if (quiet) {
            item {
                MarketingEmptyState("Your next enquiry could start with a property link.", "Choose an available, approved listing. Nothing is shared until you generate a link.", "Choose a property to market") { picking = true }
            }
        }
        if (summary != null && !quiet) {
            item { MarketingMetricGrid(summary.totals, summary.activeLinks, summaryUnique = true) }
            item {
                MarketingPerformanceChart(combineVisitDays(state.analytics.values.map { it.series }), partial = true)
                Text("The totals above count every link in the period. The chart adds human visits only for the links shown below.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                summary.dayBoundary?.let { Text("Reporting days use $it boundaries.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
            item { MarketingConversionFunnel(summary.totals) }
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("My shared properties", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                    TextButton({ go(ROUTE_MARKETING_LISTINGS) }) { Text("View all") }
                }
                Text("Recently shared. This is not a performance ranking.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (state.shares.isEmpty() && !state.loading) item { Text("No marketing links yet.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(state.shares, key = { it.id }) { share -> SharedListingCard(share, state.analytics[share.id], estate.workspace.currencyCode, vm.apiHost, go) }
            item {
                Text("Activity", style = MaterialTheme.typography.titleMedium)
                if (state.leads.isEmpty()) Text("No attributed enquiries or viewing requests were returned.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            items(state.leads.take(6), key = { "lead-${it.id}" }) { lead ->
                MarketingEnquiryRow(lead, estate.workspace.zone, estate.workspace.scope.salespersonId,
                    { go(marketingShareRoute(lead.shareId, state.range.preset.wire, "enquiries")) },
                    if (lead.operationalOwnerId == estate.workspace.scope.salespersonId) ({ go("live/inbox/${lead.leadId}") }) else null)
            }
            if (summary.byAgent.isNotEmpty()) item {
                Text("Active links by agent", style = MaterialTheme.typography.titleMedium)
                Text("A count of active links. Not a ranking and not a sales result.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                summary.byAgent.forEach { agent -> Text("${agent.agentName ?: "Agent"} · ${agent.links} active links") }
            }
            summary.insights.forEach { insight -> item { Text(insight) } }
        }
    }
    if (picking) PropertyPickerSheet(estate, { picking = false }) { go(marketingPropertyRoute(it)) }
}

@Composable
fun SharedListingsScreen(vm: SharedListingsViewModel, go: (String) -> Unit) {
    val state = vm.state.value
    val visible = remember(state.shares, state.filter, state.sort, state.analytics) {
        val filtered = if (state.filter == ShareDirectoryFilter.Unavailable) state.shares.filter {
            listingMarketability(it.listing?.approvalStatus, it.listing?.status) != ListingMarketability.Eligible
        } else state.shares
        when (state.sort) {
            ShareDirectorySort.Recent -> filtered
            ShareDirectorySort.Visits -> filtered.sortedByDescending { state.analytics[it.id]?.totals?.visits ?: -1 }
            ShareDirectorySort.Enquiries -> filtered.sortedByDescending { state.analytics[it.id]?.totals?.enquiries ?: -1 }
            ShareDirectorySort.Viewings -> filtered.sortedByDescending { state.analytics[it.id]?.totals?.viewingRequests ?: -1 }
        }
    }
    LazyColumn(Modifier.fillMaxSize().testTag("shared-listings"), contentPadding = PaddingValues(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text("Manage the properties you're promoting.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("Card analytics use the past 30 days.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (state.blocked != null) {
            item { EstateGateNotice("Marketing is not available on this phone yet", state.blocked) }
            return@LazyColumn
        }
        item {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(ShareDirectoryFilter.All to "All", ShareDirectoryFilter.Active to "Active", ShareDirectoryFilter.Revoked to "Revoked", ShareDirectoryFilter.Unavailable to "Listing unavailable").forEach { (filter, label) ->
                    FilterChip(state.filter == filter, { vm.filter(filter) }, label = { Text(label) })
                }
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(ShareDirectorySort.Recent to "Recently shared", ShareDirectorySort.Visits to "Most visits", ShareDirectorySort.Enquiries to "Most enquiries", ShareDirectorySort.Viewings to "Most viewing requests").forEach { (sort, label) ->
                    FilterChip(state.sort == sort, { vm.sort(sort) }, label = { Text(label) })
                }
            }
            if (state.sort != ShareDirectorySort.Recent) Text("Sorted within the links loaded here. Links without analytics stay at the end.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (state.loading && state.shares.isEmpty()) item { SegmiqSkeleton(3) }
        state.error?.let { error -> item { SegmiqErrorCard(error.screenMessage()) { vm.refresh() } } }
        if (!state.loading && visible.isEmpty() && state.error == null) item {
            if (state.filter == ShareDirectoryFilter.All) MarketingEmptyState("Your next enquiry could start with a property link.", "You have not shared a property yet.", "Choose a property to market") { go(ROUTE_MARKETING) }
            else Text("No links match this filter.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        items(visible, key = { it.id }) { share -> SharedListingCard(share, state.analytics[share.id], null, vm.apiHost, go) }
        if (state.canLoadMore) item { OutlinedButton(vm::loadMore, enabled = !state.loading) { Text("Load more") } }
    }
}

@Composable
fun PropertyMarketingScreen(vm: PropertyMarketingViewModel, go: (String) -> Unit) {
    val state = vm.state.value
    var shareSheet by remember { mutableStateOf<ShareLinkDto?>(null) }
    var campaignOpen by remember { mutableStateOf(false) }
    var revokeTarget by remember { mutableStateOf<ShareLinkDto?>(null) }
    val listing = state.listing
    val kind = listingMarketability(listing?.approval_status ?: state.defaultLink?.listing?.approvalStatus, listing?.status ?: state.defaultLink?.listing?.status)
    LazyColumn(Modifier.fillMaxSize().testTag("property-marketing"), contentPadding = PaddingValues(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        if (state.blocked != null) {
            item { EstateGateNotice("Marketing is not available on this phone yet", state.blocked) }
            return@LazyColumn
        }
        item {
            if (listing != null && listing.images.isNotEmpty()) {
                EstatePrivatePhoto(vm.estate, listing, listing.images.indexOfFirst { it.cover }.coerceAtLeast(0), Modifier.fillMaxWidth().height(148.dp))
            } else MarketingPhotoFallback(state.defaultLink?.listing?.hasAuthorisedPhoto == true, Modifier.fillMaxWidth().height(120.dp))
            Text(listing?.address ?: state.defaultLink?.listing?.address ?: "Property", style = MaterialTheme.typography.titleLarge, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Text(listing?.suburb ?: state.defaultLink?.listing?.suburb.orEmpty(), color = MaterialTheme.colorScheme.onSurfaceVariant)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                (listing?.status ?: state.defaultLink?.listing?.status)?.let { EstateStatusBadge(it) }
                (listing?.approval_status ?: state.defaultLink?.listing?.approvalStatus)?.let { EstateStatusBadge(it) }
            }
            val price = listing?.price ?: state.defaultLink?.listing?.price
            if (price != null) Text(money(price, vm.currencyCode), style = MaterialTheme.typography.titleMedium, color = Lime)
            Text(state.settings?.publicAgencyName ?: vm.organisationName, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (state.loading) item { SegmiqSkeleton(3) }
        state.error?.let { error -> item { SegmiqErrorCard(error.screenMessage()) { vm.refresh() } } }
        state.notice?.let { item { Text(it, color = Lime) } }
        if (kind != ListingMarketability.Eligible) item { Text(marketabilityMessage(kind, listing?.status ?: state.defaultLink?.listing?.status, listing?.approval_status ?: state.defaultLink?.listing?.approvalStatus)) }
        val link = state.defaultLink
        if (!state.loading && link == null && kind == ListingMarketability.Eligible) item {
            Text("Create your personal marketing link", style = MaterialTheme.typography.titleMedium)
            Text("Share this property and track the enquiries it generates.")
            val reason = state.writeBlocked ?: settingsBlock(state.settings)
            if (reason != null) Text(reason, color = MaterialTheme.colorScheme.onSurfaceVariant)
            SegmiqPrimaryButton("Generate link", { vm.generate() }, Modifier.fillMaxWidth().testTag("marketing-generate"), enabled = !state.pending && reason == null)
        }
        if (link != null) item { PersonalLinkCard(link, state.caption, vm.apiHost, { shareSheet = link }, { go(marketingShareRoute(link.id)) }, if (state.revokeBlocked == null) ({ revokeTarget = link }) else null) }
        if (state.campaigns.isNotEmpty() || (link != null && kind == ListingMarketability.Eligible && state.writeBlocked == null && settingsBlock(state.settings) == null)) {
            item {
                Text("Campaign links", style = MaterialTheme.typography.titleMedium)
                Text("A campaign name records where you intended to share. It does not prove where a visitor arrived from.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (kind == ListingMarketability.Eligible && state.writeBlocked == null && settingsBlock(state.settings) == null && state.campaigns.size < (state.settings?.maxCampaignLinks ?: 8)) {
                    OutlinedButton({ campaignOpen = true }, enabled = !state.pending) { Text("New campaign link") }
                }
            }
            items(state.campaigns, key = { it.id }) { campaignLink ->
                PersonalLinkCard(campaignLink, null, vm.apiHost, { shareSheet = campaignLink }, { go(marketingShareRoute(campaignLink.id)) }, if (state.revokeBlocked == null) ({ revokeTarget = campaignLink }) else null)
                state.analytics[campaignLink.id]?.totals?.let { totals ->
                    Text("${totals.visits} visits · ${totals.enquiries} enquiries · ${totals.viewingRequests} viewing requests · ${totals.whatsappClicks} WhatsApp taps", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            if (state.campaigns.isNotEmpty()) item { Text("Each link keeps its own totals. Visitors are not added up as unique people.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
    }
    shareSheet?.let { sheet -> MarketingShareSheet(sheet, state.caption, vm.apiHost, { shareSheet = null }) { revokeTarget = sheet; shareSheet = null } }
    if (campaignOpen) CampaignSheet({ campaignOpen = false }) { vm.generate(it); campaignOpen = false }
    revokeTarget?.let { target -> RevokeDialog(state.pending, { revokeTarget = null }) { vm.revoke(target.id, it); revokeTarget = null } }
}

@Composable
fun LinkAnalyticsScreen(vm: LinkAnalyticsViewModel, go: (String) -> Unit) {
    val state = vm.state.value
    val context = LocalContext.current
    LazyColumn(Modifier.fillMaxSize().testTag("marketing-analytics"), contentPadding = PaddingValues(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        if (state.blocked != null) {
            item { EstateGateNotice("You can't view these analytics", state.blocked) }
            return@LazyColumn
        }
        item {
            Text(state.share?.listing?.address ?: "Listing analytics", style = MaterialTheme.typography.titleLarge, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Text(state.share?.listing?.suburb.orEmpty(), color = MaterialTheme.colorScheme.onSurfaceVariant)
            state.share?.let { LinkStatusBadge(it.status, it.listing) }
            MarketingRangeControl(state.range) { vm.setRange(it) }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(state.tab == AnalyticsTab.Performance, { vm.tab(AnalyticsTab.Performance) }, label = { Text("Performance") })
                FilterChip(state.tab == AnalyticsTab.Enquiries, { vm.tab(AnalyticsTab.Enquiries) }, label = { Text("Captured enquiries") })
            }
        }
        if (state.loading) item { SegmiqSkeleton(4) }
        state.error?.let { error -> item { SegmiqErrorCard(error.screenMessage()) { vm.refresh() } } }
        val analytics = state.analytics
        if (state.tab == AnalyticsTab.Performance && analytics != null) {
            item { MarketingMetricGrid(analytics.totals) }
            item { MarketingPerformanceChart(analytics.series, partial = false) }
            analytics.dayBoundary?.let { item { Text("Reporting days use $it boundaries.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) } }
            item { MarketingConversionFunnel(analytics.totals) }
            item {
                Text("Traffic sources", style = MaterialTheme.typography.titleMedium, modifier = Modifier.testTag("traffic-sources"))
                Text("This analytics response does not include a source breakdown. Opening the share sheet is not counted as a visit. When SegmiQ can name a leading source, it is written in the notes below.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (analytics.insights.isEmpty()) item { Text("No factual notes were returned for this period.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            analytics.insights.forEach { item { Text(it) } }
            analytics.outcomeNote?.let { item { Text(it) } }
            state.loadedAtLabel?.let { item { Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) } }
            state.share?.takeIf { canOfferShare(it) }?.let { share ->
                item {
                    OutlinedButton({
                        sharePayload(share.publicUrl, null, listOfNotNull(share.listing?.address, share.listing?.suburb).joinToString(", ").ifBlank { null }, vm.apiHost)?.let { context.sharePropertyLink(it) }
                    }, Modifier.testTag("marketing-share")) { Icon(Icons.Rounded.Share, null); Spacer(Modifier.width(8.dp)); Text("Share") }
                }
            }
        }
        if (state.tab == AnalyticsTab.Enquiries) {
            val enquiries = state.leads.filter { it.kind == "enquiry" }
            val viewings = state.leads.filter { it.kind == "viewing_request" }
            item { Text("Enquiries", style = MaterialTheme.typography.titleMedium) }
            if (enquiries.isEmpty()) item { Text("No attributed enquiries for this link.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(enquiries, key = { it.id }) { lead ->
                MarketingEnquiryRow(lead, vm.zone, vm.selfId, { go("live/lead/${lead.leadId}") }, if (lead.operationalOwnerId == vm.selfId) ({ go("live/inbox/${lead.leadId}") }) else null)
            }
            item { Text("Viewing requests", Modifier.testTag("viewing-requests"), style = MaterialTheme.typography.titleMedium) }
            if (viewings.isEmpty()) item { Text("No viewing requests for this link.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(viewings, key = { it.id }) { lead -> MarketingEnquiryRow(lead, vm.zone, vm.selfId, { go("live/lead/${lead.leadId}") }, null) }
        }
    }
}

@Composable
fun MarketThisPropertyModule(marketing: MarketingRepository, listing: ListingDto, go: (String) -> Unit) {
    val kind = listingMarketability(listing.approval_status, listing.status)
    val blocked = marketing.access.readBlock()
    var link by remember(listing.id) { mutableStateOf<ShareLinkDto?>(null) }
    var totals by remember(listing.id) { mutableStateOf<MarketingTotalsDto?>(null) }
    LaunchedEffect(listing.id, blocked) {
        link = null; totals = null
        if (blocked != null) return@LaunchedEffect
        val shares = (marketing.shares(listingId = listing.id, limit = 20) as? ApiResult.Success)?.value?.shares.orEmpty()
        link = shares.firstOrNull { it.campaignLabel.isNullOrBlank() }
        link?.let { personal -> totals = (marketing.analytics(personal.id, MarketingRange()) as? ApiResult.Success)?.value?.totals }
    }
    val context = LocalContext.current
    Surface(Modifier.fillMaxWidth().testTag("market-this-property"), shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Rounded.Campaign, null, tint = Lime)
                Text("Market this property", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                link?.let { LinkStatusBadge(it.status, it.listing) }
            }
            when {
                blocked != null -> Text(blocked, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                kind != ListingMarketability.Eligible -> Text(marketabilityMessage(kind, listing.status, listing.approval_status), style = MaterialTheme.typography.bodySmall)
                link == null -> Text("No personal marketing link yet.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                else -> Text(friendlyShareUrl(link!!.publicUrl), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
            }
            totals?.let { Text("${it.visits} human visits · ${it.enquiries} enquiries · past 30 days", color = Lime, style = MaterialTheme.typography.labelMedium) }
            if (blocked == null) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button({ go(marketingPropertyRoute(listing.id)) }, colors = ButtonDefaults.buttonColors(containerColor = Lime, contentColor = Ink)) {
                    Text(if (link == null) "Create link" else "Open link")
                }
                val current = link
                if (current != null && canOfferShare(current)) {
                    TextButton({
                        sharePayload(current.publicUrl, null, listOfNotNull(listing.address, listing.suburb).joinToString(", "), marketing.apiHost)?.let { context.sharePropertyLink(it) }
                    }) { Text("Share") }
                    TextButton({ go(marketingShareRoute(current.id)) }) { Text("Analytics") }
                }
            }
        }
    }
}

@Composable
internal fun SharedListingCard(share: ShareLinkDto, analytics: MarketingAnalyticsDto?, currency: String?, apiHost: String, go: (String) -> Unit) {
    val context = LocalContext.current
    Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            MarketingPhotoFallback(share.listing?.hasAuthorisedPhoto == true, Modifier.fillMaxWidth().height(96.dp))
            Text(share.listing?.address ?: "Property", style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(share.listing?.suburb.orEmpty(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                share.listing?.status?.let { EstateStatusBadge(it) }
                LinkStatusBadge(share.status, share.listing)
                share.campaignLabel?.let { Text(it, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelMedium) }
            }
            if (share.listing?.price != null && currency != null) Text(money(share.listing.price, currency), color = Lime, fontWeight = FontWeight.SemiBold)
            Text(analytics?.totals?.let { "${it.visits} human visits · ${it.enquiries} enquiries · ${it.viewingRequests} viewing requests" } ?: "Analytics were not returned for this link",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            FlowRow {
                if (canOfferShare(share)) TextButton({
                    sharePayload(share.publicUrl, null, listOfNotNull(share.listing?.address, share.listing?.suburb).joinToString(", ").ifBlank { null }, apiHost)?.let { context.sharePropertyLink(it) }
                }) { Text("Share") }
                TextButton({ go(marketingPropertyRoute(share.listingId)) }) { Text("Open") }
                TextButton({ go(marketingShareRoute(share.id)) }) { Text("Analytics") }
            }
        }
    }
}

@Composable
private fun PersonalLinkCard(link: ShareLinkDto, caption: String?, apiHost: String, onShare: () -> Unit, onAnalytics: () -> Unit, onRevoke: (() -> Unit)? = null) {
    val context = LocalContext.current
    val payload = if (canOfferShare(link)) sharePayload(link.publicUrl, caption, listOfNotNull(link.listing?.address, link.listing?.suburb).joinToString(", ").ifBlank { null }, apiHost) else null
    var copied by remember { mutableStateOf(false) }
    Surface(Modifier.fillMaxWidth().testTag("personal-link"), shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(link.campaignLabel ?: "Personal link", Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                LinkStatusBadge(link.status, link.listing)
            }
            if (payload == null) Text(if (link.status != "active") "This link is revoked. Sharing is turned off. Analytics remain." else "This link cannot be shared because the listing is not available to publish.")
            else {
                Text(friendlyShareUrl(payload.url), maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            FlowRow {
                if (payload != null) {
                    TextButton({ copied = context.copyPropertyLink(payload.url) }, Modifier.testTag("copy-link")) { Text(if (copied) "Copied" else "Copy link") }
                    TextButton(onShare, Modifier.testTag("marketing-share")) { Text("Share") }
                    TextButton({ context.openPublicListing(payload.url, apiHost) }, Modifier.testTag("preview-link")) { Text("Preview") }
                }
                TextButton(onAnalytics) { Text("Analytics") }
                if (onRevoke != null && link.status == "active") TextButton(onRevoke, Modifier.testTag("revoke-link")) { Text("Revoke link") }
            }
        }
    }
}

@Composable
private fun MarketingShareSheet(link: ShareLinkDto, caption: String?, apiHost: String, onDismiss: () -> Unit, onRevoke: () -> Unit) {
    val context = LocalContext.current
    val payload = sharePayload(link.publicUrl, caption, listOfNotNull(link.listing?.address, link.listing?.suburb).joinToString(", ").ifBlank { null }, apiHost)
    ModalBottomSheet(onDismiss, Modifier.testTag("share-sheet")) {
        Column(Modifier.padding(horizontal = 20.dp).verticalScroll(rememberScrollState()).navigationBarsPadding().padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Share this property", style = MaterialTheme.typography.titleLarge)
            Text("You choose the app. SegmiQ does not post for you, and opening this sheet is not an impression.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (payload == null) Text("Sharing is unavailable for this link.")
            else {
                SegmiqPrimaryButton("Share sheet", { context.sharePropertyLink(payload) }, Modifier.fillMaxWidth().testTag("open-sharesheet"))
                if (context.packageManager.getLaunchIntentForPackage("com.whatsapp") != null) OutlinedButton({ context.sharePropertyLinkToWhatsApp(payload) }, Modifier.fillMaxWidth()) { Text("WhatsApp") }
                OutlinedButton({ context.copyPropertyLink(payload.url) }, Modifier.fillMaxWidth()) { Text("Copy link") }
                OutlinedButton({ context.openPublicListing(payload.url, apiHost) }, Modifier.fillMaxWidth()) { Text("Preview public page") }
            }
            if (link.status == "active") TextButton(onRevoke, Modifier.padding(bottom = 24.dp)) { Text("Revoke link") }
        }
    }
}

@Composable
private fun CampaignSheet(onDismiss: () -> Unit, onCreate: (String) -> Unit) {
    var name by remember { mutableStateOf(CAMPAIGN_PRESETS.first()) }
    ModalBottomSheet(onDismiss, Modifier.testTag("campaign-sheet")) {
        Column(Modifier.padding(horizontal = 20.dp).navigationBarsPadding().padding(bottom = 20.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Campaign link", style = MaterialTheme.typography.titleLarge)
            Text("Name the place you plan to share. SegmiQ creates the link.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) { CAMPAIGN_PRESETS.forEach { preset -> FilterChip(name == preset, { name = preset }, label = { Text(preset) }) } }
            OutlinedTextField(name, { name = it.take(40) }, label = { Text("Campaign name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            SegmiqPrimaryButton("Generate", { if (name.isNotBlank()) onCreate(name.trim()) }, Modifier.fillMaxWidth(), name.isNotBlank())
        }
    }
}

@Composable
private fun RevokeDialog(pending: Boolean, onDismiss: () -> Unit, onConfirm: (String) -> Unit) {
    var reason by remember { mutableStateOf("") }
    AlertDialog(onDismissRequest = onDismiss, title = { Text("Revoke this marketing link?") },
        text = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("People will no longer be able to use this marketing link. Existing enquiry records and analytics will remain.")
            OutlinedTextField(reason, { reason = it.take(200) }, label = { Text("Reason (optional)") })
        } },
        confirmButton = { TextButton({ onConfirm(reason) }, enabled = !pending, modifier = Modifier.testTag("confirm-revoke")) { Text("Revoke link") } },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } })
}

@Composable
private fun PropertyPickerSheet(estate: EstateRepository, onDismiss: () -> Unit, onPick: (String) -> Unit) {
    var query by remember { mutableStateOf("") }
    var rows by remember { mutableStateOf<List<ListingDto>>(emptyList()) }
    var message by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(query) {
        val blocked = estate.access.reason(EstateResource.PROPERTIES)
        if (blocked != null) { message = blocked; rows = emptyList(); return@LaunchedEffect }
        when (val result = estate.properties(query)) {
            is ApiResult.Failure -> { message = result.error.screenMessage(); rows = emptyList() }
            is ApiResult.Success -> { message = null; rows = result.value.listings }
        }
    }
    ModalBottomSheet(onDismiss, Modifier.testTag("property-picker")) {
        Column(Modifier.padding(horizontal = 20.dp).navigationBarsPadding().padding(bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Choose a property", style = MaterialTheme.typography.titleLarge)
            SegmiqSearchField(query, { query = it }, "Search properties")
            message?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            rows.take(20).forEach { listing ->
                val kind = listingMarketability(listing.approval_status, listing.status)
                TextButton({ if (kind == ListingMarketability.Eligible) { onDismiss(); onPick(listing.id) } }, enabled = kind == ListingMarketability.Eligible, modifier = Modifier.testTag("pick-${listing.id}")) {
                    Column(Modifier.fillMaxWidth()) {
                        Text(listing.address ?: "Property", maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(if (kind == ListingMarketability.Eligible) listing.suburb.orEmpty() else marketabilityMessage(kind, listing.status, listing.approval_status), style = MaterialTheme.typography.labelSmall, maxLines = 2)
                    }
                }
            }
        }
    }
}

private fun settingsBlock(settings: ListingPageSettingsBody?): String? = when {
    settings == null -> null
    !settings.enabled || !settings.agentsMayGenerate -> "Your agency has switched off new marketing links."
    else -> null
}
