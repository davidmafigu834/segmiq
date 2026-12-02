package com.segmiq.sales.features.realestate

import android.graphics.BitmapFactory
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.segmiq.sales.core.design.SegmiqMotion
import com.segmiq.sales.core.design.SegmiqPrimaryButton
import com.segmiq.sales.ui.theme.Forest
import com.segmiq.sales.ui.theme.ForestDeep
import com.segmiq.sales.ui.theme.Ink
import com.segmiq.sales.ui.theme.Lime
import com.segmiq.sales.ui.theme.WarmWhite
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

@Composable
fun SegmiqStepProgress(steps: List<String>, current: Int) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
        steps.forEachIndexed { index, label ->
            val number = index + 1
            val reached = number <= current
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                Surface(shape = CircleShape, color = if (reached) Lime else MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = if (reached) Ink else MaterialTheme.colorScheme.onSurfaceVariant) {
                    Box(Modifier.size(28.dp), contentAlignment = Alignment.Center) {
                        if (number < current) Icon(Icons.Rounded.Check, null, Modifier.size(16.dp))
                        else Text("$number", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                    }
                }
                Text(label, Modifier.padding(top = 4.dp), style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    color = if (number == current) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (index < steps.lastIndex) {
                Box(Modifier.padding(top = 13.dp).width(14.dp).height(2.dp)
                    .background(if (number < current) Lime else MaterialTheme.colorScheme.outlineVariant))
            }
        }
    }
}

@Composable
fun SegmiqChoiceChips(options: List<Pair<String, String>>, selected: String, enabled: Boolean = true, onSelect: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        options.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { (value, label) ->
                    FilterChip(
                        selected = selected == value,
                        onClick = { onSelect(value) },
                        enabled = enabled,
                        modifier = Modifier.weight(1f),
                        label = { Text(label, maxLines = 2) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Lime,
                            selectedLabelColor = Ink,
                            selectedLeadingIconColor = Ink,
                        ),
                    )
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
fun SegmiqMultiChips(options: List<String>, selected: Collection<String>, enabled: Boolean = true, onToggle: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        options.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { option ->
                    FilterChip(
                        selected = option in selected,
                        onClick = { onToggle(option) },
                        enabled = enabled,
                        modifier = Modifier.weight(1f),
                        label = { Text(option, maxLines = 2) },
                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Lime, selectedLabelColor = Ink),
                    )
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
fun SegmiqCountStepper(label: String, value: String, onChange: (String) -> Unit, enabled: Boolean, modifier: Modifier = Modifier) {
    val current = value.toIntOrNull()
    Surface(modifier, shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surfaceVariant) {
        Column(Modifier.padding(horizontal = 10.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (value.isBlank()) "Any" else value, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 1)
                FilledTonalIconButton({
                    onChange(if (current == null || current <= 0) "" else (current - 1).toString())
                }, enabled = enabled, modifier = Modifier.size(36.dp)) { Icon(Icons.Rounded.Remove, "Fewer $label", Modifier.size(18.dp)) }
                Spacer(Modifier.width(4.dp))
                FilledTonalIconButton({
                    onChange(((current ?: 0) + 1).coerceAtMost(30).toString())
                }, enabled = enabled, modifier = Modifier.size(36.dp)) { Icon(Icons.Rounded.Add, "More $label", Modifier.size(18.dp)) }
            }
        }
    }
}

@Composable
fun SegmiqFormSection(title: String, supporting: String? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
        supporting?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        content()
    }
}

@Composable
fun SegmiqStickyActionBar(content: @Composable RowScope.() -> Unit) {
    Surface(tonalElevation = 3.dp, shadowElevation = 8.dp, color = MaterialTheme.colorScheme.surface) {
        Row(
            Modifier.fillMaxWidth().navigationBarsPadding().imePadding().padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            content = content,
        )
    }
}

@Composable
fun SegmiqStepBody(step: Int, content: @Composable (Int) -> Unit) {
    AnimatedContent(step, label = "Form step", transitionSpec = {
        if (targetState >= initialState) SegmiqMotion.enter() togetherWith SegmiqMotion.exit()
        else SegmiqMotion.backEnter() togetherWith SegmiqMotion.backExit()
    }) { current -> content(current) }
}

@Composable
fun PropertyAttribute(icon: ImageVector, label: String, value: String, onDark: Boolean = false) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, null, Modifier.size(16.dp), tint = if (onDark) Lime else MaterialTheme.colorScheme.primary)
            Text(label, style = MaterialTheme.typography.labelSmall,
                color = if (onDark) WarmWhite.copy(alpha = 0.72f) else MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text(value, style = MaterialTheme.typography.titleSmall, color = if (onDark) WarmWhite else MaterialTheme.colorScheme.onSurface,
            maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun ComplianceDocumentsCard(accessMessage: String?) {
    Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(22.dp), color = Forest, contentColor = WarmWhite) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.VerifiedUser, null, tint = Lime)
                Text("Compliance & documents", style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
            }
            Text(complianceUnavailableCopy(accessMessage), style = MaterialTheme.typography.bodyMedium, color = WarmWhite.copy(alpha = 0.86f))
        }
    }
}

