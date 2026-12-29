import express, { Request, Response } from 'express';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { supabaseAdmin, STORAGE_BUCKET, isSupabaseConfigured } from '../config/supabase.js';
import {
  requireSupabase,
  writeLimiter,
  MAX_FILE_SIZE_BYTES,
  isAllowedFile,
  sanitizeFileName,
  sanitizeStorageSegment,
  getFileExtension,
} from '../middleware/security.js';
import {
  requireAuth,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 10,
  },
});

interface FolderRow {
  id: string;
  name: string;
  department_id: string;
  parent_folder_id: string | null;
  is_trashed: boolean;
  trashed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface FileRow {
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
  trashed_at: string | null;
  last_accessed_at: string;
  created_at: string;
  updated_at: string;
}

// Health check (verifies both env config and live Supabase DB connectivity)
router.get('/health', async (_req: Request, res: Response) => {
  let dbConnected = false;
  let dbError: string | null = null;

  if (isSupabaseConfigured && supabaseAdmin) {
    const { error } = await supabaseAdmin.from('departments').select('id').limit(1);
    if (error) {
      dbError = error.message;
    } else {
      dbConnected = true;
    }
  }

  res.json({
    ok: true,
    supabaseConfigured: isSupabaseConfigured,
    dbConnected,
    dbError,
    bucket: STORAGE_BUCKET,
  });
});

// Authenticated user profile & trusted role
router.get('/auth/me', requireSupabase, requireAuth, (req: Request, res: Response) => {
  const user = (req as AuthenticatedRequest).user!;
  res.json({ user });
});

// Allow authenticated users to update their own display name only (role cannot be modified)
router.patch(
  '/auth/me',
  requireSupabase,
  writeLimiter,
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const user = (req as AuthenticatedRequest).user!;
      const fullName = String(req.body?.fullName || '').trim();
      if (!fullName || fullName.length > 100) {
        res.status(400).json({ error: 'Full name must be between 1 and 100 characters.' });
        return;
      }

      const { data, error } = await db
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', user.id)
        .select('id, full_name, email, role')
        .single();

      if (error) throw error;
      res.json({
        user: {
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          role: data.role,
        },
      });
    } catch (err) {
      console.error('Update profile error:', err);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  }
);

// Helper: build folder breadcrumb path
async function getFolderBreadcrumbs(folderId: string): Promise<FolderRow[]> {
  if (!supabaseAdmin) return [];
  const trail: FolderRow[] = [];
  let currentId: string | null = folderId;
  const visited = new Set<string>();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const resp = await supabaseAdmin
      .from('folders')
      .select('*')
      .eq('id', currentId)
      .maybeSingle();

    const folderRow = resp.data as FolderRow | null;
    if (!folderRow) break;
    trail.unshift(folderRow);
    currentId = folderRow.parent_folder_id;
  }
  return trail;
}

// Helper: collect all descendant folder IDs recursively
async function getDescendantFolderIds(rootFolderId: string, includeTrashed = true): Promise<string[]> {
  if (!supabaseAdmin) return [];
  let query = supabaseAdmin.from('folders').select('id, parent_folder_id, is_trashed');
  if (!includeTrashed) {
    query = query.eq('is_trashed', false);
  }
  const { data: allFolders } = await query;
  if (!allFolders) return [];

  const childrenMap = new Map<string, string[]>();
  for (const f of allFolders) {
    if (f.parent_folder_id) {
      const arr = childrenMap.get(f.parent_folder_id) || [];
      arr.push(f.id);
      childrenMap.set(f.parent_folder_id, arr);
    }
  }

  const result: string[] = [];
  const queue = [rootFolderId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    const children = childrenMap.get(current) || [];
    for (const childId of children) {
      result.push(childId);
      queue.push(childId);
    }
  }
  return result;
}

