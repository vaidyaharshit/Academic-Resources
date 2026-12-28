import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud, X, File as FileIconLucide, Trash2 } from 'lucide-react';
import { hubApi } from '../lib/api';
import {
  ACCEPTED_FILE_EXTENSIONS,
  ALLOWED_EXTENSIONS_LIST,
  formatFileSize,
} from '../lib/format';
import { useToast } from './ToastProvider';

interface UploadModalProps {
  open: boolean;
  folderId: string | null;
  folderName: string;
  onClose: () => void;
  onUploaded: () => void;
}

export function UploadModal({
  open,
  folderId,
  folderName,
  onClose,
  onUploaded,
}: UploadModalProps) {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid: File[] = [];
    for (const f of Array.from(incoming)) {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      if (!ALLOWED_EXTENSIONS_LIST.includes(ext)) {
        showToast(`Unsupported format: ${f.name}`, 'error');
        continue;
      }
      if (f.size > 50 * 1024 * 1024) {
        showToast(`${f.name} exceeds the 50 MB limit.`, 'error');
        continue;
      }
      valid.push(f);
    }
    setSelectedFiles((prev) => [...prev, ...valid].slice(0, 10));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const handleUpload = async () => {
    if (!folderId || selectedFiles.length === 0) return;
    setUploading(true);
    setProgress(0);
    try {
      const res = await hubApi.uploadFilesWithProgress(folderId, selectedFiles, setProgress);
      if (res.uploaded.length > 0) {
        showToast(
          `Uploaded ${res.uploaded.length} file${res.uploaded.length > 1 ? 's' : ''} to ${folderName}.`,
          'success'
        );
      }
      if (res.errors.length > 0) {
        showToast(`${res.errors.length} file(s) failed: ${res.errors[0].reason}`, 'error');
      }
      setSelectedFiles([]);
      onUploaded();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleClose = () => {
    if (uploading) return;
    setSelectedFiles([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-lg rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Upload Files
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Destination: <span className="font-medium text-[var(--text-secondary)]">{folderName}</span>
                </p>
              </div>
              <button
                onClick={handleClose}
                disabled={uploading}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`mt-4 cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                dragging
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-color)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--bg-app)]'
              }`}
            >
              <UploadCloud className="mx-auto h-9 w-9 text-[var(--accent-primary)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                Click to select files or drag and drop here
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, JPG, PNG, WEBP (max 50 MB each, up to 10 files)
              </p>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPTED_FILE_EXTENSIONS}
                onChange={(e) => addFiles(e.target.files)}
                className="hidden"
              />
            </div>

            {/* Selected Files List */}
            {selectedFiles.length > 0 && (
              <div className="mt-4 max-h-48 space-y-2 overflow-y-auto pr-1">
                {selectedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileIconLucide className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                    {!uploading && (
                      <button
                        onClick={() =>
                          setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-[var(--text-muted)] hover:text-rose-600"
                        aria-label={`Remove ${file.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Progress Bar */}
            {uploading && (
              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span>Uploading to repository...</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full bg-[var(--accent-primary)] transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                disabled={uploading}
                className="rounded-lg border border-[var(--border-color)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={uploading || selectedFiles.length === 0}
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
              >
                {uploading
                  ? 'Uploading...'
                  : `Upload ${selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}`}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
