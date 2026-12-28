import { Folder as FolderIcon, RotateCcw, Trash2 } from 'lucide-react';
import type { TrashItem } from '../types/hub';
import { formatDate, formatFileSize } from '../lib/format';
import { FileIcon } from '../components/FileIcon';
import { FolderListSkeleton } from '../components/Skeletons';

interface TrashViewProps {
  loading: boolean;
  items: TrashItem[];
  onRestore: (item: TrashItem) => void;
  onPermanentDelete: (item: TrashItem) => void;
  onEmptyTrash: () => void;
}

export function TrashView({
  loading,
  items,
  onRestore,
  onPermanentDelete,
  onEmptyTrash,
}: TrashViewProps) {
  if (loading) return <FolderListSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Trash
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Deleted folders and documents can be restored or permanently removed.
          </p>
        </div>

        {items.length > 0 && (
          <button
            onClick={onEmptyTrash}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400 transition-colors shrink-0"
          >
            <Trash2 className="h-4 w-4" />
            Empty Trash
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
          <Trash2 className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            Trash is empty
          </h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Items moved to Trash will appear here before permanent deletion.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] divide-y divide-[var(--border-color)]">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-[var(--bg-app)]/60 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {item.item_type === 'folder' ? (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                    <FolderIcon className="h-5 w-5" />
                  </div>
                ) : (
                  <FileIcon fileType={item.metadata?.file_type || 'file'} />
                )}

                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {item.item_name}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.departments?.name ? `${item.departments.name} • ` : ''}
                    {item.item_type === 'folder'
                      ? `${item.metadata?.subfolderCount ?? 0} subfolders, ${
                          item.metadata?.fileCount ?? 0
                        } files`
                      : formatFileSize(item.metadata?.file_size || 0)}{' '}
                    • Deleted {formatDate(item.trashed_at)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onRestore(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
                <button
                  onClick={() => onPermanentDelete(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Forever
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