// Dashboard summary & departments
router.get('/dashboard', requireSupabase, requireAuth, async (_req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const [deptRes, folderRes, fileRes] = await Promise.all([
      db.from('departments').select('*').eq('is_trashed', false).order('created_at', { ascending: true }),
      db.from('folders').select('id, department_id').eq('is_trashed', false),
      db.from('files').select('id, department_id').eq('is_trashed', false).eq('is_approved', true),
    ]);

    if (deptRes.error) throw deptRes.error;
    if (folderRes.error) throw folderRes.error;
    if (fileRes.error) throw fileRes.error;

    const folderCounts = new Map<string, number>();
    for (const f of folderRes.data || []) {
      folderCounts.set(f.department_id, (folderCounts.get(f.department_id) || 0) + 1);
    }

    const fileCounts = new Map<string, number>();
    for (const f of fileRes.data || []) {
      fileCounts.set(f.department_id, (fileCounts.get(f.department_id) || 0) + 1);
    }

    const departments = (deptRes.data || []).map((dept) => ({
      ...dept,
      folder_count: folderCounts.get(dept.id) || 0,
      file_count: fileCounts.get(dept.id) || 0,
    }));

    res.json({
      stats: {
        totalDepartments: departments.length,
        totalFolders: folderRes.data?.length || 0,
        totalFiles: fileRes.data?.length || 0,
      },
      departments,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard data.' });
  }
});

// Create department
router.post(
  '/departments',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const name = String(req.body?.name || '').trim();
      const icon = String(req.body?.icon || 'folder').trim();
      const description = String(req.body?.description || '').trim();

      if (!name || name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Department name must be between 2 and 80 characters.' });
        return;
      }

      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const { data, error } = await db
        .from('departments')
        .insert({ name, slug, icon, description })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          res.status(409).json({ error: 'A department with this name already exists.' });
          return;
        }
        throw error;
      }

      res.status(201).json({ ...data, folder_count: 0, file_count: 0 });
    } catch (err) {
      console.error('Create department error:', err);
      res.status(500).json({ error: 'Failed to create department.' });
    }
  }
);

// Delete department and clean up its storage objects
router.delete(
  '/departments/:id',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const departmentId = String(req.params.id);

      const { data: dept, error: dErr } = await db
        .from('departments')
        .select('id, name')
        .eq('id', departmentId)
        .maybeSingle();

      if (dErr) throw dErr;
      if (!dept) {
        res.status(404).json({ error: 'Department not found.' });
        return;
      }

      const { data: deptFiles } = await db
        .from('files')
        .select('id, storage_path')
        .eq('department_id', departmentId);

      const { data: deptFolders } = await db
        .from('folders')
        .select('id')
        .eq('department_id', departmentId);

      const storagePaths = (deptFiles || []).map((f) => f.storage_path).filter(Boolean);
      if (storagePaths.length > 0) {
        await db.storage.from(STORAGE_BUCKET).remove(storagePaths);
      }

      const itemIds = [
        ...(deptFiles || []).map((f) => f.id),
        ...(deptFolders || []).map((f) => f.id),
      ];
      if (itemIds.length > 0) {
        await db.from('starred_items').delete().in('item_id', itemIds);
      }

      const { error: delErr } = await db.from('departments').delete().eq('id', departmentId);
      if (delErr) throw delErr;

      res.json({
        message: `Deleted "${dept.name}".`,
        deletedFolders: deptFolders?.length || 0,
        deletedFiles: deptFiles?.length || 0,
      });
    } catch (err) {
      console.error('Delete department error:', err);
      res.status(500).json({ error: 'Failed to delete department.' });
    }
  }
);

// Get department/folder contents with breadcrumbs & pagination
router.get('/departments/:departmentId/contents', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const departmentId = String(req.params.departmentId);
    const folderId = req.query.folderId ? String(req.query.folderId) : null;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));
    const offset = (page - 1) * limit;

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(departmentId);

    const { data: department, error: deptErr } = await db
      .from('departments')
      .select('*')
      .eq(isUuid ? 'id' : 'slug', departmentId)
      .eq('is_trashed', false)
      .maybeSingle();

    if (deptErr) throw deptErr;
    if (!department) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    const resolvedDeptId = department.id;

    let currentFolder: FolderRow | null = null;
    let breadcrumbs: FolderRow[] = [];

    if (folderId) {
      const { data: folderData, error: fErr } = await db
        .from('folders')
        .select('*')
        .eq('id', folderId)
        .eq('department_id', resolvedDeptId)
        .eq('is_trashed', false)
        .maybeSingle();

      if (fErr) throw fErr;
      if (!folderData) {
        res.status(404).json({ error: 'Folder not found.' });
        return;
      }
      currentFolder = folderData as FolderRow;
      breadcrumbs = await getFolderBreadcrumbs(folderId);
    }

    let foldersQuery = db
      .from('folders')
      .select('*')
      .eq('department_id', resolvedDeptId)
      .eq('is_trashed', false)
      .order('name', { ascending: true });

    if (folderId) {
      foldersQuery = foldersQuery.eq('parent_folder_id', folderId);
    } else {
      foldersQuery = foldersQuery.is('parent_folder_id', null);
    }

    const { data: childFolders, error: cfErr } = await foldersQuery;
    if (cfErr) throw cfErr;

    let files: FileRow[] = [];
    let totalFiles = 0;

    if (folderId) {
      const { data: fileData, error: filesErr, count } = await db
        .from('files')
        .select('*', { count: 'exact' })
        .eq('folder_id', folderId)
        .eq('is_trashed', false)
        .eq('is_approved', true)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (filesErr) throw filesErr;
      files = (fileData || []) as FileRow[];
      totalFiles = count || 0;
    }

    res.json({
      department,
      currentFolder,
      breadcrumbs,
      folders: childFolders || [],
      files,
      pagination: {
        page,
        limit,
        totalFiles,
        totalPages: Math.max(1, Math.ceil(totalFiles / limit)),
      },
    });
  } catch (err) {
    console.error('Folder contents error:', err);
    res.status(500).json({ error: 'Failed to load folder contents.' });
  }
});

