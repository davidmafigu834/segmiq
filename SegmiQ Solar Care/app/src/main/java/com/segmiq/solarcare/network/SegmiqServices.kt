package com.segmiq.solarcare.network
import retrofit2.http.*
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

data class SignInDto(val email: String, val password: String)
data class SessionDto(val accessToken: String, val expiresAt: Long)
data class InstallationDto(val id: String, val installerId: String, val displayName: String)
data class TelemetryDto(val sampledAt: String, val solarKw: Double?, val loadKw: Double?, val batteryPercent: Int?, val generatedKwh: Double?)
data class InvoiceDto(val id: String, val currency: String, val amountMinor: Long, val status: String)
data class DocumentDto(val id: String, val title: String)
data class TicketDto(val topic: String, val message: String)
data class BookingDto(val requestedDate: String, val service: String, val notes: String)
data class ReceiptDto(val id: String)
/** Proposed backend contracts, not implemented endpoints. No inverter vendor calls belong here.
 * Backend must authorize /me resources from the session; document download links must be short-lived. */
interface AuthService { @POST("v1/auth/sessions") suspend fun signIn(@Body input: SignInDto): SessionDto }
interface InstallationService { @GET("v1/me/installations") suspend fun installations(): List<InstallationDto> }
interface TelemetryService { @GET("v1/me/installations/{id}/telemetry") suspend fun telemetry(@Path("id") id: String): TelemetryDto }
interface PaymentsService { @GET("v1/me/invoices") suspend fun invoices(): List<InvoiceDto> }
interface DocumentsService { @GET("v1/me/documents") suspend fun documents(): List<DocumentDto> }
interface SupportService {
    @POST("v1/me/support/tickets") suspend fun submit(@Body input: TicketDto): ReceiptDto
    @POST("v1/me/maintenance") suspend fun book(@Body input: BookingDto): ReceiptDto
}
/** Deliberately not instantiated until a real HTTPS backend and secure session provider exist. */
object BackendClientFactory {
    fun create(baseUrl: String, accessToken: () -> String?): Retrofit {
        require(baseUrl.startsWith("https://")) { "HTTPS is required" }
        val client = OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS)
            .addInterceptor { chain ->
                val builder = chain.request().newBuilder()
                accessToken()?.let { builder.header("Authorization", "Bearer $it") }
                chain.proceed(builder.build())
            }.build()
        return Retrofit.Builder().baseUrl(baseUrl).client(client).addConverterFactory(GsonConverterFactory.create()).build()
    }
}
