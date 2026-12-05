package com.appleiosapps.admin

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.content.ContextCompat

/**
 * Notification channels, each with its own tone:
 *  - Visitors  → soft doorbell (someone arrived on the website)
 *  - Live chat → urgent rising chime (messages, someone wants a person)
 *  - Leads     → sparkle (contact details shared, quote requests)
 */
object Notifier {
    const val CH_VISITORS = "visitors_v1"
    const val CH_CHAT = "live_chat_v1"
    const val CH_LEADS = "leads_v1"
    const val CH_STATUS = "connection_v1"
    const val CH_SUMMARY = "summary_v1"
    const val ID_SUMMARY = 3

    const val ID_STATUS = 1
    const val ID_SIGNED_OUT = 2
    private const val ID_VISITOR_BASE = 10_000

    const val EXTRA_TARGET = "target"
    const val EXTRA_SESSION = "session"
    const val KEY_REPLY = "reply_text"

    private fun soundUri(ctx: Context, raw: Int): Uri =
        Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${ctx.packageName}/$raw")

    fun createChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java)
        fun attrs(usage: Int) = AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).setUsage(usage).build()

        nm.createNotificationChannel(NotificationChannel(CH_CHAT, "Live chat", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Visitor messages and visitors asking for a person"
            setSound(soundUri(ctx, R.raw.tone_chat), attrs(AudioAttributes.USAGE_NOTIFICATION_COMMUNICATION_INSTANT))
            enableVibration(true); vibrationPattern = longArrayOf(0, 180, 90, 180, 90, 260)
            enableLights(true); lightColor = Color.MAGENTA
        })
        nm.createNotificationChannel(NotificationChannel(CH_VISITORS, "Website visitors", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Someone arrives on the website"
            setSound(soundUri(ctx, R.raw.tone_visitor), attrs(AudioAttributes.USAGE_NOTIFICATION))
            enableVibration(true); vibrationPattern = longArrayOf(0, 120)
        })
        nm.createNotificationChannel(NotificationChannel(CH_LEADS, "Leads & quote requests", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Contact details shared in chat and new quote requests"
            setSound(soundUri(ctx, R.raw.tone_lead), attrs(AudioAttributes.USAGE_NOTIFICATION))
            enableVibration(true); vibrationPattern = longArrayOf(0, 100, 60, 100)
        })
        nm.createNotificationChannel(NotificationChannel(CH_SUMMARY, "Daily summary", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "Today's visitors, chats and quote requests, every evening"
            setSound(soundUri(ctx, R.raw.tone_lead), attrs(AudioAttributes.USAGE_NOTIFICATION))
        })
        nm.createNotificationChannel(NotificationChannel(CH_STATUS, "Connection status", NotificationManager.IMPORTANCE_MIN).apply {
            description = "Keeps alerts running in the background"
            setShowBadge(false)
        })
    }

    /** Plays a channel's tone (used by the "Test" buttons). */
    fun preview(ctx: Context, raw: Int) {
        runCatching { MediaPlayer.create(ctx, raw)?.apply { setOnCompletionListener { it.release() }; start() } }
    }

    private fun canPost(ctx: Context) = Build.VERSION.SDK_INT < 33 ||
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun post(ctx: Context, id: Int, n: Notification) {
        if (canPost(ctx)) runCatching { NotificationManagerCompat.from(ctx).notify(id, n) }
    }

    fun cancel(ctx: Context, id: Int) = NotificationManagerCompat.from(ctx).cancel(id)
    fun cancelAll(ctx: Context) = NotificationManagerCompat.from(ctx).cancelAll()

    /** Opens the console at a section ("visitors", "inquiries") or a chat ("chat/<id>"). */
    fun openIntent(ctx: Context, target: String, requestCode: Int): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(EXTRA_TARGET, target)
        return PendingIntent.getActivity(ctx, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun chatId(sessionId: String) = sessionId.hashCode() and 0x3fffffff or 0x40000000

    // ---------------- Status (foreground service) ----------------

    fun status(ctx: Context, text: String): Notification =
        NotificationCompat.Builder(ctx, CH_STATUS)
            .setSmallIcon(R.drawable.ic_stat_live)
            .setContentTitle("Live alerts on")
            .setContentText(text)
            .setColor(ContextCompat.getColor(ctx, R.color.brand))
            .setOngoing(true)
            .setShowWhen(false)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setContentIntent(openIntent(ctx, "visitors", 1))
            .build()

    fun signedOut(ctx: Context) = post(ctx, ID_SIGNED_OUT,
        NotificationCompat.Builder(ctx, CH_CHAT)
            .setSmallIcon(R.drawable.ic_stat_live)
            .setContentTitle("Sign in again to keep getting alerts")
            .setContentText("Your console sign-in has ended. Open the app and sign in.")
            .setAutoCancel(true)
            .setContentIntent(openIntent(ctx, "chats", 2))
            .build())

    // ---------------- Visitors ----------------

    private var visitorSeq = 0

    fun visitor(ctx: Context, title: String, body: String, badge: String = "🟢", key: String = title) {
        visitorSeq = (visitorSeq + 1) % 50 // keep the latest 50 arrivals in the shade
        post(ctx, ID_VISITOR_BASE + visitorSeq,
            NotificationCompat.Builder(ctx, CH_VISITORS)
                .setSmallIcon(R.drawable.ic_stat_visitor)
                .setColor(Color.parseColor("#00B894"))
                .setContentTitle(title)
                .setContentText(body)
                .setLargeIcon(Avatars.of(key, badge))
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setGroup("visitors")
                .setSilent(quietNow())
                .setAutoCancel(true)
                .setContentIntent(openIntent(ctx, "visitors", 3))
                .build())
    }

    private fun quietNow(): Boolean {
        val c = java.util.Calendar.getInstance()
        return Prefs.inQuietHours(c.get(java.util.Calendar.HOUR_OF_DAY) * 60 + c.get(java.util.Calendar.MINUTE))
    }

    // ---------------- Daily summary ----------------

    fun summary(ctx: Context, s: Stats) {
        fun plural(n: Int, one: String, many: String = "${one}s") = "$n ${if (n == 1) one else many}"
        val change = if (s.yVisitors > 0) {
            val d = Math.round((s.visitors - s.yVisitors) * 100.0 / s.yVisitors).toInt()
            if (d == 0) " (same as yesterday)" else " (${if (d > 0) "↑" else "↓"}${Math.abs(d)}% vs yesterday)"
        } else ""
        val lines = mutableListOf(
            "👥 ${plural(s.visitors, "visitor")}$change, ${s.newVisitors} new",
            "📄 ${plural(s.pageviews, "page view")} · ⏱️ ${durText(s.avgEngagedSec)} per visitor",
            "💬 ${plural(s.chats, "chat")} · 📇 ${plural(s.contacts, "contact")} shared",
            "⭐ ${plural(s.quotes, "quote request")} today",
        )
        val todo = listOfNotNull(
            if (s.waiting > 0) "${plural(s.waiting, "visitor")} waiting for a person" else null,
            if (s.unanswered > 0) "${plural(s.unanswered, "chat")} waiting for your reply" else null,
            if (s.newQuotes > 0) "${plural(s.newQuotes, "new quote")} to answer" else null,
        )
        if (todo.isNotEmpty()) lines += "⚡ " + todo.joinToString(" · ")
        if (!s.aiOn) lines += "🤖 AI assistant is off"
        val body = lines.joinToString("\n")
        post(ctx, ID_SUMMARY,
            NotificationCompat.Builder(ctx, CH_SUMMARY)
                .setSmallIcon(R.drawable.ic_stat_live)
                .setColor(ContextCompat.getColor(ctx, R.color.brand))
                .setContentTitle("📊 Today: ${plural(s.visitors, "visitor")}, ${plural(s.chats, "chat")}, ${plural(s.quotes, "quote")}")
                .setContentText(lines.first())
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(openIntent(ctx, "overview", 31))
                .build())
    }

    // ---------------- Live chat ----------------

    data class Line(val who: String, val text: String, val at: Long, val fromVisitor: Boolean)

    private val me = Person.Builder().setName("You").build()
    private val lastRing = HashMap<String, Long>()

    /**
     * One notification per conversation, with the latest lines and actions to reply,
     * open the chat or let the AI handle it.
     */
    fun chat(
        ctx: Context, sessionId: String, visitorName: String, headline: String?, lines: List<Line>,
        silent: Boolean = false, humanMode: Boolean = false,
    ) {
        val visitor = Person.Builder().setName(visitorName).setKey(sessionId).setImportant(true)
            .setIcon(androidx.core.graphics.drawable.IconCompat.createWithBitmap(Avatars.of(sessionId, visitorName))).build()
        // Two updates for the same chat within a few seconds (chat opened + first message…) ring once.
        val now = System.currentTimeMillis()
        val quiet = silent || synchronized(lastRing) { now - (lastRing[sessionId] ?: 0L) < 4_000 }
        if (!quiet) synchronized(lastRing) { lastRing[sessionId] = now }
        val style = NotificationCompat.MessagingStyle(me).setConversationTitle(headline)
        lines.takeLast(6).forEach { l ->
            style.addMessage(l.text, l.at, if (l.fromVisitor) visitor else Person.Builder().setName(l.who).build())
        }
        val req = chatId(sessionId)
        // A conversation shortcut puts the chat in Android's "Conversations" section with the visitor's avatar.
        runCatching {
            val sc = androidx.core.content.pm.ShortcutInfoCompat.Builder(ctx, "chat-$sessionId")
                .setShortLabel(visitorName.take(24)).setLongLived(true).setPerson(visitor).setIcon(visitor.icon!!)
                .setIntent(Intent(ctx, MainActivity::class.java).setAction(Intent.ACTION_VIEW).putExtra(EXTRA_TARGET, "chat/$sessionId"))
                .setCategories(setOf("com.appleiosapps.admin.CHAT"))
                .build()
            androidx.core.content.pm.ShortcutManagerCompat.pushDynamicShortcut(ctx, sc)
        }
        val replyIntent = PendingIntent.getBroadcast(
            ctx, req,
            Intent(ctx, ReplyReceiver::class.java).setAction(ReplyReceiver.ACTION_REPLY).putExtra(EXTRA_SESSION, sessionId),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
        )
        val reply = NotificationCompat.Action.Builder(R.drawable.ic_stat_chat, "Reply", replyIntent)
            .addRemoteInput(RemoteInput.Builder(KEY_REPLY).setLabel("Reply to $visitorName").build())
            .setAllowGeneratedReplies(true)
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
            .build()
        val b = NotificationCompat.Builder(ctx, CH_CHAT)
            .setSmallIcon(R.drawable.ic_stat_chat)
            .setColor(ContextCompat.getColor(ctx, R.color.brand))
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setSilent(quiet)
            .setShortcutId("chat-$sessionId")
            .setLocusId(androidx.core.content.LocusIdCompat("chat-$sessionId"))
            .setContentIntent(openIntent(ctx, "chat/$sessionId", req))
            .addAction(reply)
        if (humanMode) {
            val handback = PendingIntent.getBroadcast(
                ctx, req + 1,
                Intent(ctx, ReplyReceiver::class.java).setAction(ReplyReceiver.ACTION_HANDBACK).putExtra(EXTRA_SESSION, sessionId),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            b.addAction(R.drawable.ic_stat_chat, "Hand back to AI", handback)
        }
        b.addAction(R.drawable.ic_stat_chat, "Open chat", openIntent(ctx, "chat/$sessionId", req + 2))
        post(ctx, req, b.build())
    }

    // ---------------- Leads ----------------

    fun lead(ctx: Context, id: Int, title: String, body: String, target: String) = post(ctx, id,
        NotificationCompat.Builder(ctx, CH_LEADS)
            .setSmallIcon(R.drawable.ic_stat_lead)
            .setColor(Color.parseColor("#F47230"))
            .setLargeIcon(Avatars.of(target + title, if (target == "inquiries") "📥" else "⭐"))
            .setGroup("leads")
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_EMAIL)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openIntent(ctx, target, id))
            .build())
}