// Get folder tree for move modal
router.get('/folders/tree', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : null;

    let query = db
      .from('folders')
      .select('id, name, department_id, parent_folder_id')
      .eq('is_trashed', false)
      .order('name', { ascending: true });

    if (departmentId) {
      query = query.eq('department_id', departmentId);
    }

    const { data, error } = await query;
    if (error) throw error;

    res.json({ folders: data || [] });
  } catch (err) {
    console.error('Folder tree error:', err);
    res.status(500).json({ error: 'Failed to load folder hierarchy.' });
  }
});

// Create folder or subfolder
router.post(
  '/folders',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const name = String(req.body?.name || '').trim();
      const departmentId = String(req.body?.departmentId || '').trim();
      const parentFolderId = req.body?.parentFolderId ? String(req.body.parentFolderId).trim() : null;

      if (!name || name.length > 120) {
        res.status(400).json({ error: 'Folder name must be between 1 and 120 characters.' });
        return;
      }
      if (!departmentId) {
        res.status(400).json({ error: 'Department ID is required.' });
        return;
      }

      if (parentFolderId) {
        const { data: parent } = await db
          .from('folders')
          .select('id, department_id, is_trashed')
          .eq('id', parentFolderId)
          .maybeSingle();

        if (!parent || parent.is_trashed || parent.department_id !== departmentId) {
          res.status(400).json({ error: 'Invalid parent folder.' });
          return;
        }
      }

      const { data, error } = await db
        .from('folders')
        .insert({
          name,
          department_id: departmentId,
          parent_folder_id: parentFolderId,
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          res.status(409).json({ error: 'A folder with this name already exists here.' });
          return;
        }
        throw error;
      }

      res.status(201).json(data);
    } catch (err) {
      console.error('Create folder error:', err);
      res.status(500).json({ error: 'Failed to create folder.' });
    }
  }
);

// Rename or move folder
router.patch(
  '/folders/:id',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const folderId = String(req.params.id);
      const { name, parentFolderId, departmentId } = req.body || {};

      const { data: existing, error: fetchErr } = await db
        .from('folders')
        .select('*')
        .eq('id', folderId)
        .eq('is_trashed', false)
        .maybeSingle();

      if (fetchErr) throw fetchErr;
      if (!existing) {
        res.status(404).json({ error: 'Folder not found.' });
        return;
      }

      const updates: Record<string, unknown> = {};
      if (typeof name === 'string') {
        const trimmed = name.trim();
        if (!trimmed || trimmed.length > 120) {
          res.status(400).json({ error: 'Folder name must be between 1 and 120 characters.' });
          return;
        }
        updates.name = trimmed;
      }

      if (parentFolderId !== undefined) {
        const targetParentId = parentFolderId ? String(parentFolderId) : null;
        if (targetParentId === folderId) {
          res.status(400).json({ error: 'Cannot move a folder into itself.' });
          return;
        }
        if (targetParentId) {
          const descendants = await getDescendantFolderIds(folderId, false);
          if (descendants.includes(targetParentId)) {
            res.status(400).json({ error: 'Cannot move a folder into one of its subfolders.' });
            return;
          }
          const { data: targetParent } = await db
            .from('folders')
            .select('id, department_id, is_trashed')
            .eq('id', targetParentId)
            .maybeSingle();
          if (!targetParent || targetParent.is_trashed) {
            res.status(400).json({ error: 'Destination folder not found.' });
            return;
          }
          updates.parent_folder_id = targetParentId;
          updates.department_id = targetParent.department_id;
        } else {
          updates.parent_folder_id = null;
          if (departmentId) {
            updates.department_id = String(departmentId);
          }
        }
      }

      if (Object.keys(updates).length === 0) {
        res.json(existing);
        return;
      }

      const { data, error } = await db
        .from('folders')
        .update(updates)
        .eq('id', folderId)
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          res.status(409).json({ error: 'A folder with this name already exists in the destination.' });
          return;
        }
        throw error;
      }

      // If department changed, cascade department_id update to descendants & files
      if (updates.department_id && updates.department_id !== existing.department_id) {
        const descendants = await getDescendantFolderIds(folderId, true);
        const allIds = [folderId, ...descendants];
        await db.from('folders').update({ department_id: updates.department_id }).in('id', allIds);
        await db.from('files').update({ department_id: updates.department_id }).in('folder_id', allIds);
      }

      res.json(data);
    } catch (err) {
      console.error('Update folder error:', err);
      res.status(500).json({ error: 'Failed to update folder.' });
    }
  }
);

