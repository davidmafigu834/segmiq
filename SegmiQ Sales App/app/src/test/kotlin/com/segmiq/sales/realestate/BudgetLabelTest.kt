package com.segmiq.sales.realestate

import com.segmiq.sales.features.realestate.budgetLabel
import com.segmiq.sales.features.realestate.money
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.math.BigDecimal

class BudgetLabelTest {
    @Test fun invertedRangeIsShownAsACorrectionAndNotReordered() {
        val label = budgetLabel(BigDecimal("12000"), BigDecimal("6000"), "USD")
        assertEquals("Budget needs a correction", label!!.primary)
        assertTrue(label.problem!!.contains("minimum"))
        assertFalse(label.primary.contains("6000"))
        assertFalse(label.primary.contains("12000"))
    }

    @Test fun aMissingBoundDoesNotRenderAsDashes() {
        val label = budgetLabel(null, BigDecimal("70000"), "USD")
        assertTrue(label!!.primary.startsWith("Up to "))
        assertFalse(label.primary.contains("—"))
        assertFalse(label.primary.contains("Currency not configured"))
    }

    @Test fun anUnsetCurrencyIsNotPrefixedOntoThePrice() {
        val text = money(BigDecimal("98000"), null)
        assertFalse(text.contains("not configured", ignoreCase = true))
        assertTrue(text.contains("98"))
    }
}
