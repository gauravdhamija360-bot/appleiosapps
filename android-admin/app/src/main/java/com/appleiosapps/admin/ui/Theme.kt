package com.appleiosapps.admin.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

object C {
    val violet = Color(0xFF7C3AED)
    val violetDark = Color(0xFF4C1D95)
    val pink = Color(0xFFDB2777)
    val violetSoft = Color(0xFFF1EBFF)
    val page = Color(0xFFF6F5FB)
    val ink = Color(0xFF0F172A)
    val ink2 = Color(0xFF64748B)
    val ink3 = Color(0xFF94A3B8)
    val line = Color(0xFFECEAF6)
    val green = Color(0xFF059669)
    val greenSoft = Color(0xFFDCFCE7)
    val amber = Color(0xFFD97706)
    val amberSoft = Color(0xFFFEF3C7)
    val red = Color(0xFFDC2626)
    val redSoft = Color(0xFFFEE2E2)
    val blue = Color(0xFF2563EB)
    val blueSoft = Color(0xFFDBEAFE)
    val brand = Brush.linearGradient(listOf(violet, pink))
    val hero = Brush.linearGradient(listOf(violetDark, violet, pink))
}

private val scheme = lightColorScheme(
    primary = C.violet, onPrimary = Color.White, primaryContainer = C.violetSoft, onPrimaryContainer = C.violetDark,
    secondary = C.pink, background = C.page, surface = Color.White, onSurface = C.ink, onBackground = C.ink,
    surfaceVariant = Color(0xFFF1F0F7), onSurfaceVariant = C.ink2, outline = C.line, error = C.red,
    surfaceContainer = Color.White, surfaceContainerLow = Color.White, surfaceContainerHigh = Color.White,
)

@Composable
fun AdminTheme(content: @Composable () -> Unit) = MaterialTheme(
    colorScheme = scheme,
    shapes = Shapes(small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(18.dp), large = RoundedCornerShape(24.dp)),
    content = content,
)
