package com.segmiq.sales.core.inbox

import com.segmiq.sales.core.live.CopilotAction
import com.segmiq.sales.core.live.CopilotDto
import com.segmiq.sales.core.live.CopilotPolicy
import com.segmiq.sales.core.live.CopilotWorkItemDto
import com.segmiq.sales.core.live.LeadRowDto
import com.segmiq.sales.core.network.ErrorKind
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

enum class InboxFilter { ALL, UNREAD, OPEN, MINE }

enum class InboxConnection { UNKNOWN, CONNECTED, DISCONNECTED, SENDING_UNAVAILABLE }

/** Accepted by SegmiQ is not delivery. A demo provider id is never a WhatsApp send. */
fun describeSend(ok: Boolean, providerId: String?): String = when {
    !ok -> "SegmiQ did not accept the message. The draft is still here."
    providerId == "demo-simulated" -> "This workspace simulated the send. It was not delivered to WhatsApp."
    else -> "SegmiQ accepted the message. Delivery is not confirmed until the conversation shows a delivery state."
}

/** Only statuses the server actually documents. Anything else is omitted. */
fun deliveryLabel(status: String?): String? = when (status) {
    "pending" -> "Pending"
    "sent" -> "Sent"
    "delivered" -> "Delivered"
    "read" -> "Read"
    "failed" -> "Failed"
    else -> null
}

fun messageSide(direction: String): String = when (direction.lowercase()) {
    "customer", "inbound" -> "received"
    "rep", "outbound" -> "sent"
    else -> "other"
}

fun inboxVisible(row: InboxConversationDto, filter: InboxFilter, query: String, userId: String): Boolean {
    val matchesFilter = when (filter) {
        InboxFilter.ALL -> true
        InboxFilter.UNREAD -> row.unread > 0
        InboxFilter.OPEN -> row.conversationStatus.equals("OPEN", true)
        InboxFilter.MINE -> row.assignedToId == userId
    }
    if (!matchesFilter) return false
    if (query.isBlank()) return true
    val haystack = listOfNotNull(row.name, row.phone, row.lastMessage, row.assignee?.name).joinToString(" ")
    return haystack.contains(query.trim(), ignoreCase = true)
}

/** A route is returned only when the payload contains that record id. */
fun notificationDestination(leadId: String?, introductionId: String?, estateIntroductionsOpen: Boolean): String? {
    val lead = leadId?.trim()?.takeIf { it.isNotEmpty() && !it.startsWith("demo-") }
    if (lead != null) return "live/lead/$lead"
    val intro = introductionId?.trim()?.takeIf { it.isNotEmpty() && !it.startsWith("demo-") }
    if (estateIntroductionsOpen && intro != null) return "live/estate/INTRODUCTIONS/$intro"
    return null
}

fun conversationName(row: InboxConversationDto): String =
    row.name?.takeIf { it.isNotBlank() } ?: row.phone?.takeIf { it.isNotBlank() } ?: "Unnamed contact"

/** OPEN is the default and is not repeated as a raw status. Unknown strings are omitted. */
fun conversationStatusLabel(status: String): String? = when (status.trim().uppercase()) {
    "RESOLVED" -> "Resolved"
    else -> null
}

fun connectionOf(loaded: Boolean, isWhatsApp: Boolean, sessionOpen: Boolean): InboxConnection = when {
    !loaded -> InboxConnection.UNKNOWN
    isWhatsApp && sessionOpen -> InboxConnection.CONNECTED
    isWhatsApp -> InboxConnection.DISCONNECTED
    sessionOpen -> InboxConnection.CONNECTED
    else -> InboxConnection.SENDING_UNAVAILABLE
}

fun connectionBanner(connection: InboxConnection): String? = when (connection) {
    InboxConnection.DISCONNECTED -> "WhatsApp is disconnected. Reconnect to send messages."
    InboxConnection.SENDING_UNAVAILABLE -> "Sending is unavailable for this conversation."
    else -> null
}

