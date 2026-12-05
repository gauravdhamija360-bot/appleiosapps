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

To test against a local copy of the site from the emulator, set the website address in **🔔 Alerts → Advanced** to `http://10.0.2.2:8080`.
