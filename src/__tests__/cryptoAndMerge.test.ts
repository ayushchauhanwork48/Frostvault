import { describe, expect, it } from 'vitest';
import {
  createVerifier,
  decryptNote,
  deriveVaultKey,
  encryptNote,
  generateSalt,
  verifyVaultKey,
} from '../crypto/vaultCrypto';
import {
  getCooldownSeconds,
  getRemainingLockoutMs,
  recordFailedAttempt,
  resetRateLimit,
} from '../crypto/rateLimit';
import { mergeNotesLWW } from '../firebase/backupService';
import type { DecryptedNote } from '../types/note';

describe('vaultCrypto', () => {
  it('derives a key, verifies password, and encrypts/decrypts a note without leaking plaintext', async () => {
    const salt = generateSalt();
    const key = await deriveVaultKey('winter-storm-2026', salt, 10_000);
    const verifier = await createVerifier(key);

    expect(await verifyVaultKey(key, verifier)).toBe(true);

    const wrongKey = await deriveVaultKey('wrong-password', salt, 10_000);
    expect(await verifyVaultKey(wrongKey, verifier)).toBe(false);

    const note: DecryptedNote = {
      id: 'note-1',
      title: 'Frostbite Journal',
      body: 'Secret winter log entry',
      pinned: true,
      createdAt: 1700000000000,
      updatedAt: 1700000005000,
      deletedAt: null,
    };

    const encrypted = await encryptNote(key, note);
    expect(encrypted.ciphertext).not.toContain('Frostbite');
    expect(encrypted.ciphertext).not.toContain('Secret winter log');

    const decrypted = await decryptNote(key, encrypted);
    expect(decrypted).toEqual(note);
  });

  it('produces distinct IVs across encryptions of the same note', async () => {
    const salt = generateSalt();
    const key = await deriveVaultKey('snowfall-key-99', salt, 10_000);
    const note: DecryptedNote = {
      id: 'note-2',
      title: 'Same Title',
      body: 'Same Body',
      pinned: false,
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
    };

    const first = await encryptNote(key, note);
    const second = await encryptNote(key, note);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });
});

describe('rateLimit', () => {
  it('applies exponential cooldown after 3 failures and resets on success', () => {
    expect(getCooldownSeconds(1)).toBe(0);
    expect(getCooldownSeconds(2)).toBe(0);
    expect(getCooldownSeconds(3)).toBe(5);
    expect(getCooldownSeconds(4)).toBe(15);
    expect(getCooldownSeconds(5)).toBe(30);
    expect(getCooldownSeconds(6)).toBe(60);
    expect(getCooldownSeconds(7)).toBe(120);

    let state = resetRateLimit();
    const t0 = 1_000_000;
    state = recordFailedAttempt(state, t0);
    state = recordFailedAttempt(state, t0);
    expect(getRemainingLockoutMs(state, t0)).toBe(0);

    state = recordFailedAttempt(state, t0);
    expect(getRemainingLockoutMs(state, t0)).toBe(5_000);
    expect(getRemainingLockoutMs(state, t0 + 6_000)).toBe(0);

    const cleared = resetRateLimit();
    expect(cleared).toEqual({ failedAttempts: 0, lockedUntil: 0 });
  });
});

describe('mergeNotesLWW', () => {
  it('merges notes per ID by updatedAt and preserves soft-delete tombstones', () => {
    const local: DecryptedNote[] = [
      {
        id: 'a',
        title: 'Local older',
        body: 'old',
        pinned: false,
        createdAt: 100,
        updatedAt: 200,
        deletedAt: null,
      },
      {
        id: 'b',
        title: 'Local newer',
        body: 'keep me',
        pinned: true,
        createdAt: 100,
        updatedAt: 500,
        deletedAt: null,
      },
    ];

    const cloud: DecryptedNote[] = [
      {
        id: 'a',
        title: 'Cloud newer (trashed)',
        body: 'old',
        pinned: false,
        createdAt: 100,
        updatedAt: 400,
        deletedAt: 400,
      },
      {
        id: 'b',
        title: 'Cloud older',
        body: 'stale',
        pinned: false,
        createdAt: 100,
        updatedAt: 300,
        deletedAt: null,
      },
      {
        id: 'c',
        title: 'From another device',
        body: 'hello',
        pinned: false,
        createdAt: 350,
        updatedAt: 350,
        deletedAt: null,
      },
    ];

    const result = mergeNotesLWW(local, cloud);
    expect(result.addedFromCloud).toBe(1);
    expect(result.updatedFromCloud).toBe(1);

    const byId = new Map(result.merged.map((n) => [n.id, n]));
    expect(byId.get('a')?.deletedAt).toBe(400);
    expect(byId.get('b')?.body).toBe('keep me');
    expect(byId.get('c')?.title).toBe('From another device');
  });
});

describe('exportBundle', () => {
  it('builds and validates a FrostVault v1 encrypted backup bundle', async () => {
    const { buildEncryptedExportBundle, parseEncryptedExportBundle } = await import(
      '../crypto/exportBundle'
    );
    const salt = generateSalt();
    const key = await deriveVaultKey('frost-export-pass', salt, 10_000);
    const verifier = await createVerifier(key);
    const note = await encryptNote(key, {
      id: 'exp-1',
      title: 'Exported Note',
      body: 'Secret payload',
      pinned: false,
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
    });

    const bundle = buildEncryptedExportBundle(
      {
        kdf: 'PBKDF2-SHA256',
        iterations: 10_000,
        salt,
        verifier,
        passwordEpoch: 1,
        updatedAt: 2000,
      },
      [note],
    );

    const parsed = parseEncryptedExportBundle(JSON.stringify(bundle));
    expect(parsed.format).toBe('frostvault-encrypted-export-v1');
    expect(parsed.notes).toHaveLength(1);
    expect(parsed.notes[0].id).toBe('exp-1');

    expect(() => parseEncryptedExportBundle('not-json')).toThrow(/not valid JSON/);
    expect(() => parseEncryptedExportBundle('{"format":"wrong"}')).toThrow(
      /Unsupported backup format/,
    );
  });
});
