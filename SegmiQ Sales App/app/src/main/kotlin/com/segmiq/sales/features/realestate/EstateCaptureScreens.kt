package com.segmiq.sales.features.realestate

import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.PhotoCamera
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import java.io.File
import com.segmiq.sales.app.Page
import com.segmiq.sales.core.design.*
import com.segmiq.sales.core.estate.*
import com.segmiq.sales.core.network.ApiResult
import com.segmiq.sales.features.live.zoneCaption
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@Composable
fun AddBuyerScreen(repository: EstateRepository, go: (String) -> Unit) {
    val gate = repository.access.availabilityMessage(EstateResource.BUYERS, write = true)
    var step by rememberSaveable { mutableIntStateOf(1) }
    var name by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var contactId by rememberSaveable { mutableStateOf("") }
    var intent by rememberSaveable { mutableStateOf("purchase") }
    var type by rememberSaveable { mutableStateOf("house") }
    var locations by rememberSaveable { mutableStateOf("") }
    var budgetMin by rememberSaveable { mutableStateOf("") }
    var budgetMax by rememberSaveable { mutableStateOf("") }
    var currency by rememberSaveable { mutableStateOf(repository.workspace.currencyCode.orEmpty()) }
    var beds by rememberSaveable { mutableStateOf("") }
    var baths by rememberSaveable { mutableStateOf("") }
    var features by rememberSaveable { mutableStateOf("") }
    var notes by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var duplicates by remember { mutableStateOf<List<BuyerDuplicateDto>>(emptyList()) }
    var created by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val orgCurrency = repository.workspace.currencyCode?.trim()?.takeIf { it.length == 3 }
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)) {
            SegmiqStepProgress(listOf("Customer", "Requirements"), step.coerceIn(1, 2))
            gate?.let { EstateNotice("Not enabled yet", it, Icons.Rounded.Lock) }
            if (created != null) {
                Text("Buyer created", style = MaterialTheme.typography.headlineSmall)
                Text("The search is saved. Matching properties use the requirements you entered.", style = MaterialTheme.typography.bodyMedium)
                SegmiqPrimaryButton("View buyer", { go(estateServerRoute(EstateLink(EstateResource.BUYERS, created))) }, Modifier.fillMaxWidth())
                OutlinedButton({ go(estateServerRoute(EstateLink(EstateResource.PROPERTIES, buyerContext = created))) }, Modifier.fillMaxWidth()) { Text("Find matching properties") }
            } else if (step == 1) {
                SegmiqFormSection("Customer") {
                    EstateEntry("Name", name, { name = it.take(120) }, gate == null && !busy)
                    EstateEntry("Phone", phone, { phone = it.take(30) }, gate == null && !busy, keyboard = androidx.compose.ui.text.input.KeyboardType.Phone)
                    Text("Looking to", style = MaterialTheme.typography.labelLarge)
                    SegmiqChoiceChips(listOf("purchase" to "Buy", "rental" to "Rent"), intent, gate == null && !busy) { intent = it }
                }
                Text("A new contact is created from the name and phone. If the phone already exists, you choose whether to use that contact.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                duplicates.forEach { row ->
                    OutlinedButton({ contactId = row.id; duplicates = emptyList() }, Modifier.fillMaxWidth()) {
                        Text("Use ${row.name ?: "existing contact"}")
                    }
                }
                if (duplicates.isNotEmpty()) {
                    OutlinedButton({
                        scope.launch { submitBuyer(repository, name, phone, contactId, true, intent, type, locations, budgetMin, budgetMax, currency, beds, baths, features, notes, gate, { busy = it }, { message = it }, { duplicates = it }, { created = it }) }
                    }, Modifier.fillMaxWidth(), enabled = gate == null && !busy) { Text("Create a separate contact") }
                }
            } else {
                SegmiqFormSection("Property type") {
                    SegmiqChoiceChips(LISTING_CATEGORY_ORDER.map { it to listingCategoryLabel(it) }, type, !busy) { type = it }
                }
                EstateEntry("Preferred areas", locations, { locations = it.take(400) }, !busy)
                Text("Separate areas with commas.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                EstateEntry("Budget from", budgetMin, { budgetMin = it.take(16) }, !busy, RequirementsDraft(budgetMin, budgetMax).errors()["budgetMin"], androidx.compose.ui.text.input.KeyboardType.Decimal)
                EstateEntry("Budget to", budgetMax, { budgetMax = it.take(16) }, !busy, RequirementsDraft(budgetMin, budgetMax).errors()["budgetMax"], androidx.compose.ui.text.input.KeyboardType.Decimal)
                if (orgCurrency != null) {
                    Text("Currency $orgCurrency", style = MaterialTheme.typography.bodyMedium)
                } else {
                    EstateEntry("Currency", currency, { currency = it.take(3).uppercase() }, !busy)
                    Text("Currency is not set for your organisation. SegmiQ will not assume one.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SegmiqCountStepper("Bedrooms", beds, { beds = it }, !busy, Modifier.weight(1f))
                    SegmiqCountStepper("Bathrooms", baths, { baths = it }, !busy, Modifier.weight(1f))
                }
                EstateEntry("Features", features, { features = it.take(2000) }, !busy, multiline = true)
                EstateEntry("Notes", notes, { notes = it.take(2000) }, !busy, multiline = true)
            }
            message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        }
        if (created == null) SegmiqStickyActionBar {
            if (step == 2) OutlinedButton({ step = 1 }, enabled = !busy) { Text("Back") }
            if (step == 1) SegmiqPrimaryButton("Continue", { step = 2 }, Modifier.weight(1f), gate == null && !busy && (name.isNotBlank() || contactId.isNotBlank()))
            else SegmiqPrimaryButton(if (busy) "Waiting for SegmiQ…" else "Save buyer", {
                scope.launch { submitBuyer(repository, name, phone, contactId, false, intent, type, locations, budgetMin, budgetMax, currency, beds, baths, features, notes, gate, { busy = it }, { message = it }, { duplicates = it; if (it.isNotEmpty()) step = 1 }, { created = it }) }
            }, Modifier.weight(1f), gate == null && !busy && RequirementsDraft(budgetMin, budgetMax).errors().isEmpty())
        }
    }
}

