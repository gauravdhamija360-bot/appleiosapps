package com.appleiosapps.admin

import android.app.Application

class AdminApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        instance = this
        Notifier.createChannels(this)
        // Alerts are started by the app screen, after a phone restart, and after app updates.
    }

    companion object {
        lateinit var instance: AdminApplication
            private set
    }
}
