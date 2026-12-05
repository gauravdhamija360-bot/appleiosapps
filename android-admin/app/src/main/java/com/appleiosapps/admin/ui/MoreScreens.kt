package com.appleiosapps.admin.ui

import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.appleiosapps.admin.BuildConfig
import com.appleiosapps.admin.Prefs
import com.appleiosapps.admin.data.Api
import com.appleiosapps.admin.data.Store
import com.appleiosapps.admin.data.objects
import com.appleiosapps.admin.data.parseTime
import com.appleiosapps.admin.data.placeOf
import com.appleiosapps.admin.data.str
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import kotlin.math.roundToInt

// =====================================================================
// More

@Composable
fun MoreScreen(nav: Nav, onSettings: () -> Unit, onSignOut: () -> Unit) {
    val ctx = LocalContext.current
    val connected by Store.connected.collectAsState()
    var confirm by remember { mutableStateOf(false) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { TabHeaderInline("More", null) }
        item {
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.hero).padding(18.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Avatar("me", Prefs.agentName.ifBlank { "A" }, 54.dp)
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text(Prefs.agentName.ifBlank { "Admin" }, color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                    Text(if (connected) "● Live with appleiosapps.com" else "● Reconnecting…", color = Color(0xFFEDE9FE), fontSize = 13.sp)
                }
            }
        }
        item {
            Panel(padding = 6.dp) {
                MenuRow("👣", "Visitor records", "Everyone who visited, with their full history") { nav.push(Route.Records) }
                HorizontalDivider(color = C.line)
                MenuRow("📈", "Insights", "Traffic, sources, pages, devices and countries") { nav.push(Route.Insights) }
                HorizontalDivider(color = C.line)
                MenuRow("🔔", "Alerts & settings", "Notification check, tones, quiet hours, app lock") { onSettings() }
                HorizontalDivider(color = C.line)
                MenuRow("🌐", "Open the website", "appleiosapps.com") { open(ctx, Intent(Intent.ACTION_VIEW, Uri.parse(Prefs.server))) }
            }
        }
        item {
            Panel(padding = 6.dp) { MenuRow("↩", "Sign out", "Alerts stop until you sign in again", danger = true) { confirm = true } }
        }
        item { Text("iOS Apps Admin ${BuildConfig.VERSION_NAME} · appleiosapps.com", fontSize = 12.sp, color = C.ink3, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) }
    }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false }, containerColor = Color.White,
        title = { Text("Sign out?") }, text = { Text("You'll stop getting alerts for visitors, chats and leads on this phone.") },
        confirmButton = { TextButton({ confirm = false; onSignOut() }) { Text("Sign out", color = C.red, fontWeight = FontWeight.Bold) } },
        dismissButton = { TextButton({ confirm = false }) { Text("Cancel") } },
    )
}

@Composable
private fun MenuRow(icon: String, title: String, sub: String, danger: Boolean = false, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(if (danger) C.redSoft else C.violetSoft), contentAlignment = Alignment.Center) { Text(icon, fontSize = 18.sp) }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, color = if (danger) C.red else C.ink)
            Text(sub, fontSize = 12.sp, color = C.ink2)
        }
        Text("›", fontSize = 22.sp, color = C.ink3)
    }
}

// =====================================================================
// Visitor records

private val SEGMENTS = listOf(null to "All", "leads" to "⭐ Leads", "chatted" to "💬 Chatted", "returning" to "🔁 Returning", "engaged" to "⚡ Engaged", "bounced" to "💤 Bounced")

