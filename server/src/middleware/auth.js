import { one } from '../db/pool.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/tokens.js';

const USER_FIELDS = 'id, email, full_name, phone, role, created_at';

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw unauthorized();
  const token = header.slice(7).trim();
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw unauthorized('Токен недействителен или истёк');
  }
  const user = await one(`SELECT ${USER_FIELDS} FROM users WHERE id = $1`, [payload.sub]);
  if (!user) throw unauthorized('Учётная запись не найдена');
  req.user = user;
  req.auth = payload;
}

export function authenticate(req, res, next) {
  resolveUser(req).then(() => next()).catch(next);
}

export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();
  resolveUser(req).then(() => next()).catch(next);
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}
