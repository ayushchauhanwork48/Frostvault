import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import {
  createVerifier,
  decryptNote,
  deriveVaultKey,
  encryptNote,
  generateSalt,
  PBKDF2_ITERATIONS,
  verifyVaultKey,
} from '../crypto/vaultCrypto';
import {
  getRemainingLockoutMs,
  recordFailedAttempt,
  resetRateLimit,
} from '../crypto/rateLimit';
import {
  deleteEncryptedNoteLocal,
  getAllEncryptedNotes,
  getAppPreferences,
  getUnlockRateLimit,
  getVaultConfig,
  putEncryptedNote,
  replaceAllVaultData,
  saveAppPreferences,
  saveUnlockRateLimit,
  saveVaultConfig,
} from '../db/notesDb';
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signOutFromGoogle,
  subscribeAuthState,
} from '../firebase/client';
import {
  deleteAllCloudBackup,
  deleteNoteFromCloud,
  fetchCloudBackup,
  mergeNotesLWW,
  uploadEncryptedBackup,
} from '../firebase/backupService';
import { useInactivityLock } from '../hooks/useInactivityLock';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  buildEncryptedExportBundle,
  parseEncryptedExportBundle,
} from '../crypto/exportBundle';
import { saveOrShareJsonFile } from '../platform/nativeExport';
import type {
  AppPreferences,
  BackupStatusState,
  DecryptedNote,
  EncryptedNoteRecord,
  UnlockRateLimitState,
  VaultConfigRecord,
} from '../types/note';

export type VaultStatus = 'loading' | 'onboarding' | 'locked' | 'unlocked';

export type RestoreResult =
  | { status: 'restored'; added: number; updated: number }
  | { status: 'empty' }
  | { status: 'needs_password' }
  | { status: 'error'; message: string };

interface VaultContextValue {
  status: VaultStatus;
  notes: DecryptedNote[];
  vaultConfig: VaultConfigRecord | null;
  rateLimit: UnlockRateLimitState;
  preferences: AppPreferences;
  user: User | null;
  firebaseConfigured: boolean;
  isOnline: boolean;
  backupStatus: BackupStatusState;
  setupVault: (password: string) => Promise<void>;
  unlockVault: (password: string) => Promise<{ ok: boolean; error?: string }>;
  lockVault: () => void;
  createNote: () => Promise<DecryptedNote>;
  updateNote: (
    id: string,
    patch: Partial<Pick<DecryptedNote, 'title' | 'body' | 'pinned'>>,
  ) => Promise<void>;
  moveToTrash: (id: string) => Promise<void>;
  restoreFromTrash: (id: string) => Promise<void>;
  permanentlyDeleteNote: (id: string) => Promise<void>;
  emptyTrash: () => Promise<number>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  setLockTimeoutMinutes: (minutes: number) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  backupNow: (forceOverwriteEpoch?: boolean) => Promise<void>;
  restoreFromCloud: (backupPassword?: string) => Promise<RestoreResult>;
  deleteCloudBackup: () => Promise<void>;
  exportEncryptedJson: () => Promise<void>;
  importEncryptedJson: (
    rawJson: string,
    backupPassword?: string,
  ) => Promise<RestoreResult>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [notes, setNotes] = useState<DecryptedNote[]>([]);
  const [vaultConfig, setVaultConfig] = useState<VaultConfigRecord | null>(null);
  const [rateLimit, setRateLimit] = useState<UnlockRateLimitState>({
    failedAttempts: 0,
    lockedUntil: 0,
  });
  const [preferences, setPreferences] = useState<AppPreferences>({
    lockTimeoutMinutes: 5,
    lastBackupAt: null,
    pendingBackup: false,
  });
  const [user, setUser] = useState<User | null>(null);
  const [backupSyncState, setBackupSyncState] = useState<
    'idle' | 'syncing' | 'synced' | 'error'
  >('idle');
  const [backupError, setBackupError] = useState<string | null>(null);