/** Hot, Warm and Cold are the inbox qualification labels. The number is never a sale probability. */
fun qualificationCaption(score: Double?, label: String?): String? {
    val known = label?.trim()?.takeIf { it.equals("Hot", true) || it.equals("Warm", true) || it.equals("Cold", true) }
        ?.replaceFirstChar { it.uppercase() }
    val rounded = score?.takeIf { it.isFinite() }?.toInt()
    return when {
        known != null && rounded != null -> "$known · qualification $rounded"
        known != null -> known
        rounded != null -> "Qualification $rounded"
        else -> null
    }
}

const val QUALIFICATION_NOTE = "Inbox qualification from SegmiQ. Not a probability of sale."

fun mergeMessages(existing: List<InboxMessageDto>, incoming: List<InboxMessageDto>): List<InboxMessageDto> =
    (existing + incoming).distinctBy { it.id }.sortedWith(compareBy<InboxMessageDto> { it.createdAt }.thenBy { it.id })

fun messageDay(createdAt: String, zone: ZoneId): LocalDate? =
    runCatching { Instant.parse(createdAt).atZone(zone).toLocalDate() }.getOrNull()

fun dayLabel(createdAt: String, zone: ZoneId, today: LocalDate = LocalDate.now(zone)): String? {
    val day = messageDay(createdAt, zone) ?: return null
    return when (day) {
        today -> "Today"
        today.minusDays(1) -> "Yesterday"
        else -> day.format(DateTimeFormatter.ofPattern("d MMM yyyy"))
    }
}

fun clockLabel(createdAt: String, zone: ZoneId): String? =
    runCatching { Instant.parse(createdAt).atZone(zone).format(DateTimeFormatter.ofPattern("HH:mm")) }.getOrNull()

fun listStamp(createdAt: String, zone: ZoneId, today: LocalDate = LocalDate.now(zone)): String? {
    val instant = runCatching { Instant.parse(createdAt) }.getOrNull() ?: return null
    val zoned = instant.atZone(zone)
    return if (zoned.toLocalDate() == today) zoned.format(DateTimeFormatter.ofPattern("HH:mm"))
    else zoned.format(DateTimeFormatter.ofPattern("d MMM"))
}

data class InboxFact(val label: String, val value: String)

fun recordedFacts(conversation: InboxConversationDto?, lead: LeadRowDto?, experience: String): List<InboxFact> {
    fun pick(primary: String?, fallback: String?) = primary?.trim()?.takeIf { it.isNotEmpty() } ?: fallback?.trim()?.takeIf { it.isNotEmpty() }
    val projectLabel = when (experience) {
        "REAL_ESTATE" -> "Property type"
        "SOLAR" -> "Project"
        else -> "Interest"
    }
    val stage = conversation?.stageLabel?.trim()?.takeIf { it.isNotEmpty() }
        ?: lead?.status?.trim()?.takeIf { it.isNotEmpty() }?.let { raw ->
            raw.lowercase().replace('_', ' ').replaceFirstChar { it.uppercase() }
        }
    return listOfNotNull(
        pick(lead?.project_type, conversation?.projectType)?.let { InboxFact(projectLabel, it) },
        pick(lead?.budget, conversation?.leadBudget)?.let { InboxFact("Budget", it) },
        conversation?.location?.trim()?.takeIf { it.isNotEmpty() }?.let { InboxFact("Location", it) },
        conversation?.leadTimeline?.trim()?.takeIf { it.isNotEmpty() }?.let { InboxFact("Timeframe", it) },
        stage?.let { InboxFact("Stage", it) },
        conversation?.dealName?.trim()?.takeIf { it.isNotEmpty() }?.let { name ->
            InboxFact("Deal", listOfNotNull(name, conversation.dealStage?.trim()?.takeIf { it.isNotEmpty() }).joinToString(" · "))
        },
        lead?.email?.trim()?.takeIf { it.isNotEmpty() }?.let { InboxFact("Email", it) },
    )
}

