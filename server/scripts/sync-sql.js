import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(serverRoot, '..');

const schema = await fs.readFile(path.join(serverRoot, 'migrations', '001_schema.sql'), 'utf8');
const seed = await fs.readFile(path.join(serverRoot, 'migrations', '002_seed.sql'), 'utf8');

const header = (title) =>
  `-- ${title}\n-- Файл сгенерирован из server/migrations. Не редактировать вручную.\n\n`;

await fs.writeFile(path.join(projectRoot, 'sql', 'schema.sql'), header('Схема БД ИС «Речные круизы»') + schema);
await fs.writeFile(path.join(projectRoot, 'sql', 'seed.sql'), header('Демонстрационные данные ИС «Речные круизы»') + seed);

console.log('[sql] sql/schema.sql и sql/seed.sql обновлены');
