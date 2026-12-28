import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();
if (!process.env.SUPABASE_URL && fs.existsSync('folder.env')) {
  dotenv.config({ path: 'folder.env' });
}

const rawUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
let supabaseUrl = rawUrl;
try {
  if (rawUrl) supabaseUrl = new URL(rawUrl).origin;
} catch {
  // keep rawUrl if invalid URL
}
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
export const STORAGE_BUCKET = (
  process.env.SUPABASE_STORAGE_BUCKET || 'academic-resources'
)
  .trim()
  .replace(/\s+/g, '-');

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    serviceRoleKey &&
    !supabaseUrl.includes('your-project-id') &&
    !serviceRoleKey.includes('your-supabase-service-role-key')
);

export const supabaseAdmin: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;
