import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { DatabaseSync } from 'node:sqlite';
import type { Request, Response } from 'express';
import type { Profile } from '../shared/contracts.js';
import { HttpError } from './errors.js';

const derive = promisify(scrypt);
const COOKIE = 'uum_session';
const TTL = 8 * 60 * 60 * 1000;
const WINDOW = 15 * 60 * 1000;
const ATTEMPTS = 12;
const dummySalt = randomBytes(16);
const dummyHash = randomBytes(64);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const cookieOptions = (secure: boolean) => ({ httpOnly: true, secure, sameSite: 'lax' as const, path: '/' });

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
}

const profileSelect = `
  SELECT u.id, u.name, u.email, u.role, u.institutional_id AS institutionalId,
    l.department, l.office, st.programme FROM users u
  LEFT JOIN lecturers l ON l.user_id = u.id LEFT JOIN students st ON st.user_id = u.id`;

function sessionToken(req: Request) {
  const entry = req.headers.cookie?.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${COOKIE}=`));
  const value = entry?.slice(COOKIE.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}

export function sessionProfile(db: DatabaseSync, req: Request) {
  const token = sessionToken(req);
  if (!token) return null;
  return db.prepare(`${profileSelect} JOIN sessions s ON s.user_id = u.id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(digest(token), new Date().toISOString()) as unknown as Profile | undefined ?? null;
}

export function loginService(db: DatabaseSync, secure: boolean) {
  const attempts = new Map<string, { count: number; expires: number }>();
  return async (req: Request, res: Response, email: string, password: string) => {
    const now = Date.now();
    for (const [key, entry] of attempts) if (entry.expires <= now) attempts.delete(key);
    const key = req.ip || 'local';
    const entry = attempts.get(key) || { count: 0, expires: now + WINDOW };
    if (entry.count >= ATTEMPTS || (attempts.size >= 10_000 && !attempts.has(key))) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((entry.expires - now) / 1000))));
      throw new HttpError(429, 'Too many sign-in attempts. Try again in a few minutes.');
    }
    entry.count++;
    attempts.set(key, entry);
    const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email) as { id: number; password_hash: string } | undefined;
    const [, salt, expected] = row?.password_hash.split(':') ?? [];
    const actual = await derive(password, salt ? Buffer.from(salt, 'hex') : dummySalt, 64) as Buffer;
    const match = timingSafeEqual(actual, expected ? Buffer.from(expected, 'hex') : dummyHash);
    if (!row || !match) throw new HttpError(401, 'Email or password is incorrect.');
    entry.count--;
    const previous = sessionToken(req);
    if (previous) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(previous));
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date(now).toISOString());
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), row.id, new Date(now + TTL).toISOString());
    res.cookie(COOKIE, token, { ...cookieOptions(secure), maxAge: TTL });
    return db.prepare(`${profileSelect} WHERE u.id = ?`).get(row.id) as unknown as Profile;
  };
}

export function logout(db: DatabaseSync, req: Request, res: Response, secure: boolean) {
  const token = sessionToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(token));
  res.clearCookie(COOKIE, cookieOptions(secure));
}
