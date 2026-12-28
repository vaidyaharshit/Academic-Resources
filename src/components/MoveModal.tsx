import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Folder as FolderIcon, X, ChevronRight } from 'lucide-react';
import { hubApi } from '../lib/api';
import type { Folder } from '../types/hub';

interface MoveModalProps {
  open: boolean;
  itemType: 'file' | 'folder';
  itemId: string;
  itemName: string;
  departmentId: string;
  currentParentId: string | null;
  loading?: boolean;
  onClose: () => void;
  onMove: (targetFolderId: string | null) => void;
}

export function MoveModal({
  open,
  itemType,
  itemId,
  itemName,
  departmentId,
  currentParentId,
  loading = false,
  onClose,
  onMove,
}: MoveModalProps) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [fetching, setFetching] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !departmentId) return;
    setFetching(true);
    setSelectedFolderId(currentParentId);
    hubApi
      .getFolderTree(departmentId)
      .then((res) => setFolders(res.folders))
      .catch(() => setFolders([]))
      .finally(() => setFetching(false));
  }, [open, departmentId, currentParentId]);

  // Compute excluded IDs (cannot move a folder into itself or its descendants)
  const excludedIds = new Set<string>();
  if (itemType === 'folder') {
    excludedIds.add(itemId);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parent_folder_id && excludedIds.has(f.parent_folder_id) && !excludedIds.has(f.id)) {
          excludedIds.add(f.id);
          added = true;
        }
      }
    }
  }

  // Build flat indented list for clean selection
  const buildTreeRows = (parentId: string | null = null, depth = 0): { folder: Folder; depth: number }[] => {
    const children = folders.filter((f) => f.parent_folder_id === parentId);
    const rows: { folder: Folder; depth: number }[] = [];
    for (const child of children) {
      if (!excludedIds.has(child.id)) {
        rows.push({ folder: child, depth });
        rows.push(...buildTreeRows(child.id, depth + 1));
      }
    }
    return rows;
  };

  const treeRows = buildTreeRows(null, 0);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-md rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Move {itemType === 'folder' ? 'Folder' : 'Document'}
                </h3>
                <p className="truncate text-xs text-[var(--text-muted)]">{itemName}</p>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-64 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-2 space-y-1">
              {itemType === 'folder' && (
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(null)}
                  className={`w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    selectedFolderId === null
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <FolderIcon className="h-4 w-4 shrink-0" />
                  <span>Department Root</span>
                </button>
              )}

              {fetching ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  Loading folders...
                </p>
              ) : treeRows.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No available destination folders.
                </p>
              ) : (
                treeRows.map(({ folder, depth }) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    style={{ paddingLeft: `${12 + depth * 16}px` }}
                    className={`w-full flex items-center gap-2 rounded-lg py-2 pr-3 text-left text-sm transition-colors ${
                      selectedFolderId === folder.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-medium'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {depth > 0 && <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />}
                    <FolderIcon className="h-4 w-4 text-amber-500 shrink-0" />
                    <span className="truncate">{folder.name}</span>
                  </button>
                ))
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-lg border border-[var(--border-color)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onMove(selectedFolderId)}
                disabled={
                  loading ||
                  (itemType === 'file' && !selectedFolderId) ||
                  selectedFolderId === currentParentId
                }
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
              >
                {loading ? 'Moving...' : 'Move Here'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
