package com.appleiosapps.admin.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.appleiosapps.admin.MainActivity
import com.appleiosapps.admin.Notifier
import com.appleiosapps.admin.Prefs
import com.appleiosapps.admin.data.Api
import com.appleiosapps.admin.data.Chat
import com.appleiosapps.admin.data.Message
import com.appleiosapps.admin.data.Store
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

fun quickReplies(): List<String> {
    val first = Prefs.agentName.substringBefore(' ').ifBlank { "the team" }
    return listOf(
        "Hi! I'm $first from Apple iOS Apps 👋 I'm a real person on our team. How can I help you today?",
        "What kind of app are you planning to build?",
        "Do you already have an app, or is this a new idea?",
        "Could you share your email so we can send you a free quote?",
        "Thanks! I'll get back to you shortly with the details.",
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConversationScreen(id: String, nav: Nav) {
    val ctx = LocalContext.current
    val chats by Store.chats.collectAsState()
    val allMessages by Store.messages.collectAsState()
    val typingMap by Store.typing.collectAsState()
    val visitors by Store.visitors.collectAsState()
    val connected by Store.connected.collectAsState()
    val chat = chats[id]
    val messages = allMessages[id]
    val scope = rememberCoroutineScope()
    var draft by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var info by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var lastTyping by remember { mutableLongStateOf(0L) }
    val list = rememberLazyListState()

    // Tell the alerts which chat is on screen (no ringing for it), load it and mark it read.
    LaunchedEffect(id) {
        MainActivity.openChat = id
        Notifier.cancel(ctx, Notifier.chatId(id))
        runCatching { Store.loadChat(id) }
        runCatching { Store.loadMessages(id) }.onFailure { error = it.message }
    }
    LaunchedEffect(id, connected) { if (connected) Store.watch(id) }
    androidx.compose.runtime.DisposableEffect(id) { onDispose { if (MainActivity.openChat == id) MainActivity.openChat = null } }
    LaunchedEffect(messages?.size) {
        if (!messages.isNullOrEmpty()) list.animateScrollToItem(messages.size + 1)
        if (connected) { Store.watch(id); Notifier.cancel(ctx, Notifier.chatId(id)) }
    }

    val visitor = visitors.firstOrNull { it.chatSessionId == id }
    val online = visitor?.inChat == true
    val typing = (typingMap[id] ?: 0) > System.currentTimeMillis()
    val title = chat?.title ?: "Chat"

    fun act(block: suspend () -> String?) {
        scope.launch { error = block() }
    }

    fun send(text: String) {
        val body = text.trim()
        if (body.isEmpty() || sending) return
        sending = true; error = null
        scope.launch {
            val err = Store.send(id, body)
            sending = false
            if (err == null) draft = "" else error = err
        }
    }

    Column(Modifier.fillMaxSize().background(Color(0xFFF4F2FA)).imePadding()) {
        // ---------- Top bar ----------
        Row(
            Modifier.fillMaxWidth().background(C.hero).statusBarsPadding().padding(start = 6.dp, end = 6.dp, top = 6.dp, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton({ nav.pop() }) { Text("←", color = Color.White, fontSize = 22.sp) }
            Row(Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).clickable { info = true }.padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
                Avatar(id, title, 42.dp, online = online)
                Spacer(Modifier.width(10.dp))
                Column {
                    Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(
                        when {
                            typing -> "typing…"
                            online -> "● Online now" + (chat?.place?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: "")
                            else -> chat?.place?.ifBlank { null } ?: "Tap for details"
                        },
                        color = Color(0xFFEDE9FE), fontSize = 12.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            TextButton({ info = true }) { Text("ⓘ", color = Color.White, fontSize = 20.sp) }
            Box {
                TextButton({ menu = true }) { Text("⋮", color = Color.White, fontSize = 22.sp) }
                DropdownMenu(menu, { menu = false }, containerColor = Color.White) {
                    if (chat?.mode != "agent") DropdownMenuItem({ Text("👤  Join chat") }, { menu = false; act { Store.join(id) } })
                    if (chat?.mode == "agent") DropdownMenuItem({ Text("🤖  Hand back to AI") }, { menu = false; act { Store.handBack(id) } })
                    DropdownMenuItem({ Text("✏️  Edit contact details") }, { menu = false; editing = true })
                    DropdownMenuItem({ Text("📤  Share transcript") }, { menu = false; shareTranscript(ctx, chat, messages.orEmpty()) })
                    if (chat?.status == "open") DropdownMenuItem({ Text("✅  Close chat") }, { menu = false; act { Store.close(id) } })
                    DropdownMenuItem({ Text("🗑️  Delete chat", color = C.red) }, { menu = false; confirmDelete = true })
                }
            }
        }

        // ---------- Mode banner ----------
        if (chat != null) ModeBanner(chat, onJoin = { act { Store.join(id) } }, onHandBack = { act { Store.handBack(id) } })

        // ---------- Messages ----------
        LazyColumn(
            state = list, modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            if (messages == null) item { Loading("Loading conversation…") }
            else if (messages.isEmpty()) item { Empty("👋", "No messages yet", "Say hello: your message joins the chat.") }
            else {
                var lastDay = ""
                messages.forEachIndexed { i, m ->
                    val day = dayLabel(m.at)
                    if (day != lastDay) {
                        lastDay = day
                        item(key = "d$i") { DayChip(day) }
                    }
                    val prev = messages.getOrNull(i - 1)
                    item(key = m.id) { Bubble(m, title, grouped = prev != null && prev.sender == m.sender && m.at - prev.at < 120_000) }
                }
            }
            if (typing) item(key = "typing") { TypingBubble() }
            item(key = "end") { Spacer(Modifier.size(2.dp)) }
        }

        // ---------- Composer ----------
        Column(Modifier.fillMaxWidth().background(Color.White).navigationBarsPadding()) {
            if (error != null) Text("⚠️ $error", color = C.red, fontSize = 12.5.sp, modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp))
            if (draft.isEmpty() && chat?.status != "closed") LazyRow(
                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(quickReplies()) { q ->
                    Text(q, fontSize = 13.sp, color = C.violetDark, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.widthIn(max = 240.dp).clip(RoundedCornerShape(99.dp)).background(C.violetSoft)
                            .clickable { draft = q }.padding(horizontal = 12.dp, vertical = 8.dp))
                }
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp), verticalAlignment = Alignment.Bottom) {
                TextField(
                    draft,
                    {
                        draft = it
                        if (System.currentTimeMillis() - lastTyping > 2_000) { lastTyping = System.currentTimeMillis(); Store.typingNow(id) }
                    },
                    placeholder = { Text(if (chat?.mode == "agent") "Message ${title.substringBefore(' ')}…" else "Type to join and reply…") },
                    modifier = Modifier.weight(1f).heightIn(min = 48.dp, max = 140.dp),
                    shape = RoundedCornerShape(24.dp),
                    colors = TextFieldDefaults.colors(
                        focusedContainerColor = Color(0xFFF4F2FA), unfocusedContainerColor = Color(0xFFF4F2FA),
                        focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent, cursorColor = C.violet,
                    ),
                )
                Spacer(Modifier.width(8.dp))
                Box(
                    Modifier.size(48.dp).clip(CircleShape)
                        .background(if (draft.isNotBlank() && !sending) C.brand else Brush.linearGradient(listOf(C.ink3, C.ink3)))
                        .clickable(enabled = draft.isNotBlank() && !sending) { send(draft) },
                    contentAlignment = Alignment.Center,
                ) { Text(if (sending) "…" else "➤", color = Color.White, fontSize = 19.sp) }
            }
        }
    }

    if (info && chat != null) ModalBottomSheet({ info = false }, containerColor = Color.White) {
        ChatInfo(chat, visitor?.path, online, ctx, onEdit = { info = false; editing = true },
            onRecord = chat.visitorId?.let { vid -> { info = false; nav.push(Route.Visitor(vid)) } })
    }
    if (editing && chat != null) EditContactDialog(chat, onDismiss = { editing = false }) { name, email, phone ->
        scope.launch {
            try {
                val res = Api.patch("/admin/chats/$id", JSONObject().put("visitor_name", name).put("visitor_email", email).put("visitor_phone", phone))
                Store.onSession(res); editing = false
            } catch (e: Exception) { error = e.message; editing = false }
        }
    }
    if (confirmDelete) AlertDialog(
        onDismissRequest = { confirmDelete = false },
        title = { Text("Delete this chat?") },
        text = { Text("The conversation with $title is removed permanently. This can't be undone.") },
        confirmButton = { TextButton({
            confirmDelete = false
            scope.launch { runCatching { Api.delete("/admin/chats/$id") }.onSuccess { Store.onDeleted(id); nav.pop() }.onFailure { error = it.message } }
        }) { Text("Delete", color = C.red, fontWeight = FontWeight.Bold) } },
        dismissButton = { TextButton({ confirmDelete = false }) { Text("Cancel") } },
        containerColor = Color.White,
    )
}

@Composable
private fun ModeBanner(chat: Chat, onJoin: () -> Unit, onHandBack: () -> Unit) {
    val (bg, text, button) = when {
        chat.status == "closed" -> Triple(Color(0xFFF1F5F9), "This chat is closed. Writing reopens it.", null)
        chat.mode == "waiting" -> Triple(C.amberSoft, "🙋 ${chat.title.substringBefore(' ')} wants to talk to a person", "Join chat")
        chat.mode == "agent" -> Triple(C.blueSoft, "👤 ${chat.agentName ?: "You"} is chatting. The AI is paused.", "Hand back to AI")
        else -> Triple(C.violetSoft, "🤖 The AI assistant is replying. Write a message to take over.", "Join")
    }
    Row(Modifier.fillMaxWidth().background(bg).padding(horizontal = 14.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, fontSize = 13.sp, color = C.ink, modifier = Modifier.weight(1f))
        if (button != null) {
            Spacer(Modifier.width(8.dp))
            if (chat.mode == "agent") SoftButton(button, fg = C.violet, bg = Color.White, onClick = onHandBack)
            else GradientButton(button, small = true, onClick = onJoin)
        }
    }
}

@Composable
private fun DayChip(day: String) = Box(Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
    Text(day, fontSize = 12.sp, color = C.ink2, fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clip(RoundedCornerShape(99.dp)).background(Color.White).padding(horizontal = 12.dp, vertical = 5.dp))
}

@Composable
private fun Bubble(m: Message, visitorName: String, grouped: Boolean) {
    if (m.sender == "system") {
        Box(Modifier.fillMaxWidth().padding(vertical = 6.dp), contentAlignment = Alignment.Center) {
            Text(m.body, fontSize = 12.sp, color = C.ink2, textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(max = 300.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFFE9E6F5)).padding(horizontal = 12.dp, vertical = 6.dp))
        }
        return
    }
    val mine = m.sender == "agent"
    val bot = m.sender == "bot"
    Column(Modifier.fillMaxWidth().padding(top = if (grouped) 0.dp else 6.dp), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
        if (!grouped) Text(
            when { mine -> m.agentName ?: "You"; bot -> "🤖 AI assistant"; else -> visitorName },
            fontSize = 11.5.sp, color = C.ink3, modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
        )
        val shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = if (mine) 18.dp else 5.dp, bottomEnd = if (mine) 5.dp else 18.dp)
        Column(
            Modifier.widthIn(max = 300.dp).clip(shape)
                .then(
                    when {
                        mine -> Modifier.background(C.brand)
                        bot -> Modifier.background(Color(0xFFEDE7FF))
                        else -> Modifier.background(Color.White).border(1.dp, C.line, shape)
                    },
                ).padding(horizontal = 13.dp, vertical = 9.dp),
        ) {
            Text(m.body, color = if (mine) Color.White else C.ink, fontSize = 15.sp, lineHeight = 20.sp)
            Text(clock(m.at), color = if (mine) Color.White.copy(alpha = 0.75f) else C.ink3, fontSize = 10.5.sp,
                modifier = Modifier.align(Alignment.End).padding(top = 2.dp))
        }
    }
}

@Composable
private fun TypingBubble() {
    var dots by remember { mutableStateOf(1) }
    LaunchedEffect(Unit) { while (true) { delay(400); dots = dots % 3 + 1 } }
    Text("typing" + ".".repeat(dots), fontSize = 14.sp, color = C.ink2,
        modifier = Modifier.padding(top = 6.dp).clip(RoundedCornerShape(18.dp)).background(Color.White).padding(horizontal = 14.dp, vertical = 9.dp))
}

@Composable
private fun ChatInfo(chat: Chat, page: String?, online: Boolean, ctx: Context, onEdit: () -> Unit, onRecord: (() -> Unit)?) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Avatar(chat.id, chat.title, 58.dp, online = online)
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f)) {
                Text(chat.title, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.ink)
                Row(Modifier.padding(top = 4.dp)) { ModeBadge(chat.mode, chat.status, chat.agentName); if (online) { Spacer(Modifier.width(6.dp)); Pill("● Online", C.greenSoft, C.green) } }
            }
        }
        Row(Modifier.padding(vertical = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            chat.email?.let { e -> SoftButton("✉️ Email") { open(ctx, Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$e"))) } }
            chat.phone?.let { p ->
                SoftButton("📞 Call") { open(ctx, Intent(Intent.ACTION_DIAL, Uri.parse("tel:$p"))) }
                SoftButton("🟢 WhatsApp") { open(ctx, Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/${p.filter { it.isDigit() }}"))) }
            }
            SoftButton("✏️ Edit", onClick = onEdit)
        }
        KeyValue("Name", chat.name)
        KeyValue("Email", chat.email)
        KeyValue("Phone", chat.phone)
        KeyValue("Location", chat.place)
        KeyValue("Device", listOfNotNull(chat.device?.replaceFirstChar { it.uppercase() }, chat.browserOs.ifBlank { null }).joinToString(" · "))
        KeyValue("Viewing now", page)
        KeyValue("Came from", chat.source)
        KeyValue("IP address", chat.ip)
        KeyValue("Started", dateTime(chat.createdAt))
        KeyValue("Messages", "${chat.visitorMessages} from the visitor")
        if (onRecord != null) GradientButton("View visitor history", Modifier.fillMaxWidth().padding(top = 14.dp), onClick = onRecord)
    }
}

@Composable
private fun EditContactDialog(chat: Chat, onDismiss: () -> Unit, onSave: (String, String, String) -> Unit) {
    var name by remember { mutableStateOf(chat.name.orEmpty()) }
    var email by remember { mutableStateOf(chat.email.orEmpty()) }
    var phone by remember { mutableStateOf(chat.phone.orEmpty()) }
    val colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.violet, unfocusedBorderColor = C.line)
    AlertDialog(
        onDismissRequest = onDismiss, containerColor = Color.White,
        title = { Text("Contact details") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Name") }, singleLine = true, colors = colors, shape = RoundedCornerShape(12.dp))
                OutlinedTextField(email, { email = it }, label = { Text("Email") }, singleLine = true, colors = colors, shape = RoundedCornerShape(12.dp))
                OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, singleLine = true, colors = colors, shape = RoundedCornerShape(12.dp))
            }
        },
        confirmButton = { TextButton({ onSave(name.trim(), email.trim(), phone.trim()) }) { Text("Save", fontWeight = FontWeight.Bold, color = C.violet) } },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } },
    )
}

fun open(ctx: Context, i: Intent) { runCatching { ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }

private fun shareTranscript(ctx: Context, chat: Chat?, messages: List<Message>) {
    val name = chat?.title ?: "Visitor"
    val text = buildString {
        appendLine("Chat with $name — ${chat?.let { dateTime(it.createdAt) } ?: ""}")
        listOfNotNull(chat?.email, chat?.phone).takeIf { it.isNotEmpty() }?.let { appendLine(it.joinToString(" · ")) }
        appendLine()
        messages.forEach { m ->
            val who = when (m.sender) { "visitor" -> name; "agent" -> m.agentName ?: "Team"; "bot" -> "AI"; else -> "—" }
            appendLine("[${dateTime(m.at)}] $who: ${m.body}")
        }
    }
    open(ctx, Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, "Chat with $name").putExtra(Intent.EXTRA_TEXT, text), "Share transcript"))
}
