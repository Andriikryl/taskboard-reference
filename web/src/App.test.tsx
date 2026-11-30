import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';

afterEach(() => vi.restoreAllMocks());

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
}

test('показывает задачи с сервера', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true, status: 200,
    json: async () => [{ id: '1', title: 'Написать курс', done: false, createdAt: '' }],
  }));
  renderApp();
  expect(await screen.findByText('Написать курс')).toBeTruthy();
});

test('показывает ошибку и кнопку повтора при 500', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) }));
  renderApp();
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Повторить' })).toBeTruthy();
});

test('создание задачи отправляет POST', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] });
  vi.stubGlobal('fetch', fetchMock);
  renderApp();
  await userEvent.type(await screen.findByLabelText('Новая задача'), 'Новая');
  await userEvent.click(screen.getByRole('button', { name: 'Добавить' }));
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
  expect(post?.[0]).toBe('/api/tasks');
});

test('удаление отправляет DELETE без content-type (регрессия: сервер отвечал 400)', async () => {
  const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) =>
    init?.method === 'DELETE'
      ? { ok: true, status: 204, json: async () => undefined }
      : { ok: true, status: 200, json: async () => [{ id: '1', title: 'Удалить меня', done: false, createdAt: '' }] },
  );
  vi.stubGlobal('fetch', fetchMock);
  renderApp();
  await userEvent.click(await screen.findByRole('button', { name: 'Удалить Удалить меня' }));
  const del = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');
  expect(del?.[0]).toBe('/api/tasks/1');
  expect((del?.[1]?.headers as Record<string, string>)['content-type']).toBeUndefined();
});
