import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { isSupabaseConfigured } from '../config/supabase.js';

export const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'txt',
  'jpg',
  'jpeg',
  'png',
  'webp',
]);

export const ALLOWED_MIME_TYPES = new Set([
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
  'image/webp',
  'application/octet-stream', // fallback when browser sends generic mime for valid extension
]);

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in a few minutes.' },
});

export const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Write rate limit exceeded. Please wait before making more changes.' },
});

export function requireSupabase(_req: Request, res: Response, next: NextFunction): void {
  if (!isSupabaseConfigured) {
    res.status(503).json({
      code: 'SUPABASE_NOT_CONFIGURED',
      error:
        'Supabase is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your .env file and run the database migration.',
    });
    return;
  }
  next();
}

export function sanitizeFileName(originalName: string): string {
  const base = path.basename(originalName).replace(/[\r\n]/g, '').trim();
  return base || 'untitled';
}

export function sanitizeStorageSegment(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function getFileExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  return ext;
}

export function isAllowedFile(filename: string, mimeType: string): boolean {
  const ext = getFileExtension(filename);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return false;
  }
  return ALLOWED_MIME_TYPES.has(mimeType);
}
