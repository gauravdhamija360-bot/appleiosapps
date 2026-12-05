package com.appleiosapps.admin

import android.Manifest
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

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = true
        val root = FrameLayout(this)
        web = WebView(this)
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { isIndeterminate = true }
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        root.addView(progress, FrameLayout.LayoutParams(-1, 12))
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
                val ours = url.host == Uri.parse(Prefs.server).host && (url.scheme == "https" || url.scheme == "http")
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

    override fun onResume() { super.onResume(); web.onResume() }
    override fun onPause() { web.onPause(); super.onPause() }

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
            runOnUiThread {
                LiveService.stop(this@MainActivity)
                Notifier.cancelAll(this@MainActivity)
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

        @JavascriptInterface
        fun reload() = runOnUiThread { web.loadUrl("${Prefs.server}/admin") }

        @JavascriptInterface
        fun version(): String = BuildConfig.VERSION_NAME
    }

    companion object {
        private val OFFLINE_HTML = """
            <html><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:90vh;text-align:center;color:#334155">
            <div><div style="font-size:48px">📡</div><h2>No connection</h2>
            <p>Check your internet and try again.<br>Alerts reconnect on their own.</p>
            <button onclick="AdminApp.reload()" style="background:#7c3aed;color:#fff;border:0;border-radius:12px;padding:12px 22px;font-size:16px">Try again</button></div>
            </body></html>
        """.trimIndent()
    }
}
