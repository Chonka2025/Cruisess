import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Не задана переменная окружения ${name}`);
  }
  return value;
}

const jwtSecret = required(
  'JWT_SECRET',
  isProd ? undefined : 'dev-only-secret-change-me-please-32chars'
);

if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET в production должен быть не короче 32 символов');
}

export const config = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT || 3000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  publicUrl: process.env.PUBLIC_URL || 'http://localhost:8080',
  jwtSecret,
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '1h',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 7),
  argon2: {
    memoryCost: Number(process.env.ARGON2_MEMORY || 19456),
    timeCost: Number(process.env.ARGON2_TIME || 2),
    parallelism: Number(process.env.ARGON2_PARALLELISM || 1)
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'river_cruises',
    user: process.env.DB_USER || 'river_user',
    password: process.env.DB_PASSWORD || 'river_password',
    ssl: process.env.DB_SSL === 'true'
  },
  serverRoot,
  uploadsDir: process.env.UPLOADS_DIR || path.join(serverRoot, 'uploads'),
  mailDir: process.env.MAIL_DIR || path.join(serverRoot, 'var', 'mail'),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 2 * 1024 * 1024),
  trustProxy: process.env.TRUST_PROXY === 'true'
};
