package com.appleiosapps.admin

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.text.format.DateFormat
import android.widget.RemoteViews
import java.util.Date

/** Home-screen widget: people on the site now, and today's visitors, chats, waiting chats and new quotes. */
class StatsWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        render(context)
        val pending = goAsync()
        Thread { try { Stats.fetch(); render(context) } finally { pending.finish() } }.start()
    }

    companion object {
        /** People on the website right now, as last seen by the live alerts (null when alerts are off). */
        @Volatile var onSite: Int? = null

        fun refreshAsync(ctx: Context) {
            if (!hasWidgets(ctx)) return
            Thread { Stats.fetch(); render(ctx) }.start()
        }

        fun hasWidgets(ctx: Context) =
            AppWidgetManager.getInstance(ctx).getAppWidgetIds(ComponentName(ctx, StatsWidget::class.java)).isNotEmpty()

        fun render(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, StatsWidget::class.java))
            if (ids.isEmpty()) return
            val v = RemoteViews(ctx.packageName, R.layout.widget_stats)
            val s = Stats.cached()
            val signedIn = Prefs.token != null

            v.setTextViewText(R.id.live, when {
                !signedIn -> "Sign in to see live numbers"
                onSite != null -> "● ${onSite} on the site now"
                else -> "● Live alerts are off"
            })
            if (s != null && signedIn) {
                v.setTextViewText(R.id.n_visitors, s.visitors.toString())
                v.setTextViewText(R.id.n_chats, s.chats.toString())
                v.setTextViewText(R.id.n_waiting, (s.waiting + s.unanswered).toString())
                v.setTextViewText(R.id.n_quotes, s.newQuotes.toString())
                v.setInt(R.id.cell_waiting, "setBackgroundResource",
                    if (s.waiting + s.unanswered > 0) R.drawable.widget_cell_alert else R.drawable.widget_cell)
                val extra = listOfNotNull(
                    "${s.newVisitors} new",
                    if (s.contacts > 0) "${s.contacts} contacts" else null,
                    if (s.quotes > 0) "${s.quotes} quotes today" else null,
                    if (s.aiOn) "AI on" else "AI off",
                ).joinToString(" · ")
                v.setTextViewText(R.id.sub, "Today · $extra")
                v.setTextViewText(R.id.updated, DateFormat.getTimeFormat(ctx).format(Date(s.at)))
            }
            v.setOnClickPendingIntent(R.id.widget_root, Notifier.openIntent(ctx, "overview", 901))
            v.setOnClickPendingIntent(R.id.live, Notifier.openIntent(ctx, "visitors", 902))
            v.setOnClickPendingIntent(R.id.cell_visitors, Notifier.openIntent(ctx, "analytics", 903))
            v.setOnClickPendingIntent(R.id.cell_chats, Notifier.openIntent(ctx, "chats", 904))
            v.setOnClickPendingIntent(R.id.cell_waiting, Notifier.openIntent(ctx, "chats", 905))
            v.setOnClickPendingIntent(R.id.cell_quotes, Notifier.openIntent(ctx, "inquiries", 906))
            mgr.updateAppWidget(ids, v)
        }
    }
}
