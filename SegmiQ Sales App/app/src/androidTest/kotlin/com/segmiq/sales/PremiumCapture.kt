package com.segmiq.sales

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.os.Build
import android.provider.MediaStore
import androidx.test.platform.app.InstrumentationRegistry

/** QA-only fictional screenshots survive Gradle's app uninstall. Never called by production code. */
internal fun savePremiumCapture(context: Context, name: String, bitmap: Bitmap) {
    check(Build.VERSION.SDK_INT >= 29) { "Premium capture suite requires an API 29+ emulator" }
    val resolver = context.contentResolver
    val folder = InstrumentationRegistry.getArguments().getString("premiumCaptureDirectory") ?: "segmiq-premium-ui"
    val display = "$name.png"
    resolver.query(
        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
        arrayOf(MediaStore.Downloads._ID),
        "${MediaStore.Downloads.DISPLAY_NAME} LIKE ?",
        arrayOf("$name%"),
        null,
    )?.use { existing ->
        val idColumn = existing.getColumnIndexOrThrow(MediaStore.Downloads._ID)
        while (existing.moveToNext()) {
            resolver.delete(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, existing.getLong(idColumn)), null, null)
        }
    }
    val values = ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, display)
        put(MediaStore.Downloads.MIME_TYPE, "image/png")
        put(MediaStore.Downloads.RELATIVE_PATH, "Download/$folder")
        put(MediaStore.Downloads.IS_PENDING, 1)
    }
    val uri = checkNotNull(resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values))
    try {
        checkNotNull(resolver.openOutputStream(uri)).use { check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)) }
        resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    } catch (failure: Throwable) {
        resolver.delete(uri, null, null)
        throw failure
    }
}
