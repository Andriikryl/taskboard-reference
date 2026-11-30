import Fastify from 'fastify';
import cors from '@fastify/cors';
import client from 'prom-client';
import type { TaskRepo } from './repo.ts';

export interface Faults { latencyMs: number; errorRate: number }
export interface Deps { repo: TaskRepo; faults?: Faults; logger?: boolean }

const uuidParams = {
  type: 'object', required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
} as const;

export function buildApp({ repo, faults = { latencyMs: 0, errorRate: 0 }, logger = false }: Deps) {
  const app = Fastify({
    logger,
    ajv: { customOptions: { removeAdditional: false } }, // строгий контракт: лишние поля -> 400
    genReqId: (req) => (req.headers['x-request-id'] as string) ?? crypto.randomUUID(),
  });

  // --- метрики (модуль 09) ---
  const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });
  const duration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Длительность HTTP-запросов',
    labelNames: ['method', 'route', 'status'] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });
  const tasksCreated = new client.Counter({
    name: 'tasks_created_total', help: 'Бизнес-метрика: созданные задачи', registers: [registry],
  });

  app.addHook('onRequest', async (req) => { (req as any).startAt = process.hrtime.bigint(); });
  app.addHook('onResponse', async (req, reply) => {
    const route = req.routeOptions?.url ?? 'unknown';
    if (route === '/metrics') return;
    const sec = Number(process.hrtime.bigint() - (req as any).startAt) / 1e9;
    duration.labels(req.method, route, String(reply.statusCode)).observe(sec);
  });

  // --- fault injection для учений SRE (модуль 10) ---
  app.addHook('preHandler', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return;
    if (faults.latencyMs > 0) await new Promise((r) => setTimeout(r, faults.latencyMs));
    if (faults.errorRate > 0 && Math.random() < faults.errorRate) {
      return reply.code(500).send({ error: 'injected_fault' });
    }
  });

  app.register(cors, { origin: true });

  // --- health ---
  app.get('/healthz', async () => ({ status: 'ok' })); // liveness: процесс жив
  app.get('/readyz', async (_req, reply) => {          // readiness: зависимости доступны
    try { await repo.ping(); return { status: 'ready' }; }
    catch { return reply.code(503).send({ status: 'not_ready' }); }
  });
  app.get('/metrics', async (_req, reply) => {
    reply.header('content-type', registry.contentType);
    return registry.metrics();
  });

  // --- API ---
  app.get('/api/tasks', async () => repo.list());

  app.post('/api/tasks', {
    schema: { body: { type: 'object', required: ['title'], additionalProperties: false,
      properties: { title: { type: 'string', minLength: 1, maxLength: 200 } } } },
  }, async (req, reply) => {
    const { title } = req.body as { title: string };
    const t = await repo.create(title.trim());
    tasksCreated.inc();
    return reply.code(201).send(t);
  });

  app.patch('/api/tasks/:id', {
    schema: { params: uuidParams, body: { type: 'object', additionalProperties: false, minProperties: 1,
      properties: { title: { type: 'string', minLength: 1, maxLength: 200 }, done: { type: 'boolean' } } } },
  }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const t = await repo.update(id, req.body as { title?: string; done?: boolean });
    return t ?? reply.code(404).send({ error: 'not_found' });
  });

  app.delete('/api/tasks/:id', { schema: { params: uuidParams } }, async (req, reply) => {
    const { id } = req.params as { id: string };
    return (await repo.remove(id)) ? reply.code(204).send() : reply.code(404).send({ error: 'not_found' });
  });

  return app;
}
