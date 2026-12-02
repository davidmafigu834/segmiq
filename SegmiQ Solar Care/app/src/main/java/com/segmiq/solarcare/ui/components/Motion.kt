package com.segmiq.solarcare.ui.components

import android.database.ContentObserver
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle

val LocalCareMotion = staticCompositionLocalOf { false }

/** Observe the platform animator scale; stop optional motion while the app is backgrounded. */
@Composable fun CareMotionScope(content: @Composable () -> Unit) {
    val context = LocalContext.current
    val preview = LocalInspectionMode.current
    fun readScale(): Float = runCatching {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f)
    }.getOrDefault(1f)
    var scale by remember { mutableFloatStateOf(if (preview) 0f else readScale()) }
    val lifecycle by LocalLifecycleOwner.current.lifecycle.currentStateFlow.collectAsStateWithLifecycle()
    DisposableEffect(context, preview) {
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) { scale = readScale() }
        }
        if (!preview) context.contentResolver.registerContentObserver(
            Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE), false, observer)
        onDispose { if (!preview) context.contentResolver.unregisterContentObserver(observer) }
    }
    CompositionLocalProvider(LocalCareMotion provides (scale > 0f && lifecycle.isAtLeast(Lifecycle.State.RESUMED)), content = content)
}
