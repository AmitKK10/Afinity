import React from 'react';
import {
  Building2,
  Banknote,
  Smartphone,
  BookOpen,
  Landmark,
  ChevronRight,
} from 'lucide-react';
import { FinancialAccount } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { Badge } from '../ui/Badge';
import { cn } from '../../utils/cn';

interface AccountCardProps {
  account: FinancialAccount | any;
  onClick?: () => void;
  subtitle?: string;
  badge?: string;
  badgeVariant?: 'emerald' | 'blue' | 'cyan' | 'gold' | 'coral' | 'slate';
  className?: string;
  id?: string;
}

export const AccountCard: React.FC<AccountCardProps> = ({
  account,
  onClick,
  subtitle,
  badge,
  badgeVariant = 'slate',
  className,
  id,
}) => {
  const getCategoryIcon = (category: string) => {
    const cls = 'w-4 h-4 text-[var(--color-accent-primary)]';
    switch (category) {
      case 'bank':
        return <Building2 className={cls} />;
      case 'fd':
        return <Landmark className="w-4 h-4 text-[var(--color-positive)]" />;
      case 'cash':
        return <Banknote className={cls} />;
      case 'wallet':
        return <Smartphone className={cls} />;
      case 'receivable':
      case 'payable':
      case 'khatabook':
        return <BookOpen className={cls} />;
      default:
        return <Building2 className="w-4 h-4 text-[var(--color-text-muted)]" />;
    }
  };

  return (
    <div
      id={id || `account-card-${account.id}`}
      data-ui-v2=""
      onClick={onClick}
      className={cn(
        'group flex items-center justify-between p-4 rounded-2xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-all shadow-xs',
        onClick && 'cursor-pointer active:scale-[0.99]',
        className
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center flex-shrink-0">
          {getCategoryIcon(account.category)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="text-[13px] font-semibold text-[var(--color-text-primary)] truncate">
              {account.name || account.personName}
            </h4>
            {badge && (
              <Badge variant={badgeVariant} size="sm">
                {badge}
              </Badge>
            )}
          </div>

          <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
            {subtitle ||
              account.accountNumberMasked ||
              account.location ||
              account.institutionName ||
              account.reason ||
              'Account'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 pl-3 text-right flex-shrink-0">
        <div>
          <MoneyDisplay
            amount={account.balance ?? account.amount ?? account.currentValue}
            size="md"
            colorOverride={account.category === 'payable' ? 'coral' : undefined}
            className="font-heading"
          />
          {account.interestRate && (
            <p className="text-[10px] text-[var(--color-positive)] font-semibold mt-0.5 af-tabular-num">
              {account.interestRate}% p.a.
            </p>
          )}
        </div>

        {onClick && (
          <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] group-hover:translate-x-0.5 transition-all" />
        )}
      </div>
    </div>
  );
};
