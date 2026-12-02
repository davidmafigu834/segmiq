package com.segmiq.sales.features.realestate

import com.segmiq.sales.core.estate.LISTING_CATEGORIES
import com.segmiq.sales.core.estate.LISTING_TRANSACTION_TYPES
import com.segmiq.sales.core.estate.VIEWING_OUTCOMES

/** People-facing words for stored real-estate values. Server enums stay unchanged. */
val LISTING_CATEGORY_ORDER = listOf(
    "house", "apartment", "townhouse", "residential_stand",
    "commercial", "industrial", "agricultural", "other",
)
val LISTING_TRANSACTION_ORDER = listOf("sale", "rental", "new_development", "property_management")

fun listingCategoryLabel(value: String): String = when (value) {
    "house" -> "House"
    "apartment" -> "Apartment"
    "townhouse" -> "Townhouse"
    "residential_stand" -> "Residential stand"
    "commercial" -> "Commercial"
    "industrial" -> "Industrial"
    "agricultural" -> "Agricultural"
    "other" -> "Other"
    else -> estateDisplayLabel(value)
}

fun transactionTypeLabel(value: String): String = when (value) {
    "sale" -> "Sale"
    "rental" -> "Rental"
    "new_development" -> "New development"
    "property_management" -> "Property management"
    else -> estateDisplayLabel(value)
}

fun viewingOutcomeLabel(value: String): String = when (value) {
    "interested" -> "Interested"
    "considering" -> "Considering"
    "second_viewing" -> "Second viewing"
    "wants_offer" -> "Wants to make an offer"
    "too_expensive" -> "Too expensive"
    "location_unsuitable" -> "Location doesn't suit"
    "condition" -> "Condition"
    "not_interested" -> "Not interested"
    "no_show" -> "Did not attend"
    else -> estateDisplayLabel(value)
}

fun introductionStatusCopy(status: String?): String = when (status) {
    null, "" -> "Introduction"
    "requested", "pending" -> "Awaiting agent review"
    "accepted", "approved" -> "Introduction approved"
    "declined", "rejected" -> "Request declined"
    else -> estateDisplayLabel(status)
}

fun offerActionLabel(action: String): String = when (action) {
    "submit" -> "Submit offer"
    "counter" -> "Send counter"
    "accept" -> "Accept offer"
    "reject" -> "Decline offer"
    "withdraw" -> "Withdraw offer"
    "note" -> "Add note"
    else -> estateDisplayLabel(action)
}

/** Optional description help. These are not stored as searchable listing fields. */
val LISTING_AMENITY_SUGGESTIONS = listOf(
    "Parking", "Borehole", "Solar", "Garden", "Staff quarters", "Wi-Fi", "Walled/Gated",
)

const val AMENITY_DESCRIPTION_PREFIX = "Features to mention: "

fun descriptionWithAmenities(description: String, selected: List<String>): String {
    val kept = description.lines().filterNot { it.startsWith(AMENITY_DESCRIPTION_PREFIX) }.joinToString("\n").trim()
    if (selected.isEmpty()) return kept
    val line = AMENITY_DESCRIPTION_PREFIX + selected.joinToString(", ")
    return if (kept.isBlank()) line else "$kept\n$line"
}

fun selectedAmenities(description: String): List<String> {
    val line = description.lines().firstOrNull { it.startsWith(AMENITY_DESCRIPTION_PREFIX) } ?: return emptyList()
    return line.removePrefix(AMENITY_DESCRIPTION_PREFIX).split(",").map { it.trim() }.filter { it in LISTING_AMENITY_SUGGESTIONS }
}

fun propertyPriceError(price: String): String? {
    if (price.isBlank()) return null
    val value = estateDecimal(price) ?: return "Enter the price as a number, without a currency symbol."
    return null
}

fun propertySizeError(size: String): String? {
    if (size.isBlank()) return null
    return if (estateDecimal(size) == null) "Enter the size in square metres as a number." else null
}

/** Step numbers are 1 Essentials, 2 Details, 3 Photos, 4 Review. */
fun propertyStepReady(step: Int, address: String, price: String, size: String): Boolean = when (step) {
    1 -> address.isNotBlank() && address.length <= 500 && propertyPriceError(price) == null
    2 -> propertySizeError(size) == null && (address.isNotBlank())
    else -> address.isNotBlank() && propertyPriceError(price) == null && propertySizeError(size) == null
}

/** A failed save must be retried by the agent. The form does not send it again on its own. */
fun shouldSubmitListing(busy: Boolean, alreadySaved: Boolean) = !busy && !alreadySaved

enum class ListingPhotoStage { Selected, Queued, Uploading, Uploaded, Failed }

fun ListingPhotoStage.label(): String = when (this) {
    ListingPhotoStage.Selected -> "Selected on this phone"
    ListingPhotoStage.Queued -> "Queued on this phone"
    ListingPhotoStage.Uploading -> "Uploading"
    ListingPhotoStage.Uploaded -> "Uploaded"
    ListingPhotoStage.Failed -> "Upload failed"
}

fun complianceUnavailableCopy(accessMessage: String?): String = accessMessage
    ?: "A property checklist is not loaded on this phone. Documents stay with the listing, owner, or transaction in the authorised web workspace. Nothing here is marked verified."

val PROPERTY_WIZARD_STEPS = listOf("Essentials", "Details", "Photos", "Review")

fun knownCategory(value: String) = value in LISTING_CATEGORIES
fun knownTransaction(value: String) = value in LISTING_TRANSACTION_TYPES
fun knownViewingOutcome(value: String) = value in VIEWING_OUTCOMES
