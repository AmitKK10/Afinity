# Afinity Testing Guide

This document describes Afinity's automated testing pyramid, isolated IndexedDB strategy, performance benchmarks, and Playwright browser QA setup.

## Test Commands

| Command | Scope |
| --- | --- |
| `npm test` | Runs all Node/tsx automated suites (`task20_2_dataSafety`, `task20_4_accounting`, `task20_4_concurrency`) |
| `npm run test:unit` | Runs concurrency, mutex, double-submit guard, and unsaved-form SW safety tests |
| `npm run test:integration` | Runs isolated `fake-indexeddb` data safety, backup/restore, and full accounting regression tests |
| `npm run benchmark:perf` | Runs deterministic performance benchmarks across Net Worth and 100 / 1,000 / 5,000 / 10,000 transactions |
| `npm run test:e2e` | Runs Playwright Chromium E2E tests (requires `@playwright/test` + Chromium binaries) |
| `npm run test:all` | Runs `npm test && npm run lint && npm run build` |
| `npm run lint` | Runs `tsc --noEmit` across application code, tests, and scripts |
| `npm run build` | Builds the Vite production bundle and server bundle |

## Automated Suites

1. **`tests/task20_2_dataSafety.test.ts`** — 6 permanent data-safety regression groups covering backup/restore validation, credential preservation, atomic rollback, CSV formula-injection neutralization, and import integrity.
2. **`tests/task20_4_accounting.test.ts`** — 11 accounting regression groups (A–K) covering real `repository` mutations on isolated `fake-indexeddb`: income/expense, transfers, refunds, investment contributions, credit card payments, Khatabook settlements, recurring skips, budget-vs-actual reconciliation, goal progress, and authoritative Net Worth invariants.
3. **`tests/task20_4_concurrency.test.ts`** — 4 concurrency/safety test groups covering in-process mutex + error recovery, Web Locks cross-tab coordination, synchronous double-submit guards, and unsaved-form SW update protection.
4. **`tests/e2e/afinity.spec.ts`** — Runnable Playwright E2E regression suite covering primary routes, route aliases, zero duplicate `₹₹`, skip-link & zoom accessibility, `quick_update` shortcut handling, horizontal overflow across 9 viewports (`320×568` to `1440×900`), service worker offline serving, and lazy chunk isolation (`vendor-pdf` not eagerly loaded).

## Safety & Isolation Rules

- All automated database tests import `fake-indexeddb/auto` and run strictly in memory against synthetic fixtures.
- **Never** point automated tests or destructive scripts at a real browser profile containing personal financial data.
- Production `AfinityDB` schema v11 and all 20 persistent stores are never reset or deleted by any test script.

## Running Playwright Locally or in CI

Playwright/Chromium binaries are not installed in the minimal build container. To run browser verification locally:

```bash
npm install --no-save @playwright/test
npx playwright install --with-deps chromium
npm run build
npm run test:e2e
```

CI execution is configured in `.github/workflows/browser-qa.yml`, which uploads failure screenshots and traces to `playwright-failure-artifacts`.

Manual browser checklist remains available in `docs/task20_3_browser_qa.md`.
