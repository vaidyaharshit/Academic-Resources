-- Fix prevent_profile_role_escalation() to recognize Supabase service_role and postgres contexts
-- Safe, non-destructive migration: preserves all existing tables, data, and single-admin constraint.

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER AS $$
DECLARE
  claims_raw TEXT := NULLIF(current_setting('request.jwt.claims', TRUE), '');
  jwt_role TEXT := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', TRUE), ''),
    CASE WHEN claims_raw IS NOT NULL THEN (claims_raw::jsonb ->> 'role') ELSE NULL END,
    ''
  );
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin')
       AND jwt_role <> 'service_role' THEN
      RAISE EXCEPTION 'Role modification is restricted to server-side administration.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
