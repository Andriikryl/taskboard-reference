import { test, expect } from '@playwright/test';

const title = () => `e2e ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

test('создать → отметить → перезагрузить → задача на месте → удалить', async ({ page }) => {
  const t = title();
  await page.goto('/');

  await page.getByLabel('Новая задача').fill(t);
  await page.getByRole('button', { name: 'Добавить' }).click();
  const item = page.getByRole('listitem').filter({ hasText: t });
  await expect(item).toBeVisible();

  await item.getByRole('checkbox').click();   // не .check(): оптимистичный апдейт применяется асинхронно
  await expect(item.getByRole('checkbox')).toBeChecked();

  await page.reload();
  const after = page.getByRole('listitem').filter({ hasText: t });
  await expect(after).toBeVisible();
  await expect(after.getByRole('checkbox')).toBeChecked();   // состояние сохранено на сервере

  await after.getByRole('button', { name: `Удалить ${t}` }).click();
  await expect(page.getByRole('listitem').filter({ hasText: t })).toHaveCount(0);
});

test('при 500 от API показывается ошибка и работает «Повторить»', async ({ page }) => {
  let fail = true;
  await page.route('**/api/tasks', (route) => {
    if (route.request().method() === 'GET' && fail) return route.fulfill({ status: 500, body: '{}' });
    return route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 10_000 });   // после ретраев клиента
  fail = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('API: лишние поля отклоняются (контракт)', async ({ request }) => {
  const r = await request.post('/api/tasks', { data: { title: 'x', evil: 1 } });
  expect(r.status()).toBe(400);
});
