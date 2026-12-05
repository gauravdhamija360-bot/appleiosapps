package com.appleiosapps.admin.data

import org.json.JSONObject
import java.time.Instant
import java.util.Locale

fun parseTime(s: String?): Long = s?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() } ?: 0L

/** "🇮🇳" from a country code, or "" */
fun flagOf(code: String?): String {
    val cc = code?.uppercase()?.takeIf { it.length == 2 && it.all { c -> c in 'A'..'Z' } } ?: return ""
    return cc.map { Character.toChars(0x1F1E6 + (it - 'A')).concatToString() }.joinToString("")
}

/** Country code from the IP lookup, or from the browser's time zone. */
fun countryCode(code: String?, timezone: String?): String? =
    code?.takeIf { it.length == 2 }
        ?: timezone?.let { runCatching { android.icu.util.TimeZone.getRegion(it) }.getOrNull() }?.takeIf { it.length == 2 && it != "001" }

fun placeOf(city: String?, country: String?, code: String?, timezone: String?): String {
    val cc = countryCode(code, timezone)
    val name = country ?: cc?.let { Locale("", it).displayCountry }
    val text = listOfNotNull(city, name).joinToString(", ")
    return listOf(flagOf(cc), text.ifBlank { timezone?.substringAfterLast('/')?.replace('_', ' ') ?: "Unknown" }).filter { it.isNotBlank() }.joinToString(" ")
}

data class Chat(
    val id: String,
    val name: String?,
    val email: String?,
    val phone: String?,
    val mode: String,          // bot | waiting | agent
    val status: String,        // open | closed
    val agentName: String?,
    val unread: Int,
    val lastMessage: String?,
    val createdAt: Long,
    val updatedAt: Long,
    val visitorId: String?,
    val place: String,
    val device: String?,
    val browserOs: String,
    val ip: String?,
    val visitorMessages: Int,
    val source: String?,
) {
    val title: String get() = name ?: email ?: phone ?: "Visitor ${id.take(5)}"

    companion object {
        fun from(o: JSONObject, old: Chat? = null): Chat {
            val a = o.optJSONObject("attribution")
            val src = a?.let { listOfNotNull(it.str("source"), it.str("medium")).joinToString(" / ") }?.takeIf { it.isNotBlank() }
            return Chat(
                id = o.optString("id"),
                name = o.str("visitor_name"), email = o.str("visitor_email"), phone = o.str("visitor_phone"),
                mode = o.str("mode") ?: "bot", status = o.str("status") ?: "open", agentName = o.str("agent_name"),
                unread = o.optInt("unread_count"), lastMessage = o.str("last_message"),
                createdAt = parseTime(o.str("created_at")), updatedAt = parseTime(o.str("updated_at")),
                visitorId = o.str("visitor_id"),
                place = if (o.has("timezone") || o.has("country")) placeOf(o.str("city"), o.str("country"), o.str("country_code"), o.str("timezone")) else old?.place ?: "",
                device = o.str("device") ?: old?.device,
                browserOs = listOfNotNull(o.str("browser"), o.str("os")).joinToString(" · ").ifBlank { old?.browserOs ?: "" },
                ip = o.str("ip") ?: old?.ip,
                visitorMessages = if (o.has("visitor_messages")) o.optInt("visitor_messages") else old?.visitorMessages ?: 0,
                source = src ?: old?.source,
            )
        }
    }
}

data class Message(val id: Long, val sessionId: String, val sender: String, val agentName: String?, val body: String, val at: Long) {
    companion object {
        fun from(o: JSONObject) = Message(o.optLong("id"), o.optString("session_id"), o.optString("sender"), o.str("agent_name"),
            o.optString("body"), parseTime(o.str("created_at")))
    }
}

data class LiveVisitor(
    val id: String,
    val path: String,
    val title: String?,
    val device: String?,
    val browser: String?,
    val os: String?,
    val place: String,
    val firstSeen: Long,
    val lastSeen: Long,
    val visible: Boolean,
    val source: String?,
    val landing: String?,
    val pages: List<String>,
    val engagedSeconds: Int,
    val scroll: Int,
    val ip: String?,
    val chatSessionId: String?,
    val inChat: Boolean,
    val chatMode: String?,
    val chatName: String?,
    val invitePending: Boolean,
) {
    companion object {
        fun from(o: JSONObject): LiveVisitor {
            val chat = o.optJSONObject("chat")
            val pages = o.optJSONArray("pages")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList()
            return LiveVisitor(
                id = o.optString("id"), path = o.str("path") ?: "/", title = o.str("title"),
                device = o.str("device"), browser = o.str("browser"), os = o.str("os"),
                place = placeOf(o.str("city"), o.str("country"), o.str("country_code") ?: o.str("countryCode"), o.str("timezone")),
                firstSeen = o.optLong("firstSeen"), lastSeen = o.optLong("lastSeen"), visible = o.optBoolean("visible", true),
                source = o.str("source"), landing = o.str("landing"), pages = pages,
                engagedSeconds = o.optInt("engagedSeconds"), scroll = o.optInt("scroll"), ip = o.str("ip"),
                chatSessionId = o.str("chatSessionId"), inChat = o.optBoolean("inChat"),
                chatMode = chat?.str("mode"), chatName = chat?.let { it.str("visitor_name") ?: it.str("visitor_email") },
                invitePending = o.optBoolean("invitePending"),
            )
        }
    }
}

data class Quote(
    val id: Int, val name: String, val email: String, val phone: String?, val company: String?,
    val appType: String, val engagement: String?, val budget: String?, val timeline: String?, val message: String,
    val status: String, val notes: String?, val createdAt: Long, val source: String?, val place: String, val visitorId: String?,
) {
    companion object {
        fun from(o: JSONObject): Quote {
            val a = o.optJSONObject("attribution")
            return Quote(
                o.optInt("id"), o.optString("name"), o.optString("email"), o.str("phone"), o.str("company"),
                o.optString("app_type"), o.str("engagement"), o.str("budget"), o.str("timeline"), o.optString("message"),
                o.optString("status", "new"), o.str("notes"), parseTime(o.str("created_at")),
                a?.let { listOfNotNull(it.str("source"), it.str("medium")).joinToString(" / ") }?.takeIf { it.isNotBlank() },
                if (o.has("timezone") || o.has("country")) placeOf(o.str("city"), o.str("country"), o.str("country_code"), o.str("timezone")) else "",
                o.str("visitor_id"),
            )
        }
    }
}
