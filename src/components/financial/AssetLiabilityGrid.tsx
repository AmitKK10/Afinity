import React from 'react';
import { motion } from 'motion/react';
import {
  Banknote,
  Building2,
  Smartphone,
  TrendingUp,
  BookOpen,
  CreditCard as CreditCardIcon,
  ReceiptText,
  ChevronRight,
} from 'lucide-react';
import { FinancialCard } from '../ui/FinancialCard';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { cn } from '../../utils/cn';

const gridContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

const cardItemVariants: any = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

interface AssetLiabilityGridProps {
  cashTotal: number;
  bankTotal: number;
  walletTotal: number;
  investmentTotal: number;
  receivablesTotal: number;
  creditCardTotal: number;
  payablesTotal: number;
  onSelectCategory?: (category: string) => void;
  className?: string;
}

export const AssetLiabilityGrid: React.FC<AssetLiabilityGridProps> = ({
  cashTotal,
  bankTotal,
  walletTotal,
  investmentTotal,
  receivablesTotal,
  creditCardTotal,
  payablesTotal,
  onSelectCategory,
  className,
}) => {
  const assetItems = [
    {
      id: 'investments',
      label: 'Investments',
      sublabel: 'Market holdings & funds',
      amount: investmentTotal,
      icon: TrendingUp,
      tag: 'Portfolio',
    },
    {
      id: 'banks',
      label: 'Banks & Deposits',
      sublabel: 'Deposits & liquid reserves',
      amount: bankTotal,
      icon: Building2,
      tag: 'Liquid',
    },
    {
      id: 'cash',
      label: 'Cash in Hand',
      sublabel: 'Physical currency holdings',
      amount: cashTotal,
      icon: Banknote,
      tag: 'Cash',
    },
    {
      id: 'wallets',
      label: 'Digital Wallets',
      sublabel: 'UPI & prepaid balances',
      amount: walletTotal,
      icon: Smartphone,
      tag: 'Wallet',
    },
    {
      id: 'receivables',
      label: 'Receivables',
      sublabel: 'Open dues owed to you',
      amount: receivablesTotal,
      icon: BookOpen,
      tag: 'Ledger',
    },
  ];

  const liabilityItems = [
    {
      id: 'credit_cards',
      label: 'Credit Cards',
      sublabel: 'Outstanding statement balances',
      amount: creditCardTotal,
      icon: CreditCardIcon,
      tag: 'Cards',
    },
    {
      id: 'payables',
      label: 'Payables & Dues',
      sublabel: 'Pending bills & obligations',
      amount: payablesTotal,
      icon: ReceiptText,
      tag: 'Dues',
    },
  ];

  return (
    <div data-ui-v2="" className={cn('space-y-6', className)}>
      {/* Assets Section */}
      <div>
        <div className="flex items-center justify-between mb-3 px-0.5 border-b border-[var(--color-divider)] pb-2">
          <h3 className="af-editorial-eyebrow text-[var(--color-text-secondary)]">
            Assets Breakdown
          </h3>
          <span className="text-[11px] font-medium text-[var(--color-positive)] af-tabular-num">
            {assetItems.length} categories
          </span>
        </div>

        <motion.div
          variants={gridContainerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          {assetItems.map((item) => {
            const Icon = item.icon;
            return (
              <motion.div key={item.id} variants={cardItemVariants}>
                <FinancialCard
                  id={`asset-card-${item.id}`}
                  hoverEffect
                  onClick={() => onSelectCategory?.(item.id)}
                  className="flex flex-col justify-between p-4 group h-full"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-accent-primary)] flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[13px] font-semibold text-[var(--color-text-primary)] truncate">
                          {item.label}
                        </h4>
                        <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                          {item.sublabel}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-dim)] shrink-0 mt-0.5">
                      {item.tag}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--color-divider)]">
                    <MoneyDisplay
                      amount={item.amount}
                      size="lg"
                      className="font-heading text-[var(--color-text-primary)]"
                    />
                    <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </FinancialCard>
              </motion.div>
            );
          })}
        </motion.div>
      </div>

      {/* Liabilities Section */}
      <div>
        <div className="flex items-center justify-between mb-3 px-0.5 border-b border-[var(--color-divider)] pb-2">
          <h3 className="af-editorial-eyebrow text-[var(--color-text-secondary)]">
            Liabilities &amp; Dues
          </h3>
          <span className="text-[11px] font-medium text-[var(--color-negative)] af-tabular-num">
            {liabilityItems.length} categories
          </span>
        </div>

        <motion.div
          variants={gridContainerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {liabilityItems.map((item) => {
            const Icon = item.icon;
            return (
              <motion.div key={item.id} variants={cardItemVariants}>
                <FinancialCard
                  id={`liability-card-${item.id}`}
                  hoverEffect
                  onClick={() => onSelectCategory?.(item.id)}
                  className="flex flex-col justify-between p-4 group h-full"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-[var(--color-negative)] flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[13px] font-semibold text-[var(--color-text-primary)] truncate">
                          {item.label}
                        </h4>
                        <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                          {item.sublabel}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-dim)] shrink-0 mt-0.5">
                      {item.tag}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--color-divider)]">
                    <MoneyDisplay
                      amount={item.amount}
                      size="lg"
                      colorOverride="coral"
                      className="font-heading"
                    />
                    <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-negative)] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </FinancialCard>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
};
