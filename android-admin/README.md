# Apple iOS Apps — Android admin app

The admin console on your phone, with an alert for every activity on the website.

## What it does
- **The full console in the app:** live chats, visitors, visitor records, quote requests and analytics. You can join a chat, reply, hand it back to the AI, close it, edit contact details, and copy or share the transcript. All chat history stays on the server, as on the website.
- **Alerts in the background,** each type with its own tone:
  - 🟢 **Doorbell:** a new visitor arrives. Shows country, device, page and where they came from.
  - 💬 **Live chat chime:** a visitor starts a chat, sends a message, or asks for a person. Use **Reply** in the alert to answer, which also joins the chat, or **Hand back to AI**.
  - ⭐ **Sparkle:** a visitor shares an email or phone number, or a new quote request comes in.
- Tapping an alert opens that chat or section.
- **🔔 Alerts** button in the console bar (inside the app only):
  - turn each alert type on or off
  - play a tone, or change it to any ringtone
  - "Stay available while the app is closed"
  - allow running in the background
- **Overview** (first screen of the console, also on the website):
  - what needs you now: visitors waiting for a person, chats waiting for your reply, new and old quote requests, chat leads to follow up
  - today's numbers compared with the same time yesterday, today hour by hour, and the last 7 days
  - live chat performance: chats handled by the AI alone, team joins, contact capture rate, team reply time, replies per team member
  - sales pipeline from new to won, win rate, most requested apps and budgets
  - a feed of everything happening on the site; tap a row to open that visitor, chat or quote
  - site health (server, AI assistant on or off, database size)
  - CSV export of quote requests, chats with full transcripts, and visitor records. In the app the files are saved to Downloads.
- **Home-screen widget:** people on the site now, plus today's visitors, chats, waiting chats and new quotes. Tap a number to open that section.
- **Shortcuts:** touch and hold the app icon to jump to Live chats, Live visitors, Quote requests or Overview.
- **Daily summary** every evening at a time you choose, plus a button to send it now.
- **Quiet hours:** new-visitor alerts arrive silently at night. Chats and leads still ring.
- **App lock:** optionally ask for a fingerprint, face or screen lock when the app is opened after a minute away.
- The status notification shows who is on the site now and today's totals.
- Alerts keep running after you close the app and start again when the phone restarts. You stay signed in for 90 days.

The app connects straight to the website. No Firebase or Google account is needed.

## AI replies
The AI assistant runs on the server. When `ANTHROPIC_API_KEY` is added to `deploy/.env.production` and the site is redeployed, chats get Claude replies, including in chats handed back to the AI from the app. Nothing in the app changes.

## Build
Needs JDK 17 and the Android SDK (`local.properties` → `sdk.dir`).

```bash
./gradlew assembleRelease   # app/build/outputs/apk/release/app-release.apk
```

Release builds are signed with `admin-release.jks`, using the passwords in `keystore.properties`. Both files are kept out of git. **Back both up.** Updates to the installed app must be signed with the same key.

The app only works with **https://appleiosapps.com** (HTTPS only, other sites open in the browser). Developer (debug) builds can be pointed at a local copy on the emulator for testing:

```bash
adb shell "run-as com.appleiosapps.admin sed -i 's|</map>|<string name=\"dev_server\">http://10.0.2.2:8080</string></map>|' shared_prefs/admin.xml"
```

Release builds always use the live site.

## Notification check
**🔔 Alerts** starts with a live check of everything alerts depend on: sign-in, notification permission, each alert channel and its sound, running in the background, Samsung's sleeping apps, Do Not Disturb, sound mode and the live connection. Anything that needs fixing has a button that opens the right Android setting. **Test alerts** sends a sample visitor, chat and lead alert with their real tones.
