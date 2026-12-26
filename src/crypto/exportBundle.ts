import type { EncryptedExportBundle, EncryptedNoteRecord, VaultConfigRecord } from '../types/note';

export const EXPORT_FORMAT_VERSION = 'frostvault-encrypted-export-v1' as const;

export function buildEncryptedExportBundle(
  vault: VaultConfigRecord,
  notes: EncryptedNoteRecord[],
): EncryptedExportBundle {
  return {
    format: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    vault,
    notes,
  };
}

function isEncryptedPayload(val: unknown): val is { iv: string; ciphertext: string } {
  return (
    typeof val === 'object' &&
    val !== null &&
    typeof (val as Record<string, unknown>).iv === 'string' &&
    typeof (val as Record<string, unknown>).ciphertext === 'string'
  );
}

function isValidVaultConfig(val: unknown): val is VaultConfigRecord {
  if (typeof val !== 'object' || val === null) return false;
  const v = val as Record<string, unknown>;
  return (
    v.kdf === 'PBKDF2-SHA256' &&
    typeof v.iterations === 'number' &&
    v.iterations > 0 &&
    typeof v.salt === 'string' &&
    v.salt.length > 0 &&
    isEncryptedPayload(v.verifier) &&
    typeof v.passwordEpoch === 'number' &&
    typeof v.updatedAt === 'number'
  );
}

function isValidEncryptedNote(val: unknown): val is EncryptedNoteRecord {
  if (typeof val !== 'object' || val === null) return false;
  const n = val as Record<string, unknown>;
  return (
    typeof n.id === 'string' &&
    n.id.length > 0 &&
    typeof n.iv === 'string' &&
    typeof n.ciphertext === 'string' &&
    typeof n.updatedAt === 'number' &&
    (n.deletedAt === null || typeof n.deletedAt === 'number')
  );
}

export function parseEncryptedExportBundle(rawJson: string): EncryptedExportBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid FrostVault backup file.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== EXPORT_FORMAT_VERSION) {
    throw new Error('Unsupported backup format. Expected a FrostVault v1 encrypted export.');
  }

  if (!isValidVaultConfig(obj.vault)) {
    throw new Error('Backup file is missing valid encryption metadata.');
  }

  if (!Array.isArray(obj.notes) || !obj.notes.every(isValidEncryptedNote)) {
    throw new Error('Backup file contains malformed encrypted note records.');
  }

  return {
    format: EXPORT_FORMAT_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    vault: obj.vault,
    notes: obj.notes,
  };
}
