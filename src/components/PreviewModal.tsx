import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, X, ExternalLink, FileText } from 'lucide-react';
import type { AcademicFile } from '../types/hub';
import { hubApi } from '../lib/api';
import { formatFileSize, isImageFile, isPdfFile } from '../lib/format';

interface PreviewModalProps {
  file: AcademicFile | null;
  onClose: () => void;
}

export function PreviewModal({ file, onClose }: PreviewModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    hubApi
      .getFilePreview(file.id)
      .then((res) => {
        if (!cancelled) setPreviewUrl(res.url);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load preview.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  const ext = file?.file_type.toLowerCase() || '';
  const canRenderPdf = isPdfFile(ext);
  const canRenderImage = isImageFile(ext);

  return (
    <AnimatePresence>
      {file && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h3 className="truncate text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                  {file.name}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {file.file_type.toUpperCase()} • {formatFileSize(file.file_size)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Tab
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => hubApi.downloadFile(file.id, file.name)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
                  aria-label="Close preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto bg-[var(--bg-app)] flex items-center justify-center p-3 sm:p-4">
              {loading ? (
                <div className="text-center space-y-2">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent-primary)] border-t-transparent" />
                  <p className="text-sm text-[var(--text-muted)]">Loading preview...</p>
                </div>
              ) : error ? (
                <div className="text-center max-w-sm space-y-3">
                  <p className="text-sm text-rose-600">{error}</p>
                  <button
                    type="button"
                    onClick={() => hubApi.downloadFile(file.id, file.name)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white"
                  >
                    <Download className="h-4 w-4" />
                    Download File
                  </button>
                </div>
              ) : canRenderImage && previewUrl ? (
                <img
                  src={previewUrl}
                  alt={file.name}
                  className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
                />
              ) : canRenderPdf && previewUrl ? (
                <iframe
                  src={`${previewUrl}#toolbar=1&navpanes=0`}
                  title={file.name}
                  className="h-full w-full rounded-lg border border-[var(--border-color)] bg-white"
                />
              ) : (
                <div className="text-center max-w-md space-y-3 p-6 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <FileText className="h-6 w-6" />
                  </div>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                    Direct preview is available for PDF and image files
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Download <strong>{file.name}</strong> to open it on your device.
                  </p>
                  <button
                    type="button"
                    onClick={() => hubApi.downloadFile(file.id, file.name)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    Download ({formatFileSize(file.file_size)})
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
