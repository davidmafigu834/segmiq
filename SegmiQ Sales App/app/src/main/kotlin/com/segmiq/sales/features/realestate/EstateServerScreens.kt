package com.segmiq.sales.features.realestate

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.foundation.clickable
import androidx.compose.foundation.pager.PagerState
import com.segmiq.sales.ui.theme.Lime
import com.segmiq.sales.ui.theme.WarmWhite
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.design.*
import com.segmiq.sales.core.network.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.LocalDate

const val ESTATE_SERVER_ROUTE = "live/estate/{resource}/{id}?buyer={buyer}"
fun estateServerRoute(link: EstateLink): String = link.sharedRoute ?: "live/estate/${link.resource.name}/${Uri.encode(link.id ?: "_directory")}" +
    (link.buyerContext?.let { "?buyer=${Uri.encode(it)}" } ?: "")
fun estateResource(module: com.segmiq.sales.core.bootstrap.LiveModule): EstateResource? =
    EstateResource.entries.firstOrNull { it.module == module && it != EstateResource.COMPLIANCE }

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun EstateServerScreen(vm: EstateServerViewModel, marketing: MarketingRepository? = null, go: (String) -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    val transactionLookup by vm.transactionLookup.collectAsStateWithLifecycle()
    var query by rememberSaveable { mutableStateOf("") }
    var review by remember { mutableStateOf<String?>(null) }
    var reason by rememberSaveable { mutableStateOf("") }
    var offerReview by remember { mutableStateOf<String?>(null) }
    var offerAmount by rememberSaveable { mutableStateOf("") }
    var noteReview by remember { mutableStateOf(false) }
    var outcome by rememberSaveable { mutableStateOf("interested") }
    var pickDate by remember { mutableStateOf(false) }
    var editRequirements by rememberSaveable { mutableStateOf(false) }
    var booking by rememberSaveable { mutableStateOf(false) }
    var listingForm by rememberSaveable { mutableStateOf(false) }
    var introForm by rememberSaveable { mutableStateOf(false) }
    var offerForm by rememberSaveable { mutableStateOf(false) }
    val access = vm.repository.access
    val blocked = access.reason(vm.target.resource)
    val page = s.page
    val created by vm.createdRecord.collectAsStateWithLifecycle()
    val context = LocalContext.current
    LaunchedEffect(created) {
        val link = created ?: return@LaunchedEffect
        vm.clearCreated()
        listingForm = false; introForm = false; offerForm = false
        go(estateServerRoute(link))
    }
    val fontScale = LocalDensity.current.fontScale.coerceAtLeast(1f)
    var buyerMatches by remember { mutableStateOf<ListingMatchesDto?>(null) }
    var matchesLoading by remember { mutableStateOf(false) }
    val matchListingId = page?.listing?.id
    LaunchedEffect(matchListingId) {
        buyerMatches = null
        if (matchListingId == null || access.reason(EstateResource.PROPERTIES) != null || access.reason(EstateResource.BUYERS) != null) return@LaunchedEffect
        matchesLoading = true
        buyerMatches = try {
            (vm.repository.listingMatches(matchListingId) as? ApiResult.Success)?.value
        } catch (_: IllegalArgumentException) { null }
        matchesLoading = false
    }
    val canSearch = vm.target.id == null && vm.target.buyerContext == null &&
        vm.target.resource in setOf(EstateResource.PROPERTIES, EstateResource.BUYERS, EstateResource.OFFERS, EstateResource.TRANSACTIONS)
    val propertyFocus = vm.target.id != null && vm.target.resource == EstateResource.PROPERTIES && blocked == null
    Column(Modifier.fillMaxSize()) {
    LazyColumn(Modifier.weight(1f).then(Modifier.testTag("estate-server-list")),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = if (propertyFocus) 108.dp else 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            val heading = page?.heading ?: vm.target.resource.label
            val summary = page?.summary?.let { if (vm.target.id != null && vm.target.resource in setOf(EstateResource.TRANSACTIONS, EstateResource.INTRODUCTIONS)) estateDisplayLabel(it) else it }
                ?: "Your authorised SegmiQ workspace"
            if (propertyFocus && page?.listing != null) {
                Text("Property details", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
            } else if (page?.buyer != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    SegmiqAvatar(heading)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(heading, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
                        if (summary.isNotBlank()) EstateStatusBadge(if (summary == "purchase") "Buy" else if (summary == "rental") "Rent" else summary)
                    }
                    page.dialPhone?.let { phone ->
                        FilledTonalIconButton({
                            runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone)))) }
                        }) { Icon(Icons.Rounded.Call, "Call") }
                    }
                }
            } else EstatePageHeader(heading, summary)
        }
        if (blocked != null) {
            item { EstateGateNotice("Mobile release verification required", blocked) }
            return@LazyColumn
        }
        if (vm.target.id != null && vm.target.resource == EstateResource.VIEWINGS) {
            item { TextButton({ go("live/recorder") }) { Text("Record meeting") } }
        }
        if (vm.target.resource == EstateResource.CALENDAR) {
            item {
                SegmiqWeekStrip(vm.date, if (page?.cards?.isNotEmpty() == true) setOf(vm.date) else emptySet(), { vm.selectDate(it) }, knownDates = emptySet())
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    IconButton({ vm.selectDate(vm.date.minusWeeks(1)) }) { Icon(Icons.Rounded.ChevronLeft, "Previous week") }
                    OutlinedButton({ vm.selectDate(LocalDate.now(vm.repository.workspace.zone)) }) { Text("Today") }
                    IconButton({ pickDate = true }) { Icon(Icons.Rounded.CalendarMonth, "Choose date") }
                    IconButton({ vm.selectDate(vm.date.plusWeeks(1)) }) { Icon(Icons.Rounded.ChevronRight, "Next week") }
                    OutlinedButton({ go(ROUTE_SCHEDULE_VIEWING) }) { Text("Schedule viewing") }
                }
            }
        } else if (vm.target.resource == EstateResource.INTRODUCTIONS && vm.target.id == null) {
            item { FilterChips(listOf("All", "Received", "Sent"), query.ifBlank { "All" }, {
                query = if (it == "All") "" else it
                vm.search(query)
            }) }
        } else if (canSearch) {
            item {
                var filtersOpen by rememberSaveable { mutableStateOf(false) }
                var statusLabel by rememberSaveable { mutableStateOf("All") }
                Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SegmiqSearchField(query, { query = it }, "Search ${vm.target.resource.label.lowercase()}", onSubmit = { vm.search(query) })
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (vm.target.resource == EstateResource.PROPERTIES) {
                            FilledTonalButton({ filtersOpen = true }) {
                                Icon(Icons.Rounded.Tune, null, Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Filters")
                            }
                        }
                        Spacer(Modifier.weight(1f))
                        TextButton({ vm.search(query) }, enabled = !s.loading) { Text("Search") }
                        IconButton({ vm.load() }, enabled = !s.loading && !s.pending) { Icon(Icons.Rounded.Refresh, "Refresh") }
                    }
                }
                if (vm.target.resource == EstateResource.PROPERTIES) {
                    val statuses = listOf("All", "Available", "Reserved", "Under offer", "Sold", "Let")
                    FilterChips(statuses, statusLabel) { option ->
                        statusLabel = option
                        vm.search(query, when (option) {
                            "Available" -> "available"
                            "Reserved" -> "reserved"
                            "Under offer" -> "under_offer"
                            "Sold" -> "sold"
                            "Let" -> "let"
                            else -> null
                        })
                    }
                    if (filtersOpen) {
                        ModalBottomSheet(onDismissRequest = { filtersOpen = false }) {
                            Column(Modifier.padding(20.dp).navigationBarsPadding(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("Listing status", style = MaterialTheme.typography.titleLarge)
                                statuses.forEach { option ->
                                    TextButton({
                                        statusLabel = option
                                        filtersOpen = false
                                        vm.search(query, when (option) {
                                            "Available" -> "available"; "Reserved" -> "reserved"; "Under offer" -> "under_offer"
                                            "Sold" -> "sold"; "Let" -> "let"; else -> null
                                        })
                                    }) { Text(option) }
                                }
                            }
                        }
                    }
                }
            }
        }
        if (!canSearch) item {
            TextButton({ vm.load() }, enabled = !s.loading && !s.pending) {
                Icon(Icons.Rounded.Refresh, null); Spacer(Modifier.width(8.dp)); Text("Refresh")
            }
        }
        if (s.loading) item { SegmiqSkeleton(if (vm.target.id == null) 3 else 2) }
        s.error?.let { error ->
            item {
                EstateGateNotice(when (error.kind) {
                    ErrorKind.FORBIDDEN -> "Access unavailable"
                    ErrorKind.SESSION_ENDED -> "Session expired"
                    ErrorKind.CONFLICT, ErrorKind.STALE -> "Record changed · refresh required"
                    ErrorKind.OFFLINE, ErrorKind.TIMEOUT -> "Connection unavailable"
                    else -> "Couldn't load this workspace"
                }, error.screenMessage())
                TextButton({ vm.load() }, enabled = !s.pending) { Text("Retry") }
            }
        }
        if (s.pending) item { Text("Waiting for SegmiQ confirmation…"); LinearProgressIndicator(Modifier.fillMaxWidth()) }
        if (s.saved) item { SegmiqLabel("LAST CHANGE CONFIRMED BY SEGMIQ") }
        page?.let { p ->
            if (p.bounded) item { SegmiqLabel("PARTIAL RESULTS · SOME RECORDS MAY NOT BE SHOWN") }
            p.listing?.let { l ->
                item {
                    var fullscreen by remember { mutableStateOf(false) }
                    val pager = rememberPagerState { l.images.size.coerceAtLeast(1) }
                    val currencyMissing = vm.repository.workspace.currencyCode.isNullOrBlank() && l.price != null
                    ForestPanel {
                        val stacked = useStackedPropertyHero()
                        if (stacked) {
                            PropertyHeroPhoto(vm, l, pager, access, fontScale) { if (l.images.isNotEmpty() && access.imageHost() != null) fullscreen = true }
                            PropertyHeroFacts(l, vm, currencyMissing, context)
                        } else {
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                PropertyHeroPhoto(vm, l, pager, access, fontScale, Modifier.weight(0.42f).height(168.dp)) {
                                    if (l.images.isNotEmpty() && access.imageHost() != null) fullscreen = true
                                }
                                Column(Modifier.weight(0.58f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    PropertyHeroFacts(l, vm, currencyMissing, context)
                                }
                            }
                        }
                        if (l.images.size > 1) Text("${pager.currentPage + 1} / ${l.images.size}", style = MaterialTheme.typography.labelMedium)
                        if (l.legacyImagesGated) Text("Some older photos are not available yet.", style = MaterialTheme.typography.labelSmall, color = WarmWhite.copy(alpha = 0.75f))
                    }
                    l.description?.takeIf { it.isNotBlank() }?.let {
                        Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurface)
                    }
                    if (fullscreen) androidx.compose.ui.window.Dialog(onDismissRequest = { fullscreen = false },
                        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)) {
                        Surface(Modifier.fillMaxSize(), color = Color.Black) {
                            Column {
                                TextButton({ fullscreen = false }) { Text("Close") }
                                HorizontalPager(rememberPagerState(pager.currentPage) { l.images.size.coerceAtLeast(1) }, Modifier.weight(1f)) { index ->
                                    EstatePrivatePhoto(vm.repository, l, index, Modifier.fillMaxSize())
                                }
                            }
                        }
                    }
                }
            }
            if (p.facts.isNotEmpty() && !(propertyFocus && p.listing != null)) item {
                if (p.listing != null || p.buyer != null) EstateFactRows(p.facts)
                else SegmiqCard { EstateFactRows(p.facts) }
            }
            p.dialPhone?.let { phone ->
                item {
                    OutlinedButton({
                        runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone)))) }
                    }, Modifier.fillMaxWidth()) { Icon(Icons.Rounded.Call, null); Spacer(Modifier.width(8.dp)); Text("Call") }
                }
            }
            if (p.milestones.isNotEmpty()) item {
                SegmiqCard {
                    Text("Transaction milestones", style = MaterialTheme.typography.titleLarge)
                    p.milestones.forEach {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Icon(if (it.status == "done") Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked, null)
                            Column { Text(it.label, style = MaterialTheme.typography.titleMedium); EstateStatusBadge(it.status)
                                it.notes?.let { note -> Text(note) } }
                        }
                    }
                    Text("Progression remains subject to server validation.", style = MaterialTheme.typography.bodyMedium)
                }
            }
            items(p.paragraphs.filter { paragraph -> !(propertyFocus && paragraph == p.listing?.description) }) { Text(it, style = MaterialTheme.typography.bodyMedium) }
            items(p.cards, key = { it.key }) { card ->
                Surface(onClick = { if (card.opensRecord) go(estateServerRoute(card.link)) }, enabled = card.opensRecord,
                    shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface) {
                    if (card.listing != null) {
                        val listing = card.listing
                        Column {
                            Box {
                                EstatePrivatePhoto(vm.repository, listing, listing.images.indexOfFirst { it.cover }.coerceAtLeast(0),
                                    Modifier.fillMaxWidth().height(if (listing.images.isEmpty() || access.imageHost() == null) (132 * fontScale).dp else 176.dp))
                                Box(Modifier.matchParentSize().background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.45f)))))
                            }
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(card.subtitle, style = MaterialTheme.typography.titleLarge)
                                Text(card.title, style = MaterialTheme.typography.titleMedium)
                                listing.suburb?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                                card.status?.let { EstateStatusBadge(it) }
                                if (marketing != null && vm.target.resource == EstateResource.PROPERTIES &&
                                    marketing.access.readBlock() == null &&
                                    listingMarketability(listing.approval_status, listing.status) == ListingMarketability.Eligible) {
                                    IconButton({ go(marketingPropertyRoute(listing.id)) }, Modifier.size(36.dp)) {
                                        Icon(Icons.Rounded.Campaign, "Market this property", tint = Lime, modifier = Modifier.size(18.dp))
                                    }
                                }
                                FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    listing.bedrooms?.let { EstateAttribute(Icons.Rounded.Bed, "$it beds") }
                                    listing.bathrooms?.let { EstateAttribute(Icons.Rounded.Bathtub, "$it baths") }
                                    listing.size_sqm?.let { EstateAttribute(Icons.Rounded.SquareFoot, "${it.toPlainString()} m²") }
                                }
                            }
                        }
                    } else {
                        Column(Modifier.padding(14.dp)) { EstateRecordIdentity(card) }
                    }
                }
            }
            p.links.forEach { (label, link) ->
                if (access.reason(link.resource) == null) item {
                    EstateContextRow(label, "Open") { go(estateServerRoute(link)) }
                }
            }
            if (p.cards.isEmpty() && vm.target.id == null && !s.loading && s.error == null) item {
                SegmiqEmptyState("No ${vm.target.resource.label.lowercase()}",
                    "No records were returned for this request. Change your search or refresh.")
            }
            if (p.hasNext) item { SegmiqPrimaryButton("Load more", { vm.nextPage() }, enabled = !s.loading) }
            p.buyer?.let {
                item {
                    if (access.reason(EstateResource.BUYERS, write = true) == null)
                        OutlinedButton({ editRequirements = true }, enabled = !s.pending) { Text("Edit requirements") }
                    else Text(access.availabilityMessage(EstateResource.BUYERS, write = true) ?: "Requirements editing is not available.", style = MaterialTheme.typography.bodyMedium)
                    if (access.reason(EstateResource.INTRODUCTIONS, write = true) == null && access.reason(EstateResource.PROPERTIES) == null)
                        OutlinedButton({ introForm = true }, enabled = !s.pending) { Text("Request introduction") }
                    else Text(access.availabilityMessage(EstateResource.INTRODUCTIONS, write = true) ?: "Introduction requests are not available.", style = MaterialTheme.typography.bodyMedium)
                    if (it.contact_id == null) Text("This buyer search has no contact id, so an offer cannot be created.")
                    else if (access.reason(EstateResource.OFFERS, write = true) == null && access.reason(EstateResource.PROPERTIES) == null)
                        OutlinedButton({ offerForm = true }, enabled = !s.pending) { Text("Create offer") }
                    else Text(access.availabilityMessage(EstateResource.OFFERS, write = true) ?: "Offer creation is not available.", style = MaterialTheme.typography.bodyMedium)
                }
            }
            p.listing?.let { listing ->
                item {
                    if (listing.permittedActions.edit && access.reason(EstateResource.PROPERTIES, write = true) == null)
                        OutlinedButton({ listingForm = true }, enabled = !s.pending) { Text("Edit property") }
                    else if (!listing.permittedActions.edit) Text("This listing is not editable for your account.", style = MaterialTheme.typography.bodyMedium)
                    else Text(access.availabilityMessage(EstateResource.PROPERTIES, write = true) ?: "You don't have permission to edit this listing.", style = MaterialTheme.typography.bodyMedium)
                    OutlinedButton({ go("live/estate/photos/${listing.id}") }, enabled = !s.pending) { Text("Photographs") }
                    if (marketing != null) MarketThisPropertyModule(marketing, listing, go)
                    MatchedBuyersSection(buyerMatches, matchesLoading,
                        { go(estateServerRoute(EstateLink(EstateResource.BUYERS, it))) },
                        { introForm = true })
                    if (propertyFocus) ComplianceDocumentsCard(access.availabilityMessage(EstateResource.COMPLIANCE, write = false))
                    if (access.reason(EstateResource.OFFERS, write = true) == null && access.reason(EstateResource.BUYERS) == null)
                        OutlinedButton({ offerForm = true }, enabled = !s.pending) { Text("Create offer") }
                }
            }
            if (vm.target.id == null && vm.target.resource == EstateResource.PROPERTIES) item {
                if (access.reason(EstateResource.PROPERTIES, write = true) == null)
                    OutlinedButton({ listingForm = true }, enabled = !s.pending) { Text("New property") }
                else Text(access.availabilityMessage(EstateResource.PROPERTIES, write = true) ?: "New properties are not enabled for this Android release.", style = MaterialTheme.typography.bodyMedium)
            }
            if ((p.listing != null || p.buyer != null) && p.viewing == null && !propertyFocus) item {
                if (access.reason(EstateResource.VIEWINGS, write = true) == null &&
                    access.reason(EstateResource.PROPERTIES) == null && access.reason(EstateResource.BUYERS) == null)
                    SegmiqPrimaryButton("Schedule viewing", { booking = true }, enabled = !s.pending)
                else {
                    Text(access.availabilityMessage(EstateResource.VIEWINGS, write = true) ?: "Viewing scheduling is not enabled for this Android release.", style = MaterialTheme.typography.bodyMedium)
                    val listingId = p.listing?.id
                    val searchId = p.buyer?.id
                    OutlinedButton({
                        go(buildString {
                            append(ROUTE_SCHEDULE_VIEWING)
                            if (listingId != null || searchId != null) append("?")
                            if (listingId != null) append("listingId=$listingId")
                            if (searchId != null) append(if (listingId != null) "&searchId=$searchId" else "searchId=$searchId")
                        })
                    }) { Text("Review viewing form") }
                }
            }
            if (propertyFocus && p.viewing == null && (
                    access.reason(EstateResource.VIEWINGS, write = true) != null ||
                    access.reason(EstateResource.PROPERTIES) != null || access.reason(EstateResource.BUYERS) != null)) item {
                Text(access.availabilityMessage(EstateResource.VIEWINGS, write = true) ?: "Viewing scheduling is not enabled for this Android release.", style = MaterialTheme.typography.bodyMedium)
                val listingId = p.listing?.id
                OutlinedButton({
                    go(ROUTE_SCHEDULE_VIEWING + (listingId?.let { "?listingId=$it" } ?: ""))
                }) { Text("Review viewing form") }
            }
            p.offer?.let { offer ->
                if (offer.status == "accepted") item {
                    if (access.reason(EstateResource.TRANSACTIONS) == null) {
                        OutlinedButton(vm::findLinkedTransactions, enabled = !transactionLookup.loading) { Text("Find linked transaction") }
                        transactionLookup.records.forEach { transaction ->
                            EstateContextRow(transaction.propertyLabel, transaction.statusLabel) {
                                go(estateServerRoute(EstateLink(EstateResource.TRANSACTIONS, transaction.id)))
                            }
                        }
                        if (transactionLookup.checked && transactionLookup.records.isEmpty())
                            Text("No linked transaction in the returned records. This bounded feed cannot prove that none exists. Continue in your authorised web workspace.")
                        transactionLookup.error?.let { Text(it.message) }
                    } else Text("Transaction discovery awaits verified read acceptance. No transaction is created here.")
                }
                if (access.reason(EstateResource.OFFERS, write = true) == null) {
                    offer.permittedActions.filter { it in setOf("submit", "counter", "accept", "reject", "withdraw", "note") }.forEach { action ->
                        item { OutlinedButton({ reason = ""; offerAmount = ""; offerReview = action }, enabled = !s.pending) {
                            Text(offerActionLabel(action))
                        } }
                    }
                }
            }
            p.transaction?.let { transaction ->
                if (access.reason(EstateResource.TRANSACTIONS, write = true) == null && "update_notes" in transaction.permittedActions)
                    item { OutlinedButton({ reason = transaction.notes.orEmpty(); noteReview = true }, enabled = !s.pending) { Text("Edit transaction note") } }
            }
            p.viewing?.let { viewing ->
                if (access.reason(EstateResource.VIEWINGS, write = true) == null && viewing.access == "full" &&
                    "reschedule_viewing" in viewing.permittedActions) item {
                    OutlinedButton({ booking = true }, enabled = !s.pending) { Text("Reschedule viewing") }
                }
                if (access.reason(EstateResource.VIEWINGS, write = true) == null && viewing.access == "full" &&
                    "viewing_outcome" in viewing.permittedActions) item {
                    OutlinedButton({ reason = ""; review = "viewing" }, enabled = !s.pending) { Text("Review viewing outcome") }
                }
            }
            p.introduction?.let { intro ->
                if (access.reason(EstateResource.INTRODUCTIONS, write = true) == null && !intro.ownRequest && intro.status == "requested") {
                    if (intro.canApprove) item { SegmiqPrimaryButton("Review approval", { review = "accepted" }, enabled = !s.pending) }
                    if (intro.canDecline) item { OutlinedButton({ review = "declined" }, enabled = !s.pending) { Text("Review decline") } }
                }
            }
        }
    }
    val canBookProperty = propertyFocus && page?.listing != null && page.viewing == null &&
        access.reason(EstateResource.VIEWINGS, write = true) == null &&
        access.reason(EstateResource.PROPERTIES) == null && access.reason(EstateResource.BUYERS) == null
    if (canBookProperty) SegmiqStickyActionBar {
        SegmiqPrimaryButton("Schedule viewing", { booking = true }, Modifier.weight(1f), !s.pending)
    }
    }
    if (editRequirements && s.page?.buyer != null) EstateLiveRequirementsSheet(vm) { editRequirements = false }
    if (booking) EstateLiveBookingSheet(vm, { booking = false }, go)
    if (listingForm) {
        Box(Modifier.testTag("listing-form-open"))
        EstateListingSheet(vm) { listingForm = false }
    }
    if (introForm) EstateIntroductionSheet(vm) { introForm = false }
    if (offerForm) EstateOfferSheet(vm) { offerForm = false }
    review?.let { decision ->
        AlertDialog(onDismissRequest = { if (!s.pending) review = null },
            title = { Text(if (decision == "viewing") "Save viewing outcome?" else if (decision == "accepted") "Approve introduction?" else "Decline introduction?") },
            text = { Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("SegmiQ rechecks your permissions and the current state. No customer WhatsApp is requested.")
                if (decision == "viewing") SegmiqChoiceChips(VIEWING_OUTCOMES.map { it to viewingOutcomeLabel(it) }, outcome) { outcome = it }
                OutlinedTextField(reason, { reason = it.take(500) }, label = { Text("Reason ${if (decision == "declined") "(required)" else "(optional)"}") })
            } },
            confirmButton = { TextButton({
                if (decision == "viewing") vm.completeViewing(outcome, reason) else vm.reviewIntroduction(decision, reason)
                review = null
            }, enabled = !s.pending && (decision != "declined" || reason.isNotBlank())) { Text("Confirm") } },
            dismissButton = { TextButton({ review = null }) { Text("Cancel") } })
    }
    if (pickDate) {
        val dateState = rememberDatePickerState(initialSelectedDateMillis = vm.date.toEpochDay() * 86_400_000L)
        DatePickerDialog(onDismissRequest = { pickDate = false },
            confirmButton = { TextButton({
                dateState.selectedDateMillis?.let { vm.selectDate(LocalDate.ofEpochDay(it / 86_400_000L)) }
                pickDate = false
            }) { Text("Select date") } },
            dismissButton = { TextButton({ pickDate = false }) { Text("Cancel") } }) { DatePicker(dateState) }
    }
    offerReview?.let { action ->
        OfferConfirmation(action, offerAmount, { offerAmount = it }, reason, { reason = it }, s.pending,
            cancel = { offerReview = null },
            confirm = { vm.offerAction(action, offerAmount.toBigDecimalOrNull(), reason); offerReview = null })
    }
    if (noteReview) AlertDialog(onDismissRequest = { noteReview = false },
        title = { Text("Save transaction note?") },
        text = { OutlinedTextField(reason, { reason = it.take(5000) }, label = { Text("Notes · maximum 5000 characters") }) },
        confirmButton = { TextButton({ vm.transactionNote(reason); noteReview = false }, enabled = !s.pending) { Text("Save with SegmiQ") } },
        dismissButton = { TextButton({ noteReview = false }) { Text("Cancel") } })
}

