import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Pin,
  PinOff,
  RotateCcw,
  Snowflake,
  Trash2,
} from 'lucide-react';
import type { DecryptedNote } from '../types/note';

interface NoteEditorProps {
  note: DecryptedNote | null;
  onBack?: () => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<DecryptedNote, 'title' | 'body' | 'pinned'>>,
  ) => Promise<void>;
  onMoveToTrash: (id: string) => Promise<void>;
  onRestoreFromTrash: (id: string) => Promise<void>;
  onDeleteForever: (id: string) => Promise<void>;
  onCreateNote: () => void;
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  onBack,
  onUpdate,
  onMoveToTrash,
  onRestoreFromTrash,
  onDeleteForever,
  onCreateNote,
}) => {
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [confirmPurge, setConfirmPurge] = useState(false);

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ id: string; title: string; body: string } | null>(
    null,
  );
  const activeNoteIdRef = useRef<string | null>(note?.id ?? null);

  const flushPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      void onUpdate(pending.id, {
        title: pending.title,
        body: pending.body,
      });
      setSaveState('saved');
    }
  }, [onUpdate]);

  useEffect(() => {
    if (activeNoteIdRef.current !== (note?.id ?? null)) {
      flushPending();
      activeNoteIdRef.current = note?.id ?? null;
      setTitle(note?.title ?? '');
      setBody(note?.body ?? '');
      setSaveState('saved');
      setConfirmPurge(false);
    } else if (note && !pendingRef.current) {
      // Sync external updates (e.g., from cloud restore) when no local edits are pending
      setTitle(note.title);
      setBody(note.body);
    }
  }, [note, flushPending]);

  useEffect(() => {
    return () => {
      flushPending();
    };
  }, [flushPending]);

  const scheduleSave = (nextTitle: string, nextBody: string) => {
    if (!note || note.deletedAt !== null) return;
    pendingRef.current = { id: note.id, title: nextTitle, body: nextBody };
    setSaveState('saving');

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        void onUpdate(pending.id, {
          title: pending.title,
          body: pending.body,
        }).then(() => {
          setSaveState('saved');
        });
      }
    }, 350);
  };

  if (!note) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-300/70 bg-white/60 text-slate-400 dark:border-[#243345] dark:bg-[#141d29] dark:text-slate-500">
          <Snowflake className="h-6 w-6" />
        </div>
        <h2 className="text-base font-medium text-slate-700 dark:text-slate-300">
          Select a note or start writing
        </h2>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Everything you write is encrypted in your browser with AES-GCM before touching storage.
        </p>
        <button
          type="button"
          onClick={onCreateNote}
          className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          Create note
        </button>
      </div>
    );
  }

  const isTrashed = note.deletedAt !== null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-3 py-2.5 sm:px-5 dark:border-[#1f2d3d]">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                flushPending();
                onBack();
              }}
              aria-label="Back to notes list"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/70 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            {saveState === 'saving' ? (
              <span>Encrypting…</span>
            ) : (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span>Saved</span>
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {isTrashed ? (
            <>
              <button
                type="button"
                onClick={() => void onRestoreFromTrash(note.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#2a3b4f] dark:bg-[#17212e] dark:text-slate-200 dark:hover:bg-[#1e2a3a]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore</span>
              </button>

              {confirmPurge ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void onDeleteForever(note.id)}
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPurge(false)}
                    className="rounded-xl px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmPurge(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/15 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete forever</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  flushPending();
                  void onUpdate(note.id, { pinned: !note.pinned });
                }}
                aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                title={note.pinned ? 'Unpin note' : 'Pin note'}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition ${
                  note.pinned
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {note.pinned ? (
                  <PinOff className="h-4 w-4" />
                ) : (
                  <Pin className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {note.pinned ? 'Pinned' : 'Pin'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  flushPending();
                  void onMoveToTrash(note.id);
                }}
                aria-label="Move note to trash"
                title="Move to Trash"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 transition hover:bg-rose-500/10 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
                <span className="hidden sm:inline">Trash</span>
              </button>
            </>
          )}
        </div>
      </div>

      {isTrashed && (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 sm:px-6 dark:text-amber-200">
          This note is in Trash. Restore it to make edits.
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-7 sm:py-6">
        <input
          type="text"
          value={title}
          readOnly={isTrashed}
          onChange={(e) => {
            const nextTitle = e.target.value;
            setTitle(nextTitle);
            scheduleSave(nextTitle, body);
          }}
          placeholder="Note title…"
          aria-label="Note title"
          className="w-full bg-transparent text-xl font-semibold tracking-tight text-slate-900 outline-none placeholder:text-slate-400 sm:text-2xl dark:text-slate-100 dark:placeholder:text-slate-600"
        />

        <textarea
          value={body}
          readOnly={isTrashed}
          onChange={(e) => {
            const nextBody = e.target.value;
            setBody(nextBody);
            scheduleSave(title, nextBody);
          }}
          placeholder="Write your encrypted note here…"
          aria-label="Note body"
          className="mt-4 w-full flex-1 resize-none bg-transparent text-sm leading-7 text-slate-700 outline-none placeholder:text-slate-400 sm:text-[15px] dark:text-slate-300 dark:placeholder:text-slate-600"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[11px] text-slate-400 sm:px-7 dark:border-[#1f2d3d] dark:text-slate-500">
        <span>
          {body.trim() ? body.trim().split(/\s+/).length : 0} words · {body.length} chars
        </span>
        <span className="truncate">
          Updated {new Date(note.updatedAt).toLocaleString()}
        </span>
      </div>
    </div>
  );
};
