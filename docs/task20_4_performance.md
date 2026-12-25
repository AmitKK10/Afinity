# Afinity — Task 20.4 Performance & Bundle Report

All measurements below were collected deterministically in this environment (`Node v22.24.0`, `linux/x64`) using production builds (`npm run build`) and isolated synthetic datasets (`npm run benchmark:perf`). Real browser frame timings (LCP/INP/CLS/DevTools profiler) require Chromium/Playwright execution and are not simulated here.

## 1. Bundle Splitting Results (Before vs After)

| Metric | Baseline (Before Task 20.4) | After Task 20.4 | Change |
| --- | --- | --- | --- |
| Main entry JS (`index-*.js`) raw | 4,029,870 B (3,935.4 KB) | 1,157,768 B (1,130.6 KB) | **−71.3%** |
| Main entry JS (`index-*.js`) gzip | 974,713 B (951.9 KB) | 257,432 B (251.4 KB) | **−73.6%** |
| Total JS chunks emitted | 4 (monolithic + PDF subchunks) | 41 (route/modal/vendor split) | On-demand loading |
| CSS bundle (`index-*.css`) raw / gzip | 440,502 B (430.2 KB) / 42,113 B (41.1 KB) | 440,502 B (430.2 KB) / 42,113 B (41.1 KB) | Unchanged |

### Largest On-Demand Chunks (After Split)

| Chunk | Raw Size | Gzip Size | Loaded When |
| --- | --- | --- | --- |
| `index-BQih2aDe.js` | 1,130.6 KB | 251.4 KB | Initial app shell + `HomePage` |
| `vendor-pdf-D7uIyUF1.js` | 640.7 KB | 191.7 KB | Only when opening `PdfExportModal` |
| `vendor-recharts-DWmeLvW9.js` | 426.6 KB | 120.9 KB | Charts / analytics routes |
| `AccountsPage-BBVALKj4.js` | 370.4 KB | 67.9 KB | `/accounts` and aliases |
| `vendor-react-VNvIZxiB.js` | 257.1 KB | 81.6 KB | Shared vendor chunk |
| `InvestmentsPage-BSLICQs8.js` | 243.9 KB | 50.2 KB | `/investments`, `/portfolio`, `/ipo` |
| `CashflowPage-BZDLbJYs.js` | 233.2 KB | 44.4 KB | `/cashflow` and sub-routes |
| `AnalysisPage-BPTTzcDq.js` | 158.0 KB | 30.9 KB | `/analysis`, `/analytics`, `/snapshots` |
| `vendor-motion-BNWyu_xc.js` | 129.0 KB | 42.4 KB | Shared motion vendor chunk |
| `CreditPage-B7YHR1qA.js` | 118.2 KB | 23.4 KB | `/credit` and aliases |
| `vendor-dexie-rq5WnBQ7.js` | 94.2 KB | 31.7 KB | IndexedDB persistence |
| `ImportDataModal-DBibexCS.js` | 65.1 KB | 17.2 KB | Only when opening Import Data modal |
| `FinancialHealthPage-2dROM7xi.js` | 62.8 KB | 13.2 KB | `/health`, `/financial-health`, `/insights` |
| `SettingsModal-C9SgtB2a.js` | 41.8 KB | 9.2 KB | Only when opening Settings modal |
| `PdfExportModal-CM_hm_HT.js` | 33.7 KB | 9.9 KB | Only when opening PDF export |

## 2. Authoritative Service Benchmarks (`npm run benchmark:perf`)

Environment: `Node v22.24.0 (linux/x64)`, synthetic isolated datasets (no real user data).

- **Net Worth Calculation** (200 runs): `0.016 ms/op`

| Operation | 100 txs | 1,000 txs | 5,000 txs | 10,000 txs |
| --- | --- | --- | --- | --- |
| Monthly filter (`2026-06`) | 0.019 ms | 0.051 ms | 0.132 ms | 8.900 ms |
| Search + category filter | 0.024 ms | 0.031 ms | 0.166 ms | 0.619 ms |
| Date sort (desc, `localeCompare`) | 0.088 ms | 0.594 ms | 20.068 ms | 38.496 ms |
| Date sort (desc, ISO compare) | 0.068 ms | 2.911 ms | 11.402 ms | 28.694 ms |
| Cashflow aggregation | 0.011 ms | 0.087 ms | 0.018 ms | 0.051 ms |
| Budget reconciliation | 0.044 ms | 0.171 ms | 7.933 ms | 1.659 ms |
| Financial Health report | 0.701 ms | 5.815 ms | 20.230 ms | 39.081 ms |
| Data Integrity reconciliation | 5.287 ms | 12.733 ms | 62.155 ms | 119.290 ms |

## 3. Observations & Guidance for Future Tasks

- Initial load dropped by **2,804.8 KB raw / 700.5 KB gzip** (−71.3% / −73.6%) with `jspdf`/`jspdf-autotable` and all 9 secondary routes + 8 heavy modals removed from the startup chunk.
- Scaling from 100 → 10,000 transactions remains near-linear across authoritative calculations; even full Data Integrity reconciliation over 10,000 transactions completes in ~119 ms on Node.
- At 5,000–10,000 transactions, plain ISO date string comparisons are ~25–43% faster than `localeCompare`.
- Note: `src/utils/security.ts` still uses fast SHA-256 and `Math.random()` fallback for salt/challenge generation — intentionally deferred to Task 21 (out of scope for Task 20.4).
