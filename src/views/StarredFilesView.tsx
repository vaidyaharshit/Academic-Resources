import { Download, Eye, Folder as FolderIcon, Star } from 'lucide-react';
import type { AcademicFile, Folder } from '../types/hub';
import { formatDate, formatFileSize } from '../lib/format';
import { hubApi } from '../lib/api';
import { FileIcon } from '../components/FileIcon';
import { FolderListSkeleton } from '../components/Skeletons';

interface StarredFilesViewProps {
  loading: boolean;
  folders: Folder[];
  files: AcademicFile[];
  onOpenFolder: (departmentId: string, folderId: string) => void;
  onPreviewFile: (file: AcademicFile) => void;
  onToggleStar: (itemType: 'file' | 'folder', itemId: string) => void;
}

export function StarredFilesView({
  loading,
  folders,
  files,
  onOpenFolder,
  onPreviewFile,
  onToggleStar,
}: StarredFilesViewProps) {
  if (loading) return <FolderListSkeleton />;

  const isEmpty = folders.length === 0 && files.length === 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Starred Files
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Important folders and documents saved on this browser for quick access.
        </p>
      </div>

      {isEmpty ? (
        <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
          <Star className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            No starred resources yet
          </h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Click the star icon on any folder or document to bookmark it here without needing an account.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {folders.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Starred Folders ({folders.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {folders.map((folder) => (
                  <div
                    key={folder.id}
                    onClick={() => onOpenFolder(folder.department_id, folder.id)}
                    className="cursor-pointer flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-3.5 hover:border-[var(--accent-primary)]/50 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                        <FolderIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {folder.name}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {folder.departments?.name}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStar('folder', folder.id);
                      }}
                      className="rounded-lg p-1.5 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                      title="Remove star"
                    >
                      <Star className="h-4 w-4 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {files.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Starred Documents ({files.length})
              </h2>
              <div className="overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] divide-y divide-[var(--border-color)]">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-3 p-3.5 hover:bg-[var(--bg-app)]/60 transition-colors"
                  >
                    <button
                      onClick={() => onPreviewFile(file)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      <FileIcon fileType={file.file_type} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {file.name}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {file.departments?.name}
                          {file.folders?.name ? ` / ${file.folders.name}` : ''} •{' '}
                          {formatFileSize(file.file_size)} • {formatDate(file.created_at)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onPreviewFile(file)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                        title="Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => hubApi.downloadFile(file.id, file.name)}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                        title="Download"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onToggleStar('file', file.id)}
                        className="rounded-lg p-1.5 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                        title="Remove star"
                      >
                        <Star className="h-4 w-4 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
