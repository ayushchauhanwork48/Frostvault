import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Moon,
  Snowflake,
  Sun,
  Unlock,
} from 'lucide-react';
import { getRemainingLockoutMs } from '../crypto/rateLimit';
import { useVault } from '../state/VaultContext';
import type { ThemeMode } from '../hooks/useTheme';
import { WinterAtmosphere } from './WinterAtmosphere';

interface LockScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  theme,
  onToggleTheme,
}) => {
  const { unlockVault, rateLimit, user } = useVault();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [cooldownSec, setCooldownSec] = useState<number>(() =>
    Math.ceil(getRemainingLockoutMs(rateLimit) / 1000),
  );

  useEffect(() => {
    const update = () => {
      const rem = Math.ceil(getRemainingLockoutMs(rateLimit) / 1000);
      setCooldownSec(rem);
    };
    update();
    if (rateLimit.lockedUntil <= Date.now()) return;
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [rateLimit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSec > 0 || unlocking) return;
    setError(null);
    setUnlocking(true);

    try {
      const res = await unlockVault(password);
      if (!res.ok) {
        setError(res.error ?? 'Incorrect master password.');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock vault.');
    } finally {
      setUnlocking(false);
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

      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-slate-300/80 bg-white/85 p-6 shadow-xl shadow-slate-900/10 backdrop-blur-xl sm:p-7 dark:border-[#243345] dark:bg-[#111822]/90 dark:shadow-black/50">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-500/10 text-sky-600 dark:text-sky-300">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight">FrostVault is locked</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Snowflake className="h-3.5 w-3.5 text-sky-400" />
            <span>
              {user?.email ? `Signed in as ${user.email}` : 'Enter your master password to decrypt'}
            </span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={cooldownSec > 0}
              placeholder="Master password"
              className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2.5 pr-10 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 disabled:opacity-50 dark:border-[#2a3b4f] dark:bg-[#0b1016]/80 dark:text-slate-100"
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

          {cooldownSec > 0 && (
            <div
              role="status"
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-xs font-medium text-amber-800 dark:text-amber-200"
            >
              Unlock temporarily paused. Try again in {cooldownSec}s.
            </div>
          )}

          {error && cooldownSec === 0 && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={unlocking || cooldownSec > 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <Unlock className="h-4 w-4" />
            <span>
              {unlocking
                ? 'Decrypting notes…'
                : cooldownSec > 0
                  ? `Locked (${cooldownSec}s)`
                  : 'Unlock'}
            </span>
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-500">
          Zero-knowledge local encryption. Forgotten passwords cannot be reset or recovered.
        </p>
      </div>
    </div>
  );
};
