import { query } from '../db/pool.js';

/**
 * Запись события безопасности в audit_log.
 * Никогда не прерывает основной сценарий: ошибка аудита только логируется.
 */
export async function audit({
  userId = null,
  action,
  entity = null,
  entityId = null,
  ip = null,
  details = {}
}) {
  try {
    await query(
      `INSERT INTO audit_log (user_id, action, entity, entity_id, ip, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, action, entity, entityId === null ? null : String(entityId), ip, details]
    );
  } catch (error) {
    console.error('[audit] не удалось записать событие:', error.message);
  }
}
