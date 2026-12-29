import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { LayoutDashboard, AlertTriangle, ClipboardList, Scale } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { runDataIntegrityReconciliation } from '../../services/dataIntegrityService';
import { auditFinancialDataIntegrity } from '../../services/reconciliationService';
import { IntegrityHero, AuditExecutionState } from '../../components/integrity/IntegrityHero';
import { IntegrityCategoryBreakdown } from '../../components/integrity/IntegrityCategoryBreakdown';
import { IntegrityCheckTable } from '../../components/integrity/IntegrityCheckTable';
import { CheckInventoryPanel } from '../../components/integrity/CheckInventoryPanel';
import { ReconciliationStudioPanel } from '../../components/integrity/ReconciliationStudioPanel';
import { DiscrepancyDetailModal } from '../../components/integrity/DiscrepancyDetailModal';
import { DiagnosticExportModal } from '../../components/integrity/DiagnosticExportModal';
import { IntegrityCategory, IntegrityCheckResult, IntegrityReportSummary } from '../../types';
import { cn } from '../../utils/cn';

type IntegrityMode = 'overview' | 'issues' | 'inventory' | 'reconciliation';

export const DataIntegrityPage: React.FC = () => {
  const location = useLocation();
  const {
    bankAccounts = [],
    fixedDeposits = [],
    cashHoldings = [],
    wallets = [],
    creditCards = [],
    creditLimitGroups = [],
    investments = [],
    ipoApplications = [],
    khatabookEntries = [],
    sips = [],
    transfers = [],
    snapshots = [],
    cashflowTransactions = [],
    transactionCategories = [],
    recurringCommitments = [],
    skippedOccurrences = {},
    categoryBudgets = [],
    financialGoals = [],
    auditEvents = [],
    portfolioSummary,
    creditPosition,
    netWorth,
    totalAssets,
    totalLiabilities,
    liquidAssets,
  } = useFinancialData();

  const initialMode: IntegrityMode = location.pathname === '/reconciliation' ? 'reconciliation' : 'overview';
  const [mode, setMode] = useState<IntegrityMode>(initialMode);
  const [scanTrigger, setScanTrigger] = useState(0);
  const [auditState, setAuditState] = useState<AuditExecutionState>('COMPLETED');
  const [auditError, setAuditError] = useState<string | null>(null);
  const [lastCompletedAt, setLastCompletedAt] = useState<string | null>(() => new Date().toISOString());
  const [selectedCategory, setSelectedCategory] = useState<IntegrityCategory | 'ALL'>('ALL');
  const [inspectedCheck, setInspectedCheck] = useState<IntegrityCheckResult | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  // Sync mode if navigated directly to /reconciliation
  useEffect(() => {
    if (location.pathname === '/reconciliation') {
      setMode('reconciliation');
    }
  }, [location.pathname]);

  // Compute read-only 19-check integrity report (now includes ipoApplications!)
  const report: IntegrityReportSummary = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    scanTrigger;
    return runDataIntegrityReconciliation({
      bankAccounts,
      fixedDeposits,
      cashHoldings,
      wallets,
      creditCards,
      creditLimitGroups,
      investments,
      ipoApplications,
      khatabookEntries,
      sips,
      transfers,
      snapshots,
      cashflowTransactions,
      transactionCategories,
      recurringCommitments,
      skippedOccurrences,
      categoryBudgets,
      financialGoals,
      auditEvents,
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets,
    });
  }, [
    scanTrigger,
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    creditCards,
    creditLimitGroups,
    investments,
    ipoApplications,
    khatabookEntries,
    sips,
    transfers,
    snapshots,
    cashflowTransactions,
    transactionCategories,
    recurringCommitments,
    skippedOccurrences,
    categoryBudgets,
    financialGoals,
    auditEvents,
    netWorth,
    totalAssets,
    totalLiabilities,
    liquidAssets,
  ]);

  // Compute read-only 9-check cross-module reconciliation parity report (includes ipoApplications!)
  const reconciliationReport = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    scanTrigger;
    return auditFinancialDataIntegrity({
      bankAccounts,
      fixedDeposits,
      cashHoldings,
      wallets,
      investments,
      ipoApplications,
      creditCards,
      creditLimitGroups,
      khatabookEntries,
      sips,
      netWorth,
      totalAssets,
      totalLiabilities,
      portfolioSummary,
      creditPosition,
    });
  }, [
    scanTrigger,
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    investments,
    ipoApplications,
    creditCards,
    creditLimitGroups,
    khatabookEntries,
    sips,
    netWorth,
    totalAssets,
    totalLiabilities,
    portfolioSummary,
    creditPosition,
  ]);

  // Mark audit state INVALIDATED when underlying vault counts/balances change after mount
  const isFirstRender = useRef(true);
  const dataSignature = `${cashflowTransactions.length}:${bankAccounts.length}:${investments.length}:${ipoApplications.length}:${netWorth}:${totalLiabilities}`;
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setAuditState('INVALIDATED');
  }, [dataSignature]);

  const handleRunReconciliation = useCallback(() => {
    setAuditState('RUNNING');
    setAuditError(null);
    window.setTimeout(() => {
      try {
        setScanTrigger((prev) => prev + 1);
        setLastCompletedAt(new Date().toISOString());
        setAuditState('COMPLETED');
      } catch (err) {
        setAuditError(err instanceof Error ? err.message : 'Unable to complete audit scan.');
        setAuditState('FAILED');
      }
    }, 180);
  }, []);

  const bankTotalIncludingFd = useMemo(() => {
    const netBank = bankAccounts
      .filter((b) => b.status === 'active')
      .reduce((s, b) => s + Number(b.balance || 0), 0);
    const fdPrincipal = fixedDeposits
      .filter((fd) => fd.status === 'active')
      .reduce((s, fd) => s + Number(fd.principal || fd.balance || 0), 0);
    return Math.round((netBank + fdPrincipal) * 100) / 100;
  }, [bankAccounts, fixedDeposits]);

  const activeChecks = useMemo(() => {
    if (selectedCategory === 'ALL') return report.checks;
    return report.checks.filter((c) => c.category === selectedCategory);
  }, [report.checks, selectedCategory]);

  const modeTabs: Array<{ key: IntegrityMode; label: string; icon: React.FC<{ className?: string }> }> = [
    { key: 'overview', label: 'Audit Overview', icon: LayoutDashboard },
    { key: 'issues', label: `Issue Ledger (${report.warningCount + report.errorCount})`, icon: AlertTriangle },
    { key: 'inventory', label: 'Check Inventory (19)', icon: ClipboardList },
    { key: 'reconciliation', label: 'Reconciliation Studio', icon: Scale },
  ];

  return (
    <div id="afinity-data-integrity-page" className="space-y-6 sm:space-y-8 pb-8">
      {/* 1. Primary Hero Summary */}
      <IntegrityHero
        report={report}
        auditState={auditState}
        lastCompletedAt={lastCompletedAt}
        auditError={auditError}
        onRunReconciliation={handleRunReconciliation}
        onOpenDiagnosticExport={() => setExportOpen(true)}
      />

      {/* 2. Mode Switcher */}
      <div
        role="tablist"
        aria-label="Vault Integrity Views"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--color-border-subtle)] pb-3"
      >
        {modeTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = mode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setMode(tab.key)}
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap border',
                isActive
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]'
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode 1: Audit Overview */}
      {mode === 'overview' && (
        <div className="space-y-6">
          <IntegrityCategoryBreakdown
            categories={report.categorySummaries}
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              setMode('issues');
            }}
          />

          <ReconciliationStudioPanel
            report={reconciliationReport}
            ipoApplications={ipoApplications}
            bankTotalIncludingFd={bankTotalIncludingFd}
          />
        </div>
      )}

      {/* Mode 2: Issue Ledger */}
      {mode === 'issues' && (
        <div className="space-y-6">
          <IntegrityCategoryBreakdown
            categories={report.categorySummaries}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
          <IntegrityCheckTable
            checks={activeChecks}
            onInspectCheck={(chk) => setInspectedCheck(chk)}
          />
        </div>
      )}

      {/* Mode 3: Complete 19-Check Inventory */}
      {mode === 'inventory' && <CheckInventoryPanel checks={report.checks} />}

      {/* Mode 4: Reconciliation Studio */}
      {mode === 'reconciliation' && (
        <ReconciliationStudioPanel
          report={reconciliationReport}
          ipoApplications={ipoApplications}
          bankTotalIncludingFd={bankTotalIncludingFd}
        />
      )}

      {/* Read-Only Discrepancy Detail Inspector Modal */}
      <DiscrepancyDetailModal
        check={inspectedCheck}
        onClose={() => setInspectedCheck(null)}
      />

      {/* Redacted Diagnostic Export Modal */}
      <DiagnosticExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        integrityReport={report}
        reconciliationReport={reconciliationReport}
      />
    </div>
  );
};

export default DataIntegrityPage;
