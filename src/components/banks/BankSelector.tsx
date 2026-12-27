import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  X,
  Check,
  Building2,
  Plus,
  Sparkles,
  LayoutGrid,
  List,
  ShieldCheck,
  Globe2,
  Landmark,
  Zap,
} from 'lucide-react';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { getBankBrandTheme, BankBrandTheme } from '../../utils/bankThemes';
import { cn } from '../../utils/cn';

export interface BankOption {
  id: string;
  name: string;
  short: string;
  category: 'popular' | 'private' | 'psu' | 'sfb_neo' | 'foreign';
  defaultIfsc?: string;
  theme?: string;
  badgeBg?: string;
  isPopular?: boolean;
}

export const BANK_DIRECTORY: BankOption[] = [
  // Top Popular Indian Banks
  { id: 'hdfc', name: 'HDFC Bank', short: 'HDFC', category: 'popular', defaultIfsc: 'HDFC0000001', theme: 'hdfc', isPopular: true },
  { id: 'sbi', name: 'State Bank of India', short: 'SBI', category: 'popular', defaultIfsc: 'SBIN0000001', theme: 'sbi', isPopular: true },
  { id: 'icici', name: 'ICICI Bank', short: 'ICICI', category: 'popular', defaultIfsc: 'ICIC0000001', theme: 'icici', isPopular: true },
  { id: 'axis', name: 'Axis Bank', short: 'AXIS', category: 'popular', defaultIfsc: 'UTIB0000001', theme: 'axis', isPopular: true },
  { id: 'kotak', name: 'Kotak Mahindra Bank', short: 'KOTAK', category: 'popular', defaultIfsc: 'KKBK0000001', theme: 'kotak', isPopular: true },
  { id: 'pnb', name: 'Punjab National Bank', short: 'PNB', category: 'popular', defaultIfsc: 'PUNB0000001', theme: 'pnb', isPopular: true },
  { id: 'bob', name: 'Bank of Baroda', short: 'BOB', category: 'popular', defaultIfsc: 'BARB0000001', theme: 'bob', isPopular: true },
  { id: 'canara', name: 'Canara Bank', short: 'CANARA', category: 'popular', defaultIfsc: 'CNRB0000001', theme: 'canara', isPopular: true },
  { id: 'union', name: 'Union Bank of India', short: 'UBI', category: 'popular', defaultIfsc: 'UBIN0000001', theme: 'union', isPopular: true },
  { id: 'idfc', name: 'IDFC FIRST Bank', short: 'IDFC', category: 'popular', defaultIfsc: 'IDFB0000001', theme: 'idfc', isPopular: true },
  { id: 'indusind', name: 'IndusInd Bank', short: 'INDUSIND', category: 'popular', defaultIfsc: 'INDB0000001', theme: 'indusind', isPopular: true },
  { id: 'federal', name: 'Federal Bank', short: 'FEDERAL', category: 'popular', defaultIfsc: 'FDRL0000001', theme: 'federal', isPopular: true },
  { id: 'au', name: 'AU Small Finance Bank', short: 'AU SFB', category: 'popular', defaultIfsc: 'AUBL0000001', theme: 'au', isPopular: true },
  { id: 'yes', name: 'YES Bank', short: 'YES', category: 'popular', defaultIfsc: 'YESB0000001', theme: 'yes', isPopular: true },

  // Private Sector Banks
  { id: 'bandhan', name: 'Bandhan Bank', short: 'BANDHAN', category: 'private', defaultIfsc: 'BDBL0000001', theme: 'bandhan' },
  { id: 'rbl', name: 'RBL Bank', short: 'RBL', category: 'private', defaultIfsc: 'RATN0000001', theme: 'rbl' },
  { id: 'kvb', name: 'Karur Vysya Bank', short: 'KVB', category: 'private', defaultIfsc: 'KVBL0000001', theme: 'kvb' },
  { id: 'cub', name: 'City Union Bank', short: 'CUB', category: 'private', defaultIfsc: 'CIUB0000001', theme: 'cub' },
  { id: 'sib', name: 'South Indian Bank', short: 'SIB', category: 'private', defaultIfsc: 'SIBL0000001', theme: 'sib' },
  { id: 'ktk', name: 'Karnataka Bank', short: 'KTK', category: 'private', defaultIfsc: 'KARB0000001', theme: 'ktk' },
  { id: 'csb', name: 'CSB Bank', short: 'CSB', category: 'private', defaultIfsc: 'CSBK0000001', theme: 'default' },
  { id: 'tmb', name: 'Tamilnad Mercantile Bank', short: 'TMB', category: 'private', defaultIfsc: 'TMBL0000001', theme: 'default' },
  { id: 'dcb', name: 'DCB Bank', short: 'DCB', category: 'private', defaultIfsc: 'DCBL0000001', theme: 'default' },
  { id: 'jkb', name: 'Jammu & Kashmir Bank', short: 'JKB', category: 'private', defaultIfsc: 'JAKA0000001', theme: 'default' },

  // Public Sector / Govt Banks
  { id: 'boi', name: 'Bank of India', short: 'BOI', category: 'psu', defaultIfsc: 'BKID0000001', theme: 'boi' },
  { id: 'indian', name: 'Indian Bank', short: 'INDIAN', category: 'psu', defaultIfsc: 'IDIB0000001', theme: 'indian' },
  { id: 'cbi', name: 'Central Bank of India', short: 'CBI', category: 'psu', defaultIfsc: 'CBIN0000001', theme: 'cbi' },
  { id: 'iob', name: 'Indian Overseas Bank', short: 'IOB', category: 'psu', defaultIfsc: 'IOBA0000001', theme: 'iob' },
  { id: 'uco', name: 'UCO Bank', short: 'UCO', category: 'psu', defaultIfsc: 'UCBA0000001', theme: 'uco' },
  { id: 'bom', name: 'Bank of Maharashtra', short: 'BOM', category: 'psu', defaultIfsc: 'MAHB0000001', theme: 'bom' },
  { id: 'psb', name: 'Punjab & Sind Bank', short: 'PSB', category: 'psu', defaultIfsc: 'PSIB0000001', theme: 'psb' },

  // Small Finance & Neo Banks
  { id: 'equitas', name: 'Equitas Small Finance Bank', short: 'EQUITAS', category: 'sfb_neo', defaultIfsc: 'ESFB0000001', theme: 'default' },
  { id: 'ujjivan', name: 'Ujjivan Small Finance Bank', short: 'UJJIVAN', category: 'sfb_neo', defaultIfsc: 'UJVN0000001', theme: 'default' },
  { id: 'jana', name: 'Jana Small Finance Bank', short: 'JANA', category: 'sfb_neo', defaultIfsc: 'JSFB0000001', theme: 'default' },
  { id: 'utkarsh', name: 'Utkarsh Small Finance Bank', short: 'UTKARSH', category: 'sfb_neo', defaultIfsc: 'UTKS0000001', theme: 'default' },
  { id: 'suryoday', name: 'Suryoday Small Finance Bank', short: 'SURYODAY', category: 'sfb_neo', defaultIfsc: 'SURY0000001', theme: 'default' },
  { id: 'capital', name: 'Capital Small Finance Bank', short: 'CAPITAL', category: 'sfb_neo', defaultIfsc: 'CLBL0000001', theme: 'default' },
  { id: 'jupiter', name: 'Jupiter (Federal Bank)', short: 'JUPITER', category: 'sfb_neo', defaultIfsc: 'FDRL0000001', theme: 'jupiter' },
  { id: 'fi', name: 'Fi Money (Federal Bank)', short: 'FI', category: 'sfb_neo', defaultIfsc: 'FDRL0000001', theme: 'fi' },
  { id: 'sbm', name: 'SBM Bank India', short: 'SBM', category: 'sfb_neo', defaultIfsc: 'STCB0000001', theme: 'sbm' },
  { id: 'airtel', name: 'Airtel Payments Bank', short: 'AIRTEL', category: 'sfb_neo', defaultIfsc: 'AIRP0000001', theme: 'airtel' },
  { id: 'ippb', name: 'India Post Payments Bank', short: 'IPPB', category: 'sfb_neo', defaultIfsc: 'IPOS0000001', theme: 'ippb' },
  { id: 'paytm', name: 'Paytm Payments Bank', short: 'PAYTM', category: 'sfb_neo', defaultIfsc: 'PYTM0000001', theme: 'paytm' },
  { id: 'jio', name: 'Jio Payments Bank', short: 'JIO', category: 'sfb_neo', defaultIfsc: 'JIOP0000001', theme: 'jio' },

  // Foreign / Multinational Banks
  { id: 'sc', name: 'Standard Chartered', short: 'SC', category: 'foreign', defaultIfsc: 'SCBL0000001', theme: 'sc' },
  { id: 'hsbc', name: 'HSBC India', short: 'HSBC', category: 'foreign', defaultIfsc: 'HSBC0000001', theme: 'hsbc' },
  { id: 'dbs', name: 'DBS Bank India', short: 'DBS', category: 'foreign', defaultIfsc: 'DBSS0000001', theme: 'dbs' },
  { id: 'citi', name: 'Citibank India', short: 'CITI', category: 'foreign', defaultIfsc: 'CITI0000001', theme: 'citi' },
  { id: 'deutsche', name: 'Deutsche Bank India', short: 'DEUTSCHE', category: 'foreign', defaultIfsc: 'DEUT0000001', theme: 'deutsche' },
  { id: 'barclays', name: 'Barclays Bank India', short: 'BARCLAYS', category: 'foreign', defaultIfsc: 'BARC0000001', theme: 'default' },
];

