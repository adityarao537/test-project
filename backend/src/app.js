import Fastify from 'fastify';
import { DatabaseSync } from 'node:sqlite';

export function buildApp(options = {}) {
  const app = Fastify({ logger: options.logger ?? false });
  const databasePath = options.databasePath ?? process.env.DATABASE_PATH ?? './data/app.db';
  const db = new DatabaseSync(databasePath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      text TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT OR IGNORE INTO messages (id, text) VALUES (1, 'Hello World from the database');
  `);

  const getMessage = db.prepare(
    'SELECT id, text, updated_at AS updatedAt FROM messages WHERE id = 1'
  );
  const updateMessage = db.prepare(`
    UPDATE messages
    SET text = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
    RETURNING id, text, updated_at AS updatedAt
  `);

  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/api/hello', async () => ({
    message: 'Hello World from the backend API',
    databaseMessage: getMessage.get().text
  }));

  app.get('/api/message', async () => getMessage.get());

  app.put('/api/message', {
    schema: {
      body: {
        type: 'object',
        required: ['text'],
        additionalProperties: false,
        properties: {
          text: { type: 'string', minLength: 1, maxLength: 200, pattern: '\\S' }
        }
      }
    }
  }, async (request) => updateMessage.get(request.body.text.trim()));

  app.addHook('onClose', async () => db.close());
  return app;
}
