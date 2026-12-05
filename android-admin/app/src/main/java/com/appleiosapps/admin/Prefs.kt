package com.appleiosapps.admin

import android.content.Context
import android.content.SharedPreferences

/** App settings and the console sign-in (kept only on this phone). */
object Prefs {
    /** The app works only with the live website. */
    const val LIVE_SERVER = "https://appleiosapps.com"

    private val sp: SharedPreferences
        get() = AdminApplication.instance.getSharedPreferences("admin", Context.MODE_PRIVATE)

    /**
     * Always the live site. Developer builds can be pointed at a local copy for testing with
     * `adb shell run-as com.appleiosapps.admin` (pref "dev_server"); release builds ignore it.
     */
    val server: String
        get() = if (BuildConfig.DEBUG) sp.getString("dev_server", null)?.trimEnd('/') ?: LIVE_SERVER else LIVE_SERVER

    var token: String?
        get() = sp.getString("token", null)
        set(v) = sp.edit().putString("token", v).apply()

    var agentName: String
        get() = sp.getString("agent_name", "")!!
        set(v) = sp.edit().putString("agent_name", v).apply()

    /** A new person arrives on the website. */
    var alertVisitors by flag("alert_visitors", true)
    /** A visitor opens the chat. */
    var alertNewChat by flag("alert_new_chat", true)
    /** Every message a visitor sends (also while the AI is answering). */
    var alertMessages by flag("alert_messages", true)
    /** A visitor asks to talk to a person. */
    var alertWaiting by flag("alert_waiting", true)
    /** Contact details shared in chat, and new quote requests. */
    var alertLeads by flag("alert_leads", true)
    /** Show the team as available for chat while the app runs in the background. */
    var stayAvailable by flag("stay_available", false)
    var askedBattery by flag("asked_battery", false)

    /** A summary of the day's numbers, every evening. */
    var dailySummary by flag("daily_summary", true)
    /** Minutes after midnight for the daily summary (default 21:00). */
    var summaryAt by number("summary_at", 21 * 60)

    /** Quiet hours: visitor alerts arrive without sound (chats and leads still ring). */
    var quietHours by flag("quiet_hours", false)
    var quietStart by number("quiet_start", 23 * 60)
    var quietEnd by number("quiet_end", 8 * 60)

    /** Ask for fingerprint, face or screen lock to open the console. */
    var appLock by flag("app_lock", false)

    fun inQuietHours(nowMinutes: Int): Boolean {
        if (!quietHours) return false
        val s = quietStart; val e = quietEnd
        return if (s <= e) nowMinutes in s until e else nowMinutes >= s || nowMinutes < e
    }

    private fun number(key: String, default: Int) = object : kotlin.properties.ReadWriteProperty<Any, Int> {
        override fun getValue(thisRef: Any, property: kotlin.reflect.KProperty<*>) = sp.getInt(key, default)
        override fun setValue(thisRef: Any, property: kotlin.reflect.KProperty<*>, value: Int) {
            sp.edit().putInt(key, value).apply()
        }
    }

    private fun flag(key: String, default: Boolean) = object : kotlin.properties.ReadWriteProperty<Any, Boolean> {
        override fun getValue(thisRef: Any, property: kotlin.reflect.KProperty<*>) = sp.getBoolean(key, default)
        override fun setValue(thisRef: Any, property: kotlin.reflect.KProperty<*>, value: Boolean) {
            sp.edit().putBoolean(key, value).apply()
        }
    }
}
