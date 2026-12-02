package com.segmiq.solarcare.data
import androidx.room.*
import kotlinx.coroutines.flow.Flow
/** Cache keys include tenant, customer and installation. Never cache credentials or payment documents. */
@Entity(tableName = "telemetry_cache", primaryKeys = ["installerId", "customerId", "installationId"])
data class CachedTelemetry(
    val installerId: String, val customerId: String, val installationId: String,
    val solarKw: Double, val generatedKwh: Double, val batteryPercent: Int, val sampledAtEpochMs: Long
)
@Dao
interface TelemetryCacheDao {
    @Query("SELECT * FROM telemetry_cache WHERE installerId = :installerId AND customerId = :customerId AND installationId = :installationId")
    fun observe(installerId: String, customerId: String, installationId: String): Flow<CachedTelemetry?>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun put(reading: CachedTelemetry)
    @Query("DELETE FROM telemetry_cache") suspend fun clear()
}
@Database(entities = [CachedTelemetry::class], version = 1, exportSchema = false)
abstract class CareDatabase : RoomDatabase() { abstract fun telemetry(): TelemetryCacheDao }
