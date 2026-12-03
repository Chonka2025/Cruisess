import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const REFRESH_COOKIE = 'rc_refresh';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, email: user.email },
    config.jwtSecret,
    { expiresIn: config.accessTokenTtl, issuer: 'river-cruises' }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret, { issuer: 'river-cruises' });
}

export function createRefreshToken() {
  const token = crypto.randomBytes(48).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/api/auth',
    maxAge: config.refreshTokenDays * 24 * 60 * 60 * 1000
  };
}

export function refreshExpiresAt() {
  return new Date(Date.now() + config.refreshTokenDays * 24 * 60 * 60 * 1000);
}
