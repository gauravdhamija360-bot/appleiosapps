package com.appleiosapps.admin

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.TimeZone

/** Today's numbers from the console's Overview (/api/admin/overview). Cached for the widget. */
data class Stats(
    val visitors: Int = 0,
    val newVisitors: Int = 0,
    val pageviews: Int = 0,
    val chats: Int = 0,
    val contacts: Int = 0,
    val quotes: Int = 0,
    val avgEngagedSec: Int = 0,
    val yVisitors: Int = 0,
    val waiting: Int = 0,
    val unanswered: Int = 0,
    val newQuotes: Int = 0,
    val aiOn: Boolean = false,
    val at: Long = 0,
) {
    companion object {
        private const val KEY = "stats_cache"

        /** Blocking: call off the main thread. Null when signed out or offline. */
        fun fetch(): Stats? {
            val token = Prefs.token ?: return null
            return runCatching {
                val tz = URLEncoder.encode(TimeZone.getDefault().id, "UTF-8")
                val c = URL("${Prefs.server}/api/admin/overview?tz=$tz").openConnection() as HttpURLConnection
                c.setRequestProperty("Authorization", "Bearer $token")
                c.connectTimeout = 12_000; c.readTimeout = 20_000
                if (c.responseCode != 200) { c.disconnect(); return null }
                val text = c.inputStream.bufferedReader().use { it.readText() }
                c.disconnect()
                parse(JSONObject(text)).also { save(it) }
            }.getOrNull()
        }

        private fun parse(o: JSONObject): Stats {
            val t = o.optJSONObject("today") ?: JSONObject()
            val y = o.optJSONObject("sameTimeYesterday") ?: JSONObject()
            val a = o.optJSONObject("attention") ?: JSONObject()
            val ai = o.optJSONObject("health")?.optJSONObject("ai")
            return Stats(
                visitors = t.optInt("visitors"), newVisitors = t.optInt("new_visitors"), pageviews = t.optInt("pageviews"),
                chats = t.optInt("chats"), contacts = t.optInt("contacts"), quotes = t.optInt("quotes"),
                avgEngagedSec = t.optInt("avg_engaged"), yVisitors = y.optInt("visitors"),
                waiting = a.optInt("waiting"), unanswered = a.optInt("unanswered"), newQuotes = a.optInt("new_quotes"),
                aiOn = ai?.optBoolean("enabled") ?: false, at = System.currentTimeMillis(),
            )
        }

        private fun save(s: Stats) {
            val o = JSONObject().put("visitors", s.visitors).put("newVisitors", s.newVisitors).put("pageviews", s.pageviews)
                .put("chats", s.chats).put("contacts", s.contacts).put("quotes", s.quotes).put("avg", s.avgEngagedSec)
                .put("yVisitors", s.yVisitors).put("waiting", s.waiting).put("unanswered", s.unanswered)
                .put("newQuotes", s.newQuotes).put("aiOn", s.aiOn).put("at", s.at)
            prefs().edit().putString(KEY, o.toString()).apply()
        }

        fun cached(): Stats? = prefs().getString(KEY, null)?.let {
            runCatching {
                val o = JSONObject(it)
                Stats(o.optInt("visitors"), o.optInt("newVisitors"), o.optInt("pageviews"), o.optInt("chats"), o.optInt("contacts"),
                    o.optInt("quotes"), o.optInt("avg"), o.optInt("yVisitors"), o.optInt("waiting"), o.optInt("unanswered"),
                    o.optInt("newQuotes"), o.optBoolean("aiOn"), o.optLong("at"))
            }.getOrNull()
        }

        fun clear() = prefs().edit().remove(KEY).apply()

        private fun prefs() = AdminApplication.instance.getSharedPreferences("stats", Context.MODE_PRIVATE)
    }
}

fun durText(sec: Int): String = when {
    sec < 60 -> "${sec}s"
    sec < 3600 -> "${sec / 60}m ${sec % 60}s"
    else -> "${sec / 3600}h ${(sec % 3600) / 60}m"
}
