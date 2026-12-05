package com.appleiosapps.admin.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.abs

// ---------------- Formatting ----------------

fun ago(t: Long): String {
    if (t <= 0) return ""
    val s = ((System.currentTimeMillis() - t) / 1000).coerceAtLeast(0)
    return when {
        s < 45 -> "now"
        s < 3600 -> "${s / 60} min"
        s < 86400 -> "${s / 3600} h"
        s < 7 * 86400 -> "${s / 86400} d"
        else -> SimpleDateFormat("d MMM", Locale.getDefault()).format(Date(t))
    }
}

fun clock(t: Long): String = SimpleDateFormat("h:mm a", Locale.getDefault()).format(Date(t))
fun dateTime(t: Long): String = SimpleDateFormat("d MMM, h:mm a", Locale.getDefault()).format(Date(t))

fun dayLabel(t: Long): String {
    val c = Calendar.getInstance().apply { timeInMillis = t }
    val now = Calendar.getInstance()
    fun same(a: Calendar, b: Calendar) = a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR)
    if (same(c, now)) return "Today"
    now.add(Calendar.DAY_OF_YEAR, -1)
    if (same(c, now)) return "Yesterday"
    return SimpleDateFormat("EEEE, d MMM", Locale.getDefault()).format(Date(t))
}

fun dur(sec: Int): String = when {
    sec < 60 -> "${sec}s"
    sec < 3600 -> "${sec / 60}m ${sec % 60}s"
    else -> "${sec / 3600}h ${(sec % 3600) / 60}m"
}

fun num(n: Int): String = if (n >= 10_000) String.format(Locale.getDefault(), "%.1fK", n / 1000.0) else "%,d".format(n)

// ---------------- Avatars and badges ----------------

private val GRADS = listOf(
    Color(0xFF8B5CF6) to Color(0xFFEC4899), Color(0xFF2563EB) to Color(0xFF06B6D4), Color(0xFFF59E0B) to Color(0xFFEF4444),
    Color(0xFF10B981) to Color(0xFF0EA5E9), Color(0xFFEC4899) to Color(0xFFF97316), Color(0xFF6366F1) to Color(0xFFA855F7),
    Color(0xFF14B8A6) to Color(0xFF84CC16), Color(0xFF0EA5E9) to Color(0xFF6366F1),
)

@Composable
fun Avatar(key: String, label: String, size: Dp = 46.dp, online: Boolean = false) {
    val (a, b) = GRADS[(key.hashCode() and 0x7fffffff) % GRADS.size]
    val letter = label.trim().firstOrNull { it.isLetterOrDigit() }?.uppercase() ?: "?"
    Box {
        Box(Modifier.size(size).clip(CircleShape).background(Brush.linearGradient(listOf(a, b))), contentAlignment = Alignment.Center) {
            Text(letter, color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.42f).sp)
        }
        if (online) Box(
            Modifier.align(Alignment.BottomEnd).size(size * 0.28f).clip(CircleShape).background(Color.White).padding(2.dp)
                .clip(CircleShape).background(Color(0xFF22C55E))
        )
    }
}

@Composable
fun Pill(text: String, bg: Color, fg: Color, modifier: Modifier = Modifier, size: TextUnit = 11.5.sp) {
    Text(text, color = fg, fontSize = size, fontWeight = FontWeight.SemiBold, maxLines = 1,
        modifier = modifier.clip(RoundedCornerShape(99.dp)).background(bg).padding(horizontal = 8.dp, vertical = 3.dp))
}

@Composable
fun CountBadge(n: Int, bg: Color = C.violet) {
    if (n <= 0) return
    Box(Modifier.height(20.dp).clip(RoundedCornerShape(99.dp)).background(bg).padding(horizontal = 6.dp), contentAlignment = Alignment.Center) {
        Text(if (n > 99) "99+" else "$n", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
    }
}

/** Chat mode label: AI / waiting / you / closed. */
@Composable
fun ModeBadge(mode: String, status: String, agent: String?) = when {
    status == "closed" -> Pill("Closed", Color(0xFFF1F5F9), C.ink2)
    mode == "waiting" -> Pill("🙋 Wants a person", C.amberSoft, Color(0xFF92400E))
    mode == "agent" -> Pill("👤 ${agent?.substringBefore(' ') ?: "Team"}", C.blueSoft, Color(0xFF1E40AF))
    else -> Pill("🤖 AI", C.violetSoft, C.violetDark)
}

// ---------------- Surfaces and buttons ----------------

@Composable
fun Panel(modifier: Modifier = Modifier, padding: Dp = 16.dp, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Color.White).border(1.dp, C.line, RoundedCornerShape(20.dp))
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(padding),
        content = content,
    )
}