@Composable
private fun OfferConfirmation(action: String, amount: String, setAmount: (String) -> Unit, note: String,
    setNote: (String) -> Unit, pending: Boolean, cancel: () -> Unit, confirm: () -> Unit) {
    val validAmount = amount.toBigDecimalOrNull()?.signum() == 1
    AlertDialog(onDismissRequest = cancel, title = { Text("Confirm " + action.replace('_', ' ') + "?") },
        text = { Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("SegmiQ must confirm the decision before it changes. Acceptance can reserve the property and start a transaction. No separate notification request is sent.")
            if (action == "counter") OutlinedTextField(amount, { setAmount(it.take(30)) }, label = { Text("Counter amount") }, singleLine = true)
            OutlinedTextField(note, { setNote(it.take(2000)) }, label = { Text("Note / reason") })
        } },
        confirmButton = { TextButton(confirm, enabled = !pending && (action != "counter" || validAmount)) { Text("Confirm with SegmiQ") } },
        dismissButton = { TextButton(cancel, enabled = !pending) { Text("Cancel") } })
}

/** Neutral placeholder until BOTH release and private bucket/host acceptance exist. */
@Composable
private fun PropertyHeroPhoto(
    vm: EstateServerViewModel, listing: ListingDto, pager: PagerState, access: EstateAccess, fontScale: Float,
    modifier: Modifier = Modifier, onOpen: () -> Unit,
) {
    val height = if (listing.images.isEmpty() || access.imageHost() == null) (148 * fontScale).dp else 168.dp
    Box(modifier.clip(RoundedCornerShape(16.dp)).height(height).clickable(onClick = onOpen)) {
        HorizontalPager(pager, Modifier.fillMaxSize()) { index ->
            EstatePrivatePhoto(vm.repository, listing, index, Modifier.fillMaxSize())
        }
        if (listing.images.isNotEmpty()) {
            Surface(Modifier.align(Alignment.BottomEnd).padding(8.dp), color = Color.Black.copy(alpha = 0.55f), shape = RoundedCornerShape(8.dp)) {
                Text("${listing.images.size}", Modifier.padding(horizontal = 8.dp, vertical = 4.dp), color = Color.White, style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}

@Composable
private fun PropertyHeroFacts(listing: ListingDto, vm: EstateServerViewModel, currencyMissing: Boolean, context: android.content.Context) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(listing.address ?: "Property", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, color = WarmWhite, maxLines = 3, overflow = TextOverflow.Ellipsis)
        IconButton({
            val text = listOfNotNull(listing.address, listing.suburb).joinToString(", ")
            runCatching {
                context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Share address"))
            }
        }, Modifier.size(36.dp)) { Icon(Icons.Rounded.Share, "Share address", tint = Lime, modifier = Modifier.size(18.dp)) }
    }
    listing.suburb?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = WarmWhite.copy(alpha = 0.72f)) }
    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        listing.status?.let { EstateStatusBadge(it) }
        listing.approval_status?.let { EstateStatusBadge(it) }
        listing.transaction_type?.let { Text(transactionTypeLabel(it), style = MaterialTheme.typography.labelLarge, color = WarmWhite) }
        listing.property_category?.let { Text(listingCategoryLabel(it), style = MaterialTheme.typography.labelLarge, color = WarmWhite.copy(alpha = 0.8f)) }
    }
    PropertyPriceLine(money(listing.price, vm.repository.workspace.currencyCode), currencyMissing)
    FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        listing.bedrooms?.let { PropertyAttribute(Icons.Rounded.Bed, "Bedrooms", "$it", true) }
        listing.bathrooms?.let { PropertyAttribute(Icons.Rounded.Bathtub, "Bathrooms", "$it", true) }
        listing.size_sqm?.let { PropertyAttribute(Icons.Rounded.SquareFoot, "Size", "${it.toPlainString()} m²", true) }
    }
}