  const cryptoKeyRef = useRef<CryptoKey | null>(null);
  const notesRef = useRef<DecryptedNote[]>([]);
  const autoBackupTimerRef = useRef<number | null>(null);
  const isOnline = useOnlineStatus();
  const firebaseConfigured = isFirebaseConfigured();

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  // Initialize local vault state from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [config, limit, prefs] = await Promise.all([
          getVaultConfig(),
          getUnlockRateLimit(),
          getAppPreferences(),
        ]);
        if (!active) return;
        setVaultConfig(config);
        setRateLimit(limit);
        setPreferences(prefs);
        setStatus(config ? 'locked' : 'onboarding');
      } catch (err) {
        console.error('Failed to initialize FrostVault storage', err);
        if (active) setStatus('onboarding');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to optional Google Auth state
  useEffect(() => {
    return subscribeAuthState((firebaseUser) => {
      setUser(firebaseUser);
    });
  }, []);

  const backupNow = useCallback(
    async (forceOverwriteEpoch = false) => {
      if (!user) {
        throw new Error('Sign in with Google to back up notes to the cloud.');
      }
      if (!isOnline) {
        throw new Error('You are currently offline. Backup will run when connected.');
      }
      const currentVault = vaultConfig ?? (await getVaultConfig());
      if (!currentVault) {
        throw new Error('Vault is not initialized yet.');
      }

      setBackupSyncState('syncing');
      setBackupError(null);

      try {
        const encryptedRecords = await getAllEncryptedNotes();
        const result = await uploadEncryptedBackup(
          user.uid,
          currentVault,
          encryptedRecords,
          forceOverwriteEpoch,
        );
        const updatedPrefs = await saveAppPreferences({
          lastBackupAt: result.backupAt,
          pendingBackup: false,
        });
        setPreferences(updatedPrefs);
        setBackupSyncState('synced');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Cloud backup failed.';
        setBackupSyncState('error');
        setBackupError(message);
        throw err;
      }
    },
    [isOnline, user, vaultConfig],
  );

  const scheduleAutoBackup = useCallback(async () => {
    const updatedPrefs = await saveAppPreferences({ pendingBackup: true });
    setPreferences(updatedPrefs);

    if (autoBackupTimerRef.current !== null) {
      window.clearTimeout(autoBackupTimerRef.current);
      autoBackupTimerRef.current = null;
    }

    if (!user || !isOnline) {
      return;
    }

    autoBackupTimerRef.current = window.setTimeout(() => {
      autoBackupTimerRef.current = null;
      void backupNow().catch(() => {
        // Error state is recorded in backupStatus
      });
    }, 2000);
  }, [backupNow, isOnline, user]);

  // Automatically push pending changes when device comes back online or signs in
  useEffect(() => {
    if (
      status === 'unlocked' &&
      user &&
      isOnline &&
      preferences.pendingBackup &&
      backupSyncState !== 'syncing'
    ) {
      void backupNow().catch(() => {
        // Handled in backupStatus
      });
    }
  }, [status, user, isOnline, preferences.pendingBackup, backupSyncState, backupNow]);

  const lockVault = useCallback(() => {
    if (autoBackupTimerRef.current !== null) {
      window.clearTimeout(autoBackupTimerRef.current);
      autoBackupTimerRef.current = null;
    }
    cryptoKeyRef.current = null;
    setNotes([]);
    setStatus((prev) => (prev === 'onboarding' ? 'onboarding' : 'locked'));
  }, []);

  useInactivityLock({
    enabled: status === 'unlocked',
    timeoutMinutes: preferences.lockTimeoutMinutes,
    onLock: lockVault,
  });

  const setupVault = useCallback(async (password: string) => {
    const salt = generateSalt();
    const key = await deriveVaultKey(password, salt, PBKDF2_ITERATIONS);
    const verifier = await createVerifier(key);

    const config: VaultConfigRecord = {
      kdf: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt,
      verifier,
      passwordEpoch: 1,
      updatedAt: Date.now(),
    };

    const cleanRateLimit = resetRateLimit();
    await Promise.all([
      saveVaultConfig(config),
      saveUnlockRateLimit(cleanRateLimit),
    ]);

    cryptoKeyRef.current = key;
    setVaultConfig(config);
    setRateLimit(cleanRateLimit);
    setNotes([]);
    setStatus('unlocked');
  }, []);

  const unlockVault = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      const config = vaultConfig ?? (await getVaultConfig());
      if (!config) {
        return { ok: false, error: 'Vault is not set up.' };
      }

      const currentLimit = await getUnlockRateLimit();
      const remainingMs = getRemainingLockoutMs(currentLimit);
      if (remainingMs > 0) {
        setRateLimit(currentLimit);
        const seconds = Math.ceil(remainingMs / 1000);
        return {
          ok: false,
          error: `Too many attempts. Try again in ${seconds}s.`,
        };
      }

      const derivedKey = await deriveVaultKey(
        password,
        config.salt,
        config.iterations,
      );
      const valid = await verifyVaultKey(derivedKey, config.verifier);

      if (!valid) {
        const nextLimit = recordFailedAttempt(currentLimit);
        await saveUnlockRateLimit(nextLimit);
        setRateLimit(nextLimit);
        const lockoutMs = getRemainingLockoutMs(nextLimit);
        if (lockoutMs > 0) {
          return {
            ok: false,
            error: `Incorrect password. Locked for ${Math.ceil(lockoutMs / 1000)}s.`,
          };
        }
        const attemptsBeforeDelay = Math.max(0, 3 - nextLimit.failedAttempts);
        return {
          ok: false,
          error:
            attemptsBeforeDelay > 0
              ? `Incorrect password. ${attemptsBeforeDelay} attempt${attemptsBeforeDelay === 1 ? '' : 's'} before cooldown.`
              : 'Incorrect password.',
        };
      }

      const reset = resetRateLimit();
      await saveUnlockRateLimit(reset);
      setRateLimit(reset);

      const encryptedRecords = await getAllEncryptedNotes();
      const decryptedNotes = await Promise.all(
        encryptedRecords.map((rec) => decryptNote(derivedKey, rec)),
      );
      decryptedNotes.sort((a, b) => b.updatedAt - a.updatedAt);

      cryptoKeyRef.current = derivedKey;
      setVaultConfig(config);
      setNotes(decryptedNotes);
      setStatus('unlocked');
      return { ok: true };
    },
    [vaultConfig],
  );

  const persistEncryptedNote = useCallback(
    async (note: DecryptedNote) => {
      const key = cryptoKeyRef.current;
      if (!key) {
        throw new Error('Vault is locked.');
      }
      const encrypted = await encryptNote(key, note);
      await putEncryptedNote(encrypted);
      void scheduleAutoBackup();
    },
    [scheduleAutoBackup],
  );

  const createNote = useCallback(async (): Promise<DecryptedNote> => {
    const now = Date.now();
    const newNote: DecryptedNote = {
      id: crypto.randomUUID(),
      title: '',
      body: '',
      pinned: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const next = [newNote, ...notesRef.current];
    notesRef.current = next;
    setNotes(next);
    await persistEncryptedNote(newNote);
    return newNote;
  }, [persistEncryptedNote]);

  const updateNote = useCallback(
    async (
      id: string,
      patch: Partial<Pick<DecryptedNote, 'title' | 'body' | 'pinned'>>,
    ) => {
      const existing = notesRef.current.find((n) => n.id === id);
      if (!existing) return;

      const updatedNote: DecryptedNote = {
        ...existing,
        ...patch,
        updatedAt: Date.now(),
      };

      const next = notesRef.current.map((n) => (n.id === id ? updatedNote : n));
      notesRef.current = next;
      setNotes(next);
      await persistEncryptedNote(updatedNote);
    },
    [persistEncryptedNote],
  );

  const moveToTrash = useCallback(
    async (id: string) => {
      const existing = notesRef.current.find((n) => n.id === id);
      if (!existing) return;

      const now = Date.now();
      const updatedNote: DecryptedNote = {
        ...existing,
        pinned: false,
        deletedAt: now,
        updatedAt: now,
      };

      const next = notesRef.current.map((n) => (n.id === id ? updatedNote : n));
      notesRef.current = next;
      setNotes(next);
      await persistEncryptedNote(updatedNote);
    },
    [persistEncryptedNote],
  );

  const restoreFromTrash = useCallback(
    async (id: string) => {
      const existing = notesRef.current.find((n) => n.id === id);
      if (!existing) return;

      const updatedNote: DecryptedNote = {
        ...existing,
        deletedAt: null,
        updatedAt: Date.now(),
      };

      const next = notesRef.current.map((n) => (n.id === id ? updatedNote : n));
      notesRef.current = next;
      setNotes(next);
      await persistEncryptedNote(updatedNote);
    },
    [persistEncryptedNote],
  );

  const permanentlyDeleteNote = useCallback(
    async (id: string) => {
      const next = notesRef.current.filter((n) => n.id !== id);
      notesRef.current = next;
      setNotes(next);
      await deleteEncryptedNoteLocal(id);

      if (user && isOnline) {
        try {
          await deleteNoteFromCloud(user.uid, id);
        } catch {
          // Best-effort cloud purge when online
        }
      }
    },
    [isOnline, user],
  );

  const emptyTrash = useCallback(async (): Promise<number> => {
    const trashedIds = notesRef.current
      .filter((n) => n.deletedAt !== null)
      .map((n) => n.id);
    if (trashedIds.length === 0) return 0;

    const trashedSet = new Set(trashedIds);
    const remaining = notesRef.current.filter((n) => !trashedSet.has(n.id));
    notesRef.current = remaining;
    setNotes(remaining);

    await Promise.all(trashedIds.map((id) => deleteEncryptedNoteLocal(id)));

    if (user && isOnline) {
      await Promise.allSettled(
        trashedIds.map((id) => deleteNoteFromCloud(user.uid, id)),
      );
    }

    return trashedIds.length;
  }, [isOnline, user]);

  const changePassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const currentConfig = vaultConfig ?? (await getVaultConfig());
      if (!currentConfig) {
        return { ok: false, error: 'Vault is not initialized.' };
      }

      const oldKey = await deriveVaultKey(
        currentPassword,
        currentConfig.salt,
        currentConfig.iterations,
      );
      const valid = await verifyVaultKey(oldKey, currentConfig.verifier);
      if (!valid) {
        return { ok: false, error: 'Current password is incorrect.' };
      }

      const allRecords = await getAllEncryptedNotes();
      const decrypted = await Promise.all(
        allRecords.map((rec) => decryptNote(oldKey, rec)),
      );

      const newSalt = generateSalt();
      const newKey = await deriveVaultKey(
        newPassword,
        newSalt,
        PBKDF2_ITERATIONS,
      );
      const newVerifier = await createVerifier(newKey);

      const nextConfig: VaultConfigRecord = {
        kdf: 'PBKDF2-SHA256',
        iterations: PBKDF2_ITERATIONS,
        salt: newSalt,
        verifier: newVerifier,
        passwordEpoch: currentConfig.passwordEpoch + 1,
        updatedAt: Date.now(),
      };

      const reEncryptedRecords: EncryptedNoteRecord[] = await Promise.all(
        decrypted.map((note) => encryptNote(newKey, note)),
      );

      await replaceAllVaultData(nextConfig, reEncryptedRecords);
      cryptoKeyRef.current = newKey;
      setVaultConfig(nextConfig);
      setNotes(decrypted.sort((a, b) => b.updatedAt - a.updatedAt));

      if (user && isOnline) {
        try {
          setBackupSyncState('syncing');
          setBackupError(null);
          const res = await uploadEncryptedBackup(
            user.uid,
            nextConfig,
            reEncryptedRecords,
            true,
          );
          const prefs = await saveAppPreferences({
            lastBackupAt: res.backupAt,
            pendingBackup: false,
          });
          setPreferences(prefs);
          setBackupSyncState('synced');
        } catch (err) {
          const prefs = await saveAppPreferences({ pendingBackup: true });
          setPreferences(prefs);
          setBackupSyncState('error');
          setBackupError(
            err instanceof Error
              ? err.message
              : 'Password updated locally, but cloud sync failed.',
          );
        }
      } else if (user) {
        const prefs = await saveAppPreferences({ pendingBackup: true });
        setPreferences(prefs);
      }

      return { ok: true };
    },
    [isOnline, user, vaultConfig],
  );

  const setLockTimeoutMinutes = useCallback(async (minutes: number) => {
    const updated = await saveAppPreferences({ lockTimeoutMinutes: minutes });
    setPreferences(updated);
  }, []);

  const signInGoogle = useCallback(async () => {
    const signedInUser = await signInWithGoogle();
    setUser(signedInUser);
  }, []);

  const signOutGoogle = useCallback(async () => {
    if (autoBackupTimerRef.current !== null) {
      window.clearTimeout(autoBackupTimerRef.current);
      autoBackupTimerRef.current = null;
    }
    await signOutFromGoogle();
    setUser(null);
    setBackupSyncState('idle');
    setBackupError(null);
  }, []);

  const restoreFromCloud = useCallback(
    async (backupPassword?: string): Promise<RestoreResult> => {
      if (!user) {
        return { status: 'error', message: 'Sign in with Google first.' };
      }
      if (!isOnline) {
        return {
          status: 'error',
          message: 'You are offline. Connect to the internet to restore.',
        };
      }

      setBackupSyncState('syncing');
      setBackupError(null);

      try {
        const snapshot = await fetchCloudBackup(user.uid);
        if (!snapshot.vault && snapshot.notes.length === 0) {
          setBackupSyncState('idle');
          return { status: 'empty' };
        }
        if (!snapshot.vault) {
          setBackupSyncState('error');
          return {
            status: 'error',
            message: 'Cloud backup metadata is missing.',
          };
        }

        let cloudKey: CryptoKey | null = null;

        if (!backupPassword && cryptoKeyRef.current) {
          const matchesActiveKey = await verifyVaultKey(
            cryptoKeyRef.current,
            snapshot.vault.verifier,
          );
          if (matchesActiveKey) {
            cloudKey = cryptoKeyRef.current;
          }
        }

        if (!cloudKey) {
          if (!backupPassword) {
            setBackupSyncState('idle');
            return { status: 'needs_password' };
          }
          const candidateKey = await deriveVaultKey(
            backupPassword,
            snapshot.vault.salt,
            snapshot.vault.iterations,
          );
          const valid = await verifyVaultKey(
            candidateKey,
            snapshot.vault.verifier,
          );
          if (!valid) {
            setBackupSyncState('error');
            setBackupError('Incorrect backup password.');
            return {
              status: 'error',
              message: 'Incorrect master password for this cloud backup.',
            };
          }
          cloudKey = candidateKey;
        }

        const cloudDecrypted = await Promise.all(
          snapshot.notes.map((rec) => decryptNote(cloudKey, rec)),
        );

        // Onboarding restore on a brand-new device
        if (!vaultConfig || !cryptoKeyRef.current) {
          const reset = resetRateLimit();
          await Promise.all([
            replaceAllVaultData(snapshot.vault, snapshot.notes),
            saveUnlockRateLimit(reset),
          ]);
          const prefs = await saveAppPreferences({
            lastBackupAt: Date.now(),
            pendingBackup: false,
          });
          cryptoKeyRef.current = cloudKey;
          setVaultConfig(snapshot.vault);
          setRateLimit(reset);
          setPreferences(prefs);
          setNotes(cloudDecrypted.sort((a, b) => b.updatedAt - a.updatedAt));
          setStatus('unlocked');
          setBackupSyncState('synced');
          return {
            status: 'restored',
            added: cloudDecrypted.length,
            updated: 0,
          };
        }

        // Merge cloud notes with existing unlocked vault using LWW
        const localKey = cryptoKeyRef.current;
        const mergeResult = mergeNotesLWW(notes, cloudDecrypted);
        const reEncrypted = await Promise.all(
          mergeResult.merged.map((note) => encryptNote(localKey, note)),
        );

        await replaceAllVaultData(vaultConfig, reEncrypted);
        const prefs = await saveAppPreferences({
          lastBackupAt: Date.now(),
          pendingBackup: false,
        });

        setNotes(mergeResult.merged);
        setPreferences(prefs);
        setBackupSyncState('synced');

        return {
          status: 'restored',
          added: mergeResult.addedFromCloud,
          updated: mergeResult.updatedFromCloud,
        };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to restore backup.';
        setBackupSyncState('error');
        setBackupError(message);
        return { status: 'error', message };
      }
    },
    [isOnline, notes, user, vaultConfig],
  );

  const deleteCloudBackup = useCallback(async () => {
    if (!user) {
      throw new Error('Sign in with Google first.');
    }
    if (!isOnline) {
      throw new Error('Connect to the internet to delete your cloud backup.');
    }
    setBackupSyncState('syncing');
    setBackupError(null);
    try {
      await deleteAllCloudBackup(user.uid);
      const prefs = await saveAppPreferences({
        lastBackupAt: null,
        pendingBackup: false,
      });
      setPreferences(prefs);
      setBackupSyncState('idle');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete cloud backup.';
      setBackupSyncState('error');
      setBackupError(message);
      throw err;
    }
  }, [isOnline, user]);

  const exportEncryptedJson = useCallback(async () => {
    const config = vaultConfig ?? (await getVaultConfig());
    if (!config) {
      throw new Error('Vault is not initialized.');
    }
    const encryptedNotes = await getAllEncryptedNotes();
    const bundle = buildEncryptedExportBundle(config, encryptedNotes);
    const dateSlug = new Date().toISOString().slice(0, 10);
    await saveOrShareJsonFile(
      `frostvault-backup-${dateSlug}.json`,
      JSON.stringify(bundle, null, 2),
    );
  }, [vaultConfig]);

  const importEncryptedJson = useCallback(
    async (rawJson: string, backupPassword?: string): Promise<RestoreResult> => {
      try {
        const bundle = parseEncryptedExportBundle(rawJson);

        let bundleKey: CryptoKey | null = null;
        if (!backupPassword && cryptoKeyRef.current) {
          const matchesActiveKey = await verifyVaultKey(
            cryptoKeyRef.current,
            bundle.vault.verifier,
          );
          if (matchesActiveKey) {
            bundleKey = cryptoKeyRef.current;
          }
        }

        if (!bundleKey) {
          if (!backupPassword) {
            return { status: 'needs_password' };
          }
          const candidateKey = await deriveVaultKey(
            backupPassword,
            bundle.vault.salt,
            bundle.vault.iterations,
          );
          const valid = await verifyVaultKey(candidateKey, bundle.vault.verifier);
          if (!valid) {
            return {
              status: 'error',
              message: 'Incorrect master password for this backup file.',
            };
          }
          bundleKey = candidateKey;
        }

        const importedNotes = await Promise.all(
          bundle.notes.map((rec) => decryptNote(bundleKey, rec)),
        );

        // Onboarding restore from local encrypted file
        if (!vaultConfig || !cryptoKeyRef.current) {
          const reset = resetRateLimit();
          await Promise.all([
            replaceAllVaultData(bundle.vault, bundle.notes),
            saveUnlockRateLimit(reset),
          ]);
          cryptoKeyRef.current = bundleKey;
          setVaultConfig(bundle.vault);
          setRateLimit(reset);
          const sorted = importedNotes.sort((a, b) => b.updatedAt - a.updatedAt);
          notesRef.current = sorted;
          setNotes(sorted);
          setStatus('unlocked');
          return {
            status: 'restored',
            added: sorted.length,
            updated: 0,
          };
        }

        // Merge with existing unlocked vault using LWW
        const localKey = cryptoKeyRef.current;
        const mergeResult = mergeNotesLWW(notesRef.current, importedNotes);
        const reEncrypted = await Promise.all(
          mergeResult.merged.map((note) => encryptNote(localKey, note)),
        );
        await replaceAllVaultData(vaultConfig, reEncrypted);
        notesRef.current = mergeResult.merged;
        setNotes(mergeResult.merged);
        void scheduleAutoBackup();

        return {
          status: 'restored',
          added: mergeResult.addedFromCloud,
          updated: mergeResult.updatedFromCloud,
        };
      } catch (err) {
        return {
          status: 'error',
          message:
            err instanceof Error ? err.message : 'Failed to import backup file.',
        };
      }
    },
    [scheduleAutoBackup, vaultConfig],
  );

  const backupStatus: BackupStatusState = useMemo(
    () => ({
      state: !isOnline && user ? 'offline' : backupSyncState,
      lastBackupAt: preferences.lastBackupAt,
      error: backupError,
      pendingChanges: preferences.pendingBackup,
    }),
    [
      backupError,
      backupSyncState,
      isOnline,
      preferences.lastBackupAt,
      preferences.pendingBackup,
      user,
    ],
  );

  const value: VaultContextValue = {
    status,
    notes,
    vaultConfig,
    rateLimit,
    preferences,
    user,
    firebaseConfigured,
    isOnline,
    backupStatus,
    setupVault,
    unlockVault,
    lockVault,
    createNote,
    updateNote,
    moveToTrash,
    restoreFromTrash,
    permanentlyDeleteNote,
    emptyTrash,
    changePassword,
    setLockTimeoutMinutes,
    signInGoogle,
    signOutGoogle,
    backupNow,
    restoreFromCloud,
    deleteCloudBackup,
    exportEncryptedJson,
    importEncryptedJson,
  };

  return (
    <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
  );
};

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return ctx;
}
