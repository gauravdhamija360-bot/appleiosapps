package com.appleiosapps.admin

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.Calendar

/** Sends "Today on the website" every evening at the chosen time. */
class DailySummary : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        schedule(context) // next one
        if (!Prefs.dailySummary || Prefs.token == null) return
        val pending = goAsync()
        Thread {
            try { Stats.fetch()?.let { Notifier.summary(context, it) } } finally { pending.finish() }
        }.start()
    }

    companion object {
        private fun intent(ctx: Context) = PendingIntent.getBroadcast(ctx, 77, Intent(ctx, DailySummary::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        fun schedule(ctx: Context) {
            val am = ctx.getSystemService(AlarmManager::class.java)
            am.cancel(intent(ctx))
            if (!Prefs.dailySummary || Prefs.token == null) return
            val at = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, Prefs.summaryAt / 60); set(Calendar.MINUTE, Prefs.summaryAt % 60)
                set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
                if (timeInMillis <= System.currentTimeMillis() + 30_000) add(Calendar.DAY_OF_YEAR, 1)
            }
            // Inexact on purpose: no special alarm permission needed; arrives within a few minutes.
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.timeInMillis, intent(ctx))
        }

        /** Shows today's summary now (the "Send me today's summary now" button). */
        fun sendNow(ctx: Context, done: (Boolean) -> Unit) = Thread {
            val s = Stats.fetch()
            if (s != null) Notifier.summary(ctx, s)
            done(s != null)
        }.start()
    }
}
