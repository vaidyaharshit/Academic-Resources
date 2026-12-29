import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Plus, StickyNote, Trash2 } from 'lucide-react';
import {
  QuickNote,
  getDailyQuote,
  getLocalDateKey,
  loadQuickNotes,
  saveQuickNotes,
} from '../lib/workspaceStorage';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView() {
  const todayKey = getLocalDateKey();
  const formattedDate = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    []
  );
  const dailyQuote = useMemo(() => getDailyQuote(todayKey), [todayKey]);

  const [notes, setNotes] = useState<QuickNote[]>(() => loadQuickNotes());
  const [activeNoteId, setActiveNoteId] = useState<string | null>(() => {
    const existing = loadQuickNotes();
    return existing.length > 0 ? existing[0].id : null;
  });

  useEffect(() => {
    saveQuickNotes(notes);
  }, [notes]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  const handleCreateNote = () => {
    const newNote: QuickNote = {
      id: crypto.randomUUID(),
      title: 'Untitled note',
      content: '',
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
  };

  const updateActiveNote = (fields: Partial<Pick<QuickNote, 'title' | 'content'>>) => {
    if (!activeNoteId) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNoteId
          ? { ...n, ...fields, updatedAt: new Date().toISOString() }
          : n
      )
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (activeNoteId === id) {
        setActiveNoteId(next.length > 0 ? next[0].id : null);
      }
      return next;
    });
  };

  return (
    <div className="max-w-6xl space-y-6">
      {/* 1. Welcome Section */}
      <section className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-5 py-4 sm:px-6 sm:py-5 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--accent-primary)]">
                {getGreeting()}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" />
                {formattedDate}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Welcome to Your Study Space
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Jot down key concepts, formulas, and study reminders in your personal notes space.
            </p>
          </div>

          <div className="md:max-w-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Daily Note
            </p>
            <p className="mt-1 text-xs italic text-[var(--text-secondary)] leading-relaxed">
              &ldquo;{dailyQuote}&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* 2. Quick Notes (Full-Width Workspace) */}
      <section
        aria-label="Quick Notes"
        className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-5 sm:p-6 shadow-2xs space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-secondary)]">
              <StickyNote className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Quick Notes
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {notes.length} note{notes.length === 1 ? '' : 's'} saved locally in your browser
              </p>
            </div>
          </div>

          <button
            onClick={handleCreateNote}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Note</span>
          </button>
        </div>

        {notes.length === 0 ? (
          <div className="rounded-md border border-dashed border-[var(--border-color)] py-12 px-4 text-center">
            <StickyNote className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
              No notes yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Capture formulas, key concepts, or reminders. Notes auto-save automatically.
            </p>
            <button
              onClick={handleCreateNote}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-app)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Create First Note
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {notes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => setActiveNoteId(note.id)}
                  className={`group cursor-pointer flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-xs transition-colors ${
                    activeNoteId === note.id
                      ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-primary)] font-medium'
                      : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-app)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{note.title || 'Untitled note'}</p>
                    <p className="mt-0.5 truncate text-[11px] font-normal text-[var(--text-muted)]">
                      {note.content.trim() || 'Empty note'}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteNote(note.id);
                    }}
                    className="rounded p-1 opacity-70 hover:opacity-100 hover:text-rose-600 shrink-0"
                    aria-label={`Delete ${note.title || 'note'}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {activeNote && (
              <div className="md:col-span-8 flex flex-col gap-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-app)] p-4">
                <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2.5">
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) => updateActiveNote({ title: e.target.value })}
                    placeholder="Note title..."
                    className="w-full bg-transparent text-base font-medium text-[var(--text-primary)] focus:outline-none"
                  />
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                    Auto-saved
                  </span>
                </div>
                <textarea
                  rows={10}
                  value={activeNote.content}
                  onChange={(e) => updateActiveNote({ content: e.target.value })}
                  placeholder="Write your study notes here..."
                  className="w-full resize-y bg-transparent text-sm text-[var(--text-secondary)] leading-relaxed focus:outline-none"
                />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
