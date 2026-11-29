import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type {
  DecryptedNote,
  EncryptedNoteRecord,
  VaultConfigRecord,
} from '../types/note';
import { getFirebaseDb } from './client';

const BATCH_LIMIT = 400;

export interface CloudBackupSnapshot {
  vault: VaultConfigRecord | null;
  notes: EncryptedNoteRecord[];
}

export interface MergeNotesResult {
  merged: DecryptedNote[];
  addedFromCloud: number;
  updatedFromCloud: number;
}

export function mergeNotesLWW(
  localNotes: DecryptedNote[],
  cloudNotes: DecryptedNote[],
): MergeNotesResult {
  const byId = new Map<string, DecryptedNote>();
  for (const note of localNotes) {
    byId.set(note.id, note);
  }

  let addedFromCloud = 0;
  let updatedFromCloud = 0;

  for (const remote of cloudNotes) {
    const existing = byId.get(remote.id);
    if (!existing) {
      byId.set(remote.id, remote);
      addedFromCloud += 1;
    } else if (remote.updatedAt > existing.updatedAt) {
      byId.set(remote.id, remote);
      updatedFromCloud += 1;
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  return { merged, addedFromCloud, updatedFromCloud };
}

function requireDb(): Firestore {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function vaultDocRef(db: Firestore, uid: string) {
  return doc(db, 'users', uid, 'meta', 'vault');
}

function notesCollectionRef(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'notes');
}

export async function fetchCloudBackup(uid: string): Promise<CloudBackupSnapshot> {
  const db = requireDb();
  const [vaultSnap, notesSnap] = await Promise.all([
    getDoc(vaultDocRef(db, uid)),
    getDocs(notesCollectionRef(db, uid)),
  ]);

  const vault = vaultSnap.exists() ? (vaultSnap.data() as VaultConfigRecord) : null;
  const notes: EncryptedNoteRecord[] = notesSnap.docs.map(
    (d) => d.data() as EncryptedNoteRecord,
  );

  return { vault, notes };
}

export async function uploadEncryptedBackup(
  uid: string,
  vault: VaultConfigRecord,
  localNotes: EncryptedNoteRecord[],
  forceOverwriteEpoch = false,
): Promise<{ uploadedCount: number; skippedNewerRemote: number; backupAt: number }> {
  const db = requireDb();
  const remoteSnapshot = await fetchCloudBackup(uid);

  if (
    remoteSnapshot.vault &&
    !forceOverwriteEpoch &&
    remoteSnapshot.vault.passwordEpoch > vault.passwordEpoch
  ) {
    throw new Error(
      'Cloud backup uses a newer master password. Please restore from backup first to sync keys.',
    );
  }

  const epochAdvanced = Boolean(
    forceOverwriteEpoch ||
      (remoteSnapshot.vault && vault.passwordEpoch > remoteSnapshot.vault.passwordEpoch),
  );

  const remoteNoteById = new Map<string, EncryptedNoteRecord>();
  for (const r of remoteSnapshot.notes) {
    remoteNoteById.set(r.id, r);
  }

  const recordsToWrite: EncryptedNoteRecord[] = [];
  let skippedNewerRemote = 0;

  for (const local of localNotes) {
    const remote = remoteNoteById.get(local.id);
    if (
      !epochAdvanced &&
      remote &&
      remote.updatedAt > local.updatedAt
    ) {
      skippedNewerRemote += 1;
      continue;
    }
    recordsToWrite.push(local);
  }

  const shouldWriteVault =
    epochAdvanced ||
    !remoteSnapshot.vault ||
    vault.updatedAt >= remoteSnapshot.vault.updatedAt;

  // Commit in safe batches
  let batch = writeBatch(db);
  let ops = 0;

  if (shouldWriteVault) {
    batch.set(vaultDocRef(db, uid), vault);
    ops += 1;
  }

  for (const record of recordsToWrite) {
    batch.set(doc(db, 'users', uid, 'notes', record.id), record);
    ops += 1;
    if (ops >= BATCH_LIMIT) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }

  return {
    uploadedCount: recordsToWrite.length,
    skippedNewerRemote,
    backupAt: Date.now(),
  };
}

export async function deleteNoteFromCloud(uid: string, noteId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
}

export async function deleteAllCloudBackup(uid: string): Promise<void> {
  const db = requireDb();
  const snapshot = await fetchCloudBackup(uid);

  let batch = writeBatch(db);
  let ops = 0;

  if (snapshot.vault) {
    batch.delete(vaultDocRef(db, uid));
    ops += 1;
  }

  for (const note of snapshot.notes) {
    batch.delete(doc(db, 'users', uid, 'notes', note.id));
    ops += 1;
    if (ops >= BATCH_LIMIT) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }
}
