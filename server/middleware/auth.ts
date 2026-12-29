import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../config/supabase.js';

export type UserRole = 'user' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!supabaseAdmin) {
    res.status(503).json({
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Supabase is not configured.',
    });
    return;
  }

  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      code: 'UNAUTHORIZED',
      error: 'Authentication required. Please log in.',
    });
    return;
  }

  try {
    const { data: userData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !userData.user) {
      res.status(401).json({
        code: 'INVALID_SESSION',
        error: 'Session expired or invalid. Please log in again.',
      });
      return;
    }

    const authUser = userData.user;
    const { data: profile, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profErr) {
      throw profErr;
    }

    let resolvedProfile = profile;
    if (!resolvedProfile) {
      const fullName =
        typeof authUser.user_metadata?.full_name === 'string'
          ? authUser.user_metadata.full_name
          : '';
      const { data: inserted, error: insErr } = await supabaseAdmin
        .from('profiles')
        .insert({
          id: authUser.id,
          email: authUser.email || '',
          full_name: fullName,
          role: 'user',
        })
        .select('id, full_name, email, role')
        .single();

      if (insErr) throw insErr;
      resolvedProfile = inserted;
    }

    const role: UserRole = resolvedProfile.role === 'admin' ? 'admin' : 'user';
    (req as AuthenticatedRequest).user = {
      id: resolvedProfile.id,
      email: resolvedProfile.email,
      fullName: resolvedProfile.full_name || '',
      role,
    };

    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({
      code: 'UNAUTHORIZED',
      error: 'Failed to verify authentication session.',
    });
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const user = (req as AuthenticatedRequest).user;
  if (!user) {
    res.status(401).json({
      code: 'UNAUTHORIZED',
      error: 'Authentication required.',
    });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({
      code: 'FORBIDDEN',
      error: 'Administrator privileges are required for this action.',
    });
    return;
  }
  next();
}