private suspend fun submitBuyer(
    repository: EstateRepository, name: String, phone: String, contactId: String, confirmNew: Boolean, intent: String,
    type: String, locations: String, budgetMin: String, budgetMax: String, currency: String, beds: String, baths: String,
    features: String, notes: String, gate: String?, setBusy: (Boolean) -> Unit, setMessage: (String?) -> Unit,
    setDuplicates: (List<BuyerDuplicateDto>) -> Unit, setCreated: (String) -> Unit,
) {
    if (gate != null) { setMessage(gate); return }
    setBusy(true); setMessage(null)
    val result = try { repository.createBuyer(
        name.ifBlank { null }, phone.ifBlank { null }, contactId.ifBlank { null }, confirmNew, intent, type,
        listOf(type), locations.split(",").map { it.trim() }.filter { it.isNotEmpty() },
        budgetMin.toBigOrNull(), budgetMax.toBigOrNull(), currency.ifBlank { null },
        beds.toIntOrNull(), baths.toIntOrNull(), features.ifBlank { null }, notes.ifBlank { null },
    ) } catch (_: IllegalArgumentException) {
        setBusy(false); setMessage("Check the contact, currency, and numbers."); return
    }
    setBusy(false)
    when (result) {
        is ApiResult.Success -> setCreated(result.value.search.id)
        is ApiResult.Failure -> {
            val existing = buyerDuplicates(result.error)
            if (existing.isNotEmpty()) { setDuplicates(existing); setMessage("A contact with this phone already exists. Choose one, or confirm a new contact.") }
            else setMessage(result.error.screenMessage())
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AddPropertyScreen(repository: EstateRepository, go: (String) -> Unit) {
    val gate = repository.access.availabilityMessage(EstateResource.PROPERTIES, write = true)
    val photoGate = repository.access.photoAvailabilityMessage()
    val context = LocalContext.current
    val currency = repository.workspace.currencyCode?.trim()?.takeIf { it.length == 3 }
    var step by rememberSaveable { mutableIntStateOf(1) }
    var type by rememberSaveable { mutableStateOf("sale") }
    var category by rememberSaveable { mutableStateOf("house") }
    var price by rememberSaveable { mutableStateOf("") }
    var address by rememberSaveable { mutableStateOf("") }
    var suburb by rememberSaveable { mutableStateOf("") }
    var beds by rememberSaveable { mutableStateOf("") }
    var baths by rememberSaveable { mutableStateOf("") }
    var size by rememberSaveable { mutableStateOf("") }
    var description by rememberSaveable { mutableStateOf("") }
    var photoOrder by rememberSaveable { mutableStateOf("") }
    var coverId by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var saved by remember { mutableStateOf<ListingDto?>(null) }
    var stages by remember { mutableStateOf<Map<String, ListingPhotoStage>>(emptyMap()) }
    val scope = rememberCoroutineScope()
    val photoIds = photoOrder.split(',').filter { it.isNotBlank() }
    fun fileFor(id: String) = File(File(context.cacheDir, "listing-drafts"), id)
    fun addPhoto(bytes: ByteArray) {
        if (photoIds.size >= LISTING_PHOTO_MAX_COUNT) {
            message = "A listing can hold $LISTING_PHOTO_MAX_COUNT photographs."
            return
        }
        if (listingPhotoMime(bytes) == null) {
            message = "Use a JPEG, PNG, WebP or AVIF photograph under 20 MB."
            return
        }
        val id = UUID.randomUUID().toString()
        fileFor(id).parentFile?.mkdirs()
        fileFor(id).writeBytes(bytes)
        photoOrder = (photoIds + id).joinToString(",")
        if (coverId.isBlank()) coverId = id
        stages = stages + (id to ListingPhotoStage.Selected)
        message = null
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(LISTING_PHOTO_MAX_COUNT)) { uris ->
        uris.forEach { uri -> readPhoto(context, uri)?.let(::addPhoto) ?: run { message = "One file was skipped. Use JPEG, PNG, WebP or AVIF under 20 MB." } }
    }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap ->
        bitmap?.let { jpegBytes(it) }?.let(::addPhoto) ?: bitmap?.let { message = "The camera photo could not be saved as a JPEG under 20 MB." }
    }
    val ready = propertyStepReady(step, address, price, size) && gate == null
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)) {
            WizardHeader("Create listing", step.coerceAtMost(4))
            gate?.let { EstateNotice("Not enabled yet", it, Icons.Rounded.Lock) }
            val listing = saved
            if (listing != null) {
                Text(listing.address ?: address, style = MaterialTheme.typography.headlineSmall)
                Text(approvalCopy(listing.approval_status), style = MaterialTheme.typography.bodyLarge)
                Text(photoIds.count { stages[it] == ListingPhotoStage.Uploaded }.let { uploaded ->
                    when {
                        photoIds.isEmpty() -> "No photographs were selected on this phone."
                        photoGate != null -> "${photoIds.size} selected on this phone. $photoGate"
                        uploaded == photoIds.size -> "$uploaded uploaded to private storage."
                        else -> "$uploaded of ${photoIds.size} uploaded. Failed photographs can be retried from the property."
                    }
                }, style = MaterialTheme.typography.bodyMedium)
                if (listing.approval_status == "approved" && listing.status == "available") {
                    OutlinedButton({ go(estateServerRoute(EstateLink(EstateResource.PROPERTIES, listing.id))) }, Modifier.fillMaxWidth()) { Text("See matched buyers") }
                } else Text("Matched buyers appear after a manager approves the listing and it is available.")
                SegmiqPrimaryButton("Open property", { go(estateServerRoute(EstateLink(EstateResource.PROPERTIES, listing.id))) }, Modifier.fillMaxWidth())
            } else when (step) {
                    1 -> {
                        SegmiqFormSection("Transaction") {
                            SegmiqChoiceChips(LISTING_TRANSACTION_ORDER.map { value -> value to transactionTypeLabel(value) }, type, gate == null && !busy) { type = it }
                        }
                        SegmiqFormSection("Property category") {
                            SegmiqChoiceChips(LISTING_CATEGORY_ORDER.map { value -> value to listingCategoryLabel(value) }, category, !busy) { category = it }
                        }
                        EstateEntry(if (currency == null) "Price" else "Price ($currency)", price, { price = it.take(16) }, gate == null && !busy, propertyPriceError(price), androidx.compose.ui.text.input.KeyboardType.Decimal)
                        if (currency == null) Text("Currency is not set for your organisation. The amount is saved without a currency code.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        EstateEntry("Address", address, { address = it.take(500) }, gate == null && !busy)
                        EstateEntry("Suburb", suburb, { suburb = it.take(200) }, gate == null && !busy)
                        Text("The address is the listing heading.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    2 -> {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            SegmiqCountStepper("Bedrooms", beds, { beds = it }, !busy, Modifier.weight(1f))
                            SegmiqCountStepper("Bathrooms", baths, { baths = it }, !busy, Modifier.weight(1f))
                        }
                        EstateEntry("Size m²", size, { size = it.take(12) }, !busy, propertySizeError(size), androidx.compose.ui.text.input.KeyboardType.Decimal)
                        SegmiqFormSection("Features to mention", "These phrases are added to the description for you to review. They are not separate searchable fields.") {
                            val chosen = selectedAmenities(description)
                            SegmiqMultiChips(LISTING_AMENITY_SUGGESTIONS, chosen, !busy) { amenity ->
                                val next = if (amenity in chosen) chosen - amenity else chosen + amenity
                                description = descriptionWithAmenities(description, next).take(5000)
                            }
                        }
                        EstateEntry("Description", description, { description = it.take(5000) }, !busy, multiline = true)
                    }
                    3 -> {
                        Text("Up to $LISTING_PHOTO_MAX_COUNT photographs, 20 MB each.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        photoGate?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton({ camera.launch(null) }, enabled = !busy) { Icon(Icons.Rounded.PhotoCamera, null); Spacer(Modifier.width(6.dp)); Text("Camera") }
                            OutlinedButton({ picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, enabled = !busy) {
                                Icon(Icons.Rounded.PhotoLibrary, null); Spacer(Modifier.width(6.dp)); Text("Gallery")
                            }
                        }
                        if (photoIds.isEmpty()) Text("No photographs selected yet. You can still save the listing.", style = MaterialTheme.typography.bodyMedium)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(photoIds, key = { id -> id }) { id ->
                                StagedPhotoThumb(fileFor(id), id == coverId, stages[id] ?: ListingPhotoStage.Selected) { coverId = id }
                            }
                        }
                        if (photoIds.size > 1) {
                            val index = photoIds.indexOf(coverId).coerceAtLeast(0)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton({
                                    if (index > 0) {
                                        val next = photoIds.toMutableList()
                                        val item = next.removeAt(index)
                                        next.add(index - 1, item)
                                        photoOrder = next.joinToString(",")
                                        coverId = item
                                    }
                                }, enabled = index > 0) { Text("Earlier") }
                                OutlinedButton({
                                    if (index < photoIds.lastIndex) {
                                        val next = photoIds.toMutableList()
                                        val item = next.removeAt(index)
                                        next.add(index + 1, item)
                                        photoOrder = next.joinToString(",")
                                        coverId = item
                                    }
                                }, enabled = index < photoIds.lastIndex) { Text("Later") }
                                TextButton({
                                    fileFor(photoIds[index]).delete()
                                    val next = photoIds.filterIndexed { i, _ -> i != index }
                                    photoOrder = next.joinToString(",")
                                    if (coverId !in next) coverId = next.firstOrNull().orEmpty()
                                }) { Text("Remove") }
                            }
                        }
                    }
                    else -> {
                        SegmiqFormSection("Listing summary") {
                            SegmiqReviewLines(listOf(
                                "Address" to address,
                                "Suburb" to suburb.ifBlank { "Not set" },
                                "Category" to listingCategoryLabel(category),
                                "Transaction" to transactionTypeLabel(type),
                                "Price" to (price.ifBlank { "Not set" }.let { amount -> if (currency == null || price.isBlank()) amount else "$currency $amount" }),
                                "Rooms" to listOfNotNull(beds.toIntOrNull()?.let { "$it bedrooms" }, baths.toIntOrNull()?.let { "$it bathrooms" }, size.ifBlank { null }?.let { "$it m²" }).joinToString(" · ").ifBlank { "Not set" },
                                "Photographs" to if (photoIds.isEmpty()) "None selected" else "${photoIds.size} selected on this phone",
                                "Description" to description.ifBlank { "Not set" },
                            ))
                        }
                        Text("Save draft keeps the listing as a draft. Submit for approval sends it for review. A salesperson cannot approve their own listing.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        }
        if (saved == null) SegmiqStickyActionBar {
            if (step > 1) OutlinedButton({ step -= 1 }, enabled = !busy) { Text("Back") }
            if (step < 4) SegmiqPrimaryButton("Continue", { if (ready) step += 1 }, Modifier.weight(1f), ready && !busy)
            else ListingSaveActions(busy, gate == null && propertyStepReady(4, address, price, size) && shouldSubmitListing(busy, saved != null),
                { scope.launch { commitListing(repository, context, type, category, price, address, suburb, beds, baths, size, description, "draft", photoIds, coverId, photoGate, gate, { busy = it }, { message = it }, { saved = it }, { id, stage -> stages = stages + (id to stage) }) } },
                { scope.launch { commitListing(repository, context, type, category, price, address, suburb, beds, baths, size, description, null, photoIds, coverId, photoGate, gate, { busy = it }, { message = it }, { saved = it }, { id, stage -> stages = stages + (id to stage) }) } })
        }
    }
}

internal fun approvalCopy(status: String?) = when (status) {
    "approved" -> "Approved. It can be matched once it is also available."
    "draft" -> "Saved as a draft. It is not live and not matchable."
    "pending_approval" -> "Submitted for approval. It is not live and not matchable."
    "rejected" -> "Rejected. It is not matchable."
    null -> "Saved. Approval status was not returned, so this phone will not call it live."
    else -> "Status: $status. This phone will not call it live until it is approved and available."
}

private suspend fun commitListing(
    repository: EstateRepository, context: android.content.Context, type: String, category: String, price: String,
    address: String, suburb: String, beds: String, baths: String, size: String, description: String, approval: String?,
    photoIds: List<String>, coverId: String, photoGate: String?, gate: String?,
    setBusy: (Boolean) -> Unit, setMessage: (String?) -> Unit, setSaved: (ListingDto) -> Unit,
    setStage: (String, ListingPhotoStage) -> Unit,
) {
    if (gate != null || !shouldSubmitListing(false, false)) { setMessage(gate); return }
    photoIds.forEach { setStage(it, ListingPhotoStage.Queued) }
    setBusy(true)
    when (val result = repository.createListing(type, address, suburb.ifBlank { null }, description.ifBlank { null },
        price.toBigOrNull(), beds.toIntOrNull(), baths.toIntOrNull(), size.toBigOrNull(), category, approval)) {
        is ApiResult.Success -> {
            val listing = result.value.listing
            if (photoGate == null) {
                photoIds.forEach { id ->
                    setStage(id, ListingPhotoStage.Uploading)
                    val file = File(File(context.cacheDir, "listing-drafts"), id)
                    val bytes = file.takeIf { it.exists() }?.readBytes()
                    if (bytes == null || listingPhotoMime(bytes) == null) {
                        setStage(id, ListingPhotoStage.Failed)
                        setMessage("A photograph could not be read from this phone.")
                    } else when (val upload = repository.uploadListingPhoto(listing.id, bytes, id == coverId || coverId.isBlank() && id == photoIds.first(), id)) {
                        is ApiResult.Success -> { setStage(id, ListingPhotoStage.Uploaded); file.delete() }
                        is ApiResult.Failure -> { setStage(id, ListingPhotoStage.Failed); setMessage(upload.error.screenMessage()) }
                    }
                }
            }
            setSaved(listing)
        }
        is ApiResult.Failure -> {
            photoIds.forEach { setStage(it, ListingPhotoStage.Selected) }
            setMessage(result.error.screenMessage() + " Nothing was retried. Check the property list before saving again.")
        }
    }
    setBusy(false)
}

private suspend fun saveProperty(
    repository: EstateRepository, type: String, category: String, price: String, address: String, suburb: String,
    beds: String, baths: String, size: String, description: String, approval: String?, gate: String?,
    setBusy: (Boolean) -> Unit, setMessage: (String?) -> Unit, setSaved: (ListingDto) -> Unit,
) {
    if (gate != null) { setMessage(gate); return }
    setBusy(true)
    when (val result = repository.createListing(type, address, suburb.ifBlank { null }, description.ifBlank { null },
        price.toBigOrNull(), beds.toIntOrNull(), baths.toIntOrNull(), size.toBigOrNull(), category, approval)) {
        is ApiResult.Success -> setSaved(result.value.listing)
        is ApiResult.Failure -> setMessage(result.error.screenMessage())
    }
    setBusy(false)
}

@Composable
fun ScheduleViewingScreen(repository: EstateRepository, searchId: String?, listingId: String?, buyerName: String? = null, go: (String) -> Unit) {
    val gate = repository.access.availabilityMessage(EstateResource.VIEWINGS, write = true)
    val zone = repository.workspace.zone
    var search by rememberSaveable { mutableStateOf(searchId.orEmpty()) }
    var listing by rememberSaveable { mutableStateOf(listingId.orEmpty()) }
    var buyerQuery by rememberSaveable { mutableStateOf(buyerName.orEmpty()) }
    var propertyQuery by rememberSaveable { mutableStateOf("") }
    var buyers by remember { mutableStateOf<List<BuyerSearchDto>>(emptyList()) }
    var properties by remember { mutableStateOf<List<ListingDto>>(emptyList()) }
    var atText by rememberSaveable { mutableStateOf("") }
    var instructions by rememberSaveable { mutableStateOf("") }
    var key by rememberSaveable { mutableStateOf(UUID.randomUUID().toString()) }
    var busy by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var receipt by remember { mutableStateOf<String?>(null) }
    var confirmOverlap by remember { mutableStateOf(false) }
    var pickTime by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val at = runCatching { Instant.parse(atText) }.getOrNull()
    LaunchedEffect(gate, buyerQuery, propertyQuery) {
        if (gate != null) return@LaunchedEffect
        loading = true
        val buyerResult = repository.buyers(buyerQuery)
        val propertyResult = repository.properties(propertyQuery)
        if (buyerResult is ApiResult.Success) buyers = buyerResult.value.searches
        if (propertyResult is ApiResult.Success) properties = propertyResult.value.listings
        loading = false
    }
    val buyerName = buyers.firstOrNull { it.id == search }?.contact_name
    val propertyName = properties.firstOrNull { it.id == listing }?.address
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)) {
            EstatePageHeader("Schedule viewing", "Choose a buyer and a property, then a time in ${zoneCaption(zone)}")
            gate?.let { EstateNotice("Not enabled yet", it, Icons.Rounded.Lock) }
            Text("A buyer you do not manage cannot be booked here. Ask for an introduction first.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (receipt != null) {
                Text(receipt!!, style = MaterialTheme.typography.titleMedium)
            } else if (gate == null) {
                Text("Select buyer", style = MaterialTheme.typography.titleSmall)
                if (search.isNotBlank()) AssistChip(onClick = { search = "" }, label = { Text(buyerName ?: "Buyer from this screen") },
                    trailingIcon = { Icon(Icons.Rounded.Close, null) })
                SegmiqSearchField(buyerQuery, { buyerQuery = it }, "Search buyers")
                if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
                buyers.take(6).forEach { buyer ->
                    FilterChip(search == buyer.id, { search = buyer.id; confirmOverlap = false },
                        label = { Text(buyer.contact_name ?: "Buyer", maxLines = 1) })
                }
                Text("Select property", style = MaterialTheme.typography.titleSmall)
                if (listing.isNotBlank()) AssistChip(onClick = { listing = "" }, label = { Text(propertyName ?: "Property from this screen") },
                    trailingIcon = { Icon(Icons.Rounded.Close, null) })
                SegmiqSearchField(propertyQuery, { propertyQuery = it }, "Search properties")
                properties.take(6).forEach { property ->
                    FilterChip(listing == property.id, { listing = property.id; confirmOverlap = false },
                        label = { Text(property.address ?: "Property", maxLines = 1) })
                }
                OutlinedButton({ pickTime = true }, Modifier.fillMaxWidth(), enabled = !busy) {
                    Icon(Icons.Rounded.Schedule, null)
                    Spacer(Modifier.width(8.dp))
                    Text(at?.atZone(zone)?.format(java.time.format.DateTimeFormatter.ofPattern("EEE d MMM · HH:mm")) ?: "Viewing date and time")
                }
                viewingTimeError(at)?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                EstateEntry("Instructions", instructions, { instructions = it.take(2000) }, !busy, multiline = true)
                Text("No customer WhatsApp is requested.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            if (confirmOverlap) Text("This time clashes with another appointment. Booking again confirms that clash.", color = MaterialTheme.colorScheme.error)
        }
        Box(Modifier.padding(horizontal = 20.dp, vertical = 12.dp)) {
            SegmiqPrimaryButton(if (busy) "Waiting for SegmiQ…" else if (confirmOverlap) "Book after reviewing the clash" else "Confirm viewing", {
                scope.launch {
                    if (gate != null) { message = gate; return@launch }
                    if (viewingTimeError(at) != null) { message = viewingTimeError(at); return@launch }
                    busy = true
                    val result = try {
                        repository.scheduleViewing(search, listing, requireNotNull(at), instructions, key, confirmOverlap)
                    } catch (_: IllegalArgumentException) {
                        busy = false
                        message = "Choose a buyer and a property from your lists."
                        return@launch
                    }
                    when (result) {
                        is ApiResult.Success -> {
                            val note = result.value.notificationEffects?.customerNotification
                            receipt = if (note == "NOT_REQUESTED") "Booked. No customer notification was requested."
                            else "Booked. Customer notification: ${note ?: "not stated"}."
                            message = null
                            result.value.viewing?.id?.let { go(estateServerRoute(EstateLink(EstateResource.VIEWINGS, it))) }
                        }
                        is ApiResult.Failure -> {
                            message = result.error.screenMessage()
                            if (result.error.kind == com.segmiq.sales.core.network.ErrorKind.CONFLICT) confirmOverlap = true
                        }
                    }
                    busy = false
                }
            }, Modifier.fillMaxWidth(), gate == null && !busy && receipt == null)
        }
    }
    if (pickTime) com.segmiq.sales.features.live.DateTimeDialog("Viewing time", zone, { pickTime = false }) { chosen ->
        val instant = viewingInstant(chosen.toLocalDateTime(), zone)
        if (instant != null) atText = instant.toString()
        pickTime = false
        confirmOverlap = false
    }
}

@Composable
fun ListingPhotosScreen(repository: EstateRepository, listingId: String) {
    val gate = repository.access.photoAvailabilityMessage()
    val context = LocalContext.current
    var photos by remember { mutableStateOf<List<ListingPhotoDraft>>(emptyList()) }
    var selected by remember { mutableIntStateOf(0) }
    var message by remember { mutableStateOf<String?>(null) }
    var progress by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    fun addPhoto(bytes: ByteArray) {
        if (photos.size >= LISTING_PHOTO_MAX_COUNT) message = "A listing can hold 50 photographs."
        else photos = photos + ListingPhotoDraft(UUID.randomUUID().toString(), bytes, photos.isEmpty())
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(LISTING_PHOTO_MAX_COUNT)) { uris ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        uris.forEach { uri ->
            readPhoto(context, uri)?.let(::addPhoto)
                ?: run { message = "That file is not a supported photograph. Use JPEG, PNG, WebP or AVIF under 20 MB." }
        }
    }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bitmap ->
        bitmap?.let { jpegBytes(it) }?.let { bytes ->
            if (listingPhotoMime(bytes) == null) message = "The camera photo could not be saved as a JPEG under 20 MB."
            else addPhoto(bytes)
        }
    }
    Page {
        EstatePageHeader("Photographs", "Private storage only")
        gate?.let { EstateNotice("Not available yet", it, Icons.Rounded.PhotoCamera) }
        Text("Up to $LISTING_PHOTO_MAX_COUNT photographs, 20 MB each. A file is uploaded only after SegmiQ accepts it.",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton({ camera.launch(null) }) { Icon(Icons.Rounded.PhotoCamera, null); Spacer(Modifier.width(6.dp)); Text("Camera") }
            OutlinedButton({ picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }) { Icon(Icons.Rounded.PhotoLibrary, null); Spacer(Modifier.width(6.dp)); Text("Gallery") }
        }
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(photos.size) { index ->
                MemoryPhotoThumb(photos[index].bytes, photos[index].cover, "Selected on this phone") { selected = index }
            }
        }
        if (photos.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton({
                    if (selected > 0) {
                        val next = photos.toMutableList()
                        val item = next.removeAt(selected)
                        selected -= 1
                        next.add(selected, item)
                        photos = next
                    }
                }, enabled = selected > 0) { Text("Earlier") }
                OutlinedButton({
                    if (selected < photos.lastIndex) {
                        val next = photos.toMutableList()
                        val item = next.removeAt(selected)
                        selected += 1
                        next.add(selected, item)
                        photos = next
                    }
                }, enabled = selected < photos.lastIndex) { Text("Later") }
                OutlinedButton({
                    photos = photos.mapIndexed { index, photo -> photo.copy(cover = index == selected) }
                }) { Text("Use as cover") }
            }
        }
        progress?.let { Text(it) }
        message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        SegmiqPrimaryButton("Upload", {
            if (gate != null) { message = gate; return@SegmiqPrimaryButton }
            scope.launch {
                photos.forEachIndexed { index, photo ->
                    progress = "Uploading ${index + 1} of ${photos.size}"
                    when (val result = repository.uploadListingPhoto(listingId, photo.bytes, photo.cover, photo.id)) {
                        is ApiResult.Success -> message = null
                        is ApiResult.Failure -> { message = result.error.screenMessage(); progress = "Upload failed. Nothing else was sent."; return@launch }
                    }
                }
                progress = "Uploaded ${photos.size} to private storage."
            }
        }, Modifier.fillMaxWidth(), gate == null && photos.isNotEmpty())
    }
}