export interface BankSelectionResult {
  id?: string;
  name: string;
  short: string;
  defaultIfsc?: string;
  theme?: string;
  isCustom?: boolean;
}

interface BankSelectorProps {
  selectedBankName: string;
  onSelectBank: (bank: BankSelectionResult) => void;
  label?: string;
  showCustomInput?: boolean;
  maxHeight?: string;
  className?: string;
  allowCustomBank?: boolean;
  compact?: boolean;
}

export const BankSelector: React.FC<BankSelectorProps> = ({
  selectedBankName,
  onSelectBank,
  label = 'Select Bank / Financial Institution',
  maxHeight = 'max-h-64 sm:max-h-72',
  className = '',
  allowCustomBank = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customBankName, setCustomBankName] = useState('');
  const [customIfsc, setCustomIfsc] = useState('');

  const matchingPreset = useMemo(() => {
    if (!selectedBankName) return null;
    return (
      BANK_DIRECTORY.find(
        (b) =>
          b.name.toLowerCase() === selectedBankName.toLowerCase() ||
          b.short.toLowerCase() === selectedBankName.toLowerCase()
      ) || null
    );
  }, [selectedBankName]);

  useEffect(() => {
    if (selectedBankName && !matchingPreset && selectedBankName !== 'Custom Bank') {
      setCustomBankName(selectedBankName);
    }
  }, [selectedBankName, matchingPreset]);

  const filteredBanks = useMemo(() => {
    let list = BANK_DIRECTORY;

    if (activeCategory === 'popular') {
      list = list.filter((b) => b.isPopular || b.category === 'popular');
    } else if (activeCategory === 'private') {
      list = list.filter(
        (b) =>
          b.category === 'private' ||
          (b.isPopular &&
            [
              'HDFC Bank',
              'ICICI Bank',
              'Axis Bank',
              'Kotak Mahindra Bank',
              'IDFC FIRST Bank',
              'IndusInd Bank',
              'Federal Bank',
              'YES Bank',
            ].includes(b.name))
      );
    } else if (activeCategory === 'psu') {
      list = list.filter(
        (b) =>
          b.category === 'psu' ||
          (b.isPopular &&
            [
              'State Bank of India',
              'Punjab National Bank',
              'Bank of Baroda',
              'Canara Bank',
              'Union Bank of India',
            ].includes(b.name))
      );
    } else if (activeCategory === 'sfb_neo') {
      list = list.filter(
        (b) => b.category === 'sfb_neo' || (b.isPopular && ['AU Small Finance Bank'].includes(b.name))
      );
    } else if (activeCategory === 'foreign') {
      list = list.filter((b) => b.category === 'foreign');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.short.toLowerCase().includes(q) ||
          (b.defaultIfsc && b.defaultIfsc.toLowerCase().includes(q))
      );
    }

    return list;
  }, [searchQuery, activeCategory]);

  const categories = [
    { id: 'all', label: 'All Banks', icon: Landmark, count: BANK_DIRECTORY.length },
    { id: 'popular', label: 'Popular', icon: Sparkles, count: 14 },
    { id: 'psu', label: 'Govt / PSU', icon: ShieldCheck, count: 12 },
    { id: 'private', label: 'Private', icon: Building2, count: 18 },
    { id: 'sfb_neo', label: 'SFB & Neo', icon: Zap, count: 14 },
    { id: 'foreign', label: 'Foreign', icon: Globe2, count: 6 },
  ];

  const handleSelectPreset = (bank: BankOption) => {
    setIsCustomMode(false);
    onSelectBank({
      id: bank.id,
      name: bank.name,
      short: bank.short,
      defaultIfsc: bank.defaultIfsc,
      theme: bank.theme,
      isCustom: false,
    });
  };

  const handleApplyCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customBankName.trim();
    if (!trimmed) return;

    const shortCode = trimmed
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 4)
      .toUpperCase();

    onSelectBank({
      id: `custom_${Date.now()}`,
      name: trimmed,
      short: shortCode || 'BANK',
      defaultIfsc: customIfsc.trim().toUpperCase() || `${shortCode}0000001`,
      theme: 'custom',
      isCustom: true,
    });
  };

  const customThemePreview: BankBrandTheme = useMemo(
    () => getBankBrandTheme(customBankName || 'Custom Bank'),
    [customBankName]
  );

  return (
    <div className={cn('space-y-2.5', className)} id="bank-selector-container" data-ui-v2="">
      {/* Header & View Mode Switcher */}
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.1em] flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          <span>{label}</span>
        </label>

        <div className="flex items-center gap-0.5 bg-[var(--color-bg-subtle)] p-0.5 rounded-lg border border-[var(--color-border-default)]">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            title="Grid view"
            className={cn(
              'p-1.5 rounded-md transition-colors cursor-pointer',
              viewMode === 'grid'
                ? 'bg-[var(--color-bg-card)] text-[var(--color-accent-primary)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            title="List view"
            className={cn(
              'p-1.5 rounded-md transition-colors cursor-pointer',
              viewMode === 'list'
                ? 'bg-[var(--color-bg-card)] text-[var(--color-accent-primary)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)] pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search bank name, short code, or IFSC..."
          className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)] transition-colors placeholder:text-[var(--color-text-dim)]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                'flex items-center gap-1.5 px-2.5 min-h-[34px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 cursor-pointer border',
                isActive
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Icon className="w-3 h-3" />
              <span>{cat.label}</span>
              <span className="text-[10px] tabular-nums opacity-70">{cat.count}</span>
            </button>
          );
        })}
      </div>

      {/* Selection Scroll Area */}
      <div
        className={cn(
          'overflow-y-auto rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] p-2 sm:p-2.5',
          maxHeight
        )}
      >
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {allowCustomBank && (
              <button
                type="button"
                onClick={() => setIsCustomMode(true)}
                className={cn(
                  'flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-colors cursor-pointer relative',
                  isCustomMode || (!matchingPreset && selectedBankName && selectedBankName !== '')
                    ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                    : 'bg-[var(--color-bg-card)] border-dashed border-[var(--color-border-strong)] text-[var(--color-text-secondary)] hover:border-[var(--color-accent-primary)]'
                )}
              >
                <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] mb-1.5">
                  <Plus className="w-4 h-4" />
                </div>
                <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate w-full">
                  Other / Custom
                </div>
                <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5 truncate w-full">
                  Unlisted institution
                </div>
              </button>
            )}

            {filteredBanks.map((bank) => {
              const isSelected =
                !isCustomMode &&
                (selectedBankName.toLowerCase() === bank.name.toLowerCase() ||
                  selectedBankName.toLowerCase() === bank.short.toLowerCase());

              return (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => handleSelectPreset(bank)}
                  className={cn(
                    'flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer relative',
                    isSelected
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-card)] border-[var(--color-border-default)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]'
                  )}
                >
                  <div className="flex items-center justify-between w-full mb-1.5">
                    <BankBrandBadge bankName={bank.name} size="sm" showName={false} />
                    <span className="text-[10px] font-mono text-[var(--color-text-muted)] tracking-tight">
                      {bank.short}
                    </span>
                  </div>

                  <div className="text-xs font-semibold text-[var(--color-text-primary)] line-clamp-1 w-full">
                    {bank.name}
                  </div>

                  {bank.defaultIfsc && (
                    <div className="text-[10px] text-[var(--color-text-dim)] font-mono mt-0.5 truncate w-full">
                      {bank.defaultIfsc.slice(0, 4)}…
                    </div>
                  )}

                  {isSelected && (
                    <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[var(--color-accent-primary)] text-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-divider)]">
            {allowCustomBank && (
              <button
                type="button"
                onClick={() => setIsCustomMode(true)}
                className={cn(
                  'w-full flex items-center justify-between p-2.5 rounded-lg text-left transition-colors cursor-pointer',
                  isCustomMode || (!matchingPreset && selectedBankName && selectedBankName !== '')
                    ? 'bg-[var(--color-warning-soft)]'
                    : 'hover:bg-[var(--color-bg-card)]'
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg border border-dashed border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary)]">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                      Other / Custom Financial Institution
                    </div>
                    <div className="text-[11px] text-[var(--color-text-muted)]">
                      Specify custom bank name &amp; IFSC
                    </div>
                  </div>
                </div>
              </button>
            )}

            {filteredBanks.map((bank) => {
              const isSelected =
                !isCustomMode &&
                (selectedBankName.toLowerCase() === bank.name.toLowerCase() ||
                  selectedBankName.toLowerCase() === bank.short.toLowerCase());

              return (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => handleSelectPreset(bank)}
                  className={cn(
                    'w-full flex items-center justify-between p-2.5 rounded-lg text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[var(--color-accent-primary-soft)]'
                      : 'hover:bg-[var(--color-bg-card)]'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BankBrandBadge bankName={bank.name} size="sm" showName={false} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                        {bank.name}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-muted)] font-mono truncate">
                        {bank.short}
                        {bank.defaultIfsc ? ` · ${bank.defaultIfsc}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="text-[10px] text-[var(--color-text-dim)] capitalize">
                      {bank.category.replace('_', ' ')}
                    </span>
                    {isSelected && (
                      <div className="w-4 h-4 rounded-full bg-[var(--color-accent-primary)] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {filteredBanks.length === 0 && (
          <div className="py-8 px-4 text-center space-y-2.5">
            <Search className="w-5 h-5 text-[var(--color-text-dim)] mx-auto" />
            <div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                No preset bank found for "{searchQuery}"
              </div>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                Add it as a custom financial institution below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCustomBankName(searchQuery);
                setIsCustomMode(true);
                handleApplyCustom();
              }}
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[var(--color-accent-primary)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Use "{searchQuery}"</span>
            </button>
          </div>
        )}
      </div>

      {/* Custom Bank Input Panel */}
      {(isCustomMode || (!matchingPreset && selectedBankName && selectedBankName !== '')) && (
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-highlight)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Custom Institution Details
            </span>
            <button
              type="button"
              onClick={() => setIsCustomMode(false)}
              className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] underline cursor-pointer"
            >
              Back to Presets
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
                Bank / Provider Name *
              </label>
              <input
                type="text"
                value={customBankName}
                onChange={(e) => {
                  const name = e.target.value;
                  setCustomBankName(name);
                  const short = name
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 4)
                    .toUpperCase();
                  onSelectBank({
                    name,
                    short: short || 'BANK',
                    defaultIfsc: customIfsc || `${short}0000001`,
                    isCustom: true,
                  });
                }}
                placeholder="e.g. Kerala Gramin Bank"
                className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-accent-primary)]"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
                IFSC Prefix (Optional)
              </label>
              <input
                type="text"
                value={customIfsc}
                onChange={(e) => {
                  const upper = e.target.value.toUpperCase();
                  setCustomIfsc(upper);
                  onSelectBank({
                    name: customBankName,
                    short: customBankName
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 4)
                      .toUpperCase(),
                    defaultIfsc: upper,
                    isCustom: true,
                  });
                }}
                placeholder="e.g. KLGB0001234"
                maxLength={11}
                className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-mono focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
          </div>

          {customBankName.trim() && (
            <div className="flex items-center justify-between pt-2 border-t border-[var(--color-divider)]">
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs border',
                    customThemePreview.logoBg,
                    customThemePreview.logoBorder
                  )}
                >
                  <span className="text-white font-mono text-[10px] font-bold">
                    {customThemePreview.shortCode}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                    {customBankName}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">
                    Custom institution selected
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
