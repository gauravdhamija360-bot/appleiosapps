package com.appleiosapps.admin

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock

/**
 * Every 15 minutes: restarts the alerts if the phone stopped them (common on Samsung, Xiaomi…)
 * and reconnects a connection that has been down.
 */
class Watchdog : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (Prefs.token == null) return
        val service = LiveService.instance
        if (service == null) LiveService.start(context) else service.nudge()
        schedule(context)
    }

    companion object {
        private const val EVERY = 15 * 60_000L

        fun schedule(ctx: Context) {
            val pi = PendingIntent.getBroadcast(ctx, 78, Intent(ctx, Watchdog::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val am = ctx.getSystemService(AlarmManager::class.java)
            am.cancel(pi)
            if (Prefs.token == null) return
            am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + EVERY, pi)
        }
    }
}
