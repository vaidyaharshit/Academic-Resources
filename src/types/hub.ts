export interface Department {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description?: string;
  is_trashed: boolean;
  created_at: string;
  updated_at: string;
  folder_count?: number;
  file_count?: number;
}

export interface Folder {
  id: string;
  name: string;
  department_id: string;
  parent_folder_id: string | null;
  is_trashed: boolean;
  trashed_at?: string | null;
  created_at: string;
  updated_at: string;
  departments?: { id: string; name: string } | null;
}

export interface AcademicFile {
  id: string;
  name: string;
  file_type: string;
  mime_type: string;
  file_size: number;
  storage_path: string;
  department_id: string;
  folder_id: string;
  is_approved: boolean;
  is_trashed: boolean;
  trashed_at?: string | null;
  last_accessed_at: string;
  created_at: string;
  updated_at: string;
  folders?: { id: string; name: string } | null;
  departments?: { id: string; name: string } | null;
}

export interface TrashItem {
  id: string;
  item_type: 'file' | 'folder';
  item_id: string;
  item_name: string;
  department_id: string | null;
  original_parent_id: string | null;
  metadata: {
    subfolderCount?: number;
    fileCount?: number;
    file_type?: string;
    file_size?: number;
  };
  trashed_at: string;
  departments?: { id: string; name: string } | null;
}

export interface DashboardStats {
  totalDepartments: number;
  totalFolders: number;
  totalFiles: number;
}

export interface FolderContentsResponse {
  department: Department;
  currentFolder: Folder | null;
  breadcrumbs: Folder[];
  folders: Folder[];
  files: AcademicFile[];
  pagination: {
    page: number;
    limit: number;
    totalFiles: number;
    totalPages: number;
  };
}

export interface SearchResults {
  departments: Department[];
  folders: Folder[];
  files: AcademicFile[];
}

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export type NavView =
  | 'dashboard'
  | 'departments'
  | 'department'
  | 'recent'
  | 'starred'
  | 'trash';
