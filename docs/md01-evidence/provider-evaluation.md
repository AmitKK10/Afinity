# MD 01 — Market Data Provider Evaluation & Limitations

Captured: 2027-01-01 (UTC) / IST session verified live via `http://127.0.0.1:3000`.

## Active Zero-Key Providers (Same-Origin Proxy Only)

| Asset Class | Primary Provider | Auth / Key | Latency & Freshness | Verified Exchange Coverage |
|---|---|---|---|---|
| Equities & ETFs (NSE) | Yahoo Finance v8 Chart (`.NS`) via `/api/market-price/stock` | None required | ~15 min delayed during IST hours; previous session close after hours | Verified live: `SBIN.NS`, `RELIANCE.NS`, `TCS.NS`, `HDFCBANK.NS`, `TMPV.NS`, `TMCV.NS`, `NIFTYBEES.NS`, `GOLDBEES.NS` |
| Equities & ETFs (BSE) | Yahoo Finance v8 Chart (`.BO`) via `/api/market-price/stock` | None required | ~15 min delayed during IST hours; previous session close after hours | Verified live: `SBIN.BO`, numeric BSE code `500112` mapped to `SBIN.BO` via allowlist |
| Mutual Funds | AMFI Open API (`api.mfapi.in`) via `/api/market-price/mf` | None required | End-of-day NAV (AMFI `DD-MM-YYYY`); honestly marked `STALE` when older than last completed trading session | Verified live: `122639` (Parag Parikh Flexi Cap Direct Growth) |
| Physical Gold / SGB / Jewellery | Manual Valuation Only | N/A | User-entered | Never auto-substituted with `GOLDBEES` ETF |
| Unlisted Equities / Pending IPOs | Manual Valuation Only | N/A | User-entered | Never auto-priced via stock feeds (`SBIFML` flagged `isUnlisted: true`) |

## Optional Server-Side Providers (Documented, Not Enabled by Default)

Optional server-side env vars documented in `.env.example` (`TWELVEDATA_API_KEY`, `ALPHAVANTAGE_API_KEY`, `FINNHUB_API_KEY`). None are required and no API keys are exposed to the browser or required by the UI.

## Rejected Patterns

- Public CORS proxies (`corsproxy.io`, `allorigins.win`, `codetabs.com`) — prohibited and verified absent.
- Silent ticker substitution (`TATAMOTORS` → `TMPV`/`TMCV`) — replaced with explicit HTTP 404 `needsRemapping: true` workflow.
- Cross-exchange fallback (`NSE` quote labeled as `BSE` or vice versa) — rejected by both API and `MarketPriceService.validateSecurityPriceResult`.
- Labelling delayed Yahoo quotes or daily AMFI NAVs as `LIVE` — prohibited across API, service, and UI.

## Known Limitations

- **Holiday Calendar**: Static NSE/BSE weekday holiday reference for 2025–2026 (+ `2027-01-26`); Muhurat/special exchange sessions or revised circulars require manual verification.
- **AMFI Lag**: During verification, `api.mfapi.in` returned `asOfDate: 24-12-2026` for scheme `122639`, which the service honestly classified as `STALE` relative to the `2026-12-31` last completed trading session.
- **External Vercel Deployment**: Local Express server (`http://127.0.0.1:3000`) and production bundle (`npm run build` → `dist/server.cjs`) are verified; external Vercel deployment URL was not exercised from this container.
- **Demo Data**: `src/data/demoData.ts` intentionally retains a legacy `TATAMOTORS` demo holding so the remapping workflow can be tested without touching user data.
