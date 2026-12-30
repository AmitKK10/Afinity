import React, { useState } from 'react';
import {
  ShieldCheck,
  Wallet,
  Sparkles,
  TrendingUp,
  Download,
  ArrowRight,
  Check,
  CheckCircle2,
  Lock,
  X,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { AfinityLogo } from '../brand/AfinityLogo';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [currentStep, setCurrentStep] = useState(0);

  const steps = [
    {
      title: '100% Local-First & Private',
      subtitle: 'Your data stays strictly on your device',
      icon: ShieldCheck,
      iconColor: 'text-[var(--color-positive)]',
      bgColor: 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]',
      description:
        'Afinity stores all accounts, cards, balances, and history locally inside your browser’s IndexedDB vault. No server database is required.',
      highlight: 'Zero registration, zero passwords, and zero tracking.',
    },
    {
      title: 'Organize Accounts & Holdings',
      subtitle: 'Complete financial overview in one place',
      icon: Wallet,
      iconColor: 'text-[var(--color-accent-primary)]',
      bgColor: 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)]/30',
      description:
        'Manage Bank accounts, Fixed Deposits, Physical Cash notes, Digital Wallets, Credit Cards, Direct Equities, Mutual Funds, and Khatabook ledgers.',
      highlight: 'All segregated cleanly without double-counting.',
    },
    {
      title: 'Quick Periodic Updates',
      subtitle: 'Update anytime with one tap',
      icon: Sparkles,
      iconColor: 'text-[var(--color-warning)]',
      bgColor: 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]',
      description:
        'Use the central "+ Update" action on your bottom bar to quickly recount cash notes, record closing bank balances, or update investment prices.',
      highlight: 'Keep your net worth up-to-date in under 30 seconds.',
    },
    {
      title: 'Automated Net Worth Engine',
      subtitle: 'Precise financial math & analytics',
      icon: TrendingUp,
      iconColor: 'text-[var(--color-info)]',
      bgColor: 'bg-[var(--color-info-soft)] border-[var(--color-info-border)]',
      description:
        'Afinity continuously evaluates Net Worth = Total Assets - Total Liabilities. Compare snapshots month-over-month and review credit utilization.',
      highlight: 'Automatic trajectory, historical growth, and asset breakdowns.',
    },
    {
      title: 'Safe Backups & Cold Storage',
      subtitle: 'Export and restore your ledger anytime',
      icon: Download,
      iconColor: 'text-[var(--color-accent-primary)]',
      bgColor: 'bg-[var(--color-bg-surface)] border-[var(--color-border-strong)]',
      description:
        'Export JSON backups regularly to keep your financial history secure across device changes and browser cache clears.',
      highlight: 'Full multi-table atomic import and restore protection.',
    },
  ];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      localStorage.setItem('afinity_onboarding_completed', 'true');
      onClose();
    }
  };

  const activeStepData = steps[currentStep];
  const StepIcon = activeStepData.icon;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Welcome to Afinity"
      subtitle="Track • Analyze • Grow — Your Private Financial Command Center"
    >
      <div className="space-y-5 py-1 text-[var(--color-text-primary)]">
        {/* Step Indicator */}
        <div className="flex items-center justify-between gap-1.5 px-1">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full flex-1 transition-all duration-300 ${
                idx === currentStep
                  ? 'bg-[var(--color-accent-primary)]'
                  : idx < currentStep
                  ? 'bg-[var(--color-accent-primary)]/45'
                  : 'bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]'
              }`}
            />
          ))}
        </div>

        {/* Step Content Card */}
        <div className={`p-5 rounded-3xl border ${activeStepData.bgColor} space-y-3.5`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] flex items-center justify-center flex-shrink-0 shadow-sm">
              <StepIcon className={`w-6 h-6 ${activeStepData.iconColor}`} />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider font-heading block">
                Step {currentStep + 1} of {steps.length}
              </span>
              <h3 className="text-base font-bold text-[var(--color-text-primary)] font-heading">
                {activeStepData.title}
              </h3>
            </div>
          </div>

          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            {activeStepData.description}
          </p>

          <div className="p-3 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] flex items-center gap-2 text-xs font-semibold text-[var(--color-text-primary)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] flex-shrink-0" />
            <span>{activeStepData.highlight}</span>
          </div>
        </div>

        {/* Privacy Assurance Box */}
        <div className="p-3 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-muted)] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[var(--color-accent-primary)] flex-shrink-0" />
          <span>Afinity never asks for Bank logins, OTPs, UPI PINs, or broker passwords.</span>
        </div>

        {/* Navigation Action Buttons */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              localStorage.setItem('afinity_onboarding_completed', 'true');
              onClose();
            }}
            className="text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] px-3 py-2 cursor-pointer"
          >
            Skip Tour
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="af-btn-primary py-2.5 px-5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all font-heading active:scale-95"
          >
            <span>{currentStep === steps.length - 1 ? 'Get Started' : 'Next Step'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </Modal>
  );
};
