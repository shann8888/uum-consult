import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEMO_FILE, openDatabase } from './db.js';
import { seedDemo } from './seed.js';

const [command, confirmation] = process.argv.slice(2);
const file = resolve(process.env.DATA_FILE || DEMO_FILE);
if (!['migrate', 'seed', 'reset-demo'].includes(command)) throw new Error('Use migrate, seed or reset-demo.');
if (command !== 'migrate' && file !== DEMO_FILE) throw new Error('Seeding and reset target only data/demo.sqlite.');
if (command === 'reset-demo' && (confirmation !== '--confirm' || !existsSync(DEMO_FILE))) {
  throw new Error('For an existing demo only, run npm run db:reset:demo -- --confirm to replace demo rows.');
}
const db = openDatabase(file);
try {
  if (command !== 'migrate') seedDemo(db, command === 'reset-demo');
  console.log(`${command}: ${file}`);
} finally {
  db.close();
}
