import express from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { seedDemo } from './seed.js';

const dev = process.argv.includes('--dev');
const db = openDatabase();
if (process.argv.includes('--seed-demo')) {
  if (process.env.DATA_FILE !== ':memory:') throw new Error('--seed-demo is reserved for the in-memory browser fixture.');
  seedDemo(db);
}
const app = createApp(db, { secure: process.env.COOKIE_SECURE === '1', origin: process.env.APP_ORIGIN, dev });
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';

if (dev) {
  // A variable here keeps the optional development dependency out of the production startup path.
  const devModule = 'vite';
  const { createServer } = await import(devModule) as typeof import('vite');
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  const html = resolve('dist/index.html');
  if (!existsSync(html)) throw new Error('Run npm run build before npm start.');
  app.use(express.static(resolve('dist')));
  app.get('/{*path}', (_req, res) => { res.sendFile(html); });
}

const listener = app.listen(port, host, () => console.log(`UUM Consult is running on http://${host}:${port}`));
for (const event of ['SIGINT', 'SIGTERM'] as const) process.on(event, () => {
  listener.close(() => { db.close(); process.exit(0); });
});
