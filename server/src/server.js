import { app } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('[db] подключение установлено');
  } catch (error) {
    console.error('[db] не удалось подключиться:', error.message);
    console.error('[db] проверьте переменные DB_* и запустите PostgreSQL');
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log(`[server] http://localhost:${config.port} (${config.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`[server] получен ${signal}, завершение...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
