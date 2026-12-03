import { query } from '../db/pool.js';
import {
  createRefreshToken,
  refreshCookieOptions,
  refreshExpiresAt,
  REFRESH_COOKIE,
  signAccessToken
} from '../utils/tokens.js';

export async function issueSession(user, req, res) {
  const accessToken = signAccessToken(user);
  const { token, hash } = createRefreshToken();

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, user_agent, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [user.id, hash, req.get('user-agent') || null, refreshExpiresAt()]
  );

  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
  return accessToken;
}

export async function revokeRefreshToken(hash) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = now()
      WHERE token_hash = $1 AND revoked_at IS NULL`,
    [hash]
  );
}

export async function revokeAllUserTokens(userId) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = now()
      WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
}
