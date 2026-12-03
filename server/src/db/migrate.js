import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'migrations'
);

async function run() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  // Демо-данные (002_seed.sql) можно отключить для чистой установки:
  // SEED_DEMO=false npm run migrate
  const seedDemo = process.env.SEED_DEMO !== 'false';

  for (const file of files) {
    if (!seedDemo && file.includes('_seed')) {
      console.log(`[migrate] ${file}: пропущена (SEED_DEMO=false)`);
      continue;
    }
    const { rows } = await pool.query(
      'SELECT 1 FROM schema_migrations WHERE name = $1',
      [file]
    );
    if (rows.length > 0) {
      console.log(`[migrate] ${file}: уже применена`);
      continue;
    }

    const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`[migrate] ${file}: применена`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`[migrate] ${file}: ошибка — ${error.message}`);
      throw error;
    } finally {
      client.release();
    }
  }

  console.log('[migrate] готово');
  await pool.end();
}

run().catch(async (error) => {
  console.error(error);
  await pool.end().catch(() => {});
  process.exit(1);
});
