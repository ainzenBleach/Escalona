/**
 * Servidor Escalona
 *
 * API REST com Hono + SQLite
 */

import { Hono } from 'hono';

const app = new Hono();

// Rota de saúde
app.get('/health', (c) => c.json({ status: 'ok' }));

// Rota raiz
app.get('/', (c) => c.json({
  name: 'Escalona',
  version: '0.1.0',
  api: 'http://localhost:3737/api/v1'
}));

export default app;