package com.segmiq.sales.features.inbox

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.segmiq.sales.core.inbox.InboxConversationDto
import com.segmiq.sales.core.inbox.InboxMessageDto
import com.segmiq.sales.core.inbox.QuickReplyDto
import com.segmiq.sales.core.inbox.copilotBelongsTo
import com.segmiq.sales.core.inbox.copilotFailureCopy
import com.segmiq.sales.core.inbox.describeSend
import com.segmiq.sales.core.inbox.mergeMessages
import com.segmiq.sales.core.inbox.threadUnavailable
import com.segmiq.sales.core.inbox.workItemBelongs
import com.segmiq.sales.core.live.CopilotAction
import com.segmiq.sales.core.live.CopilotConversationDto
import com.segmiq.sales.core.live.LeadRowDto
import com.segmiq.sales.core.live.LiveSalesApi
import com.segmiq.sales.core.live.TimelineItemDto
import com.segmiq.sales.core.live.presentCopilot
import com.segmiq.sales.core.network.ApiResult
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.LocalDate

data class InboxDirectoryState(
    val loading: Boolean = true,
    val refreshing: Boolean = false,
    val error: String? = null,
    val conversations: List<InboxConversationDto> = emptyList(),
)

data class InboxThreadState(
    val leadId: String? = null,
    val loading: Boolean = true,
    val refreshing: Boolean = false,
    val paging: Boolean = false,
    val error: String? = null,
    val unavailable: Boolean = false,
    val messages: List<InboxMessageDto> = emptyList(),
    val sessionOpen: Boolean = false,
    val isWhatsApp: Boolean = false,
    val loaded: Boolean = false,
    val hasMore: Boolean = false,
    val nextBefore: String? = null,
    val sending: Boolean = false,
    val sendNote: String? = null,
    val sendFailed: Boolean = false,
    val replies: List<QuickReplyDto> = emptyList(),
    val name: String? = null,
    val phone: String? = null,
    val conversation: InboxConversationDto? = null,
)

data class ConversationCopilotState(
    val leadId: String? = null,
    val loading: Boolean = false,
    val error: String? = null,
    val value: CopilotConversationDto? = null,
    val note: String? = null,
)

data class LeadContextState(
    val forLead: String? = null,
    val loading: Boolean = false,
    val error: String? = null,
    val lead: LeadRowDto? = null,
    val timeline: List<TimelineItemDto> = emptyList(),
    val actionNote: String? = null,
)

