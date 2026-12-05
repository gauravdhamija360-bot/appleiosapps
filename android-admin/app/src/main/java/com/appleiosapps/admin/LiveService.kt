package com.appleiosapps.admin

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import io.socket.client.Ack
import io.socket.client.IO
import io.socket.client.Socket
import io.socket.engineio.client.transports.Polling
import io.socket.engineio.client.transports.WebSocket
import com.appleiosapps.admin.data.Store
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.util.Locale

/**
 * Stays connected to the website's live console in the background and turns every
 * activity into a notification: visitors arriving, chats, messages, people asking
 * for a human, contact details and quote requests.
 */
class LiveService : Service() {

    private var socket: Socket? = null
    @Volatile private var destroyed = false
    private var started = false
    private val startedAt = System.currentTimeMillis()
    private var statusText = "Connecting…"
    private var baselineDone = false
    private var connected = false
    private var onSite = 0

    private var networkCallback: android.net.ConnectivityManager.NetworkCallback? = null

    /** visitorId → last time we saw them (a visitor away for 30+ minutes counts as a new visit). */
    private val seen = HashMap<String, Long>()
    private val names = HashMap<String, String>()
    private val modes = HashMap<String, String>()
    private val history = HashMap<String, MutableList<Notifier.Line>>()
    private val notifiedWaiting = HashSet<String>()

