package com.segmiq.solarcare.di
import android.content.Context
import androidx.room.Room
import com.segmiq.solarcare.data.CareDatabase
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
@Module @InstallIn(SingletonComponent::class)
object StorageModule {
    @Provides @Singleton fun preferences(store: com.segmiq.solarcare.data.PreferencesStore): com.segmiq.solarcare.domain.AppPreferencesStore = store
    @Provides @Singleton fun database(@ApplicationContext context: Context): CareDatabase =
        Room.databaseBuilder(context, CareDatabase::class.java, "solar-care.db").build()
    @Provides fun telemetryCache(database: CareDatabase) = database.telemetry()
    @Provides @Singleton fun customerCache(database: CareDatabase): com.segmiq.solarcare.domain.CustomerCache =
        object : com.segmiq.solarcare.domain.CustomerCache {
            override suspend fun clear() = database.telemetry().clear()
        }
}