@Composable
fun SectionTitle(icon: String, title: String, sub: String? = null, trailing: @Composable RowScope.() -> Unit = {}) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(bottom = 10.dp)) {
        Box(Modifier.size(36.dp).clip(RoundedCornerShape(11.dp)).background(C.violetSoft), contentAlignment = Alignment.Center) { Text(icon, fontSize = 17.sp) }
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = C.ink)
            if (sub != null) Text(sub, fontSize = 12.sp, color = C.ink2)
        }
        trailing()
    }
}

@Composable
fun GradientButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, small: Boolean = false, onClick: () -> Unit) {
    Box(
        modifier.clip(RoundedCornerShape(99.dp)).background(if (enabled) C.brand else Brush.linearGradient(listOf(C.ink3, C.ink3)))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = if (small) 14.dp else 20.dp, vertical = if (small) 8.dp else 13.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = if (small) 13.sp else 15.sp, maxLines = 1) }
}

@Composable
fun SoftButton(text: String, modifier: Modifier = Modifier, fg: Color = C.violet, bg: Color = C.violetSoft, small: Boolean = true, onClick: () -> Unit) {
    Box(
        modifier.clip(RoundedCornerShape(99.dp)).background(bg).clickable(onClick = onClick)
            .padding(horizontal = if (small) 13.dp else 18.dp, vertical = if (small) 7.dp else 12.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, color = fg, fontWeight = FontWeight.SemiBold, fontSize = if (small) 13.sp else 14.5.sp, maxLines = 1) }
}

@Composable
fun FilterChip(text: String, selected: Boolean, count: Int? = null, onClick: () -> Unit) {
    Row(
        Modifier.clip(RoundedCornerShape(99.dp)).background(if (selected) C.ink else Color.White)
            .border(1.dp, if (selected) C.ink else C.line, RoundedCornerShape(99.dp)).clickable(onClick = onClick)
            .padding(horizontal = 13.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text, color = if (selected) Color.White else C.ink, fontSize = 13.sp, fontWeight = FontWeight.Medium)
        if (count != null && count > 0) {
            Spacer(Modifier.width(6.dp))
            Text("$count", color = if (selected) Color(0xFFE2E8F0) else C.ink2, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun Loading(text: String = "Loading…") = Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = C.violet)
        Spacer(Modifier.width(10.dp)); Text(text, color = C.ink2)
    }
}

@Composable
fun Empty(icon: String, title: String, sub: String? = null) = Column(
    Modifier.fillMaxWidth().padding(vertical = 48.dp, horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally,
) {
    Text(icon, fontSize = 44.sp)
    Spacer(Modifier.height(10.dp))
    Text(title, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = C.ink, textAlign = TextAlign.Center)
    if (sub != null) Text(sub, color = C.ink2, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 4.dp))
}

@Composable
fun ErrorBar(text: String?, onRetry: (() -> Unit)? = null) {
    if (text == null) return
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp).clip(RoundedCornerShape(14.dp)).background(C.redSoft).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("⚠️ $text", color = Color(0xFF991B1B), fontSize = 13.sp, modifier = Modifier.weight(1f))
        if (onRetry != null) SoftButton("Retry", fg = C.red, bg = Color.White, onClick = onRetry)
    }
}

// ---------------- Stat tile ----------------

@Composable
fun StatTile(icon: String, label: String, value: String, brush: Brush, modifier: Modifier = Modifier, now: Int? = null, before: Int? = null, sub: String? = null, onClick: (() -> Unit)? = null) {
    Column(
        modifier.clip(RoundedCornerShape(20.dp)).background(brush).then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(14.dp),
    ) {
        Text("$icon  $label", color = Color.White.copy(alpha = 0.92f), fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(value, color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 2.dp))
        val line = when {
            sub != null -> sub
            now != null && before != null && before > 0 -> {
                val d = Math.round((now - before) * 100.0 / before).toInt()
                if (d == 0) "Same as yesterday" else "${if (d > 0) "↑" else "↓"} ${abs(d)}% vs yesterday"
            }
            now != null && before == 0 -> if (now > 0) "New today" else "None yet"
            else -> null
        }
        if (line != null) Text(line, color = Color.White.copy(alpha = 0.85f), fontSize = 11.5.sp, maxLines = 1)
    }
}

val Grad = mapOf(
    "violet" to Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF4F46E5))),
    "teal" to Brush.linearGradient(listOf(Color(0xFF0F766E), Color(0xFF0284C7))),
    "pink" to Brush.linearGradient(listOf(Color(0xFFBE185D), Color(0xFF7C3AED))),
    "blue" to Brush.linearGradient(listOf(Color(0xFF1D4ED8), Color(0xFF7C3AED))),
    "green" to Brush.linearGradient(listOf(Color(0xFF047857), Color(0xFF0F766E))),
    "amber" to Brush.linearGradient(listOf(Color(0xFFB45309), Color(0xFFBE123C))),
    "sky" to Brush.linearGradient(listOf(Color(0xFF0369A1), Color(0xFF4F46E5))),
    "slate" to Brush.linearGradient(listOf(Color(0xFF334155), Color(0xFF1E293B))),
)

