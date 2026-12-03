import { Router } from 'express';
import { many, one, query } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound } from '../utils/errors.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/schemas.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await many(
      `SELECT id, title, message, type, read_at::text AS read_at,
              created_at::text AS created_at
         FROM notifications
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT 50`,
      [req.user.id]
    );
    const unread = rows.filter((row) => !row.read_at).length;

    res.json({
      items: rows.map((row) => ({
        id: Number(row.id),
        title: row.title,
        message: row.message,
        type: row.type,
        read: Boolean(row.read_at),
        readAt: row.read_at,
        createdAt: row.created_at
      })),
      unread
    });
  })
);

notificationsRouter.post(
  '/:id/read',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const row = await one(
      `UPDATE notifications SET read_at = COALESCE(read_at, now())
        WHERE id = $1 AND user_id = $2
        RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (!row) throw notFound('Уведомление не найдено');
    res.json({ message: 'Отмечено прочитанным' });
  })
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await query(
      `UPDATE notifications SET read_at = now()
        WHERE user_id = $1 AND read_at IS NULL`,
      [req.user.id]
    );
    res.json({ message: 'Все уведомления прочитаны' });
  })
);
