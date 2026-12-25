import React, { useState, useMemo, useCallback } from 'react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { runDataIntegrityReconciliation } from '../../services/dataIntegrityService';
import { IntegrityHero } from '../../components/integrity/IntegrityHero';
import { IntegrityCategoryBreakdown } from '../../components/integrity/IntegrityCategoryBreakdown';
import { IntegrityCheckTable } from '../../components/integrity/IntegrityCheckTable';
import { IntegrityCategory, IntegrityReportSummary } from '../../types';

export const DataIntegrityPage: React.FC = () => {
  const {
    bankAccounts = [],
    fixedDeposits = [],
    cashHoldings = [],
    wallets = [],
    creditCards = [],
    creditLimitGroups = [],
    investments = [],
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
    netWorth,
    totalAssets,
    totalLiabilities,
    liquidAssets,
  } = useFinancialData();

  const [scanTrigger, setScanTrigger] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<IntegrityCategory | 'ALL'>('ALL');

  // Compute read-only integrity report
  const report: IntegrityReportSummary = useMemo(() => {
    // scanTrigger dependency forces re-evaluation on demand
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

  const handleRunReconciliation = useCallback(() => {
    setIsScanning(true);
    setTimeout(() => {
      setScanTrigger((prev) => prev + 1);
      setIsScanning(false);
    }, 450);
  }, []);

  const handleExportReport = useCallback(() => {
    const exportData = {
      afinityIntegrityAudit: {
        timestamp: report.evaluatedAt,
        durationMs: report.durationMs,
        recordsAudited: report.recordsChecked,
        overallStatus: report.overallStatus,
        summary: {
          totalChecks: report.totalChecks,
          passedCount: report.passedCount,
          warningCount: report.warningCount,
          errorCount: report.errorCount,
          criticalCount: report.criticalCount,
        },
        checks: report.checks.map((c) => ({
          id: c.id,
          category: c.category,
          severity: c.severity,
          status: c.status,
          title: c.title,
          description: c.description,
          entityType: c.entityType || null,
          entityId: c.entityId || null,
          expected: c.expected || null,
          actual: c.actual || null,
          difference: c.difference || null,
          relatedIds: c.relatedIds || [],
        })),
      },
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `afinity-integrity-report-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [report]);

  // Filter checks if category selected
  const activeChecks = useMemo(() => {
    if (selectedCategory === 'ALL') return report.checks;
    return report.checks.filter((c) => c.category === selectedCategory);
  }, [report.checks, selectedCategory]);

  return (
    <div id="afinity-data-integrity-page" className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* 1. Primary Hero Summary */}
      <IntegrityHero
        report={report}
        isScanning={isScanning}
        onRunReconciliation={handleRunReconciliation}
        onExportReport={handleExportReport}
      />

      {/* 2. Subsystem Category Breakdown */}
      <IntegrityCategoryBreakdown
        categories={report.categorySummaries}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {/* 3. Detailed Integrity Checks Table */}
      <IntegrityCheckTable checks={activeChecks} />
    </div>
  );
};
export default DataIntegrityPage;
