import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote,
  Building2,
  Smartphone,
  BookOpen,
  Sparkles,
  Settings,
  Database,
  History,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Info,
  ChevronRight,
  Lock,
  UploadCloud,
  FileText,
  Calendar,
  Tags,
  ArrowLeftRight,
  UserCheck,
} from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { AfinityLogo } from '../brand/AfinityLogo';
import { useSecurity } from '../../context/SecurityContext';
import { MORE_MENU_GROUPS, ModuleLauncherItem } from '../../utils/navigationConfig';

interface SecondaryMenuSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings?: () => void;
  onExportData?: () => void;
  onImportData?: () => void;
  onOpenPdfModal?: () => void;
  onOpenCategories?: () => void;
}

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  ShieldAlert,
  ShieldCheck,
  Calendar,
  FileText,
  Banknote,
  Building2,
  Smartphone,
  BookOpen,
  Sparkles,
  History,
  ArrowLeftRight,
  Tags,
  UploadCloud,
  Settings,
  Database,
  UserCheck,
};

function getToneStyles(tone: ModuleLauncherItem['tone']): React.CSSProperties {
  switch (tone) {
    case 'positive':
      return {
        backgroundColor: 'var(--color-positive-soft)',
        borderColor: 'var(--color-positive-border)',
        color: 'var(--color-positive)',
      };
    case 'warning':
      return {
        backgroundColor: 'var(--color-warning-soft)',
        borderColor: 'var(--color-warning-border)',
        color: 'var(--color-warning)',
      };
    case 'negative':
      return {
        backgroundColor: 'var(--color-negative-soft)',
        borderColor: 'var(--color-negative-border)',
        color: 'var(--color-negative)',
      };
    case 'info':
      return {
        backgroundColor: 'var(--color-info-soft)',
        borderColor: 'var(--color-info-border)',
        color: 'var(--color-info)',
      };
    case 'accent':
      return {
        backgroundColor: 'var(--color-accent-primary-soft)',
        borderColor: 'var(--color-border-highlight)',
        color: 'var(--color-accent-primary)',
      };
    default:
      return {
        backgroundColor: 'var(--color-bg-elevated)',
        borderColor: 'var(--color-border-default)',
        color: 'var(--color-text-secondary)',
      };
  }
}

export const SecondaryMenuSheet: React.FC<SecondaryMenuSheetProps> = ({
  isOpen,
  onClose,
  onOpenSettings,
  onExportData,
  onImportData,
  onOpenPdfModal,
  onOpenCategories,
}) => {
  const navigate = useNavigate();
  const { isPasscodeConfigured, lockVault } = useSecurity();

  const handleItemClick = (item: ModuleLauncherItem) => {
    onClose();
    if (item.modalKey) {
      switch (item.modalKey) {
        case 'pdf_export':
          onOpenPdfModal?.();
          return;
        case 'categories':
          if (onOpenCategories) {
            onOpenCategories();
          } else {
            navigate('/categories');
          }
          return;
        case 'import_data':
          onImportData?.();
          return;
        case 'backup':
          onExportData?.();
          return;
        case 'settings':
          onOpenSettings?.();
          return;
      }
    }
    if (item.route) {
      navigate(item.route);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Modules & Tools"
      subtitle="Ledgers, analytics, exports, and vault preferences"
    >
      <div data-ui-v2="" className="space-y-5 pb-2">
        {/* Theme-aware Brand Banner */}
        <div
          className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
          style={{
            background: 'var(--gradient-hero)',
            borderColor: 'var(--color-border-default)',
          }}
        >
          <AfinityLogo size="sm" showWordmark={true} showTagline={true} />
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.14em] shrink-0"
            style={{ color: 'var(--color-text-muted)' }}
          >
            Local Vault
          </span>
        </div>

        {/* Grouped Single-Layer Module Lists */}
        {MORE_MENU_GROUPS.map((group) => (
          <section key={group.id} className="space-y-2">
            <h3 className="af-editorial-eyebrow px-1">
              {group.title}
            </h3>
            <div
              className="rounded-2xl border overflow-hidden divide-y"
              style={{
                backgroundColor: 'var(--color-bg-card)',
                borderColor: 'var(--color-border-card)',
                borderStyle: 'solid',
              }}
            >
              {group.items.map((item, idx) => {
                const Icon = ICON_MAP[item.iconName] ?? Info;
                return (
                  <button
                    key={item.key}
                    type="button"
                    id={`secondary-menu-${item.key}`}
                    onClick={() => handleItemClick(item)}
                    className="w-full min-h-[58px] flex items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors cursor-pointer group hover:bg-[var(--color-bg-hover)] active:bg-[var(--color-bg-subtle)]"
                    style={
                      idx > 0
                        ? { borderTopColor: 'var(--color-divider)' }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
                        style={getToneStyles(item.tone)}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <h4
                          className="text-sm font-semibold font-heading truncate leading-tight"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          {item.label}
                        </h4>
                        <p
                          className="text-xs truncate mt-0.5 leading-snug"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                      style={{ color: 'var(--color-text-dim)' }}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        {/* Quick Vault Lock Action */}
        {isPasscodeConfigured && (
          <button
            type="button"
            id="secondary-menu-lock-vault"
            onClick={() => {
              onClose();
              lockVault();
            }}
            className="w-full min-h-[58px] flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-colors text-left cursor-pointer group"
            style={{
              backgroundColor: 'var(--color-negative-soft)',
              borderColor: 'var(--color-negative-border)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--color-bg-card)',
                  borderColor: 'var(--color-negative-border)',
                  color: 'var(--color-negative)',
                }}
              >
                <Lock className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <h4
                  className="text-sm font-bold font-heading truncate"
                  style={{ color: 'var(--color-negative)' }}
                >
                  Lock Financial Vault Now
                </h4>
                <p
                  className="text-xs truncate mt-0.5"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  Immediate screen lock protection
                </p>
              </div>
            </div>
            <ChevronRight
              className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5"
              style={{ color: 'var(--color-negative)' }}
            />
          </button>
        )}

        <div
          className="p-3 rounded-xl border text-[11px] flex items-center gap-2.5"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-muted)',
          }}
        >
          <Shield
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--color-accent-primary)' }}
          />
          <span>Private offline-first personal ledger stored locally on this device.</span>
        </div>

        <p className="text-center text-[11px] text-[var(--color-text-dim)] pt-0.5">
          Developed &amp; Maintained by{' '}
          <span className="font-medium text-[var(--color-text-muted)]">Amit Kiran Kar</span>
        </p>
      </div>
    </BottomSheet>
  );
};
