import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Cloud,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { useVault } from '../state/VaultContext';

interface SettingsViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onClose: () => void;
}

const TIMEOUT_OPTIONS = [
  { label: '1 minute', value: 1 },
  { label: '5 minutes (default)', value: 5 },
  { label: '15 minutes', value: 15 },
  { label: '30 minutes', value: 30 },
  { label: '60 minutes', value: 60 },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onToggleTheme,
  onClose,
}) => {
  const {
    preferences,
    setLockTimeoutMinutes,
    changePassword,
    user,
    firebaseConfigured,
    isOnline,
    backupStatus,
    signInGoogle,
    signOutGoogle,
    backupNow,
    restoreFromCloud,
    deleteCloudBackup,
    exportEncryptedJson,
    importEncryptedJson,
  } = useVault();

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMessage, setPwMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Cloud & export state
  const [cloudFeedback, setCloudFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [needsBackupPassword, setNeedsBackupPassword] = useState(false);
  const [backupPasswordInput, setBackupPasswordInput] = useState('');
  const [confirmDeleteBackup, setConfirmDeleteBackup] = useState(false);

  // Local encrypted JSON import state
  const importInputRef = React.useRef<HTMLInputElement | null>(null);
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);

    if (newPassword.length < 8) {
      setPwMessage({
        type: 'err',
        text: 'New master password must be at least 8 characters.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwMessage({ type: 'err', text: 'New passwords do not match.' });
      return;
    }

    setPwLoading(true);
    try {
      const res = await changePassword(currentPassword, newPassword);
      if (!res.ok) {
        setPwMessage({
          type: 'err',
          text: res.error ?? 'Could not change password.',
        });
      } else {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setPwMessage({
          type: 'ok',
          text: 'Master password updated and all notes re-encrypted.',
        });
      }
    } finally {
      setPwLoading(false);
    }
  };

  const handleBackupNow = async () => {
    setCloudFeedback(null);
    setCloudBusy(true);
    try {
      await backupNow();
      setCloudFeedback({
        type: 'ok',
        text: 'Encrypted backup uploaded to Firestore.',
      });
    } catch (err) {
      setCloudFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Backup failed.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleRestore = async (passwordArg?: string) => {
    setCloudFeedback(null);
    setCloudBusy(true);
    try {
      const result = await restoreFromCloud(passwordArg);
      if (result.status === 'needs_password') {
        setNeedsBackupPassword(true);
        return;
      }
      setNeedsBackupPassword(false);
      setBackupPasswordInput('');

      if (result.status === 'empty') {
        setCloudFeedback({
          type: 'ok',
          text: 'No cloud backup found for this Google account.',
        });
      } else if (result.status === 'error') {
        setCloudFeedback({ type: 'err', text: result.message });
      } else {
        setCloudFeedback({
          type: 'ok',
          text: `Restored backup (${result.added} added, ${result.updated} updated via last-write-wins).`,
        });
      }
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteCloudBackup = async () => {
    setCloudFeedback(null);
    setCloudBusy(true);
    try {
      await deleteCloudBackup();
      setConfirmDeleteBackup(false);
      setCloudFeedback({
        type: 'ok',
        text: 'Cloud backup deleted from Firestore. Local notes are untouched.',
      });
    } catch (err) {
      setCloudFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete cloud backup.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignIn = async () => {
    setCloudFeedback(null);
    setCloudBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      setCloudFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="flex items-center gap-2 border-b border-slate-200/80 px-4 py-3 sm:px-6 dark:border-[#1f2d3d]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to notes"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-base font-semibold tracking-tight">Settings</h1>
      </div>

      <div className="mx-auto w-full max-w-2xl space-y-6 p-4 pb-16 sm:p-6">
        {/* Appearance */}
        <section className="rounded-2xl border border-slate-300/80 bg-white/80 p-4 sm:p-5 dark:border-[#243345] dark:bg-[#111822]/85">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold">Winter Theme</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Switch between Polar Night (dark) and Overcast Frost (light)
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1e2a3a]"
            >
              {theme === 'dark' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-sky-300" />
                  <span>Polar Night</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  <span>Overcast Frost</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Auto-Lock Timeout */}
        <section className="rounded-2xl border border-slate-300/80 bg-white/80 p-4 sm:p-5 dark:border-[#243345] dark:bg-[#111822]/85">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold">Inactivity Auto-Lock</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Vault also locks automatically every time the app is opened
              </p>
            </div>
            <select
              aria-label="Inactivity lock timeout"
              value={preferences.lockTimeoutMinutes}
              onChange={(e) => void setLockTimeoutMinutes(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-sky-500 dark:border-[#2a3b4f] dark:bg-[#0d141d] dark:text-slate-200"
            >
              {TIMEOUT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Google Sign-In & Cloud Backup */}
        <section className="space-y-4 rounded-2xl border border-slate-300/80 bg-white/80 p-4 sm:p-5 dark:border-[#243345] dark:bg-[#111822]/85">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">
                Google Sign-In & Encrypted Cloud Backup
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Only AES-GCM encrypted payloads are stored in Firestore—never plaintext.
              </p>
            </div>
            <Cloud className="h-5 w-5 shrink-0 text-sky-500 dark:text-sky-300" />
          </div>

          {!user ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={!firebaseConfigured || !isOnline || cloudBusy}
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <LogIn className="h-4 w-4" />
                <span>
                  {!firebaseConfigured
                    ? 'Configure .env for Google Sign-In'
                    : !isOnline
                      ? 'Offline — connect to sign in'
                      : 'Sign in with Google'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-[#243345] dark:bg-[#0b1016]/60">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {user.email ?? user.displayName ?? 'Signed in'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {backupStatus.lastBackupAt
                      ? `Last backed up: ${new Date(backupStatus.lastBackupAt).toLocaleString()}`
                      : 'Not backed up yet'}
                    {backupStatus.pendingChanges ? ' · Pending changes' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60 dark:border-[#2a3b4f] dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!isOnline || cloudBusy || backupStatus.state === 'syncing'}
                  onClick={() => void handleBackupNow()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Back up now</span>
                </button>

                <button
                  type="button"
                  disabled={!isOnline || cloudBusy || backupStatus.state === 'syncing'}
                  onClick={() => void handleRestore()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1e2a3a]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Restore from backup</span>
                </button>

                {!confirmDeleteBackup ? (
                  <button
                    type="button"
                    disabled={!isOnline || cloudBusy}
                    onClick={() => setConfirmDeleteBackup(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/15 disabled:opacity-50 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete cloud backup</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleDeleteCloudBackup()}
                      className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-medium text-white hover:bg-rose-500"
                    >
                      Confirm cloud wipe
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBackup(false)}
                      className="rounded-xl px-2.5 py-2 text-xs text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {needsBackupPassword && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRestore(backupPasswordInput);
                  }}
                  className="space-y-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3"
                >
                  <p className="text-xs font-medium text-sky-900 dark:text-sky-200">
                    Your cloud backup uses a different encryption salt/password. Enter the master password used for that backup:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="password"
                      value={backupPasswordInput}
                      onChange={(e) => setBackupPasswordInput(e.target.value)}
                      placeholder="Backup master password"
                      className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none dark:border-[#2a3b4f] dark:bg-[#0d141d]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={cloudBusy}
                      className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
                    >
                      Decrypt & merge
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNeedsBackupPassword(false);
                        setBackupPasswordInput('');
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {backupStatus.error && !cloudFeedback && (
            <p className="flex items-center gap-1.5 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{backupStatus.error}</span>
            </p>
          )}

          {cloudFeedback && (
            <p
              className={`rounded-xl px-3 py-2 text-xs ${
                cloudFeedback.type === 'ok'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-300'
              }`}
            >
              {cloudFeedback.text}
            </p>
          )}
        </section>

        {/* Change Master Password */}
        <section className="space-y-4 rounded-2xl border border-slate-300/80 bg-white/80 p-4 sm:p-5 dark:border-[#243345] dark:bg-[#111822]/85">
          <div>
            <h2 className="text-sm font-semibold">Change Master Password</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Derives a fresh key and re-encrypts all local notes (including Trash).
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Remember your new password—forgotten passwords cannot be recovered.
            </span>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-3">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current master password"
              autoComplete="current-password"
              className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs outline-none focus:border-sky-500 dark:border-[#2a3b4f] dark:bg-[#0d141d] dark:text-slate-100"
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs outline-none focus:border-sky-500 dark:border-[#2a3b4f] dark:bg-[#0d141d] dark:text-slate-100"
                required
              />
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Confirm new password"
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs outline-none focus:border-sky-500 dark:border-[#2a3b4f] dark:bg-[#0d141d] dark:text-slate-100"
                required
              />
            </div>

            {pwMessage && (
              <p
                className={`rounded-xl px-3 py-2 text-xs ${
                  pwMessage.type === 'ok'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-300'
                }`}
              >
                {pwMessage.text}
              </p>
            )}

            <button
              type="submit"
              disabled={pwLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1e2a3a]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>
                {pwLoading ? 'Re-encrypting all notes…' : 'Update password'}
              </span>
            </button>
          </form>
        </section>

        {/* Export / Import Encrypted JSON */}
        <section className="space-y-4 rounded-2xl border border-slate-300/80 bg-white/80 p-4 sm:p-5 dark:border-[#243345] dark:bg-[#111822]/85">
          <div>
            <h2 className="text-sm font-semibold">Encrypted Backup File</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Export or restore all notes as an AES-GCM encrypted JSON file—works 100% offline.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={importBusy}
              onClick={async () => {
                setImportFeedback(null);
                try {
                  await exportEncryptedJson();
                  setImportFeedback({
                    type: 'ok',
                    text: 'Encrypted backup file ready.',
                  });
                } catch (err) {
                  setImportFeedback({
                    type: 'err',
                    text:
                      err instanceof Error
                        ? err.message
                        : 'Could not export backup file.',
                  });
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1e2a3a]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export encrypted JSON</span>
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setImportFeedback(null);
                setImportBusy(true);
                try {
                  const text = await file.text();
                  const result = await importEncryptedJson(text);
                  if (result.status === 'needs_password') {
                    setPendingImportJson(text);
                    setImportPassword('');
                  } else if (result.status === 'error') {
                    setImportFeedback({ type: 'err', text: result.message });
                  } else if (result.status === 'restored') {
                    setImportFeedback({
                      type: 'ok',
                      text: `Imported backup (${result.added} added, ${result.updated} updated).`,
                    });
                  }
                } catch (err) {
                  setImportFeedback({
                    type: 'err',
                    text:
                      err instanceof Error
                        ? err.message
                        : 'Could not read backup file.',
                  });
                } finally {
                  setImportBusy(false);
                }
              }}
            />

            <button
              type="button"
              disabled={importBusy}
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1e2a3a]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{importBusy ? 'Importing…' : 'Import encrypted JSON'}</span>
            </button>
          </div>

          {pendingImportJson && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setImportFeedback(null);
                setImportBusy(true);
                try {
                  const result = await importEncryptedJson(
                    pendingImportJson,
                    importPassword,
                  );
                  if (result.status === 'error') {
                    setImportFeedback({ type: 'err', text: result.message });
                  } else if (result.status === 'restored') {
                    setPendingImportJson(null);
                    setImportPassword('');
                    setImportFeedback({
                      type: 'ok',
                      text: `Imported backup (${result.added} added, ${result.updated} updated).`,
                    });
                  }
                } finally {
                  setImportBusy(false);
                }
              }}
              className="space-y-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3"
            >
              <p className="text-xs font-medium text-sky-900 dark:text-sky-200">
                This backup file uses a different password or salt. Enter the master password used to create it:
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={importPassword}
                  onChange={(e) => setImportPassword(e.target.value)}
                  placeholder="Backup master password"
                  className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none dark:border-[#2a3b4f] dark:bg-[#0d141d]"
                  required
                />
                <button
                  type="submit"
                  disabled={importBusy}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  Decrypt & merge
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingImportJson(null);
                    setImportPassword('');
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {importFeedback && (
            <p
              className={`rounded-xl px-3 py-2 text-xs ${
                importFeedback.type === 'ok'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-300'
              }`}
            >
              {importFeedback.text}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
