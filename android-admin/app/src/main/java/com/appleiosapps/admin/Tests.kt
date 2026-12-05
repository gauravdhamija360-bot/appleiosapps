package com.appleiosapps.admin

import android.content.Context
import java.util.Locale

/** Sample alerts from Alerts & settings, on the real channels and tones. Nothing is sent to the website. */
object Tests {
    const val SESSION = "00000000-0000-4000-8000-000000000000"

    private fun here(): Pair<String, String> {
        val code = Locale.getDefault().country.takeIf { it.length == 2 } ?: "US"
        val flag = code.uppercase().map { Character.toChars(0x1F1E6 + (it - 'A')).concatToString() }.joinToString("")
        return flag to Locale("", code).displayCountry
    }

    fun visitor(ctx: Context) {
        val (flag, country) = here()
        Notifier.visitor(ctx, "🟢 Test: new visitor from $flag $country",
            "Mobile · iOS · Safari\nViewing: Home\nCame from: google / organic", flag, "test-visitor")
    }

    fun chat(ctx: Context) {
        val now = System.currentTimeMillis()
        Notifier.chat(ctx, SESSION, "Test visitor", "🙋 Test: wants a person", listOf(
            Notifier.Line("Test visitor", "Hi! I'd like an app for my restaurant.", now - 60_000, true),
            Notifier.Line("AI assistant", "Happy to help! What should it do?", now - 45_000, false),
            Notifier.Line("Test visitor", "🙋 Can I talk to a person?", now, true),
        ))
    }

    fun lead(ctx: Context) =
        Notifier.lead(ctx, 29_999, "📥 Test: new quote request from Test visitor",
            "test@example.com · +1 555 0100\nApp: Food & Restaurants\nBudget: \$10k–\$25k", "overview")

    /** The Reply action on the test chat alert worked. */
    fun replied(ctx: Context, text: String) {
        Notifier.chat(ctx, SESSION, "Test visitor", "✅ Reply works", listOf(
            Notifier.Line("You", text, System.currentTimeMillis(), false),
            Notifier.Line("Test alert", "✅ Reply works. Real replies go straight to the visitor's chat.", System.currentTimeMillis(), false),
        ), silent = true)
    }
}
