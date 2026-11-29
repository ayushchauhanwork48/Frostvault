import React from 'react';
import { AlertTriangle, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import type { BackupStatusState } from '../types/note';

interface BackupBannerProps {
  signedIn: boolean;
  backupStatus: BackupStatusState;
  onClick?: () => void;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 15) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export const BackupBanner: React.FC<BackupBannerProps> = ({
  signedIn,
  backupStatus,
  onClick,
}) => {
  if (!signedIn) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-300/80 bg-slate-200/70 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        title="Sign in via Settings to enable encrypted cloud backup"
      >
        <CloudOff className="h-3.5 w-3.5 text-slate-400" />
        <span className="hidden sm:inline">Local only</span>
      </button>
    );
  }

  if (backupStatus.state === 'syncing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-300">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        <span className="hidden sm:inline">Backing up…</span>
      </span>
    );
  }

  if (backupStatus.state === 'offline') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300"
        title="Offline — changes saved locally and queued for backup"
      >
        <CloudOff className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">
          Offline{backupStatus.pendingChanges ? ' · queued' : ''}
        </span>
      </button>
    );
  }

  if (backupStatus.state === 'error') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-300"
        title={backupStatus.error ?? 'Backup error'}
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Backup error</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-500/15 dark:text-emerald-300"
      title={
        backupStatus.lastBackupAt
          ? `Last encrypted backup: ${new Date(backupStatus.lastBackupAt).toLocaleString()}`
          : 'Encrypted cloud backup ready'
      }
    >
      <Cloud className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">
        {backupStatus.pendingChanges
          ? 'Sync pending'
          : backupStatus.lastBackupAt
            ? `Backed up ${formatRelativeTime(backupStatus.lastBackupAt)}`
            : 'Cloud ready'}
      </span>
    </button>
  );
};
