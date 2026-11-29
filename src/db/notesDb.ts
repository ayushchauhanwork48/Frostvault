import Dexie, { type Table } from 'dexie';
import type {
  AppPreferences,
  EncryptedNoteRecord,
  UnlockRateLimitState,
  VaultConfigRecord,
} from '../types/note';

interface MetaEntry<T = unknown> {
  key: string;
  value: T;
}

const META_KEYS = {
  VAULT_CONFIG: 'vaultConfig',
  RATE_LIMIT: 'unlockRateLimit',
  PREFERENCES: 'appPreferences',
} as const;

const DEFAULT_PREFERENCES: AppPreferences = {
  lockTimeoutMinutes: 5,
  lastBackupAt: null,
  pendingBackup: false,
};

const DEFAULT_RATE_LIMIT: UnlockRateLimitState = {
  failedAttempts: 0,
  lockedUntil: 0,
};

class FrostVaultDatabase extends Dexie {
  notes!: Table<EncryptedNoteRecord, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('frostvault-notes-db');
    this.version(1).stores({
      notes: 'id, updatedAt, deletedAt',
      meta: 'key',
    });
  }
}

export const notesDb = new FrostVaultDatabase();

export async function getVaultConfig(): Promise<VaultConfigRecord | null> {
  const entry = await notesDb.meta.get(META_KEYS.VAULT_CONFIG);
  return (entry?.value as VaultConfigRecord | undefined) ?? null;
}

export async function saveVaultConfig(config: VaultConfigRecord): Promise<void> {
  await notesDb.meta.put({ key: META_KEYS.VAULT_CONFIG, value: config });
}

export async function getUnlockRateLimit(): Promise<UnlockRateLimitState> {
  const entry = await notesDb.meta.get(META_KEYS.RATE_LIMIT);
  return (entry?.value as UnlockRateLimitState | undefined) ?? { ...DEFAULT_RATE_LIMIT };
}

export async function saveUnlockRateLimit(state: UnlockRateLimitState): Promise<void> {
  await notesDb.meta.put({ key: META_KEYS.RATE_LIMIT, value: state });
}

export async function getAppPreferences(): Promise<AppPreferences> {
  const entry = await notesDb.meta.get(META_KEYS.PREFERENCES);
  const stored = entry?.value as Partial<AppPreferences> | undefined;
  return {
    ...DEFAULT_PREFERENCES,
    ...stored,
  };
}

export async function saveAppPreferences(
  patch: Partial<AppPreferences>,
): Promise<AppPreferences> {
  const current = await getAppPreferences();
  const next: AppPreferences = { ...current, ...patch };
  await notesDb.meta.put({ key: META_KEYS.PREFERENCES, value: next });
  return next;
}

export async function getAllEncryptedNotes(): Promise<EncryptedNoteRecord[]> {
  return notesDb.notes.toArray();
}

export async function putEncryptedNote(record: EncryptedNoteRecord): Promise<void> {
  await notesDb.notes.put(record);
}

export async function deleteEncryptedNoteLocal(id: string): Promise<void> {
  await notesDb.notes.delete(id);
}

export async function replaceAllVaultData(
  config: VaultConfigRecord,
  records: EncryptedNoteRecord[],
): Promise<void> {
  await notesDb.transaction('rw', notesDb.notes, notesDb.meta, async () => {
    await notesDb.notes.clear();
    if (records.length > 0) {
      await notesDb.notes.bulkPut(records);
    }
    await notesDb.meta.put({ key: META_KEYS.VAULT_CONFIG, value: config });
  });
}