class InboxViewModel(
    private val api: LiveSalesApi,
    val userId: String,
    private val organisationId: String = "",
) : ViewModel() {
    private val directoryState = MutableStateFlow(InboxDirectoryState())
    val directory: StateFlow<InboxDirectoryState> = directoryState.asStateFlow()
    private val threadState = MutableStateFlow(InboxThreadState())
    val thread: StateFlow<InboxThreadState> = threadState.asStateFlow()
    private val copilotState = MutableStateFlow(ConversationCopilotState())
    val copilot: StateFlow<ConversationCopilotState> = copilotState.asStateFlow()
    private val contextState = MutableStateFlow(LeadContextState())
    val context: StateFlow<LeadContextState> = contextState.asStateFlow()

    private var generation = 0
    private var directoryJob: Job? = null
    private var threadJob: Job? = null
    private var copilotJob: Job? = null
    private var contextJob: Job? = null

    fun loadDirectory() {
        val hasRows = directoryState.value.conversations.isNotEmpty()
        directoryState.update { it.copy(loading = !hasRows, refreshing = hasRows, error = null) }
        directoryJob?.cancel()
        directoryJob = viewModelScope.launch {
            when (val result = api.inboxConversations()) {
                is ApiResult.Success -> directoryState.value = InboxDirectoryState(loading = false, conversations = result.value.conversations)
                is ApiResult.Failure -> directoryState.update { it.copy(loading = false, refreshing = false, error = result.error.message) }
            }
        }
    }

    fun open(leadId: String, before: String? = null) {
        val switching = threadState.value.leadId != leadId
        val token = if (before == null) {
            generation += 1
            if (switching) {
                threadJob?.cancel()
                copilotJob?.cancel()
                contextJob?.cancel()
                threadState.value = InboxThreadState(loading = true, leadId = leadId)
                copilotState.value = ConversationCopilotState()
                contextState.value = LeadContextState()
            } else {
                threadState.update {
                    it.copy(
                        leadId = leadId,
                        loading = it.messages.isEmpty(),
                        refreshing = it.messages.isNotEmpty(),
                        error = if (it.messages.isEmpty()) null else it.error,
                        unavailable = false,
                    )
                }
            }
            generation
        } else {
            threadState.update { if (it.leadId == leadId) it.copy(paging = true) else it }
            generation
        }
        threadJob = viewModelScope.launch {
            if (token != generation) return@launch
            val known = directoryState.value.conversations.firstOrNull { it.id == leadId }
            when (val result = api.inboxMessages(leadId, before)) {
                is ApiResult.Success -> {
                    if (token != generation) return@launch
                    threadState.update {
                        if (it.leadId != leadId) it else it.copy(
                            loading = false,
                            refreshing = false,
                            paging = false,
                            error = null,
                            unavailable = false,
                            loaded = true,
                            messages = mergeMessages(
                                if (before == null) emptyList() else it.messages,
                                result.value.messages,
                            ),
                            sessionOpen = result.value.sessionOpen,
                            isWhatsApp = result.value.isWhatsApp,
                            hasMore = result.value.hasMore,
                            nextBefore = result.value.nextBefore,
                            name = known?.name ?: it.name,
                            phone = known?.phone ?: it.phone,
                            conversation = known ?: it.conversation,
                        )
                    }
                }
                is ApiResult.Failure -> {
                    if (token != generation) return@launch
                    threadState.update {
                        if (it.leadId != leadId) it else it.copy(
                            loading = false,
                            refreshing = false,
                            paging = false,
                            loaded = true,
                            error = result.error.message,
                            unavailable = it.messages.isEmpty() && threadUnavailable(result.error.kind),
                        )
                    }
                }
            }
            if (token != generation || before != null) return@launch
            if (threadState.value.leadId == leadId && threadState.value.conversation == null) {
                (api.inboxConversations() as? ApiResult.Success)?.value?.conversations?.firstOrNull { it.id == leadId }?.let { row ->
                    if (token != generation) return@launch
                    directoryState.update { current ->
                        if (current.conversations.any { it.id == row.id }) current
                        else current.copy(conversations = listOf(row) + current.conversations)
                    }
                    threadState.update {
                        if (it.leadId != leadId) it else it.copy(name = row.name, phone = row.phone, conversation = row)
                    }
                }
            }
            if (token == generation && threadState.value.leadId == leadId && threadState.value.replies.isEmpty()) {
                (api.quickReplies() as? ApiResult.Success)?.let { replies ->
                    if (token != generation) return@launch
                    threadState.update { if (it.leadId == leadId) it.copy(replies = replies.value.replies) else it }
                }
            }
        }
    }

    fun send(leadId: String, text: String) {
        val snapshot = threadState.value
        if (snapshot.sending || text.isBlank() || snapshot.leadId != leadId || !snapshot.sessionOpen) return
        val token = generation
        threadState.update { it.copy(sending = true, sendNote = null, sendFailed = false) }
        viewModelScope.launch {
            when (val result = api.sendInboxMessage(leadId, text)) {
                is ApiResult.Success -> {
                    if (token != generation || threadState.value.leadId != leadId) return@launch
                    threadState.update {
                        it.copy(
                            sending = false,
                            sendFailed = !result.value.ok,
                            sendNote = describeSend(result.value.ok, result.value.providerId),
                        )
                    }
                    if (result.value.ok) open(leadId)
                }
                is ApiResult.Failure -> {
                    if (token != generation || threadState.value.leadId != leadId) return@launch
                    threadState.update { it.copy(sending = false, sendFailed = true, sendNote = result.error.message) }
                }
            }
        }
    }

    fun dismissSendNote() = threadState.update { it.copy(sendNote = null, sendFailed = false) }

    fun loadContext(leadId: String) {
        val current = contextState.value
        if (current.forLead == leadId && (current.loading || current.lead != null || current.timeline.isNotEmpty())) return
        val token = generation
        contextState.value = LeadContextState(loading = true, forLead = leadId)
        contextJob?.cancel()
        contextJob = viewModelScope.launch {
            val leadResult = api.lead(leadId)
            val timelineResult = api.timeline(leadId, null)
            if (token != generation || threadState.value.leadId != leadId) return@launch
            val lead = (leadResult as? ApiResult.Success)?.value?.lead
            val foreign = lead != null && organisationId.isNotBlank() &&
                !lead.client_id.isNullOrBlank() && lead.client_id != organisationId
            if (foreign || (leadResult is ApiResult.Failure && threadUnavailable(leadResult.error.kind))) {
                contextState.value = LeadContextState(
                    forLead = leadId,
                    error = "This conversation isn't available to your account.",
                )
                return@launch
            }
            contextState.value = LeadContextState(
                forLead = leadId,
                lead = lead,
                timeline = (timelineResult as? ApiResult.Success)?.value?.items.orEmpty(),
                error = if (leadResult is ApiResult.Failure && timelineResult is ApiResult.Failure) leadResult.error.screenMessage() else null,
            )
        }
    }

    fun addNote(leadId: String, note: String) {
        val text = note.trim()
        if (text.isEmpty() || threadState.value.leadId != leadId) return
        val token = generation
        viewModelScope.launch {
            when (val result = api.addNote(leadId, text.take(2000))) {
                is ApiResult.Success -> {
                    if (token != generation || threadState.value.leadId != leadId) return@launch
                    contextState.update { it.copy(actionNote = "Note saved on this inquiry. It was not sent on WhatsApp.") }
                    open(leadId)
                }
                is ApiResult.Failure -> if (token == generation) contextState.update { it.copy(actionNote = result.error.screenMessage()) }
            }
        }
    }

    fun setFollowUp(leadId: String, date: LocalDate) {
        if (threadState.value.leadId != leadId) return
        val token = generation
        viewModelScope.launch {
            when (val result = api.setFollowUp(leadId, date)) {
                is ApiResult.Success -> {
                    if (token != generation || threadState.value.leadId != leadId) return@launch
                    contextState.update { it.copy(actionNote = "Follow-up date saved. No WhatsApp message was sent.") }
                    loadContextForce(leadId)
                }
                is ApiResult.Failure -> if (token == generation) contextState.update { it.copy(actionNote = result.error.screenMessage()) }
            }
        }
    }

    private fun loadContextForce(leadId: String) {
        contextState.update { it.copy(forLead = null) }
        loadContext(leadId)
    }

    fun dismissContextNote() = contextState.update { it.copy(actionNote = null) }

    fun loadCopilot(leadId: String) {
        val token = generation
        val keep = copilotState.value.note?.takeIf { copilotState.value.leadId == leadId }
        copilotState.value = ConversationCopilotState(leadId = leadId, loading = true, note = keep)
        copilotJob?.cancel()
        copilotJob = viewModelScope.launch {
            applyCopilot(leadId, token, keep)
        }
    }

    fun reviewCopilot(leadId: String, itemId: String, action: CopilotAction, snoozeUntil: String? = null) {
        val token = generation
        if (threadState.value.leadId != leadId) return
        viewModelScope.launch {
            val note = when (val result = api.copilotAction(itemId, action, snoozeUntil)) {
                is ApiResult.Success -> {
                    val presentation = presentCopilot(action, result.value)
                    listOfNotNull(presentation.headline, presentation.detail).joinToString(" ")
                }
                is ApiResult.Failure -> result.error.screenMessage()
            }
            if (token != generation || threadState.value.leadId != leadId) return@launch
            applyCopilot(leadId, token, note)
        }
    }

    private suspend fun applyCopilot(leadId: String, token: Int, note: String?) {
        if (token != generation || threadState.value.leadId != leadId) return
        when (val result = api.copilotConversation(leadId)) {
            is ApiResult.Success -> {
                if (token != generation || threadState.value.leadId != leadId) return
                val returned = result.value.conversation?.leadId
                copilotState.value = if (!copilotBelongsTo(returned, leadId))
                    ConversationCopilotState(leadId = leadId, error = "This Copilot response is for a different conversation.")
                else ConversationCopilotState(
                    leadId = leadId,
                    value = result.value.copy(items = result.value.items.filter { workItemBelongs(it.leadId, leadId) }),
                    note = note,
                )
            }
            is ApiResult.Failure -> {
                if (token != generation) return
                copilotState.value = ConversationCopilotState(
                    leadId = leadId,
                    error = copilotFailureCopy(result.error.kind) ?: result.error.screenMessage(),
                    note = note,
                )
            }
        }
    }
}