@Composable
fun RecordsScreen(nav: Nav) {
    val version by Store.recordsVersion.collectAsState()
    var q by rememberSaveable { mutableStateOf("") }
    var segment by rememberSaveable { mutableStateOf<String?>(null) }
    var rows by remember { mutableStateOf<List<JSONObject>?>(null) }
    var total by remember { mutableIntStateOf(0) }
    var limit by remember { mutableIntStateOf(40) }
    var sum by remember { mutableStateOf<JSONObject?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(q, segment, limit, version) {
        delay(250)
        try {
            val res = Api.obj("/admin/visitors?limit=$limit&offset=0&q=${Api.enc(q)}${segment?.let { "&segment=$it" } ?: ""}")
            rows = res.getJSONArray("rows").objects(); total = res.optInt("total"); error = null
            sum = Api.obj("/admin/visitors/summary?tz=${Api.enc(Api.tz)}")
        } catch (e: Exception) { error = e.message }
    }

    Column(Modifier.fillMaxSize().background(C.page)) {
        DetailTopBar("Visitor records", sum?.let { "${num(it.optInt("total"))} visitors · ${it.optInt("new_today")} new today" }) { nav.pop() }
        OutlinedTextField(q, { q = it; limit = 40 }, placeholder = { Text("Search place, source, name, email or IP") }, singleLine = true,
            leadingIcon = { Text("🔍") }, shape = RoundedCornerShape(99.dp),
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.violet, unfocusedBorderColor = C.line, unfocusedContainerColor = Color.White, focusedContainerColor = Color.White),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp))
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SEGMENTS.forEach { (k, l) -> FilterChip(l, segment == k, if (k == null) sum?.optInt("total") else sum?.optInt(k)) { segment = k; limit = 40 } }
        }
        ErrorBar(error)
        LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val list = rows
            if (list == null) item { Loading() }
            else if (list.isEmpty()) item { Empty("🔎", "No visitors match", "Try another search or filter.") }
            else items(list, key = { it.optString("id") }) { v ->
                val name = v.str("name") ?: v.str("email")
                Panel(padding = 12.dp, onClick = { nav.push(Route.Visitor(v.optString("id"))) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Avatar(v.optString("id"), name ?: v.optString("id").take(2), 42.dp)
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(name ?: placeOf(v.str("city"), v.str("country"), v.str("country_code"), v.str("timezone")),
                                fontWeight = FontWeight.Bold, fontSize = 14.5.sp, color = C.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(listOfNotNull(if (name != null) placeOf(v.str("city"), v.str("country"), v.str("country_code"), v.str("timezone")) else null,
                                v.str("device")?.replaceFirstChar { it.uppercase() }, "last seen ${ago(parseTime(v.str("last_seen")))} ago").joinToString(" · "),
                                fontSize = 12.sp, color = C.ink2, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("${v.optInt("visits")} visit${if (v.optInt("visits") == 1) "" else "s"}", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = C.ink)
                            Text(dur(v.optInt("engaged_sec")), fontSize = 11.5.sp, color = C.ink3)
                        }
                    }
                    val tags = listOfNotNull(
                        if (v.optInt("quotes") > 0) Triple("⭐ Lead", C.amberSoft, Color(0xFF92400E)) else null,
                        if (v.optBoolean("chatted")) Triple("💬 Chatted", C.violetSoft, C.violetDark) else null,
                        if (v.optInt("visits") > 1) Triple("🔁 Returning", C.blueSoft, Color(0xFF1E40AF)) else null,
                    )
                    if (tags.isNotEmpty()) Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) { tags.forEach { (t, b, f) -> Pill(t, b, f) } }
                }
            }
            if ((rows?.size ?: 0) < total) item { SoftButton("Show more (${total - (rows?.size ?: 0)} left)", Modifier.fillMaxWidth()) { limit += 40 } }
        }
    }
}

// =====================================================================
// One visitor's full history

