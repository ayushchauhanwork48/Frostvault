# FrostVault Notes

A fast, installable (PWA) password-protected notes app with a gloomy winter aesthetic, zero-knowledge client-side encryption, offline IndexedDB storage, and optional Google Sign-In + encrypted Cloud Firestore backup.

## Download Android APK

**[⬇️ Download FrostVault-Notes-v1.0.0.apk (6.4 MB)](https://github.com/ayushchauhanwork48/Frostvault/raw/main/releases/FrostVault-Notes-v1.0.0.apk)**

*Tap the link on your Android phone to download, then open the APK and allow **Install unknown apps** if prompted.*

## Features

- **Zero-Knowledge Encryption:** Master password derives an `AES-GCM-256` key in memory via `PBKDF2-SHA256` (600,000 iterations, random 16-byte salt). No plaintext notes or passwords are ever stored in `localStorage`, IndexedDB, logs, or Firestore.
- **Offline-First PWA:** Uses IndexedDB (Dexie) and a Workbox service worker (`vite-plugin-pwa`) so the app installs on phone/desktop and works completely offline without signing in.
- **Auto-Lock & Rate Limiting:** Locks on every open and after configurable inactivity (default 5 minutes), with exponential backoff persisted in IndexedDB after failed unlock attempts.
- **Notes & Soft-Delete Trash:** Create, edit (auto-save), pin, search in memory, soft-delete to Trash, restore, or permanently delete.
- **Optional Google Sign-In & Cloud Backup:** Back up and restore encrypted notes via Cloud Firestore with Last-Write-Wins (`updatedAt`) conflict resolution, automatic sync when online, manual **Back up now** / **Restore from backup**, and **Delete cloud backup**.
- **Vault Management:** Change master password (atomically re-encrypts all local notes and syncs the new key epoch), export all notes as an encrypted JSON bundle, and switch between **Polar Night** (dark) and **Overcast Frost** (light) themes.

---

## Project Structure

```text
vault-notes/
├── .env.example
├── firebase.json
├── firestore.rules
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json
├── vite.config.ts
├── README.md
├── docs/
│   ├── ANDROID_APK.md
│   ├── FIREBASE_SETUP.md
│   └── TEST_PLAN.md
├── public/
│   ├── .well-known/
│   │   └── assetlinks.json
│   └── icons/
│       ├── icon-192.png
│       ├── icon-192.svg
│       ├── icon-512-maskable.png
│       ├── icon-512.png
│       └── icon-512.svg
└── src/
    ├── __tests__/
    │   └── cryptoAndMerge.test.ts
    ├── components/
    │   ├── BackupBanner.tsx
    │   ├── LockScreen.tsx
    │   ├── NoteEditor.tsx
    │   ├── NotesList.tsx
    │   ├── OnboardingSetup.tsx
    │   ├── SettingsView.tsx
    │   └── WinterAtmosphere.tsx
    ├── crypto/
    │   ├── rateLimit.ts
    │   └── vaultCrypto.ts
    ├── db/
    │   └── notesDb.ts
    ├── firebase/
    │   ├── backupService.ts
    │   └── client.ts
    ├── hooks/
    │   ├── useInactivityLock.ts
    │   ├── useOnlineStatus.ts
    │   └── useTheme.ts
    ├── state/
    │   └── VaultContext.tsx
    ├── types/
    │   └── note.ts
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    └── vite-env.d.ts
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm 10+

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Firebase (optional, for Google Sign-In & Cloud Backup)
Follow [`docs/FIREBASE_SETUP.md`](./docs/FIREBASE_SETUP.md) to create a free Spark-tier Firebase project, enable Google Auth, publish [`firestore.rules`](./firestore.rules), and copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

*(You can skip this step if you only want local offline encrypted notes.)*

### 3. Run locally
```bash
npm run dev
```

### 4. Run unit tests
```bash
npm test
```

### 5. Build for production
```bash
npm run build
npm run preview
```

---

## Deployment

### Option A: Firebase Hosting
1. Install the Firebase CLI and sign in:
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
2. Initialize Hosting and Firestore in the project root:
   ```bash
   firebase init hosting firestore
   ```
   - Set public directory to `dist`
   - Configure as single-page app (`Yes`)
   - Point Firestore rules to `firestore.rules`
3. Build and deploy:
   ```bash
   npm run build
   firebase deploy
   ```
4. Add your `*.web.app` domain under **Firebase Console → Authentication → Settings → Authorized domains**.

### Option B: Vercel
1. Push the repository to GitHub/GitLab/Bitbucket and import it in [Vercel](https://vercel.com).
2. Set Framework Preset to **Vite**, Build Command to `npm run build`, Output Directory to `dist`.
3. Add all `VITE_FIREBASE_*` keys from `.env.example` under **Project Settings → Environment Variables**.
4. Deploy and add your `*.vercel.app` domain to Firebase **Authorized domains**.

### Option C: Downloadable Android APK
Follow [`docs/ANDROID_APK.md`](./docs/ANDROID_APK.md) to package the hosted PWA into a downloadable `.apk` for any Android smartphone using PWABuilder (no Android Studio required).
