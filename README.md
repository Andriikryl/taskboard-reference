# taskboard-reference

Эталонная реализация сквозного проекта курса «Фулстек для фронтендера: от продукта до SRE».

| Путь | Что внутри |
|---|---|
| `api` | Fastify + Postgres, `/healthz`, `/readyz`, метрики Prometheus, fault injection, тесты |
| `web` | React + TanStack Query, оптимистичные апдейты, тесты Vitest |
| `docker-compose.yml` | web, api, Postgres, Prometheus, Grafana |
| `ops` | SLO-алерты (burn rate), k6-нагрузка, Grafana (datasource и дашборд «Taskboard: сервис и SLO») |
| `runbooks` | Runbook'и для алертов |
| `k8s` | Deployment, Service, PDB, HPA |
| `.github/workflows` | CI: тесты, сборка, образы в ghcr.io |

## Быстрый старт
```bash
cd api && npm ci && npm test            # in-memory, без БД
cd ../web && npm ci && npm test && npm run build
cd .. && docker compose up --build      # web :8080 · api :3000 · prometheus :9090 · grafana :3001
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
Проверено: тесты API (5) и web (3), `tsc`, `vite build`, зелёный CI на GitHub, `docker compose up --build` целиком (web → nginx → API → Postgres, данные переживают рестарт, образ не от root), загрузка правил и целей Prometheus, учение с `FAULT_ERROR_RATE=0.3` + k6: сработал `ErrorBudgetFastBurn`, дашборд Grafana подхватывается автоматически, все его запросы возвращают данные.
Не проверено: применение `k8s/api.yaml` к кластеру (в нём образ `ghcr.io/OWNER/REPO/api:TAG` — заглушка), закрытие алерта после восстановления, алерты `HighLatencyP95` и `ApiDown`.