@Composable
fun VisitorDetailScreen(id: String, nav: Nav) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf(false) }
    val visitors by Store.visitors.collectAsState()
    val live = visitors.firstOrNull { it.id == id }
    var inviting by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(id) { try { data = Api.obj("/admin/visitors/$id") } catch (e: Exception) { error = e.message } }

    Column(Modifier.fillMaxSize().background(C.page)) {
        val v = data?.optJSONObject("visitor")
        DetailTopBar(v?.let { placeOf(it.str("city"), it.str("country"), it.str("country_code"), it.str("timezone")) } ?: "Visitor",
            if (live != null) "● On the site now" else v?.let { "Last seen ${dateTime(parseTime(it.str("last_seen")))}" }) { nav.pop() }
        ErrorBar(error)
        val d = data
        if (d == null || v == null) { if (error == null) Loading(); return@Column }
        val chats = d.getJSONArray("chats").objects()
        val quotes = d.getJSONArray("quotes").objects()
        val name = chats.firstNotNullOfOrNull { it.str("visitor_name") } ?: quotes.firstNotNullOfOrNull { it.str("name") }
        val email = chats.firstNotNullOfOrNull { it.str("visitor_email") } ?: quotes.firstNotNullOfOrNull { it.str("email") }
        // Page views and actions, newest first.
        val timeline = (d.getJSONArray("pageviews").objects().map { Triple(parseTime(it.str("created_at")), "📄", "${it.str("title")?.substringBefore(" | ") ?: it.optString("path")} · ${dur(it.optInt("duration_sec"))} · ${it.optInt("max_scroll")}% scrolled") } +
            d.getJSONArray("events").objects().filter { it.optString("event") != "section_view" }.map { e ->
                val (icon, label) = EVENT_LABELS[e.optString("event")] ?: ("👆" to e.optString("event").replace('_', ' '))
                val p = e.optJSONObject("params")
                Triple(parseTime(e.str("created_at")), icon, label + (p?.let { it.str("cta_text") ?: it.str("faq_question") ?: it.str("nav_item") }?.let { ": “${it.take(50)}”" } ?: ""))
            }).sortedByDescending { it.first }

        LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                Panel {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Avatar(id, name ?: id.take(2), 54.dp, online = live != null)
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(name ?: "Visitor ${id.take(5)}", fontSize = 19.sp, fontWeight = FontWeight.Bold, color = C.ink)
                            if (email != null) Text(email, fontSize = 13.sp, color = C.ink2)
                        }
                    }
                    if (live != null) GradientButton(if (live.chatSessionId != null && live.inChat) "Open chat" else "💬 Start a chat", Modifier.fillMaxWidth().padding(top = 12.dp)) {
                        if (live.chatSessionId != null && live.inChat) nav.push(Route.Conversation(live.chatSessionId)) else inviting = true
                    }
                    Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Metric("Visits", "${v.optInt("visits")}", null, Modifier.weight(1f))
                        Metric("Pages", "${v.optInt("page_views")}", null, Modifier.weight(1f))
                        Metric("Time", dur(v.optInt("engaged_sec")), null, Modifier.weight(1f))
                    }
                    Spacer(Modifier.size(8.dp))
                    KeyValue("Device", listOfNotNull(v.str("device")?.replaceFirstChar { it.uppercase() }, v.str("os"), v.str("browser"), v.str("screen")).joinToString(" · "))
                    KeyValue("Language", v.str("language"))
                    KeyValue("Time zone", v.str("timezone"))
                    KeyValue("IP address", v.str("ip"))
                    KeyValue("Came from", v.optJSONObject("attribution")?.let { a -> listOfNotNull(a.str("source"), a.str("medium"), a.str("campaign")).joinToString(" / ") })
                    KeyValue("First page", v.str("landing"))
                    KeyValue("First visit", dateTime(parseTime(v.str("first_seen"))))
                }
            }
            if (chats.isNotEmpty()) item {
                Panel {
                    SectionTitle("💬", "Chats", "${chats.size} conversation${if (chats.size == 1) "" else "s"}")
                    chats.forEach { c ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { nav.push(Route.Conversation(c.optString("id"))) }.padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(c.str("last_message") ?: "Chat", fontSize = 14.sp, color = C.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("${dateTime(parseTime(c.str("created_at")))} · ${c.optInt("messages")} messages", fontSize = 12.sp, color = C.ink2)
                            }
                            ModeBadge(c.optString("mode"), c.optString("status"), null)
                        }
                    }
                }
            }
            if (quotes.isNotEmpty()) item {
                Panel {
                    SectionTitle("⭐", "Quote requests")
                    quotes.forEach { qq ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { nav.push(Route.QuoteDetail(qq.optInt("id"))) }.padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(qq.optString("app_type"), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = C.ink)
                                Text(dateTime(parseTime(qq.str("created_at"))), fontSize = 12.sp, color = C.ink2)
                            }
                            StatusPill(qq.optString("status"))
                        }
                    }
                }
            }
            item {
                Panel {
                    SectionTitle("🧭", "Journey", "Pages and actions, newest first")
                    if (timeline.isEmpty()) Text("No pages recorded yet.", color = C.ink3, fontSize = 13.sp)
                    timeline.take(150).forEach { (t, icon, text) ->
                        Row(Modifier.padding(vertical = 6.dp), verticalAlignment = Alignment.Top) {
                            Box(Modifier.size(30.dp).clip(CircleShape).background(Color(0xFFF2F1FB)), contentAlignment = Alignment.Center) { Text(icon, fontSize = 13.sp) }
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(text, fontSize = 13.5.sp, color = C.ink)
                                Text(dateTime(t), fontSize = 11.5.sp, color = C.ink3)
                            }
                        }
                    }
                }
            }
            item { SoftButton("🗑️ Delete this visitor record", Modifier.fillMaxWidth(), fg = C.red, bg = C.redSoft, small = false) { confirm = true } }
        }
        if (confirm) AlertDialog(
            onDismissRequest = { confirm = false }, containerColor = Color.White,
            title = { Text("Delete this visitor?") },
            text = { Text("Their page history is removed permanently. Chats and quote requests are kept. This can't be undone.") },
            confirmButton = { TextButton({
                confirm = false
                scope.launch { runCatching { Api.delete("/admin/visitors/$id") }.onSuccess { Store.onRecordsChanged(); nav.pop() }.onFailure { error = it.message } }
            }) { Text("Delete", color = C.red, fontWeight = FontWeight.Bold) } },
            dismissButton = { TextButton({ confirm = false }) { Text("Cancel") } },
        )
        if (inviting && live != null) InviteDialog(live, onDismiss = { inviting = false }) { sid -> inviting = false; nav.push(Route.Conversation(sid)) }
    }
}

