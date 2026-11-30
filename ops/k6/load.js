// Запуск: docker run --rm -i --network host grafana/k6 run - < ops/k6/load.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 20 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.005'],     // то же, что SLO
    http_req_duration: ['p(95)<300'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';
const json = { headers: { 'content-type': 'application/json' } };

export default function () {
  const created = http.post(`${BASE}/api/tasks`, JSON.stringify({ title: `load ${__VU}-${__ITER}` }), json);
  check(created, { 'created 201': (r) => r.status === 201 });
  check(http.get(`${BASE}/api/tasks`), { 'list 200': (r) => r.status === 200 });
  sleep(0.3);
}
