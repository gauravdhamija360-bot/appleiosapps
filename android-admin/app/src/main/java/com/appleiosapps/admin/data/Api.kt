package com.appleiosapps.admin.data

import com.appleiosapps.admin.Prefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.TimeZone

class ApiError(val code: Int, message: String) : Exception(message)

/** The website's admin API (https://appleiosapps.com/api/...). All calls run off the main thread. */
object Api {
    val tz: String get() = TimeZone.getDefault().id
    fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")

    /** Called when the server says the sign-in has ended. */
    var onUnauthorized: () -> Unit = {}

    private suspend fun request(method: String, path: String, body: JSONObject? = null, auth: Boolean = true): String =
        withContext(Dispatchers.IO) {
            val c = URL("${Prefs.server}/api$path").openConnection() as HttpURLConnection
            try {
                c.requestMethod = method
                c.connectTimeout = 15_000; c.readTimeout = 30_000
                c.setRequestProperty("Accept", "application/json")
                if (auth) Prefs.token?.let { c.setRequestProperty("Authorization", "Bearer $it") }
                if (body != null) {
                    c.doOutput = true
                    c.setRequestProperty("Content-Type", "application/json")
                    c.outputStream.use { it.write(body.toString().toByteArray()) }
                }
                val code = c.responseCode
                val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
                if (code == 401 && auth) { onUnauthorized(); throw ApiError(401, "Your sign-in has ended. Please sign in again.") }
                if (code !in 200..299) {
                    val msg = runCatching { JSONObject(text).optString("error") }.getOrNull()?.takeIf { it.isNotBlank() } ?: "Request failed ($code)"
                    throw ApiError(code, msg)
                }
                text
            } catch (e: ApiError) { throw e
            } catch (e: Exception) { throw ApiError(0, "Can't reach appleiosapps.com. Check your connection.")
            } finally { c.disconnect() }
        }

    suspend fun obj(path: String) = JSONObject(request("GET", path))
    suspend fun arr(path: String) = JSONArray(request("GET", path))
    suspend fun patch(path: String, body: JSONObject) = JSONObject(request("PATCH", path, body))
    suspend fun delete(path: String) { request("DELETE", path) }
    suspend fun text(path: String) = request("GET", path)

    suspend fun login(email: String, password: String): JSONObject =
        JSONObject(request("POST", "/admin/login", JSONObject().put("email", email).put("password", password).put("app", true), auth = false))
}

// ---------------- JSON helpers ----------------

fun JSONObject.str(key: String): String? = if (isNull(key)) null else optString(key).takeIf { it.isNotBlank() && it != "null" }
fun JSONArray.objects(): List<JSONObject> = (0 until length()).mapNotNull { optJSONObject(it) }
