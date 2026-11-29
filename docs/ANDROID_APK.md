# Build a Downloadable Android APK (PWABuilder + Trusted Web Activity)

FrostVault Notes is configured with Android-ready PNG icons (`192x192`, `512x512`, and `512x512` maskable), a Web App Manifest, and a `/.well-known/assetlinks.json` template so you can generate a shareable `.apk` without installing Android Studio locally—while keeping **Firebase Google Sign-In** and **offline PWA caching** working out of the box.

---

## Step 1: Deploy FrostVault to HTTPS
PWABuilder packages your live HTTPS PWA URL into an Android APK. Deploy `dist/` using either **Vercel** or **Firebase Hosting** (configs are already included in `vercel.json` and `firebase.json`):

### Option A — Firebase Hosting (Recommended if you use Firebase Backup)
```bash
npm install -g firebase-tools
firebase login
npm run build
firebase deploy
```
Your app will be live at `https://<your-project-id>.web.app`.

### Option B — Vercel
1. Push this project to GitHub/GitLab/Bitbucket and import it at [vercel.com](https://vercel.com).
2. Add any `VITE_FIREBASE_*` environment variables (from `.env.example`) in Vercel Project Settings.
3. Deploy to get your `https://<your-app>.vercel.app` URL.

> **Important for Google Sign-In:** Add your deployed domain (`your-app.web.app` or `your-app.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains**.

---

## Step 2: Generate the `.apk` on PWABuilder
1. Open [pwabuilder.com](https://www.pwabuilder.com/).
2. Paste your deployed HTTPS URL (e.g., `https://your-app.web.app`) and click **Start**.
3. Click **Package for stores → Android → Generate Package**.
4. In the Android options:
   - Set **Package ID** (e.g., `app.frostvault.notes`).
   - Set **App name** to `FrostVault Notes`.
   - Under **Signing key**, choose **Create new** (or provide your own keystore) and save the downloaded keystore + passwords safely if you plan to publish updates later.
5. Click **Download Package** and extract the downloaded `.zip`. Inside you will find:
   - The installable **`.apk`** file (for direct download/sideloading on any Android phone)
   - An **`assetlinks.json`** file containing your `package_name` and `sha256_cert_fingerprints`.

---

## Step 3: Remove the Browser Address Bar (Full-Screen App Mode)
Without Digital Asset Links verification, Android opens the APK with a Chrome address bar at the top. To make it look 100% native and full-screen:

1. Open the `assetlinks.json` generated inside your PWABuilder `.zip`.
2. Copy its contents into [`public/.well-known/assetlinks.json`](../public/.well-known/assetlinks.json) (replacing the placeholder values).
3. Rebuild and redeploy:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```
   *(Or push to git if using Vercel.)*
4. Verify in a browser that `https://<your-domain>/.well-known/assetlinks.json` returns valid JSON (`200 OK`).

---

## Step 4: Distribute & Install the `.apk` on Any Android Phone
1. Host the `.apk` file (e.g., GitHub Releases, Google Drive, or your website) and download it on Android.
2. Tap the downloaded `.apk` and allow **Install unknown apps** for your browser/Files app when prompted.
3. Open **FrostVault Notes**—it launches full-screen, works offline, and supports Google Sign-In + encrypted cloud backup.

> **No-APK Alternative:** Any Android user can also open your HTTPS URL in Chrome and tap **⋮ → Install app** to install FrostVault directly onto their home screen with zero sideloading prompts.