// Move folder to Trash (safely cascades to nested subfolders & files)
router.delete(
  '/folders/:id',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const folderId = String(req.params.id);

      const { data: folder, error: fErr } = await db
        .from('folders')
        .select('*')
        .eq('id', folderId)
        .eq('is_trashed', false)
        .maybeSingle();

      if (fErr) throw fErr;
      if (!folder) {
        res.status(404).json({ error: 'Folder not found.' });
        return;
      }

      const now = new Date().toISOString();
      const descendantIds = await getDescendantFolderIds(folderId, false);
      const allFolderIds = [folderId, ...descendantIds];

      // Count active files inside this subtree
      const { data: affectedFiles } = await db
        .from('files')
        .select('id')
        .in('folder_id', allFolderIds)
        .eq('is_trashed', false);

      const { error: trashFoldersErr } = await db
        .from('folders')
        .update({ is_trashed: true, trashed_at: now })
        .in('id', allFolderIds);
      if (trashFoldersErr) throw trashFoldersErr;

      const { error: trashFilesErr } = await db
        .from('files')
        .update({ is_trashed: true, trashed_at: now })
        .in('folder_id', allFolderIds)
        .eq('is_trashed', false);
      if (trashFilesErr) throw trashFilesErr;

      const { error: trashInsertErr } = await db.from('trash_items').upsert(
        {
          item_type: 'folder',
          item_id: folder.id,
          item_name: folder.name,
          department_id: folder.department_id,
          original_parent_id: folder.parent_folder_id,
          metadata: {
            subfolderCount: descendantIds.length,
            fileCount: affectedFiles?.length || 0,
          },
          trashed_at: now,
        },
        { onConflict: 'item_id' }
      );
      if (trashInsertErr) throw trashInsertErr;

      res.json({
        message: 'Folder moved to Trash.',
        trashedSubfolders: descendantIds.length,
        trashedFiles: affectedFiles?.length || 0,
      });
    } catch (err) {
      console.error('Delete folder error:', err);
      res.status(500).json({ error: 'Failed to move folder to Trash.' });
    }
  }
);

// Upload files into a folder
router.post(
  '/files/upload',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  upload.array('files', 10),
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const folderId = String(req.body?.folderId || '').trim();
      const uploadedFiles = req.files as Express.Multer.File[] | undefined;

      if (!folderId) {
        res.status(400).json({ error: 'Target folderId is required.' });
        return;
      }
      if (!uploadedFiles || uploadedFiles.length === 0) {
        res.status(400).json({ error: 'No files provided.' });
        return;
      }

      const { data: folder, error: fErr } = await db
        .from('folders')
        .select('id, department_id, is_trashed')
        .eq('id', folderId)
        .maybeSingle();

      if (fErr) throw fErr;
      if (!folder || folder.is_trashed) {
        res.status(404).json({ error: 'Target folder not found.' });
        return;
      }

      const createdRecords: FileRow[] = [];
      const errors: { fileName: string; reason: string }[] = [];

      for (const file of uploadedFiles) {
        const cleanName = sanitizeFileName(file.originalname);
        if (!isAllowedFile(cleanName, file.mimetype)) {
          errors.push({ fileName: cleanName, reason: 'Unsupported file format.' });
          continue;
        }

        const ext = getFileExtension(cleanName);
        const storagePath = `${folder.department_id}/${folder.id}/${randomUUID()}-${sanitizeStorageSegment(cleanName)}`;

        const { error: uploadErr } = await db.storage
          .from(STORAGE_BUCKET)
          .upload(storagePath, file.buffer, {
            contentType: file.mimetype || 'application/octet-stream',
            upsert: false,
          });

        if (uploadErr) {
          errors.push({ fileName: cleanName, reason: uploadErr.message });
          continue;
        }

        const { data: inserted, error: dbErr } = await db
          .from('files')
          .insert({
            name: cleanName,
            file_type: ext,
            mime_type: file.mimetype || 'application/octet-stream',
            file_size: file.size,
            storage_path: storagePath,
            department_id: folder.department_id,
            folder_id: folder.id,
            is_approved: true,
          })
          .select()
          .single();

        if (dbErr) {
          await db.storage.from(STORAGE_BUCKET).remove([storagePath]);
          errors.push({ fileName: cleanName, reason: dbErr.message });
          continue;
        }

        createdRecords.push(inserted as FileRow);
      }

      if (createdRecords.length === 0 && errors.length > 0) {
        res.status(400).json({ error: errors[0].reason, errors });
        return;
      }

      res.status(201).json({
        uploaded: createdRecords,
        errors,
      });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'File upload failed.' });
    }
  }
);

