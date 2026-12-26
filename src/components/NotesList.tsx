import React from 'react';
import {
  FileText,
  Pin,
  Plus,
  Search,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import type { DecryptedNote } from '../types/note';

export type NoteFolder = 'active' | 'trash';

interface NotesListProps {
  notes: DecryptedNote[];
  selectedId: string | null;
  folder: NoteFolder;
  searchQuery: string;
  onChangeFolder: (folder: NoteFolder) => void;
  onChangeSearch: (query: string) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onEmptyTrash?: () => void;
}

function formatNoteDate(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);
  const sameDay =
    now.getFullYear() === date.getFullYear() &&
    now.getMonth() === date.getMonth() &&
    now.getDate() === date.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface NoteRowProps {
  note: DecryptedNote;
  selected: boolean;
  onSelect: (id: string) => void;
}

const NoteRow: React.FC<NoteRowProps> = ({ note, selected, onSelect }) => {
  const titleText = note.title.trim() || 'Untitled note';
  const bodyPreview = note.body.trim().replace(/\s+/g, ' ');

  return (
    <button
      type="button"
      onClick={() => onSelect(note.id)}
      className={`group w-full rounded-xl border p-3 text-left transition ${
        selected
          ? 'border-sky-500/50 bg-sky-500/10 shadow-sm dark:border-sky-400/40 dark:bg-sky-400/10'
          : 'border-transparent bg-white/60 hover:border-slate-300/80 hover:bg-white dark:bg-[#151e2a]/70 dark:hover:border-[#2a3b4f] dark:hover:bg-[#192433]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
          {titleText}
        </h3>
        <div className="flex shrink-0 items-center gap-1.5">
          {note.pinned && note.deletedAt === null && (
            <Pin className="h-3.5 w-3.5 text-sky-500 dark:text-sky-300" />
          )}
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {formatNoteDate(note.updatedAt)}
          </span>
        </div>
      </div>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {bodyPreview || 'Empty note'}
      </p>
    </button>
  );
};

export const NotesList: React.FC<NotesListProps> = ({
  notes,
  selectedId,
  folder,
  searchQuery,
  onChangeFolder,
  onChangeSearch,
  onSelectNote,
  onCreateNote,
  onEmptyTrash,
}) => {
  const [confirmEmptyTrash, setConfirmEmptyTrash] = React.useState(false);

  React.useEffect(() => {
    setConfirmEmptyTrash(false);
  }, [folder]);

  const activeCount = notes.filter((n) => n.deletedAt === null).length;
  const trashCount = notes.filter((n) => n.deletedAt !== null).length;

  const query = searchQuery.trim().toLowerCase();
  const folderNotes = notes.filter((n) =>
    folder === 'trash' ? n.deletedAt !== null : n.deletedAt === null,
  );

  const filtered = query
    ? folderNotes.filter(
        (n) =>
          n.title.toLowerCase().includes(query) ||
          n.body.toLowerCase().includes(query),
      )
    : folderNotes;

  const pinnedNotes =
    folder === 'active' ? filtered.filter((n) => n.pinned) : [];
  const regularNotes =
    folder === 'active' ? filtered.filter((n) => !n.pinned) : filtered;

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2.5 border-b border-slate-200/80 p-3 dark:border-[#1f2d3d]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search encrypted notes…"
            aria-label="Search notes"
            className="w-full rounded-xl border border-slate-300/80 bg-white/85 py-2 pl-9 pr-8 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-[#243345] dark:bg-[#0d141d] dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeFolder('active')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              folder === 'active'
                ? 'bg-slate-900 text-white dark:bg-sky-500/20 dark:text-sky-200'
                : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800/70'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Notes ({activeCount})</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeFolder('trash')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              folder === 'trash'
                ? 'bg-slate-900 text-white dark:bg-rose-500/20 dark:text-rose-200'
                : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800/70'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Trash ({trashCount})</span>
          </button>
        </div>

        {folder === 'trash' && trashCount > 0 && onEmptyTrash && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-xs">
            {!confirmEmptyTrash ? (
              <>
                <span className="text-rose-700 dark:text-rose-200">
                  {trashCount} item{trashCount === 1 ? '' : 's'} in Trash
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmEmptyTrash(true)}
                  className="font-semibold text-rose-600 hover:underline dark:text-rose-300"
                >
                  Empty Trash
                </button>
              </>
            ) : (
              <>
                <span className="font-medium text-rose-700 dark:text-rose-200">
                  Delete all forever?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmEmptyTrash(false);
                      onEmptyTrash();
                    }}
                    className="rounded-md bg-rose-600 px-2 py-0.5 font-medium text-white hover:bg-rose-500"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEmptyTrash(false)}
                    className="rounded-md px-1.5 py-0.5 text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 pb-24 md:pb-4">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-4 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-300/70 bg-slate-200/50 text-slate-500 dark:border-[#243345] dark:bg-[#151e2a] dark:text-slate-400">
              {folder === 'trash' ? (
                <Trash2 className="h-5 w-5" />
              ) : (
                <Snowflake className="h-5 w-5" />
              )}
            </div>
            {query ? (
              <>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No matching notes
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Nothing in {folder === 'trash' ? 'Trash' : 'Notes'} matched “{searchQuery}”.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeSearch('')}
                  className="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#2a3b4f] dark:text-slate-300 dark:hover:bg-[#1a2534]"
                >
                  Clear search
                </button>
              </>
            ) : folder === 'trash' ? (
              <>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Trash is empty
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Deleted notes rest here until you restore or remove them permanently.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  A quiet winter slate
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Your notes are encrypted locally before saving.
                </p>
                <button
                  type="button"
                  onClick={onCreateNote}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New note</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {pinnedNotes.length > 0 && (
              <section>
                <h2 className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Pinned
                </h2>
                <div className="space-y-1.5">
                  {pinnedNotes.map((note) => (
                    <NoteRow
                      key={note.id}
                      note={note}
                      selected={note.id === selectedId}
                      onSelect={onSelectNote}
                    />
                  ))}
                </div>
              </section>
            )}

            {regularNotes.length > 0 && (
              <section>
                {pinnedNotes.length > 0 && (
                  <h2 className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    All Notes
                  </h2>
                )}
                <div className="space-y-1.5">
                  {regularNotes.map((note) => (
                    <NoteRow
                      key={note.id}
                      note={note}
                      selected={note.id === selectedId}
                      onSelect={onSelectNote}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
