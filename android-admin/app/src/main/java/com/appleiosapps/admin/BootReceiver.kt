package com.appleiosapps.admin

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Starts the alerts again after the phone restarts or the app is updated. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (Prefs.token != null) LiveService.start(context)
        DailySummary.schedule(context)
        Watchdog.schedule(context)
        StatsWidget.render(context)
    }
}
