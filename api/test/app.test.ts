import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.ts';
import { MemoryRepo } from '../src/repo.ts';

const make = (faults?: { latencyMs: number; errorRate: number }) => buildApp({ repo: new MemoryRepo(), faults });

test('CRUD задач', async () => {
  const app = make();
  const created = await app.inject({ method: 'POST', url: '/api/tasks', payload: { title: ' Купить молоко ' } });
  assert.equal(created.statusCode, 201);
  const task = created.json();
  assert.equal(task.title, 'Купить молоко');
  assert.equal(task.done, false);

  const patched = await app.inject({ method: 'PATCH', url: `/api/tasks/${task.id}`, payload: { done: true } });
  assert.equal(patched.json().done, true);

  const list = await app.inject({ method: 'GET', url: '/api/tasks' });
  assert.equal(list.json().length, 1);

  assert.equal((await app.inject({ method: 'DELETE', url: `/api/tasks/${task.id}` })).statusCode, 204);
  assert.equal((await app.inject({ method: 'DELETE', url: `/api/tasks/${task.id}` })).statusCode, 404);
});

test('валидация: пустой title и лишние поля -> 400', async () => {
  const app = make();
  for (const payload of [{ title: '' }, {}, { title: 'x', evil: 1 }]) {
    const r = await app.inject({ method: 'POST', url: '/api/tasks', payload });
    assert.equal(r.statusCode, 400);
  }
});

test('health, ready и метрики', async () => {
  const app = make();
  assert.equal((await app.inject('/healthz')).statusCode, 200);
  assert.equal((await app.inject('/readyz')).statusCode, 200);
  await app.inject('/api/tasks');
  const m = (await app.inject('/metrics')).body;
  assert.match(m, /http_request_duration_seconds_bucket\{.*route="\/api\/tasks".*\}/);
});

test('readyz = 503, если БД недоступна', async () => {
  const repo = new MemoryRepo();
  repo.ping = async () => { throw new Error('db down'); };
  const app = buildApp({ repo });
  assert.equal((await app.inject('/readyz')).statusCode, 503);
  assert.equal((await app.inject('/healthz')).statusCode, 200); // liveness не зависит от БД
});

test('fault injection: errorRate=1 даёт 500', async () => {
  const app = make({ latencyMs: 0, errorRate: 1 });
  assert.equal((await app.inject('/api/tasks')).statusCode, 500);
  assert.equal((await app.inject('/healthz')).statusCode, 200);
});
