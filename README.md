# taskboard-reference

Эталонная реализация сквозного проекта курса «Фулстек для фронтендера: от продукта до SRE».

| Путь | Что внутри |
|---|---|
| `api` | Fastify + Postgres, `/healthz`, `/readyz`, метрики Prometheus, fault injection, тесты |
| `web` | React + TanStack Query, оптимистичные апдейты, тесты Vitest |
| `docker-compose.yml` | web, api, Postgres, Prometheus, Grafana |
| `ops` | SLO-алерты (burn rate), k6-нагрузка, datasource Grafana |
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
docker run --rm -i --network host grafana/k6 run - < ops/k6/load.js
```

## Статус проверки
Проверено: тесты API (5) и web (3), `tsc`, `vite build`, ручной запуск API (метрики, fault injection), валидность YAML, `docker compose config`.
Не проверено: `docker compose up` целиком, применение `k8s/api.yaml` к кластеру, срабатывание алертов, GitHub Actions. В `k8s/api.yaml` образ `ghcr.io/OWNER/REPO/api:TAG` — заглушка.

Курс: репозиторий `fullstack-sre-course`.
