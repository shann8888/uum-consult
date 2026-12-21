import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { cpus, platform, release, totalmem } from 'node:os';
import { openDatabase, atomic } from '../server/db.js';
import { createApp } from '../server/app.js';
import { seedDemo } from '../server/seed.js';
import { localDate, shiftDay, toUtc } from '../shared/time.js';

mkdirSync('data', { recursive: true });
const dir = mkdtempSync(resolve('data', 'performance-'));
const db = openDatabase(resolve(dir, 'benchmark.sqlite'));
seedDemo(db);
const sessions: { cookie: string; slotId: number }[] = [];
const participants = 100;
atomic(db, () => {
  const hash = String(db.prepare('SELECT password_hash FROM users WHERE id=1').get()?.password_hash);
  const slot = db.prepare(`INSERT INTO slots (lecturer_id, starts_at, ends_at, mode, meeting_link)
    VALUES (3, ?, ?, 'Online', 'https://example.com/benchmark')`);
  for (let i = 0; i < participants; i++) {
    const id = i + 100;
    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const date = shiftDay(localDate(), i + 25);
    db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, 'Student', ?)").run(id, `perf${id}@student.example`, 'Performance fixture', `PERF${id}`, hash);
    db.prepare("INSERT INTO students VALUES (?, 'Performance fixture')").run(id);
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(tokenHash, id, new Date(Date.now() + 3_600_000).toISOString());
    sessions.push({ cookie: `uum_session=${token}`, slotId: Number(slot.run(toUtc(date, '10:00'), toUtc(date, '10:30')).lastInsertRowid) });
  }
});
const server = createApp(db).listen(0, '127.0.0.1');
try {
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No loopback port assigned.');
  const base = `http://127.0.0.1:${address.port}/api`;

  async function measure(method: 'GET' | 'POST', path: string, expected: number) {
    const timings = await Promise.all(sessions.map(async ({ cookie, slotId }) => {
      const start = performance.now();
      try {
        const response = await fetch(`${base}${path}`, {
          method, headers: { Cookie: cookie, ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
          body: method === 'POST' ? JSON.stringify({ slotId, topic: 'Performance check' }) : undefined,
        });
        await response.text();
        return { ms: performance.now() - start, status: response.status };
      } catch {
        return { ms: performance.now() - start, status: 0 };
      }
    }));
    timings.sort((a, b) => a.ms - b.ms);
    return {
      method, path, requests: timings.length, expected, errors: timings.filter((entry) => entry.status !== expected).length,
      within2s: timings.filter((entry) => entry.ms <= 2000 && entry.status === expected).length,
      p50ms: Number(timings[Math.ceil(timings.length * 0.50) - 1].ms.toFixed(2)),
      p95ms: Number(timings[Math.ceil(timings.length * 0.95) - 1].ms.toFixed(2)),
      maxms: Number(timings.at(-1)!.ms.toFixed(2)),
    };
  }

  const result = {
    timestampUtc: new Date().toISOString(), platform: platform(), osRelease: release(), node: process.version,
    cpu: cpus()[0]?.model, logicalCpus: cpus().length, systemMemoryGiB: Number((totalmem() / 2**30).toFixed(1)),
    workload: 'Two separate 100-user loopback bursts using unique authenticated sessions and SQLite WAL on disk. No load-balancer, TLS, internet latency or browser rendering.',
    runs: [await measure('GET', '/slots', 200), await measure('POST', '/appointments', 201)],
  };
  console.log(JSON.stringify(result, null, 2));
  if (result.runs.some((item) => item.within2s < 95 || item.errors > 0)) process.exitCode = 1;
} finally {
  await new Promise<void>((done) => server.close(() => done()));
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
