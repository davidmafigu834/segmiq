package com.segmiq.sales.features.inbox

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Event
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.HomeWork
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.segmiq.sales.core.bootstrap.Experience
import com.segmiq.sales.core.bootstrap.LiveModule
import com.segmiq.sales.core.design.SegmiqBrandLogo
import com.segmiq.sales.core.estate.CopilotDraftNotice
import com.segmiq.sales.core.estate.ROUTE_SCHEDULE_VIEWING
import com.segmiq.sales.core.inbox.*
import com.segmiq.sales.core.live.CopilotAction
import com.segmiq.sales.features.live.FollowUpDateDialog
import com.segmiq.sales.ui.theme.*
import kotlinx.coroutines.delay
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InboxDirectoryScreen(vm: InboxViewModel, go: (String) -> Unit) {
    SegmiQSalesTheme(darkTheme = true) {
        val state by vm.directory.collectAsStateWithLifecycle()
        var query by rememberSaveable { mutableStateOf("") }
        var searching by rememberSaveable { mutableStateOf(false) }
        var debounced by rememberSaveable { mutableStateOf("") }
        var filter by rememberSaveable { mutableStateOf(InboxFilter.ALL.name) }
        val selected = InboxFilter.entries.firstOrNull { it.name == filter } ?: InboxFilter.ALL
        val zone = ZoneId.systemDefault()
        LaunchedEffect(query) {
            delay(180)
            debounced = query
        }
        LaunchedEffect(Unit) { if (state.conversations.isEmpty()) vm.loadDirectory() }
        val lifecycle = LocalLifecycleOwner.current.lifecycle
        DisposableEffect(lifecycle) {
            val observer = LifecycleEventObserver { _, event ->
                if (event == Lifecycle.Event.ON_RESUME && vm.directory.value.conversations.isNotEmpty()) vm.loadDirectory()
            }
            lifecycle.addObserver(observer)
            onDispose { lifecycle.removeObserver(observer) }
        }
        val rows = state.conversations.filter { inboxVisible(it, selected, debounced, vm.userId) }
        val unreadChats = state.conversations.count { it.unread > 0 }
        Surface(Modifier.fillMaxSize(), color = Ink) {
            Column(Modifier.fillMaxSize()) {
                InboxListHeader(searching, query, { query = it }, { searching = it; if (!it) query = "" }, vm::loadDirectory)
                InboxFilters(selected, unreadChats) { filter = it.name }
                Box(Modifier.weight(1f).fillMaxWidth()) {
                    when {
                        state.loading && state.conversations.isEmpty() -> InboxSkeleton()
                        state.error != null && state.conversations.isEmpty() -> Column(Modifier.padding(16.dp)) {
                            Text(state.error!!, color = Color(0xFFFFDADC), modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite })
                            TextButton(vm::loadDirectory) { Text("Retry") }
                        }
                        rows.isEmpty() -> InboxEmpty(
                            if (debounced.isNotBlank() || selected != InboxFilter.ALL) "No conversations" else "No conversations yet",
                            if (debounced.isNotBlank()) "Nothing you can open matches that search."
                            else if (selected != InboxFilter.ALL) "Nothing in this filter."
                            else "WhatsApp conversations assigned to you will appear here.",
                        )
                        else -> PullToRefreshBox(state.refreshing, vm::loadDirectory, Modifier.fillMaxSize()) {
                            LazyColumn(Modifier.fillMaxSize()) {
                                items(rows, key = { it.id }) { row ->
                                    ConversationRow(row, zone) { go("live/inbox/${Uri.encode(row.id)}") }
                                    HorizontalDivider(color = Color(0xFF1C2420), thickness = 0.5.dp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InboxThreadScreen(
    vm: InboxViewModel,
    leadId: String,
    onBack: () -> Unit = {},
    experience: Experience = Experience.GENERAL,
    zone: ZoneId = ZoneId.systemDefault(),
    canScheduleViewing: Boolean = false,
    canOpenProperties: Boolean = false,
    canModifyLead: Boolean = true,
    go: (String) -> Unit,
) {
    SegmiQSalesTheme(darkTheme = true) {
        val state by vm.thread.collectAsStateWithLifecycle()
        val copilot by vm.copilot.collectAsStateWithLifecycle()
        val contextState by vm.context.collectAsStateWithLifecycle()
        var draft by rememberSaveable(leadId) { mutableStateOf("") }
        var sentSnapshot by remember(leadId) { mutableStateOf<String?>(null) }
        var intelligence by rememberSaveable(leadId) { mutableStateOf(false) }
        var tab by rememberSaveable(leadId) { mutableIntStateOf(0) }
        var contextOpen by rememberSaveable(leadId) { mutableStateOf(false) }
        var menu by remember { mutableStateOf(false) }
        var attach by remember { mutableStateOf(false) }
        var noteOpen by remember { mutableStateOf(false) }
        var note by rememberSaveable(leadId) { mutableStateOf("") }
        var followOpen by remember { mutableStateOf(false) }
        var pendingAction by remember { mutableStateOf<Pair<String, CopilotAction>?>(null) }
        val list = rememberLazyListState()
        val motion = rememberMotion()
        val context = LocalContext.current
        LaunchedEffect(leadId) { vm.open(leadId) }
        val lifecycle = LocalLifecycleOwner.current.lifecycle
        DisposableEffect(lifecycle, leadId) {
            val observer = LifecycleEventObserver { _, event ->
                if (event == Lifecycle.Event.ON_RESUME && vm.thread.value.messages.isNotEmpty() && vm.thread.value.leadId == leadId) vm.open(leadId)
            }
            lifecycle.addObserver(observer)
            onDispose { lifecycle.removeObserver(observer) }
        }
        LaunchedEffect(state.sending, state.sendFailed, state.sendNote) {
            val snapshot = sentSnapshot ?: return@LaunchedEffect
            if (!state.sending && state.sendNote != null && !state.sendFailed && draft == snapshot) draft = ""
            if (!state.sending) sentSnapshot = null
        }
        LaunchedEffect(state.messages.lastOrNull()?.id, state.paging) {
            if (state.paging || state.messages.isEmpty()) return@LaunchedEffect
            val last = list.layoutInfo.totalItemsCount - 1
            if (last < 0) return@LaunchedEffect
            val visible = list.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: -1
            if (visible < 0 || visible >= last - 2) {
                if (motion) list.animateScrollToItem(last) else list.scrollToItem(last)
            }
        }
        val connection = connectionOf(state.loaded, state.isWhatsApp, state.sessionOpen)
        val name = state.name?.takeIf { it.isNotBlank() } ?: state.conversation?.let { conversationName(it) } ?: "Conversation"
        val phone = state.phone ?: state.conversation?.phone
        val headline = contextHeadline(state.conversation)
        val actions = inboxQuickActions(experience.name, !phone.isNullOrBlank(), canModifyLead, canScheduleViewing, canOpenProperties)
        Surface(Modifier.fillMaxSize(), color = Ink) {
            Column(Modifier.fillMaxSize().imePadding()) {
                ConversationHeader(name, phone, connection, onBack, menu, { menu = it }) { action ->
                    menu = false
                    when (action) {
                        "lead" -> go("live/lead/${Uri.encode(leadId)}")
                        "call" -> phone?.let { dial(context, it) }
                        "note" -> noteOpen = true
                        "followup" -> followOpen = true
                    }
                }
                connectionBanner(connection)?.let { copy ->
                    Text(copy, Modifier.fillMaxWidth().background(Color(0xFF3A2424)).padding(horizontal = 16.dp, vertical = 8.dp)
                        .semantics { liveRegion = LiveRegionMode.Polite }, color = Color(0xFFFFDADC), style = MaterialTheme.typography.bodySmall)
                }
                if (headline != null) ContextStrip(headline, state.conversation, experience.name, contextOpen) { contextOpen = !contextOpen }
                Box(Modifier.weight(1f)) {
                    ChatWallpaper(Modifier.matchParentSize())
                    LazyColumn(Modifier.fillMaxSize(), state = list, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (state.hasMore) item {
                            TextButton({ vm.open(leadId, state.nextBefore) }, enabled = !state.paging, modifier = Modifier.fillMaxWidth()) {
                                Text(if (state.paging) "Loading older messages" else "Older messages")
                            }
                        }
                        if (state.loading && state.messages.isEmpty()) item { InboxSkeleton() }
                        state.error?.takeIf { state.messages.isEmpty() }?.let { message ->
                            item {
                                Text(
                                    if (state.unavailable) "This conversation isn't available to your account." else message,
                                    color = WarmWhite,
                                    modifier = Modifier.padding(12.dp).semantics { liveRegion = LiveRegionMode.Polite },
                                )
                                if (!state.unavailable) TextButton({ vm.open(leadId) }) { Text("Retry") }
                            }
                        }
                        if (state.loaded && state.error == null && state.messages.isEmpty()) item {
                            Text("No messages yet.", Modifier.padding(16.dp), color = Muted, style = MaterialTheme.typography.bodyLarge)
                        }
                        val rows = chatRows(state.messages, zone)
                        items(rows, key = { it.key }) { row ->
                            when (row) {
                                is ChatEntry.Day -> Text(row.label, Modifier.fillMaxWidth().padding(vertical = 6.dp), color = Muted,
                                    style = MaterialTheme.typography.labelMedium, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                                is ChatEntry.Bubble -> MessageBubble(row.message, zone)
                            }
                        }
                    }
                    state.sendNote?.let { noteText ->
                        Column(
                            Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Color(0xFF241818)).padding(horizontal = 16.dp, vertical = 6.dp),
                        ) {
                            Text(
                                if (state.sendFailed) "Message wasn't sent. $noteText" else noteText,
                                color = if (state.sendFailed) Color(0xFFFFB4B4) else Muted,
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                            )
                            Row {
                                if (state.sendFailed) TextButton({
                                    sentSnapshot = draft
                                    vm.send(leadId, draft)
                                }, enabled = draft.isNotBlank() && state.sessionOpen && !state.sending) { Text("Retry") }
                                TextButton(vm::dismissSendNote) { Text("Dismiss") }
                            }
                        }
                    }
                }
                if (actions.isNotEmpty()) QuickActions(actions) { id ->
                    when (id) {
                        "lead" -> go("live/lead/${Uri.encode(leadId)}")
                        "call" -> phone?.let { dial(context, it) }
                        "note" -> noteOpen = true
                        "followup" -> followOpen = true
                        "viewing" -> go("$ROUTE_SCHEDULE_VIEWING?buyerName=${Uri.encode(name)}")
                        "properties" -> go(LiveModule.PROPERTIES.route)
                    }
                }
                IntelligenceBar(qualificationCaption(state.conversation?.score, state.conversation?.scoreLabel)) {
                    intelligence = true
                    tab = 0
                    vm.loadContext(leadId)
                    vm.loadCopilot(leadId)
                }
                if (state.replies.isNotEmpty()) {
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        state.replies.take(6).forEach { reply ->
                            SuggestionChip(onClick = { draft = if (draft.isBlank()) reply.body else "$draft ${reply.body}" }, label = { Text(reply.title, maxLines = 1) })
                        }
                    }
                }
                Composer(
                    draft = draft,
                    onDraft = { draft = it },
                    sending = state.sending,
                    canSend = state.sessionOpen && draft.isNotBlank() && !state.sending,
                    onSend = {
                        if (state.sending || draft.isBlank() || !state.sessionOpen) return@Composer
                        sentSnapshot = draft
                        vm.send(leadId, draft)
                    },
                    onAttach = { attach = true },
                    onCopilot = { intelligence = true; tab = 2; vm.loadContext(leadId); vm.loadCopilot(leadId) },
                )
            }
        }
        if (intelligence) IntelligenceSheet(
            name = name,
            phone = phone,
            experience = experience.name,
            zone = zone,
            tab = tab,
            onTab = { tab = it },
            thread = state,
            contextState = contextState,
            copilot = copilot,
            onDismiss = { intelligence = false },
            onRetryCopilot = { vm.loadCopilot(leadId) },
            onInsert = { text -> draft = if (draft.isBlank()) text else "$draft $text"; intelligence = false },
            onReview = { itemId, action -> pendingAction = itemId to action },
            onLead = { intelligence = false; go("live/lead/${Uri.encode(leadId)}") },
        )
        pendingAction?.let { (itemId, action) ->
            AlertDialog(
                onDismissRequest = { pendingAction = null },
                title = { Text(actionLabel(action)) },
                text = { Text("This updates the suggestion in SegmiQ. It does not send a WhatsApp message.") },
                confirmButton = {
                    TextButton({
                        val until = if (action == CopilotAction.SNOOZE) Instant.now().plusSeconds(24 * 60 * 60).toString() else null
                        vm.reviewCopilot(leadId, itemId, action, until)
                        pendingAction = null
                    }) { Text(if (action == CopilotAction.SNOOZE) "Snooze until tomorrow" else "Confirm") }
                },
                dismissButton = { TextButton({ pendingAction = null }) { Text("Cancel") } },
            )
        }
        if (attach) AlertDialog(
            onDismissRequest = { attach = false },
            title = { Text("Attachments") },
            text = { Text("Photo and document sending is not available from this phone. Received files stay labelled in the conversation.") },
            confirmButton = { TextButton({ attach = false }) { Text("Close") } },
        )
        if (noteOpen) AlertDialog(
            onDismissRequest = { noteOpen = false },
            title = { Text("Internal note") },
            text = {
                OutlinedTextField(note, { note = it.take(2000) }, Modifier.fillMaxWidth(), placeholder = { Text("Note for your team") }, minLines = 3)
            },
            confirmButton = {
                TextButton({
                    vm.addNote(leadId, note)
                    note = ""
                    noteOpen = false
                }, enabled = note.isNotBlank()) { Text("Save note") }
            },
            dismissButton = { TextButton({ noteOpen = false }) { Text("Cancel") } },
        )
        if (followOpen) FollowUpDateDialog(null, zone, { followOpen = false }) { date ->
            vm.setFollowUp(leadId, date)
            followOpen = false
        }
        contextState.actionNote?.let { saved ->
            AlertDialog(
                onDismissRequest = vm::dismissContextNote,
                text = { Text(saved) },
                confirmButton = { TextButton(vm::dismissContextNote) { Text("OK") } },
            )
        }
    }
}

@Composable
private fun InboxListHeader(searching: Boolean, query: String, onQuery: (String) -> Unit, onSearching: (Boolean) -> Unit, onRefresh: () -> Unit) {
    Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            SegmiqBrandLogo(Modifier.height(26.dp).width(118.dp), description = "SegmiQ")
            Spacer(Modifier.width(10.dp))
            Text("Inbox", Modifier.weight(1f), style = MaterialTheme.typography.headlineSmall, color = WarmWhite)
            IconButton({ onSearching(!searching) }) { Icon(if (searching) Icons.Rounded.Close else Icons.Rounded.Search, if (searching) "Close search" else "Search conversations", tint = WarmWhite) }
            IconButton(onRefresh) { Icon(Icons.Rounded.Refresh, "Refresh conversations", tint = WarmWhite) }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("WhatsApp", color = Lime, style = MaterialTheme.typography.labelLarge)
            Text("Your conversations", color = Muted, style = MaterialTheme.typography.bodySmall)
        }
        if (searching) {
            OutlinedTextField(
                query, onQuery, Modifier.fillMaxWidth().padding(top = 8.dp).testTag("inbox-search"),
                placeholder = { Text("Search conversations") }, singleLine = true,
                trailingIcon = { if (query.isNotEmpty()) IconButton({ onQuery("") }) { Icon(Icons.Rounded.Close, "Clear search") } },
                shape = RoundedCornerShape(16.dp),
            )
        }
    }
}

@Composable
private fun InboxFilters(selected: InboxFilter, unreadChats: Int, onSelect: (InboxFilter) -> Unit) {
    Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        InboxFilter.entries.forEach { entry ->
            val label = entry.name.lowercase().replaceFirstChar { it.uppercase() }
            val count = if (entry == InboxFilter.UNREAD && unreadChats > 0) unreadChats else null
            val on = selected == entry
            Surface(
                onClick = { onSelect(entry) },
                shape = RoundedCornerShape(20.dp),
                color = if (on) Lime else Color(0xFF1A221C),
                contentColor = if (on) Ink else WarmWhite,
                modifier = Modifier.heightIn(min = 36.dp).testTag("inbox-filter-$label"),
            ) {
                Text(
                    if (count != null) "$label $count" else label,
                    Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    style = MaterialTheme.typography.labelLarge,
                )
            }
        }
    }
}

@Composable
private fun ConversationRow(row: InboxConversationDto, zone: ZoneId, onClick: () -> Unit) {
    val unread = row.unread > 0
    val name = conversationName(row)
    Row(
        Modifier.fillMaxWidth().heightIn(min = 72.dp).clickable(onClick = onClick).semantics(mergeDescendants = true) {
            contentDescription = "$name. ${row.lastMessage}. ${if (unread) "${row.unread} unread" else "read"}"
        }.testTag("inbox-row-${row.id}").padding(horizontal = 16.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        InitialsAvatar(name, 48.dp)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(name, maxLines = 1, overflow = TextOverflow.Ellipsis, color = WarmWhite,
                style = MaterialTheme.typography.titleMedium, fontWeight = if (unread) FontWeight.Bold else FontWeight.Medium)
            Text(row.lastMessage.ifBlank { "No message text" }, maxLines = 1, overflow = TextOverflow.Ellipsis,
                color = if (unread) WarmWhite.copy(alpha = 0.92f) else Muted, style = MaterialTheme.typography.bodyMedium)
            val meta = listOfNotNull(conversationStatusLabel(row.conversationStatus), row.assignee?.name?.takeIf { it.isNotBlank() }?.let { "Assigned to $it" })
            if (meta.isNotEmpty()) Text(meta.joinToString(" · "), maxLines = 1, overflow = TextOverflow.Ellipsis, color = Muted, style = MaterialTheme.typography.labelSmall)
        }
        Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(listStamp(row.lastMessageAt, zone).orEmpty(), color = if (unread) Lime else Muted, style = MaterialTheme.typography.labelMedium)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(Icons.AutoMirrored.Rounded.Chat, "WhatsApp", Modifier.size(14.dp), tint = Color(0xFF7DCEA0))
                if (unread) UnreadBadge(row.unread)
            }
        }
    }
}

@Composable
private fun ConversationHeader(
    name: String,
    phone: String?,
    connection: InboxConnection,
    onBack: () -> Unit,
    menu: Boolean,
    onMenu: (Boolean) -> Unit,
    onAction: (String) -> Unit,
) {
    Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back", tint = WarmWhite) }
        InitialsAvatar(name, 40.dp)
        Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
            Text(name, maxLines = 1, overflow = TextOverflow.Ellipsis, color = WarmWhite, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            val status = when (connection) {
                InboxConnection.CONNECTED -> if (phone != null) "WhatsApp" else "WhatsApp"
                InboxConnection.DISCONNECTED -> "WhatsApp disconnected"
                InboxConnection.SENDING_UNAVAILABLE -> "Sending unavailable"
                InboxConnection.UNKNOWN -> "Loading conversation"
            }
            Text(status, maxLines = 1, overflow = TextOverflow.Ellipsis, color = Muted, style = MaterialTheme.typography.bodySmall)
        }
        if (!phone.isNullOrBlank()) IconButton({ onAction("call") }) { Icon(Icons.Rounded.Call, "Call", tint = WarmWhite) }
        Box {
            IconButton({ onMenu(!menu) }) { Icon(Icons.Rounded.MoreVert, "More conversation actions", tint = WarmWhite) }
            DropdownMenu(menu, { onMenu(false) }, containerColor = Charcoal) {
                DropdownMenuItem(text = { Text("View lead") }, onClick = { onAction("lead") })
                DropdownMenuItem(text = { Text("Add note") }, onClick = { onAction("note") })
                DropdownMenuItem(text = { Text("Follow-up") }, onClick = { onAction("followup") })
                DropdownMenuItem(
                    text = { Text("Transfer to support stays on SegmiQ web. This phone session is not accepted by that route.") },
                    onClick = { onMenu(false) },
                    enabled = false,
                )
            }
        }
    }
}

@Composable
private fun ContextStrip(headline: String, conversation: InboxConversationDto?, experience: String, open: Boolean, onToggle: () -> Unit) {
    Surface(onClick = onToggle, color = Color(0xFF141C18), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(if (experience == "REAL_ESTATE") Icons.Rounded.HomeWork else Icons.AutoMirrored.Rounded.Chat, null, tint = Lime, modifier = Modifier.size(18.dp))
                Text(conversation?.stageLabel?.takeIf { it.isNotBlank() } ?: "Related inquiry", Modifier.weight(1f), color = WarmWhite,
                    style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Icon(if (open) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, if (open) "Collapse inquiry" else "Expand inquiry", tint = Muted)
            }
            Text(headline, color = Muted, style = MaterialTheme.typography.bodySmall, maxLines = if (open) 6 else 1, overflow = TextOverflow.Ellipsis)
            if (open) {
                recordedFacts(conversation, null, experience).forEach { fact ->
                    Text("${fact.label}: ${fact.value}", color = WarmWhite, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable
private fun MessageBubble(message: InboxMessageDto, zone: ZoneId) {
    val side = messageSide(message.direction)
    val system = message.kind == "system" || message.kind == "internal" || side == "other"
    if (system) {
        Column(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFF1A221C)) {
                Column(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(message.systemTitle ?: if (message.kind == "internal") "Internal note" else "Update", color = Lime, style = MaterialTheme.typography.labelMedium)
                    if (message.text.isNotBlank()) Text(message.text, color = WarmWhite, style = MaterialTheme.typography.bodyMedium)
                    clockLabel(message.createdAt, zone)?.let { Text(it, color = Muted, style = MaterialTheme.typography.labelSmall) }
                }
            }
        }
        return
    }
    val mine = side == "sent"
    Column(Modifier.fillMaxWidth(), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = if (mine) ForestHighlight else Color(0xFF1C2420),
            modifier = Modifier.widthIn(max = 320.dp).semantics {
                contentDescription = "${if (mine) "Sent" else "Received"} message"
            },
        ) {
            Column(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                if (message.text.isNotBlank()) Text(message.text, color = WarmWhite, style = MaterialTheme.typography.bodyLarge.copy(fontSize = 15.sp, lineHeight = 21.sp))
                if (message.mediaUrl != null || message.mediaMimeType != null || message.messageType != null) {
                    Text(
                        "Attachment${message.mediaMimeType?.let { " · $it" } ?: message.messageType?.let { " · $it" }.orEmpty()}",
                        color = Lime, style = MaterialTheme.typography.labelMedium,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(listOfNotNull(clockLabel(message.createdAt, zone), deliveryLabel(message.status)).joinToString(" · "),
                        color = if (mine) WarmWhite.copy(alpha = 0.75f) else Muted, style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}

@Composable
private fun QuickActions(actions: List<InboxQuickAction>, onClick: (String) -> Unit) {
    Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        actions.forEach { action ->
            val icon = when (action.id) {
                "call" -> Icons.Rounded.Call
                "note" -> Icons.Rounded.EditNote
                "followup" -> Icons.Rounded.Event
                "viewing" -> Icons.Rounded.Event
                "properties" -> Icons.Rounded.HomeWork
                else -> Icons.Rounded.HomeWork
            }
            Surface(onClick = { onClick(action.id) }, shape = RoundedCornerShape(16.dp), color = Color(0xFF1A221C), modifier = Modifier.heightIn(min = 40.dp)) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(icon, null, tint = Lime, modifier = Modifier.size(16.dp))
                    Text(action.label, color = WarmWhite, style = MaterialTheme.typography.labelLarge, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun IntelligenceBar(caption: String?, onClick: () -> Unit) {
    Surface(onClick = onClick, color = Color(0xFF121814), modifier = Modifier.fillMaxWidth().testTag("lead-intelligence")) {
        Row(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SegmiqBrandLogo(Modifier.size(18.dp), qOnly = true, description = null)
            Column(Modifier.weight(1f)) {
                Text("Lead intelligence", color = WarmWhite, style = MaterialTheme.typography.labelLarge)
                Text(caption ?: "Overview, activity and Sales Copilot for this conversation", color = Muted, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
            }
            Icon(Icons.Rounded.ExpandMore, null, tint = Lime)
        }
    }
}

@Composable
private fun Composer(
    draft: String,
    onDraft: (String) -> Unit,
    sending: Boolean,
    canSend: Boolean,
    onSend: () -> Unit,
    onAttach: () -> Unit,
    onCopilot: () -> Unit,
) {
    Row(
        Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 8.dp, vertical = 8.dp),
        verticalAlignment = Alignment.Bottom,
    ) {
        FilledTonalIconButton(onCopilot, Modifier.clearAndSetSemantics { contentDescription = "Sales Copilot" }) {
            SegmiqBrandLogo(Modifier.size(22.dp), qOnly = true)
        }
        IconButton(onAttach, Modifier.size(48.dp)) { Icon(Icons.Rounded.AttachFile, "Attachments", tint = WarmWhite) }
        OutlinedTextField(
            draft, onDraft,
            Modifier.weight(1f).testTag("inbox-composer").semantics { contentDescription = "Message" },
            placeholder = { Text("Message") },
            minLines = 1,
            maxLines = 5,
            enabled = !sending,
            shape = RoundedCornerShape(22.dp),
        )
        Spacer(Modifier.width(6.dp))
        FilledIconButton(onSend, enabled = canSend, modifier = Modifier.size(48.dp),
            colors = IconButtonDefaults.filledIconButtonColors(containerColor = Lime, contentColor = Ink, disabledContainerColor = Color(0xFF243028), disabledContentColor = Muted)) {
            if (sending) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = Ink)
            else Icon(Icons.AutoMirrored.Rounded.Send, "Send message")
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun IntelligenceSheet(
    name: String,
    phone: String?,
    experience: String,
    zone: ZoneId,
    tab: Int,
    onTab: (Int) -> Unit,
    thread: InboxThreadState,
    contextState: LeadContextState,
    copilot: ConversationCopilotState,
    onDismiss: () -> Unit,
    onRetryCopilot: () -> Unit,
    onInsert: (String) -> Unit,
    onReview: (String, CopilotAction) -> Unit,
    onLead: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState, containerColor = Color(0xFF101412), contentColor = WarmWhite) {
        Column(Modifier.fillMaxWidth().fillMaxHeight(0.94f).navigationBarsPadding()) {
            Text(name, Modifier.padding(horizontal = 20.dp), style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
            phone?.let { Text(it, Modifier.padding(horizontal = 20.dp), color = Muted, style = MaterialTheme.typography.bodyMedium) }
            PrimaryTabRow(tab, containerColor = Color.Transparent, contentColor = Lime) {
                listOf("Overview", "Activity", "Sales Copilot").forEachIndexed { index, label ->
                    Tab(tab == index, { onTab(index) }, text = { Text(label, maxLines = 1) })
                }
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                when (tab) {
                    0 -> OverviewPane(experience, thread, contextState, onLead)
                    1 -> ActivityPane(contextState, thread, zone)
                    else -> CopilotPane(copilot, thread.leadId.orEmpty(), zone, onRetryCopilot, onInsert, onReview)
                }
            }
        }
    }
}

@Composable
private fun OverviewPane(experience: String, thread: InboxThreadState, contextState: LeadContextState, onLead: () -> Unit) {
    if (contextState.loading) InboxSkeleton()
    contextState.error?.let { Text(it, color = Color(0xFFFFDADC)) }
    val facts = recordedFacts(thread.conversation, contextState.lead, experience)
    val caption = qualificationCaption(thread.conversation?.score, thread.conversation?.scoreLabel)
    if (caption != null) {
        Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFF243028)) {
            Column(Modifier.padding(12.dp)) {
                Text(caption, color = Lime, style = MaterialTheme.typography.titleSmall)
                Text(QUALIFICATION_NOTE, color = Muted, style = MaterialTheme.typography.bodySmall)
            }
        }
    } else Text("No qualification score is available for this conversation.", color = Muted, style = MaterialTheme.typography.bodyMedium)
    thread.conversation?.leadSummary?.takeIf { it.isNotBlank() }?.let {
        Text("Recorded summary", color = Lime, style = MaterialTheme.typography.labelLarge)
        Text(it, color = WarmWhite, style = MaterialTheme.typography.bodyMedium)
    }
    if (facts.isEmpty()) Text("No requirements are recorded.", color = Muted)
    else {
        Text("Requirements", color = Lime, style = MaterialTheme.typography.labelLarge)
        facts.chunked(2).forEach { pair ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                pair.forEach { fact ->
                    Surface(Modifier.weight(1f), shape = RoundedCornerShape(14.dp), color = Color(0xFF1A221C)) {
                        Column(Modifier.padding(12.dp)) {
                            Text(fact.label, color = Muted, style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(fact.value, color = WarmWhite, style = MaterialTheme.typography.bodyMedium, maxLines = 3, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
                if (pair.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
    contextState.lead?.follow_up_date?.takeIf { it.isNotBlank() }?.let { Text("Follow-up $it", color = WarmWhite) }
    TextButton(onLead) { Text("Open inquiry") }
}

@Composable
private fun ActivityPane(contextState: LeadContextState, thread: InboxThreadState, zone: ZoneId) {
    if (contextState.loading) InboxSkeleton()
    val events = contextState.timeline
    if (!contextState.loading && events.isEmpty()) {
        val system = thread.messages.filter { it.kind == "system" || it.kind == "internal" }
        if (system.isEmpty()) Text("No activity is recorded for this conversation.", color = Muted)
        else system.forEach { message ->
            ActivityLine(message.systemTitle ?: "Update", message.text, clockLabel(message.createdAt, zone))
        }
    }
    events.forEach { item ->
        ActivityLine(item.title, item.summary.orEmpty(), item.occurredAt?.let { listStamp(it, zone) })
    }
}

@Composable
private fun ActivityLine(title: String, detail: String, whenLabel: String?) {
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.padding(top = 6.dp).size(8.dp).clip(CircleShape).background(Lime))
        Column(Modifier.weight(1f).padding(bottom = 12.dp)) {
            Text(title, color = WarmWhite, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (detail.isNotBlank()) Text(detail, color = Muted, style = MaterialTheme.typography.bodySmall)
            whenLabel?.let { Text(it, color = Muted, style = MaterialTheme.typography.labelSmall) }
        }
    }
}

@Composable
private fun CopilotPane(
    copilot: ConversationCopilotState,
    leadId: String,
    zone: ZoneId,
    onRetry: () -> Unit,
    onInsert: (String) -> Unit,
    onReview: (String, CopilotAction) -> Unit,
) {
    val failure = copilot.error
    val loaded = copilot.value
    when {
        copilot.loading -> InboxSkeleton()
        failure != null -> {
            Text(failure, color = Color(0xFFFFDADC))
            TextButton(onRetry) { Text("Retry") }
        }
        loaded == null -> Text("Sales Copilot isn't available for this conversation.", color = Muted)
        else -> {
            val value = loaded
            Text("Suggested replies stay drafts.", color = Muted, style = MaterialTheme.typography.bodySmall)
            Text(CopilotDraftNotice(value.sendsCustomerMessage, value.simulated), color = WarmWhite, style = MaterialTheme.typography.bodyMedium)
            value.analysis?.updatedAt?.let { raw ->
                Text("Updated ${listStamp(raw, zone) ?: raw}", color = Muted, style = MaterialTheme.typography.labelSmall)
            }
            Text("Copilot summary", color = Lime, style = MaterialTheme.typography.labelLarge)
            Text(value.analysis?.summary ?: "No conversation summary is stored yet.", color = WarmWhite, style = MaterialTheme.typography.bodyMedium)
            if (value.items.isEmpty()) Text("No suggestions for this conversation.", color = Muted)
            value.items.forEach { item ->
                if (!workItemBelongs(item.leadId, leadId)) return@forEach
                Surface(shape = RoundedCornerShape(16.dp), color = Color(0xFF1A221C), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(item.title ?: item.actionType ?: "Suggestion", color = WarmWhite, style = MaterialTheme.typography.titleSmall)
                        item.reviewStatus?.let { Text(it.replaceFirstChar { c -> c.uppercase() }, color = Muted, style = MaterialTheme.typography.labelSmall) }
                        if (item.reviewStatus == "stale") Text("This suggestion is stale.", color = Color(0xFFFFB4B4), style = MaterialTheme.typography.bodySmall)
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            item.availableActions(leadId).forEach { action ->
                                TextButton({ onReview(item.id, action) }) { Text(actionLabel(action)) }
                            }
                        }
                        item.explanation?.let { Text(it, color = WarmWhite, style = MaterialTheme.typography.bodyMedium) }
                        if (item.evidence.isNotEmpty()) {
                            Text("From the conversation", color = Lime, style = MaterialTheme.typography.labelSmall)
                            item.evidence.take(3).forEach { Text(it, color = Muted, style = MaterialTheme.typography.bodySmall) }
                        }
                        if (item.missing.isNotEmpty()) Text("Missing: ${item.missing.joinToString(", ")}", color = Muted, style = MaterialTheme.typography.bodySmall)
                        suggestedReplyText(item.payload)?.let { reply ->
                            Text(reply, color = WarmWhite, style = MaterialTheme.typography.bodyMedium)
                            TextButton({ onInsert(reply) }) { Text("Insert into message") }
                        }
                    }
                }
            }
        }
    }
    copilot.note?.let { Text(it, color = Lime, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }) }
}

@Composable
private fun InitialsAvatar(name: String, size: androidx.compose.ui.unit.Dp) {
    val initials = name.split(" ").mapNotNull { it.firstOrNull()?.uppercase() }.take(2).joinToString("").ifBlank { "?" }
    val tint = listOf(ForestHighlight, Color(0xFF1E3A2F), Color(0xFF3A4A22), Color(0xFF24362C))[kotlin.math.abs(name.hashCode()) % 4]
    Surface(Modifier.size(size), shape = CircleShape, color = tint) {
        Box(contentAlignment = Alignment.Center) { Text(initials, color = WarmWhite, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall) }
    }
}

@Composable
private fun UnreadBadge(count: Int) {
    Surface(shape = CircleShape, color = Lime, modifier = Modifier.defaultMinSize(22.dp, 22.dp)) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)) {
            Text(count.toString(), color = Ink, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun InboxSkeleton() {
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        repeat(4) {
            Box(Modifier.fillMaxWidth().height(56.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF1A221C)))
        }
    }
}

@Composable
private fun InboxEmpty(title: String, message: String) {
    Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        SegmiqBrandLogo(Modifier.size(36.dp), qOnly = true)
        Text(title, color = WarmWhite, style = MaterialTheme.typography.titleMedium)
        Text(message, color = Muted, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun ChatWallpaper(modifier: Modifier) {
    Canvas(modifier.background(Ink)) {
        val step = 28.dp.toPx()
        var y = 12f
        while (y < size.height) {
            var x = 12f
            while (x < size.width) {
                drawCircle(ForestHighlight.copy(alpha = 0.35f), 1.1f, Offset(x, y))
                x += step
            }
            y += step
        }
    }
}

private sealed interface ChatEntry {
    val key: String
    data class Day(val label: String) : ChatEntry { override val key = "day-$label" }
    data class Bubble(val message: InboxMessageDto) : ChatEntry { override val key = message.id }
}

private fun chatRows(messages: List<InboxMessageDto>, zone: ZoneId): List<ChatEntry> {
    val rows = mutableListOf<ChatEntry>()
    var previous: String? = null
    messages.forEach { message ->
        val day = dayLabel(message.createdAt, zone)
        if (day != null && day != previous) {
            rows += ChatEntry.Day(day)
            previous = day
        }
        rows += ChatEntry.Bubble(message)
    }
    return rows
}

private fun actionLabel(action: CopilotAction) = when (action) {
    CopilotAction.APPROVE -> "Approve"
    CopilotAction.DISMISS -> "Dismiss"
    CopilotAction.SNOOZE -> "Snooze"
    CopilotAction.RETRY -> "Retry"
    CopilotAction.COMPLETE -> "Complete"
    CopilotAction.CHOOSE -> "Choose"
}

@Composable
private fun rememberMotion(): Boolean {
    val context = LocalContext.current
    return remember {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f
    }
}

private fun dial(context: android.content.Context, phone: String) {
    runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone)))) }
}