// Direct signed upload URL for large files (> 4 MB, bypasses Vercel 4.5 MB body limit)
router.post(
  '/files/upload-url',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const folderId = String(req.body?.folderId || '').trim();
      const rawName = String(req.body?.fileName || '').trim();
      const mimeType = String(req.body?.mimeType || 'application/octet-stream').trim();
      const fileSize = Number(req.body?.fileSize || 0);

      if (!folderId || !rawName) {
        res.status(400).json({ error: 'folderId and fileName are required.' });
        return;
      }

      const cleanName = sanitizeFileName(rawName);
      if (!isAllowedFile(cleanName, mimeType)) {
        res.status(400).json({ error: 'Unsupported file format.' });
        return;
      }
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_SIZE_BYTES) {
        res.status(400).json({ error: 'File size must be between 1 byte and 50 MB.' });
        return;
      }

      const { data: folder, error: fErr } = await db
        .from('folders')
        .select('id, department_id, is_trashed')
        .eq('id', folderId)
        .maybeSingle();

      if (fErr) throw fErr;
      if (!folder || folder.is_trashed) {
        res.status(404).json({ error: 'Target folder not found.' });
        return;
      }

      const storagePath = `${folder.department_id}/${folder.id}/${randomUUID()}-${sanitizeStorageSegment(cleanName)}`;
      const { data: signed, error: signErr } = await db.storage
        .from(STORAGE_BUCKET)
        .createSignedUploadUrl(storagePath);

      if (signErr || !signed) {
        res.status(500).json({ error: signErr?.message || 'Failed to create upload URL.' });
        return;
      }

      res.json({
        signedUrl: signed.signedUrl,
        token: signed.token,
        storagePath,
        cleanName,
        departmentId: folder.department_id,
      });
    } catch (err) {
      console.error('Upload URL error:', err);
      res.status(500).json({ error: 'Failed to prepare upload.' });
    }
  }
);

// Finalize metadata after direct signed upload
router.post(
  '/files/upload-complete',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const folderId = String(req.body?.folderId || '').trim();
      const storagePath = String(req.body?.storagePath || '').trim();
      const cleanName = sanitizeFileName(String(req.body?.fileName || ''));
      const mimeType = String(req.body?.mimeType || 'application/octet-stream').trim();
      const fileSize = Number(req.body?.fileSize || 0);

      if (!folderId || !storagePath || !cleanName || !isAllowedFile(cleanName, mimeType)) {
        res.status(400).json({ error: 'Invalid upload completion payload.' });
        return;
      }

      const { data: folder } = await db
        .from('folders')
        .select('id, department_id, is_trashed')
        .eq('id', folderId)
        .maybeSingle();

      if (!folder || folder.is_trashed) {
        res.status(404).json({ error: 'Target folder not found.' });
        return;
      }

      const ext = getFileExtension(cleanName);
      const { data: inserted, error: dbErr } = await db
        .from('files')
        .insert({
          name: cleanName,
          file_type: ext,
          mime_type: mimeType,
          file_size: fileSize,
          storage_path: storagePath,
          department_id: folder.department_id,
          folder_id: folder.id,
          is_approved: true,
        })
        .select()
        .single();

      if (dbErr) throw dbErr;
      res.status(201).json({ file: inserted });
    } catch (err) {
      console.error('Upload complete error:', err);
      res.status(500).json({ error: 'Failed to save uploaded file metadata.' });
    }
  }
);

// Preview URL & track recent access
router.get('/files/:id/preview', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const fileId = String(req.params.id);

    const { data: file, error } = await db
      .from('files')
      .select('*')
      .eq('id', fileId)
      .eq('is_trashed', false)
      .eq('is_approved', true)
      .maybeSingle();

    if (error) throw error;
    if (!file) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    // Update last_accessed_at asynchronously
    await db.from('files').update({ last_accessed_at: new Date().toISOString() }).eq('id', fileId);

    const { data: signed, error: signErr } = await db.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(file.storage_path, 3600);

    if (signErr || !signed) {
      const { data: pub } = db.storage.from(STORAGE_BUCKET).getPublicUrl(file.storage_path);
      res.json({ url: pub.publicUrl, file });
      return;
    }

    res.json({ url: signed.signedUrl, file });
  } catch (err) {
    console.error('Preview error:', err);
    res.status(500).json({ error: 'Failed to generate preview.' });
  }
});

