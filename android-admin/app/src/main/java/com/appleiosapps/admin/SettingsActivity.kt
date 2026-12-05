package com.appleiosapps.admin

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import kotlin.reflect.KMutableProperty0

/** Which alerts to get, their tones, and background settings. */
class SettingsActivity : AppCompatActivity() {

    private lateinit var col: LinearLayout
    private lateinit var batteryBtn: Button

    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = true
        col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(8), dp(18), dp(28)) }
        val scroll = ScrollView(this).apply { addView(col) }
        setContentView(scroll)
        ViewCompat.setOnApplyWindowInsetsListener(scroll) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); WindowInsetsCompat.CONSUMED
        }

        header()

        section("🔔 What to alert me about")
        toggle("🟢 New visitor on the website", "Doorbell tone", Prefs::alertVisitors)
        toggle("💬 A visitor starts a chat", "Live chat tone", Prefs::alertNewChat)
        toggle("✉️ Every message from a visitor", "Also while the AI is answering", Prefs::alertMessages)
        toggle("🙋 A visitor asks for a person", "Live chat tone — reply from the alert to join", Prefs::alertWaiting)
        toggle("⭐ Leads", "Contact details shared in chat and new quote requests · sparkle tone", Prefs::alertLeads)

        section("🎵 Tones")
        toneRow("Visitor arrives", R.raw.tone_visitor, Notifier.CH_VISITORS)
        toneRow("Live chat", R.raw.tone_chat, Notifier.CH_CHAT)
        toneRow("Lead / quote request", R.raw.tone_lead, Notifier.CH_LEADS)
        note("Tap Change to pick any other ringtone, volume or vibration for that alert in Android settings.")

        section("🟣 Availability")
        toggle("Stay available for chat while the app is closed",
            "Visitors are offered a person when you're available. Turn off if you can't answer quickly.",
            Prefs::stayAvailable) { LiveService.instance?.setAvailable(it) }

        section("🔋 Run in the background")
        batteryBtn = button("") { openBattery() }
        note("Allowing this stops Android from pausing alerts to save battery. On some phones (Xiaomi, Oppo, Vivo, Samsung) also set the app's battery use to \"No restrictions\".")

        section("⚙️ Advanced")
        val server = EditText(this).apply {
            setText(Prefs.server); inputType = InputType.TYPE_TEXT_VARIATION_URI; textSize = 15f
        }
        col.addView(label("Website address"))
        col.addView(server, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        button("Save address") {
            Prefs.server = server.text.toString()
            server.setText(Prefs.server)
            LiveService.restart(this)
        }
        button("Restart alerts") { LiveService.restart(this) }
        note("Signed in as ${Prefs.agentName.ifBlank { "—" }} · version ${BuildConfig.VERSION_NAME}. Sign out from the console's Sign out button.")
    }

    override fun onResume() {
        super.onResume()
        val ok = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)
        batteryBtn.text = if (ok) "✅ Allowed to run in the background" else "Allow running in the background"
        batteryBtn.isEnabled = !ok
    }

    @SuppressLint("BatteryLife")
    private fun openBattery() = runCatching {
        startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
    }

    // ---------------- Small UI helpers ----------------

    private fun header() {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(18), dp(18), dp(18))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.parseColor("#4C1D95"), Color.parseColor("#7C3AED"), Color.parseColor("#DB2777")))
                .apply { cornerRadius = dp(18).toFloat() }
        }
        box.addView(TextView(this).apply { text = "Alerts & settings"; setTextColor(Color.WHITE); textSize = 22f; typeface = Typeface.DEFAULT_BOLD })
        box.addView(TextView(this).apply {
            text = if (LiveService.instance != null) "● Live alerts are on" else "○ Alerts start after you sign in"
            setTextColor(Color.parseColor("#F5F3FF")); textSize = 14f; setPadding(0, dp(4), 0, 0)
        })
        col.addView(box, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(10) })
    }

    private fun section(title: String) = col.addView(TextView(this).apply {
        text = title; textSize = 16f; typeface = Typeface.DEFAULT_BOLD; setTextColor(Color.parseColor("#1E1B4B"))
        setPadding(0, dp(22), 0, dp(6))
    })

    private fun label(t: String) = TextView(this).apply { text = t; textSize = 13f; setTextColor(Color.parseColor("#64748B")) }

    private fun note(t: String) = col.addView(TextView(this).apply {
        text = t; textSize = 13f; setTextColor(Color.parseColor("#64748B")); setPadding(0, dp(6), 0, 0)
    })

    private fun toggle(title: String, sub: String, prop: KMutableProperty0<Boolean>, onChange: (Boolean) -> Unit = {}) {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(8), 0, dp(8)) }
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        texts.addView(TextView(this).apply { text = title; textSize = 15f; setTextColor(Color.parseColor("#0F172A")) })
        texts.addView(label(sub))
        val sw = SwitchCompat(this).apply { isChecked = prop.get() }
        sw.setOnCheckedChangeListener { _, on -> prop.set(on); onChange(on) }
        row.setOnClickListener { sw.toggle() }
        row.addView(texts, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        row.addView(sw)
        col.addView(row)
    }

    private fun toneRow(name: String, raw: Int, channel: String) {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(4), 0, dp(4)) }
        row.addView(TextView(this).apply { text = name; textSize = 15f; setTextColor(Color.parseColor("#0F172A")) }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
        row.addView(Button(this).apply { text = "▶ Play"; isAllCaps = false; setOnClickListener { Notifier.preview(this@SettingsActivity, raw) } })
        row.addView(Button(this).apply {
            text = "Change"; isAllCaps = false
            setOnClickListener {
                if (Build.VERSION.SDK_INT >= 26) runCatching {
                    startActivity(Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, packageName).putExtra(Settings.EXTRA_CHANNEL_ID, channel))
                }
            }
        })
        col.addView(row)
    }

    private fun button(t: String, onClick: () -> Unit) = Button(this).apply {
        text = t; isAllCaps = false; setOnClickListener { onClick() }
        col.addView(this, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(6) })
    }
}
