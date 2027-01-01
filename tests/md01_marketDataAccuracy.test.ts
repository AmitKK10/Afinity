/**
 * AFINITY — MD 01 Permanent Regression Suite
 * Market Data Accuracy, Exchange Identity, Corporate Action Remapping,
 * Honest Freshness Classification, Manual Valuation Lock, Concurrency & Accounting Safety.
 *
 * Uses isolated in-memory fake-indexeddb and mocked fetch responses for deterministic verification.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveStockQuote,
  getHealthPayload,
  BSE_CODE_TO_TICKER,
} from '../api/_market';
import {
  getCorporateActionRemap,
  getIndianMarketSession,
  getLastCompletedTradingDate,
  parseMarketDateString,
  classifyQuoteFreshness,
} from '../src/services/marketPrice/marketSession';
import { searchInstruments, extractMfPlanOption } from '../src/services/marketPrice/indianMarketDirectory';
import { MarketPriceService } from '../src/services/marketPrice/marketPriceService';
import { StockPriceProvider } from '../src/services/marketPrice/marketPriceProvider';
import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  calculateInvestmentReturnPercentage,
  calculateTotalIPOBlockedFunds,
  calculateTotalAssets,
} from '../src/services/calculations';
import type { InvestmentHolding, MarketPriceResult } from '../src/types';

function makeHolding(overrides: Partial<InvestmentHolding> = {}): InvestmentHolding {
  const now = '2026-12-30T10:00:00.000Z';
  return {
    id: 'inv_md01_1',
    name: 'State Bank of India',
    symbol: 'SBIN',
    exchange: 'NSE',
    type: 'stock',
    assetType: 'STOCK',
    broker: 'Zerodha',
    quantity: 10,
    averageBuyPrice: 800,
    currentPrice: 1000,
    investedAmount: 8000,
    currentValue: 10000,
    unrealizedProfitLoss: 2000,
    unrealizedProfitLossPercentage: 25,
    includeInNetWorth: true,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('MD 01 — Indian Market Session & Honest Freshness', () => {
  it('computes Asia/Kolkata trading sessions accurately (OPEN, PRE_OPEN, POST_CLOSE, WEEKEND, HOLIDAY)', () => {
    // Wednesday 2026-12-30 10:30 IST = 05:00 UTC
    const open = getIndianMarketSession(new Date('2026-12-30T05:00:00Z'));
    assert.equal(open.status, 'OPEN');
    assert.equal(open.isOpen, true);
    assert.equal(open.currentIstDate, '2026-12-30');

    // Wednesday 2026-12-30 08:30 IST = 03:00 UTC
    const preOpen = getIndianMarketSession(new Date('2026-12-30T03:00:00Z'));
    assert.equal(preOpen.status, 'PRE_OPEN');
    assert.equal(preOpen.isOpen, false);
    assert.equal(preOpen.lastCompletedTradingDate, '2026-12-29');

    // Wednesday 2026-12-30 16:30 IST = 11:00 UTC
    const postClose = getIndianMarketSession(new Date('2026-12-30T11:00:00Z'));
    assert.equal(postClose.status, 'POST_CLOSE');
    assert.equal(postClose.isOpen, false);
    assert.equal(postClose.lastCompletedTradingDate, '2026-12-30');

    // Sunday 2026-12-27 12:00 IST = 06:30 UTC
    const weekend = getIndianMarketSession(new Date('2026-12-27T06:30:00Z'));
    assert.equal(weekend.status, 'WEEKEND');
    assert.equal(weekend.isTradingDay, false);
    assert.equal(weekend.lastCompletedTradingDate, '2026-12-24'); // Dec 25 is Christmas holiday

    // Holiday Friday 2026-12-25 12:00 IST = 06:30 UTC
    const holiday = getIndianMarketSession(new Date('2026-12-25T06:30:00Z'));
    assert.equal(holiday.status, 'HOLIDAY');
    assert.equal(holiday.isTradingDay, false);
    assert.equal(holiday.lastCompletedTradingDate, '2026-12-24');

    // Pre-open on Monday after weekend & holiday returns Dec 24
    assert.equal(getLastCompletedTradingDate(new Date('2026-12-28T03:00:00Z')), '2026-12-24');
  });

  it('parses AMFI DD-MM-YYYY and ISO dates accurately', () => {
    const amfi = parseMarketDateString('24-12-2026');
    assert.equal(amfi.isoDate, '2026-12-24');
    assert.ok(typeof amfi.epochMs === 'number' && Number.isFinite(amfi.epochMs));

    const iso = parseMarketDateString('2026-12-30');
    assert.equal(iso.isoDate, '2026-12-30');
  });

  it('never classifies delayed exchange quotes or daily AMFI NAVs as LIVE', () => {
    const duringOpen = new Date('2026-12-30T05:30:00Z'); // 11:00 IST
    const intraday = classifyQuoteFreshness({
      source: 'NSE',
      marketTimeMs: Date.parse('2026-12-30T05:15:00Z'),
      now: duringOpen,
    });
    assert.equal(intraday.freshness, 'DELAYED');
    assert.notEqual((intraday.freshness as string).toUpperCase(), 'LIVE');

    const weekendCheck = new Date('2026-12-27T06:30:00Z');
    const weekendClose = classifyQuoteFreshness({
      source: 'BSE',
      asOfDate: '2026-12-24',
      now: weekendCheck,
    });
    assert.equal(weekendClose.freshness, 'WEEKEND_CLOSE');

    const staleAmfi = classifyQuoteFreshness({
      source: 'AMFI',
      asOfDate: '24-12-2026',
      now: new Date('2026-12-31T12:00:00Z'),
    });
    assert.equal(staleAmfi.freshness, 'STALE');
    assert.equal(staleAmfi.tradingDate, '2026-12-24');

    const freshAmfi = classifyQuoteFreshness({
      source: 'AMFI',
      asOfDate: '30-12-2026',
      now: new Date('2026-12-30T14:00:00Z'),
    });
    assert.equal(freshAmfi.freshness, 'CLOSING_PRICE');
    assert.equal(freshAmfi.quoteClassification, 'Daily Closing NAV');
  });
});

describe('MD 01 — Exchange Identity, Corporate Action Remapping & Directory Search', () => {
  it('flags TATAMOTORS for explicit demerger remapping to TMPV / TMCV without silent substitution', async () => {
    const remap = getCorporateActionRemap('TATAMOTORS');
    assert.ok(remap);
    assert.equal(remap.candidates.length, 2);
    assert.deepEqual(
      remap.candidates.map((c) => c.symbol).sort(),
      ['TMCV', 'TMPV']
    );

    const apiRes = await resolveStockQuote('TATAMOTORS', 'Tata Motors');
    assert.equal(apiRes.status, 404);
    assert.equal(apiRes.payload.isSuccess, false);
    assert.equal(apiRes.payload.needsRemapping, true);
    assert.equal(apiRes.payload.price, 0);
    const candidates = apiRes.payload.remappingCandidates as Array<{ symbol: string; bseCode: string; isin: string }>;
    assert.equal(candidates.length, 2);
    assert.ok(candidates.some((c) => c.symbol === 'TMPV' && c.bseCode === '500570' && c.isin === 'INE155A01022'));
    assert.ok(candidates.some((c) => c.symbol === 'TMCV' && c.bseCode === '544569' && c.isin === 'INE1TAE01010'));
  });

  it('maps verified BSE scrip codes (e.g. 500112 -> SBIN, 500570 -> TMPV, 544569 -> TMCV)', () => {
    assert.equal(BSE_CODE_TO_TICKER['500112'], 'SBIN');
    assert.equal(BSE_CODE_TO_TICKER['500570'], 'TMPV');
    assert.equal(BSE_CODE_TO_TICKER['544569'], 'TMCV');
  });

  it('enforces strict exchange validation between NSE and BSE quotes', () => {
    const service = new MarketPriceService();
    const bseHolding = makeHolding({ symbol: 'SBIN', exchange: 'BSE', bseCode: '500112' });

    const nseQuote: MarketPriceResult = {
      symbolOrIdentifier: 'SBIN',
      price: 1073.8,
      currency: 'INR',
      source: 'NSE',
      exchange: 'NSE',
      requestedExchange: 'BSE',
      timestamp: '2026-12-30T10:00:00.000Z',
      isSuccess: true,
      instrumentType: 'STOCK',
    };
    const bseQuote: MarketPriceResult = {
      symbolOrIdentifier: 'SBIN',
      price: 1076.4,
      currency: 'INR',
      source: 'BSE',
      exchange: 'BSE',
      requestedExchange: 'BSE',
      timestamp: '2026-12-30T10:00:00.000Z',
      isSuccess: true,
      instrumentType: 'STOCK',
    };

    assert.equal(service.validateSecurityPriceResult(bseHolding, nseQuote).isValid, false);
    assert.equal(service.validateSecurityPriceResult(bseHolding, bseQuote).isValid, true);
  });

  it('StockPriceProvider forwards exchange/bseCode/isin and rejects exchange mismatch', async () => {
    const originalFetch = globalThis.fetch;
    const seenUrls: string[] = [];
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        seenUrls.push(String(input));
        return new Response(
          JSON.stringify({
            isSuccess: true,
            symbolOrIdentifier: 'SBIN',
            price: 1073.8,
            currency: 'INR',
            source: 'NSE',
            exchange: 'NSE',
            requestedExchange: 'BSE',
            freshness: 'CLOSING_PRICE',
            tradingDate: '2026-12-30',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }) as typeof fetch;

      const provider = new StockPriceProvider();
      const mismatch = await provider.getPrice('SBIN', {
        exchange: 'BSE',
        bseCode: '500112',
        isin: 'INE062A01020',
      });
      assert.match(seenUrls[0], /exchange=BSE/);
      assert.match(seenUrls[0], /bseCode=500112/);
      assert.match(seenUrls[0], /isin=INE062A01020/);
      assert.equal(mismatch.isSuccess, false);
      assert.equal(mismatch.price, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('searches instruments by ticker, BSE code, ISIN, and distinguishes Direct/Regular MF plans', () => {
    const byBse = searchInstruments('500112', 'stock');
    assert.ok(byBse.some((item) => item.symbol === 'SBIN'));

    const byIsin = searchInstruments('INE155A01022', 'stock');
    assert.ok(byIsin.some((item) => item.symbol === 'TMPV'));

    const legacy = searchInstruments('TATAMOTORS', 'stock');
    assert.equal(legacy.some((item) => item.symbol === 'TATAMOTORS'), false);

    assert.deepEqual(extractMfPlanOption('Parag Parikh Flexi Cap Fund - Direct Plan - Growth'), {
      plan: 'Direct',
      option: 'Growth',
    });
    assert.deepEqual(extractMfPlanOption('HDFC Mid-Cap Opportunities Fund - Regular Plan - IDCW'), {
      plan: 'Regular',
      option: 'IDCW',
    });
  });

  it('health endpoint exposes non-secret provider metadata and IST market session', () => {
    const health = getHealthPayload() as {
      status: string;
      marketSession?: { status: string; lastCompletedTradingDate: string };
      providers?: Record<string, unknown>;
    };
    assert.equal(health.status, 'ok');
    assert.ok(health.marketSession?.lastCompletedTradingDate);
    assert.ok(health.providers);
    // Ensure no string secret values are leaked inside optional provider flags
    const serialized = JSON.stringify(health);
    assert.equal(/api[_-]?key["']?\s*:\s*["'][^"']{6,}/i.test(serialized), false);
  });
});

describe('MD 01 — Deduplication, Out-of-Order Guard & Manual Lock', () => {
  it('deduplicates concurrent in-flight fetches for the same instrument + exchange key', async () => {
    const service = new MarketPriceService();
    let callCount = 0;
    const fetcher = async (): Promise<MarketPriceResult> => {
      callCount++;
      await new Promise((r) => setTimeout(r, 15));
      return {
        symbolOrIdentifier: 'TCS',
        price: 3800,
        currency: 'INR',
        source: 'NSE',
        exchange: 'NSE',
        freshness: 'CLOSING_PRICE',
        timestamp: '2026-12-30T10:00:00.000Z',
        isSuccess: true,
      };
    };

    const [a, b] = await Promise.all([
      service.fetchQuoteDeduplicated('STOCK:TCS:NSE', fetcher),
      service.fetchQuoteDeduplicated('STOCK:TCS:NSE', fetcher),
    ]);
    assert.equal(callCount, 1);
    assert.equal(a.price, 3800);
    assert.equal(b.price, 3800);

    // Keys separate NSE and BSE
    assert.notEqual(
      service.getResolutionKey(makeHolding({ symbol: 'SBIN', exchange: 'NSE' })),
      service.getResolutionKey(makeHolding({ symbol: 'SBIN', exchange: 'BSE' }))
    );
  });

  it('rejects out-of-order older market quotes against newer recorded automated quotes', () => {
    const service = new MarketPriceService();
    const holding = makeHolding({
      priceSource: 'NSE',
      priceAsOfDate: '2026-12-30T10:00:00.000Z',
      priceTradingDate: '2026-12-30',
    });

    const olderQuote: MarketPriceResult = {
      symbolOrIdentifier: 'SBIN',
      price: 990,
      currency: 'INR',
      source: 'NSE',
      quoteTimestamp: '2026-12-29T10:00:00.000Z',
      timestamp: '2026-12-30T10:05:00.000Z',
      isSuccess: true,
    };
    const newerQuote: MarketPriceResult = {
      symbolOrIdentifier: 'SBIN',
      price: 1020,
      currency: 'INR',
      source: 'NSE',
      quoteTimestamp: '2026-12-30T10:05:00.000Z',
      timestamp: '2026-12-30T10:06:00.000Z',
      isSuccess: true,
    };

    assert.equal(service.isQuoteOutOfOrder(holding, olderQuote), true);
    assert.equal(service.isQuoteOutOfOrder(holding, newerQuote), false);
  });

  it('skips manualPriceLocked holdings during refresh even with force=true', () => {
    const service = new MarketPriceService();
    const locked = makeHolding({ manualPriceLocked: true });
    assert.equal(service.isHoldingDueForRefresh(locked, 'twice_daily', false), false);
    assert.equal(service.isHoldingDueForRefresh(locked, 'twice_daily', true), false);
    assert.equal(service.getHoldingPriceStatus(locked), 'manual');
  });

  it('safely returns 0% return on zero-cost holdings without Infinity or NaN', () => {
    assert.equal(calculateInvestmentReturnPercentage(0, 5000), 0);
    assert.equal(calculateInvestmentReturnPercentage(0, 0), 0);
    assert.equal(Number.isFinite(calculateInvestmentReturnPercentage(-100, 500)), true);
  });
});

describe('MD 01 — Repository Price Isolation, Manual Lock/Restore, IPO & SIP Safety', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });

  it('snapshots lastAutoPrice on manual override, restores cleanly, and never alters cash/bank/quantity/cost', async () => {
    const bank = await repository.createBankAccount({
      name: 'Primary Savings',
      bankName: 'HDFC Bank',
      category: 'bank',
      accountType: 'savings',
      balance: 50000,
      currency: 'INR',
      status: 'active',
    });
    const cash = await repository.createCashHolding({
      name: 'Home Wallet',
      category: 'cash',
      balance: 5000,
      currency: 'INR',
      denominations: [],
      status: 'active',
    });
    const holding = await repository.createInvestmentHolding({
      name: 'TCS Limited',
      symbol: 'TCS',
      exchange: 'NSE',
      type: 'stock',
      assetType: 'STOCK',
      broker: 'Zerodha',
      quantity: 5,
      averageBuyPrice: 3000,
      currentPrice: 3500,
      investedAmount: 15000,
      currentValue: 17500,
      unrealizedProfitLoss: 2500,
      unrealizedProfitLossPercentage: 16.67,
      includeInNetWorth: true,
      status: 'active',
      priceSource: 'NSE',
      priceProvider: 'Yahoo Finance v8',
      priceFreshness: 'CLOSING_PRICE',
      priceTradingDate: '2026-12-30',
    });

    // Manual override with lock
    const overridden = await repository.updateInvestmentPrice(holding.id, 3600, 'MANUAL', {
      manualPriceLocked: true,
      priceFreshness: 'MANUAL',
      quoteClassification: 'Manual Valuation',
    });
    assert.equal(overridden.currentPrice, 3600);
    assert.equal(overridden.manualPriceLocked, true);
    assert.equal(overridden.lastAutoPrice, 3500);
    assert.equal(overridden.lastAutoSource, 'NSE');
    assert.equal(overridden.quantity, 5);
    assert.equal(overridden.investedAmount, 15000);

    // Bank & cash completely untouched
    const bankAfter = await db.bankAccounts.get(bank.id);
    const cashAfter = await db.cashHoldings.get(cash.id);
    assert.equal(bankAfter?.balance, 50000);
    assert.equal(cashAfter?.balance, 5000);

    // Restore automated quote
    const restored = await repository.updateInvestmentPrice(
      holding.id,
      overridden.lastAutoPrice!,
      overridden.lastAutoSource || 'NSE',
      {
        restoreAutoPrice: true,
        priceFreshness: 'CLOSING_PRICE',
        priceTradingDate: overridden.lastAutoAsOfDate,
      }
    );
    assert.equal(restored.currentPrice, 3500);
    assert.equal(restored.manualPriceLocked, false);
    assert.equal(restored.priceSource, 'NSE');
  });

  it('keeps Net Worth invariant during IPO ASBA block -> partial allotment -> refund -> holding conversion', async () => {
    const bank = await repository.createBankAccount({
      name: 'ASBA Bank',
      bankName: 'ICICI Bank',
      category: 'bank',
      accountType: 'savings',
      balance: 100000,
      currency: 'INR',
      status: 'active',
    });

    const ipo = await repository.createIPOApplication({
      name: 'Example Tech IPO',
      companyName: 'Example Tech Ltd',
      symbol: 'EXTECH',
      bankAccountId: bank.id,
      bankUsed: 'ICICI Bank',
      applicationDate: '2026-12-20',
      allotmentDate: '2026-12-24',
      lotsApplied: 2,
      sharesPerLot: 10,
      bidPrice: 500,
      blockedAmount: 10000,
      applicationAmount: 10000,
      ipoStatus: 'applied',
      includeInNetWorth: true,
      status: 'active',
    });

    const banksDuringBlock = await db.bankAccounts.toArray();
    const iposDuringBlock = await db.ipoApplications.toArray();
    const holdingsDuringBlock = await db.investmentHoldings.toArray();
    assert.equal(banksDuringBlock[0].balance, 90000);
    assert.equal(calculateTotalIPOBlockedFunds(iposDuringBlock), 10000);
    const assetsBlocked = calculateTotalAssets({
      bankAccounts: banksDuringBlock,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: holdingsDuringBlock,
      creditCards: [],
      khatabookEntries: [],
      ipoApplications: iposDuringBlock,
    });
    assert.equal(assetsBlocked, 100000);

    // Partial allotment: 1 lot (10 shares @ 500 = 5000), 5000 refunded to bank
    await repository.updateIPOApplication(ipo.id, {
      ipoStatus: 'allotted',
      allottedLots: 1,
      allottedQuantity: 10,
      allottedPrice: 500,
      allottedAmount: 5000,
    });

    const banksAfter = await db.bankAccounts.toArray();
    const iposAfter = await db.ipoApplications.toArray();
    const holdingsAfter = await db.investmentHoldings.toArray();
    assert.equal(banksAfter[0].balance, 95000);
    assert.equal(holdingsAfter.length, 1);
    assert.equal(holdingsAfter[0].currentValue, 5000);
    assert.equal(calculateTotalIPOBlockedFunds(iposAfter), 0);
    const assetsAfter = calculateTotalAssets({
      bankAccounts: banksAfter,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: holdingsAfter,
      creditCards: [],
      khatabookEntries: [],
      ipoApplications: iposAfter,
    });
    assert.equal(assetsAfter, 100000);
  });

  it('creates and updates SIP records without corrupting holdings or bank balances', async () => {
    const bank = await repository.createBankAccount({
      name: 'SIP Bank',
      bankName: 'SBI',
      category: 'bank',
      accountType: 'savings',
      balance: 25000,
      currency: 'INR',
      status: 'active',
    });

    const sip = await repository.createSIP({
      fundName: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
      schemeCode: '122639',
      amount: 5000,
      deductionDay: 10,
      frequency: 'monthly',
      bankAccountId: bank.id,
      sipStatus: 'active',
    });

    assert.equal(sip.schemeCode, '122639');
    assert.equal(sip.amount, 5000);
    const bankAfter = await db.bankAccounts.get(bank.id);
    assert.equal(bankAfter?.balance, 25000);
  });
});
