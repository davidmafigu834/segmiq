package com.segmiq.solarcare.data
import com.segmiq.solarcare.domain.*
import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test
class ProductionRepositoryTest {
    @Test fun unconfiguredProductionFailsClosed() = runTest {
        val repo = UnconfiguredCareRepository()
        val scope = CustomerScope("a", "b")
        assertTrue(repo.signIn("example@example.invalid", "placeholder").isFailure)
        assertTrue(repo.askQuestion(scope, QuestionDraft("Billing", "A question about billing")).isFailure)
        assertTrue(repo.updateProfile(scope, "Name", ContactMethod.EMAIL).isFailure)
        assertNull(repo.demoControls)
        try { repo.installations(); fail("Production must not expose demo installations") }
        catch (_: CareException.NotConfigured) { }
        try { repo.invoices(scope); fail("Production must not expose demo invoices") }
        catch (_: CareException.NotConfigured) { }
    }
}
