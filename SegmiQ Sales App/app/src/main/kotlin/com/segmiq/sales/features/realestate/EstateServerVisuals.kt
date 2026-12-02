package com.segmiq.sales.features.realestate

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import com.segmiq.sales.core.design.SegmiqAvatar
import com.segmiq.sales.core.estate.EstateResource

/** Presentation-only mapping. It never changes server statuses or permitted actions. */
internal fun estateDisplayLabel(value: String) = value.replace('_', ' ')
    .replaceFirstChar { it.uppercase() }

internal fun estateWorkspaceIcon(resource: EstateResource): ImageVector = when (resource) {
    EstateResource.PROPERTIES -> Icons.Rounded.HomeWork
    EstateResource.BUYERS -> Icons.Rounded.People
    EstateResource.VIEWINGS -> Icons.Rounded.EventAvailable
    EstateResource.INTRODUCTIONS -> Icons.Rounded.PersonAddAlt
    EstateResource.OFFERS -> Icons.Rounded.Description
    EstateResource.TRANSACTIONS -> Icons.Rounded.FactCheck
    EstateResource.CALENDAR -> Icons.Rounded.CalendarMonth
    EstateResource.COMPLIANCE -> Icons.Rounded.VerifiedUser
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun EstateFactRows(facts: List<Pair<String, String>>) {
    val emphasis = facts.filter { it.first == "Budget" || it.first.startsWith("Price") || it.first == "Budget check" }
    val rest = facts.filter { it !in emphasis }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        emphasis.forEach { (label, value) ->
            val problem = label == "Budget check" || value == "Budget needs a correction"
            Text(label, style = MaterialTheme.typography.labelMedium, color = if (problem) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant)
            Text(value, style = if (problem) MaterialTheme.typography.bodyMedium else MaterialTheme.typography.headlineSmall,
                color = if (problem) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            rest.forEach { (label, value) ->
                Surface(shape = RoundedCornerShape(14.dp), color = MaterialTheme.colorScheme.surfaceVariant) {
                    Column(Modifier.widthIn(min = 108.dp).padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (label == "Status") EstateStatusBadge(value) else Text(value, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}

@Composable
internal fun EstateRecordIdentity(card: EstateServerCard) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
        if (card.link.resource == EstateResource.BUYERS) SegmiqAvatar(card.title)
        else if (card.listing == null) {
            Surface(shape = RoundedCornerShape(12.dp), color = MaterialTheme.colorScheme.surfaceVariant) {
                Icon(estateWorkspaceIcon(card.link.resource), null, Modifier.padding(12.dp).size(24.dp),
                    tint = MaterialTheme.colorScheme.primary)
            }
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(card.title, style = MaterialTheme.typography.titleMedium)
            val lead = card.subtitle.substringBefore(" · ")
            val rest = card.subtitle.substringAfter(" · ", "")
            Text(lead, style = if (card.link.resource in setOf(EstateResource.BUYERS, EstateResource.OFFERS, EstateResource.TRANSACTIONS))
                MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface)
            if (rest.isNotBlank()) Text(rest, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            card.status?.let { EstateStatusBadge(it) }
        }
        Icon(Icons.Rounded.ChevronRight, null, Modifier.size(20.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
