package com.segmiq.solarcare.data
import com.segmiq.solarcare.domain.*
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import java.time.LocalDate
import javax.inject.Singleton
/** Fail closed until the SegmiQ backend, authentication and authorization are implemented. */
class UnconfiguredCareRepository : CareRepository {
    private fun unavailable(): Nothing = throw CareException.NotConfigured()
    private fun <T> failed(): Result<T> = Result.failure(CareException.NotConfigured())
    override val demoControls: DemoControls? = null
    override fun today(): LocalDate = LocalDate.now()
    override suspend fun signIn(email: String, password: String): Result<Unit> =
        Result.failure(IllegalStateException("Secure sign-in is not configured. Please contact your installer."))
    override suspend fun signOut() = Unit
    override suspend fun installations(): List<Installation> = unavailable()
    override suspend fun details(installation: Installation): InstallationDetails = unavailable()
    override suspend fun snapshot(installation: Installation, forceRefresh: Boolean): TelemetrySnapshot = unavailable()
    override suspend fun energy(installation: Installation, period: EnergyPeriod): EnergySeries = unavailable()
    override suspend fun invoices(scope: CustomerScope): List<Invoice> = unavailable()
    override suspend fun payments(scope: CustomerScope): List<Payment> = unavailable()
    override suspend fun paymentInstructions(scope: CustomerScope): PaymentInstructions = unavailable()
    override suspend fun documents(scope: CustomerScope): List<CareDocument> = unavailable()
    override suspend fun requests(scope: CustomerScope): List<ServiceRequest> = unavailable()
    override suspend fun requestMaintenance(scope: CustomerScope, draft: MaintenanceDraft): Result<ServiceRequest> = failed()
    override suspend fun reportFault(scope: CustomerScope, draft: FaultDraft): Result<ServiceRequest> = failed()
    override suspend fun askQuestion(scope: CustomerScope, draft: QuestionDraft): Result<ServiceRequest> = failed()
    override suspend fun notifications(scope: CustomerScope): List<CareNotification> = unavailable()
    override suspend fun markRead(scope: CustomerScope, ids: Set<String>) = unavailable()
    override suspend fun profile(scope: CustomerScope): CustomerProfile = unavailable()
    override suspend fun updateProfile(scope: CustomerScope, preferredName: String, contact: ContactMethod): Result<CustomerProfile> = failed()
}
@Module @InstallIn(SingletonComponent::class)
object RepositoryModule { @Provides @Singleton fun repository(): CareRepository = UnconfiguredCareRepository() }
