import { query } from '../db/pool.js';

/**
 * Просроченные брони не занимают места. Вызывается перед операциями,
 * где важна актуальная доступность.
 */
export async function expireStaleOrders() {
  await query(
    `UPDATE orders
        SET status = 'cancelled', updated_at = now()
      WHERE status = 'pending' AND expires_at < now()`
  );
}

/**
 * Возвращает Map cabinId -> занято пассажиров.
 */
export async function getBookedSeats(cruiseId, client = null) {
  const runner = client ?? { query };
  const { rows } = await runner.query(
    `SELECT cabin_id, COALESCE(sum(passengers_count), 0)::int AS booked
       FROM orders
      WHERE cruise_id = $1
        AND status IN ('pending', 'paid')
        AND (status = 'paid' OR expires_at > now())
      GROUP BY cabin_id`,
    [cruiseId]
  );
  return new Map(rows.map((row) => [Number(row.cabin_id), Number(row.booked)]));
}
