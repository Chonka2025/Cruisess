import crypto from 'node:crypto';
import { Router } from 'express';
import { one, query } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { audit } from '../utils/audit.js';
import { badRequest, conflict, unauthorized } from '../utils/errors.js';
import {
  hashToken,
  REFRESH_COOKIE
} from '../utils/tokens.js';
import {
  clearRefreshCookie,
  issueSession,
  revokeAllUserTokens,
  revokeRefreshToken
} from '../services/session.js';
import { sendPasswordResetEmail } from '../services/mailer.js';
import { hashPassword, verifyPassword } from '../services/passwords.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema
} from '../validators/schemas.js';

export const authRouter = Router();

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  fullName: user.full_name,
  phone: user.phone,
  role: user.role,
  createdAt: user.created_at
});

authRouter.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const { email, password, fullName, phone } = req.body;

    const existing = await one('SELECT id FROM users WHERE email = $1', [email]);
    if (existing) throw conflict('Пользователь с таким e-mail уже зарегистрирован');

    const passwordHash = await hashPassword(password);
    const user = await one(
      `INSERT INTO users (email, password_hash, full_name, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name, phone, role, created_at`,
      [email, passwordHash, fullName, phone || null]
    );

    const accessToken = await issueSession(user, req, res);
    await audit({
      userId: user.id,
      action: 'user_registered',
      entity: 'user',
      entityId: user.id,
      ip: req.ip
    });

    res.status(201).json({ user: publicUser(user), accessToken });
  })
);

authRouter.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await one('SELECT * FROM users WHERE email = $1', [email]);

    let valid = false;
    if (user) {
      try {
        valid = await verifyPassword(user.password_hash, password);
      } catch {
        valid = false;
      }
    }

    if (!user || !valid) {
      await audit({
        userId: user?.id ?? null,
        action: 'login_failed',
        entity: 'user',
        entityId: user?.id ?? null,
        ip: req.ip,
        details: { email }
      });
      throw unauthorized('Неверный e-mail или пароль');
    }

    const accessToken = await issueSession(user, req, res);
    await audit({
      userId: user.id,
      action: 'login_success',
      entity: 'user',
      entityId: user.id,
      ip: req.ip
    });

    res.json({ user: publicUser(user), accessToken });
  })
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw unauthorized('Сессия не найдена');

    const tokenHash = hashToken(token);
    const row = await one(
      `SELECT rt.id, rt.user_id, u.id AS uid, u.email, u.full_name, u.phone,
              u.role, u.created_at
         FROM refresh_tokens rt
         JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = $1
          AND rt.revoked_at IS NULL
          AND rt.expires_at > now()`,
      [tokenHash]
    );

    if (!row) {
      clearRefreshCookie(res);
      throw unauthorized('Сессия истекла, войдите снова');
    }

    await revokeRefreshToken(tokenHash);
    const user = {
      id: row.uid,
      email: row.email,
      full_name: row.full_name,
      phone: row.phone,
      role: row.role,
      created_at: row.created_at
    };
    const accessToken = await issueSession(user, req, res);
    res.json({ user: publicUser(user), accessToken });
  })
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (token) await revokeRefreshToken(hashToken(token));
    clearRefreshCookie(res);
    res.status(204).end();
  })
);

authRouter.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await one('SELECT id, email, full_name FROM users WHERE email = $1', [email]);

    if (user) {
      const token = crypto.randomBytes(32).toString('base64url');
      await query(
        `INSERT INTO password_resets (token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + interval '1 hour')`,
        [hashToken(token), user.id]
      );
      await sendPasswordResetEmail(user, token);
      await audit({
        userId: user.id,
        action: 'password_reset_requested',
        entity: 'user',
        entityId: user.id,
        ip: req.ip
      });
    }

    // Ответ не раскрывает, существует ли учётная запись
    res.json({
      message: 'Если учётная запись существует, письмо со ссылкой отправлено'
    });
  })
);

authRouter.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body;
    const row = await one(
      `SELECT token_hash, user_id
         FROM password_resets
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
      [hashToken(token)]
    );
    if (!row) throw badRequest('Ссылка недействительна или истекла');

    const passwordHash = await hashPassword(password);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      passwordHash,
      row.user_id
    ]);
    await query('UPDATE password_resets SET used_at = now() WHERE token_hash = $1', [
      row.token_hash
    ]);
    await revokeAllUserTokens(row.user_id);
    await audit({
      userId: row.user_id,
      action: 'password_reset_completed',
      entity: 'user',
      entityId: row.user_id,
      ip: req.ip
    });

    res.json({ message: 'Пароль изменён. Войдите с новым паролем.' });
  })
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ user: publicUser(req.user) });
  })
);
