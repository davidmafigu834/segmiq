package com.segmiq.solarcare.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import com.segmiq.solarcare.R
import com.segmiq.solarcare.domain.ThemePreference

/** Raw brand values. Screens use [CareTheme.colors] so they follow the selected theme. */
object CarePalette {
    val Background = Color(0xFF0C1010)
    val Elevated = Color(0xFF131A19)
    val Surface = Color(0xFF1B2422)
    val Lime = Color(0xFFD4FF4F)
    val Positive = Color(0xFF36CB82)
    val Text = Color(0xFFF7F9F6)
    val Secondary = Color(0xFFA8B5AF)
    val Muted = Color(0xFF788780)
    val Divider = Color(0xFF2D3833)
    val Warning = Color(0xFFFFAA45)
    val Critical = Color(0xFFFF6666)
    val Blue = Color(0xFF5FAEFF)
    val Paper = Color(0xFFF5F8F5)
    val Ink = Color(0xFF14201B)
    val InkSecondary = Color(0xFF52645B)
    val PaperDivider = Color(0xFFDCE5DF)
    val DeepGreen = Color(0xFF166B43)
}

/** Semantic roles. Energy colours keep their meaning in both themes. */
@Immutable data class CareColors(
    val isDark: Boolean, val background: Color, val card: Color, val cardAlt: Color, val text: Color,
    val textSecondary: Color, val muted: Color, val divider: Color, val accent: Color, val onAccent: Color,
    val panel: Color, val solar: Color, val battery: Color, val grid: Color, val consumption: Color,
    val warning: Color, val critical: Color, val positive: Color
)
val DarkCareColors = CareColors(
    isDark = true, background = CarePalette.Background, card = CarePalette.Elevated, cardAlt = CarePalette.Surface,
    text = CarePalette.Text, textSecondary = CarePalette.Secondary, muted = CarePalette.Muted, divider = CarePalette.Divider,
    accent = CarePalette.Lime, onAccent = CarePalette.Ink, panel = CarePalette.Paper,
    solar = CarePalette.Positive, battery = CarePalette.Lime, grid = CarePalette.Blue, consumption = CarePalette.Warning,
    warning = CarePalette.Warning, critical = CarePalette.Critical, positive = CarePalette.Positive)
val LightCareColors = CareColors(
    isDark = false, background = Color(0xFFF1F5F0), card = Color(0xFFFFFFFF), cardAlt = Color(0xFFE5ECE6),
    text = CarePalette.Ink, textSecondary = CarePalette.InkSecondary, muted = Color(0xFF6A7A72), divider = Color(0xFFD5DED8),
    accent = CarePalette.DeepGreen, onAccent = Color.White, panel = Color(0xFFEAF6CF),
    solar = Color(0xFF1B8A55), battery = Color(0xFF5A7300), grid = Color(0xFF1F6FC4), consumption = Color(0xFFB45F00),
    warning = Color(0xFFB45F00), critical = Color(0xFFC62828), positive = Color(0xFF1B8A55))

val LocalCareColors = staticCompositionLocalOf { DarkCareColors }
object CareTheme {
    val colors: CareColors @Composable @ReadOnlyComposable get() = LocalCareColors.current
}
object EnergyColors {
    val Solar: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.solar
    val Battery: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.battery
    val Grid: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.grid
    val Consumption: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.consumption
}
// Compatibility accessors for existing presentation code; they follow the active theme.
val Lime: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.accent
val CanvasBlack: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.background
val CardBlack: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.card
val Muted: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.textSecondary
val Sky: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.grid
val Amber: Color @Composable @ReadOnlyComposable get() = CareTheme.colors.warning

