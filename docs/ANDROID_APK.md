# Build a Downloadable Android APK

FrostVault Notes supports **two** ways to build a downloadable `.apk`:

1. **Native Capacitor APK (Recommended)** — Bundles the entire web app inside the APK so it works 100% offline from the very first launch, full-screen with no browser address bar, native StatusBar tinting, hardware Back button navigation, and native file sharing for encrypted JSON backups.
2. **PWABuilder + Trusted Web Activity (TWA)** — Wraps your hosted HTTPS PWA URL into an APK.

---

## Option 1: Native Capacitor APK (Included in this repo)

### Prerequisites
- Node.js 20+
- Java JDK 21 (or 17+)
- Android SDK with platform 36 (`ANDROID_HOME` configured or `android/local.properties` pointing to `sdk.dir`)

### Build a Debug/Sideloadable APK
```bash
npm install
npm run apk:debug
```
The installable APK is generated at:
```text
android/app/build/outputs/apk/debug/app-debug.apk
```

### Build a Signed Release APK (for distribution / Play Store)
1. Generate a keystore (keep it safe and never commit it to git):
   ```bash
   keytool -genkey -v -keystore frostvault-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias frostvault
   ```
2. Open `android/` in Android Studio → **Build → Generate Signed App Bundle / APK → APK**, or configure `signingConfigs.release` in `android/app/build.gradle` and run:
   ```bash
   cd android && ./gradlew assembleRelease
   ```

### Installing on an Android Phone
1. Download the `.apk` file onto your Android device (e.g., from a GitHub Release or directly attached file).
2. Tap the `.apk` and allow **Install unknown apps** for your browser or Files app if prompted.
3. Open **FrostVault Notes** — it runs full-screen, offline-first, and supports local encrypted backup export/import plus optional Google cloud backup.

---

## Option 2: PWABuilder + Trusted Web Activity (No Local Android SDK)

1. Deploy `dist/` to HTTPS via **Vercel** or **Firebase Hosting** (`vercel.json` and `firebase.json` are included).
2. Open [pwabuilder.com](https://www.pwabuilder.com/), paste your HTTPS URL, and click **Package for stores → Android → Generate Package**.
3. Copy the generated `assetlinks.json` **array** (not the PWABuilder analysis report) into [`public/.well-known/assetlinks.json`](../public/.well-known/assetlinks.json) and redeploy so Android removes the Chrome address bar.
