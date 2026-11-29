# FrostVault Notes — Test Plan

## Automated Unit Tests
Run unit tests for cryptography, unlock rate-limiting, and Last-Write-Wins conflict resolution:

```bash
npm test
```

Covered in `src/__tests__/cryptoAndMerge.test.ts`:
- PBKDF2-SHA256 key derivation + AES-GCM-256 note encryption/decryption round-trip
- Verifier validation rejects wrong passwords
- Random salt + random IV uniqueness per encryption
- Exponential unlock rate limiter schedule and reset behavior
- Per-note Last-Write-Wins (`updatedAt`) conflict merge preserving soft-delete tombstones

---

## Manual Verification Checklist

### 1. Onboarding, Lock & Unlock
1. Launch the app for the first time. Confirm the onboarding screen displays the warning that forgotten master passwords cannot be recovered.
2. Create a master password (8+ characters). Verify the vault unlocks and opens an empty notes workspace.
3. Reload the browser tab (`F5`). Confirm the app immediately presents the **Lock screen** (no plaintext notes visible in DevTools `localStorage`, `sessionStorage`, or IndexedDB `frostvault-notes-db`).
4. Enter an incorrect password 3+ times. Confirm an increasing cooldown timer (`5s`, `15s`, `30s`, ...) appears and persists across page reloads.
5. Wait for the cooldown, enter the correct password, and verify notes decrypt and the rate limiter resets.
6. Leave the app idle for the configured timeout (set to `1 minute` in Settings for quick testing). Confirm the vault locks automatically.

### 2. Notes CRUD, Search, Pin & Trash
1. Create a note, type a title and body, and verify the status indicator transitions from `Encrypting…` to `Saved` automatically.
2. Pin the note and verify it moves to the **Pinned** section at the top of the list.
3. Search by title and body keywords; confirm instant filtering and empty state when no notes match.
4. Click **Trash** on a note. Verify it disappears from **Notes** and appears under **Trash (1)** as read-only.
5. Restore the note from Trash, then trash it again and use **Delete forever → Confirm delete** to verify permanent removal.

### 3. Offline Use & PWA Installability
1. In Chrome DevTools → **Application → Service Workers**, confirm the service worker is active and the Web App Manifest passes installability checks.
2. Switch Network to **Offline** in DevTools (or toggle Airplane Mode on mobile).
3. Reload the app offline, unlock with your master password, create/edit notes, and search. Confirm full offline functionality and that the backup badge indicates **Offline · queued**.
4. Restore network connectivity while signed in; confirm queued changes automatically upload to Firestore.

### 4. Google Sign-In, Cloud Backup & LWW Restore
1. Sign in with Google from Onboarding or **Settings**.
2. Create a note and confirm automatic backup runs (or click **Back up now**).
3. Inspect the Firestore console under `users/{uid}/notes/{noteId}` and `users/{uid}/meta/vault`: verify only `{ id, iv, ciphertext, updatedAt, deletedAt }` and salt/verifier are stored—zero plaintext note titles or bodies.
4. Simulate a second device (e.g., an Incognito window): sign in with the same Google account, use **Restore from existing cloud backup** on onboarding (or **Restore from backup** in Settings), and confirm all notes decrypt and appear.
5. Edit Note A on Device 1 (at `t1`) and edit Note A on Device 2 later (at `t2 > t1`) while offline; reconnect both and run **Back up now** / **Restore from backup**. Verify the `t2` version wins on both devices and neither note is silently lost.
6. Test **Delete cloud backup** in Settings and confirm Firestore documents under `users/{uid}` are removed while local notes remain intact.

### 5. Password Change & Encrypted Export
1. In **Settings → Change Master Password**, enter the current password and a new password.
2. Verify all local notes (including notes in Trash) re-encrypt cleanly, lock the vault, and confirm the **old** password is rejected while the **new** password unlocks all notes.
3. Click **Export encrypted JSON**, open the downloaded `.json` file, and confirm it contains encrypted `iv`/`ciphertext` payloads with no plaintext note text.
