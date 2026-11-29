import type {
  DecryptedNote,
  EncryptedNotePayload,
  EncryptedNoteRecord,
  EncryptedPayload,
} from '../types/note';

export const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const VERIFIER_MAGIC = 'frostvault-v1';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(): string {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  return toBase64(salt);
}

export async function deriveVaultKey(
  password: string,
  saltBase64: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(textEncoder.encode(password)),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  const saltBytes = fromBase64(saltBase64);

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(saltBytes),
      iterations,
      hash: 'SHA-256',
    },
    passwordKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJson<T>(key: CryptoKey, data: T): Promise<EncryptedPayload> {
  const iv = new Uint8Array(IV_BYTES);
  crypto.getRandomValues(iv);
  const plaintext = textEncoder.encode(JSON.stringify(data));

  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
    },
    key,
    toArrayBuffer(plaintext),
  );

  return {
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptJson<T>(key: CryptoKey, payload: EncryptedPayload): Promise<T> {
  const iv = fromBase64(payload.iv);
  const ciphertext = fromBase64(payload.ciphertext);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
    },
    key,
    toArrayBuffer(ciphertext),
  );

  return JSON.parse(textDecoder.decode(new Uint8Array(decrypted))) as T;
}

export async function createVerifier(key: CryptoKey): Promise<EncryptedPayload> {
  return encryptJson(key, { check: VERIFIER_MAGIC });
}

export async function verifyVaultKey(
  key: CryptoKey,
  verifier: EncryptedPayload,
): Promise<boolean> {
  try {
    const result = await decryptJson<{ check?: string }>(key, verifier);
    return result.check === VERIFIER_MAGIC;
  } catch {
    return false;
  }
}

export async function encryptNote(
  key: CryptoKey,
  note: DecryptedNote,
): Promise<EncryptedNoteRecord> {
  const payload: EncryptedNotePayload = {
    title: note.title,
    body: note.body,
    pinned: note.pinned,
    createdAt: note.createdAt,
  };

  const encrypted = await encryptJson(key, payload);
  return {
    id: note.id,
    iv: encrypted.iv,
    ciphertext: encrypted.ciphertext,
    updatedAt: note.updatedAt,
    deletedAt: note.deletedAt,
  };
}

export async function decryptNote(
  key: CryptoKey,
  record: EncryptedNoteRecord,
): Promise<DecryptedNote> {
  const payload = await decryptJson<EncryptedNotePayload>(key, {
    iv: record.iv,
    ciphertext: record.ciphertext,
  });

  return {
    id: record.id,
    title: payload.title,
    body: payload.body,
    pinned: Boolean(payload.pinned),
    createdAt: payload.createdAt,
    updatedAt: record.updatedAt,
    deletedAt: record.deletedAt ?? null,
  };
}
