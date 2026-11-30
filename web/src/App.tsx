import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Task } from './api';

export function App() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const tasks = useQuery({ queryKey: ['tasks'], queryFn: api.list });

  const refresh = () => qc.invalidateQueries({ queryKey: ['tasks'] });
  const create = useMutation({ mutationFn: api.create, onSuccess: () => { setTitle(''); refresh(); } });
  const remove = useMutation({ mutationFn: api.remove, onSuccess: refresh });

  // оптимистичное обновление (модуль 04)
  const toggle = useMutation({
    mutationFn: api.toggle,
    onMutate: async (t: Task) => {
      await qc.cancelQueries({ queryKey: ['tasks'] });
      const prev = qc.getQueryData<Task[]>(['tasks']);
      qc.setQueryData<Task[]>(['tasks'], (old) => old?.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
      return { prev };
    },
    onError: (_e, _t, ctx) => qc.setQueryData(['tasks'], ctx?.prev),
    onSettled: refresh,
  });

  return (
    <main style={{ maxWidth: 480, margin: '2rem auto', fontFamily: 'system-ui' }}>
      <h1>Taskboard</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (title.trim()) create.mutate(title); }}>
        <input aria-label="Новая задача" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Что нужно сделать?" />
        <button type="submit" disabled={create.isPending}>Добавить</button>
      </form>
      {create.isError && <p role="alert">Не удалось создать задачу</p>}
      {tasks.isPending && <p>Загрузка…</p>}
      {tasks.isError && <p role="alert">Ошибка загрузки. <button onClick={() => tasks.refetch()}>Повторить</button></p>}
      <ul>
        {tasks.data?.map((t) => (
          <li key={t.id}>
            <label style={{ textDecoration: t.done ? 'line-through' : 'none' }}>
              <input type="checkbox" checked={t.done} onChange={() => toggle.mutate(t)} /> {t.title}
            </label>{' '}
            <button aria-label={`Удалить ${t.title}`} onClick={() => remove.mutate(t.id)}>×</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