// Reliable download with original filename preserved
router.get('/files/:id/download', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const fileId = String(req.params.id);

    const { data: file, error } = await db
      .from('files')
      .select('*')
      .eq('id', fileId)
      .eq('is_trashed', false)
      .eq('is_approved', true)
      .maybeSingle();

    if (error) throw error;
    if (!file) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    await db.from('files').update({ last_accessed_at: new Date().toISOString() }).eq('id', fileId);

    // On Vercel Serverless, responses are capped at 4.5 MB; redirect larger files to a signed download URL
    if (file.file_size > 4 * 1024 * 1024) {
      const { data: signed, error: signErr } = await db.storage
        .from(STORAGE_BUCKET)
        .createSignedUrl(file.storage_path, 300, { download: file.name });

      if (!signErr && signed?.signedUrl) {
        res.redirect(302, signed.signedUrl);
        return;
      }
    }

    const { data: blob, error: dlErr } = await db.storage
      .from(STORAGE_BUCKET)
      .download(file.storage_path);

    if (dlErr || !blob) {
      res.status(404).json({ error: 'Stored file could not be retrieved.' });
      return;
    }

    const buffer = Buffer.from(await blob.arrayBuffer());
    const encodedName = encodeURIComponent(file.name);
    const asciiFallback = file.name.replace(/[^\x20-\x7E]/g, '_');

    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
    );
    res.send(buffer);
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).json({ error: 'Failed to download file.' });
  }
});

// Rename or move file
router.patch(
  '/files/:id',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const fileId = String(req.params.id);
      const { name, folderId } = req.body || {};

      const { data: existing, error: fErr } = await db
        .from('files')
        .select('*')
        .eq('id', fileId)
        .eq('is_trashed', false)
        .maybeSingle();

      if (fErr) throw fErr;
      if (!existing) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }

      const updates: Record<string, unknown> = {};
      if (typeof name === 'string') {
        const trimmed = sanitizeFileName(name);
        if (!trimmed) {
          res.status(400).json({ error: 'Invalid file name.' });
          return;
        }
        // Preserve extension if user omitted it
        const existingExt = existing.file_type;
        const newExt = getFileExtension(trimmed);
        updates.name = newExt ? trimmed : `${trimmed}.${existingExt}`;
      }

      if (folderId) {
        const { data: targetFolder } = await db
          .from('folders')
          .select('id, department_id, is_trashed')
          .eq('id', String(folderId))
          .maybeSingle();

        if (!targetFolder || targetFolder.is_trashed) {
          res.status(400).json({ error: 'Destination folder not found.' });
          return;
        }
        updates.folder_id = targetFolder.id;
        updates.department_id = targetFolder.department_id;
      }

      if (Object.keys(updates).length === 0) {
        res.json(existing);
        return;
      }

      const { data, error } = await db
        .from('files')
        .update(updates)
        .eq('id', fileId)
        .select()
        .single();

      if (error) throw error;
      res.json(data);
    } catch (err) {
      console.error('Update file error:', err);
      res.status(500).json({ error: 'Failed to update file.' });
    }
  }
);

// Move file to Trash
router.delete(
  '/files/:id',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const fileId = String(req.params.id);

      const { data: file, error: fErr } = await db
        .from('files')
        .select('*')
        .eq('id', fileId)
        .eq('is_trashed', false)
        .maybeSingle();

      if (fErr) throw fErr;
      if (!file) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }

      const now = new Date().toISOString();
      const { error: updErr } = await db
        .from('files')
        .update({ is_trashed: true, trashed_at: now })
        .eq('id', fileId);

      if (updErr) throw updErr;

      const { error: trashErr } = await db.from('trash_items').upsert(
        {
          item_type: 'file',
          item_id: file.id,
          item_name: file.name,
          department_id: file.department_id,
          original_parent_id: file.folder_id,
          metadata: {
            file_type: file.file_type,
            file_size: file.file_size,
            storage_path: file.storage_path,
          },
          trashed_at: now,
        },
        { onConflict: 'item_id' }
      );

      if (trashErr) throw trashErr;
      res.json({ message: 'File moved to Trash.' });
    } catch (err) {
      console.error('Delete file error:', err);
      res.status(500).json({ error: 'Failed to move file to Trash.' });
    }
  }
);

// Recent files
router.get('/files/recent', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '30'), 10) || 30));

    const { data: files, error } = await db
      .from('files')
      .select('*, folders(id, name), departments(id, name)')
      .eq('is_trashed', false)
      .eq('is_approved', true)
      .order('last_accessed_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    res.json({ files: files || [] });
  } catch (err) {
    console.error('Recent files error:', err);
    res.status(500).json({ error: 'Failed to load recent files.' });
  }
});

