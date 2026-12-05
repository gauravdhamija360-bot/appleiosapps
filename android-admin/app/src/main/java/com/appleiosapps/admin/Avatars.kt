package com.appleiosapps.admin

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface

/** Round gradient avatars for notifications: a visitor's initial, or a flag / emoji. */
object Avatars {
    private val GRADS = listOf(
        "#8B5CF6" to "#EC4899", "#2563EB" to "#06B6D4", "#F59E0B" to "#EF4444", "#10B981" to "#0EA5E9",
        "#EC4899" to "#F97316", "#6366F1" to "#A855F7", "#14B8A6" to "#84CC16", "#0EA5E9" to "#6366F1",
    )

    fun of(key: String, label: String, size: Int = 192): Bitmap {
        val (a, b) = GRADS[(key.hashCode() and 0x7fffffff) % GRADS.size]
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(0f, 0f, size.toFloat(), size.toFloat(), Color.parseColor(a), Color.parseColor(b), Shader.TileMode.CLAMP)
        }
        c.drawCircle(size / 2f, size / 2f, size / 2f, bg)
        val text = label.trim().ifEmpty { "?" }.let { t ->
            val first = t.codePointAt(0)
            if (Character.isLetterOrDigit(first)) t.substring(0, Character.charCount(first)).uppercase() else t
        }
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE; textAlign = Paint.Align.CENTER; typeface = Typeface.DEFAULT_BOLD
            textSize = size * if (text.length > 2) 0.42f else 0.46f
        }
        c.drawText(text, size / 2f, size / 2f - (p.descent() + p.ascent()) / 2, p)
        return bmp
    }
}
