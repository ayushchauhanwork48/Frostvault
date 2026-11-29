# Firebase Setup Guide (Google Sign-In & Encrypted Cloud Backup)

FrostVault uses Firebase's **free Spark plan** (no credit card required). Only **AES-GCM encrypted** payloads are stored in Cloud Firestore.

---

## 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Add project** (or **Create a project**) and enter a name (e.g., `frostvault-notes`).
3. Google Analytics is optional—you can disable it and click **Create project**.

---

## 2. Enable Google Sign-In
1. In the left sidebar, open **Build → Authentication** and click **Get started**.
2. Go to the **Sign-in method** tab and select **Google**.
3. Toggle **Enable** on.
4. Set a **Project public-facing name** (e.g., `FrostVault Notes`) and select your **Project support email**.
5. Click **Save**.
6. Under **Authentication → Settings → Authorized domains**, ensure:
   - `localhost` is listed (for local development).
   - Your production domain (e.g., `your-app.web.app` or `your-app.vercel.app`) is added once deployed.

---

## 3. Create the Cloud Firestore Database
1. In the left sidebar, open **Build → Firestore Database** and click **Create database**.
2. Choose **Standard edition** and pick a region close to you.
3. Start in **Production mode** (so all access is denied until our security rules are published).
4. Click **Create**.

---

## 4. Publish Firestore Security Rules
1. Open **Firestore Database → Rules** in the Firebase Console.
2. Copy the contents of [`firestore.rules`](../firestore.rules) from the repository root and paste it into the rules editor.
3. Click **Publish**.

> Alternatively, deploy rules from your terminal with Firebase CLI:
> ```bash
> firebase deploy --only firestore:rules
> ```

These rules enforce:
- Every user can only read, write, and delete documents under `users/{uid}/...` where `request.auth.uid == uid`.
- Note documents require `{ id, iv, ciphertext, updatedAt, deletedAt }` and `id == noteId`.
- Vault metadata (`users/{uid}/meta/vault`) enforces `kdf == 'PBKDF2-SHA256'` and `iterations >= 100000`.

---

## 5. Register a Web App & Add Environment Variables
1. In the Firebase Console, click the **gear icon → Project settings**.
2. Scroll to **Your apps** and click the Web icon (`</>`).
3. Enter an app nickname (e.g., `FrostVault Web`) and click **Register app**.
4. Copy the `firebaseConfig` values into a new `.env` file in the project root (based on `.env.example`):

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef
```

5. Restart `npm run dev` (or redeploy) so Vite picks up the updated `.env` values.

> **Note:** If `.env` is left blank, FrostVault still runs 100% offline with local encryption and encrypted JSON export; Google sign-in and cloud backup buttons will simply show as unconfigured.
