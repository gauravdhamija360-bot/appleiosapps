package com.appleiosapps.admin.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.appleiosapps.admin.data.LiveVisitor
import com.appleiosapps.admin.data.Store
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun LiveScreen(nav: Nav) {
    val visitors by Store.visitors.collectAsState()
    val connected by Store.connected.collectAsState()
    var inviting by remember { mutableStateOf<LiveVisitor?>(null) }
    var tick by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) { while (true) { delay(1_000); tick++ } } // live "on site" timers

    LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { TabHeaderInline("Live visitors", if (connected) "People on appleiosapps.com right now" else "⏳ Reconnecting…") }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatTile("●", "On the site", "${visitors.size}", Grad.getValue("green"), Modifier.weight(1f),
                    sub = "${visitors.count { it.visible }} looking now")
                StatTile("💬", "In a chat", "${visitors.count { it.inChat }}", Grad.getValue("violet"), Modifier.weight(1f),
                    sub = "${visitors.count { it.chatMode == "waiting" }} want a person")
            }
        }
        if (visitors.isEmpty()) item { Panel { Empty("🌙", "Nobody on the site right now", "You'll get a doorbell alert the moment someone arrives.") } }
        items(visitors, key = { it.id }) { v ->
            VisitorCard(v, tick,
                onChat = { if (v.chatSessionId != null && (v.inChat || v.chatMode != null)) nav.push(Route.Conversation(v.chatSessionId)) else inviting = v },
                onOpen = { nav.push(Route.Visitor(v.id)) })
        }
    }

    inviting?.let { v -> InviteDialog(v, onDismiss = { inviting = null }) { sid -> inviting = null; nav.push(Route.Conversation(sid)) } }
}

@Composable
fun TabHeaderInline(title: String, sub: String?) = Column(Modifier.padding(start = 4.dp, top = 6.dp, bottom = 2.dp)) {
    Text(title, fontSize = 28.sp, fontWeight = FontWeight.Bold, color = C.ink)
    if (sub != null) Text(sub, fontSize = 13.sp, color = C.ink2)
}

@Composable
private fun VisitorCard(v: LiveVisitor, @Suppress("UNUSED_PARAMETER") tick: Int, onChat: () -> Unit, onOpen: () -> Unit) {
    val onSite = ((System.currentTimeMillis() - v.firstSeen) / 1000).toInt().coerceAtLeast(0)
    Panel(onClick = onOpen) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Avatar(v.id, v.chatName ?: v.id.take(2), 46.dp, online = v.visible)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(v.chatName ?: v.place, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(listOfNotNull(if (v.chatName != null) v.place else null,
                    listOfNotNull(v.device?.replaceFirstChar { it.uppercase() }, v.os, v.browser).joinToString(" · ")).joinToString(" · "),
                    fontSize = 12.5.sp, color = C.ink2, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(dur(onSite), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = C.ink)
                Text("on site", fontSize = 11.sp, color = C.ink3)
            }
        }
        Column(Modifier.padding(top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFFF8F7FF)).padding(12.dp)) {
            Text("VIEWING", fontSize = 10.5.sp, color = C.ink3, fontWeight = FontWeight.Bold)
            Text(v.title?.substringBefore(" | ") ?: v.path, fontSize = 14.sp, color = C.ink, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(v.path, fontSize = 12.sp, color = C.ink3, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Box(Modifier.padding(top = 8.dp).fillMaxWidth().height(5.dp).clip(RoundedCornerShape(99.dp)).background(Color(0xFFE9E6F5))) {
                Box(Modifier.fillMaxWidth((v.scroll.coerceIn(0, 100)) / 100f).height(5.dp).clip(RoundedCornerShape(99.dp)).background(C.brand))
            }
            Text("${dur(v.engagedSeconds)} active · scrolled ${v.scroll}% · ${v.pages.size.coerceAtLeast(1)} page${if (v.pages.size == 1) "" else "s"}",
                fontSize = 11.5.sp, color = C.ink2, modifier = Modifier.padding(top = 4.dp))
        }
        Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                when {
                    v.chatMode == "waiting" -> Pill("🙋 Wants a person", C.amberSoft, Color(0xFF92400E))
                    v.inChat -> Pill("💬 In chat", C.violetSoft, C.violetDark)
                    v.invitePending -> Pill("✉️ Invited", C.blueSoft, Color(0xFF1E40AF))
                    !v.visible -> Pill("💤 Other tab", Color(0xFFF1F5F9), C.ink2)
                    else -> Pill("👀 Browsing", C.greenSoft, C.green)
                }
                v.source?.takeIf { it != "(direct)" }?.let { Pill("↪ $it", Color(0xFFF1F5F9), C.ink2) }
            }
            if (v.chatSessionId != null && (v.inChat || v.chatMode != null)) GradientButton("Open chat", small = true, onClick = onChat)
            else GradientButton("💬 Chat", small = true, onClick = onChat)
        }
    }
}

@Composable
fun InviteDialog(v: LiveVisitor, onDismiss: () -> Unit, onStarted: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf(quickReplies().first()) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    AlertDialog(
        onDismissRequest = onDismiss, containerColor = Color.White,
        title = { Text("Start a chat") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("${v.place} · viewing ${v.title?.substringBefore(" | ") ?: v.path}", fontSize = 13.sp, color = C.ink2)
                OutlinedTextField(text, { text = it }, minLines = 3, shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.violet, unfocusedBorderColor = C.line))
                quickReplies().drop(1).take(3).forEach { q ->
                    Text(q, fontSize = 12.5.sp, color = C.violetDark, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(C.violetSoft)
                            .clickable { text = q }.padding(horizontal = 10.dp, vertical = 7.dp))
                }
                if (error != null) Text("⚠️ $error", color = C.red, fontSize = 12.5.sp)
                Text("The chat window opens on their screen with your message.", fontSize = 12.sp, color = C.ink3)
            }
        },
        confirmButton = {
            GradientButton(if (busy) "Sending…" else "Send", small = true, enabled = !busy && text.isNotBlank()) {
                busy = true
                scope.launch {
                    val (err, sid) = Store.invite(v.id, text.trim())
                    busy = false
                    if (err != null || sid == null) error = err ?: "Couldn't start the chat" else onStarted(sid)
                }
            }
        },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } },
    )
}

