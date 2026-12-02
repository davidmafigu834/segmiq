package com.segmiq.sales.realestate

import com.segmiq.sales.features.realestate.*
import org.junit.Assert.*
import org.junit.Test

class EstatePremiumCopyTest {
    @Test fun storedValuesUseReadableLabels() {
        assertEquals("Residential stand", listingCategoryLabel("residential_stand"))
        assertEquals("New development", transactionTypeLabel("new_development"))
        assertEquals("Wants to make an offer", viewingOutcomeLabel("wants_offer"))
        assertEquals("Awaiting agent review", introductionStatusCopy("requested"))
        assertEquals("Introduction approved", introductionStatusCopy("accepted"))
        assertEquals("Request declined", introductionStatusCopy("declined"))
        assertEquals("Send counter", offerActionLabel("counter"))
        assertTrue(knownCategory("house"))
        assertFalse(knownTransaction("usd"))
        assertTrue(knownViewingOutcome("no_show"))
    }

    @Test fun amenitiesStayInsideTheDescription() {
        val text = descriptionWithAmenities("Sunny flat.", listOf("Parking", "Solar"))
        assertTrue(text.startsWith("Sunny flat."))
        assertTrue(text.contains("Features to mention: Parking, Solar"))
        assertEquals(listOf("Parking", "Solar"), selectedAmenities(text))
        assertEquals("Sunny flat.", descriptionWithAmenities(text, emptyList()))
        assertEquals("Sunny flat.\nFeatures to mention: Garden", descriptionWithAmenities(text + "\nFeatures to mention: Not a field", listOf("Garden")))
    }

    @Test fun wizardRequiresAnAddressAndAPlainPrice() {
        assertFalse(propertyStepReady(1, "", "", ""))
        assertTrue(propertyStepReady(1, "12 Belvedere Avenue", "", ""))
        assertFalse(propertyStepReady(1, "12 Belvedere Avenue", "98,000", ""))
        assertNull(propertyPriceError("98000.50"))
        assertNotNull(propertyPriceError("USD 98000"))
        assertNotNull(propertySizeError("large"))
        assertTrue(propertyStepReady(4, "12 Belvedere Avenue", "98000", "95"))
        assertFalse(shouldSubmitListing(busy = true, alreadySaved = false))
        assertFalse(shouldSubmitListing(busy = false, alreadySaved = true))
        assertTrue(shouldSubmitListing(busy = false, alreadySaved = false))
    }

    @Test fun photoStagesDoNotClaimAnUploadEarly() {
        assertEquals("Selected on this phone", ListingPhotoStage.Selected.label())
        assertEquals("Queued on this phone", ListingPhotoStage.Queued.label())
        assertEquals("Uploading", ListingPhotoStage.Uploading.label())
        assertEquals("Uploaded", ListingPhotoStage.Uploaded.label())
        assertNotEquals(ListingPhotoStage.Uploaded.label(), ListingPhotoStage.Selected.label())
    }

    @Test fun complianceCopyDoesNotInventProgress() {
        val blocked = complianceUnavailableCopy("Compliance is not enabled for this Android release.")
        assertTrue(blocked.contains("not enabled"))
        val open = complianceUnavailableCopy(null)
        assertFalse(open.contains("%"))
        assertFalse(open.contains("Verified"))
    }
}