/** Neutral placeholder until BOTH release and private bucket/host acceptance exist. */
@Composable
fun EstatePrivatePhoto(repository: EstateRepository, listing: ListingDto, position: Int, modifier: Modifier) {
    var retry by remember(listing.id, position) { mutableIntStateOf(0) }
    val reference = listing.images.getOrNull(position)
    val host = repository.access.imageHost()
    val bitmap by produceState<Bitmap?>(null, repository, listing.id, reference?.index, retry) {
        value = null
        if (reference != null && host != null) {
            val metadata = repository.image(listing.id, reference.index)
            if (metadata is ApiResult.Success) {
                val result = PrivateListingImageClient(host).fetch(metadata.value)
                if (result is ApiResult.Success) value = withContext(Dispatchers.IO) {
                    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    BitmapFactory.decodeByteArray(result.value, 0, result.value.size, bounds)
                    if (bounds.outWidth <= 0 || bounds.outHeight <= 0 ||
                        bounds.outWidth.toLong() * bounds.outHeight > 80_000_000L) null else {
                        var sample = 1
                        while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 1440) sample *= 2
                        BitmapFactory.decodeByteArray(result.value, 0, result.value.size,
                            BitmapFactory.Options().apply { inSampleSize = sample })
                    }
                }
            }
        }
    }
    val photoAlpha by animateFloatAsState(if (bitmap == null) 0f else 1f, tween(260), label = "Private photo reveal")
    Box(modifier.clip(RoundedCornerShape(18.dp)).background(MaterialTheme.colorScheme.surfaceVariant),
        contentAlignment = Alignment.Center) {
        bitmap?.let { image ->
            Image(image.asImageBitmap(), listing.address?.let { "Property at $it" } ?: "Authorised property photograph",
                Modifier.fillMaxSize().graphicsLayer { alpha = photoAlpha }, contentScale = ContentScale.Crop)
            Box(Modifier.matchParentSize().background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .28f)))))
        } ?: Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(Icons.Rounded.Apartment, null, Modifier.size(28.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("No photograph", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            if (reference != null && host != null) TextButton({ retry++ }) { Text("Retry photograph") }
        }
    }
}
