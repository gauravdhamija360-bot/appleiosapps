package com.appleiosapps.admin.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.appleiosapps.admin.Prefs
import com.appleiosapps.admin.data.Chat
import com.appleiosapps.admin.data.Store
import kotlinx.coroutines.launch

private enum class ChatFilter(val label: String) { Open("All open"), Waiting("🙋 Waiting"), Team("👤 With team"), Ai("🤖 AI"), Leads("📇 Leads"), Closed("Closed") }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatsScreen(nav: Nav) {
    val chats by Store.chats.collectAsState()
    val visitors by Store.visitors.collectAsState()
    val connected by Store.connected.collectAsState()
    val loading by Store.chatsLoading.collectAsState()
    val error by Store.chatsError.collectAsState()
    var filter by rememberSaveable { mutableStateOf(ChatFilter.Open) }
    var query by rememberSaveable { mutableStateOf("") }
    var available by remember { mutableStateOf(Prefs.stayAvailable) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(filter) { Store.loadChats(if (filter == ChatFilter.Closed) "closed" else "open") }

    val online = visitors.filter { it.inChat }.mapNotNull { it.chatSessionId }.toSet()
    val open = chats.values.filter { it.status == "open" }
    val shown = chats.values.filter { c ->
        when (filter) {
            ChatFilter.Open -> c.status == "open"
            ChatFilter.Waiting -> c.status == "open" && c.mode == "waiting"
            ChatFilter.Team -> c.status == "open" && c.mode == "agent"
            ChatFilter.Ai -> c.status == "open" && c.mode == "bot"
            ChatFilter.Leads -> c.status == "open" && (c.email != null || c.phone != null)
            ChatFilter.Closed -> c.status == "closed"
        }
    }.filter { c ->
        query.isBlank() || listOfNotNull(c.name, c.email, c.phone, c.lastMessage, c.place).any { it.contains(query, ignoreCase = true) }
    }.sortedWith(compareByDescending<Chat> { it.mode == "waiting" && it.status == "open" }.thenByDescending { it.updatedAt })

    Column(Modifier.fillMaxSize()) {
        TabHeader("Chats", "${open.size} open · ${open.count { it.mode == "waiting" }} waiting for a person") {
            Row(
                Modifier.clip(RoundedCornerShape(99.dp)).background(if (available) C.greenSoft else Color(0xFFF1F5F9))
                    .clickable {
                        available = !available; Prefs.stayAvailable = available
                        scope.launch { Store.setAvailable(available) }
                    }.padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(if (available) Color(0xFF22C55E) else C.ink3))
                Spacer(Modifier.width(6.dp))
                Text(if (available) "Available" else "Away", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = if (available) C.green else C.ink2)
            }
        }
        if (!connected) Text("⏳ Reconnecting… new messages appear as soon as you're back online", fontSize = 12.5.sp, color = Color(0xFF92400E),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp).clip(RoundedCornerShape(12.dp)).background(C.amberSoft).padding(10.dp))
        OutlinedTextField(query, { query = it }, placeholder = { Text("Search name, email or message") }, singleLine = true,
            leadingIcon = { Text("🔍") }, shape = RoundedCornerShape(99.dp),
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.violet, unfocusedBorderColor = C.line, unfocusedContainerColor = Color.White, focusedContainerColor = Color.White),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp))
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ChatFilter.entries.forEach { f ->
                val n = when (f) {
                    ChatFilter.Waiting -> open.count { it.mode == "waiting" }
                    ChatFilter.Team -> open.count { it.mode == "agent" }
                    ChatFilter.Ai -> open.count { it.mode == "bot" }
                    ChatFilter.Leads -> open.count { it.email != null || it.phone != null }
                    ChatFilter.Open -> open.size
                    ChatFilter.Closed -> null
                }
                FilterChip(f.label, filter == f, n) { filter = f }
            }
        }
        ErrorBar(error) { Store.loadChats(if (filter == ChatFilter.Closed) "closed" else "open") }
        PullToRefreshBox(isRefreshing = loading, onRefresh = { Store.loadChats(if (filter == ChatFilter.Closed) "closed" else "open") }, modifier = Modifier.fillMaxSize()) {
            val listState = androidx.compose.foundation.lazy.rememberLazyListState()
            // A new or newly waiting chat at the top scrolls into view if you're near the top.
            LaunchedEffect(shown.firstOrNull()?.id) { if (listState.firstVisibleItemIndex <= 2) listState.animateScrollToItem(0) }
            LazyColumn(Modifier.fillMaxSize(), state = listState) {
                if (shown.isEmpty() && !loading) item {
                    Empty(if (filter == ChatFilter.Waiting) "🙌" else "💬",
                        if (filter == ChatFilter.Waiting) "Nobody is waiting" else "No chats here yet",
                        "New conversations from appleiosapps.com appear here instantly.")
                }
                items(shown, key = { it.id }) { c ->
                    ChatRow(c, online = c.id in online) { nav.push(Route.Conversation(c.id)) }
                    HorizontalDivider(color = C.line, modifier = Modifier.padding(start = 78.dp))
                }
            }
        }
    }
}

@Composable
private fun ChatRow(c: Chat, online: Boolean, onClick: () -> Unit) {
    val waiting = c.mode == "waiting" && c.status == "open"
    Row(
        Modifier.fillMaxWidth().background(if (waiting) Color(0xFFFFFBEB) else Color.White).clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(c.id, c.title, 50.dp, online = online)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(c.title, fontWeight = FontWeight.Bold, fontSize = 15.5.sp, color = C.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                Text(ago(c.updatedAt), fontSize = 12.sp, color = if (c.unread > 0) C.violet else C.ink3, fontWeight = if (c.unread > 0) FontWeight.Bold else FontWeight.Normal)
            }
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 2.dp)) {
                Text(c.lastMessage ?: "Opened the chat", fontSize = 14.sp, color = if (c.unread > 0) C.ink else C.ink2,
                    fontWeight = if (c.unread > 0) FontWeight.SemiBold else FontWeight.Normal,
                    maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                if (c.unread > 0) { Spacer(Modifier.width(8.dp)); CountBadge(c.unread, C.pink) }
            }
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 6.dp)) {
                ModeBadge(c.mode, c.status, c.agentName)
                if (online) { Spacer(Modifier.width(6.dp)); Pill("● Online", C.greenSoft, C.green) }
                if (c.place.isNotBlank()) {
                    Spacer(Modifier.width(8.dp))
                    Text(c.place, fontSize = 12.sp, color = C.ink3, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
    Spacer(Modifier.height(0.dp))
}