// Global search across departments, folders, and files
router.get('/search', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ departments: [], folders: [], files: [] });
      return;
    }

    const pattern = `%${q}%`;

    const [deptRes, folderRes, fileRes] = await Promise.all([
      db
        .from('departments')
        .select('*')
        .eq('is_trashed', false)
        .ilike('name', pattern)
        .limit(10),
      db
        .from('folders')
        .select('*, departments(id, name)')
        .eq('is_trashed', false)
        .ilike('name', pattern)
        .limit(20),
      db
        .from('files')
        .select('*, folders(id, name), departments(id, name)')
        .eq('is_trashed', false)
        .eq('is_approved', true)
        .ilike('name', pattern)
        .limit(30),
    ]);

    if (deptRes.error) throw deptRes.error;
    if (folderRes.error) throw folderRes.error;
    if (fileRes.error) throw fileRes.error;

    res.json({
      departments: deptRes.data || [],
      folders: folderRes.data || [],
      files: fileRes.data || [],
    });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Search failed.' });
  }
});

// Starred items (user-scoped)
router.get('/starred', requireSupabase, requireAuth, async (req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const user = (req as AuthenticatedRequest).user!;

    const { data: stars, error: sErr } = await db
      .from('starred_items')
      .select('*')
      .eq('user_id', user.id);

    if (sErr) throw sErr;

    const fileIds = (stars || []).filter((s) => s.item_type === 'file').map((s) => s.item_id);
    const folderIds = (stars || []).filter((s) => s.item_type === 'folder').map((s) => s.item_id);

    const [filesRes, foldersRes] = await Promise.all([
      fileIds.length > 0
        ? db
            .from('files')
            .select('*, folders(id, name), departments(id, name)')
            .in('id', fileIds)
            .eq('is_trashed', false)
            .eq('is_approved', true)
        : Promise.resolve({ data: [], error: null }),
      folderIds.length > 0
        ? db
            .from('folders')
            .select('*, departments(id, name)')
            .in('id', folderIds)
            .eq('is_trashed', false)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (filesRes.error) throw filesRes.error;
    if (foldersRes.error) throw foldersRes.error;

    res.json({
      files: filesRes.data || [],
      folders: foldersRes.data || [],
      starredIds: [...fileIds, ...folderIds],
    });
  } catch (err) {
    console.error('Starred fetch error:', err);
    res.status(500).json({ error: 'Failed to load starred items.' });
  }
});

router.post(
  '/starred/toggle',
  requireSupabase,
  writeLimiter,
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const user = (req as AuthenticatedRequest).user!;
      const itemType = String(req.body?.itemType || '').trim();
      const itemId = String(req.body?.itemId || '').trim();

      if (!['file', 'folder'].includes(itemType) || !itemId) {
        res.status(400).json({ error: 'Invalid star toggle parameters.' });
        return;
      }

      const { data: existing } = await db
        .from('starred_items')
        .select('id')
        .eq('user_id', user.id)
        .eq('item_type', itemType)
        .eq('item_id', itemId)
        .maybeSingle();

      if (existing) {
        await db.from('starred_items').delete().eq('id', existing.id);
        res.json({ starred: false });
      } else {
        await db.from('starred_items').insert({
          user_id: user.id,
          item_type: itemType,
          item_id: itemId,
        });
        res.json({ starred: true });
      }
    } catch (err) {
      console.error('Star toggle error:', err);
      res.status(500).json({ error: 'Failed to update star status.' });
    }
  }
);

// List Trash items (Admin only)
router.get('/trash', requireSupabase, requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const db = supabaseAdmin!;
    const { data, error } = await db
      .from('trash_items')
      .select('*, departments(id, name)')
      .order('trashed_at', { ascending: false });

    if (error) throw error;
    res.json({ items: data || [] });
  } catch (err) {
    console.error('Trash list error:', err);
    res.status(500).json({ error: 'Failed to load Trash.' });
  }
});

