/**
 * Servidor Escalona
 *
 * API REST com Hono + SQLite
 */

import { createApp, openDB, applyMigrations, MAX_EMPLOYEES } from './app';

const db = openDB();
applyMigrations(db);

const app = createApp(db);

// Get port from PORT env var or default to 3737
const port = parseInt(process.env.PORT || '3737', 10);

const server = Bun.serve({ port, fetch: app.fetch });

console.log(`Servidor Escalona rodando em http://localhost:${server.port}`);
console.log(`Limite de funcionários: ${MAX_EMPLOYEES}`);