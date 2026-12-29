-- Academic Resource Hub - Authentication, Single-Admin Roles, RLS & Private Storage Migration
-- Safe, non-destructive migration: preserves all existing departments, folders, files, and storage objects.

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce at most ONE admin account at the database level
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_admin_role
  ON public.profiles (role)
  WHERE role = 'admin';

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-service-role callers from changing their own role
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('request.jwt.claim.role', TRUE) IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'Role modification is restricted to server-side administration.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- Auto-create student profile (always role = 'user') when a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Trusted helper to check admin role in RLS policies
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- 2. Add per-user ownership to starred_items (preserving existing rows)
ALTER TABLE public.starred_items
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.starred_items
  ALTER COLUMN browser_token DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_starred_user_unique
  ON public.starred_items (user_id, item_type, item_id)
  WHERE user_id IS NOT NULL;

-- 3. Update RLS Policies (Authenticated-only access; Admin-only mutations)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Departments
DROP POLICY IF EXISTS "Public read active departments" ON public.departments;
DROP POLICY IF EXISTS "Authenticated read active departments" ON public.departments;
CREATE POLICY "Authenticated read active departments"
  ON public.departments FOR SELECT
  TO authenticated
  USING (is_trashed = FALSE);

DROP POLICY IF EXISTS "Admin manage departments" ON public.departments;
CREATE POLICY "Admin manage departments"
  ON public.departments FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Folders
DROP POLICY IF EXISTS "Public read active folders" ON public.folders;
DROP POLICY IF EXISTS "Authenticated read active folders" ON public.folders;
CREATE POLICY "Authenticated read active folders"
  ON public.folders FOR SELECT
  TO authenticated
  USING (is_trashed = FALSE);

DROP POLICY IF EXISTS "Admin manage folders" ON public.folders;
CREATE POLICY "Admin manage folders"
  ON public.folders FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Files
DROP POLICY IF EXISTS "Public read approved active files" ON public.files;
DROP POLICY IF EXISTS "Authenticated read approved active files" ON public.files;
CREATE POLICY "Authenticated read approved active files"
  ON public.files FOR SELECT
  TO authenticated
  USING (is_trashed = FALSE AND is_approved = TRUE);

DROP POLICY IF EXISTS "Admin manage files" ON public.files;
CREATE POLICY "Admin manage files"
  ON public.files FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Starred Items (strictly user-scoped)
DROP POLICY IF EXISTS "Public read starred items" ON public.starred_items;
DROP POLICY IF EXISTS "Users manage own starred items" ON public.starred_items;
CREATE POLICY "Users manage own starred items"
  ON public.starred_items FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Trash Items (Admin-only)
DROP POLICY IF EXISTS "Public read trash items" ON public.trash_items;
DROP POLICY IF EXISTS "Admin manage trash items" ON public.trash_items;
CREATE POLICY "Admin manage trash items"
  ON public.trash_items FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Storage Security: Restrict academic-resources bucket to authenticated reads & admin writes
UPDATE storage.buckets
SET public = FALSE
WHERE id = 'academic-resources';

DROP POLICY IF EXISTS "Public read academic resources" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated read academic resources" ON storage.objects;
CREATE POLICY "Authenticated read academic resources"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'academic-resources');

DROP POLICY IF EXISTS "Admin upload academic resources" ON storage.objects;
CREATE POLICY "Admin upload academic resources"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'academic-resources' AND public.is_admin());

DROP POLICY IF EXISTS "Admin update academic resources" ON storage.objects;
CREATE POLICY "Admin update academic resources"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'academic-resources' AND public.is_admin());

DROP POLICY IF EXISTS "Admin delete academic resources" ON storage.objects;
CREATE POLICY "Admin delete academic resources"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'academic-resources' AND public.is_admin());
