export interface EncryptedPayload {
  iv: string;
  ciphertext: string;
}

export interface DecryptedNote {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface EncryptedNotePayload {
  title: string;
  body: string;
  pinned: boolean;
  createdAt: number;
}

export interface EncryptedNoteRecord {
  id: string;
  iv: string;
  ciphertext: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface VaultConfigRecord {
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  verifier: EncryptedPayload;
  passwordEpoch: number;
  updatedAt: number;
}

export interface UnlockRateLimitState {
  failedAttempts: number;
  lockedUntil: number;
}

export interface AppPreferences {
  lockTimeoutMinutes: number;
  lastBackupAt: number | null;
  pendingBackup: boolean;
}

export interface BackupStatusState {
  state: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  lastBackupAt: number | null;
  error: string | null;
  pendingChanges: boolean;
}

export interface EncryptedExportBundle {
  format: 'frostvault-encrypted-export-v1';
  exportedAt: string;
  vault: VaultConfigRecord;
  notes: EncryptedNoteRecord[];
}
