package com.appleiosapps.admin

import android.content.Context
import android.content.SharedPreferences

/** App settings and the console sign-in (kept only on this phone). */
object Prefs {
    const val DEFAULT_SERVER = "https://appleiosapps.com"

    private val sp: SharedPreferences
        get() = AdminApplication.instance.getSharedPreferences("admin", Context.MODE_PRIVATE)

    var server: String
        get() = sp.getString("server", DEFAULT_SERVER)!!.trimEnd('/')
        set(v) = sp.edit().putString("server", v.trim().trimEnd('/').ifEmpty { DEFAULT_SERVER }).apply()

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

    private fun flag(key: String, default: Boolean) = object : kotlin.properties.ReadWriteProperty<Any, Boolean> {
        override fun getValue(thisRef: Any, property: kotlin.reflect.KProperty<*>) = sp.getBoolean(key, default)
        override fun setValue(thisRef: Any, property: kotlin.reflect.KProperty<*>, value: Boolean) {
            sp.edit().putBoolean(key, value).apply()
        }
    }
}
