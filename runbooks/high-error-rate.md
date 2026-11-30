# Runbook: ErrorBudgetFastBurn / ApiDown

**Симптом:** доля 5xx на `/api/*` выше порога burn-rate 14.4× (SLO 99.5%).
**Влияние:** пользователи не могут читать/создавать задачи.

## 1. Оценить масштаб (≤ 5 мин)
- Prometheus: `sum by (route,status) (rate(http_request_duration_seconds_count{status=~"5.."}[5m]))`
- Все роуты или один? Все инстансы или один?

## 2. Что менялось?
- Последний деплой: `git log -5 --oneline`, вкладка Actions. **Если деплой был < 1 ч назад — откат первым делом.**
- Откат: `kubectl rollout undo deployment/api` (или предыдущий тег в compose).

## 3. Зависимости
- `curl :3000/readyz` → 503 значит БД недоступна: `docker compose ps db`, `docker compose logs db --tail 50`.
- Исчерпан пул? `pg_stat_activity` — `SELECT count(*), state FROM pg_stat_activity GROUP BY state;`

## 4. Инъекция неисправностей?
- `docker compose exec api env | grep FAULT_` — на учениях вернуть `FAULT_ERROR_RATE=0`.

## 5. Эскалация
- Не нашли причину за 15 мин → звать второго инженера, объявить инцидент (см. `modules/10-sre.md`).
