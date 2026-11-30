import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { buildApp } from './app.ts';
import { MemoryRepo, PgRepo, type TaskRepo } from './repo.ts';

const port = Number(process.env.PORT ?? 3000);
const faults = {
  latencyMs: Number(process.env.FAULT_LATENCY_MS ?? 0),
  errorRate: Number(process.env.FAULT_ERROR_RATE ?? 0),
};

let repo: TaskRepo = new MemoryRepo();
let pool: pg.Pool | undefined;

if (process.env.DATABASE_URL) {
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  const dir = join(import.meta.dirname, '..', 'migrations');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await pool.query(readFileSync(join(dir, f), 'utf8')); // миграции идемпотентны (IF NOT EXISTS)
  }
  repo = new PgRepo(pool);
}

const app = buildApp({ repo, faults, logger: true });

const stop = async (sig: string) => {
  app.log.info({ sig }, 'graceful shutdown');
  await app.close();      // перестать принимать, дождаться текущих запросов
  await pool?.end();
  process.exit(0);
};
process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));

await app.listen({ port, host: '0.0.0.0' });
