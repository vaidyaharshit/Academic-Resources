import {
  FileText,
  FileSpreadsheet,
  Presentation,
  Image as ImageIcon,
  File as FileGeneric,
} from 'lucide-react';

export function FileIcon({
  fileType,
  className = 'h-5 w-5',
}: {
  fileType: string;
  className?: string;
}) {
  const ext = fileType.toLowerCase();

  if (ext === 'pdf') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
        <FileText className={className} />
      </div>
    );
  }
  if (ext === 'doc' || ext === 'docx' || ext === 'txt') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
        <FileText className={className} />
      </div>
    );
  }
  if (ext === 'ppt' || ext === 'pptx') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
        <Presentation className={className} />
      </div>
    );
  }
  if (ext === 'xls' || ext === 'xlsx') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
        <FileSpreadsheet className={className} />
      </div>
    );
  }
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
        <ImageIcon className={className} />
      </div>
    );
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
      <FileGeneric className={className} />
    </div>
  );
}
