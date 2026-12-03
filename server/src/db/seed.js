import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const seedFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'migrations',
  '002_seed.sql'
);

const force = process.argv.includes('--force');

async function run() {
  const { rows } = await pool.query('SELECT count(*)::int AS count FROM users');
  if (rows[0].count > 0 && !force) {
    console.log('[seed] данные уже есть, пропуск (для перезаписи: npm run seed -- --force)');
    await pool.end();
    return;
  }

  const sql = await fs.readFile(seedFile, 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (force) {
      await client.query(`
        TRUNCATE audit_log, notifications, vouchers, payments, order_services,
                 orders, reviews, promo_codes, services, cruises, stops, routes,
                 ports, cabins, decks, ships, password_resets, refresh_tokens, users
        RESTART IDENTITY CASCADE
      `);
    }
    await client.query(sql);
    await client.query('COMMIT');
    console.log('[seed] демонстрационные данные загружены');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`[seed] ошибка — ${error.message}`);
    throw error;
  } finally {
    client.release();
  }

  await pool.end();
}

run().catch(async (error) => {
  console.error(error);
  await pool.end().catch(() => {});
  process.exit(1);
});