private val EVENT_LABELS = mapOf(
    "cta_click" to ("👆" to "Clicked a button"), "nav_click" to ("🧭" to "Used the menu"), "footer_click" to ("👇" to "Clicked a footer link"),
    "outbound_click" to ("↗️" to "Opened an outside link"), "faq_open" to ("❓" to "Opened an FAQ"), "app_category_filter" to ("🗂️" to "Filtered app types"),
    "contact_email_click" to ("✉️" to "Clicked the email address"), "contact_phone_click" to ("📞" to "Clicked the phone number"),
    "form_start" to ("📝" to "Started the quote form"), "form_validation_error" to ("⚠️" to "Quote form had an error"),
    "form_submit_error" to ("⚠️" to "Quote form failed to send"), "generate_lead" to ("🎯" to "Became a lead"), "chat_open" to ("💬" to "Opened the chat"),
    "chat_start" to ("💬" to "Started a chat"), "chat_message_sent" to ("✉️" to "Sent a chat message"), "chat_engaged" to ("💬" to "Chatted"),
    "chat_handoff_request" to ("🙋" to "Asked for a person"), "chat_quote_click" to ("💡" to "Clicked “Request a quote” in chat"),
    "chat_teaser_shown" to ("👋" to "Saw the chat greeting"), "chat_agent_joined" to ("👤" to "Team member joined the chat"),
    "chat_agent_reply_received" to ("📩" to "Got a reply from the team"), "chat_agent_invite_received" to ("📨" to "Got a chat invite"),
    "chat_close" to ("✖️" to "Closed the chat"), "scroll_depth" to ("📜" to "Scrolled"),
)

// =====================================================================
// Insights (analytics)

private val RANGES = listOf("24h" to "24 hours", "7d" to "7 days", "30d" to "30 days", "90d" to "90 days", "12m" to "12 months", "all" to "All time")

