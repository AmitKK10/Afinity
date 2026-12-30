/**
 * AFINITY PREMIUM V3 — UI 14 + TASK 22 Regression Test Suite
 * Comprehensive Financial Analytics & Financial Intelligence Center
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatSignedRupee,
  formatSignedPercentage,
  calculateSafeGrowthPct,
  formatGrowthPercentage,
  setGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../src/utils/formatters';
import {
  computeComprehensiveFinancialIntelligence,
  exportIntelligenceSummaryCsv,
  resolveReportingPeriodRange,
  sanitizeCsvCell,
  sanitizeIntelligencePrefs,
  stepReportingAnchor,
} from '../src/utils/financialIntelligence';
import { calculateTotalIPOBlockedFunds, calculateTotalAssets } from '../src/services/calculations';
import { THEME_PRESET_LIST, getContrastRatio } from '../src/services/themeEngine';
import type {
  BankAccount,
  CashflowTransaction,
  CreditCard,
  CreditLimitGroup,
  FinancialSnapshot,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  RecurringCommitment,
  WalletTransaction,
} from '../src/types';

function readText(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

describe('UI 14 — Canonical Signed Formatting & Duplicate Sign Elimination', () => {
  it('never emits duplicate ++ or -- signs and cleans zero values', () => {
    assert.equal(formatSignedPercentage(22.58), '+22.58%');
    assert.equal(formatSignedPercentage(-14.2), '-14.20%');
    assert.equal(formatSignedPercentage(0), '0.00%');
    assert.equal(formatSignedPercentage(-0.0001), '0.00%');
    assert.equal(formatSignedPercentage(null), 'N/A');
    assert.equal(formatSignedPercentage(Number.NaN), 'N/A');
    assert.equal(formatSignedPercentage(Number.POSITIVE_INFINITY), 'N/A');
    assert.equal(formatSignedPercentage(undefined, { unavailableLabel: '—' }), '—');

    assert.equal(formatSignedRupee(1500), '+₹1,500');
    assert.equal(formatSignedRupee(-2500), '-₹2,500');
    assert.equal(formatSignedRupee(0), '₹0');
    assert.equal(formatSignedRupee(0.001), '₹0');
    assert.equal(formatSignedRupee(-0.001), '₹0');
    assert.equal(formatSignedRupee(null), '—');
    assert.equal(formatSignedRupee(Number.NaN), '—');
  });

  it('guards zero and negative denominators honestly', () => {
    assert.equal(calculateSafeGrowthPct(100, 0), null);
    assert.equal(calculateSafeGrowthPct(100, -50), null);
    assert.equal(formatGrowthPercentage(100, 0), 'N/A');
    assert.equal(formatGrowthPercentage(125, 100), '+25.00%');
    assert.equal(formatGrowthPercentage(80, 100), '-20.00%');
    assert.equal(calculateSafeGrowthPct(0, -100, { allowNegativeDenominator: true }), 100);
  });

  it('masks currency in Privacy Mode and restores cleanly', () => {
    setGlobalDisplayPreferences({ privacyMode: true });
    try {
      assert.equal(formatSignedRupee(50000), `₹${PRIVACY_MASK}`);
      assert.equal(formatSignedRupee(-50000), `₹${PRIVACY_MASK}`);
      assert.equal(formatSignedPercentage(12.34, { maskIfPrivate: true }), PRIVACY_MASK);
    } finally {
      setGlobalDisplayPreferences({ privacyMode: false });
    }
  });

  it('source files contain zero duplicate +{formatPercentage(..., true)} patterns', () => {
    const analysisDir = path.join(process.cwd(), 'src/components/analysis');
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) out.push(full);
      }
      return out;
    };
    for (const file of walk(analysisDir)) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(
        /['+`]\s*:\s*['`]{2}\s*\}\s*\{\s*formatPercentage\([^)]*true/.test(content),
        false,
        `Duplicate positive sign pattern found in ${file}`
      );
      assert.equal(
        /window\.confirm\s*\(/.test(content),
        false,
        `Native window.confirm found in ${file}`
      );
      assert.equal(
        /animate-pulse/.test(content),
        false,
        `animate-pulse found in ${file}`
      );
      assert.equal(
        /toLocaleString\(\s*['"]en-IN['"]\s*\)/.test(content),
        false,
        `Unmasked toLocaleString('en-IN') found in ${file}`
      );
    }
  });
});

describe('UI 14 — Theme Contrast & Token Integrity', () => {
  it('all 9 canonical themes meet WCAG AA contrast for --color-accent-contrast on --color-accent-primary', () => {
    assert.equal(THEME_PRESET_LIST.length, 9);
    for (const theme of THEME_PRESET_LIST) {
      const ratio = getContrastRatio(theme.tokens.accentContrastText, theme.tokens.accentPrimary);
      assert.ok(
        ratio >= 4.5,
        `Theme ${theme.id} accent contrast ratio ${ratio.toFixed(2)} is below WCAG AA 4.5:1`
      );
    }
    const engine = readText('src/services/themeEngine.ts');
    assert.ok(engine.includes("'--color-accent-contrast': accent.contrastText"));
  });

  it('SplashScreen dismisses via real readiness prop and keeps id/testId', () => {
    const splash = readText('src/components/splash/SplashScreen.tsx');
    const app = readText('src/App.tsx');
    assert.ok(splash.includes('isReady'));
    assert.ok(splash.includes('data-testid="splash-screen"'));
    assert.ok(splash.includes('id="afinity-splash-screen"'));
    assert.match(app, /<SplashScreen[\s\S]*?isReady=\{!isLoading \|\| Boolean\(loadError\)\}/);
  });
});

describe('UI 14 — Local Calendar Reporting Period Engine', () => {
  it('handles leap-year February, month boundaries, and invalid custom ranges', () => {
    const leap = resolveReportingPeriodRange({
      preset: 'this_month',
      anchorDateKey: '2024-02-15',
      todayKey: '2026-12-29',
    });
    assert.equal(leap.startDate, '2024-02-01');
    assert.equal(leap.endDate, '2024-02-29');
    assert.equal(leap.dayCount, 29);

    const nonLeap = resolveReportingPeriodRange({
      preset: 'this_month',
      anchorDateKey: '2025-02-10',
      todayKey: '2026-12-29',
    });
    assert.equal(nonLeap.endDate, '2025-02-28');

    // Stepping month from Jan 31 must land cleanly in Feb (not March!)
    const stepped = stepReportingAnchor('this_month', '2026-01-31', 1);
    assert.equal(stepped, '2026-02-01');

    const invalid = resolveReportingPeriodRange({
      preset: 'custom',
      customStart: '2026-12-30',
      customEnd: '2026-12-01',
      todayKey: '2026-12-29',
    });
    assert.equal(invalid.isInvalidRange, true);
    assert.equal(invalid.startDate, null);

    const incomplete = resolveReportingPeriodRange({
      preset: 'this_month',
      anchorDateKey: '2026-12-29',
      todayKey: '2026-12-29',
    });
    assert.equal(incomplete.isIncompleteCurrentPeriod, true);
  });

  it('sanitizes persisted localStorage display preferences safely', () => {
    const fallback = sanitizeIntelligencePrefs({
      periodPreset: 'bogus_preset',
      reportingScope: 'admin',
      customStart: 'not-a-date',
      customEnd: '2026-99-99',
    });
    assert.equal(fallback.periodPreset, 'this_month');
    assert.equal(fallback.reportingScope, 'all');
  });
});

describe('UI 14 — Comprehensive Financial Intelligence Accounting Invariants', () => {
  it('separates income, expenses, transfers, card payments, investments, splits, refunds, cashback, tracking only, expected income & ASBA accurately', () => {
    const banks: BankAccount[] = [
      {
        id: 'b1',
        name: 'HDFC Savings',
        displayName: 'HDFC Savings',
        accountType: 'savings',
        balance: 85000, // ₹1,00,000 minus ₹15,000 ASBA blocked
        status: 'active',
        createdAt: '2026-01-01',
        updatedAt: '2026-12-01',
        lastUpdated: '2026-12-01',
      } as BankAccount,
    ];

    const ipos: IPOApplication[] = [
      {
        id: 'ipo1',
        name: 'Acme Tech IPO',
        companyName: 'Acme Tech IPO',
        lotsApplied: 1,
        sharesPerLot: 100,
        bidPrice: 150,
        blockedAmount: 15000,
        applicationAmount: 15000,
        ipoStatus: 'applied',
        isDeductedFromBank: true,
        bankAccountId: 'b1',
        bankUsed: 'HDFC Savings',
        applicationDate: '2026-12-10',
        status: 'active',
        createdAt: '2026-12-10',
        updatedAt: '2026-12-10',
      } as IPOApplication,
      {
        id: 'ipo2',
        name: 'Partial IPO',
        companyName: 'Partial IPO',
        lotsApplied: 2,
        sharesPerLot: 100,
        bidPrice: 100,
        blockedAmount: 0,
        applicationAmount: 20000,
        allottedAmount: 10000,
        refundAmount: 10000,
        ipoStatus: 'allotted',
        isDeductedFromBank: false,
        bankAccountId: 'b1',
        bankUsed: 'HDFC Savings',
        applicationDate: '2026-12-02',
        status: 'active',
        createdAt: '2026-12-02',
        updatedAt: '2026-12-05',
      } as IPOApplication,
    ];

    assert.equal(calculateTotalIPOBlockedFunds(ipos), 15000);
    assert.equal(
      calculateTotalAssets({
        bankAccounts: banks,
        fixedDeposits: [],
        cashHoldings: [],
        wallets: [],
        investments: [],
        creditCards: [],
        khatabookEntries: [],
        ipoApplications: ipos,
      }),
      100000
    );

    const limitGroups: CreditLimitGroup[] = [
      {
        id: 'grp1',
        name: 'HDFC Shared Pool',
        issuer: 'HDFC',
        totalLimit: 200000,
        status: 'active',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ];

    const cards: CreditCard[] = [
      {
        id: 'c1',
        name: 'Regalia',
        issuer: 'HDFC',
        cardName: 'Regalia',
        owner: 'ME',
        lastFourDigits: '1111',
        creditLimit: 200000,
        outstanding: 20000,
        creditLimitGroupId: 'grp1',
        status: 'active',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      } as CreditCard,
      {
        id: 'c2',
        name: 'Neu',
        issuer: 'HDFC',
        cardName: 'Neu',
        owner: 'ME',
        lastFourDigits: '2222',
        creditLimit: 200000,
        outstanding: 10000,
        creditLimitGroupId: 'grp1',
        status: 'active',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      } as CreditCard,
    ];

    const investments: InvestmentHolding[] = [
      {
        id: 'inv1',
        name: 'Nifty 50 Index',
        assetType: 'MUTUAL_FUND',
        broker: 'Groww',
        quantity: 100,
        averageBuyPrice: 200,
        currentPrice: 250,
        investedAmount: 20000,
        currentValue: 25000,
        status: 'active',
        createdAt: '2026-01-01',
        updatedAt: '2026-12-01',
      } as InvestmentHolding,
    ];

    const khatabook: KhatabookEntry[] = [
      {
        id: 'kb1',
        personName: 'Rohan',
        entryType: 'RECEIVABLE',
        originalAmount: 600,
        paidAmount: 200,
        remainingAmount: 400,
        status: 'PENDING',
        createdAt: '2026-12-05',
        updatedAt: '2026-12-06',
      } as KhatabookEntry,
      {
        id: 'kb2',
        personName: 'Rohan',
        entryType: 'PAYABLE',
        originalAmount: 300,
        paidAmount: 0,
        remainingAmount: 300,
        status: 'PENDING',
        createdAt: '2026-12-07',
        updatedAt: '2026-12-07',
      } as KhatabookEntry,
    ];

    const cashflowTransactions: CashflowTransaction[] = [
      {
        id: 't-inc',
        type: 'INCOME',
        categoryId: 'salary',
        categoryName: 'Salary',
        subcategoryId: 'monthly',
        subcategoryName: 'Monthly Pay',
        amount: 100000,
        date: '2026-12-01',
        paymentSourceType: 'bank',
        paymentSourceId: 'b1',
        paymentSourceName: 'HDFC Savings',
        createdAt: '2026-12-01T09:00:00Z',
        updatedAt: '2026-12-01T09:00:00Z',
      },
      {
        id: 't-exp-split',
        type: 'EXPENSE',
        categoryId: 'food',
        categoryName: 'Food',
        subcategoryId: 'dining',
        subcategoryName: 'Dining Out',
        amount: 400, // personal share!
        totalAmount: 1000,
        isSplit: true,
        splitDetails: {
          isSplit: true,
          totalAmount: 1000,
          myShare: 400,
          theirShare: 600,
          personName: 'Rohan',
          khatabookEntryId: 'kb1',
        },
        refundDetails: {
          totalRefunded: 100,
          myTotalRefundShare: 100,
          remainingRefundable: 300,
          refunds: [
            {
              id: 'rf1',
              amount: 100,
              myRefundShare: 100,
              destinationType: 'bank',
              destinationId: 'b1',
              destinationName: 'HDFC Savings',
              date: '2026-12-06',
              createdAt: '2026-12-06T10:00:00Z',
              originalTransactionId: 't-exp-split',
            },
          ],
        },
        cashbackDetails: {
          enabled: true,
          amount: 50,
          destinationType: 'wallet',
          destinationId: 'w1',
          destinationName: 'Amazon Pay',
          linkedTransactionId: 'wtx-linked',
        },
        date: '2026-12-05',
        paymentSourceType: 'credit_card',
        paymentSourceId: 'c1',
        paymentSourceName: 'Regalia',
        createdAt: '2026-12-05T19:00:00Z',
        updatedAt: '2026-12-05T19:00:00Z',
      },
      {
        id: 't-card-pay',
        type: 'CARD_PAYMENT',
        categoryId: 'card_pay',
        subcategoryId: 'card_pay',
        amount: 5000,
        date: '2026-12-08',
        paymentSourceType: 'bank',
        paymentSourceId: 'b1',
        destinationType: 'credit_card',
        destinationId: 'c1',
        linkedPaymentId: 'ccpay-1',
        createdAt: '2026-12-08T10:00:00Z',
        updatedAt: '2026-12-08T10:00:00Z',
      },
      {
        id: 't-transfer',
        type: 'TRANSFER',
        categoryId: 'transfer',
        subcategoryId: 'self',
        amount: 3000,
        date: '2026-12-09',
        paymentSourceType: 'bank',
        paymentSourceId: 'b1',
        destinationType: 'wallet',
        destinationId: 'w1',
        linkedTransferId: 'tr-1',
        createdAt: '2026-12-09T10:00:00Z',
        updatedAt: '2026-12-09T10:00:00Z',
      },
      {
        id: 't-inv',
        type: 'TRANSFER',
        categoryId: 'investments',
        categoryName: 'Investments',
        subcategoryId: 'sip',
        amount: 10000,
        investmentDetails: {
          investmentId: 'inv1',
          investmentName: 'Nifty 50 Index',
          investmentType: 'MUTUAL_FUND',
          sipId: 'sip1',
          amount: 10000,
        },
        date: '2026-12-10',
        paymentSourceType: 'bank',
        paymentSourceId: 'b1',
        createdAt: '2026-12-10T08:00:00Z',
        updatedAt: '2026-12-10T08:00:00Z',
      },
      {
        id: 't-tracking',
        type: 'EXPENSE',
        categoryId: 'misc',
        categoryName: 'Historical',
        subcategoryId: 'other',
        amount: 2000,
        balanceImpactMode: 'TRACKING_ONLY',
        date: '2026-12-11',
        paymentSourceType: 'external',
        paymentSourceId: 'mm-ext',
        createdAt: '2026-12-11T10:00:00Z',
        updatedAt: '2026-12-11T10:00:00Z',
      },
    ];

    const walletTransactions: WalletTransaction[] = [
      // Duplicate linked cashback (must NOT be double-counted!)
      {
        id: 'wtx-linked',
        walletId: 'w1',
        type: 'cashback_earned',
        amount: 50,
        direction: 'in',
        previousBalance: 0,
        newBalance: 50,
        date: '2026-12-05',
        createdAt: '2026-12-05T19:05:00Z',
      },
      // Standalone wallet cashback (MUST be counted once!)
      {
        id: 'wtx-unique',
        walletId: 'w1',
        type: 'cashback_earned',
        amount: 75,
        direction: 'in',
        previousBalance: 50,
        newBalance: 125,
        reason: 'Festival Reward',
        date: '2026-12-12',
        createdAt: '2026-12-12T12:00:00Z',
      },
    ];

    const recurringCommitments: RecurringCommitment[] = [
      {
        id: 'rc-exp-inc',
        name: 'Expected Bonus',
        type: 'INCOME',
        amount: 25000,
        frequency: 'MONTHLY',
        dayOfMonth: 28,
        startDate: '2026-12-01',
        status: 'ACTIVE',
        createdAt: '2026-12-01',
        updatedAt: '2026-12-01',
      },
    ];

    const snapshots: FinancialSnapshot[] = [
      {
        id: 's1',
        timestamp: '2026-11-30T18:00:00Z',
        date: '2026-11-30',
        dateString: '30 Nov 2026',
        totalAssets: 110000,
        totalLiabilities: 20000,
        netWorth: 90000,
        label: 'Monthly',
      } as FinancialSnapshot,
    ];

    const period = resolveReportingPeriodRange({
      preset: 'this_month',
      anchorDateKey: '2026-12-15',
      todayKey: '2026-12-29',
    });

    const linkedOnly = computeComprehensiveFinancialIntelligence({
      bankAccounts: banks,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments,
      ipoApplications: ipos,
      creditCards: cards,
      creditLimitGroups: limitGroups,
      creditCardPayments: [
        {
          id: 'ccpay-1',
          cardId: 'c1',
          amount: 5000,
          paymentDate: '2026-12-08',
          paymentMethod: 'bank',
          previousOutstanding: 25000,
          newOutstanding: 20000,
          createdAt: '2026-12-08T10:00:00Z',
        },
      ],
      khatabookEntries: khatabook,
      sips: [],
      transfers: [
        {
          id: 'tr-1',
          fromEntityType: 'bank',
          fromEntityId: 'b1',
          fromEntityName: 'HDFC Savings',
          toEntityType: 'wallet',
          toEntityId: 'w1',
          toEntityName: 'Amazon Pay',
          amount: 3000,
          timestamp: '2026-12-09T10:00:00Z',
          transferType: 'bank_to_wallet',
        } as never,
      ],
      snapshots,
      walletTransactions,
      cashflowTransactions,
      recurringCommitments,
      period,
      reportingScope: 'linked',
      todayKey: '2026-12-29',
    });

    // Scope counts
    assert.equal(linkedOnly.scopeCounts.all, 6);
    assert.equal(linkedOnly.scopeCounts.linked, 5);
    assert.equal(linkedOnly.scopeCounts.tracking, 1);

    // Income excludes expected scheduled income (₹25,000 stays separate!)
    assert.equal(linkedOnly.overview.periodIncome, 100000);
    assert.equal(linkedOnly.incomeSection.expectedScheduledIncome, 25000);

    // Spending uses personal share (₹400), subtracts refund once (₹100) => ₹300 net!
    // Excludes card repayment (₹5k), transfer (₹3k), investment (₹10k), tracking-only (₹2k).
    assert.equal(linkedOnly.overview.periodGrossExpense, 400);
    assert.equal(linkedOnly.overview.periodRefunds, 100);
    assert.equal(linkedOnly.overview.periodNetExpense, 300);
    assert.equal(linkedOnly.overview.periodSurplus, 99700);
    assert.equal(linkedOnly.cashflowSection.netExternalCashMovement, 89700);

    // Cashback deduplicated: ₹50 (tx) + ₹75 (unique wallet) = ₹125 (NOT ₹175!)
    assert.equal(linkedOnly.adjustmentsSection.totalCashbackCombined, 125);

    // Shared credit limit pool deduplicated: ₹2,00,000 (NOT ₹4,00,000!)
    assert.equal(linkedOnly.creditSection.position.totalCreditLimit, 200000);
    assert.equal(linkedOnly.creditSection.position.totalOutstanding, 30000);

    // Receivables & Payables NOT auto-offset
    assert.equal(linkedOnly.relationshipsSection.summary.totalReceivables, 400);
    assert.equal(linkedOnly.relationshipsSection.summary.totalPayables, 300);

    // Smart Split math
    assert.equal(linkedOnly.smartSplitSection.totalBillPaidUpfront, 1000);
    assert.equal(linkedOnly.smartSplitSection.totalPersonalShare, 400);
    assert.equal(linkedOnly.smartSplitSection.totalRecoverableAllocated, 600);
    assert.equal(linkedOnly.smartSplitSection.totalRecoverableSettled, 200);
    assert.equal(linkedOnly.smartSplitSection.totalRecoverablePending, 400);

    // ASBA reconciliation
    assert.equal(linkedOnly.wealthSection.bankAvailableBalance, 85000);
    assert.equal(linkedOnly.wealthSection.ipoBlockedFunds, 15000);
    assert.equal(linkedOnly.wealthSection.bankTotalIncludingAsba, 100000);
    assert.equal(linkedOnly.wealthSection.asbaReconciled, true);

    // Timeline deduplication: ccpay-1 and tr-1 appear ONCE each (not duplicated!)
    const cardPayEvents = linkedOnly.timeline.filter((t) => t.kind === 'card_payment');
    const transferEvents = linkedOnly.timeline.filter((t) => t.kind === 'transfer');
    assert.equal(cardPayEvents.length, 1);
    assert.equal(transferEvents.length, 1);

    // Tracking Only scope isolates the ₹2,000 record
    const trackingOnly = computeComprehensiveFinancialIntelligence({
      bankAccounts: banks,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments,
      ipoApplications: ipos,
      creditCards: cards,
      creditLimitGroups: limitGroups,
      creditCardPayments: [],
      khatabookEntries: khatabook,
      sips: [],
      transfers: [],
      snapshots,
      walletTransactions: [],
      cashflowTransactions,
      period,
      reportingScope: 'tracking',
      todayKey: '2026-12-29',
    });
    assert.equal(trackingOnly.overview.periodGrossExpense, 2000);
    assert.equal(trackingOnly.overview.periodIncome, 0);
  });

  it('CSV export neutralizes formula injection and respects Privacy Mode', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(sanitizeCsvCell('+cmd'), "'+cmd");
    assert.equal(sanitizeCsvCell('-100'), "'-100");
    assert.equal(sanitizeCsvCell('@alert'), "'@alert");

    const period = resolveReportingPeriodRange({ preset: 'all_time', todayKey: '2026-12-29' });
    const data = computeComprehensiveFinancialIntelligence({
      bankAccounts: [],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      ipoApplications: [],
      creditCards: [],
      creditLimitGroups: [],
      creditCardPayments: [],
      khatabookEntries: [],
      sips: [],
      transfers: [],
      snapshots: [],
      walletTransactions: [],
      cashflowTransactions: [
        {
          id: 't1',
          type: 'INCOME',
          categoryId: 'sal',
          categoryName: 'Salary',
          subcategoryId: 's',
          amount: 50000,
          date: '2026-12-01',
          paymentSourceType: 'bank',
          paymentSourceId: 'b1',
          createdAt: '2026-12-01',
          updatedAt: '2026-12-01',
        },
      ],
      period,
      reportingScope: 'all',
      todayKey: '2026-12-29',
    });

    setGlobalDisplayPreferences({ privacyMode: true });
    try {
      const maskedCsv = exportIntelligenceSummaryCsv(data, { respectPrivacyMode: true });
      assert.ok(maskedCsv.includes(PRIVACY_MASK));
      assert.equal(maskedCsv.includes('50000'), false);
    } finally {
      setGlobalDisplayPreferences({ privacyMode: false });
    }
  });

  it('preserves existing routes and keeps /cashflow/analytics functional', () => {
    const app = readText('src/App.tsx');
    assert.ok(app.includes('path="/analysis"'));
    assert.ok(app.includes('path="/analytics"'));
    assert.ok(app.includes('path="/snapshots"'));
    assert.ok(app.includes('path="/cashflow/analytics"'));
  });
});