    /** Today's numbers for the status line and the home-screen widget. */
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())
    private val statsTick = object : Runnable {
        override fun run() { loadStats(); handler.postDelayed(this, 5 * 60_000) }
    }
    private val statsSoon = Runnable { loadStats() }
    private fun statsChanged() { handler.removeCallbacks(statsSoon); handler.postDelayed(statsSoon, 3_000) }
    private fun loadStats() = Thread {
        if (destroyed) return@Thread
        Stats.fetch()
        StatsWidget.render(this)
        updateStatus()
    }.start()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING else 0
        ServiceCompat.startForeground(this, Notifier.ID_STATUS, Notifier.status(this, statusText), type)
        if (Prefs.token == null) { stopSelf(); return START_NOT_STICKY }
        if (!started) { started = true; connect(); handler.post(statsTick); DailySummary.schedule(this); watchNetwork() }
        Watchdog.schedule(this)
        return START_STICKY
    }

    override fun onDestroy() {
        destroyed = true
        instance = null
        handler.removeCallbacksAndMessages(null)
        networkCallback?.let { runCatching { getSystemService(android.net.ConnectivityManager::class.java).unregisterNetworkCallback(it) } }
        Health.connected = false
        StatsWidget.onSite = null
        StatsWidget.render(this)
        socket?.off(); socket?.disconnect(); socket = null
        super.onDestroy()
    }

    // ---------------- Connection ----------------

    private fun connect() = Thread {
        val token = Prefs.token ?: return@Thread
        if (tokenRejected(token)) {
            Prefs.token = null
            Notifier.signedOut(this)
            stopSelf()
            return@Thread
        }
        val opts = IO.Options().apply {
            transports = arrayOf(Polling.NAME, WebSocket.NAME)
            reconnection = true
            reconnectionDelay = 2000
            reconnectionDelayMax = 15000
            forceNew = true
            auth = mapOf("token" to token, "available" to Prefs.stayAvailable.toString(), "app" to "android")
        }
        val s = IO.socket(Prefs.server, opts)
        s.on(Socket.EVENT_CONNECT) {
            Log.i(TAG, "connected to ${Prefs.server}")
            connected = true
            Store.connected.value = true
            Health.connected = true; Health.connectedSince = System.currentTimeMillis(); Health.lastEventAt = System.currentTimeMillis()
            flushPending(s)
            s.emit("agent:visitors", JSONObject(), Ack { args ->
                (args.firstOrNull() as? JSONObject)?.optJSONArray("visitors")?.let { onVisitors(it) }
            })
            updateStatus()
        }
        s.on(Socket.EVENT_DISCONNECT) { args -> Log.i(TAG, "disconnected: ${args.joinToString()}"); connected = false; Health.connected = false; Store.connected.value = false; updateStatus() }
        s.on(Socket.EVENT_CONNECT_ERROR) { args ->
            Log.w(TAG, "connect error: ${args.joinToString { (it as? Throwable)?.let { e -> "$e ${e.cause}" } ?: it.toString() }}")
            connected = false; Health.connected = false; Store.connected.value = false; Health.lastError = args.firstOrNull()?.toString()?.take(120); updateStatus()
        }
        s.onAnyIncoming { Health.lastEventAt = System.currentTimeMillis() }
        s.on("visitors") { args -> (args.firstOrNull() as? JSONArray)?.let { Store.onVisitors(it); onVisitors(it) } }
        s.on("session:deleted") { args -> (args.firstOrNull() as? JSONObject)?.optString("id")?.let { Store.onDeleted(it) } }
        s.on("typing") { args -> (args.firstOrNull() as? JSONObject)?.let { Store.onTyping(it) } }
        s.on("presence") { args -> (args.firstOrNull() as? JSONObject)?.let { Store.agentsOnline.value = it.optInt("agentsOnline") } }
        s.on("inquiry:update") { Store.onQuotesChanged() }
        s.on("records:changed") { Store.onRecordsChanged() }
        s.on("session:update") { args -> (args.firstOrNull() as? JSONObject)?.let { Store.onSession(it); onSession(it) } }
        s.on("message") { args -> (args.firstOrNull() as? JSONObject)?.let { Store.onMessage(it); onMessage(it) } }
        s.on("session:waiting") { args -> statsChanged(); (args.firstOrNull() as? JSONObject)?.optString("sessionId")?.let { onWaiting(it) } }
        s.on("chat:new") { args -> statsChanged(); Store.onChatNew(); (args.firstOrNull() as? JSONObject)?.let { onChatNew(it) } }
        s.on("contact:captured") { args -> statsChanged(); Store.onRecordsChanged(); (args.firstOrNull() as? JSONObject)?.let { onContact(it) } }
        s.on("inquiry:new") { args -> statsChanged(); Store.onQuotesChanged(); (args.firstOrNull() as? JSONObject)?.let { onInquiry(it) } }
        if (destroyed) return@Thread // alerts were stopped or restarted meanwhile
        socket = s
        s.connect()
    }.start()

    /** True only when the server says the sign-in is no longer valid (not on network errors). */
    private fun tokenRejected(token: String): Boolean = runCatching {
        val c = URL("${Prefs.server}/api/admin/stats").openConnection() as HttpURLConnection
        c.setRequestProperty("Authorization", "Bearer $token")
        c.connectTimeout = 10_000; c.readTimeout = 10_000
        val code = c.responseCode
        c.disconnect()
        code == 401
    }.getOrDefault(false)

    private fun updateStatus() {
        if (destroyed) return
        val s = Stats.cached()?.takeIf { System.currentTimeMillis() - it.at < 30 * 60_000 }
        val today = s?.let { " · ${it.visitors} today · ${it.chats} chats" + if (it.waiting > 0) " · ${it.waiting} waiting" else "" } ?: ""
        val text = if (!connected) "Reconnecting to ${host()}…"
        else "${onSite} on the site now$today${if (Prefs.stayAvailable) " · available" else ""}"
        statusText = text
        runCatching { NotificationManagerCompat.from(this).notify(Notifier.ID_STATUS, Notifier.status(this, text)) }
    }

    private fun host() = Prefs.server.substringAfter("://")

    fun setAvailable(available: Boolean) {
        socket?.emit("agent:availability", JSONObject().put("available", available))
        updateStatus()
    }

    // ---------------- Visitors ----------------

    @Synchronized
    private fun onVisitors(list: JSONArray) {
        val now = System.currentTimeMillis()
        onSite = list.length()
        for (i in 0 until list.length()) {
            val v = list.optJSONObject(i) ?: continue
            val id = v.optString("id")
            if (id.isEmpty()) continue
            val last = seen[id]
            seen[id] = now
            val arrivedNow = v.optLong("firstSeen", 0) >= startedAt - 5_000
            if ((!baselineDone && !arrivedNow) || (last != null && now - last < 30 * 60_000)) continue
            statsChanged()
            if (Prefs.alertVisitors) notifyVisitor(v)
        }
        seen.entries.removeAll { now - it.value > 3 * 3600_000 }
        baselineDone = true
        if (StatsWidget.onSite != onSite) { StatsWidget.onSite = onSite; StatsWidget.render(this) }
        updateStatus()
    }

    private fun notifyVisitor(v: JSONObject) {
        val where = countryOf(v)
        val device = listOf(v.optString("device").replaceFirstChar { it.uppercase() }, v.optString("os"), v.optString("browser"))
            .filter { it.isNotBlank() && it != "null" }.joinToString(" · ")
        val page = v.optString("title").takeIf { it.isNotBlank() && it != "null" } ?: v.optString("path", "/")
        val source = v.optString("source").takeIf { it.isNotBlank() && it != "null" } ?: "(direct)"
        val body = listOfNotNull(
            device.ifBlank { null },
            "Viewing: $page",
            "Came from: $source",
        ).joinToString("\n")
        val flag = where.takeWhile { !it.isWhitespace() }.takeIf { it.isNotEmpty() && !it[0].isLetterOrDigit() } ?: "🟢"
        Notifier.visitor(this, "🟢 New visitor${if (where.isNotEmpty()) " from $where" else ""}", body, flag, v.optString("id"))
    }

    /** Country from the IP lookup when available, otherwise from the browser's time zone. */
    private fun countryOf(v: JSONObject): String {
        val code = v.optString("country_code").ifBlank { v.optString("countryCode") }.takeIf { it.length == 2 }
            ?: runCatching { android.icu.util.TimeZone.getRegion(v.optString("timezone")) }.getOrNull()?.takeIf { it.length == 2 && it != "001" }
        val city = v.optString("city").takeIf { it.isNotBlank() && it != "null" }
        if (code == null) return v.optString("timezone").substringAfterLast('/').replace('_', ' ').takeIf { it.isNotBlank() && it != "null" } ?: ""
        val flag = code.uppercase().map { Character.toChars(0x1F1E6 + (it - 'A')).concatToString() }.joinToString("")
        val country = Locale("", code).displayCountry
        return "$flag ${listOfNotNull(city, country).joinToString(", ")}"
    }

    // ---------------- Chats ----------------

    private fun nameOf(sessionId: String) = names[sessionId] ?: "Visitor ${sessionId.take(5)}"

    @Synchronized
    private fun onSession(s: JSONObject) {
        val id = s.optString("id").ifEmpty { return }
        val name = listOf("visitor_name", "visitor_email").map { s.optString(it) }.firstOrNull { it.isNotBlank() && it != "null" }
        if (name != null) names[id] = name
        modes[id] = s.optString("mode")
        if (s.optString("mode") != "waiting") notifiedWaiting.remove(id)
    }

    @Synchronized
    private fun onMessage(m: JSONObject) {
        val sid = m.optString("session_id").ifEmpty { return }
        val sender = m.optString("sender")
        val body = m.optString("body")
        val at = runCatching { Instant.parse(m.optString("created_at")).toEpochMilli() }.getOrDefault(System.currentTimeMillis())
        val who = when (sender) {
            "visitor" -> nameOf(sid)
            "bot" -> "AI assistant"
            "agent" -> m.optString("agent_name").takeIf { it.isNotBlank() && it != "null" } ?: "Team"
            else -> "System"
        }
        if (sender == "system") return
        val lines = history.getOrPut(sid) { mutableListOf() }
        lines += Notifier.Line(who, body, at, sender == "visitor")
        while (lines.size > 12) lines.removeAt(0)
        if (sender == "visitor" && Prefs.alertMessages && !isWatching(sid)) {
            val headline = when (modes[sid]) {
                "agent" -> "You're chatting"
                "waiting" -> "🙋 Wants a person"
                else -> "🤖 AI is replying"
            }
            Notifier.chat(this, sid, nameOf(sid), headline, lines, humanMode = modes[sid] == "agent")
        }
    }

    @Synchronized
    private fun onWaiting(sid: String) {
        if (sid.isEmpty() || !Prefs.alertWaiting || !notifiedWaiting.add(sid)) return
        modes[sid] = "waiting"
        if (isWatching(sid)) return
        val lines = history.getOrPut(sid) { mutableListOf() }
        val prompt = lines + Notifier.Line(nameOf(sid), "🙋 I'd like to talk to a person", System.currentTimeMillis(), true)
        Notifier.chat(this, sid, nameOf(sid), "🙋 Wants a person — reply to join", prompt)
    }

    @Synchronized
    private fun onChatNew(c: JSONObject) {
        val sid = c.optString("sessionId").ifEmpty { return }
        val name = listOf("name", "email").map { c.optString(it) }.firstOrNull { it.isNotBlank() && it != "null" }
        if (name != null) names[sid] = name
        if (!Prefs.alertNewChat) return
        val detail = listOf("email", "phone").map { c.optString(it) }.filter { it.isNotBlank() && it != "null" }.joinToString(" · ")
        val line = Notifier.Line(nameOf(sid), "💬 Opened the chat${if (detail.isNotEmpty()) " ($detail)" else ""}", System.currentTimeMillis(), true)
        if (isWatching(sid)) return
        Notifier.chat(this, sid, nameOf(sid), "💬 New chat opened", (history[sid] ?: emptyList<Notifier.Line>()) + line)
    }

    private fun onContact(c: JSONObject) {
        val sid = c.optString("sessionId")
        val name = c.optString("name").takeIf { it.isNotBlank() && it != "null" }
        if (name != null && sid.isNotEmpty()) synchronized(this) { names[sid] = name }
        if (!Prefs.alertLeads) return
        val detail = listOf("email", "phone").map { c.optString(it) }.filter { it.isNotBlank() && it != "null" }.joinToString("\n")
        Notifier.lead(this, Notifier.chatId(sid) + 7, "✅ ${name ?: "A visitor"} shared contact details", detail.ifBlank { "Open the chat to see them" }, "chat/$sid")
    }

    private fun onInquiry(q: JSONObject) {
        if (!Prefs.alertLeads) return
        fun f(k: String) = q.optString(k).takeIf { it.isNotBlank() && it != "null" }
        val body = listOfNotNull(
            listOfNotNull(f("email"), f("phone")).joinToString(" · ").ifBlank { null },
            f("app_type")?.let { "App: $it" },
            f("budget")?.let { "Budget: $it" },
            f("message"),
        ).joinToString("\n")
        Notifier.lead(this, (q.optString("id").hashCode() and 0x0fffffff) + 20_000, "📥 New quote request from ${f("name") ?: "a visitor"}", body, "inquiries")
    }

    // ---------------- Actions from notifications ----------------

    fun reply(sessionId: String, text: String) {
        val s = socket
        if (s == null || !s.connected()) {
            synchronized(pending) { pending += sessionId to text }
            addLocal(sessionId, "⏳ Sending when the connection is back: $text"); return
        }
        Log.i(TAG, "sending reply to $sessionId")
        var answered = false
        android.os.Handler(mainLooper).postDelayed({ if (!answered) addLocal(sessionId, "⚠️ Not confirmed yet: $text") }, 10_000)
        s.emit("agent:message", JSONObject().put("sessionId", sessionId).put("body", text), Ack { args ->
            answered = true
            Log.i(TAG, "reply answered: ${args.joinToString()}")
            val err = (args.firstOrNull() as? JSONObject)?.optString("error")?.takeIf { it.isNotBlank() }
            if (err != null) addLocal(sessionId, "⚠️ Not sent: $err")
            else synchronized(this) { modes[sessionId] = "agent"; refresh(sessionId) }
        })
    }

    private fun flushPending(s: Socket) {
        val queued = synchronized(pending) { pending.toList().also { pending.clear() } }
        if (queued.isEmpty()) return
        handler.postDelayed({ queued.forEach { (sid, text) -> reply(sid, text) } }, 1_500)
    }

    fun isConnected() = socket?.connected() == true

    /** For the app screens: send an event and get the server's answer on the main thread. */
    fun emitWithAck(event: String, payload: JSONObject, cb: (JSONObject?) -> Unit) {
        val s = socket ?: return cb(JSONObject().put("error", "Not connected"))
        s.emit(event, payload, Ack { args -> handler.post { cb(args.firstOrNull() as? JSONObject) } })
    }

    fun emitPlain(event: String, payload: JSONObject) { socket?.emit(event, payload) }

    /** True while that chat is open on screen in the app (no need to ring). */
    private fun isWatching(sid: String) = MainActivity.inForeground && MainActivity.openChat == sid

    /** Reconnects straight away when the phone gets a network back (Wi-Fi ↔ mobile data, leaving airplane mode…). */
    private fun watchNetwork() {
        val cm = getSystemService(android.net.ConnectivityManager::class.java)
        val cb = object : android.net.ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: android.net.Network) {
                handler.postDelayed({
                    val s = socket
                    if (!destroyed && s != null && !s.connected()) { Log.i(TAG, "network back: reconnecting"); s.disconnect(); s.connect() }
                }, 1_500)
            }
        }
        runCatching { cm.registerDefaultNetworkCallback(cb); networkCallback = cb }
    }

    /** Called by the watchdog: reconnect if the connection has been down for a while. */
    fun nudge() {
        val s = socket ?: return
        if (!s.connected()) { Log.i(TAG, "watchdog: reconnecting"); s.disconnect(); s.connect() }
    }

    fun handBack(sessionId: String) {
        socket?.emit("agent:handback", JSONObject().put("sessionId", sessionId), Ack {
            synchronized(this) { modes[sessionId] = "bot" }
            addLocal(sessionId, "🤖 Handed back to the AI assistant")
        })
    }

    @Synchronized
    private fun addLocal(sessionId: String, text: String) {
        history.getOrPut(sessionId) { mutableListOf() } += Notifier.Line("You", text, System.currentTimeMillis(), false)
        refresh(sessionId)
    }

    /** Re-shows the conversation without sound (your own reply was added). */
    private fun refresh(sessionId: String) {
        val lines = history[sessionId] ?: return
        Notifier.chat(this, sessionId, nameOf(sessionId), if (modes[sessionId] == "agent") "You're chatting" else null, lines,
            silent = true, humanMode = modes[sessionId] == "agent")
    }

    companion object {
        private const val TAG = "LiveService"
        @Volatile var instance: LiveService? = null
            private set
        /** Replies typed while offline or while alerts were restarting: sent once connected. */
        val pending = mutableListOf<Pair<String, String>>()

        fun start(ctx: Context) {
            if (Prefs.token == null) return
            try {
                ContextCompat.startForegroundService(ctx, Intent(ctx, LiveService::class.java))
            } catch (e: Exception) {
                Log.w("LiveService", "Could not start alerts now", e) // started again when the app opens
            }
        }

        fun stop(ctx: Context) = ctx.stopService(Intent(ctx, LiveService::class.java))

        fun restart(ctx: Context) { stop(ctx); start(ctx) }
    }
}
