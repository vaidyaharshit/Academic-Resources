import { Clock, Download, Eye, Star } from 'lucide-react';
import type { AcademicFile } from '../types/hub';
import { formatDate, formatFileSize } from '../lib/format';
import { hubApi } from '../lib/api';
import { FileIcon } from '../components/FileIcon';
import { FolderListSkeleton } from '../components/Skeletons';

interface RecentFilesViewProps {
  loading: boolean;
  files: AcademicFile[];
  starredIds: Set<string>;
  onPreviewFile: (file: AcademicFile) => void;
  onOpenFolder: (departmentId: string, folderId: string) => void;
  onToggleStar: (itemType: 'file' | 'folder', itemId: string) => void;
}

export function RecentFilesView({
  loading,
  files,
  starredIds,
  onPreviewFile,
  onOpenFolder,
  onToggleStar,
}: RecentFilesViewProps) {
  if (loading) return <FolderListSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Recent Files
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Recently uploaded and accessed study materials across all departments.
        </p>
      </div>

      {files.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
          <Clock className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            No recent files yet
          </h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Uploaded and viewed academic documents will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-color)] bg-[var(--bg-app)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {files.map((file) => {
                  const isStarred = starredIds.has(file.id);
                  return (
                    <tr key={file.id} className="hover:bg-[var(--bg-app)]/70 transition-colors">
                      <td className="px-4 py-3">
                        <button
                          onClick={() => onPreviewFile(file)}
                          className="flex items-center gap-3 text-left group"
                        >
                          <FileIcon fileType={file.file_type} />
                          <div>
                            <span className="block font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] truncate max-w-xs">
                              {file.name}
                            </span>
                            <span className="block text-xs text-[var(--text-muted)]">
                              {formatFileSize(file.file_size)}
                            </span>
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium uppercase text-[var(--text-secondary)]">
                        {file.file_type}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <button
                          onClick={() => onOpenFolder(file.department_id, file.folder_id)}
                          className="text-[var(--accent-primary)] hover:underline"
                        >
                          {file.departments?.name}
                          {file.folders?.name ? ` / ${file.folders.name}` : ''}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        {formatDate(file.last_accessed_at || file.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onPreviewFile(file)}
                            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => hubApi.downloadFile(file.id, file.name)}
                            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)]"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onToggleStar('file', file.id)}
                            className={`rounded-lg p-1.5 ${
                              isStarred ? 'text-amber-500' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                            }`}
                            title={isStarred ? 'Remove star' : 'Star file'}
                          >
                            <Star className={`h-4 w-4 ${isStarred ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-[var(--border-color)] md:hidden">
            {files.map((file) => {
              const isStarred = starredIds.has(file.id);
              return (
                <div key={file.id} className="p-3.5 flex items-center justify-between gap-3">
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
                        {file.folders?.name} • {formatDate(file.created_at)}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => hubApi.downloadFile(file.id, file.name)}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)]"
                      aria-label="Download"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onToggleStar('file', file.id)}
                      className={`rounded-lg p-1.5 ${
                        isStarred ? 'text-amber-500' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${isStarred ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
