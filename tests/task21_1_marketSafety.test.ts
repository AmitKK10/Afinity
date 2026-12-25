/**
 * Task 21.1 Permanent Regression Tests — Market API, Proxy Removal & Gold Unit Safety
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveStockQuote,
  resolveMutualFundNav,
  resolveBatchQuotes,
  MAX_BATCH_ITEMS,
  readJsonBodyWithLimit,
  MAX_REQUEST_BODY_BYTES,
} from '../api/_market';
import {
  StockPriceProvider,
  GoldPriceProvider,
} from '../src/services/marketPrice/marketPriceProvider';
import { MarketPriceService } from '../src/services/marketPrice/marketPriceService';
import type { InvestmentHolding, MarketPriceResult } from '../src/types';

const nowIso = '2026-12-25T00:00:00.000Z';

function makeHolding(overrides: Partial<InvestmentHolding>): InvestmentHolding {
  return {
    id: 'inv_test',
    name: 'Test Holding',
    type: 'stock',
    assetType: 'STOCK',
    broker: 'Zerodha',
    quantity: 10,
    averageBuyPrice: 100,
    currentPrice: 100,
    investedAmount: 1000,
    currentValue: 1000,
    unrealizedProfitLoss: 0,
    unrealizedProfitLossPercentage: 0,
    includeInNetWorth: true,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

test('No untrusted public CORS proxy URLs remain in source code', () => {
  const providerSource = fs.readFileSync(
    path.resolve('src/services/marketPrice/marketPriceProvider.ts'),
    'utf8'
  );
  assert.equal(/corsproxy\.io|allorigins\.win|codetabs\.com/i.test(providerSource), false);
});

test('Shared market API validates tickers, scheme codes, batch size, and body limits', async () => {
  const badStock = await resolveStockQuote('INVALID$TICKER!');
  assert.equal(badStock.status, 400);

  const ambiguous = await resolveStockQuote('SBI');
  assert.equal(ambiguous.status, 400);
  assert.equal(ambiguous.payload.isSuccess, false);

  const unlisted = await resolveStockQuote('SBIFML', 'SBI Funds Management Limited');
  assert.equal(unlisted.status, 200);
  assert.equal(unlisted.payload.isSuccess, false);
  assert.equal(unlisted.payload.isUnlisted, true);

  const badMf = await resolveMutualFundNav('ABC');
  assert.equal(badMf.status, 400);

  const emptyBatch = await resolveBatchQuotes([]);
  assert.equal(emptyBatch.status, 400);

  const hugeBatch = await resolveBatchQuotes(
    Array.from({ length: MAX_BATCH_ITEMS + 1 }, () => ({ type: 'STOCK', identifier: 'TCS' }))
  );
  assert.equal(hugeBatch.status, 400);

  const oversizedBody = await readJsonBodyWithLimit({
    body: { pad: 'x'.repeat(MAX_REQUEST_BODY_BYTES + 128) },
  });
  assert.equal(oversizedBody.ok, false);
  if (!oversizedBody.ok) {
    assert.equal(oversizedBody.status, 413);
  }

  const badJson = await readJsonBodyWithLimit({ body: '{invalid json' });
  assert.equal(badJson.ok, false);
  if (!badJson.ok) {
    assert.equal(badJson.status, 400);
  }
});

test('Batch API refuses to price GOLD/SGB/JEWELLERY via stock or MF feeds', async () => {
  const batch = await resolveBatchQuotes([
    { type: 'GOLD', identifier: 'GOLD_24K' },
    { type: 'SGB', identifier: 'SGB2029' },
    { type: 'JEWELLERY', identifier: 'RING' },
  ]);
  assert.equal(batch.status, 200);
  const results = batch.payload.results as Array<{ isSuccess: boolean; source: string; price: number }>;
  assert.equal(results.length, 3);
  for (const r of results) {
    assert.equal(r.isSuccess, false);
    assert.equal(r.source, 'MANUAL');
    assert.equal(r.price, 0);
  }
});

test('StockPriceProvider handles API unavailability and malformed/non-JSON responses without public proxies', async () => {
  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  try {
    // Case 1: Network failure
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calledUrls.push(String(input));
      throw new Error('ECONNREFUSED');
    }) as typeof fetch;

    const provider = new StockPriceProvider();
    const failRes = await provider.getPrice('TCS');
    assert.equal(failRes.isSuccess, false);
    assert.equal(failRes.isStale, true);
    assert.equal(failRes.price, 0);
    assert.equal(failRes.source, 'MANUAL');
    assert.equal(calledUrls.length, 1);
    assert.match(calledUrls[0], /^\/api\/market-price\/stock\?symbol=TCS/);

    // Case 2: HTML SPA rewrite response instead of JSON
    globalThis.fetch = (async () =>
      new Response('<html><body>SPA</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch;

    const htmlRes = await provider.getPrice('INFY');
    assert.equal(htmlRes.isSuccess, false);
    assert.equal(htmlRes.isStale, true);
    assert.match(htmlRes.errorMessage || '', /non-JSON/i);

    // Case 3: Malformed / negative price payload
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ isSuccess: true, symbolOrIdentifier: 'INFY', price: -5 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    const negRes = await provider.getPrice('INFY');
    assert.equal(negRes.isSuccess, false);
    assert.equal(negRes.price, 0);

    // Case 4: Symbol mismatch payload
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ isSuccess: true, symbolOrIdentifier: 'RELIANCE', price: 2500 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    const mismatchRes = await provider.getPrice('INFY');
    assert.equal(mismatchRes.isSuccess, false);
    assert.match(mismatchRes.errorMessage || '', /mismatched symbol/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('GoldPriceProvider never substitutes GOLDBEES ETF prices for physical gold, 10g, SGB, or jewellery', async () => {
  const gold = new GoldPriceProvider();
  for (const [unit, type] of [
    ['GRAM', 'GOLD'],
    ['10G', 'GOLD'],
    ['TOLA', 'GOLD'],
    ['UNITS', 'SGB'],
    ['GRAM', 'JEWELLERY'],
  ] as const) {
    const res = await gold.getGoldPrice(unit, type);
    assert.equal(res.isSuccess, false);
    assert.equal(res.isStale, true);
    assert.equal(res.price, 0);
    assert.equal(res.source, 'MANUAL');
    assert.match(res.errorMessage || '', /manual valuation/i);
  }
});

test('MarketPriceService rejects cross-instrument and cross-unit gold quotes', () => {
  const service = new MarketPriceService();

  const gold10g = makeHolding({
    name: '24K Gold Bar',
    assetType: 'GOLD',
    type: 'gold',
    unit: '10G',
  });
  const sgb = makeHolding({
    name: 'SGB 2029 Series IV',
    assetType: 'SGB',
    type: 'sgb',
    unit: 'UNITS',
  });
  const jewellery = makeHolding({
    name: 'Gold Necklace',
    assetType: 'GOLD',
    type: 'gold',
    unit: 'GRAM',
  });

  const goldBeesQuote: MarketPriceResult = {
    symbolOrIdentifier: 'GOLDBEES',
    price: 70,
    currency: 'INR',
    source: 'NSE',
    timestamp: nowIso,
    isSuccess: true,
    instrumentType: 'ETF',
  };

  const derivedQuote: MarketPriceResult = {
    symbolOrIdentifier: 'GOLD_24K_DERIVED',
    price: 7000,
    currency: 'INR',
    source: 'NSE',
    timestamp: nowIso,
    isSuccess: true,
    instrumentType: 'GOLD',
  };

  const perGramQuote: MarketPriceResult = {
    symbolOrIdentifier: 'GOLD_GRAM',
    price: 7200,
    currency: 'INR',
    source: 'MANUAL',
    timestamp: nowIso,
    isSuccess: true,
    instrumentType: 'GOLD',
  };

  assert.equal(service.validateSecurityPriceResult(gold10g, goldBeesQuote).isValid, false);
  assert.equal(service.validateSecurityPriceResult(sgb, goldBeesQuote).isValid, false);
  assert.equal(service.validateSecurityPriceResult(sgb, derivedQuote).isValid, false);
  assert.equal(service.validateSecurityPriceResult(jewellery, derivedQuote).isValid, false);
  assert.equal(service.validateSecurityPriceResult(gold10g, perGramQuote).isValid, false);
});

test('vercel.json excludes /api/* from SPA index.html rewrite', () => {
  const vercelCfg = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  const spaRule = vercelCfg.rewrites[0];
  assert.ok(spaRule);
  const re = new RegExp(`^${spaRule.source}$`);
  assert.equal(re.test('/api/health'), false);
  assert.equal(re.test('/api/market-price/stock'), false);
  assert.equal(re.test('/api/unknown'), false);
  assert.equal(re.test('/analytics'), true);
  assert.equal(re.test('/cashflow/analytics'), true);
});
