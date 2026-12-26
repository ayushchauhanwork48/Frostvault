import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Lock, Moon, Plus, Settings, Snowflake, Sun } from 'lucide-react';
import { BackupBanner } from './components/BackupBanner';
import { LockScreen } from './components/LockScreen';
import { NoteEditor } from './components/NoteEditor';
import { NotesList, type NoteFolder } from './components/NotesList';
import { OnboardingSetup } from './components/OnboardingSetup';
import { SettingsView } from './components/SettingsView';
import { useTheme } from './hooks/useTheme';
import { VaultProvider, useVault } from './state/VaultContext';

const VaultWorkspace: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const {
    status,
    notes,
    user,
    backupStatus,
    lockVault,
    createNote,
    updateNote,
    moveToTrash,
    restoreFromTrash,
    permanentlyDeleteNote,
    emptyTrash,
  } = useVault();

  const [view, setView] = useState<'notes' | 'settings'>('notes');
  const [folder, setFolder] = useState<NoteFolder>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    }).catch(() => {});
    void StatusBar.setBackgroundColor({
      color: theme === 'dark' ? '#0b1016' : '#e7edf3',
    }).catch(() => {});
  }, [theme]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapacitorApp.addListener('backButton', () => {
      if (status === 'unlocked') {
        if (view === 'settings') {
          setView('notes');
          return;
        }
        if (selectedNoteId) {
          setSelectedNoteId(null);
          return;
        }
      }
      void CapacitorApp.exitApp();
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [status, view, selectedNoteId]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );

  const handleCreateNote = async () => {
    setFolder('active');
    setSearchQuery('');
    setView('notes');
    const created = await createNote();
    setSelectedNoteId(created.id);
  };

  const handleMoveToTrash = async (id: string) => {
    await moveToTrash(id);
    if (folder === 'active' && selectedNoteId === id) {
      setSelectedNoteId(null);
    }
  };

  const handleRestoreFromTrash = async (id: string) => {
    await restoreFromTrash(id);
    if (folder === 'trash' && selectedNoteId === id) {
      setSelectedNoteId(null);
    }
  };

  const handleDeleteForever = async (id: string) => {
    await permanentlyDeleteNote(id);
    if (selectedNoteId === id) {
      setSelectedNoteId(null);
    }
  };

  if (status === 'loading') {
    return (
      <div className="winter-backdrop flex min-h-full flex-col items-center justify-center gap-3">
        <Snowflake className="h-7 w-7 animate-pulse text-sky-400" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Preparing encrypted vault…
        </p>
      </div>
    );
  }

  if (status === 'onboarding') {
    return <OnboardingSetup theme={theme} onToggleTheme={toggleTheme} />;
  }

  if (status === 'locked') {
    return <LockScreen theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <div className="winter-backdrop flex h-full flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-2 border-b border-slate-300/70 bg-white/70 px-3 py-2.5 backdrop-blur-md sm:px-5 dark:border-[#1f2d3d] dark:bg-[#0e151f]/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-600 dark:text-sky-300">
            <Snowflake className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">FrostVault</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <BackupBanner
            signedIn={Boolean(user)}
            backupStatus={backupStatus}
            onClick={() => setView('settings')}
          />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle winter theme"
            title={theme === 'dark' ? 'Switch to Overcast Frost' : 'Switch to Polar Night'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedNoteId(null);
              lockVault();
            }}
            aria-label="Lock vault now"
            title="Lock vault now"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-300/80 bg-white/70 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-[#243345] dark:bg-[#151e2a] dark:text-slate-200 dark:hover:bg-[#1c2838]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lock</span>
          </button>

          <button
            type="button"
            onClick={() => setView((v) => (v === 'settings' ? 'notes' : 'settings'))}
            aria-label="Settings"
            title="Settings"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition ${
              view === 'settings'
                ? 'bg-slate-900 text-white dark:bg-sky-500/20 dark:text-sky-300'
                : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative flex-1 overflow-hidden">
        {view === 'settings' ? (
          <SettingsView
            theme={theme}
            onToggleTheme={toggleTheme}
            onClose={() => setView('notes')}
          />
        ) : (
          <div className="flex h-full">
            {/* Sidebar / Mobile Notes List */}
            <aside
              className={`${
                selectedNote ? 'hidden md:flex' : 'flex'
              } relative w-full shrink-0 flex-col border-r border-slate-300/70 bg-white/45 md:w-80 lg:w-96 dark:border-[#1f2d3d] dark:bg-[#0d141d]/60`}
            >
              <div className="hidden items-center justify-between border-b border-slate-200/70 px-3 py-2.5 md:flex dark:border-[#1f2d3d]">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {folder === 'trash' ? 'Deleted Notes' : 'Encrypted Notes'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCreateNote()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New note</span>
                </button>
              </div>

              <div className="flex-1 overflow-hidden">
                <NotesList
                  notes={notes}
                  selectedId={selectedNote?.id ?? null}
                  folder={folder}
                  searchQuery={searchQuery}
                  onChangeFolder={(nextFolder) => {
                    setFolder(nextFolder);
                    setSelectedNoteId(null);
                  }}
                  onChangeSearch={setSearchQuery}
                  onSelectNote={(id) => setSelectedNoteId(id)}
                  onCreateNote={() => void handleCreateNote()}
                  onEmptyTrash={() => {
                    void emptyTrash().then(() => setSelectedNoteId(null));
                  }}
                />
              </div>

              {/* Handy Mobile Floating Action Button */}
              <button
                type="button"
                onClick={() => void handleCreateNote()}
                aria-label="Create new note"
                className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-20 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg shadow-slate-900/25 transition active:scale-95 md:hidden dark:bg-sky-500 dark:text-slate-950 dark:shadow-black/50"
              >
                <Plus className="h-6 w-6" />
              </button>
            </aside>

            {/* Editor Pane */}
            <section
              className={`${
                selectedNote ? 'flex' : 'hidden md:flex'
              } flex-1 flex-col overflow-hidden bg-white/55 dark:bg-[#101823]/55`}
            >
              <NoteEditor
                note={selectedNote}
                onBack={() => setSelectedNoteId(null)}
                onUpdate={updateNote}
                onMoveToTrash={handleMoveToTrash}
                onRestoreFromTrash={handleRestoreFromTrash}
                onDeleteForever={handleDeleteForever}
                onCreateNote={() => void handleCreateNote()}
              />
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <VaultProvider>
      <VaultWorkspace />
    </VaultProvider>
  );
};

export default App;
