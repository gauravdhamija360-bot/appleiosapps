package com.appleiosapps.admin.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.appleiosapps.admin.data.Api
import com.appleiosapps.admin.data.Quote
import com.appleiosapps.admin.data.Store
import com.appleiosapps.admin.data.objects
import kotlinx.coroutines.launch
import org.json.JSONObject

val STATUSES = listOf("new", "contacted", "quoted", "won", "lost")
fun statusColor(s: String) = when (s) {
    "new" -> Color(0xFF257DE0); "contacted" -> Color(0xFF7C3AED); "quoted" -> Color(0xFFF47230); "won" -> Color(0xFF00A37A); else -> Color(0xFF94A3B8)
}

@Composable
fun StatusPill(s: String) = Pill(s.replaceFirstChar { it.uppercase() }, statusColor(s).copy(alpha = 0.12f), statusColor(s))

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuotesScreen(nav: Nav) {
    val version by Store.quotesVersion.collectAsState()
    var status by rememberSaveable { mutableStateOf<String?>(null) }
    var quotes by remember { mutableStateOf<List<Quote>?>(null) }
    var summary by remember { mutableStateOf<JSONObject?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var refreshing by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    suspend fun load() {
        try {
            summary = Api.obj("/admin/inquiries/summary?tz=${Api.enc(Api.tz)}")
            quotes = Api.obj("/admin/inquiries?limit=200&offset=0${status?.let { "&status=$it" } ?: ""}").getJSONArray("rows").objects().map { Quote.from(it) }
            error = null
        } catch (e: Exception) { error = e.message }
    }
    LaunchedEffect(status, version) { load() }

    Column(Modifier.fillMaxSize()) {
        TabHeader("Quote requests", summary?.let { "${it.optInt("total")} in total · ${it.optInt("today")} today" })
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip("All", status == null, summary?.optInt("total")) { status = null }
            STATUSES.forEach { s -> FilterChip(s.replaceFirstChar { it.uppercase() }, status == s, summary?.optInt(s)) { status = s } }
        }
        ErrorBar(error) { scope.launch { load() } }
        PullToRefreshBox(refreshing, { scope.launch { refreshing = true; load(); refreshing = false } }, Modifier.fillMaxSize()) {
            LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                val list = quotes
                if (list == null) item { Loading() }
                else if (list.isEmpty()) item { Empty("📭", "No quote requests here", "New requests from the website's quote form show up instantly.") }
                else items(list, key = { it.id }) { q ->
                    Panel(onClick = { nav.push(Route.QuoteDetail(q.id)) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Avatar("q${q.id}", q.name, 44.dp)
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(q.name, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(q.email, fontSize = 12.5.sp, color = C.ink2, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Column(horizontalAlignment = Alignment.End) { StatusPill(q.status); Text(ago(q.createdAt), fontSize = 11.5.sp, color = C.ink3, modifier = Modifier.padding(top = 4.dp)) }
                        }
                        Text(q.appType + (q.budget?.let { " · $it" } ?: ""), fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp, color = C.violetDark, modifier = Modifier.padding(top = 10.dp))
                        Text(q.message, fontSize = 13.5.sp, color = C.ink2, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun QuoteDetailScreen(id: Int, nav: Nav) {
    val ctx = LocalContext.current
    var q by remember { mutableStateOf<Quote?>(null) }
    var notes by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var saved by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(id) {
        try {
            // The list API has every field; find this request in it.
            val rows = Api.obj("/admin/inquiries?limit=500&offset=0").getJSONArray("rows").objects()
            q = rows.firstOrNull { it.optInt("id") == id }?.let { Quote.from(it) }
            notes = q?.notes.orEmpty()
            if (q == null) error = "This quote request was not found."
        } catch (e: Exception) { error = e.message }
    }

    fun update(body: JSONObject, msg: String) = scope.launch {
        try { q = Quote.from(Api.patch("/admin/inquiries/$id", body)).copy(place = q?.place ?: "", source = q?.source); saved = msg; Store.onQuotesChanged() }
        catch (e: Exception) { error = e.message }
    }

    Column(Modifier.fillMaxSize().background(C.page).imePadding()) {
        DetailTopBar(q?.name ?: "Quote request", q?.let { "Received ${dateTime(it.createdAt)}" }) { nav.pop() }
        ErrorBar(error)
        val quote = q
        if (quote == null) { if (error == null) Loading(); return@Column }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = ScreenPadding, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item {
                Panel {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Avatar("q${quote.id}", quote.name, 54.dp); Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(quote.name, fontSize = 19.sp, fontWeight = FontWeight.Bold, color = C.ink)
                            Text(listOfNotNull(quote.company, quote.place.ifBlank { null }).joinToString(" · ").ifBlank { quote.email }, fontSize = 13.sp, color = C.ink2)
                        }
                        StatusPill(quote.status)
                    }
                    Row(Modifier.padding(top = 14.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GradientButton("✉️ Email", small = true) {
                            open(ctx, Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:${quote.email}"))
                                .putExtra(Intent.EXTRA_SUBJECT, "Your ${quote.appType} app — Apple iOS Apps"))
                        }
                        quote.phone?.let { p ->
                            SoftButton("📞 Call") { open(ctx, Intent(Intent.ACTION_DIAL, Uri.parse("tel:$p"))) }
                            SoftButton("🟢 WhatsApp") { open(ctx, Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/${p.filter { it.isDigit() }}"))) }
                        }
                        quote.visitorId?.let { v -> SoftButton("👣 Visitor history") { nav.push(Route.Visitor(v)) } }
                    }
                }
            }
            item {
                Panel {
                    SectionTitle("🚦", "Status", "Move it along as you work on it")
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                        STATUSES.forEach { s ->
                            val on = quote.status == s
                            Text(s.replaceFirstChar { it.uppercase() }, fontWeight = FontWeight.SemiBold, fontSize = 13.sp,
                                color = if (on) Color.White else statusColor(s),
                                modifier = Modifier.clip(RoundedCornerShape(99.dp)).background(if (on) statusColor(s) else statusColor(s).copy(alpha = 0.1f))
                                    .clickable { if (!on) update(JSONObject().put("status", s), "Status: $s") }
                                    .padding(horizontal = 14.dp, vertical = 8.dp))
                        }
                    }
                    if (saved != null) Text("✅ Saved · $saved", fontSize = 12.sp, color = C.green, modifier = Modifier.padding(top = 8.dp))
                }
            }
            item {
                Panel {
                    SectionTitle("📋", "Project")
                    KeyValue("App type", quote.appType)
                    KeyValue("Budget", quote.budget)
                    KeyValue("Timeline", quote.timeline)
                    KeyValue("Engagement", quote.engagement)
                    KeyValue("Email", quote.email)
                    KeyValue("Phone", quote.phone)
                    KeyValue("Came from", quote.source)
                    Text("Message", fontSize = 13.sp, color = C.ink2, modifier = Modifier.padding(top = 10.dp, bottom = 4.dp))
                    Text(quote.message, fontSize = 15.sp, color = C.ink, lineHeight = 21.sp,
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFFF8F7FF)).padding(12.dp))
                }
            }
            item {
                Panel {
                    SectionTitle("📝", "Private notes", "Only your team sees these")
                    OutlinedTextField(notes, { notes = it }, minLines = 3, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp),
                        placeholder = { Text("Call notes, next steps, price quoted…") },
                        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.violet, unfocusedBorderColor = C.line))
                    GradientButton("Save notes", Modifier.padding(top = 10.dp), small = true, enabled = notes != (quote.notes ?: "")) {
                        update(JSONObject().put("notes", notes), "notes")
                    }
                }
            }
        }
    }
}

/** Gradient top bar with a back button for detail screens. */
@Composable
fun DetailTopBar(title: String, sub: String?, onBack: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(C.hero).statusBarsPadding().padding(start = 6.dp, end = 16.dp, top = 6.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        TextButton(onBack) { Text("←", color = Color.White, fontSize = 22.sp) }
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (sub != null) Text(sub, color = Color(0xFFEDE9FE), fontSize = 12.5.sp, maxLines = 1)
        }
    }
}
