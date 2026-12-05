package com.appleiosapps.admin

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.appleiosapps.admin.data.Api
import com.appleiosapps.admin.data.Store
import com.appleiosapps.admin.ui.AdminApp
import com.appleiosapps.admin.ui.AdminTheme
import com.appleiosapps.admin.ui.C
import com.appleiosapps.admin.ui.GradientButton
import com.appleiosapps.admin.ui.LoginScreen
import com.appleiosapps.admin.ui.Nav

/** The native admin app: sign-in, then Chats, Live, Overview, Quotes and More. */
class MainActivity : AppCompatActivity() {

    private val nav = Nav()
    private var signedIn by mutableStateOf(Prefs.token != null)
    private var locked by mutableStateOf(false)
    private var authInProgress = false
    private var pausedAt = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        Api.onUnauthorized = { runOnUiThread { if (signedIn) { signOut(); Toast.makeText(this, "Your sign-in has ended. Please sign in again.", Toast.LENGTH_LONG).show() } } }
        locked = lockNeeded()
        nav.open(intent.getStringExtra(Notifier.EXTRA_TARGET))

        setContent {
            AdminTheme {
                // Keep every screen clear of Android's buttons and camera cut-out on the sides (landscape).
                androidx.compose.foundation.layout.Box(
                    Modifier.fillMaxSize().background(C.page).windowInsetsPadding(
                        androidx.compose.foundation.layout.WindowInsets.safeDrawing.only(androidx.compose.foundation.layout.WindowInsetsSides.Horizontal)
                    )
                ) {
                when {
                    !signedIn -> LoginScreen { token, name -> onSignedIn(token, name) }
                    locked -> LockScreen()
                    else -> AdminApp(nav, onSignOut = { signOut() }, onSettings = { startActivity(Intent(this@MainActivity, SettingsActivity::class.java)) })
                }
                }
            }
        }
        askForNotifications()
        if (signedIn) { LiveService.start(this); Store.loadChats() }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        nav.open(intent.getStringExtra(Notifier.EXTRA_TARGET))
    }

    override fun onResume() {
        super.onResume()
        inForeground = true
        openChat?.let { Notifier.cancel(this, Notifier.chatId(it)) }
        if (signedIn) { LiveService.start(this); Store.loadChats() }
        if (!authInProgress && lockNeeded() && (unlockedAt == 0L || System.currentTimeMillis() - pausedAt > LOCK_AFTER_MS)) { locked = true; unlock() }
    }

    override fun onPause() {
        inForeground = false
        if (!authInProgress) pausedAt = System.currentTimeMillis()
        super.onPause()
    }

    // ---------------- Sign in / out ----------------

    private fun onSignedIn(token: String, name: String) {
        Prefs.token = token
        if (name.isNotBlank()) Prefs.agentName = name
        signedIn = true
        Notifier.cancel(this, Notifier.ID_SIGNED_OUT)
        LiveService.restart(this)
        Store.loadChats()
        askBatteryOnce()
    }

    private fun signOut() {
        Prefs.token = null
        signedIn = false
        LiveService.stop(this)
        Notifier.cancelAll(this)
        Store.clear(); Stats.clear()
        DailySummary.schedule(this); Watchdog.schedule(this)
        StatsWidget.onSite = null; StatsWidget.render(this)
    }

    // ---------------- Permissions ----------------

    private fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7)
    }

    /** Once, after sign-in: let alerts run in the background without the phone pausing them. */
    private fun askBatteryOnce() {
        val pm = getSystemService(PowerManager::class.java)
        if (Prefs.askedBattery || pm.isIgnoringBatteryOptimizations(packageName)) return
        Prefs.askedBattery = true
        AlertDialog.Builder(this)
            .setTitle("Keep alerts on all the time")
            .setMessage("So you never miss a visitor or a chat, allow the app to run in the background. Android will ask you to confirm.")
            .setPositiveButton("Allow") { _, _ ->
                runCatching {
                    @SuppressLint("BatteryLife")
                    val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
                    startActivity(i)
                }
            }
            .setNegativeButton("Not now", null)
            .show()
    }

    // ---------------- App lock ----------------

    private fun lockNeeded() = signedIn && Prefs.appLock && canLock(this)

    private fun unlock() {
        if (authInProgress) return
        authInProgress = true
        BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                authInProgress = false; unlockedAt = System.currentTimeMillis(); pausedAt = unlockedAt; locked = false
            }
            override fun onAuthenticationError(code: Int, msg: CharSequence) { authInProgress = false }
        }).authenticate(BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock iOS Apps Admin")
            .setSubtitle("Use your fingerprint, face or screen lock")
            .setAllowedAuthenticators(AUTHENTICATORS)
            .build())
    }

    @androidx.compose.runtime.Composable
    private fun LockScreen() {
        Column(Modifier.fillMaxSize().background(C.hero), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center) {
            Text("🔒", fontSize = 56.sp)
            Spacer(Modifier.height(12.dp))
            Text("iOS Apps Admin is locked", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold)
            Text("Alerts keep arriving while it's locked.", color = Color(0xFFEDE9FE), fontSize = 14.sp, textAlign = TextAlign.Center)
            Spacer(Modifier.height(26.dp))
            GradientButton("Unlock") { unlock() }
        }
    }

    companion object {
        private const val LOCK_AFTER_MS = 60_000L
        private const val AUTHENTICATORS = BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL
        @Volatile private var unlockedAt = 0L
        @Volatile var inForeground = false
        /** The chat open on screen (alerts don't ring for it). */
        @Volatile var openChat: String? = null

        /** True when the phone has a fingerprint, face or screen lock that can unlock the app. */
        fun canLock(ctx: Context) =
            BiometricManager.from(ctx).canAuthenticate(AUTHENTICATORS) == BiometricManager.BIOMETRIC_SUCCESS
    }
}
