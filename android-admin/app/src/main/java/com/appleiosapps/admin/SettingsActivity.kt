package com.appleiosapps.admin

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationManager
import android.app.TimePickerDialog
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.util.Calendar
import kotlin.reflect.KMutableProperty0

/** Alerts & settings: notification check, test alerts, what to alert about, tones, schedule and security. */
class SettingsActivity : AppCompatActivity() {

    private lateinit var col: LinearLayout
    private lateinit var statusChip: TextView
    private lateinit var checkList: LinearLayout
    private lateinit var checkSummary: TextView
    private val ui = Handler(Looper.getMainLooper())
    private val tick = object : Runnable { override fun run() { refreshLive(); ui.postDelayed(this, 2_000) } }

    // Palette
    private val ink = Color.parseColor("#0F172A")
    private val ink2 = Color.parseColor("#64748B")
    private val violet = Color.parseColor("#7C3AED")
    private val violetSoft = Color.parseColor("#F1EBFF")
    private val green = Color.parseColor("#059669")
    private val amber = Color.parseColor("#D97706")
    private val red = Color.parseColor("#DC2626")

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = true
        window.decorView.setBackgroundColor(Color.parseColor("#F6F5FB"))
        col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(16), dp(6), dp(16), dp(32)) }
        val scroll = ScrollView(this).apply { addView(col); isVerticalScrollBarEnabled = false }
        setContentView(scroll)
        ViewCompat.setOnApplyWindowInsetsListener(scroll) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); WindowInsetsCompat.CONSUMED
        }
        build()
    }

    override fun onResume() { super.onResume(); refreshChecks(); ui.post(tick) }
    override fun onPause() { ui.removeCallbacks(tick); super.onPause() }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        refreshChecks()
    }

    // =====================================================================
    private fun build() {
        header()

        // ---------- Notification check ----------
        val check = card("🩺", "Notification check", "Everything alerts need, checked live on this phone")
        checkSummary = TextView(this).apply { textSize = 14f; typeface = Typeface.DEFAULT_BOLD; setPadding(0, 0, 0, dp(6)) }
        check.addView(checkSummary)
        checkList = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        check.addView(checkList)

        // ---------- Test alerts ----------
        val test = card("🧪", "Test alerts", "Sends a sample of each alert with its own tone. Nothing goes to visitors.")
        test.addView(buttonRow(
            pill("🟢 Visitor", tonal = true) { Tests.visitor(this) },
            pill("💬 Chat", tonal = true) { Tests.chat(this) },
            pill("⭐ Lead", tonal = true) { Tests.lead(this) },
        ))
        test.addView(hint("Try Reply on the test chat alert: \"Reply works\" appears if replying from notifications is OK."))

        // ---------- What to alert ----------
        val what = card("🔔", "Alert me about", null)
        toggle(what, "🟢", "New visitor on the website", "Doorbell tone", Prefs::alertVisitors)
        toggle(what, "💬", "A visitor opens the chat", "Live chat tone", Prefs::alertNewChat)
        toggle(what, "✉️", "Every message from a visitor", "Also while the AI is answering", Prefs::alertMessages)
        toggle(what, "🙋", "A visitor asks for a person", "Live chat tone · reply from the alert to join", Prefs::alertWaiting)
        toggle(what, "⭐", "Leads", "Contact details shared and new quote requests · sparkle tone", Prefs::alertLeads)
        what.addView(hint("No alert rings for the chat you're reading in the app."))

        // ---------- Tones ----------
        val tones = card("🎵", "Tones", "Tap ▶ to hear a tone. Change picks any ringtone, volume or vibration.")
        toneRow(tones, "Visitor arrives", "Doorbell", R.raw.tone_visitor, Notifier.CH_VISITORS)
        toneRow(tones, "Live chat", "Urgent chime", R.raw.tone_chat, Notifier.CH_CHAT)
        toneRow(tones, "Lead / quote", "Sparkle", R.raw.tone_lead, Notifier.CH_LEADS)
        toneRow(tones, "Daily summary", "Sparkle", R.raw.tone_lead, Notifier.CH_SUMMARY)

        // ---------- Availability ----------
        val avail = card("🟣", "Availability", null)
        toggle(avail, "🙋", "Stay available while the app is closed",
            "Visitors are offered a person when you're available. Turn off if you can't answer quickly.",
            Prefs::stayAvailable, onChange = { LiveService.instance?.setAvailable(it) })

        // ---------- Daily summary ----------
        val sum = card("📊", "Daily summary", null)
        toggle(sum, "🌙", "Send me a summary every evening", "Visitors, chats, contacts and quote requests for the day",
            Prefs::dailySummary, onChange = { DailySummary.schedule(this) })
        timeRow(sum, "Summary time", Prefs::summaryAt) { DailySummary.schedule(this) }
        sum.addView(buttonRow(pill("Send today's summary now") {
            DailySummary.sendNow(this) { ok ->
                runOnUiThread { toast(if (ok) "Summary sent" else "Couldn't reach appleiosapps.com. Check the connection.") }
            }
        }))

        // ---------- Quiet hours ----------
        val quiet = card("😴", "Quiet hours", "New-visitor alerts arrive silently. Chats and leads always ring.")
        toggle(quiet, "🔕", "Silent visitor alerts at night", null, Prefs::quietHours)
        timeRow(quiet, "From", Prefs::quietStart)
        timeRow(quiet, "Until", Prefs::quietEnd)

        // ---------- Security ----------
        val sec = card("🔒", "App lock", null)
        val lockable = MainActivity.canLock(this)
        toggle(sec, "👆", "Fingerprint, face or screen lock",
            if (lockable) "Asked when you open the app after a minute away. Alerts still arrive while locked."
            else "Set up a screen lock or fingerprint on this phone first.",
            Prefs::appLock, enabled = lockable)

        // ---------- Home screen ----------
        val home = card("🏠", "Home screen", "Live widget and shortcuts")
        if (Build.VERSION.SDK_INT >= 26 && AppWidgetManager.getInstance(this).isRequestPinAppWidgetSupported) {
            home.addView(buttonRow(pill("Add the live stats widget") {
                AppWidgetManager.getInstance(this).requestPinAppWidget(ComponentName(this, StatsWidget::class.java), null, null)
            }))
        }
        home.addView(hint("Touch and hold the app icon for shortcuts to Live chats, Live visitors, Quote requests and Overview."))

        // ---------- Footer ----------
        col.addView(TextView(this).apply {
            text = "appleiosapps.com · version ${BuildConfig.VERSION_NAME}\nSigned in as ${Prefs.agentName.ifBlank { "—" }} · sign out from the console"
            textSize = 12f; setTextColor(ink2); gravity = Gravity.CENTER; setPadding(0, dp(18), 0, 0)
        })
    }

    // =====================================================================
    // Notification check

    private class Check(
        val ok: Boolean, val title: String, val detail: String,
        val fix: String? = null, val warnOnly: Boolean = false, val action: (() -> Unit)? = null,
    )

    private fun checks(): List<Check> {
        val nm = getSystemService(NotificationManager::class.java)
        val list = mutableListOf<Check>()
        val signedIn = Prefs.token != null
        list += Check(signedIn, "Signed in", if (signedIn) "As ${Prefs.agentName.ifBlank { "your admin account" }}" else "Open the console and sign in")

        val allowed = NotificationManagerCompat.from(this).areNotificationsEnabled() && (Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
        list += Check(allowed, "Notifications allowed", if (allowed) "The app may show alerts" else "Alerts are blocked for this app",
            "Allow") { openAppNotifications() }

        val channels = listOf(Notifier.CH_VISITORS to "Visitor", Notifier.CH_CHAT to "Live chat", Notifier.CH_LEADS to "Leads")
        for ((id, name) in channels) {
            val ch = nm.getNotificationChannel(id)
            val on = ch != null && ch.importance != NotificationManager.IMPORTANCE_NONE
            val loud = on && ch!!.importance >= NotificationManager.IMPORTANCE_DEFAULT && ch.sound != null
            val detail = when {
                !on -> "Turned off in Android settings"
                !loud -> "On, but silent"
                ch!!.importance >= NotificationManager.IMPORTANCE_HIGH -> "On, with sound and pop-up"
                else -> "On, with sound"
            }
            list += Check(allowed && loud, "$name alerts", if (allowed) detail else "Blocked with all app notifications", "Fix") { openChannel(id) }
        }

        val battery = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)
        list += Check(battery, "Runs in the background", if (battery) "Android won't pause the alerts" else "Android may pause alerts to save battery",
            "Allow") { openBattery() }
        if (Build.MANUFACTURER.equals("samsung", true)) {
            list += Check(false, "Samsung: never sleeping",
                "Battery › Background usage limits › Never sleeping apps › add iOS Apps Admin. Also App info › Battery › Unrestricted.",
                "Open", warnOnly = true) { openAppDetails() }
        }

        val dnd = nm.currentInterruptionFilter.let { it != NotificationManager.INTERRUPTION_FILTER_ALL && it != NotificationManager.INTERRUPTION_FILTER_UNKNOWN }
        list += Check(!dnd, "Do Not Disturb", if (dnd) "On: alerts may stay silent" else "Off", "Settings", warnOnly = true) {
            runCatching { startActivity(Intent(Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS)) }
        }

        val ringer = getSystemService(AudioManager::class.java).ringerMode
        list += Check(ringer == AudioManager.RINGER_MODE_NORMAL, "Sound mode", when (ringer) {
            AudioManager.RINGER_MODE_SILENT -> "Phone is on mute: alerts won't make a sound"
            AudioManager.RINGER_MODE_VIBRATE -> "Phone is on vibrate: alerts won't make a sound"
            else -> "Sound on"
        }, warnOnly = true)
        return list
    }

    private val connectionRow by lazy { LinearLayout(this).apply { orientation = LinearLayout.VERTICAL } }

    private fun refreshChecks() {
        val list = checks()
        checkList.removeAllViews()
        (connectionRow.parent as? LinearLayout)?.removeView(connectionRow)
        checkList.addView(connectionRow)
        list.forEach { checkList.addView(checkRow(it)) }
        val bad = list.count { !it.ok && !it.warnOnly }
        val warn = list.count { !it.ok && it.warnOnly }
        checkSummary.text = when {
            bad > 0 -> "⚠️ $bad thing${if (bad == 1) "" else "s"} to fix so you don't miss alerts"
            warn > 0 -> "✅ Alerts are set up · $warn tip${if (warn == 1) "" else "s"} below"
            else -> "✅ Everything is set for alerts"
        }
        checkSummary.setTextColor(if (bad > 0) red else green)
        refreshLive()
    }

    /** Live connection status (updates every 2 seconds). */
    private fun refreshLive() {
        val s = LiveService.instance
        val on = s != null && Health.connected
        val since = Health.lastEventAt.takeIf { it > 0 }?.let { ago(it) }
        val detail = when {
            Prefs.token == null -> "Starts after you sign in"
            s == null -> "Alerts are stopped"
            on -> "Live with appleiosapps.com" + (since?.let { " · last update $it" } ?: "")
            else -> "Reconnecting…" + (Health.lastError?.let { " ($it)" } ?: "")
        }
        connectionRow.removeAllViews()
        connectionRow.addView(checkRow(Check(on, "Live connection", detail, if (Prefs.token != null) "Reconnect" else null) {
            LiveService.restart(this); toast("Reconnecting…")
        }))
        statusChip.text = when {
            on -> "●  Live alerts on"
            Prefs.token == null -> "○  Signed out"
            else -> "●  Reconnecting…"
        }
        (statusChip.background as GradientDrawable).setColor(Color.parseColor(if (on) "#5510B981" else "#55F59E0B"))
    }

    private fun checkRow(c: Check): View {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(8), 0, dp(8)) }
        val color = if (c.ok) green else if (c.warnOnly) amber else red
        row.addView(TextView(this).apply {
            text = if (c.ok) "✓" else "!"; setTextColor(Color.WHITE); textSize = 13f; typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
            background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }
        }, LinearLayout.LayoutParams(dp(24), dp(24)).apply { marginEnd = dp(12) })
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        texts.addView(TextView(this).apply { text = c.title; textSize = 15f; setTextColor(ink); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL) })
        texts.addView(TextView(this).apply { text = c.detail; textSize = 12.5f; setTextColor(ink2) })
        row.addView(texts, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { marginEnd = dp(8) })
        val act = c.action
        if (!c.ok && c.fix != null && act != null) row.addView(pill(c.fix, tonal = true, small = true) { act() })
        return row
    }

    private fun ago(t: Long): String {
        val s = ((System.currentTimeMillis() - t) / 1000).coerceAtLeast(0)
        return if (s < 5) "just now" else if (s < 60) "${s}s ago" else "${s / 60} min ago"
    }

    // =====================================================================
    // Building blocks

    private fun header() {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(18), dp(20), dp(20))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.parseColor("#4C1D95"), Color.parseColor("#7C3AED"), Color.parseColor("#DB2777")))
                .apply { cornerRadius = dp(24).toFloat() }
            elevation = dp(6).toFloat()
        }
        val top = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        top.addView(TextView(this).apply {
            text = "←"; textSize = 20f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
            background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.parseColor("#33FFFFFF")) }
            setOnClickListener { finish() }; contentDescription = "Back"
        }, LinearLayout.LayoutParams(dp(38), dp(38)).apply { marginEnd = dp(12) })
        top.addView(TextView(this).apply { text = "Alerts & settings"; setTextColor(Color.WHITE); textSize = 22f; typeface = Typeface.DEFAULT_BOLD },
            LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        box.addView(top)
        statusChip = TextView(this).apply {
            textSize = 13f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(12), dp(6), dp(12), dp(6))
            background = GradientDrawable().apply { cornerRadius = dp(99).toFloat(); setColor(Color.parseColor("#5510B981")) }
        }
        box.addView(statusChip, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(14) })
        box.addView(TextView(this).apply {
            text = "appleiosapps.com · visitors, chats and leads"; setTextColor(Color.parseColor("#EDE9FE")); textSize = 13f
            setPadding(0, dp(10), 0, 0)
        })
        col.addView(box, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(10); bottomMargin = dp(4) })
    }

    /** White rounded card with an emoji badge, title and optional subtitle. Returns its content column. */
    private fun card(icon: String, title: String, sub: String?): LinearLayout {
        val c = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(16), dp(16), dp(12))
            background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(20).toFloat(); setStroke(dp(1), Color.parseColor("#ECEAF6")) }
            elevation = dp(1).toFloat()
        }
        val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        head.addView(TextView(this).apply {
            text = icon; textSize = 17f; gravity = Gravity.CENTER
            background = GradientDrawable().apply { setColor(violetSoft); cornerRadius = dp(12).toFloat() }
        }, LinearLayout.LayoutParams(dp(38), dp(38)).apply { marginEnd = dp(12) })
        val t = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        t.addView(TextView(this).apply { text = title; textSize = 17f; typeface = Typeface.DEFAULT_BOLD; setTextColor(ink) })
        if (sub != null) t.addView(TextView(this).apply { text = sub; textSize = 12.5f; setTextColor(ink2) })
        head.addView(t, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        c.addView(head, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(8) })
        col.addView(c, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(14) })
        return c
    }

    private fun hint(t: String) = TextView(this).apply { text = t; textSize = 12.5f; setTextColor(ink2); setPadding(0, dp(8), 0, dp(4)) }

    /** Rounded pill button: gradient (primary) or soft violet (tonal), with a ripple. */
    private fun pill(label: String, tonal: Boolean = false, small: Boolean = false, onClick: () -> Unit): TextView {
        val radius = dp(99).toFloat()
        val bg = if (tonal) GradientDrawable().apply { setColor(violetSoft); cornerRadius = radius }
        else GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.parseColor("#7C3AED"), Color.parseColor("#DB2777"))).apply { cornerRadius = radius }
        val mask = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = radius }
        return TextView(this).apply {
            text = label; gravity = Gravity.CENTER; isClickable = true; isFocusable = true; maxLines = 1
            textSize = if (small) 13f else 14.5f; typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(if (tonal) violet else Color.WHITE)
            setPadding(dp(if (small) 14 else 16), dp(if (small) 7 else 12), dp(if (small) 14 else 16), dp(if (small) 7 else 12))
            background = RippleDrawable(ColorStateList.valueOf(Color.parseColor(if (tonal) "#337C3AED" else "#40FFFFFF")), bg, mask)
            setOnClickListener { onClick() }
        }
    }

    private fun buttonRow(vararg buttons: TextView): LinearLayout {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(6), 0, dp(4)) }
        buttons.forEachIndexed { i, b ->
            row.addView(b, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { if (i > 0) marginStart = dp(8) })
        }
        return row
    }

    private fun toggle(parent: LinearLayout, icon: String, title: String, sub: String?, prop: KMutableProperty0<Boolean>,
                       enabled: Boolean = true, onChange: (Boolean) -> Unit = {}) {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(9), 0, dp(9)) }
        row.addView(TextView(this).apply { text = icon; textSize = 18f }, LinearLayout.LayoutParams(dp(34), WRAP_CONTENT))
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        texts.addView(TextView(this).apply { text = title; textSize = 15f; setTextColor(ink) })
        if (sub != null) texts.addView(TextView(this).apply { text = sub; textSize = 12.5f; setTextColor(ink2) })
        val states = arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf())
        val sw = SwitchCompat(this).apply {
            isChecked = prop.get() && enabled; isEnabled = enabled
            thumbTintList = ColorStateList(states, intArrayOf(Color.WHITE, Color.WHITE))
            trackTintList = ColorStateList(states, intArrayOf(violet, Color.parseColor("#CBD5E1")))
            trackTintMode = android.graphics.PorterDuff.Mode.SRC_IN
        }
        sw.setOnCheckedChangeListener { _, on -> prop.set(on); onChange(on) }
        row.alpha = if (enabled) 1f else 0.5f
        row.setOnClickListener { if (enabled) sw.toggle() }
        row.addView(texts, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { marginEnd = dp(10) })
        row.addView(sw)
        parent.addView(row)
    }

    private fun toneRow(parent: LinearLayout, name: String, tone: String, raw: Int, channel: String) {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(6), 0, dp(6)) }
        val play = TextView(this).apply {
            text = "▶"; textSize = 15f; setTextColor(Color.WHITE); gravity = Gravity.CENTER; isClickable = true
            background = RippleDrawable(ColorStateList.valueOf(Color.parseColor("#40FFFFFF")),
                GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.parseColor("#7C3AED"), Color.parseColor("#DB2777"))).apply { shape = GradientDrawable.OVAL }, null)
            setOnClickListener { Notifier.preview(this@SettingsActivity, raw) }
            contentDescription = "Play $name tone"
        }
        row.addView(play, LinearLayout.LayoutParams(dp(40), dp(40)).apply { marginEnd = dp(12) })
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        texts.addView(TextView(this).apply { text = name; textSize = 15f; setTextColor(ink) })
        texts.addView(TextView(this).apply { text = tone; textSize = 12.5f; setTextColor(ink2) })
        row.addView(texts, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        row.addView(pill("Change", tonal = true, small = true) { openChannel(channel) })
        parent.addView(row)
    }

    private fun timeText(minutes: Int): String {
        val c = Calendar.getInstance().apply { set(Calendar.HOUR_OF_DAY, minutes / 60); set(Calendar.MINUTE, minutes % 60) }
        return DateFormat.getTimeFormat(this).format(c.time)
    }

    private fun timeRow(parent: LinearLayout, label: String, prop: KMutableProperty0<Int>, onChange: () -> Unit = {}) {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(34), dp(4), 0, dp(4)) }
        row.addView(TextView(this).apply { text = label; textSize = 15f; setTextColor(ink) }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        lateinit var btn: TextView
        btn = pill("🕘  ${timeText(prop.get())}", tonal = true, small = true) {
            TimePickerDialog(this, { _, h, m ->
                prop.set(h * 60 + m); btn.text = "🕘  ${timeText(prop.get())}"; onChange()
            }, prop.get() / 60, prop.get() % 60, DateFormat.is24HourFormat(this)).show()
        }
        row.addView(btn)
        parent.addView(row)
    }

    private fun toast(t: String) = Toast.makeText(this, t, Toast.LENGTH_LONG).show()

    // =====================================================================
    // Android settings screens

    private fun openChannel(channel: String) = runCatching {
        startActivity(Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, packageName).putExtra(Settings.EXTRA_CHANNEL_ID, channel))
    }

    private fun openAppNotifications() {
        val granted = Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        if (!granted && shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 8); return
        }
        runCatching { startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)) }
    }

    @SuppressLint("BatteryLife")
    private fun openBattery() = runCatching {
        startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
    }

    private fun openAppDetails() = runCatching {
        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
    }
}