// ---------------- Charts ----------------

/** Smooth-ish line chart with up to 3 series and a labelled x-axis. */
@Composable
fun LineChart(series: List<Pair<Color, List<Int>>>, labels: List<String>, height: Dp = 150.dp) {
    val max = (series.flatMap { it.second }.maxOrNull() ?: 0).coerceAtLeast(1)
    Column {
        Canvas(Modifier.fillMaxWidth().height(height)) {
            val w = size.width; val h = size.height
            for (i in 0..3) {
                val y = h * i / 3f
                drawLine(Color(0xFFEEF0F6), Offset(0f, y), Offset(w, y), strokeWidth = 1.dp.toPx())
            }
            series.forEach { (color, vals) ->
                if (vals.size < 2) return@forEach
                val path = Path()
                val fill = Path()
                vals.forEachIndexed { i, v ->
                    val x = w * i / (vals.size - 1); val y = h - (v.toFloat() / max) * (h - 6.dp.toPx()) - 3.dp.toPx()
                    if (i == 0) { path.moveTo(x, y); fill.moveTo(x, h); fill.lineTo(x, y) } else { path.lineTo(x, y); fill.lineTo(x, y) }
                }
                fill.lineTo(w, h); fill.close()
                drawPath(fill, Brush.verticalGradient(listOf(color.copy(alpha = 0.18f), Color.Transparent)))
                drawPath(path, color, style = Stroke(width = 2.5.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
            }
        }
        if (labels.isNotEmpty()) Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            val step = (labels.size / 5).coerceAtLeast(1)
            labels.forEachIndexed { i, l -> if (i % step == 0 || i == labels.lastIndex) Text(l, fontSize = 10.sp, color = C.ink3) }
        }
        Text("Most: ${num(max)}", fontSize = 10.sp, color = C.ink3)
    }
}

@Composable
fun Legend(vararg items: Pair<Color, String>) = Row(horizontalArrangement = Arrangement.spacedBy(14.dp), modifier = Modifier.padding(bottom = 8.dp)) {
    items.forEach { (c, t) ->
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(9.dp).clip(CircleShape).background(c)); Spacer(Modifier.width(5.dp)); Text(t, fontSize = 12.sp, color = C.ink2)
        }
    }
}

/** Ranked horizontal bars. */
@Composable
fun BarList(rows: List<Pair<String, Int>>, empty: String = "No data yet", sub: ((Int) -> String?)? = null) {
    if (rows.isEmpty()) { Text(empty, color = C.ink3, fontSize = 13.sp); return }
    val max = rows.maxOf { it.second }.coerceAtLeast(1)
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        rows.forEachIndexed { i, (label, v) ->
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(label, fontSize = 13.5.sp, color = C.ink, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(num(v), fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = C.ink)
                }
                sub?.invoke(i)?.let { Text(it, fontSize = 11.5.sp, color = C.ink3, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                Box(Modifier.padding(top = 4.dp).fillMaxWidth().height(7.dp).clip(RoundedCornerShape(99.dp)).background(Color(0xFFF1F0F7))) {
                    Box(Modifier.fillMaxWidth(v.toFloat() / max).height(7.dp).clip(RoundedCornerShape(99.dp)).background(C.brand))
                }
            }
        }
    }
}

@Composable
fun Metric(label: String, value: String, sub: String? = null, modifier: Modifier = Modifier) {
    Column(modifier.clip(RoundedCornerShape(14.dp)).background(Color(0xFFF8F7FF)).padding(12.dp)) {
        Text(label, fontSize = 12.sp, color = C.ink2, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(value, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.ink)
        if (sub != null) Text(sub, fontSize = 11.sp, color = C.ink3, maxLines = 2)
    }
}

@Composable
fun KeyValue(label: String, value: String?) {
    if (value.isNullOrBlank()) return
    Row(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
        Text(label, fontSize = 13.sp, color = C.ink2, modifier = Modifier.width(110.dp))
        Text(value, fontSize = 13.5.sp, color = C.ink, modifier = Modifier.weight(1f))
    }
}

/** List padding that keeps the last item clear of Android's bottom buttons / gesture bar. */
val ScreenPadding: PaddingValues
    @Composable get() {
        val bottom = androidx.compose.foundation.layout.WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
        return PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 28.dp + bottom)
    }
