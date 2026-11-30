import { randomUUID } from 'node:crypto';
import pg from 'pg';

export interface Task { id: string; title: string; done: boolean; createdAt: string }
export type TaskPatch = { title?: string; done?: boolean };

export interface TaskRepo {
  list(): Promise<Task[]>;
  create(title: string): Promise<Task>;
  update(id: string, patch: TaskPatch): Promise<Task | null>;
  remove(id: string): Promise<boolean>;
  ping(): Promise<void>;
}

export class MemoryRepo implements TaskRepo {
  private items = new Map<string, Task>();
  async list() { return [...this.items.values()]; }
  async create(title: string) {
    const t: Task = { id: randomUUID(), title, done: false, createdAt: new Date().toISOString() };
    this.items.set(t.id, t);
    return t;
  }
  async update(id: string, patch: TaskPatch) {
    const t = this.items.get(id);
    if (!t) return null;
    const next = { ...t, ...patch };
    this.items.set(id, next);
    return next;
  }
  async remove(id: string) { return this.items.delete(id); }
  async ping() {}
}

type Row = { id: string; title: string; done: boolean; created_at: Date };
const toTask = (r: Row): Task => ({ id: r.id, title: r.title, done: r.done, createdAt: r.created_at.toISOString() });

export class PgRepo implements TaskRepo {
  constructor(private pool: pg.Pool) {}
  async list() {
    const { rows } = await this.pool.query<Row>('SELECT * FROM tasks ORDER BY created_at DESC LIMIT 500');
    return rows.map(toTask);
  }
  async create(title: string) {
    const { rows } = await this.pool.query<Row>('INSERT INTO tasks (title) VALUES ($1) RETURNING *', [title]);
    return toTask(rows[0]);
  }
  async update(id: string, patch: TaskPatch) {
    const { rows } = await this.pool.query<Row>(
      'UPDATE tasks SET title = COALESCE($2, title), done = COALESCE($3, done) WHERE id = $1 RETURNING *',
      [id, patch.title ?? null, patch.done ?? null],
    );
    return rows[0] ? toTask(rows[0]) : null;
  }
  async remove(id: string) {
    const r = await this.pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    return (r.rowCount ?? 0) > 0;
  }
  async ping() { await this.pool.query('SELECT 1'); }
}
