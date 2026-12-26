import React, { useState } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  ShieldAlert,
  Snowflake,
  Sun,
  Upload,
} from 'lucide-react';
import { useVault } from '../state/VaultContext';
import type { ThemeMode } from '../hooks/useTheme';
import { WinterAtmosphere } from './WinterAtmosphere';

interface OnboardingSetupProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const OnboardingSetup: React.FC<OnboardingSetupProps> = ({
  theme,
  onToggleTheme,
}) => {
  const {
    setupVault,
    signInGoogle,
    signOutGoogle,
    restoreFromCloud,
    importEncryptedJson,
    user,
    firebaseConfigured,
    isOnline,
  } = useVault();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [restoreMode, setRestoreMode] = useState(false);
  const [restorePassword, setRestorePassword] = useState('');
  const [localBackupJson, setLocalBackupJson] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Use at least 8 characters for a strong master password.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await setupVault(password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initialize vault.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setAuthBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRestoreExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!restorePassword) {
      setError(
        localBackupJson
          ? 'Enter the master password for your encrypted backup file.'
          : 'Enter your existing master password to decrypt your cloud backup.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const result = localBackupJson
        ? await importEncryptedJson(localBackupJson, restorePassword)
        : await restoreFromCloud(restorePassword);
      if (result.status === 'empty') {
        setError('No cloud backup was found for this Google account. Create a new vault below.');
        setRestoreMode(false);
      } else if (result.status === 'error') {
        setError(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="winter-backdrop relative flex min-h-full items-center justify-center px-4 py-10">
      <WinterAtmosphere />

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle winter theme"
        className="fixed right-4 top-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300/80 bg-white/75 text-slate-700 backdrop-blur-md transition hover:bg-white dark:border-[#243345] dark:bg-[#111822]/85 dark:text-slate-300 dark:hover:bg-[#182230]"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-300/80 bg-white/85 p-6 shadow-xl shadow-slate-900/10 backdrop-blur-xl sm:p-7 dark:border-[#243345] dark:bg-[#111822]/90 dark:shadow-black/50">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-600 dark:text-sky-300">
            <Snowflake className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">FrostVault Notes</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Private, encrypted winter notebook
            </p>
          </div>
        </div>

        <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200/90">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Master password cannot be recovered</span>
          </div>
          Your password never leaves this device. It derives an AES-256 encryption key in memory—if forgotten, your notes cannot be unlocked or restored.
        </div>

        {!restoreMode ? (
          <form onSubmit={handleCreateVault} className="space-y-4">
            <div>
              <label
                htmlFor="setup-password"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Create master password
              </label>
              <div className="relative">
                <input
                  id="setup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2.5 pr-10 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-[#2a3b4f] dark:bg-[#0b1016]/80 dark:text-slate-100"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="setup-confirm"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Confirm master password
              </label>
              <input
                id="setup-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter master password"
                className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-[#2a3b4f] dark:bg-[#0b1016]/80 dark:text-slate-100"
                required
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <KeyRound className="h-4 w-4" />
              <span>{submitting ? 'Deriving encryption key…' : 'Create Vault'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRestoreExisting} className="space-y-4">
            <div>
              <label
                htmlFor="restore-password"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                {localBackupJson
                  ? 'Master password for backup file'
                  : 'Master password for cloud backup'}
              </label>
              <input
                id="restore-password"
                type="password"
                value={restorePassword}
                onChange={(e) => setRestorePassword(e.target.value)}
                placeholder="Enter your existing vault password"
                className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-[#2a3b4f] dark:bg-[#0b1016]/80 dark:text-slate-100"
                required
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRestoreMode(false);
                  setLocalBackupJson(null);
                  setRestorePassword('');
                  setError(null);
                }}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-[#2a3b4f] dark:text-slate-300 dark:hover:bg-[#17212e]"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-xl bg-sky-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-50"
              >
                {submitting ? 'Restoring…' : 'Restore Vault'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 space-y-2.5 border-t border-slate-200 pt-5 dark:border-[#243345]">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setError(null);
              try {
                const text = await file.text();
                setLocalBackupJson(text);
                setRestorePassword('');
                setRestoreMode(true);
              } catch {
                setError('Could not read the selected backup file.');
              }
            }}
          />

          {!restoreMode && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1d2939]"
            >
              <Upload className="h-3.5 w-3.5 text-sky-500" />
              <span>Restore from encrypted JSON backup file</span>
            </button>
          )}

          <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Optional cloud backup</span>
            <span>Works offline without sign-in</span>
          </div>

          {user ? (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-[#243345] dark:bg-[#0b1016]/60">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {user.email ?? user.displayName ?? 'Google account connected'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Encrypted notes will back up automatically
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  className="shrink-0 rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Sign out
                </button>
              </div>
              {!restoreMode && (
                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() => {
                    setError(null);
                    setRestoreMode(true);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 py-2 font-medium text-sky-700 hover:bg-sky-500/15 disabled:opacity-50 dark:text-sky-300"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>Restore from existing cloud backup</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={!firebaseConfigured || !isOnline || authBusy}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1d2939]"
            >
              <Cloud className="h-4 w-4 text-sky-500" />
              <span>
                {!firebaseConfigured
                  ? 'Google sign-in unconfigured (.env)'
                  : !isOnline
                    ? 'Offline — sign in later in Settings'
                    : authBusy
                      ? 'Connecting to Google…'
                      : 'Sign in with Google (optional)'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