private data class ListingPhotoDraft(val id: String, val bytes: ByteArray, val cover: Boolean)

private fun readPhoto(context: android.content.Context, uri: Uri): ByteArray? = runCatching {
    context.contentResolver.openInputStream(uri)?.use { it.readBytes() }?.let { raw ->
        listingPhotoMime(raw)?.let { raw } ?: context.contentResolver.openInputStream(uri)?.use { stream ->
            android.graphics.BitmapFactory.decodeStream(stream)?.let { jpegBytes(it) }
        }
    }
}.getOrNull()

private fun jpegBytes(bitmap: Bitmap): ByteArray? {
    val out = ByteArrayOutputStream()
    if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 85, out)) return null
    val bytes = out.toByteArray()
    return bytes.takeIf { listingPhotoMime(it) != null }
}

private fun String.toBigOrNull(): BigDecimal? = trim().takeIf { it.isNotEmpty() }?.let { runCatching { BigDecimal(it) }.getOrNull() }

@Composable
fun MatchedBuyersSection(matches: ListingMatchesDto?, loading: Boolean, onOpen: (String) -> Unit, onIntroduce: (String) -> Unit) {
    var explain by remember { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("Matched buyers", Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
            if (matches != null && matches.matches.isNotEmpty()) TextButton({ explain = true }) { Text("How matching works") }
        }
        when {
            loading -> SegmiqSkeleton(2)
            matches == null -> Text("Matches were not loaded.")
            matches.matches.isEmpty() -> Text(matches.notice ?: "No buyers matched this listing.")
            else -> {
                if (matches.incomplete) Text("This match list is incomplete. Refresh later for the rest.")
                matches.matches.forEach { card ->
                    val open = card.mayOpenBuyer()
                    Surface(onClick = { if (open) onOpen(card.searchId) }, enabled = open,
                        shape = RoundedCornerShape(20.dp), color = com.segmiq.sales.ui.theme.Forest, contentColor = com.segmiq.sales.ui.theme.WarmWhite) {
                        Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Surface(shape = androidx.compose.foundation.shape.CircleShape, color = com.segmiq.sales.ui.theme.ForestHighlight) {
                                Icon(Icons.Rounded.People, null, Modifier.padding(10.dp), tint = com.segmiq.sales.ui.theme.Lime)
                            }
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(matchStrengthLabel(card.strength), style = MaterialTheme.typography.titleMedium)
                                relationshipLabel(card.relationship)?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = com.segmiq.sales.ui.theme.WarmWhite.copy(alpha = 0.75f)) }
                                card.displayName()?.let { Text(it, style = MaterialTheme.typography.titleSmall) }
                                card.displayPhone()?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                                val managed = card.managedBy
                                if (card.displayName() == null && !managed.isNullOrBlank() && managed != relationshipLabel(card.relationship)) {
                                    Text(managed)
                                }
                                card.reasons.take(3).forEach { Text(it, style = MaterialTheme.typography.bodySmall, color = com.segmiq.sales.ui.theme.WarmWhite.copy(alpha = 0.86f)) }
                                card.introductionStatus?.let { Text(introductionStatusCopy(it), style = MaterialTheme.typography.labelMedium, color = com.segmiq.sales.ui.theme.Lime) }
                                if (card.mayRequestIntroduction()) TextButton({ onIntroduce(card.searchId) }) { Text("Request introduction") }
                                else if (card.introductionStatus == "requested" || card.introductionStatus == "pending") Text("Introduction requested", style = MaterialTheme.typography.labelMedium)
                            }
                            if (open) Icon(Icons.Rounded.ChevronRight, "Open buyer")
                        }
                    }
                }
                if (explain) AlertDialog(onDismissRequest = { explain = false },
                    title = { Text("How matching works") },
                    text = { Text("A stronger match means more of the buyer's stated requirements line up with this property. It is a rules comparison, not a probability.") },
                    confirmButton = { TextButton({ explain = false }) { Text("Close") } })
            }
        }
    }
}
