import type {
  AcademicFile,
  AuthUser,
  DashboardStats,
  Department,
  Folder,
  FolderContentsResponse,
  SearchResults,
  TrashItem,
} from '../types/hub';
import { supabase } from './supabase';

const API_BASE = '/api';

// Clear any obsolete contributor key from previous versions
try {
  localStorage.removeItem('arh_contribution_key');
} catch {
  // ignore
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function getAuthHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const token = await getAccessToken();
  const headers: Record<string, string> = {
    'X-Requested-With': 'AcademicResourceHub',
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const mergedHeaders = {
    ...authHeaders,
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: mergedHeaders,
  });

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
    }>('/health'),

  getMe: () => request<{ user: AuthUser }>('/auth/me'),

  updateProfile: (fullName: string) =>
    request<{ user: AuthUser }>('/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName }),
    }),

  getDashboard: () =>
    request<{ stats: DashboardStats; departments: Department[] }>('/dashboard'),

  createDepartment: (payload: { name: string; icon: string; description?: string }) =>
    request<Department>('/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteDepartment: (departmentId: string) =>
    request<{ message: string; deletedFolders: number; deletedFiles: number }>(
      `/departments/${departmentId}`,
      { method: 'DELETE' }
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateFolder: (
    folderId: string,
    payload: { name?: string; parentFolderId?: string | null; departmentId?: string }
  ) =>
    request<Folder>(`/folders/${folderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteFolder: (folderId: string) =>
    request<{ message: string; trashedSubfolders: number; trashedFiles: number }>(
      `/folders/${folderId}`,
      { method: 'DELETE' }
    ),

  uploadFilesWithProgress: async (
    folderId: string,
    files: File[],
    onProgress: (percent: number) => void
  ): Promise<{ uploaded: AcademicFile[]; errors: { fileName: string; reason: string }[] }> => {
    const SERVERLESS_LIMIT = 4 * 1024 * 1024;
    const smallFiles = files.filter((f) => f.size <= SERVERLESS_LIMIT);
    const largeFiles = files.filter((f) => f.size > SERVERLESS_LIMIT);

    const uploaded: AcademicFile[] = [];
    const errors: { fileName: string; reason: string }[] = [];

    if (smallFiles.length > 0) {
      const headers = await getAuthHeaders();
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
          headers: { 'Content-Type': 'application/json' },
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
          headers: { 'Content-Type': 'application/json' },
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

  downloadFile: async (fileId: string, fileName: string) => {
    const token = await getAccessToken();
    const url = token
      ? `${API_BASE}/files/${fileId}/download?token=${encodeURIComponent(token)}`
      : `${API_BASE}/files/${fileId}/download`;
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  updateFile: (fileId: string, payload: { name?: string; folderId?: string }) =>
    request<AcademicFile>(`/files/${fileId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteFile: (fileId: string) =>
    request<{ message: string }>(`/files/${fileId}`, { method: 'DELETE' }),

  getRecentFiles: (limit = 30) =>
    request<{ files: AcademicFile[] }>(`/files/recent?limit=${limit}`),

  search: (query: string) =>
    request<SearchResults>(`/search?q=${encodeURIComponent(query)}`),

  getStarred: () =>
    request<{ files: AcademicFile[]; folders: Folder[]; starredIds: string[] }>('/starred'),

  toggleStar: (itemType: 'file' | 'folder', itemId: string) =>
    request<{ starred: boolean }>('/starred/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemType, itemId }),
    }),

  getTrash: () => request<{ items: TrashItem[] }>('/trash'),

  restoreTrashItem: (trashId: string) =>
    request<{ message: string }>(`/trash/${trashId}/restore`, { method: 'POST' }),

  permanentlyDeleteTrashItem: (trashId: string) =>
    request<{ message: string }>(`/trash/${trashId}`, { method: 'DELETE' }),

  emptyTrash: () => request<{ message: string }>('/trash', { method: 'DELETE' }),
};
