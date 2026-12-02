package com.segmiq.sales.features.realestate

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.segmiq.sales.core.design.*
import com.segmiq.sales.core.estate.*
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EstateListingSheet(vm: EstateServerViewModel, dismiss: () -> Unit) {
    val existing = vm.state.collectAsStateWithLifecycle().value.page?.listing
    val editing = existing != null
    if (vm.repository.access.reason(EstateResource.PROPERTIES, write = true) != null) return
    if (editing && existing.permittedActions.edit != true) return
    var type by rememberSaveable { mutableStateOf(existing?.transaction_type ?: "sale") }
    var address by rememberSaveable { mutableStateOf(existing?.address.orEmpty()) }
    var suburb by rememberSaveable { mutableStateOf(existing?.suburb.orEmpty()) }
    var description by rememberSaveable { mutableStateOf(existing?.description.orEmpty()) }
    var price by rememberSaveable { mutableStateOf(existing?.price?.toPlainString().orEmpty()) }
    var beds by rememberSaveable { mutableStateOf(existing?.bedrooms?.toString().orEmpty()) }
    var baths by rememberSaveable { mutableStateOf(existing?.bathrooms?.toString().orEmpty()) }
    var size by rememberSaveable { mutableStateOf(existing?.size_sqm?.toPlainString().orEmpty()) }
    var category by rememberSaveable { mutableStateOf(existing?.property_category.orEmpty()) }
    var review by rememberSaveable { mutableStateOf(false) }
    var confirmLeave by remember { mutableStateOf(false) }
    val s by vm.state.collectAsStateWithLifecycle()
    val priceOk = price.isBlank() || runCatching { java.math.BigDecimal(price.trim()) }.isSuccess
    val ready = address.isNotBlank() && priceOk && (editing || type in LISTING_TRANSACTION_TYPES)
    val dirty = address != existing?.address.orEmpty() || suburb != existing?.suburb.orEmpty() ||
        description != existing?.description.orEmpty() || price != existing?.price?.toPlainString().orEmpty()
    androidx.compose.ui.window.Dialog(
        onDismissRequest = { if (!s.pending) { if (dirty) confirmLeave = true else dismiss() } },
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false, dismissOnClickOutside = false),
    ) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(if (editing) "Edit property" else "New property", style = MaterialTheme.typography.titleLarge)
            existing?.approval_status?.let { Text(approvalCopy(it), style = MaterialTheme.typography.bodyMedium) }
            Text("SegmiQ confirms the save. A salesperson cannot approve their own listing.", style = MaterialTheme.typography.bodySmall)
            if (!review) {
                if (!editing) SegmiqChoiceChips(LISTING_TRANSACTION_ORDER.map { it to transactionTypeLabel(it) }, type, !s.pending) { type = it }
                else existing.transaction_type?.let { Text(transactionTypeLabel(it), style = MaterialTheme.typography.titleSmall) }
                EstateEntry("Address", address, { address = it.take(500) }, !s.pending)
                EstateEntry("Suburb", suburb, { suburb = it.take(200) }, !s.pending)
                EstateEntry("Price", price, { price = it.take(20) }, !s.pending, if (priceOk) null else "Enter the price as a number.", androidx.compose.ui.text.input.KeyboardType.Decimal)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SegmiqCountStepper("Bedrooms", beds, { beds = it }, !s.pending, Modifier.weight(1f))
                    SegmiqCountStepper("Bathrooms", baths, { baths = it }, !s.pending, Modifier.weight(1f))
                }
                EstateEntry("Size m²", size, { size = it.take(12) }, !s.pending, keyboard = androidx.compose.ui.text.input.KeyboardType.Decimal)
                SegmiqChoiceChips((listOf("" to "No category") + LISTING_CATEGORY_ORDER.map { it to listingCategoryLabel(it) }), category, !s.pending) { category = it }
                EstateEntry("Description", description, { description = it.take(5000) }, !s.pending, multiline = true)
                SegmiqPrimaryButton("Review", { review = true }, Modifier.fillMaxWidth(), ready && !s.pending)
            } else {
                SegmiqReviewLines(listOf(
                    "Address" to address,
                    "Suburb" to suburb.ifBlank { "Not set" },
                    "Price" to price.ifBlank { "Not set" },
                    "Category" to category.ifBlank { "Not set" }.let { if (it == "Not set") it else listingCategoryLabel(it) },
                ))
                SegmiqPrimaryButton(if (s.pending) "Waiting for SegmiQ…" else "Save on SegmiQ", {
                    if (editing) vm.updateListing(address, suburb, description, price, beds, baths, size, category)
                    else vm.createListing(type, address, suburb, description, price, beds, baths, size, category)
                }, Modifier.fillMaxWidth(), ready && !s.pending)
                TextButton({ review = false }, enabled = !s.pending) { Text("Keep editing") }
            }
            s.error?.let { SegmiqErrorCard(it.message) }
            OutlinedButton({ if (dirty) confirmLeave = true else dismiss() }, Modifier.fillMaxWidth(), enabled = !s.pending) { Text("Close") }
        }
        }
    }
    if (confirmLeave) AlertDialog(onDismissRequest = { confirmLeave = false },
        title = { Text("Leave without saving?") },
        text = { Text("The changes on this form have not been sent to SegmiQ.") },
        confirmButton = { TextButton({ confirmLeave = false; dismiss() }) { Text("Leave") } },
        dismissButton = { TextButton({ confirmLeave = false }) { Text("Keep editing") } })
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EstateIntroductionSheet(vm: EstateServerViewModel, dismiss: () -> Unit) {
    val gate = vm.repository.access.availabilityMessage(EstateResource.INTRODUCTIONS, write = true)
    val s by vm.state.collectAsStateWithLifecycle()
    val choices by vm.bookingChoices.collectAsStateWithLifecycle()
    val listing = s.page?.listing
    val buyer = s.page?.buyer
    var property by rememberSaveable { mutableStateOf(listing?.id.orEmpty()) }
    var search by rememberSaveable { mutableStateOf(buyer?.id.orEmpty()) }
    var review by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { if (choices.properties.isEmpty() || choices.buyers.isEmpty()) vm.loadBookingChoices() }
    val ready = runCatching { UUID.fromString(property); UUID.fromString(search) }.isSuccess
    ModalBottomSheet(onDismissRequest = { if (!s.pending) dismiss() }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Request introduction", style = MaterialTheme.typography.titleLarge)
            Text(introductionStatusCopy("requested") + ". The other agent's buyer phone stays hidden unless SegmiQ later discloses it.", style = MaterialTheme.typography.bodySmall)
            listing?.let { Text(it.address ?: "This property", style = MaterialTheme.typography.titleMedium) }
            buyer?.let { Text(it.contact_name ?: "Matching buyer", style = MaterialTheme.typography.bodyMedium) }
            gate?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            if (listing == null) choices.properties.forEach { row ->
                FilterChip(property == row.id, { property = row.id }, label = { Text(row.address ?: "Property") }, enabled = !s.pending)
            }
            if (buyer == null) choices.buyers.forEach { row ->
                FilterChip(search == row.id, { search = row.id }, label = { Text(row.contact_name ?: "Buyer") }, enabled = !s.pending)
            }
            if (!review) SegmiqPrimaryButton("Review request", { review = true }, Modifier.fillMaxWidth(), ready && !s.pending && gate == null)
            else {
                Text("Property and buyer search will be sent. No phone number is included. No WhatsApp message is sent to the customer.")
                SegmiqPrimaryButton(if (s.pending) "Waiting for SegmiQ…" else "Send request", {
                    if (gate == null) vm.requestIntroduction(property, search)
                }, Modifier.fillMaxWidth(), ready && !s.pending && gate == null)
            }
            s.error?.let { SegmiqErrorCard(it.message) }
            OutlinedButton(dismiss, Modifier.fillMaxWidth(), enabled = !s.pending) { Text("Close") }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EstateOfferSheet(vm: EstateServerViewModel, dismiss: () -> Unit) {
    if (vm.repository.access.reason(EstateResource.OFFERS, write = true) != null) return
    val s by vm.state.collectAsStateWithLifecycle()
    val choices by vm.bookingChoices.collectAsStateWithLifecycle()
    val listing = s.page?.listing
    val buyer = s.page?.buyer
    var property by rememberSaveable { mutableStateOf(listing?.id.orEmpty()) }
    var search by rememberSaveable { mutableStateOf(buyer?.id.orEmpty()) }
    var amount by rememberSaveable { mutableStateOf("") }
    var conditions by rememberSaveable { mutableStateOf("") }
    var notes by rememberSaveable { mutableStateOf("") }
    var submit by rememberSaveable { mutableStateOf(false) }
    var review by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { if (listing == null || buyer == null) vm.loadBookingChoices() }
    val selectedBuyer = buyer ?: choices.buyers.firstOrNull { it.id == search }
    val contact = selectedBuyer?.contact_id
    val amountOk = runCatching { java.math.BigDecimal(amount.trim()) }.getOrNull()?.signum() == 1
    val ready = amountOk && contact != null && runCatching { UUID.fromString(property); UUID.fromString(contact) }.isSuccess
    ModalBottomSheet(onDismissRequest = { if (!s.pending) dismiss() }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Create offer", style = MaterialTheme.typography.titleLarge)
            listing?.let { Text(it.address ?: "Property", style = MaterialTheme.typography.titleMedium) }
            val currency = vm.repository.workspace.currencyCode?.takeIf { it.length == 3 }
            Text(if (currency == null) "Enter the amount as a decimal. Currency is not set for your organisation."
                else "Amount uses $currency and is sent as a decimal.", style = MaterialTheme.typography.bodySmall)
            if (listing == null) choices.properties.forEach { row ->
                FilterChip(property == row.id, { property = row.id }, label = { Text(row.address ?: "Property") })
            }
            if (buyer == null) choices.buyers.forEach { row ->
                FilterChip(search == row.id, { search = row.id }, enabled = row.contact_id != null,
                    label = { Text(row.contact_name ?: "Buyer") })
            }
            if (contact == null) Text("This buyer search has no contact id, so an offer cannot be created.")
            EstateEntry(if (vm.repository.workspace.currencyCode?.length == 3) "Amount (${vm.repository.workspace.currencyCode})" else "Amount", amount, { amount = it.take(20) }, !s.pending, keyboard = androidx.compose.ui.text.input.KeyboardType.Decimal)
            EstateEntry("Conditions", conditions, { conditions = it.take(5000) }, !s.pending, multiline = true)
            EstateEntry("Notes", notes, { notes = it.take(5000) }, !s.pending, multiline = true)
            if (!review) SegmiqPrimaryButton("Review offer", { review = true }, Modifier.fillMaxWidth(), ready && !s.pending)
            else {
                Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    Checkbox(submit, { submit = it }, enabled = !s.pending)
                    Text("Submit after SegmiQ creates it. Leave this off to keep it unsent.")
                }
                SegmiqPrimaryButton(if (s.pending) "Waiting for SegmiQ…" else "Create on SegmiQ", {
                    vm.createOffer(property, requireNotNull(contact), selectedBuyer?.id, amount,
                        vm.repository.workspace.currencyCode?.takeIf { it.length == 3 }, conditions, notes, submit)
                }, Modifier.fillMaxWidth(), ready && !s.pending)
            }
            s.error?.let { SegmiqErrorCard(it.message) }
            OutlinedButton(dismiss, Modifier.fillMaxWidth(), enabled = !s.pending) { Text("Close") }
        }
    }
}
