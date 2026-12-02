package com.segmiq.solarcare.ui.components

import com.segmiq.solarcare.ui.screens.attentionSummary
import org.junit.Assert.assertEquals
import org.junit.Test

class FormattingTest {
    @Test fun coverageNeverRoundsUpToComplete() {
        assertEquals("99%", coveragePercent(0.996))
        assertEquals("100%", coveragePercent(1.0))
        assertEquals("under 1%", coveragePercent(0.004))
        assertEquals("0%", coveragePercent(0.0))
    }

    @Test fun attentionSummaryNamesWhatNeedsAttention() {
        assertEquals("1 equipment item needs attention.", attentionSummary(1, 0))
        assertEquals("2 equipment items need attention · 1 fault report is open.", attentionSummary(2, 1))
        assertEquals("3 fault reports are open.", attentionSummary(0, 3))
    }

    @Test fun axisCeilingHasRoundMidpoint() {
        assertEquals(1f, niceCeiling(0f))
        assertEquals(2f, niceCeiling(1.3f))
        assertEquals(4f, niceCeiling(3.1f))
        assertEquals(30f, niceCeiling(22.4f))
        assertEquals(600f, niceCeiling(575f))
        for (peak in listOf(11f, 19f, 23f, 37f, 48f, 140f, 260f, 410f)) {
            val half = niceCeiling(peak) / 2
            assertEquals("midpoint for $peak", half.toInt().toFloat(), half)
        }
    }
}
