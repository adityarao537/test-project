import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app.js';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 3000);
const databasePath = process.env.DATABASE_PATH ?? './data/app.db';

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const app = buildApp({ databasePath, logger: true });

try {
  await app.listen({ host, port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
