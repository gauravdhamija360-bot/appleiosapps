package com.appleiosapps.admin

/** Live connection facts for the notification check in Alerts & settings. */
object Health {
    @Volatile var connected = false
    @Volatile var connectedSince = 0L
    @Volatile var lastEventAt = 0L
    @Volatile var lastError: String? = null
}
