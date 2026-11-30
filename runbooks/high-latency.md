# Runbook: HighLatencyP95

**Симптом:** p95 `/api/*` > 300 мс более 5 минут.

1. Какой роут? `histogram_quantile(0.95, sum by (le,route) (rate(http_request_duration_seconds_bucket[5m])))`
2. Нагрузка выросла? `sum(rate(http_request_duration_seconds_count[1m]))` vs. обычный уровень.
3. БД: медленные запросы, блокировки, не хватает индекса (`EXPLAIN ANALYZE`).
4. Event-loop lag / CPU / память: `process_cpu_seconds_total`, `nodejs_eventloop_lag_seconds`.
5. Смягчение: масштабировать (HPA/реплики), откатить деплой, включить кэш/ограничить дорогие запросы.
