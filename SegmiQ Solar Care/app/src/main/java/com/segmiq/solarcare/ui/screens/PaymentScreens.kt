package com.segmiq.solarcare.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.CareUiState
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.CareNavigator
import com.segmiq.solarcare.ui.navigation.Destination
import com.segmiq.solarcare.ui.theme.*
import java.time.temporal.ChronoUnit

@Composable fun InvoiceStatus.color(): Color = when (this) {
    InvoiceStatus.PAID -> CareTheme.colors.positive
    InvoiceStatus.DUE, InvoiceStatus.PART_PAID -> CareTheme.colors.accent
    InvoiceStatus.OVERDUE -> CareTheme.colors.critical
}

@Composable fun PaymentsScreen(state: CareUiState, nav: CareNavigator) {
    val colors = CareTheme.colors
    val today = state.today
    val outstanding = state.invoices.filter { it.balanceUsd > 0.005 }.sortedBy { it.dueOn }
    val overdue = outstanding.filter { it.status(today) == InvoiceStatus.OVERDUE }
    ServicePanel {
        Eyebrow("OUTSTANDING BALANCE · EXAMPLE")
        Text(dollars(state.outstandingUsd), style = MaterialTheme.typography.displayLarge)
        Text(when {
            outstanding.isEmpty() -> "You're all paid up."
            overdue.isNotEmpty() -> "${overdue.size} overdue · ${dollars(overdue.sumOf { it.balanceUsd })} past due"
            else -> "Next due ${outstanding.first().dueOn.display()}"
        }, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (outstanding.isNotEmpty()) Button({ nav.open(Destination.PAYMENT_INSTRUCTIONS) }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) {
            Text("How to pay")
        }
    }
    if (overdue.isNotEmpty()) NoticeBanner("Payment overdue",
        "${overdue.first().id} was due ${overdue.first().dueOn.display()}. Contact your installer if you have already paid.", Tone.CRITICAL, CareIcons.Alert)
    var filter by rememberSaveable { mutableStateOf("Open") }
    FilterRow(listOf("Open", "Paid", "All"), filter) { filter = it }
    val shown = state.invoices.filter {
        when (filter) { "Open" -> it.balanceUsd > 0.005; "Paid" -> it.balanceUsd <= 0.005; else -> true }
    }.sortedByDescending { it.issuedOn }
    if (state.invoices.isEmpty()) StateCard("No invoices", "Invoices from your installer will appear here.", icon = CareIcons.Payment, tone = Tone.INFO)
    else if (shown.isEmpty()) CareCard {
        Text(if (filter == "Open") "Nothing outstanding" else "No invoices here", style = MaterialTheme.typography.titleMedium)
        Text("Change the filter to see other invoices.", color = Muted)
    }
    shown.forEach { InvoiceCard(it, state) { nav.open(Destination.INVOICE, it.id) } }
    CareCard {
        ActionRow("Payment history", "${state.payments.size} payments received", CareIcons.Document, { nav.open(Destination.PAYMENT_HISTORY) })
        ActionRow("Payment instructions", "Bank transfer, EcoCash and office", CareIcons.Payment, { nav.open(Destination.PAYMENT_INSTRUCTIONS) })
    }
    Text("Example invoices for the demo. No payment can be made in this app.", color = colors.textSecondary, style = MaterialTheme.typography.bodySmall)
}

@Composable private fun InvoiceCard(invoice: Invoice, state: CareUiState, onClick: () -> Unit) {
    val status = invoice.status(state.today)
    CareCard(onClick = onClick, onClickLabel = "Open invoice ${invoice.id}") {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(invoice.title, style = MaterialTheme.typography.titleMedium)
                Text("${invoice.id} · issued ${invoice.issuedOn.display()}", color = Muted, style = MaterialTheme.typography.bodySmall)
            }
            StatusPill(status.label, status.color())
        }
        Row(verticalAlignment = Alignment.Bottom) {
            Column(Modifier.weight(1f)) {
                Text(if (status == InvoiceStatus.PAID) "Total" else "Balance", color = Muted, style = MaterialTheme.typography.bodySmall)
                Text(dollars(if (status == InvoiceStatus.PAID) invoice.totalUsd else invoice.balanceUsd), style = MaterialTheme.typography.headlineSmall)
            }
            Text(dueText(invoice, state), color = if (status == InvoiceStatus.OVERDUE) CareTheme.colors.critical else Muted,
                style = MaterialTheme.typography.bodySmall)
        }
    }
}

private fun dueText(invoice: Invoice, state: CareUiState): String {
    val days = ChronoUnit.DAYS.between(state.today, invoice.dueOn)
    return when {
        invoice.balanceUsd <= 0.005 -> "Paid in full"
        days < 0 -> "${-days} days overdue"
        days == 0L -> "Due today"
        else -> "Due in $days days"
    }
}

