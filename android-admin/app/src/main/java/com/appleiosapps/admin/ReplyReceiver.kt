package com.appleiosapps.admin

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.RemoteInput

/** "Reply" and "Hand back to AI" buttons on chat notifications. */
class ReplyReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val sessionId = intent.getStringExtra(Notifier.EXTRA_SESSION) ?: return
        val service = LiveService.instance
        Log.i("ReplyReceiver", "${intent.action} for $sessionId, service running: ${service != null}")
        if (service == null) { LiveService.start(context); return }
        when (intent.action) {
            ACTION_REPLY -> {
                val text = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(Notifier.KEY_REPLY)?.toString()?.trim()
                Log.i("ReplyReceiver", "reply text present: ${!text.isNullOrEmpty()}")
                if (!text.isNullOrEmpty()) service.reply(sessionId, text)
            }
            ACTION_HANDBACK -> service.handBack(sessionId)
        }
    }

    companion object {
        const val ACTION_REPLY = "com.appleiosapps.admin.REPLY"
        const val ACTION_HANDBACK = "com.appleiosapps.admin.HANDBACK"
    }
}
