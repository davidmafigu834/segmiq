package com.segmiq.solarcare.ui.screens

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.segmiq.solarcare.domain.*
import com.segmiq.solarcare.ui.CareUiState
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.navigation.CareNavigator
import com.segmiq.solarcare.ui.navigation.Destination
import com.segmiq.solarcare.ui.theme.*
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

const val MAX_PHOTOS = 3

@Composable fun RequestStatus.color() = when (this) {
    RequestStatus.SIMULATED -> CareTheme.colors.warning
    RequestStatus.RESOLVED -> CareTheme.colors.positive
    else -> CareTheme.colors.accent
}

@Composable fun SupportScreen(state: CareUiState, nav: CareNavigator) {
    val installation = state.selected ?: return
    val installer = installation.installer
    ServicePanel {
        Eyebrow("YOUR INSTALLER")
        Text(installer.name, style = MaterialTheme.typography.headlineMedium)
        Text(installer.contact.hours, color = MaterialTheme.colorScheme.onSurfaceVariant)
        ContactActions(installer)
    }
    CareCard {
        Text("How can we help?", style = MaterialTheme.typography.titleLarge)
        ActionRow("Book maintenance", "Cleaning, inspection or a battery check", CareIcons.Calendar, { nav.open(Destination.MAINTENANCE) })
        ActionRow("Report an inverter problem", "Fault codes, alarms or no power", CareIcons.Alert, { nav.open(Destination.FAULT) })
        ActionRow("Ask a question", "Billing, energy use or your system", CareIcons.Chat, { nav.open(Destination.QUESTION) })
    }
    SectionTitle("Your requests", if (state.requests.isNotEmpty()) "See all" else null) { nav.open(Destination.REQUESTS) }
    if (state.requests.isEmpty()) CareCard { Text("No requests yet", style = MaterialTheme.typography.titleMedium); Text("Requests you create appear here so you can track them.", color = Muted) }
    state.requests.sortedByDescending { it.createdAt }.take(3).forEach { RequestCard(it) { nav.open(Destination.REQUEST, it.id) } }
    Text("In the demo, new requests are saved on this device only and are not sent to your installer.", color = Muted, style = MaterialTheme.typography.bodySmall)
}

