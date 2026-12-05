package com.appleiosapps.admin.data

import com.appleiosapps.admin.LiveService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONArray
import org.json.JSONObject
import kotlin.coroutines.resume

/**
 * Everything the app shows, kept live: chats and their messages, people on the site, typing,
 * and counters that tell screens to reload (quotes, records). Fed by the alerts connection
 * (LiveService) and by the REST API.
 */
object Store {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private val _chats = MutableStateFlow<Map<String, Chat>>(emptyMap())
    val chats: StateFlow<Map<String, Chat>> = _chats.asStateFlow()

    private val _messages = MutableStateFlow<Map<String, List<Message>>>(emptyMap())
    val messages: StateFlow<Map<String, List<Message>>> = _messages.asStateFlow()

    private val _visitors = MutableStateFlow<List<LiveVisitor>>(emptyList())
    val visitors: StateFlow<List<LiveVisitor>> = _visitors.asStateFlow()

    /** sessionId → time the visitor's "typing…" expires */
    private val _typing = MutableStateFlow<Map<String, Long>>(emptyMap())
    val typing: StateFlow<Map<String, Long>> = _typing.asStateFlow()

    val connected = MutableStateFlow(false)
    val agentsOnline = MutableStateFlow(0)
    /** Bumped when quote requests / visitor records / stats change, so open screens reload. */
    val quotesVersion = MutableStateFlow(0)
    val recordsVersion = MutableStateFlow(0)

    val chatsLoading = MutableStateFlow(false)
    val chatsError = MutableStateFlow<String?>(null)

    fun clear() {
        _chats.value = emptyMap(); _messages.value = emptyMap(); _visitors.value = emptyList(); _typing.value = emptyMap()
    }

    // ---------------- Loading ----------------

    fun loadChats(status: String = "open") = scope.launch {
        chatsLoading.value = true
        try {
            val list = Api.arr("/admin/chats?status=$status").objects()
            _chats.update { cur ->
                val keep = cur.filterValues { it.status != status }
                keep + list.associate { o -> val c = Chat.from(o, cur[o.optString("id")]); c.id to c }
            }
            chatsError.value = null
        } catch (e: Exception) { chatsError.value = e.message } finally { chatsLoading.value = false }
    }

    suspend fun loadMessages(sessionId: String) {
        val list = Api.arr("/admin/chats/$sessionId/messages").objects().map { Message.from(it) }
        _messages.update { it + (sessionId to list) }
    }

    suspend fun loadChat(sessionId: String) {
        if (_chats.value.containsKey(sessionId)) return
        // Not in the open list: it may be closed.
        val closed = Api.arr("/admin/chats?status=closed").objects()
        _chats.update { cur -> cur + closed.associate { o -> val c = Chat.from(o, cur[o.optString("id")]); c.id to c } }
    }

    // ---------------- Live events (called by LiveService) ----------------

    fun onVisitors(arr: JSONArray) = scope.launch { _visitors.value = arr.objects().map { LiveVisitor.from(it) } }

    fun onSession(o: JSONObject) = scope.launch {
        val id = o.optString("id").ifEmpty { return@launch }
        _chats.update { it + (id to Chat.from(o, it[id])) }
    }

    fun onMessage(o: JSONObject) = scope.launch {
        val m = Message.from(o)
        _messages.update { cur ->
            val list = cur[m.sessionId] ?: return@update cur // loaded when the chat is opened
            if (list.any { it.id == m.id }) cur else cur + (m.sessionId to list + m)
        }
        if (m.sender == "visitor") _typing.update { it - m.sessionId }
        if (!_chats.value.containsKey(m.sessionId)) loadChats("open")
    }

    fun onDeleted(id: String) = scope.launch { _chats.update { it - id }; _messages.update { it - id } }

    fun onTyping(o: JSONObject) = scope.launch {
        if (o.optString("from") != "visitor") return@launch
        val sid = o.optString("sessionId").ifEmpty { return@launch }
        _typing.update { if (o.optBoolean("typing")) it + (sid to System.currentTimeMillis() + 6_000) else it - sid }
    }

    fun onChatNew() = scope.launch { loadChats("open"); recordsVersion.value++ }
    fun onQuotesChanged() = scope.launch { quotesVersion.value++ }
    fun onRecordsChanged() = scope.launch { recordsVersion.value++ }

    // ---------------- Actions over the live connection ----------------

    /** Sends a socket event and waits for the server's answer. Returns an error message, or null when it worked. */
    suspend fun call(event: String, payload: JSONObject): Pair<String?, JSONObject?> = suspendCancellableCoroutine { cont ->
        val svc = LiveService.instance
        if (svc == null || !svc.isConnected()) {
            cont.resume("Not connected right now. Check your internet and try again." to null)
            return@suspendCancellableCoroutine
        }
        var done = false
        val timeout = android.os.Handler(android.os.Looper.getMainLooper())
        timeout.postDelayed({ if (!done) { done = true; cont.resume("No answer from the server. Check your connection." to null) } }, 12_000)
        svc.emitWithAck(event, payload) { res ->
            if (done) return@emitWithAck
            done = true
            val err = res?.str("error")
            cont.resume(err to res)
        }
    }

    suspend fun send(sessionId: String, text: String) = call("agent:message", JSONObject().put("sessionId", sessionId).put("body", text)).first
    suspend fun join(sessionId: String) = call("agent:join", JSONObject().put("sessionId", sessionId)).first
    suspend fun handBack(sessionId: String) = call("agent:handback", JSONObject().put("sessionId", sessionId)).first
    suspend fun close(sessionId: String) = call("agent:close", JSONObject().put("sessionId", sessionId)).first
    suspend fun watch(sessionId: String) = call("agent:watch", JSONObject().put("sessionId", sessionId)).first
    fun typingNow(sessionId: String) = LiveService.instance?.emitPlain("agent:typing", JSONObject().put("sessionId", sessionId).put("typing", true))
    suspend fun invite(visitorId: String, text: String): Pair<String?, String?> {
        val (err, res) = call("agent:invite", JSONObject().put("visitorId", visitorId).put("body", text))
        return err to res?.str("sessionId")
    }
    suspend fun setAvailable(on: Boolean) = call("agent:availability", JSONObject().put("available", on)).first
}
