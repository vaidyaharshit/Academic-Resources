import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { hubApi, setSessionContributionKey } from './lib/api';
import type {
  AcademicFile,
  Department,
  Folder,
  FolderContentsResponse,
  NavView,
  TrashItem,
} from './types/hub';
import { ToastProvider, useToast } from './components/ToastProvider';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FolderModal } from './components/FolderModal';
import { UploadModal } from './components/UploadModal';
import { MoveModal } from './components/MoveModal';
import { DashboardView } from './views/DashboardView';
import { DepartmentsView } from './views/DepartmentsView';
import { DepartmentBrowserView } from './views/DepartmentBrowserView';
import { RecentFilesView } from './views/RecentFilesView';
import { StarredFilesView } from './views/StarredFilesView';
import { TrashView } from './views/TrashView';

const PreviewModal = lazy(() =>
  import('./components/PreviewModal').then((m) => ({ default: m.PreviewModal }))
);

function HubAppContent() {
  const { showToast } = useToast();

  // Theme
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('arh_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('arh_theme', theme);
  }, [theme]);

  // Navigation & Setup State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [supabaseReady, setSupabaseReady] = useState<boolean | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isContributorUnlocked, setIsContributorUnlocked] = useState(false);
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [keyInput, setKeyInput] = useState('');

  // Departments State
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);

  // Department / Folder Browser State
  const [activeDepartmentId, setActiveDepartmentId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [browserPage, setBrowserPage] = useState(1);
  const [browserLoading, setBrowserLoading] = useState(false);
  const [folderContents, setFolderContents] = useState<FolderContentsResponse | null>(null);

  // Recent / Starred / Trash State
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentFiles, setRecentFiles] = useState<AcademicFile[]>([]);
  const [starredLoading, setStarredLoading] = useState(false);
  const [starredFolders, setStarredFolders] = useState<Folder[]>([]);
  const [starredFiles, setStarredFiles] = useState<AcademicFile[]>([]);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [trashLoading, setTrashLoading] = useState(false);
  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);

  // Modals State
  const [previewFile, setPreviewFile] = useState<AcademicFile | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    mode: 'create-folder' | 'rename-folder' | 'rename-file' | 'create-department';
    targetId?: string;
    initialName?: string;
  }>({ open: false, mode: 'create-folder' });
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const [moveModal, setMoveModal] = useState<{
    open: boolean;
    itemType: 'file' | 'folder';
    itemId: string;
    itemName: string;
    departmentId: string;
    currentParentId: string | null;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Data Fetchers
  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const data = await hubApi.getDashboard();
      setDepartments(data.departments);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'SUPABASE_NOT_CONFIGURED') {
        setSupabaseReady(false);
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to load dashboard.', 'error');
      }
    } finally {
      setDashboardLoading(false);
    }
  }, [showToast]);

  const loadFolderContents = useCallback(
    async (deptId: string, folderId: string | null, page = 1) => {
      setBrowserLoading(true);
      try {
        const res = await hubApi.getDepartmentContents(deptId, folderId, page, 50);
        setFolderContents(res);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load folder.', 'error');
      } finally {
        setBrowserLoading(false);
      }
    },
    [showToast]
  );

  const loadRecent = useCallback(async () => {
    setRecentLoading(true);
    try {
      const res = await hubApi.getRecentFiles(30);
      setRecentFiles(res.files);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load recent files.', 'error');
    } finally {
      setRecentLoading(false);
    }
  }, [showToast]);

  const loadStarred = useCallback(async () => {
    setStarredLoading(true);
    try {
      const res = await hubApi.getStarred();
      setStarredFolders(res.folders);
      setStarredFiles(res.files);
      setStarredIds(new Set(res.starredIds));
    } catch {
      // silent on initial background load
    } finally {
      setStarredLoading(false);
    }
  }, []);

  const loadTrash = useCallback(async () => {
    setTrashLoading(true);
    try {
      const res = await hubApi.getTrash();
      setTrashItems(res.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load Trash.', 'error');
    } finally {
      setTrashLoading(false);
    }
  }, [showToast]);

  // Initial Load (always starts locked; never restores unlock state from localStorage)
  useEffect(() => {
    setSessionContributionKey(null);
    setIsContributorUnlocked(false);
    try {
      localStorage.removeItem('arh_contribution_key');
    } catch {
      // ignore
    }

    hubApi
      .getHealth()
      .then((h) => {
        setApiError(h.dbError ? `Database error: ${h.dbError}` : null);
        setSupabaseReady(h.supabaseConfigured);
        if (h.supabaseConfigured) {
          loadDashboard();
          loadRecent();
          loadStarred();
          loadTrash();
        } else {
          setDashboardLoading(false);
        }
      })
      .catch((err) => {
        setApiError(
          err instanceof Error
            ? err.message
            : 'Unable to reach backend API (/api/health).'
        );
        setDashboardLoading(false);
      });
  }, [loadDashboard, loadRecent, loadStarred, loadTrash]);

  // Reload active view when view or folder changes
  useEffect(() => {
    if (!supabaseReady) return;
    if (activeView === 'department' && activeDepartmentId) {
      loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
    } else if (activeView === 'recent') {
      loadRecent();
    } else if (activeView === 'starred') {
      loadStarred();
    } else if (activeView === 'trash') {
      loadTrash();
    } else if (activeView === 'dashboard') {
      loadDashboard();
      loadRecent();
    } else if (activeView === 'departments') {
      loadDashboard();
    }
  }, [
    supabaseReady,
    activeView,
    activeDepartmentId,
    activeFolderId,
    browserPage,
    loadFolderContents,
    loadRecent,
    loadStarred,
    loadTrash,
    loadDashboard,
  ]);

  // Navigation Handlers
  const handleOpenDepartment = (dept: Department) => {
    setActiveDepartmentId(dept.id);
    setActiveFolderId(null);
    setBrowserPage(1);
    setActiveView('department');
  };

  const handleOpenFolder = (departmentId: string, folderId: string | null) => {
    setActiveDepartmentId(departmentId);
    setActiveFolderId(folderId);
    setBrowserPage(1);
    setActiveView('department');
  };

  const handleNavigateBack = () => {
    if (!folderContents) {
      setActiveView('departments');
      return;
    }
    if (folderContents.currentFolder) {
      setActiveFolderId(folderContents.currentFolder.parent_folder_id);
      setBrowserPage(1);
    } else {
      setActiveView('departments');
    }
  };

  // Actions
  const handleToggleStar = async (itemType: 'file' | 'folder', itemId: string) => {
    try {
      const res = await hubApi.toggleStar(itemType, itemId);
      setStarredIds((prev) => {
        const next = new Set(prev);
        if (res.starred) next.add(itemId);
        else next.delete(itemId);
        return next;
      });
      if (activeView === 'starred') loadStarred();
      showToast(res.starred ? 'Added to Starred Files.' : 'Removed from Starred Files.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update star.', 'error');
    }
  };

  const handleFolderModalSubmit = async (payload: {
    name: string;
    icon?: string;
    description?: string;
  }) => {
    setModalSubmitting(true);
    try {
      if (folderModal.mode === 'create-department') {
        await hubApi.createDepartment({
          name: payload.name,
          icon: payload.icon || 'folder',
          description: payload.description,
        });
        showToast(`Created department "${payload.name}".`, 'success');
        loadDashboard();
      } else if (folderModal.mode === 'create-folder' && activeDepartmentId) {
        await hubApi.createFolder({
          name: payload.name,
          departmentId: activeDepartmentId,
          parentFolderId: activeFolderId,
        });
        showToast(`Created folder "${payload.name}".`, 'success');
        loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
        loadDashboard();
      } else if (folderModal.mode === 'rename-folder' && folderModal.targetId) {
        await hubApi.updateFolder(folderModal.targetId, { name: payload.name });
        showToast('Folder renamed.', 'success');
        if (activeDepartmentId) loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
      } else if (folderModal.mode === 'rename-file' && folderModal.targetId) {
        await hubApi.updateFile(folderModal.targetId, { name: payload.name });
        showToast('Document renamed.', 'success');
        if (activeDepartmentId) loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
      }
      setFolderModal({ open: false, mode: 'create-folder' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Operation failed.', 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleMoveSubmit = async (targetFolderId: string | null) => {
    if (!moveModal) return;
    setModalSubmitting(true);
    try {
      if (moveModal.itemType === 'folder') {
        await hubApi.updateFolder(moveModal.itemId, {
          parentFolderId: targetFolderId,
          departmentId: moveModal.departmentId,
        });
        showToast(`Moved folder "${moveModal.itemName}".`, 'success');
      } else if (targetFolderId) {
        await hubApi.updateFile(moveModal.itemId, { folderId: targetFolderId });
        showToast(`Moved "${moveModal.itemName}".`, 'success');
      }
      setMoveModal(null);
      if (activeDepartmentId) loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Move failed.', 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const requestDeleteDepartment = (dept: Department) => {
    setConfirmState({
      open: true,
      title: `Delete "${dept.name}"?`,
      description: `This will permanently delete "${dept.name}" along with ${
        dept.folder_count ?? 0
      } folder(s) and ${dept.file_count ?? 0} document(s). This action cannot be undone.`,
      confirmLabel: 'Delete Department',
      destructive: true,
      onConfirm: async () => {
        await hubApi.deleteDepartment(dept.id);
        showToast(`Deleted "${dept.name}".`, 'success');
        loadDashboard();
        loadTrash();
      },
    });
  };

  const requestDeleteFolder = (folder: Folder) => {
    setConfirmState({
      open: true,
      title: `Move "${folder.name}" to Trash?`,
      description:
        'This folder and all of its nested subfolders and documents will be moved to Trash. You can restore them later from the Trash section.',
      confirmLabel: 'Move to Trash',
      destructive: true,
      onConfirm: async () => {
        const res = await hubApi.deleteFolder(folder.id);
        showToast(
          `Moved "${folder.name}" (${res.trashedSubfolders} subfolders, ${res.trashedFiles} files) to Trash.`,
          'success'
        );
        if (activeDepartmentId) loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
        loadTrash();
        loadDashboard();
      },
    });
  };

  const requestDeleteFile = (file: AcademicFile) => {
    setConfirmState({
      open: true,
      title: `Move "${file.name}" to Trash?`,
      description:
        'This document will be moved to Trash. You can restore or permanently delete it later.',
      confirmLabel: 'Move to Trash',
      destructive: true,
      onConfirm: async () => {
        await hubApi.deleteFile(file.id);
        showToast(`Moved "${file.name}" to Trash.`, 'success');
        if (activeDepartmentId) loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
        loadTrash();
        loadDashboard();
      },
    });
  };

  const handleRestoreTrash = async (item: TrashItem) => {
    try {
      await hubApi.restoreTrashItem(item.id);
      showToast(`Restored "${item.item_name}".`, 'success');
      loadTrash();
      loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
    }
  };

  const requestPermanentDelete = (item: TrashItem) => {
    setConfirmState({
      open: true,
      title: `Permanently delete "${item.item_name}"?`,
      description:
        'This action cannot be undone. The item and all its stored files will be permanently removed.',
      confirmLabel: 'Delete Forever',
      destructive: true,
      onConfirm: async () => {
        await hubApi.permanentlyDeleteTrashItem(item.id);
        showToast(`Permanently deleted "${item.item_name}".`, 'success');
        loadTrash();
      },
    });
  };

  const requestEmptyTrash = () => {
    setConfirmState({
      open: true,
      title: 'Empty Trash?',
      description:
        'All folders and documents in Trash will be permanently deleted from the database and storage. This cannot be undone.',
      confirmLabel: 'Empty Trash',
      destructive: true,
      onConfirm: async () => {
        await hubApi.emptyTrash();
        showToast('Trash emptied.', 'success');
        loadTrash();
      },
    });
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onNavigate={(view) => setActiveView(view)}
        onOpenDepartment={handleOpenDepartment}
        onOpenFolder={handleOpenFolder}
        onPreviewFile={setPreviewFile}
      />

      <div className="flex w-full flex-1">
        <Sidebar
          activeView={activeView}
          onNavigate={(view) => setActiveView(view)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          trashCount={trashItems.length}
        />

        <main className="flex-1 min-w-0 px-4 py-5 sm:px-7 sm:py-6 lg:px-8">
          {apiError && (
            <div className="mb-6 rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <div>
                  <p className="font-semibold">Backend Connection Error</p>
                  <p className="mt-1 text-xs leading-relaxed">{apiError}</p>
                </div>
              </div>
            </div>
          )}

          {supabaseReady === false && (
            <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-semibold">Supabase Backend Configuration Required</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    The backend API is running, but <code>SUPABASE_URL</code> or{' '}
                    <code>SUPABASE_SERVICE_ROLE_KEY</code> is missing. Set them in your{' '}
                    <strong>Vercel Project Settings → Environment Variables</strong> (or local{' '}
                    <code>.env</code>) and redeploy.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Persistent Contributor Access Key Banner */}
          <div
            className={`mb-6 rounded-xl border p-4 text-sm transition-colors ${
              isContributorUnlocked
                ? 'border-emerald-200 bg-emerald-50/70 text-slate-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-slate-200'
                : 'border-blue-200 bg-blue-50/70 text-slate-800 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-slate-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {isContributorUnlocked ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <KeyRound className="h-5 w-5 shrink-0 mt-0.5 text-[var(--accent-primary)]" />
                )}
                <div>
                  <p className="font-semibold">
                    {isContributorUnlocked
                      ? 'Contributor Access Unlocked'
                      : 'Contributor Access Key Enabled'}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {isContributorUnlocked
                      ? 'Protected operations (uploading files, creating folders, and managing items) are unlocked for this session.'
                      : 'Browsing and downloading are public. Enter the contributor key to upload, create folders, or manage items.'}
                  </p>
                </div>
              </div>

              {isContributorUnlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    setSessionContributionKey(null);
                    setIsContributorUnlocked(false);
                    showToast('Contributor access locked.', 'info');
                  }}
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
                >
                  Lock Access
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!keyInput.trim() || verifyingKey) return;
                    setVerifyingKey(true);
                    try {
                      await hubApi.verifyContributionKey(keyInput);
                      setIsContributorUnlocked(true);
                      setKeyInput('');
                      showToast('Contributor access unlocked for this session.', 'success');
                    } catch (err) {
                      setSessionContributionKey(null);
                      setIsContributorUnlocked(false);
                      showToast(
                        err instanceof Error ? err.message : 'Invalid contributor access key.',
                        'error'
                      );
                    } finally {
                      setVerifyingKey(false);
                    }
                  }}
                  className="flex items-center gap-2 shrink-0"
                >
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Enter access key"
                    disabled={verifyingKey}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={verifyingKey || !keyInput.trim()}
                    className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
                  >
                    {verifyingKey ? 'Verifying...' : 'Unlock'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {activeView === 'dashboard' && <DashboardView />}

          {activeView === 'departments' && (
            <DepartmentsView
              loading={dashboardLoading}
              departments={departments}
              onOpenDepartment={handleOpenDepartment}
              onCreateDepartment={() =>
                setFolderModal({ open: true, mode: 'create-department', initialName: '' })
              }
              onDeleteDepartment={requestDeleteDepartment}
            />
          )}

          {activeView === 'department' && (
            <DepartmentBrowserView
              loading={browserLoading}
              data={folderContents}
              starredIds={starredIds}
              onNavigateRoot={() => setActiveView('departments')}
              onNavigateFolder={(fId) => {
                setActiveFolderId(fId);
                setBrowserPage(1);
              }}
              onNavigateBack={handleNavigateBack}
              onCreateFolder={() =>
                setFolderModal({ open: true, mode: 'create-folder', initialName: '' })
              }
              onUploadFiles={() => setUploadOpen(true)}
              onRenameFolder={(folder) =>
                setFolderModal({
                  open: true,
                  mode: 'rename-folder',
                  targetId: folder.id,
                  initialName: folder.name,
                })
              }
              onMoveFolder={(folder) =>
                setMoveModal({
                  open: true,
                  itemType: 'folder',
                  itemId: folder.id,
                  itemName: folder.name,
                  departmentId: folder.department_id,
                  currentParentId: folder.parent_folder_id,
                })
              }
              onDeleteFolder={requestDeleteFolder}
              onPreviewFile={setPreviewFile}
              onRenameFile={(file) =>
                setFolderModal({
                  open: true,
                  mode: 'rename-file',
                  targetId: file.id,
                  initialName: file.name,
                })
              }
              onMoveFile={(file) =>
                setMoveModal({
                  open: true,
                  itemType: 'file',
                  itemId: file.id,
                  itemName: file.name,
                  departmentId: file.department_id,
                  currentParentId: file.folder_id,
                })
              }
              onDeleteFile={requestDeleteFile}
              onToggleStar={handleToggleStar}
              onPageChange={setBrowserPage}
            />
          )}

          {activeView === 'recent' && (
            <RecentFilesView
              loading={recentLoading}
              files={recentFiles}
              starredIds={starredIds}
              onPreviewFile={setPreviewFile}
              onOpenFolder={handleOpenFolder}
              onToggleStar={handleToggleStar}
            />
          )}

          {activeView === 'starred' && (
            <StarredFilesView
              loading={starredLoading}
              folders={starredFolders}
              files={starredFiles}
              onOpenFolder={handleOpenFolder}
              onPreviewFile={setPreviewFile}
              onToggleStar={handleToggleStar}
            />
          )}

          {activeView === 'trash' && (
            <TrashView
              loading={trashLoading}
              items={trashItems}
              onRestore={handleRestoreTrash}
              onPermanentDelete={requestPermanentDelete}
              onEmptyTrash={requestEmptyTrash}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <Suspense fallback={null}>
        <PreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      </Suspense>

      <UploadModal
        open={uploadOpen}
        folderId={activeFolderId}
        folderName={folderContents?.currentFolder?.name || 'Folder'}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => {
          if (activeDepartmentId) loadFolderContents(activeDepartmentId, activeFolderId, browserPage);
          loadDashboard();
        }}
      />

      <FolderModal
        open={folderModal.open}
        mode={folderModal.mode}
        initialName={folderModal.initialName}
        loading={modalSubmitting}
        onClose={() => setFolderModal({ open: false, mode: 'create-folder' })}
        onSubmit={handleFolderModalSubmit}
      />

      {moveModal && (
        <MoveModal
          open={moveModal.open}
          itemType={moveModal.itemType}
          itemId={moveModal.itemId}
          itemName={moveModal.itemName}
          departmentId={moveModal.departmentId}
          currentParentId={moveModal.currentParentId}
          loading={modalSubmitting}
          onClose={() => setMoveModal(null)}
          onMove={handleMoveSubmit}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          destructive={confirmState.destructive}
          loading={confirmLoading}
          onConfirm={executeConfirm}
          onCancel={() => !confirmLoading && setConfirmState(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <HubAppContent />
    </ToastProvider>
  );
}