@Composable
fun InsightsScreen(nav: Nav) {
    var range by rememberSaveable { mutableStateOf("30d") }
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(range) {
        data = null
        try { data = Api.obj("/admin/analytics?range=$range&tz=${Api.enc(Api.tz)}"); error = null } catch (e: Exception) { error = e.message }
    }
    Column(Modifier.fillMaxSize().background(C.page)) {
        DetailTopBar("Insights", "Traffic and behaviour on appleiosapps.com") { nav.pop() }
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            RANGES.forEach { (k, l) -> FilterChip(l, range == k) { range = k } }
        }
        ErrorBar(error)
        val d = data
        if (d == null) { if (error == null) Loading(); return@Column }
        val t = d.getJSONObject("totals"); val p = d.getJSONObject("previous")
        val series = d.getJSONArray("series").objects()
        val bucket = d.optString("bucket")
        fun label(s: String) = when (bucket) { "hour" -> s.substring(11, 13) + "h"; "month" -> s.substring(5, 7) + "/" + s.substring(2, 4); else -> s.substring(8, 10) + "/" + s.substring(5, 7) }
        fun bars(key: String, labelOf: (JSONObject) -> String = { it.optString("label") }) = d.optJSONArray(key)?.objects()?.map { labelOf(it) to it.optInt("value") }.orEmpty()
        LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        InsightTile("👥", "Visitors", t.optInt("visitors"), p.optInt("visitors"), "violet", Modifier.weight(1f))
                        InsightTile("✨", "New visitors", t.optInt("new_visitors"), p.optInt("new_visitors"), "sky", Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        InsightTile("📄", "Page views", t.optInt("pageviews"), p.optInt("pageviews"), "teal", Modifier.weight(1f))
                        InsightTile("💬", "Chats", t.optInt("chats"), p.optInt("chats"), "blue", Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        InsightTile("🎯", "Quote requests", t.optInt("quotes"), p.optInt("quotes"), "pink", Modifier.weight(1f))
                        val e = d.getJSONObject("engagement")
                        StatTile("⏱️", "Time per visitor", dur(e.optInt("avg_visitor_sec")), Grad.getValue("slate"), Modifier.weight(1f), sub = "${e.optInt("avg_scroll")}% average scroll")
                    }
                }
            }
            item {
                Panel {
                    SectionTitle("📈", "Visitors over time")
                    Legend(C.violet to "Visitors", Color(0xFFF47230) to "New visitors")
                    LineChart(listOf(C.violet to series.map { it.optInt("visitors") }, Color(0xFFF47230) to series.map { it.optInt("new_visitors") }), series.map { label(it.optString("bucket")) }, 170.dp)
                }
            }
            item {
                Panel {
                    SectionTitle("💬", "Chats and quote requests")
                    Legend(C.violet to "Chats", Color(0xFF00B894) to "Quotes")
                    LineChart(listOf(C.violet to series.map { it.optInt("chats") }, Color(0xFF00B894) to series.map { it.optInt("quotes") }), series.map { label(it.optString("bucket")) })
                }
            }
            item {
                val f = d.getJSONObject("funnel"); val top = f.optInt("visitors").coerceAtLeast(1)
                Panel {
                    SectionTitle("🧭", "Visitor journey", "From first page to a quote")
                    BarList(listOf("Visited the site" to f.optInt("visitors"), "Viewed more than one page" to f.optInt("explored"),
                        "Started a chat" to f.optInt("chats"), "Sent a quote request" to f.optInt("quotes"))) { i ->
                        if (i == 0) null else "${(listOf(f.optInt("visitors"), f.optInt("explored"), f.optInt("chats"), f.optInt("quotes"))[i] * 100.0 / top).roundToInt()}% of visitors"
                    }
                }
            }
            item { Panel { SectionTitle("🧲", "Where visitors come from"); BarList(bars("sources")) } }
            item {
                val pages = d.optJSONArray("pages")?.objects().orEmpty()
                Panel { SectionTitle("🔥", "Most viewed pages"); BarList(pages.map { (it.str("title")?.substringBefore(" | ") ?: it.optString("label")) to it.optInt("value") }) { i -> pages[i].optString("label") } }
            }
            item { Panel { SectionTitle("🌍", "Countries and regions"); BarList(bars("zones")) } }
            item { Panel { SectionTitle("📲", "Devices"); BarList(bars("devices") { it.optString("label").replaceFirstChar { c -> c.uppercase() } }) } }
            item { Panel { SectionTitle("🧭", "Browsers"); BarList(bars("browsers")) } }
            item { Panel { SectionTitle("💻", "Operating systems"); BarList(bars("os")) } }
            item { Panel { SectionTitle("🛬", "Landing pages", "The first page new visitors open"); BarList(bars("landing")) } }
            item { Panel { SectionTitle("🖱️", "Most clicked", "Buttons, menu items and FAQs"); BarList(bars("clicked")) } }
            item { Panel { SectionTitle("⏳", "How long visitors stay"); BarList(bars("engagedSpread")) } }
        }
    }
}

@Composable
private fun InsightTile(icon: String, label: String, now: Int, before: Int, grad: String, modifier: Modifier) {
    val sub = if (before > 0) {
        val d = ((now - before) * 100.0 / before).roundToInt()
        if (d == 0) "Same as before" else "${if (d > 0) "↑" else "↓"} ${kotlin.math.abs(d)}% vs previous"
    } else "No earlier data"
    StatTile(icon, label, num(now), Grad.getValue(grad), modifier, sub = sub)
}
