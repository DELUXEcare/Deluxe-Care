import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, getSetting } from './db.ts';

export const ADMIN_EMAIL = 'deluxecare047@gmail.com';

// Signing secret from environment or ephemeral in-memory 256-bit fallback
const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'client' | 'admin';
  createdAt: string;
}

export interface GateTokenPayload {
  type: 'gate';
  gateVersion: string;
  exp: number;
}

export interface SessionTokenPayload {
  type: 'session';
  userId: string;
  role: 'client' | 'admin';
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;

  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function verifyPlaintextTimingSafe(candidate: string, expected: string): boolean {
  const candidateDigest = crypto.createHash('sha256').update(candidate).digest();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(candidateDigest, expectedDigest);
}

export function signToken(payload: Record<string, unknown>, ttlSeconds: number): string {
  const fullPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken<T extends { exp: number }>(token: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function requireGate(req: Request, res: Response, next: NextFunction): void {
  const gateHeader = req.header('X-Site-Gate');
  if (!gateHeader) {
    res.status(401).json({ error: 'Site access password verification is required.' });
    return;
  }

  const payload = verifyToken<GateTokenPayload>(gateHeader);
  if (!payload || payload.type !== 'gate') {
    res.status(401).json({ error: 'Site access session expired. Please re-enter the site password.' });
    return;
  }

  const currentVersion = getSetting('gate_version') ?? '1';
  if (payload.gateVersion !== currentVersion) {
    res.status(401).json({ error: 'Site password was updated. Please sign in with the current site password.' });
    return;
  }

  next();
}

export function verifySessionFromHeader(req: Request): SafeUser | null {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  const payload = verifyToken<SessionTokenPayload>(token);
  if (!payload || payload.type !== 'session' || !payload.userId) {
    return null;
  }

  const row = db
    .prepare('SELECT id, email, full_name, phone, role, created_at FROM users WHERE id = ?')
    .get(payload.userId) as
    | {
        id: string;
        email: string;
        full_name: string;
        phone: string;
        role: 'client' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const candidateUser = verifySessionFromHeader(req);
  if (candidateUser && candidateUser.role === 'admin' && candidateUser.email === ADMIN_EMAIL) {
    req.user = candidateUser;
    next();
    return;
  }

  requireGate(req, res, () => {
    if (!candidateUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.user = candidateUser;
    next();
  });
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin' || req.user.email !== ADMIN_EMAIL) {
    res.status(403).json({ error: 'Administrator authorization required.' });
    return;
  }
  next();
}

export function requireAdminDirect(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = verifySessionFromHeader(req);
  if (!user) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  if (user.role !== 'admin' || user.email !== ADMIN_EMAIL) {
    res.status(403).json({ error: 'Administrator authorization required.' });
    return;
  }
  req.user = user;
  next();
}