@Composable fun InvoiceScreen(state: CareUiState, id: String?, nav: CareNavigator) {
    val invoice = state.invoices.firstOrNull { it.id == id }
    if (invoice == null) { NotFound("Invoice not found", "It may belong to another installation.") { nav.openTopLevel(Destination.PAYMENTS) }; return }
    val status = invoice.status(state.today)
    val applied = state.payments.filter { it.invoiceId == invoice.id }.sortedBy { it.paidOn }
    CareCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.weight(1f)) { Eyebrow("EXAMPLE INVOICE · ${invoice.id}") }
            StatusPill(status.label, status.color())
        }
        Text(invoice.title, style = MaterialTheme.typography.headlineMedium)
        DetailRow("Issued", invoice.issuedOn.display())
        DetailRow("Due", invoice.dueOn.display())
        DetailRow("From", state.selected?.installerName ?: "")
        DetailRow("Billed to", state.selected?.customerName ?: "")
    }
    CareCard {
        Text("Items", style = MaterialTheme.typography.titleLarge)
        invoice.lines.forEach { line ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Column(Modifier.weight(1f)) {
                    Text(line.description, style = MaterialTheme.typography.bodyMedium)
                    if (line.quantity > 1) Text("${line.quantity} × ${dollars(line.unitUsd)}", color = Muted, style = MaterialTheme.typography.bodySmall)
                }
                Text(dollars(line.totalUsd), style = MaterialTheme.typography.bodyMedium)
            }
        }
        HorizontalDivider()
        DetailRow("Total", dollars(invoice.totalUsd))
        DetailRow("Paid", dollars(invoice.paidUsd), CareTheme.colors.positive)
        DetailRow("Balance", dollars(invoice.balanceUsd), if (status == InvoiceStatus.OVERDUE) CareTheme.colors.critical else Color.Unspecified)
    }
    CareCard {
        Text("Payments applied", style = MaterialTheme.typography.titleLarge)
        if (applied.isEmpty()) Text("No payments recorded against this invoice yet.", color = Muted)
        applied.forEach { PaymentRow(it) }
    }
    if (invoice.balanceUsd > 0.005) {
        Button({ nav.open(Destination.PAYMENT_INSTRUCTIONS) }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("How to pay this invoice") }
        Text("Use ${invoice.id} as your payment reference.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    Text("PDF invoices are not bundled with the demo, so there is nothing to download.", color = Muted, style = MaterialTheme.typography.bodySmall)
}

@Composable private fun PaymentRow(payment: Payment) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        IconDisk(CareIcons.Check, CareTheme.colors.positive, size = 36.dp)
        Column(Modifier.weight(1f)) {
            Text(dollars(payment.amountUsd), style = MaterialTheme.typography.titleMedium)
            Text("${payment.paidOn.display()} · ${payment.method}", color = Muted, style = MaterialTheme.typography.bodySmall)
            Text("Ref ${payment.reference}", color = Muted, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable fun PaymentHistoryScreen(state: CareUiState, nav: CareNavigator) {
    val payments = state.payments.sortedByDescending { it.paidOn }
    CareCard {
        Eyebrow("TOTAL PAID · EXAMPLE")
        Text(dollars(payments.sumOf { it.amountUsd }), style = MaterialTheme.typography.headlineLarge)
        Text("${payments.size} payments", color = Muted)
    }
    if (payments.isEmpty()) StateCard("No payments yet", "Payments recorded by your installer appear here.", icon = CareIcons.Payment, tone = Tone.INFO)
    payments.groupBy { it.paidOn.year }.forEach { (year, list) ->
        SectionTitle(year.toString())
        CareCard {
            list.forEachIndexed { index, payment ->
                Column(Modifier.fillMaxWidth()) {
                    PaymentRow(payment)
                    state.invoices.firstOrNull { it.id == payment.invoiceId }?.let { invoice ->
                        TextButton({ nav.open(Destination.INVOICE, invoice.id) }, Modifier.heightIn(min = Spacing.touch)) {
                            Text("View ${invoice.id}")
                        }
                    }
                }
                if (index < list.lastIndex) HorizontalDivider()
            }
        }
    }
}

@Composable fun PaymentInstructionsScreen(state: CareUiState) {
    val instructions = state.instructions
    if (instructions == null) { StateCard("Instructions unavailable", "Contact your installer for payment details.", icon = CareIcons.Payment); return }
    if (instructions.illustrative) NoticeBanner("Example details only",
        "These are not real accounts. Do not send money using them. Your installer will give you verified payment details.", Tone.CRITICAL, CareIcons.Alert)
    CareCard {
        Eyebrow("PAY TO")
        Text(instructions.payee, style = MaterialTheme.typography.headlineMedium)
        Text(instructions.referenceHint, color = Muted)
    }
    instructions.methods.forEach { method ->
        CareCard {
            Text(method.title, style = MaterialTheme.typography.titleLarge)
            method.lines.forEach { (k, v) -> DetailRow(k, v) }
        }
    }
    Text("Payments are confirmed by your installer. This app cannot take payments.", color = Muted, style = MaterialTheme.typography.bodySmall)
}