@Composable private fun ContactActions(installer: Installer) {
    val context = LocalContext.current
    val contact = installer.contact
    var notice by remember { mutableStateOf<Pair<String, String>?>(null) }
    fun launch(method: String, intent: Intent) {
        if (contact.illustrative) {
            notice = "Demo contact" to "${installer.name}'s details are examples, so no $method was started. With a real account this opens your phone's $method app."
            return
        }
        try { context.startActivity(intent) } catch (_: ActivityNotFoundException) {
            notice = "No app available" to "This device has no app that can start a $method."
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        contact.phone?.let { phone ->
            Button({ launch("call", Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))) }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) {
                Icon(CareIcons.Phone, null, Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)); Text("Call $phone")
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            contact.whatsApp?.let { number ->
                OutlinedButton({ launch("WhatsApp message", Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/${number.filter(Char::isDigit)}"))) },
                    Modifier.weight(1f).heightIn(min = Spacing.touch), contentPadding = PaddingValues(horizontal = 10.dp)) {
                    Icon(CareIcons.Chat, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("WhatsApp", maxLines = 1)
                }
            }
            contact.email?.let { email ->
                OutlinedButton({ launch("email", Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$email"))) },
                    Modifier.weight(1f).heightIn(min = Spacing.touch), contentPadding = PaddingValues(horizontal = 10.dp)) {
                    Icon(CareIcons.Document, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("Email", maxLines = 1)
                }
            }
        }
        if (contact.illustrative) Text("Example contact details · actions are simulated in the demo.", color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodySmall)
    }
    notice?.let { (title, body) ->
        AlertDialog(onDismissRequest = { notice = null },
            confirmButton = { TextButton({ notice = null }) { Text("OK") } },
            title = { Text(title) }, text = { Text(body) })
    }
}

@Composable private fun RequestCard(request: ServiceRequest, onClick: () -> Unit) {
    CareCard(onClick = onClick, onClickLabel = "Open request ${request.id}") {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            IconDisk(requestIcon(request.type), request.status.color())
            Column(Modifier.weight(1f)) {
                Text(request.title, style = MaterialTheme.typography.titleMedium)
                Text("${request.id} · ${request.type.label} · ${request.createdAt.toLocalDate().display()}", color = Muted, style = MaterialTheme.typography.bodySmall)
            }
        }
        StatusPill(request.status.label, request.status.color())
    }
}
private fun requestIcon(type: RequestType) = when (type) {
    RequestType.MAINTENANCE -> CareIcons.Calendar
    RequestType.FAULT -> CareIcons.Alert
    RequestType.QUESTION -> CareIcons.Chat
}

/** Navigates to the new request once and replaces the form in the back stack. */
@Composable private fun OnCreated(state: CareUiState, nav: CareNavigator, onConsumed: () -> Unit) {
    val id = state.createdRequestId
    LaunchedEffect(id) { if (id != null) { nav.replace(Destination.REQUEST, id); onConsumed() } }
}

@Composable private fun FormFooter(state: CareUiState, label: String, enabled: Boolean, onSubmit: () -> Unit) {
    state.formError?.let { NoticeBanner("Couldn't save the request", it, Tone.CRITICAL, CareIcons.Alert) }
    val keyboard = LocalSoftwareKeyboardController.current
    Button({ keyboard?.hide(); onSubmit() }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch), enabled = enabled && !state.submitting) {
        if (state.submitting) { CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp); Spacer(Modifier.width(8.dp)) }
        Text(label)
    }
    Text("Demo: this saves a simulated request on this device. Nothing is sent to ${state.selected?.installerName ?: "your installer"}.",
        color = Muted, style = MaterialTheme.typography.bodySmall)
}

@Composable private fun Choices(title: String, options: List<String>, selected: String, onSelect: (String) -> Unit) {
    Text(title, style = MaterialTheme.typography.titleSmall)
    FilterRow(options, selected, onSelect)
}

private val SERVICES = listOf("Panel cleaning", "Annual inspection", "Battery health check", "Inverter check")
private val WINDOWS = listOf("Morning", "Midday", "Afternoon")

@OptIn(ExperimentalMaterial3Api::class)
@Composable fun MaintenanceScreen(state: CareUiState, nav: CareNavigator, onSubmit: (MaintenanceDraft) -> Unit, onConsumed: () -> Unit, onEdit: () -> Unit) {
    OnCreated(state, nav, onConsumed)
    var service by rememberSaveable { mutableStateOf(SERVICES.first()) }
    var dateEpoch by rememberSaveable { mutableLongStateOf(state.today.plusDays(3).toEpochDay()) }
    var window by rememberSaveable { mutableStateOf(WINDOWS.first()) }
    var notes by rememberSaveable { mutableStateOf("") }
    var picking by rememberSaveable { mutableStateOf(false) }
    val date = LocalDate.ofEpochDay(dateEpoch)
    CareCard {
        Eyebrow("BOOK MAINTENANCE", Lime)
        Text("Choose a service and a time that suits you. Your installer confirms the final appointment.", color = Muted)
        Choices("Service", SERVICES, service) { service = it; onEdit() }
        Text("Preferred date", style = MaterialTheme.typography.titleSmall)
        OutlinedButton({ picking = true }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) {
            Icon(CareIcons.Calendar, null, Modifier.size(18.dp)); Spacer(Modifier.width(8.dp)); Text(date.display())
        }
        Choices("Time window", WINDOWS, window) { window = it; onEdit() }
        OutlinedTextField(notes, { notes = it.take(500); onEdit() }, Modifier.fillMaxWidth(), label = { Text("Access notes (optional)") }, minLines = 3)
    }
    FormFooter(state, "Save maintenance request", true) { onSubmit(MaintenanceDraft(service, date, window, notes.trim())) }
    if (picking) {
        val todayMillis = state.today.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli()
        val pickerState = rememberDatePickerState(initialSelectedDateMillis = date.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli(),
            selectableDates = object : SelectableDates {
                override fun isSelectableDate(utcTimeMillis: Long) = utcTimeMillis >= todayMillis
                override fun isSelectableYear(year: Int) = year >= state.today.year
            })
        DatePickerDialog(onDismissRequest = { picking = false },
            confirmButton = { TextButton({
                pickerState.selectedDateMillis?.let { dateEpoch = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toEpochDay(); onEdit() }
                picking = false }) { Text("Choose") } },
            dismissButton = { TextButton({ picking = false }) { Text("Cancel") } }) { DatePicker(pickerState) }
    }
}

private val FAULT_CATEGORIES = listOf("Inverter alarm", "No power", "Battery not charging", "Low production", "Monitoring offline", "Other")
private val STARTED = listOf("Just now", "Today", "Yesterday", "This week", "Longer")

@Composable fun FaultScreen(state: CareUiState, nav: CareNavigator, onSubmit: (FaultDraft) -> Unit, onConsumed: () -> Unit, onEdit: () -> Unit) {
    OnCreated(state, nav, onConsumed)
    var category by rememberSaveable { mutableStateOf(FAULT_CATEGORIES.first()) }
    var code by rememberSaveable { mutableStateOf("") }
    var started by rememberSaveable { mutableStateOf(STARTED[1]) }
    var description by rememberSaveable { mutableStateOf("") }
    var photos by rememberSaveable { mutableStateOf("") }
    val photoList = photos.split('\n').filter { it.isNotBlank() }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(MAX_PHOTOS)) { uris ->
        photos = (photoList + uris.map { it.toString() }).distinct().take(MAX_PHOTOS).joinToString("\n")
        onEdit()
    }
    NoticeBanner("Safety first", "If you see smoke, sparks or a burning smell, switch off at the isolator if it is safe and keep away from the equipment.",
        Tone.CRITICAL, CareIcons.Alert)
    CareCard {
        Eyebrow("REPORT A PROBLEM", Lime)
        Text("${state.selected?.inverterLabel ?: "Inverter"} · ${state.selected?.location ?: ""}", color = Muted)
        Choices("What's happening?", FAULT_CATEGORIES, category) { category = it; onEdit() }
        OutlinedTextField(code, { code = it.take(24); onEdit() }, Modifier.fillMaxWidth(), singleLine = true,
            label = { Text("Fault code on the display (optional)") }, placeholder = { Text("e.g. F13") })
        Choices("When did it start?", STARTED, started) { started = it; onEdit() }
        OutlinedTextField(description, { description = it.take(1000); onEdit() }, Modifier.fillMaxWidth(), minLines = 4,
            label = { Text("Describe the problem") },
            supportingText = { Text(if (description.trim().length < 10) "At least 10 characters" else "${description.length}/1000") })
        Text("Photos (${photoList.size}/$MAX_PHOTOS)", style = MaterialTheme.typography.titleSmall)
        if (photoList.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            photoList.forEach { uri ->
                Box(Modifier.size(84.dp)) {
                    AsyncImage(uri, "Attached photo", Modifier.matchParentSize().clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant), contentScale = ContentScale.Crop)
                    TextButton({ photos = (photoList - uri).joinToString("\n"); onEdit() }, Modifier.align(Alignment.TopEnd)) { Text("✕") }
                }
            }
        }
        OutlinedButton({ picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            Modifier.fillMaxWidth().heightIn(min = Spacing.touch), enabled = photoList.size < MAX_PHOTOS) { Text("Attach a photo") }
        Text("A photo of the inverter display helps your installer. In the demo, photos stay on this device.", color = Muted, style = MaterialTheme.typography.bodySmall)
    }
    FormFooter(state, "Save fault report", description.trim().length >= 10) {
        onSubmit(FaultDraft(category, code.trim(), started, description.trim(), photoList.mapIndexed { i, uri -> Attachment(uri, "Photo ${i + 1}") }))
    }
}

private val TOPICS = listOf("My system", "Billing", "Energy use", "Warranty", "Other")

@Composable fun QuestionScreen(state: CareUiState, nav: CareNavigator, onSubmit: (QuestionDraft) -> Unit, onConsumed: () -> Unit, onEdit: () -> Unit) {
    OnCreated(state, nav, onConsumed)
    var topic by rememberSaveable { mutableStateOf(TOPICS.first()) }
    var message by rememberSaveable { mutableStateOf("") }
    CareCard {
        Eyebrow("ASK A QUESTION", Lime)
        Choices("Topic", TOPICS, topic) { topic = it; onEdit() }
        OutlinedTextField(message, { message = it.take(1000); onEdit() }, Modifier.fillMaxWidth(), minLines = 5, label = { Text("Your question") },
            supportingText = { Text(if (message.trim().length < 10) "At least 10 characters" else "${message.length}/1000") })
    }
    FormFooter(state, "Save question", message.trim().length >= 10) { onSubmit(QuestionDraft(topic, message.trim())) }
}

@Composable fun RequestsScreen(state: CareUiState, nav: CareNavigator) {
    var filter by rememberSaveable { mutableStateOf("Open") }
    FilterRow(listOf("Open", "Closed", "All"), filter) { filter = it }
    val shown = state.requests.filter { when (filter) { "Open" -> it.status.open; "Closed" -> !it.status.open; else -> true } }
        .sortedByDescending { it.createdAt }
    if (shown.isEmpty()) StateCard(if (filter == "Open") "No open requests" else "No requests here",
        "Book maintenance, report a problem or ask a question from Support.", "New request", { nav.openTopLevel(Destination.SUPPORT) },
        CareIcons.Support, Tone.INFO)
    shown.forEach { RequestCard(it) { nav.open(Destination.REQUEST, it.id) } }
}

@Composable fun RequestScreen(state: CareUiState, id: String?, nav: CareNavigator) {
    val request = state.requests.firstOrNull { it.id == id }
    if (request == null) { NotFound("Request not found", "It may belong to another installation.") { nav.open(Destination.REQUESTS) }; return }
    if (request.simulatedSubmission) NoticeBanner("Simulated request", "Saved on this device only. It has not been sent to ${state.selected?.installerName ?: "your installer"}.",
        Tone.WARNING, CareIcons.Alert)
    CareCard {
        Eyebrow("${request.type.label.uppercase()} · ${request.id}")
        Text(request.title, style = MaterialTheme.typography.headlineMedium)
        StatusPill(request.status.label, request.status.color())
        Text(request.description)
        DetailRow("Created", request.createdAt.display())
        request.preferredDate?.let { DetailRow("Preferred date", it.display() + (request.timeWindow?.let { w -> " · $w" } ?: "")) }
        request.faultCode?.takeIf { it.isNotBlank() }?.let { DetailRow("Fault code", it) }
    }
    if (request.attachments.isNotEmpty()) CareCard {
        Text("Photos", style = MaterialTheme.typography.titleLarge)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            request.attachments.forEach { a ->
                AsyncImage(a.uri, a.label, Modifier.size(96.dp).clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant),
                    contentScale = ContentScale.Crop)
            }
        }
    }
    CareCard {
        Text("Timeline", style = MaterialTheme.typography.titleLarge)
        request.events.sortedBy { it.at }.forEachIndexed { index, event ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                IconDisk(if (index == request.events.lastIndex) CareIcons.Bolt else CareIcons.Check, request.status.color(), size = 32.dp)
                Column(Modifier.weight(1f)) {
                    Text(event.title, style = MaterialTheme.typography.titleSmall)
                    Text(event.at.display(), color = Muted, style = MaterialTheme.typography.bodySmall)
                    Text(event.detail, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
    OutlinedButton({ nav.openTopLevel(Destination.SUPPORT) }, Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Contact your installer") }
}
