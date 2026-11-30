export interface Task { id: string; title: string; done: boolean; createdAt: string }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    // content-type только когда есть тело: DELETE без тела с этим заголовком Fastify отклоняет (400)
    headers: { ...(init?.body ? { 'content-type': 'application/json' } : {}), ...init?.headers },
  });
  if (!res.ok) throw new ApiError(res.status, `HTTP ${res.status}`);
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  list: () => request<Task[]>('/tasks'),
  create: (title: string) => request<Task>('/tasks', { method: 'POST', body: JSON.stringify({ title }) }),
  toggle: (t: Task) => request<Task>(`/tasks/${t.id}`, { method: 'PATCH', body: JSON.stringify({ done: !t.done }) }),
  remove: (id: string) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),
};
