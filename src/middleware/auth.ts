import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export interface SessionPayload {
  uid: string;
  email: string;
  exp: number;
}

export function signSessionToken(uid: string, email: string): string {
  const payload: SessionPayload = {
    uid,
    email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `pk_${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('pk_')) return null;
  const raw = token.slice(3);
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.email || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthUserContext {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  photoUrl: string;
  role: string;
  activeMode: string;
  status: string;
  referralCode: string;
  referralCredits: number;
}

export interface AuthRequest extends Request {
  authUser?: AuthUserContext;
}

async function resolveOrSyncUser(uid: string, email: string, name?: string, picture?: string): Promise<AuthUserContext> {
  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existing.length > 0) {
    const u = existing[0];
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone ?? '',
      photoUrl: u.photoUrl ?? '',
      role: u.role,
      activeMode: u.activeMode,
      status: u.status,
      referralCode: u.referralCode,
      referralCredits: u.referralCredits,
    };
  }

  // Also check if email already exists (e.g. Google sign-in matching seeded admin)
  if (email) {
    const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail.length > 0) {
      const updated = await db
        .update(users)
        .set({ uid, photoUrl: picture || byEmail[0].photoUrl })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      const u = updated[0];
      return {
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone ?? '',
        photoUrl: u.photoUrl ?? '',
        role: u.role,
        activeMode: u.activeMode,
        status: u.status,
        referralCode: u.referralCode,
        referralCredits: u.referralCredits,
      };
    }
  }

  const refCode = `PKL${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const isOwnerEmail = email.toLowerCase() === 'sangeetasid230108@gmail.com';
  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: email || `${uid}@parkly.app`,
      fullName: name || (email ? email.split('@')[0] : 'PARKLY Driver'),
      photoUrl: picture || '',
      role: isOwnerEmail ? 'admin' : 'seeker',
      activeMode: 'seeker',
      referralCode: refCode,
      referralCredits: 150,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email: email || `${uid}@parkly.app` },
    })
    .returning();

  const u = inserted[0];
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone ?? '',
    photoUrl: u.photoUrl ?? '',
    role: u.role,
    activeMode: u.activeMode,
    status: u.status,
    referralCode: u.referralCode,
    referralCredits: u.referralCredits,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }

  try {
    let userCtx: AuthUserContext;
    if (token.startsWith('pk_')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
        return;
      }
      userCtx = await resolveOrSyncUser(payload.uid, payload.email);
    } else {
      const decoded = await adminAuth.verifyIdToken(token);
      userCtx = await resolveOrSyncUser(
        decoded.uid,
        decoded.email ?? '',
        typeof decoded.name === 'string' ? decoded.name : undefined,
        typeof decoded.picture === 'string' ? decoded.picture : undefined,
      );
    }

    if (userCtx.status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended. Contact support for assistance.' });
      return;
    }

    req.authUser = userCtx;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid authentication credentials.' });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
};
