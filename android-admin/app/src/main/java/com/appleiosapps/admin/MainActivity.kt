package com.appleiosapps.admin

import android.Manifest
import android.content.ContentValues
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.provider.MediaStore
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.FileProvider
import java.io.File
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject

/**
 * The full admin console (chats, visitors, records, quote requests, analytics) in a web view,
 * plus the bridge that hands the sign-in to the background alerts.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var web: WebView
    private lateinit var progress: ProgressBar
    private var pageReady = false
    private var pendingTarget: String? = null
    private lateinit var lockView: View
    private var authInProgress = false
    private var pausedAt = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = true
        val root = FrameLayout(this)
        web = WebView(this)
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { isIndeterminate = true }
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        root.addView(progress, FrameLayout.LayoutParams(-1, 12))
        lockView = buildLockView()
        root.addView(lockView, FrameLayout.LayoutParams(-1, -1))
        lockView.visibility = if (lockNeeded()) View.VISIBLE else View.GONE
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            userAgentString = "$userAgentString AppleIosAppsAdmin/${BuildConfig.VERSION_NAME}"
        }
        web.addJavascriptInterface(Bridge(), "AdminApp")
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                val host = Uri.parse(Prefs.server).host
                val ours = (url.host == host || url.host == "www.$host") && url.scheme == Uri.parse(Prefs.server).scheme
                if (ours) return false
                // Email, phone and outside links open in the right app.
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, url)) }
                return true
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                pageReady = false; progress.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView, url: String?) {
                progress.visibility = View.GONE
                pageReady = true
                pendingTarget?.let { pendingTarget = null; goTo(it) }
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (!request.isForMainFrame) return
                view.loadDataWithBaseURL(null, OFFLINE_HTML, "text/html", "utf-8", null)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (web.canGoBack()) web.goBack() else moveTaskToBack(true) // keep alerts running
            }
        })

        val target = intent.getStringExtra(Notifier.EXTRA_TARGET)
        web.loadUrl("${Prefs.server}/admin" + (target?.let { "#$it" } ?: ""))
        askForNotifications()
        if (Prefs.token != null) LiveService.start(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra(Notifier.EXTRA_TARGET)?.let { if (pageReady) goTo(it) else pendingTarget = it }
    }

    override fun onResume() {
        super.onResume(); web.onResume(); inForeground = true
        openChat?.let { Notifier.cancel(this, Notifier.chatId(it)) }
        if (!authInProgress && lockNeeded() && (unlockedAt == 0L || System.currentTimeMillis() - pausedAt > LOCK_AFTER_MS)) lock()
    }
    override fun onPause() { inForeground = false; web.onPause(); if (!authInProgress) pausedAt = System.currentTimeMillis(); super.onPause() }

    // ---------------- App lock (fingerprint, face or screen lock) ----------------

    private fun lockNeeded() = Prefs.appLock && canLock(this)

    private fun lock() {
        lockView.visibility = View.VISIBLE
        unlock()
    }

    private fun unlock() {
        if (authInProgress) return
        authInProgress = true
        val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                authInProgress = false; unlockedAt = System.currentTimeMillis(); pausedAt = unlockedAt
                lockView.visibility = View.GONE
            }
            override fun onAuthenticationError(code: Int, msg: CharSequence) { authInProgress = false }
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock iOS Apps Admin")
            .setSubtitle("Use your fingerprint, face or screen lock")
            .setAllowedAuthenticators(AUTHENTICATORS)
            .build())
    }

    private fun buildLockView(): View {
        fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; isClickable = true
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.parseColor("#4C1D95"), Color.parseColor("#7C3AED"), Color.parseColor("#DB2777")))
        }
        box.addView(TextView(this).apply { text = "🔒"; textSize = 54f; gravity = Gravity.CENTER })
        box.addView(TextView(this).apply { text = "iOS Apps Admin is locked"; textSize = 21f; setTextColor(Color.WHITE); gravity = Gravity.CENTER; setPadding(0, dp(10), 0, dp(4)) })
        box.addView(TextView(this).apply { text = "Alerts keep arriving while it's locked."; textSize = 14f; setTextColor(Color.parseColor("#EDE9FE")); gravity = Gravity.CENTER })
        box.addView(Button(this).apply {
            text = "Unlock"; isAllCaps = false; textSize = 16f; setTextColor(Color.parseColor("#4C1D95"))
            background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(14).toFloat() }
            setPadding(dp(34), dp(10), dp(34), dp(10))
            setOnClickListener { unlock() }
        }, LinearLayout.LayoutParams(-2, -2).apply { topMargin = dp(26) })
        return box
    }

    // ---------------- Saving exports ----------------

    private fun saveFile(name: String, text: String, mime: String) {
        val safe = name.replace(Regex("[^A-Za-z0-9._-]"), "_").ifBlank { "export.csv" }
        val bytes = text.toByteArray(Charsets.UTF_8)
        runCatching {
            if (Build.VERSION.SDK_INT >= 29) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safe)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "Download/")
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: error("Could not create the file")
                contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
                savedDialog("Saved to Downloads", safe, uri, mime)
            } else {
                val dir = File(cacheDir, "exports").apply { mkdirs() }
                val f = File(dir, safe).apply { writeBytes(bytes) }
                val uri = FileProvider.getUriForFile(this, "$packageName.files", f)
                share(uri, mime, safe)
            }
        }.onFailure { Toast.makeText(this, "Could not save: ${it.message}", Toast.LENGTH_LONG).show() }
    }

    private fun savedDialog(title: String, name: String, uri: Uri, mime: String) {
        AlertDialog.Builder(this)
            .setTitle("✅ $title")
            .setMessage("$name\n\nOpen it in Sheets, Excel or any spreadsheet app, or share it.")
            .setPositiveButton("Open") { _, _ ->
                runCatching {
                    startActivity(Intent.createChooser(Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Open with"))
                }
            }
            .setNeutralButton("Share") { _, _ -> share(uri, mime, name) }
            .setNegativeButton("Done", null)
            .show()
    }

    private fun share(uri: Uri, mime: String, name: String) {
        val send = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri)
            .putExtra(Intent.EXTRA_SUBJECT, name).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        startActivity(Intent.createChooser(send, name))
    }

    /** Opens a chat ("chat/<id>") or a section ("visitors", "inquiries") inside the loaded console. */
    private fun goTo(target: String) {
        val js = if (target.startsWith("chat/")) {
            val id = JSONObject.quote(target.removePrefix("chat/"))
            "window.adminOpenChat ? adminOpenChat($id) : (location.hash = 'chat/' + $id)"
        } else {
            val t = JSONObject.quote(target)
            "window.adminOpenTab ? adminOpenTab($t) : (location.hash = $t)"
        }
        web.evaluateJavascript(js, null)
    }

    private fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7)
    }

    /** Once, after sign-in: ask to let alerts run in the background without the phone pausing them. */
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

    /** Called by the console page (window.AdminApp). */
    inner class Bridge {
        @JavascriptInterface
        fun onToken(token: String, name: String) {
            val changed = Prefs.token != token
            Prefs.token = token
            if (name.isNotBlank()) Prefs.agentName = name
            runOnUiThread {
                Notifier.cancel(this@MainActivity, Notifier.ID_SIGNED_OUT)
                if (changed) LiveService.restart(this@MainActivity) else LiveService.start(this@MainActivity)
                askBatteryOnce()
            }
        }

        @JavascriptInterface
        fun onLogout() {
            Prefs.token = null
            Stats.clear()
            runOnUiThread {
                LiveService.stop(this@MainActivity)
                Notifier.cancelAll(this@MainActivity)
                DailySummary.schedule(this@MainActivity)
                StatsWidget.render(this@MainActivity)
            }
        }

        @JavascriptInterface
        fun openSettings() = runOnUiThread { startActivity(Intent(this@MainActivity, SettingsActivity::class.java)) }

        @JavascriptInterface
        fun shareText(text: String, title: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text)
            startActivity(Intent.createChooser(send, title))
        }

        /** The console reports what is on screen, so alerts don't ring for a chat you're reading. */
        @JavascriptInterface
        fun onView(tab: String, chatId: String) {
            openChat = chatId.takeIf { tab == "chats" && it.matches(Regex("[0-9a-fA-F-]{36}")) }
            openChat?.let { id -> runOnUiThread { Notifier.cancel(this@MainActivity, Notifier.chatId(id)) } }
        }

        @JavascriptInterface
        fun saveFile(name: String, text: String, mime: String) = runOnUiThread { this@MainActivity.saveFile(name, text, mime) }

        @JavascriptInterface
        fun reload() = runOnUiThread { web.loadUrl("${Prefs.server}/admin") }

        @JavascriptInterface
        fun version(): String = BuildConfig.VERSION_NAME
    }

    companion object {
        private const val LOCK_AFTER_MS = 60_000L
        @Volatile var inForeground = false
        @Volatile var openChat: String? = null
        private const val AUTHENTICATORS = BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL
        @Volatile private var unlockedAt = 0L

        /** True when the phone has a fingerprint, face or screen lock that can unlock the app. */
        fun canLock(ctx: android.content.Context) =
            BiometricManager.from(ctx).canAuthenticate(AUTHENTICATORS) == BiometricManager.BIOMETRIC_SUCCESS

        private val OFFLINE_HTML = """
            <html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
            <body style="margin:0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;color:#fff;
              background:linear-gradient(135deg,#4C1D95,#7C3AED 55%,#DB2777)">
            <div style="padding:28px"><div style="font-size:56px">📡</div>
            <h2 style="margin:14px 0 6px;font-size:24px">You're offline</h2>
            <p style="margin:0 0 26px;color:#EDE9FE;line-height:1.5">Check Wi-Fi or mobile data and try again.<br>Alerts reconnect on their own.</p>
            <button onclick="AdminApp.reload()" style="background:#fff;color:#4C1D95;border:0;border-radius:999px;padding:14px 34px;font-size:16px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.25)">Try again</button></div>
            </body></html>
        """.trimIndent()
    }
}
