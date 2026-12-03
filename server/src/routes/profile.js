import { Router } from 'express';
import { one, query } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { audit } from '../utils/audit.js';
import { badRequest, unauthorized } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../services/passwords.js';
import {
  clearRefreshCookie,
  issueSession,
  revokeAllUserTokens
} from '../services/session.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema
} from '../validators/schemas.js';

export const profileRouter = Router();
profileRouter.use(authenticate);

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  fullName: user.full_name,
  phone: user.phone,
  role: user.role,
  createdAt: user.created_at
});

profileRouter.patch(
  '/',
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const { fullName, phone } = req.body;
    const user = await one(
      `UPDATE users
          SET full_name = COALESCE($1, full_name),
              phone = COALESCE($2, phone)
        WHERE id = $3
        RETURNING id, email, full_name, phone, role, created_at`,
      [fullName ?? null, phone ?? null, req.user.id]
    );

    await audit({
      userId: req.user.id,
      action: 'profile_updated',
      entity: 'user',
      entityId: req.user.id,
      ip: req.ip
    });

    res.json({ user: publicUser(user) });
  })
);

profileRouter.post(
  '/password',
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const row = await one('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);

    const valid = await verifyPassword(row.password_hash, currentPassword);
    if (!valid) throw badRequest('Текущий пароль указан неверно');
    if (currentPassword === newPassword) {
      throw badRequest('Новый пароль должен отличаться от текущего');
    }

    const passwordHash = await hashPassword(newPassword);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      passwordHash,
      req.user.id
    ]);
    await revokeAllUserTokens(req.user.id);
    const accessToken = await issueSession(req.user, req, res);

    await audit({
      userId: req.user.id,
      action: 'password_changed',
      entity: 'user',
      entityId: req.user.id,
      ip: req.ip
    });

    res.json({ message: 'Пароль изменён', accessToken });
  })
);

profileRouter.delete(
  '/',
  validate({ body: deleteAccountSchema }),
  asyncHandler(async (req, res) => {
    const row = await one('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!row) throw unauthorized();

    const valid = await verifyPassword(row.password_hash, req.body.password);
    if (!valid) throw badRequest('Пароль указан неверно');

    await audit({
      userId: req.user.id,
      action: 'account_deleted',
      entity: 'user',
      entityId: req.user.id,
      ip: req.ip,
      details: { email: req.user.email }
    });

    // ON DELETE CASCADE удаляет заказы, платежи, ваучеры, уведомления и токены.
    await query('DELETE FROM users WHERE id = $1', [req.user.id]);
    clearRefreshCookie(res);
    res.status(204).end();
  })
);