object Spacing {
    val small = 8.dp
    val medium = 16.dp
    val page = 20.dp
    val radius = 22.dp
    val touch = 48.dp
}
private fun scheme(c: CareColors) = if (c.isDark) darkColorScheme(
    primary = c.accent, onPrimary = c.onAccent, primaryContainer = c.cardAlt, onPrimaryContainer = c.accent,
    secondary = c.positive, onSecondary = c.onAccent, secondaryContainer = c.cardAlt, onSecondaryContainer = c.accent,
    tertiary = c.grid, onTertiary = c.onAccent, background = c.background, onBackground = c.text,
    surface = c.card, onSurface = c.text, surfaceVariant = c.cardAlt, onSurfaceVariant = c.textSecondary,
    surfaceContainer = c.cardAlt, surfaceContainerHigh = c.cardAlt, surfaceContainerHighest = c.cardAlt,
    surfaceContainerLow = c.card, outline = c.divider, outlineVariant = c.divider, error = c.critical, onError = c.onAccent
) else lightColorScheme(
    primary = c.accent, onPrimary = c.onAccent, primaryContainer = c.panel, onPrimaryContainer = c.text,
    secondary = c.accent, onSecondary = c.onAccent, secondaryContainer = c.cardAlt, onSecondaryContainer = c.text,
    tertiary = c.grid, onTertiary = Color.White, background = c.background, onBackground = c.text,
    surface = c.card, onSurface = c.text, surfaceVariant = c.cardAlt, onSurfaceVariant = c.textSecondary,
    surfaceContainer = c.card, surfaceContainerHigh = c.card, surfaceContainerHighest = c.cardAlt,
    surfaceContainerLow = c.card, outline = c.divider, outlineVariant = c.divider, error = c.critical, onError = Color.White)

/** The paper "at a glance" panel is light in both themes. */
val CareLightColors = lightColorScheme(
    primary = CarePalette.DeepGreen, onPrimary = CarePalette.Text,
    primaryContainer = CarePalette.Lime, onPrimaryContainer = CarePalette.Ink,
    secondary = CarePalette.DeepGreen, onSecondary = CarePalette.Text,
    secondaryContainer = CarePalette.PaperDivider, onSecondaryContainer = CarePalette.Ink,
    background = CarePalette.Paper, onBackground = CarePalette.Ink,
    surface = CarePalette.Paper, onSurface = CarePalette.Ink,
    surfaceVariant = CarePalette.PaperDivider, onSurfaceVariant = CarePalette.InkSecondary,
    outline = CarePalette.PaperDivider, outlineVariant = CarePalette.PaperDivider,
    error = Color(0xFFAD2525)
)
private val Manrope = FontFamily(Font(R.font.manrope_family))
val CareTypography = Typography(
    displayLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 42.sp, lineHeight = 48.sp, letterSpacing = (-1.5).sp, fontFeatureSettings = "tnum"),
    headlineLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 28.sp, lineHeight = 35.sp, letterSpacing = (-0.8).sp),
    headlineMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 25.sp, lineHeight = 32.sp, letterSpacing = (-0.5).sp),
    headlineSmall = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 23.sp, lineHeight = 30.sp, fontFeatureSettings = "tnum"),
    titleLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, lineHeight = 25.sp),
    titleMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 22.sp),
    titleSmall = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, lineHeight = 19.sp),
    bodyLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Normal, fontSize = 14.sp, lineHeight = 21.sp),
    bodySmall = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 18.sp),
    labelLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 20.sp),
    labelMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 18.sp),
    labelSmall = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 11.sp, lineHeight = 16.sp)
)
@Composable fun isDarkTheme(preference: ThemePreference): Boolean = when (preference) {
    ThemePreference.DARK -> true
    ThemePreference.LIGHT -> false
    ThemePreference.SYSTEM -> isSystemInDarkTheme()
}
@Composable fun SolarCareTheme(dark: Boolean = true, content: @Composable () -> Unit) {
    val colors = if (dark) DarkCareColors else LightCareColors
    val view = LocalView.current
    if (!LocalInspectionMode.current) SideEffect {
        (view.context as? Activity)?.window?.let { window ->
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !dark
                isAppearanceLightNavigationBars = !dark
            }
        }
    }
    CompositionLocalProvider(LocalCareColors provides colors) {
        MaterialTheme(colorScheme = scheme(colors), typography = CareTypography,
            shapes = Shapes(small = RoundedCornerShape(10.dp), medium = RoundedCornerShape(16.dp), large = RoundedCornerShape(22.dp)),
            content = { com.segmiq.solarcare.ui.components.CareMotionScope(content) })
    }
}
