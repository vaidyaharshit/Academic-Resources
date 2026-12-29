import {
  ArrowLeft,
  ChevronRight,
  Folder as FolderIcon,
  FolderPlus,
  Upload,
  Eye,
  Download,
  Star,
  Pencil,
  FolderInput,
  Trash2,
  Home,
} from 'lucide-react';
import type { AcademicFile, Folder, FolderContentsResponse } from '../types/hub';
import { formatDate, formatFileSize, isPreviewableFile } from '../lib/format';
import { hubApi } from '../lib/api';
import { FileIcon } from '../components/FileIcon';
import { ActionMenu } from '../components/ActionMenu';
import { FolderListSkeleton } from '../components/Skeletons';

interface DepartmentBrowserViewProps {
  loading: boolean;
  isAdmin: boolean;
  data: FolderContentsResponse | null;
  starredIds: Set<string>;
  onNavigateRoot: () => void;
  onNavigateFolder: (folderId: string | null) => void;
  onNavigateBack: () => void;
  onCreateFolder: () => void;
  onUploadFiles: () => void;
  onRenameFolder: (folder: Folder) => void;
  onMoveFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
  onPreviewFile: (file: AcademicFile) => void;
  onRenameFile: (file: AcademicFile) => void;
  onMoveFile: (file: AcademicFile) => void;
  onDeleteFile: (file: AcademicFile) => void;
  onToggleStar: (itemType: 'file' | 'folder', itemId: string) => void;
  onPageChange: (page: number) => void;
}

