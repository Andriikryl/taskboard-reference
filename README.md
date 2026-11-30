# taskboard-reference

Эталонная реализация сквозного проекта курса «Фулстек для фронтендера: от продукта до SRE».

| Путь | Что внутри |
|---|---|
| `api` | Fastify + Postgres, `/healthz`, `/readyz`, метрики Prometheus, fault injection, тесты |
| `web` | React + TanStack Query, оптимистичные апдейты, тесты Vitest |
| `docs/openapi.yaml` | Контракт API (линтится Redocly в CI) |
| `e2e` | Playwright: сквозные сценарии против поднятого стека |
| `docker-compose.yml` | web, api, Postgres, Prometheus, Grafana |
| `ops` | SLO-алерты (burn rate), k6-нагрузка, Grafana (datasource и дашборд «Taskboard: сервис и SLO») |
| `runbooks` | Runbook'и для алертов |
| `k8s` | Deployment, Service, PDB, HPA |
| `.github/workflows` | CI: тесты, сборка, образы в ghcr.io |

## Быстрый старт
```bash
cd api && npm ci && npm test            # in-memory, без БД
cd ../web && npm ci && npm test && npm run build
cd .. && docker compose up --build -d   # web :8080 · api :3000 · prometheus :9090 · grafana :3001
cd e2e && npm ci && npx playwright install chromium && npx playwright test   # e2e против стека
```

## Учения по надёжности
```bash
FAULT_ERROR_RATE=0.3 docker compose up -d api   # 30% запросов → 500
FAULT_LATENCY_MS=800 docker compose up -d api   # +800 мс на запрос
docker compose stop db                          # отказ БД
# нагрузка; на macOS/Windows host.docker.internal, на Linux добавьте --network host и BASE_URL=http://localhost:3000
docker run --rm -i -e BASE_URL=http://host.docker.internal:3000 grafana/k6 run - < ops/k6/load.js
```

## Статус проверки
Проверено: тесты API (5) и web (4), `tsc`, `vite build`, e2e Playwright (3 сценария, 10 прогонов подряд зелёные), OpenAPI проходит lint, `docker compose up --build` целиком, зелёный CI на GitHub, загрузка правил и целей Prometheus, учения: `FAULT_ERROR_RATE=0.3` + k6 → `ErrorBudgetFastBurn` (≈3 мин), `FAULT_LATENCY_MS=700` + k6 → `HighLatencyP95` (≈6 мин), остановка API → `ApiDown` (≈65 с), `ErrorBudgetSlowBurn` остаётся активным долго из-за окна 6 ч (так и задумано), дашборд Grafana подхватывается автоматически. Схема `k8s/api.yaml` валидна по `kubeconform`.
Не проверено: применение `k8s/api.yaml` к реальному кластеру (образ `ghcr.io/OWNER/REPO/api:TAG` — заглушка).

## Найденные баги (и чему они учат)
- Fastify молча вырезал лишние поля запроса → отключено `removeAdditional`, тест «лишние поля → 400».
- Фронт слал `content-type: application/json` в DELETE без тела → API отвечал 400, удаление не работало. Unit-тесты это пропустили, поймал e2e. См. модуль 5 курса.