@Composable
fun ForestPanel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Surface(modifier.fillMaxWidth(), shape = RoundedCornerShape(22.dp), color = Forest, contentColor = WarmWhite) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
    }
}

@Composable
fun PropertyPriceLine(price: String, currencyMissing: Boolean) {
    Column {
        Text(price, style = MaterialTheme.typography.headlineSmall, color = WarmWhite, fontWeight = FontWeight.SemiBold)
        if (currencyMissing) Text("Currency is not set for your organisation", style = MaterialTheme.typography.labelSmall, color = WarmWhite.copy(alpha = 0.75f))
    }
}

@Composable
fun WizardHeader(subtitle: String, step: Int) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.fillMaxWidth().height(72.dp).clip(RoundedCornerShape(20.dp))
            .background(Brush.linearGradient(listOf(ForestDeep, Forest)))) {
            Column(Modifier.align(Alignment.BottomStart).padding(14.dp)) {
                Text(subtitle, style = MaterialTheme.typography.titleMedium, color = WarmWhite)
            }
        }
        SegmiqStepProgress(PROPERTY_WIZARD_STEPS, step)
    }
}

@Composable
fun StagedPhotoThumb(file: File, cover: Boolean, stage: ListingPhotoStage, onClick: () -> Unit) {
    val bitmap by produceState<android.graphics.Bitmap?>(null, file.absolutePath, file.length()) {
        value = withContext(Dispatchers.IO) {
            if (!file.exists()) null else BitmapFactory.decodeFile(file.absolutePath, BitmapFactory.Options().apply { inSampleSize = 4 })
        }
    }
    PhotoThumbFrame(bitmap, cover, stage.label(), onClick)
}

@Composable
fun MemoryPhotoThumb(bytes: ByteArray, cover: Boolean, stageLabel: String, onClick: () -> Unit) {
    val bitmap by produceState<android.graphics.Bitmap?>(null, bytes) {
        value = withContext(Dispatchers.IO) {
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = 4 })
        }
    }
    PhotoThumbFrame(bitmap, cover, stageLabel, onClick)
}

@Composable
private fun PhotoThumbFrame(bitmap: android.graphics.Bitmap?, cover: Boolean, caption: String, onClick: () -> Unit) {
    Surface(onClick = onClick, shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surfaceVariant) {
        Box(Modifier.size(width = 112.dp, height = 132.dp)) {
            if (bitmap != null) {
                Image(bitmap.asImageBitmap(), caption, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            } else {
                Icon(Icons.Rounded.Image, null, Modifier.align(Alignment.Center))
            }
            if (cover) {
                Surface(Modifier.align(Alignment.TopStart).padding(6.dp), color = Lime, contentColor = Ink, shape = RoundedCornerShape(8.dp)) {
                    Text("Cover", Modifier.padding(horizontal = 6.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall)
                }
            }
            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Color.Black.copy(alpha = 0.55f)).padding(4.dp)) {
                Text(caption, style = MaterialTheme.typography.labelSmall, color = Color.White, maxLines = 2)
            }
        }
    }
}

@Composable
fun useStackedPropertyHero(): Boolean = LocalDensity.current.fontScale >= 1.3f

@Composable
fun SegmiqReviewLines(lines: List<Pair<String, String>>) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        lines.filter { it.second.isNotBlank() }.forEach { (label, value) ->
            Column {
                Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(value, style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
}

@Composable
fun RowScope.ListingSaveActions(busy: Boolean, enabled: Boolean, onDraft: () -> Unit, onSubmit: () -> Unit) {
    OutlinedButton(onDraft, Modifier.weight(1f), enabled = enabled && !busy) { Text("Save draft") }
    SegmiqPrimaryButton(if (busy) "Waiting for SegmiQ…" else "Submit for approval", onSubmit, Modifier.weight(1f), enabled && !busy)
}
