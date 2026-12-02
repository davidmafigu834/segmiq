package com.segmiq.solarcare.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.CareUiState
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.CareNavigator
import com.segmiq.solarcare.ui.navigation.Destination
import com.segmiq.solarcare.ui.theme.*
import java.time.LocalDate
import java.time.Period

@Composable fun InstallationScreen(state: CareUiState, nav: CareNavigator) {
    val installation = state.selected ?: return
    val details = state.details ?: return
    val colors = CareTheme.colors
    CareCard {
        Eyebrow("YOUR SOLAR INSTALLATION", Lime)
        Text("${decimal(installation.inverterKw)} kW ${installation.brand.label} hybrid system", style = MaterialTheme.typography.headlineMedium)
        Text(installation.location, color = Muted)
        DetailRow("Installer", installation.installerName)
        DetailRow("Inverter", installation.inverterLabel)
        DetailRow("Solar array", "${installation.panelSummary} · ${decimal(installation.arrayKwp)} kWp")
        DetailRow("Battery", "${installation.batterySummary} · ${decimal(installation.batteryCapacityKwh)} kWh")
        DetailRow("Commissioned", installation.commissionedOn.display())
        DetailRow("Reference", installation.id)
        Text("Demonstration home · equipment and dates are illustrative.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    val milestones = details.milestones
    val done = milestones.count { it.status == MilestoneStatus.DONE }
    val inProgress = milestones.firstOrNull { it.status == MilestoneStatus.IN_PROGRESS }
    CareCard {
        Eyebrow("PROJECT PROGRESS")
        Text("$done of ${milestones.size} milestones complete", style = MaterialTheme.typography.titleLarge)
        LinearProgressIndicator(progress = { if (milestones.isEmpty()) 0f else done / milestones.size.toFloat() },
            modifier = Modifier.fillMaxWidth().height(8.dp), color = colors.accent, trackColor = MaterialTheme.colorScheme.surfaceVariant)
        val upcoming = milestones.firstOrNull { it.status == MilestoneStatus.UPCOMING }
        Text(when {
            inProgress != null -> "Now: ${inProgress.title} — ${inProgress.summary}"
            upcoming != null -> "Installed and commissioned. Next: ${upcoming.title}" + (upcoming.date?.let { " · ${it.display()}" } ?: "")
            else -> "All milestones are complete."
        }, color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    SectionTitle("From plan to power")
    var expanded by rememberSaveable(installation.id) { mutableStateOf(inProgress?.id ?: "") }
    CareCard {
        milestones.forEachIndexed { index, milestone ->
            val open = expanded == milestone.id
            val statusColor = when (milestone.status) {
                MilestoneStatus.DONE -> colors.positive
                MilestoneStatus.IN_PROGRESS -> colors.warning
                MilestoneStatus.UPCOMING -> colors.muted
            }
            Column(Modifier.semantics { stateDescription = if (open) "Expanded" else "Collapsed" }) {
                ActionRow(milestone.title, listOfNotNull(milestone.status.label, milestone.date?.display()).joinToString(" · "),
                    if (milestone.status == MilestoneStatus.DONE) CareIcons.Check else CareIcons.Calendar,
                    { expanded = if (open) "" else milestone.id }) {
                    if (milestone.status != MilestoneStatus.DONE) StatusPill(milestone.status.label, statusColor)
                }
                AnimatedVisibility(open) {
                    Column(Modifier.padding(start = 35.dp, bottom = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(milestone.summary, style = MaterialTheme.typography.bodyMedium)
                        milestone.details.forEach { Text("• $it", color = Muted, style = MaterialTheme.typography.bodySmall) }
                    }
                }
            }
            if (index < milestones.lastIndex) HorizontalDivider()
        }
    }
    CareCard {
        Text("Everything for your system", style = MaterialTheme.typography.titleLarge)
        val attention = details.equipment.count { SystemHealth.effective(it, state.freshness) == HealthStatus.ATTENTION }
        ActionRow("Equipment", "${details.equipment.size} items" + if (attention > 0) " · $attention need attention" else "", CareIcons.Inverter,
            { nav.open(Destination.EQUIPMENT) })
        ActionRow("Documents", "${state.documents.size} documents", CareIcons.Document, { nav.open(Destination.DOCUMENTS) })
        ActionRow("Warranties", "${details.warranties.count { !it.end.isBefore(state.today) }} active", CareIcons.Shield, { nav.open(Destination.WARRANTIES) })
        ActionRow("Property details", installation.property.type, CareIcons.Pin, { nav.open(Destination.PROPERTY) })
        ActionRow("Payments", if (state.outstandingUsd > 0) "${dollars(state.outstandingUsd)} outstanding" else "Nothing outstanding", CareIcons.Payment,
            { nav.openTopLevel(Destination.PAYMENTS) })
    }
}

fun remaining(today: LocalDate, end: LocalDate): String {
    if (end.isBefore(today)) return "Expired"
    val p = Period.between(today, end)
    return when {
        p.years > 0 -> "${p.years} yr ${p.months} mo"
        p.months > 0 -> "${p.months} mo ${p.days} d"
        else -> "${p.days} days"
    }
}

@Composable fun WarrantiesScreen(state: CareUiState, nav: CareNavigator) {
    val details = state.details ?: return
    val colors = CareTheme.colors
    if (details.warranties.isEmpty()) StateCard("No warranties yet", "Warranty details appear after handover.", icon = CareIcons.Shield, tone = Tone.INFO)
    details.warranties.forEach { warranty ->
        val active = !warranty.end.isBefore(state.today)
        CareCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(warranty.component, style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                StatusPill(if (active) "Active" else "Expired", if (active) colors.positive else colors.muted)
            }
            Text(warranty.provider, color = Muted, style = MaterialTheme.typography.bodySmall)
            DetailRow("Coverage", warranty.coverage)
            DetailRow("Starts", warranty.start.display())
            DetailRow("Ends", warranty.end.display())
            DetailRow("Remaining", remaining(state.today, warranty.end))
            Text(warranty.conditions, color = Muted, style = MaterialTheme.typography.bodySmall)
            warranty.documentId?.let { id ->
                if (state.documents.any { it.id == id }) TextButton({ nav.open(Destination.DOCUMENT, id) }, Modifier.heightIn(min = Spacing.touch)) {
                    Text("Open certificate")
                }
            }
        }
    }
    Text("Example terms. Your installer's signed warranty documents apply.", color = Muted, style = MaterialTheme.typography.bodySmall)
}

@Composable fun PropertyScreen(state: CareUiState, nav: CareNavigator) {
    val installation = state.selected ?: return
    val property = installation.property
    CareCard {
        Eyebrow("PROPERTY", Lime)
        Text("${property.suburb}, ${property.city}", style = MaterialTheme.typography.headlineMedium)
        DetailRow("Customer", installation.customerName)
        DetailRow("Property type", property.type)
        DetailRow("Roof", property.roof)
        DetailRow("Array orientation", property.arrayOrientation)
        DetailRow("Electricity meter", property.meterReference)
        DetailRow("Grid export", property.gridExport.label)
        DetailRow("Installer", installation.installerName)
        DetailRow("Commissioned", installation.commissionedOn.display())
        Text("The street address is not shown in the demo. Property records are managed by your installer.", color = Muted,
            style = MaterialTheme.typography.bodySmall)
    }
    OutlinedButton({ nav.openTopLevel(Destination.SUPPORT) }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Ask your installer to update details") }
}

@Composable fun DocumentsScreen(state: CareUiState, nav: CareNavigator) {
    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf("All") }
    OutlinedTextField(query, { query = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Search documents") })
    FilterRow(listOf("All") + DocumentCategory.entries.map { it.label }, filter) { filter = it }
    val filtered = state.documents.filter { (filter == "All" || it.category.label == filter) && it.title.contains(query.trim(), true) }
    if (state.documents.isEmpty()) StateCard("No documents yet", "Your installer will add warranties, certificates and guides here.", icon = CareIcons.Document, tone = Tone.INFO)
    else if (filtered.isEmpty()) CareCard { Text("No documents found", style = MaterialTheme.typography.titleMedium); Text("Try a different search or category.", color = Muted) }
    filtered.sortedByDescending { it.issuedOn }.forEach { document ->
        CareCard(onClick = { nav.open(Destination.DOCUMENT, document.id) }, onClickLabel = "Open ${document.title}") {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                IconDisk(CareIcons.Document)
                Column(Modifier.weight(1f)) {
                    Text(document.title, style = MaterialTheme.typography.titleMedium)
                    Text("${document.category.label} · ${document.issuedOn.display()}", color = Muted, style = MaterialTheme.typography.bodySmall)
                }
                Icon(CareIcons.Chevron, null, Modifier.size(18.dp), tint = Muted)
            }
        }
    }
}

@Composable fun DocumentScreen(state: CareUiState, id: String?, nav: CareNavigator) {
    val document = state.documents.firstOrNull { it.id == id }
    if (document == null) { NotFound("Document not found", "It may belong to another installation.") { nav.open(Destination.DOCUMENTS) }; return }
    val warranty = state.details?.warranties?.firstOrNull { it.documentId == document.id }
    CareCard {
        Eyebrow("EXAMPLE · ${document.category.label.uppercase()}", Lime)
        Text(document.title, style = MaterialTheme.typography.headlineMedium)
        Text(document.summary)
        DetailRow("Issued", document.issuedOn.display())
        DetailRow("Issued by", document.issuedBy)
        DetailRow("Pages", document.pages.toString())
        warranty?.let { DetailRow("Warranty until", it.end.display()) }
    }
    NoticeBanner("No file in this demo",
        "Demo documents are summaries only, so there is nothing to download. Signed files will open through secure, authorized links after backend integration.",
        Tone.INFO, CareIcons.Document)
    if (warranty != null) OutlinedButton({ nav.open(Destination.WARRANTIES) }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("View warranty terms") }
}

@Composable fun NotFound(title: String, body: String, onBack: () -> Unit) {
    StateCard(title, body, null, icon = CareIcons.Alert, tone = Tone.INFO, secondaryAction = "Go back", onSecondary = onBack)
}
