package com.appleiosapps.admin.ui

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.MediaStore
import android.widget.Toast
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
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
import androidx.core.content.FileProvider
import com.appleiosapps.admin.Prefs
import com.appleiosapps.admin.data.Api
import com.appleiosapps.admin.data.Store
import com.appleiosapps.admin.data.objects
import com.appleiosapps.admin.data.placeOf
import com.appleiosapps.admin.data.parseTime
import com.appleiosapps.admin.data.str
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.util.Calendar
import kotlin.math.roundToInt

private val EVENT = mapOf(
    "chat_handoff_request" to ("🙋" to "Asked for a person"), "form_start" to ("📝" to "Started the quote form"),
    "generate_lead" to ("🎯" to "Became a lead"), "contact_email_click" to ("✉️" to "Clicked the email address"),
    "contact_phone_click" to ("📞" to "Clicked the phone number"), "cta_click" to ("👆" to "Clicked a button"),
    "chat_quote_click" to ("💡" to "Clicked “Request a quote” in chat"), "faq_open" to ("❓" to "Opened an FAQ"),
    "outbound_click" to ("↗️" to "Opened an outside link"), "form_submit_error" to ("⚠️" to "Quote form failed to send"),
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OverviewScreen(nav: Nav) {
    val ctx = LocalContext.current
    val visitors by Store.visitors.collectAsState()
    val quotesV by Store.quotesVersion.collectAsState()
    val recordsV by Store.recordsVersion.collectAsState()
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var feed by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }
    var refreshing by remember { mutableStateOf(false) }
    var feedFilter by remember { mutableStateOf("all") }
    var feedSize by remember { mutableStateOf(25) }
    val scope = rememberCoroutineScope()

    suspend fun load() {
        try {
            data = Api.obj("/admin/overview?tz=${Api.enc(Api.tz)}")
            feed = Api.arr("/admin/activity?limit=150&days=14").objects()
            error = null
        } catch (e: Exception) { error = e.message }
    }
    LaunchedEffect(quotesV, recordsV) { load() }
    LaunchedEffect(Unit) { while (true) { delay(30_000); load() } }

    PullToRefreshBox(refreshing, { scope.launch { refreshing = true; load(); refreshing = false } }, Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                val h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
                val hello = when { h < 5 -> "Working late"; h < 12 -> "Good morning"; h < 17 -> "Good afternoon"; else -> "Good evening" }
                TabHeaderInline("$hello${Prefs.agentName.substringBefore(' ').takeIf { it.isNotBlank() }?.let { ", $it" } ?: ""} 👋", "Today on appleiosapps.com")
            }
            item { ErrorBar(error) { scope.launch { load() } } }
            val d = data
            if (d == null) { if (error == null) item { Loading() }; return@LazyColumn }
            val t = d.getJSONObject("today"); val y = d.getJSONObject("sameTimeYesterday"); val at = d.getJSONObject("attention")

            // ---------- Needs you now ----------
            item {
                val items = listOfNotNull(
                    at.optInt("waiting").takeIf { it > 0 }?.let { Triple("🙋", "$it ${if (it == 1) "visitor wants" else "visitors want"} a person", Tab.Chats) },
                    at.optInt("unanswered").takeIf { it > 0 }?.let { Triple("💬", "$it ${if (it == 1) "chat is" else "chats are"} waiting for your reply", Tab.Chats) },
                    at.optInt("new_quotes").takeIf { it > 0 }?.let { Triple("📥", "$it new quote request${if (it == 1) "" else "s"}" + (at.optInt("stale_quotes").takeIf { s -> s > 0 }?.let { s -> " · $s older than a day" } ?: ""), Tab.Quotes) },
                    at.optInt("uncontacted_leads").takeIf { it > 0 }?.let { Triple("📇", "$it chat lead${if (it == 1) "" else "s"} to follow up", Tab.Chats) },
                )
                Panel {
                    SectionTitle("⚡", if (items.isEmpty()) "All clear" else "Needs you now",
                        if (items.isEmpty()) "Nobody is waiting and every quote request has been looked at" else null)
                    items.forEach { (icon, text, tab) ->
                        Row(
                            Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(14.dp)).background(if (icon == "🙋") C.redSoft else C.amberSoft)
                                .clickable { nav.tab = tab }.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(icon, fontSize = 20.sp); Spacer(Modifier.width(10.dp))
                            Text(text, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = C.ink, modifier = Modifier.weight(1f))
                            Text("›", fontSize = 20.sp, color = C.ink2)
                        }
                    }
                }
            }

            // ---------- Today ----------
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatTile("●", "On the site now", "${visitors.size}", Grad.getValue("green"), Modifier.weight(1f), sub = "${visitors.count { it.inChat }} in a chat") { nav.tab = Tab.Live }
                        StatTile("👥", "Visitors today", num(t.optInt("visitors")), Grad.getValue("violet"), Modifier.weight(1f), t.optInt("visitors"), y.optInt("visitors"))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatTile("✨", "New visitors", num(t.optInt("new_visitors")), Grad.getValue("sky"), Modifier.weight(1f), t.optInt("new_visitors"), y.optInt("new_visitors"))
                        StatTile("📄", "Page views", num(t.optInt("pageviews")), Grad.getValue("teal"), Modifier.weight(1f), t.optInt("pageviews"), y.optInt("pageviews"))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatTile("💬", "Chats", num(t.optInt("chats")), Grad.getValue("blue"), Modifier.weight(1f), t.optInt("chats"), y.optInt("chats")) { nav.tab = Tab.Chats }
                        StatTile("📇", "Contacts shared", num(t.optInt("contacts")), Grad.getValue("amber"), Modifier.weight(1f), t.optInt("contacts"), y.optInt("contacts"))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatTile("🎯", "Quote requests", num(t.optInt("quotes")), Grad.getValue("pink"), Modifier.weight(1f), t.optInt("quotes"), y.optInt("quotes")) { nav.tab = Tab.Quotes }
                        StatTile("⏱️", "Time per visitor", dur(t.optInt("avg_engaged")), Grad.getValue("slate"), Modifier.weight(1f), t.optInt("avg_engaged"), y.optInt("avg_engaged"))
                    }
                }
            }

            // ---------- Charts ----------
            item {
                val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
                val hourly = d.getJSONArray("hourly").objects()
                Panel {
                    SectionTitle("🕒", "Today, hour by hour", "Visitors each hour")
                    Legend(C.violet to "Today", Color(0xFFF47230) to "Yesterday")
                    LineChart(listOf(C.violet to hourly.filter { it.optInt("hour") <= hour }.map { it.optInt("today") }, Color(0xFFF47230) to hourly.map { it.optInt("yesterday") }),
                        hourly.map { val hh = it.optInt("hour"); if (hh == 0) "12a" else if (hh < 12) "${hh}a" else if (hh == 12) "12p" else "${hh - 12}p" })
                }
            }
            item {
                val week = d.getJSONArray("week").objects()
                Panel {
                    SectionTitle("📅", "Last 7 days", "Visitors, chats and quote requests")
                    Legend(C.violet to "Visitors", Color(0xFFF47230) to "Chats", Color(0xFF00B894) to "Quotes")
                    LineChart(listOf(C.violet to week.map { it.optInt("visitors") }, Color(0xFFF47230) to week.map { it.optInt("chats") }, Color(0xFF00B894) to week.map { it.optInt("quotes") }),
                        week.map { it.optString("day").take(10).let { s -> s.substring(8) + "/" + s.substring(5, 7) } })
                }
            }

            // ---------- Chat performance ----------
            item {
                val ch = d.getJSONObject("chats"); val total = ch.optInt("total"); val reply = ch.getJSONObject("reply")
                fun pct(a: Int) = if (total > 0) "${(a * 100.0 / total).roundToInt()}%" else "–"
                Panel {
                    SectionTitle("🤖", "Live chat performance", "Last 30 days")
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Metric("Chats", num(total), "${ch.optInt("closed")} closed", Modifier.weight(1f))
                        Metric("AI handled alone", pct(ch.optInt("ai_only")), "${ch.optInt("ai_only")} chats", Modifier.weight(1f))
                    }
                    Spacer(Modifier.size(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Metric("Team joined", num(ch.optInt("with_team")), "${ch.optInt("asked_for_person")} asked for a person", Modifier.weight(1f))
                        Metric("Contact captured", pct(ch.optInt("with_contact")), "${ch.optInt("with_contact")} chats", Modifier.weight(1f))
                    }
                    Spacer(Modifier.size(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Metric("Your reply time", if (reply.optInt("n") > 0) dur(reply.optInt("median_sec")) else "–",
                            if (reply.optInt("n") > 0) "median · avg ${dur(reply.optInt("avg_sec"))}" else "No team replies yet", Modifier.weight(1f))
                        Metric("Messages per chat", ch.optDouble("avg_messages", 0.0).let { if (it > 0) "%.1f".format(it) else "–" }, "average", Modifier.weight(1f))
                    }
                    val agents = ch.getJSONArray("agents").objects()
                    if (agents.isNotEmpty()) {
                        Text("Team replies", fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = C.ink2, modifier = Modifier.padding(top = 14.dp, bottom = 8.dp))
                        BarList(agents.map { it.optString("name") to it.optInt("replies") }) { i -> "${agents[i].optInt("chats")} chats · last ${ago(parseTime(agents[i].str("last_reply")))} ago" }
                    }
                }
            }

            // ---------- Pipeline ----------
            item {
                val p = d.getJSONObject("pipeline")
                val decided = p.optInt("won") + p.optInt("lost")
                Panel {
                    SectionTitle("💼", "Sales pipeline", "All quote requests · ${p.optInt("last30")} in the last 30 days")
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("new" to Color(0xFF257DE0), "contacted" to C.violet, "quoted" to Color(0xFFF47230), "won" to Color(0xFF00A37A), "lost" to C.ink3).forEach { (k, c) ->
                            Column(
                                Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(c.copy(alpha = 0.1f)).clickable { nav.tab = Tab.Quotes }.padding(vertical = 10.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Text("${p.optInt(k)}", fontWeight = FontWeight.Bold, fontSize = 19.sp, color = C.ink)
                                Text(k.replaceFirstChar { it.uppercase() }, fontSize = 10.5.sp, color = C.ink2, maxLines = 1)
                            }
                        }
                    }
                    Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Metric("Win rate", if (decided > 0) "${(p.optInt("won") * 100.0 / decided).roundToInt()}%" else "–",
                            if (decided > 0) "${p.optInt("won")} won of $decided" else "No decided quotes yet", Modifier.weight(1f))
                        Metric("Still open", "${p.optInt("new") + p.optInt("contacted") + p.optInt("quoted")}", "new, contacted or quoted", Modifier.weight(1f))
                    }
                    p.optJSONArray("app_types")?.objects()?.takeIf { it.isNotEmpty() }?.let { rows ->
                        Text("Most requested apps", fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = C.ink2, modifier = Modifier.padding(top = 14.dp, bottom = 8.dp))
                        BarList(rows.map { it.optString("label") to it.optInt("value") })
                    }
                }
            }

            // ---------- Activity feed ----------
            item {
                fun group(a: JSONObject) = when (a.optString("kind")) {
                    "visitor", "return" -> "visitors"; "chat" -> "chats"; "quote" -> "leads"
                    else -> when (a.optString("event")) { "chat_handoff_request" -> "chats"; "generate_lead", "contact_email_click", "contact_phone_click" -> "leads"; else -> "actions" }
                }
                val shown = feed.filter { feedFilter == "all" || group(it) == feedFilter }
                Panel {
                    SectionTitle("📡", "Everything happening", "Last 14 days · tap to open")
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("all" to "Everything", "visitors" to "🟢 Visitors", "chats" to "💬 Chats", "leads" to "⭐ Leads", "actions" to "👆 Actions").forEach { (k, l) ->
                            FilterChip(l, feedFilter == k, if (k == "all") null else feed.count { group(it) == k }) { feedFilter = k }
                        }
                    }
                    if (shown.isEmpty()) Text("Nothing yet.", color = C.ink3, fontSize = 13.sp)
                    shown.take(feedSize).forEachIndexed { i, a ->
                        if (i > 0) HorizontalDivider(color = C.line)
                        ActivityRow(a) {
                            when {
                                a.optString("kind") == "quote" -> a.optInt("inquiry_id").takeIf { it > 0 }?.let { nav.push(Route.QuoteDetail(it)) } ?: run { nav.tab = Tab.Quotes }
                                (a.optString("kind") == "chat" || a.optString("event") == "chat_handoff_request") && a.str("session_id") != null -> nav.push(Route.Conversation(a.getString("session_id")))
                                a.str("visitor_id") != null -> nav.push(Route.Visitor(a.getString("visitor_id")))
                            }
                        }
                    }
                    if (shown.size > feedSize) SoftButton("Show more", Modifier.padding(top = 10.dp)) { feedSize += 25 }
                }
            }

            // ---------- Health + export ----------
            item {
                val h = d.getJSONObject("health"); val ai = h.getJSONObject("ai")
                Panel {
                    SectionTitle("🩺", "Site health")
                    HealthRow(true, "Website and server are running", "up ${dur(h.optInt("uptime_sec")).substringBefore(' ')} since the last update")
                    HealthRow(ai.optBoolean("enabled"), if (ai.optBoolean("enabled")) "AI assistant is on" else "AI assistant is off",
                        if (ai.optBoolean("enabled")) h.str("last_ai_reply")?.let { "last AI reply ${ago(parseTime(it))} ago" } ?: "no AI replies yet"
                        else "Add the Anthropic API key on the server to switch it on")
                    HealthRow(true, "Database ${(h.optLong("db_bytes") / 1_000_000.0).let { "%.1f MB".format(it) }}",
                        "${num(h.optInt("visitors"))} visitors · ${num(h.optInt("chats"))} chats · ${num(h.optInt("messages"))} messages · ${num(h.optInt("quotes"))} quotes")
                }
            }
            item {
                Panel {
                    SectionTitle("📤", "Export to spreadsheet", "CSV files saved to Downloads")
                    listOf(Triple("quotes", "⭐ Quote requests", "Contact details, status and notes"),
                        Triple("chats", "💬 Chats with transcripts", "Every conversation in full"),
                        Triple("visitors", "👥 Visitor records", "Location, device, source and visits")).forEach { (k, l, s) ->
                        Row(
                            Modifier.fillMaxWidth().padding(top = 8.dp).clip(RoundedCornerShape(14.dp)).background(Color(0xFFF8F7FF))
                                .clickable { scope.launch { exportCsv(ctx, k) } }.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(Modifier.weight(1f)) { Text(l, fontWeight = FontWeight.SemiBold, color = C.ink); Text(s, fontSize = 12.sp, color = C.ink2) }
                            Box(Modifier.size(36.dp).clip(CircleShape).background(C.brand), contentAlignment = Alignment.Center) { Text("⬇", color = Color.White, fontSize = 16.sp) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ActivityRow(a: JSONObject, onClick: () -> Unit) {
    val kind = a.optString("kind")
    val (icon, title) = when (kind) {
        "visitor" -> "🟢" to "New visitor arrived"
        "return" -> "🔁" to "Returning visitor (visit ${a.optString("detail")})"
        "chat" -> "💬" to "Chat started${a.str("name")?.let { " by $it" } ?: ""}"
        "quote" -> "⭐" to "Quote request from ${a.optString("name")}"
        else -> (EVENT[a.optString("event")] ?: ("👆" to a.optString("event"))).let { (i, t) -> i to (t + (a.str("detail")?.let { ": “${it.take(50)}”" } ?: "")) }
    }
    val sub = listOfNotNull(
        placeOf(a.str("city"), a.str("country"), a.str("country_code"), a.str("timezone")),
        listOfNotNull(a.str("device")?.replaceFirstChar { it.uppercase() }, a.str("os")).joinToString(" · ").ifBlank { null },
        if (kind == "visitor") a.str("source")?.takeIf { it != "(direct) / (none)" }?.let { "from $it" } else null,
        if (kind == "quote") a.str("detail") else null,
    ).joinToString(" · ")
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(36.dp).clip(CircleShape).background(Color(0xFFF2F1FB)), contentAlignment = Alignment.Center) { Text(icon, fontSize = 16.sp) }
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = C.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(sub, fontSize = 12.sp, color = C.ink2, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text(ago(parseTime(a.str("at"))), fontSize = 11.5.sp, color = C.ink3)
    }
}

@Composable
private fun HealthRow(ok: Boolean, title: String, sub: String) = Row(Modifier.padding(vertical = 6.dp), verticalAlignment = Alignment.Top) {
    Box(Modifier.padding(top = 5.dp).size(10.dp).clip(CircleShape).background(if (ok) Color(0xFF22C55E) else Color(0xFFF59E0B)))
    Spacer(Modifier.width(10.dp))
    Column { Text(title, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = C.ink); Text(sub, fontSize = 12.sp, color = C.ink2) }
}

/** Downloads a CSV from the server and saves it to Downloads (or shares it on older phones). */
suspend fun exportCsv(ctx: Context, kind: String) {
    Toast.makeText(ctx, "Preparing the file…", Toast.LENGTH_SHORT).show()
    try {
        val text = Api.text("/admin/export/$kind")
        val name = "appleiosapps-$kind-${java.time.LocalDate.now()}.csv"
        val uri = withContext(Dispatchers.IO) {
            if (Build.VERSION.SDK_INT >= 29) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name); put(MediaStore.Downloads.MIME_TYPE, "text/csv")
                    put(MediaStore.Downloads.RELATIVE_PATH, "Download/")
                }
                ctx.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!.also { u ->
                    ctx.contentResolver.openOutputStream(u)!!.use { it.write(text.toByteArray()) }
                }
            } else {
                val f = File(File(ctx.cacheDir, "exports").apply { mkdirs() }, name).apply { writeText(text) }
                FileProvider.getUriForFile(ctx, "${ctx.packageName}.files", f)
            }
        }
        Toast.makeText(ctx, "✅ Saved to Downloads: $name", Toast.LENGTH_LONG).show()
        open(ctx, Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Open or share $name"))
    } catch (e: Exception) {
        Toast.makeText(ctx, "⚠️ ${e.message}", Toast.LENGTH_LONG).show()
    }
}
