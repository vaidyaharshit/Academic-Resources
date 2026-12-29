import type {
  AcademicFile,
  DashboardStats,
  Department,
  Folder,
  FolderContentsResponse,
  SearchResults,
  TrashItem,
} from '../types/hub';

const API_BASE = '/api';

// In-memory only: never persisted across page reloads, tabs, or browser restarts
let sessionContributionKey: string | null = null;

// Clear any obsolete persisted key from previous versions
try {
  localStorage.removeItem('arh_contribution_key');
} catch {
  // ignore storage errors
}

export function setSessionContributionKey(key: string | null): void {
  sessionContributionKey = key ? key.trim() : null;
}

export function getBrowserToken(): string {
  const key = 'arh_browser_token';
  let token = localStorage.getItem(key);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(key, token);
  }
  return token;
}

function getWriteHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'AcademicResourceHub',
    ...extra,
  };
  if (sessionContributionKey) {
    headers['X-Hub-Token'] = sessionContributionKey;
  }
  return headers;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const hubApi = {
  getHealth: () =>
    request<{
      ok: boolean;
      supabaseConfigured: boolean;
      dbConnected?: boolean;
      dbError?: string | null;
      bucket: string;
      requiresContributionKey: boolean;
    }>('/health'),

  verifyContributionKey: async (key: string): Promise<boolean> => {
    const trimmed = key.trim();
    const res = await fetch(`${API_BASE}/auth/verify-key`, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'AcademicResourceHub',
        'X-Hub-Token': trimmed,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Invalid contributor access key.');
    }
    setSessionContributionKey(trimmed);
    return true;
  },

  getDashboard: () =>
    request<{ stats: DashboardStats; departments: Department[] }>('/dashboard'),

  createDepartment: (payload: { name: string; icon: string; description?: string }) =>
    request<Department>('/departments', {
      method: 'POST',
      headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }),

  deleteDepartment: (departmentId: string) =>
    request<{ message: string; deletedFolders: number; deletedFiles: number }>(
      `/departments/${departmentId}`,
      {
        method: 'DELETE',
        headers: getWriteHeaders(),
      }
    ),

  getDepartmentContents: (departmentId: string, folderId?: string | null, page = 1, limit = 50) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (folderId) params.set('folderId', folderId);
    return request<FolderContentsResponse>(
      `/departments/${departmentId}/contents?${params.toString()}`
    );
  },

  getFolderTree: (departmentId?: string) => {
    const q = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : '';
    return request<{ folders: Folder[] }>(`/folders/tree${q}`);
  },

  createFolder: (payload: {
    name: string;
    departmentId: string;
    parentFolderId?: string | null;
  }) =>
    request<Folder>('/folders', {
      method: 'POST',
      headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }),

  updateFolder: (
    folderId: string,
    payload: { name?: string; parentFolderId?: string | null; departmentId?: string }
  ) =>
    request<Folder>(`/folders/${folderId}`, {
      method: 'PATCH',
      headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }),

  deleteFolder: (folderId: string) =>
    request<{ message: string; trashedSubfolders: number; trashedFiles: number }>(
      `/folders/${folderId}`,
      {
        method: 'DELETE',
        headers: getWriteHeaders(),
      }
    ),

  uploadFilesWithProgress: async (
    folderId: string,
    files: File[],
    onProgress: (percent: number) => void
  ): Promise<{ uploaded: AcademicFile[]; errors: { fileName: string; reason: string }[] }> => {
    const SERVERLESS_LIMIT = 4 * 1024 * 1024; // 4 MB safe threshold for Vercel Serverless
    const smallFiles = files.filter((f) => f.size <= SERVERLESS_LIMIT);
    const largeFiles = files.filter((f) => f.size > SERVERLESS_LIMIT);

    const uploaded: AcademicFile[] = [];
    const errors: { fileName: string; reason: string }[] = [];

    if (smallFiles.length > 0) {
      const smallResult = await new Promise<{
        uploaded: AcademicFile[];
        errors: { fileName: string; reason: string }[];
      }>((resolve, reject) => {
        const formData = new FormData();
        formData.append('folderId', folderId);
        for (const file of smallFiles) {
          formData.append('files', file);
        }

        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API_BASE}/files/upload`);

        const headers = getWriteHeaders();
        Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && largeFiles.length === 0) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        };

        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
            }
          } catch {
            reject(new Error('Invalid server response during upload.'));
          }
        };

        xhr.onerror = () => reject(new Error('Network error while uploading files.'));
        xhr.send(formData);
      });

      uploaded.push(...(smallResult.uploaded || []));
      errors.push(...(smallResult.errors || []));
    }

    for (let i = 0; i < largeFiles.length; i++) {
      const file = largeFiles[i];
      try {
        const prep = await request<{
          signedUrl: string;
          storagePath: string;
          cleanName: string;
        }>('/files/upload-url', {
          method: 'POST',
          headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            folderId,
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            fileSize: file.size,
          }),
        });

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', prep.signedUrl);
          xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const filePct = event.loaded / event.total;
              const overall = Math.round(((i + filePct) / largeFiles.length) * 100);
              onProgress(overall);
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(`Storage upload failed (${xhr.status})`));
          };
          xhr.onerror = () => reject(new Error('Network error uploading large file.'));
          xhr.send(file);
        });

        const done = await request<{ file: AcademicFile }>('/files/upload-complete', {
          method: 'POST',
          headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            folderId,
            storagePath: prep.storagePath,
            fileName: prep.cleanName,
            mimeType: file.type || 'application/octet-stream',
            fileSize: file.size,
          }),
        });
        uploaded.push(done.file);
      } catch (err) {
        errors.push({
          fileName: file.name,
          reason: err instanceof Error ? err.message : 'Large file upload failed.',
        });
      }
    }

    onProgress(100);
    return { uploaded, errors };
  },

  getFilePreview: (fileId: string) =>
    request<{ url: string; file: AcademicFile }>(`/files/${fileId}/preview`),

  getFileDownloadUrl: (fileId: string) => `${API_BASE}/files/${fileId}/download`,

  updateFile: (fileId: string, payload: { name?: string; folderId?: string }) =>
    request<AcademicFile>(`/files/${fileId}`, {
      method: 'PATCH',
      headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }),

  deleteFile: (fileId: string) =>
    request<{ message: string }>(`/files/${fileId}`, {
      method: 'DELETE',
      headers: getWriteHeaders(),
    }),

  getRecentFiles: (limit = 30) =>
    request<{ files: AcademicFile[] }>(`/files/recent?limit=${limit}`),

  search: (query: string) =>
    request<SearchResults>(`/search?q=${encodeURIComponent(query)}`),

  getStarred: () =>
    request<{ files: AcademicFile[]; folders: Folder[]; starredIds: string[] }>(
      `/starred?browserToken=${encodeURIComponent(getBrowserToken())}`
    ),

  toggleStar: (itemType: 'file' | 'folder', itemId: string) =>
    request<{ starred: boolean }>('/starred/toggle', {
      method: 'POST',
      headers: getWriteHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        browserToken: getBrowserToken(),
        itemType,
        itemId,
      }),
    }),

  getTrash: () => request<{ items: TrashItem[] }>('/trash'),

  restoreTrashItem: (trashId: string) =>
    request<{ message: string }>(`/trash/${trashId}/restore`, {
      method: 'POST',
      headers: getWriteHeaders(),
    }),

  permanentlyDeleteTrashItem: (trashId: string) =>
    request<{ message: string }>(`/trash/${trashId}`, {
      method: 'DELETE',
      headers: getWriteHeaders(),
    }),

  emptyTrash: () =>
    request<{ message: string }>('/trash', {
      method: 'DELETE',
      headers: getWriteHeaders(),
    }),
};
