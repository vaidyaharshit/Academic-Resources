-- Academic Resource Hub - Initial PostgreSQL & Storage Migration
-- Supports nested folders, public-read / protected-write architecture, starring, and trash recovery.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Departments Table
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'folder',
  description TEXT DEFAULT '',
  is_trashed BOOLEAN NOT NULL DEFAULT FALSE,
  trashed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Folders Table (supports arbitrary nesting via self-referencing parent_folder_id)
CREATE TABLE IF NOT EXISTS public.folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  parent_folder_id UUID REFERENCES public.folders(id) ON DELETE CASCADE,
  is_trashed BOOLEAN NOT NULL DEFAULT FALSE,
  trashed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Files Table
CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_size BIGINT NOT NULL CHECK (file_size >= 0),
  storage_path TEXT NOT NULL UNIQUE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  folder_id UUID NOT NULL REFERENCES public.folders(id) ON DELETE CASCADE,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  is_trashed BOOLEAN NOT NULL DEFAULT FALSE,
  trashed_at TIMESTAMPTZ,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Starred Items Table (browser-scoped without user accounts)
CREATE TABLE IF NOT EXISTS public.starred_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  browser_token TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('file', 'folder')),
  item_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (browser_token, item_type, item_id)
);

-- 5. Trash Items Table (tracks top-level trashed items for clean restore & empty trash)
CREATE TABLE IF NOT EXISTS public.trash_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type TEXT NOT NULL CHECK (item_type IN ('file', 'folder')),
  item_id UUID NOT NULL UNIQUE,
  item_name TEXT NOT NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  original_parent_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  trashed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries & search
CREATE INDEX IF NOT EXISTS idx_departments_trashed ON public.departments(is_trashed);
CREATE INDEX IF NOT EXISTS idx_folders_department ON public.folders(department_id);
CREATE INDEX IF NOT EXISTS idx_folders_parent ON public.folders(parent_folder_id);
CREATE INDEX IF NOT EXISTS idx_folders_trashed ON public.folders(is_trashed);
CREATE INDEX IF NOT EXISTS idx_folders_name_lower ON public.folders(lower(name));

CREATE INDEX IF NOT EXISTS idx_files_folder ON public.files(folder_id);
CREATE INDEX IF NOT EXISTS idx_files_department ON public.files(department_id);
CREATE INDEX IF NOT EXISTS idx_files_trashed_approved ON public.files(is_trashed, is_approved);
CREATE INDEX IF NOT EXISTS idx_files_created_at ON public.files(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_last_accessed ON public.files(last_accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_name_lower ON public.files(lower(name));

CREATE INDEX IF NOT EXISTS idx_starred_browser_token ON public.starred_items(browser_token);
CREATE INDEX IF NOT EXISTS idx_trash_trashed_at ON public.trash_items(trashed_at DESC);

-- Prevent duplicate active folder names within the same parent folder & department
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_folder_name
  ON public.folders (
    department_id,
    COALESCE(parent_folder_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  )
  WHERE is_trashed = FALSE;

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_folders_updated_at ON public.folders;
CREATE TRIGGER trg_folders_updated_at
  BEFORE UPDATE ON public.folders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_files_updated_at ON public.files;
CREATE TRIGGER trg_files_updated_at
  BEFORE UPDATE ON public.files
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security (Public Read-Only for Anon; Writes exclusively via Protected Server API / service_role)
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.starred_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trash_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active departments" ON public.departments;
CREATE POLICY "Public read active departments"
  ON public.departments FOR SELECT
  TO anon, authenticated
  USING (is_trashed = FALSE);

DROP POLICY IF EXISTS "Public read active folders" ON public.folders;
CREATE POLICY "Public read active folders"
  ON public.folders FOR SELECT
  TO anon, authenticated
  USING (is_trashed = FALSE);

DROP POLICY IF EXISTS "Public read approved active files" ON public.files;
CREATE POLICY "Public read approved active files"
  ON public.files FOR SELECT
  TO anon, authenticated
  USING (is_trashed = FALSE AND is_approved = TRUE);

DROP POLICY IF EXISTS "Public read starred items" ON public.starred_items;
CREATE POLICY "Public read starred items"
  ON public.starred_items FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Public read trash items" ON public.trash_items;
CREATE POLICY "Public read trash items"
  ON public.trash_items FOR SELECT
  TO anon, authenticated
  USING (TRUE);

-- Storage Bucket for Academic Resources
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'academic-resources',
  'academic-resources',
  TRUE,
  52428800, -- 50 MB
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Public read, no anonymous direct upload/delete (protected via server API)
DROP POLICY IF EXISTS "Public read academic resources" ON storage.objects;
CREATE POLICY "Public read academic resources"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'academic-resources');

-- Seed Initial 6 Departments
INSERT INTO public.departments (name, slug, icon, description)
VALUES
  ('AIML Department', 'aiml-department', 'cpu', 'Artificial Intelligence & Machine Learning resources, notes, and papers'),
  ('Computer Science Department', 'computer-science-department', 'code', 'Computer Science & Engineering study materials and lab files'),
  ('Mechanical Department', 'mechanical-department', 'cog', 'Mechanical Engineering notes, question banks, and practicals'),
  ('Information Technology Department', 'information-technology-department', 'network', 'Information Technology syllabus, assignments, and exam papers'),
  ('Electrical Department', 'electrical-department', 'zap', 'Electrical Engineering circuit notes, manuals, and past papers'),
  ('Civil Department', 'civil-department', 'building', 'Civil Engineering structural notes, drawings, and study materials')
ON CONFLICT (slug) DO NOTHING;