export function DepartmentBrowserView({
  loading,
  isAdmin,
  data,
  starredIds,
  onNavigateRoot,
  onNavigateFolder,
  onNavigateBack,
  onCreateFolder,
  onUploadFiles,
  onRenameFolder,
  onMoveFolder,
  onDeleteFolder,
  onPreviewFile,
  onRenameFile,
  onMoveFile,
  onDeleteFile,
  onToggleStar,
  onPageChange,
}: DepartmentBrowserViewProps) {
  if (loading || !data) {
    return <FolderListSkeleton />;
  }

  const { department, currentFolder, breadcrumbs, folders, files, pagination } = data;

  return (
    <div className="space-y-6">
      {/* Top Bar: Breadcrumbs & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap text-xs sm:text-sm text-[var(--text-secondary)]">
            <button
              onClick={onNavigateBack}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
              title="Navigate Back"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <button
              onClick={onNavigateRoot}
              className="inline-flex items-center gap-1 hover:text-[var(--accent-primary)] transition-colors"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Departments</span>
            </button>

            <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />

            <button
              onClick={() => onNavigateFolder(null)}
              className={`hover:text-[var(--accent-primary)] transition-colors truncate max-w-[180px] ${
                !currentFolder ? 'font-semibold text-[var(--text-primary)]' : ''
              }`}
            >
              {department.name}
            </button>

            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={crumb.id} className="inline-flex items-center gap-1.5 min-w-0">
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <button
                    onClick={() => onNavigateFolder(crumb.id)}
                    className={`truncate max-w-[160px] hover:text-[var(--accent-primary)] transition-colors ${
                      isLast ? 'font-semibold text-[var(--text-primary)]' : ''
                    }`}
                  >
                    {crumb.name}
                  </button>
                </span>
              );
            })}
          </div>

          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] truncate">
            {currentFolder ? currentFolder.name : department.name}
          </h1>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onCreateFolder}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <FolderPlus className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>{currentFolder ? 'New Subfolder' : 'New Folder'}</span>
            </button>

            {currentFolder && (
              <button
                onClick={onUploadFiles}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors shadow-xs"
              >
                <Upload className="h-4 w-4" />
                <span>Upload Files</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Folders Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Folders ({folders.length})
          </h2>
        </div>

        {folders.length === 0 && !currentFolder ? (
          <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
            <FolderIcon className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
            <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
              No folders in {department.name} yet
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Create folders (e.g., First Year, Semester 1, Notes, Mid Sem Papers) to organize documents.
            </p>
            {isAdmin && (
              <button
                onClick={onCreateFolder}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
              >
                <FolderPlus className="h-4 w-4" />
                Create First Folder
              </button>
            )}
          </div>
        ) : folders.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {folders.map((folder) => {
              const isStarred = starredIds.has(folder.id);
              return (
                <div
                  key={folder.id}
                  onClick={() => onNavigateFolder(folder.id)}
                  className="group cursor-pointer flex items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-3.5 hover:border-[var(--accent-primary)]/50 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                      <FolderIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                        {folder.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatDate(folder.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onToggleStar('folder', folder.id)}
                      className={`rounded-lg p-1.5 transition-colors ${
                        isStarred
                          ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                      }`}
                      title={isStarred ? 'Remove star' : 'Star folder'}
                      aria-label={isStarred ? 'Remove star' : 'Star folder'}
                    >
                      <Star className={`h-4 w-4 ${isStarred ? 'fill-current' : ''}`} />
                    </button>

                    {isAdmin && (
                      <ActionMenu
                        items={[
                          {
                            label: 'Open Folder',
                            icon: FolderIcon,
                            onClick: () => onNavigateFolder(folder.id),
                          },
                          {
                            label: 'Rename',
                            icon: Pencil,
                            onClick: () => onRenameFolder(folder),
                          },
                          {
                            label: 'Move',
                            icon: FolderInput,
                            onClick: () => onMoveFolder(folder),
                          },
                          {
                            label: 'Move to Trash',
                            icon: Trash2,
                            destructive: true,
                            onClick: () => onDeleteFolder(folder),
                          },
                        ]}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Files Section (inside any folder) */}
      {currentFolder && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Documents ({pagination.totalFiles})
            </h2>
          </div>

          {files.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
              <Upload className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
              <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                This folder is empty
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Upload PDFs, lecture notes, assignments, or images to share with students.
              </p>
              {isAdmin && (
                <button
                  onClick={onUploadFiles}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
                >
                  <Upload className="h-4 w-4" />
                  Upload Files
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--border-color)] bg-[var(--bg-app)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Uploaded</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)]">
                    {files.map((file) => {
                      const isStarred = starredIds.has(file.id);
                      const canPreview = isPreviewableFile(file.file_type);
                      return (
                        <tr
                          key={file.id}
                          className="hover:bg-[var(--bg-app)]/70 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <button
                              onClick={() => onPreviewFile(file)}
                              className="flex items-center gap-3 text-left group min-w-0"
                            >
                              <FileIcon fileType={file.file_type} />
                              <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors truncate max-w-xs lg:max-w-md">
                                {file.name}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium uppercase text-[var(--text-secondary)]">
                            {file.file_type}
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                            {formatFileSize(file.file_size)}
                          </td>
                          <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                            {formatDate(file.created_at)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {canPreview && (
                                <button
                                  onClick={() => onPreviewFile(file)}
                                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)] transition-colors"
                                  title="Preview"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => hubApi.downloadFile(file.id, file.name)}
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-primary)] transition-colors"
                                title="Download"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => onToggleStar('file', file.id)}
                                className={`rounded-lg p-1.5 transition-colors ${
                                  isStarred
                                    ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                                }`}
                                title={isStarred ? 'Remove star' : 'Star file'}
                              >
                                <Star className={`h-4 w-4 ${isStarred ? 'fill-current' : ''}`} />
                              </button>
                              {isAdmin && (
                                <ActionMenu
                                  items={[
                                    {
                                      label: canPreview ? 'Preview' : 'View Info',
                                      icon: Eye,
                                      onClick: () => onPreviewFile(file),
                                    },
                                    {
                                      label: 'Rename',
                                      icon: Pencil,
                                      onClick: () => onRenameFile(file),
                                    },
                                    {
                                      label: 'Move',
                                      icon: FolderInput,
                                      onClick: () => onMoveFile(file),
                                    },
                                    {
                                      label: 'Move to Trash',
                                      icon: Trash2,
                                      destructive: true,
                                      onClick: () => onDeleteFile(file),
                                    },
                                  ]}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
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
                          <p className="text-xs text-[var(--text-muted)]">
                            {file.file_type.toUpperCase()} • {formatFileSize(file.file_size)} •{' '}
                            {formatDate(file.created_at)}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => hubApi.downloadFile(file.id, file.name)}
                          className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                          aria-label="Download"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => onToggleStar('file', file.id)}
                          className={`rounded-lg p-1.5 ${
                            isStarred ? 'text-amber-500' : 'text-[var(--text-muted)]'
                          }`}
                          aria-label="Toggle star"
                        >
                          <Star className={`h-4 w-4 ${isStarred ? 'fill-current' : ''}`} />
                        </button>
                        {isAdmin && (
                          <ActionMenu
                            items={[
                              {
                                label: 'Preview',
                                icon: Eye,
                                onClick: () => onPreviewFile(file),
                              },
                              {
                                label: 'Rename',
                                icon: Pencil,
                                onClick: () => onRenameFile(file),
                              },
                              {
                                label: 'Move',
                                icon: FolderInput,
                                onClick: () => onMoveFile(file),
                              },
                              {
                                label: 'Move to Trash',
                                icon: Trash2,
                                destructive: true,
                                onClick: () => onDeleteFile(file),
                              },
                            ]}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-[var(--border-color)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={pagination.page <= 1}
                      onClick={() => onPageChange(pagination.page - 1)}
                      className="rounded-lg border border-[var(--border-color)] px-3 py-1 font-medium disabled:opacity-40 hover:bg-[var(--bg-subtle)]"
                    >
                      Previous
                    </button>
                    <button
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => onPageChange(pagination.page + 1)}
                      className="rounded-lg border border-[var(--border-color)] px-3 py-1 font-medium disabled:opacity-40 hover:bg-[var(--bg-subtle)]"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