fun contextHeadline(conversation: InboxConversationDto?): String? {
    if (conversation == null) return null
    conversation.leadSummary?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
    val bits = listOfNotNull(
        conversation.projectType?.trim()?.takeIf { it.isNotEmpty() },
        conversation.location?.trim()?.takeIf { it.isNotEmpty() },
        conversation.leadBudget?.trim()?.takeIf { it.isNotEmpty() }?.let { "Budget $it" },
        conversation.leadTimeline?.trim()?.takeIf { it.isNotEmpty() },
    )
    return bits.joinToString(" · ").ifBlank { conversation.stageLabel?.trim()?.takeIf { it.isNotEmpty() } }
}

data class InboxQuickAction(val id: String, val label: String)

fun inboxQuickActions(
    experience: String,
    hasPhone: Boolean,
    canModifyLead: Boolean,
    canScheduleViewing: Boolean,
    canOpenProperties: Boolean,
): List<InboxQuickAction> = buildList {
    add(InboxQuickAction("lead", "View lead"))
    if (hasPhone) add(InboxQuickAction("call", "Call"))
    if (canModifyLead) add(InboxQuickAction("note", "Add note"))
    if (canModifyLead) add(InboxQuickAction("followup", "Follow-up"))
    if (experience == "REAL_ESTATE" && canScheduleViewing) add(InboxQuickAction("viewing", "Schedule viewing"))
    if (experience == "REAL_ESTATE" && canOpenProperties) add(InboxQuickAction("properties", "Find properties"))
}

fun copilotBelongsTo(returnedLeadId: String?, activeLeadId: String): Boolean =
    returnedLeadId.isNullOrBlank() || returnedLeadId == activeLeadId

fun workItemBelongs(itemLeadId: String?, activeLeadId: String): Boolean =
    itemLeadId.isNullOrBlank() || itemLeadId == activeLeadId

/** A composed reply is inserted only when Copilot actually returned one. */
fun suggestedReplyText(payload: JsonObject): String? {
    val keys = listOf("suggestedReply", "replyText", "draftReply")
    return keys.firstNotNullOfOrNull { key ->
        (payload[key] as? JsonPrimitive)?.contentOrNull?.trim()?.takeIf { it.isNotEmpty() }
    }
}

fun CopilotWorkItemDto.policyModel(): CopilotDto = CopilotDto(
    workItemId = id,
    queue = queue,
    actionType = actionType,
    explanation = explanation,
    reviewStatus = reviewStatus,
    executionStatus = executionStatus,
    fulfilmentStatus = fulfilmentStatus,
    missing = missing,
    executionError = executionError,
    primaryLabel = primaryLabel,
    primaryAction = when {
        executionStatus == "failed" -> "retry"
        actionType == "listing_shortlist" || actionType == "quotation_choice" -> "choose"
        reviewStatus == "approved" && fulfilmentStatus != "fulfilled" && fulfilmentStatus != "obsolete" -> "complete"
        else -> "review"
    },
)

/** Choose stays off the phone: the review route requires a product id this screen does not collect. */
fun CopilotWorkItemDto.availableActions(activeLeadId: String): List<CopilotAction> {
    if (!workItemBelongs(leadId, activeLeadId)) return emptyList()
    val model = policyModel()
    return buildList {
        if (CopilotPolicy.canApprove(model)) add(CopilotAction.APPROVE)
        if (CopilotPolicy.canDismiss(model)) add(CopilotAction.DISMISS)
        if (CopilotPolicy.canSnooze(model)) add(CopilotAction.SNOOZE)
        if (executionStatus == "failed" && reviewStatus != "dismissed" && reviewStatus != "stale") add(CopilotAction.RETRY)
        if (CopilotPolicy.canComplete(model)) add(CopilotAction.COMPLETE)
    }
}

fun copilotFailureCopy(kind: ErrorKind): String? = when (kind) {
    ErrorKind.SESSION_ENDED -> "Your session ended. Sign in again before using Sales Copilot."
    ErrorKind.NOT_FOUND, ErrorKind.FORBIDDEN -> "Sales Copilot isn't available for this conversation."
    else -> null
}

fun threadUnavailable(kind: ErrorKind): Boolean = kind == ErrorKind.NOT_FOUND || kind == ErrorKind.FORBIDDEN