// Restore item from Trash
router.post(
  '/trash/:id/restore',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const trashId = String(req.params.id);

      const { data: trashItem, error: tErr } = await db
        .from('trash_items')
        .select('*')
        .eq('id', trashId)
        .maybeSingle();

      if (tErr) throw tErr;
      if (!trashItem) {
        res.status(404).json({ error: 'Trash item not found.' });
        return;
      }

      if (trashItem.item_type === 'file') {
        // Ensure parent folder is active; if not, check if we need to restore parent or fail gracefully
        if (trashItem.original_parent_id) {
          const { data: parentFolder } = await db
            .from('folders')
            .select('id, is_trashed')
            .eq('id', trashItem.original_parent_id)
            .maybeSingle();

          if (!parentFolder || parentFolder.is_trashed) {
            res.status(409).json({
              error: 'Parent folder is currently in Trash. Restore the parent folder first.',
            });
            return;
          }
        }

        await db
          .from('files')
          .update({ is_trashed: false, trashed_at: null })
          .eq('id', trashItem.item_id);
      } else if (trashItem.item_type === 'folder') {
        // If parent folder is trashed, detach to department root so it restores cleanly
        if (trashItem.original_parent_id) {
          const { data: parentFolder } = await db
            .from('folders')
            .select('id, is_trashed')
            .eq('id', trashItem.original_parent_id)
            .maybeSingle();

          if (!parentFolder || parentFolder.is_trashed) {
            await db
              .from('folders')
              .update({ parent_folder_id: null })
              .eq('id', trashItem.item_id);
          }
        }

        const descendants = await getDescendantFolderIds(trashItem.item_id, true);
        const allFolderIds = [trashItem.item_id, ...descendants];

        await db
          .from('folders')
          .update({ is_trashed: false, trashed_at: null })
          .in('id', allFolderIds);

        await db
          .from('files')
          .update({ is_trashed: false, trashed_at: null })
          .in('folder_id', allFolderIds);
      }

      await db.from('trash_items').delete().eq('id', trashId);
      res.json({ message: 'Item restored successfully.' });
    } catch (err) {
      console.error('Restore error:', err);
      res.status(500).json({ error: 'Failed to restore item.' });
    }
  }
);

// Helper to permanently delete a single trash item and its storage objects
async function permanentlyDeleteTrashEntry(trashItem: {
  id: string;
  item_type: string;
  item_id: string;
  metadata?: { storage_path?: string };
}): Promise<void> {
  const db = supabaseAdmin!;
  if (trashItem.item_type === 'file') {
    const { data: fileRow } = await db
      .from('files')
      .select('storage_path')
      .eq('id', trashItem.item_id)
      .maybeSingle();

    const storagePath = fileRow?.storage_path || trashItem.metadata?.storage_path;
    if (storagePath) {
      await db.storage.from(STORAGE_BUCKET).remove([storagePath]);
    }
    await db.from('starred_items').delete().eq('item_id', trashItem.item_id);
    await db.from('files').delete().eq('id', trashItem.item_id);
  } else if (trashItem.item_type === 'folder') {
    const descendants = await getDescendantFolderIds(trashItem.item_id, true);
    const allFolderIds = [trashItem.item_id, ...descendants];

    const { data: filesToDelete } = await db
      .from('files')
      .select('id, storage_path')
      .in('folder_id', allFolderIds);

    const storagePaths = (filesToDelete || []).map((f) => f.storage_path).filter(Boolean);
    if (storagePaths.length > 0) {
      await db.storage.from(STORAGE_BUCKET).remove(storagePaths);
    }

    const fileIds = (filesToDelete || []).map((f) => f.id);
    if (fileIds.length > 0) {
      await db.from('starred_items').delete().in('item_id', fileIds);
    }
    await db.from('starred_items').delete().in('item_id', allFolderIds);
    await db.from('trash_items').delete().in('item_id', [...allFolderIds, ...fileIds]);
    await db.from('folders').delete().eq('id', trashItem.item_id);
  }

  await db.from('trash_items').delete().eq('id', trashItem.id);
}

// Permanently delete single trash item
router.delete(
  '/trash/:id',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const trashId = String(req.params.id);

      const { data: trashItem, error: tErr } = await db
        .from('trash_items')
        .select('*')
        .eq('id', trashId)
        .maybeSingle();

      if (tErr) throw tErr;
      if (!trashItem) {
        res.status(404).json({ error: 'Trash item not found.' });
        return;
      }

      await permanentlyDeleteTrashEntry(trashItem);
      res.json({ message: 'Permanently deleted.' });
    } catch (err) {
      console.error('Permanent delete error:', err);
      res.status(500).json({ error: 'Failed to permanently delete item.' });
    }
  }
);

// Empty entire Trash
router.delete(
  '/trash',
  requireSupabase,
  writeLimiter,
  requireAuth,
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      const db = supabaseAdmin!;
      const { data: items, error } = await db.from('trash_items').select('*');
      if (error) throw error;

      for (const item of items || []) {
        await permanentlyDeleteTrashEntry(item);
      }

      res.json({ message: 'Trash emptied successfully.' });
    } catch (err) {
      console.error('Empty trash error:', err);
      res.status(500).json({ error: 'Failed to empty Trash.' });
    }
  }
);

export default router;
