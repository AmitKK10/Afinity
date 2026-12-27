import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  Inbox,
  Layers,
  PiggyBank,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  EFFECT_INTENSITY_OPTIONS,
  THEME_PRESET_LIST,
  ThemeId,
  auditThemeContrast,
  getThemeDefinition,
} from '../../services/themeEngine';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import {
  Badge,
  BottomSheet,
  Button,
  ChangeIndicator,
  ChartTooltipCard,
  Checkbox,
  CompactMetricCard,
  DateInput,
  DateSelector,
  EmptyState,
  FilterChip,
  FinancialAmountInput,
  FinancialCard,
  FloatingActionButton,
  FormField,
  MetricCard,
  Modal,
  MoneyDisplay,
  NotesField,
  ProgressBar,
  ProgressCard,
  QuickAction,
  RadioControl,
  SearchInput,
  SectionHeader,
  SegmentedControl,
  SelectControl,
  SelectField,
  SelectionSheet,
  Skeleton,
  StatusCard,
  Switch,
  TextInput,
  TransactionCard,
  useChartTheme,
} from '../../components/ui';

/**
 * DEVELOPMENT-ONLY DESIGN SYSTEM SHOWCASE (AFINITY PREMIUM V3)
 *
 * Houses:
 * 1. Interactive 3-Direction Creative Exploration (Direction A Selected Winner)
 * 2. Complete V3 theme, contrast, typography, effect intensity, and component lab
 *
 * Strictly isolated: NEVER imports IndexedDB (db), repository, or calculations.
 * Uses synthetic example figures only and exposes zero destructive controls.
 * Gated behind `import.meta.env.DEV` in App.tsx so it is excluded from production builds.
 */

type CreativeDirectionId = 'editorial' | 'obsidian' | 'platinum';

interface CreativeDirectionSpec {
  id: CreativeDirectionId;
  code: string;
  name: string;
  tagline: string;
  selected?: boolean;
  rationale: string;
  surfaceBg: string;
  cardBg: string;
  inkPrimary: string;
  inkMuted: string;
  accent: string;
  accentInk: string;
  border: string;
  positive: string;
  negative: string;
  headingFont: string;
  bodyFont: string;
  paletteSwatches: string[];
  themePairing: string;
}

const CREATIVE_DIRECTIONS: CreativeDirectionSpec[] = [
  {
    id: 'editorial',
    code: 'Direction A',
    name: 'Private Banking Editorial',
    tagline: 'Warm alabaster ivory, espresso obsidian, burnished bronze & serif wealth numerals.',
    selected: true,
    rationale:
      'Selected winner: unmistakably luxurious and timeless on both sunlit daylight paper and deep obsidian dark mode. Editorial serif numerals elevate net-worth clarity without neon clichés.',
    surfaceBg: '#f6f3ed',
    cardBg: '#fffefb',
    inkPrimary: '#1a1714',
    inkMuted: '#635a4f',
    accent: '#7a5026',
    accentInk: '#ffffff',
    border: 'rgba(26, 23, 20, 0.12)',
    positive: '#165e41',
    negative: '#8c2633',
    headingFont: "'Fraunces Variable', 'Fraunces', Georgia, serif",
    bodyFont: "'Manrope Variable', 'Manrope', sans-serif",
    paletteSwatches: ['#f6f3ed', '#110f0d', '#7a5026', '#d4a96a', '#165e41', '#8c2633'],
    themePairing: 'Alabaster Ivory (Light) + Private Obsidian (Dark)',
  },
  {
    id: 'obsidian',
    code: 'Direction B',
    name: 'Obsidian Signature',
    tagline: 'Deep architectural charcoal, brushed platinum metal & sharp geometric discipline.',
    rationale:
      'Strong industrial monochrome elegance; incorporated as our refined Graphite Silver preset while Direction A provides warmer brand differentiation and stronger light-mode delight.',
    surfaceBg: '#121316',
    cardBg: '#1b1d22',
    inkPrimary: '#f4f5f7',
    inkMuted: '#9da2ac',
    accent: '#d4d8df',
    accentInk: '#121316',
    border: 'rgba(212, 216, 223, 0.16)',
    positive: '#5ec299',
    negative: '#e07a83',
    headingFont: "'Manrope Variable', 'Manrope', sans-serif",
    bodyFont: "'Manrope Variable', 'Manrope', sans-serif",
    paletteSwatches: ['#121316', '#1b1d22', '#2f333c', '#d4d8df', '#eef0f3'],
    themePairing: 'Graphite Silver monochrome architectural mode',
  },
  {
    id: 'platinum',
    code: 'Direction C',
    name: 'Liquid Platinum',
    tagline: 'Pearlescent mineral surfaces, muted iridescent mist & sculptural frosted planes.',
    rationale:
      'Expressive atmospheric aesthetic; selectively reserved for our Premium & Cinematic effect intensity tiers so day-to-day reading contrast stays razor sharp.',
    surfaceBg: '#eef0f4',
    cardBg: 'rgba(255, 255, 255, 0.84)',
    inkPrimary: '#1b202b',
    inkMuted: '#566073',
    accent: '#3e4e6e',
    accentInk: '#ffffff',
    border: 'rgba(62, 78, 110, 0.16)',
    positive: '#1d6f5a',
    negative: '#9a344c',
    headingFont: "'Fraunces Variable', 'Fraunces', Georgia, serif",
    bodyFont: "'Manrope Variable', 'Manrope', sans-serif",
    paletteSwatches: ['#eef0f4', '#ffffff', '#cfd6e4', '#3e4e6e', '#a9b5cc'],
    themePairing: 'Translucent pearl layers in Premium / Cinematic mode',
  },
];

const SAMPLE_TREND = [
  { month: 'Jul', netWorth: 1840000, cashflow: 42000 },
  { month: 'Aug', netWorth: 1925000, cashflow: 48500 },
  { month: 'Sep', netWorth: 1898000, cashflow: 31200 },
  { month: 'Oct', netWorth: 2045000, cashflow: 54800 },
  { month: 'Nov', netWorth: 2152000, cashflow: 59400 },
  { month: 'Dec', netWorth: 2298400, cashflow: 66200 },
];

const SAMPLE_SELECT_OPTIONS = [
  { value: 'hdfc', label: 'HDFC Savings', sublabel: 'Salary account · Illustrative', badge: 'Primary', badgeColor: 'cyan' as const },
  { value: 'icici', label: 'ICICI Wealth', sublabel: 'Reserve fund · Illustrative', badge: 'Active', badgeColor: 'emerald' as const },
  { value: 'gold', label: 'Sovereign Gold', sublabel: 'Long-term allocation · Illustrative', badge: 'Invest', badgeColor: 'amber' as const },
  { value: 'cc', label: 'Sapphire Credit', sublabel: 'Statement cycle 18th · Illustrative', badge: 'Card', badgeColor: 'purple' as const },
  { value: 'fd', label: 'Term Deposit', sublabel: 'Matures Nov 2027 · Illustrative', badge: 'Locked', badgeColor: 'slate' as const },
  { value: 'cash', label: 'Cash Reserve', sublabel: 'Physical vault · Illustrative', badge: 'Liquid', badgeColor: 'emerald' as const },
];

export const DesignShowcasePage: React.FC = () => {
  const { appearance, systemPreference, updateAppearance } = useSystemThemeSync();
  const chartTheme = useChartTheme();

  const [selectedDirection, setSelectedDirection] = useState<CreativeDirectionId>('editorial');
  const [segmentValue, setSegmentValue] = useState<'overview' | 'income' | 'expense'>('overview');
  const [activeChips, setActiveChips] = useState<string[]>(['all']);
  const [switchOn, setSwitchOn] = useState(true);
  const [checked, setChecked] = useState(true);
  const [radioValue, setRadioValue] = useState<'balanced' | 'growth'>('balanced');
  const [dateValue, setDateValue] = useState('2026-12-25');
  const [periodValue, setPeriodValue] = useState('2026-12');
  const [amountDraft, setAmountDraft] = useState('24500');
  const [searchDraft, setSearchDraft] = useState('');
  const [textDraft, setTextDraft] = useState('Monthly Index SIP');
  const [notesDraft, setNotesDraft] = useState('Illustrative sample note only.');
  const [selectValue, setSelectValue] = useState('hdfc');
  const [nativeSelect, setNativeSelect] = useState('savings');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isSelectSheetOpen, setIsSelectSheetOpen] = useState(false);
  const [multiValues, setMultiValues] = useState<string[]>(['hdfc', 'icici']);

  const activeTheme = useMemo(
    () => getThemeDefinition(appearance.themeId, systemPreference),
    [appearance.themeId, systemPreference]
  );
  const contrastAudit = useMemo(() => auditThemeContrast(activeTheme), [activeTheme]);
  const currentDirection = useMemo(
    () => CREATIVE_DIRECTIONS.find((d) => d.id === selectedDirection) || CREATIVE_DIRECTIONS[0],
    [selectedDirection]
  );

  const toggleChip = (id: string) => {
    setActiveChips((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div data-ui-v2="" className="af-page-container space-y-10 pb-28">
      {/* Header Banner */}
      <FinancialCard variant="hero" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
          <span className="af-editorial-eyebrow">
            Dev-Only Laboratory · Synthetic Data
          </span>
          <span className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
            {activeTheme.name} · {appearance.effectIntensity}
          </span>
        </div>

        <div className="space-y-1">
          <p className="af-type-label text-[var(--color-text-secondary)]">
            Illustrative Private Wealth Position
          </p>
          <MoneyDisplay amount={2298400} size="hero" animate />
          <div className="pt-1">
            <ChangeIndicator amount={146400} percentage={6.8} label="this quarter (sample)" variant="text" />
          </div>
        </div>

        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed max-w-2xl">
          Isolated V3 design laboratory comparing three creative identity directions, WCAG 2.2 contrast ratios, bundled local typography (Fraunces + Manrope), effect tiers, and reusable primitives without touching IndexedDB.
        </p>
      </FinancialCard>

      {/* 3-Direction Creative Exploration */}
      <section className="space-y-4">
        <SectionHeader
          title="Creative Direction Exploration"
          subtitle="Three distinct visual identities evaluated before selecting Direction A"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {CREATIVE_DIRECTIONS.map((dir) => {
            const isActive = selectedDirection === dir.id;
            return (
              <button
                key={dir.id}
                type="button"
                onClick={() => setSelectedDirection(dir.id)}
                className={`text-left rounded-[var(--radius-card)] p-4 border transition-all cursor-pointer space-y-3 ${
                  isActive
                    ? 'bg-[var(--color-bg-elevated)] border-[var(--color-accent-primary)] shadow-[var(--card-shadow)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-card)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="af-editorial-eyebrow">{dir.code}</span>
                  {dir.selected && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-positive)]">
                      <Check className="w-3 h-3" /> Selected
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-semibold font-heading text-[var(--color-text-primary)]">
                    {dir.name}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                    {dir.tagline}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  {dir.paletteSwatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-6 h-3 rounded-sm border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Direction Preview Card (uses direction-specific material styling) */}
        <div
          className="rounded-[var(--radius-card-lg)] p-6 sm:p-8 border transition-colors"
          style={{
            backgroundColor: currentDirection.surfaceBg,
            color: currentDirection.inkPrimary,
            borderColor: currentDirection.border,
            fontFamily: currentDirection.bodyFont,
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b" style={{ borderColor: currentDirection.border }}>
            <div className="space-y-2 max-w-xl">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.18em]"
                style={{ color: currentDirection.accent }}
              >
                {currentDirection.code} — {currentDirection.name}
              </p>
              <p
                className="text-4xl sm:text-5xl font-medium tracking-tight tabular-nums leading-none"
                style={{ fontFamily: currentDirection.headingFont }}
              >
                ₹22,98,400
              </p>
              <p className="text-xs" style={{ color: currentDirection.inkMuted }}>
                {currentDirection.themePairing}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-4 py-2.5 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor: currentDirection.accent,
                  color: currentDirection.accentInk,
                }}
              >
                Record Entry
              </span>
              <span
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border"
                style={{
                  borderColor: currentDirection.border,
                  color: currentDirection.inkPrimary,
                  backgroundColor: currentDirection.cardBg,
                }}
              >
                Portfolio Brief
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: currentDirection.inkMuted }}>
                Total Liquid
              </p>
              <p className="text-2xl font-medium tabular-nums mt-1" style={{ fontFamily: currentDirection.headingFont }}>
                ₹4,12,000
              </p>
              <p className="text-xs mt-0.5 tabular-nums" style={{ color: currentDirection.positive }}>
                +₹18,500 this month
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: currentDirection.inkMuted }}>
                Invested Capital
              </p>
              <p className="text-2xl font-medium tabular-nums mt-1" style={{ fontFamily: currentDirection.headingFont }}>
                ₹19,40,000
              </p>
              <p className="text-xs mt-0.5" style={{ color: currentDirection.inkMuted }}>
                Illustrative allocation
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em]" style={{ color: currentDirection.inkMuted }}>
                Current Dues
              </p>
              <p className="text-2xl font-medium tabular-nums mt-1" style={{ fontFamily: currentDirection.headingFont }}>
                ₹53,600
              </p>
              <p className="text-xs mt-0.5" style={{ color: currentDirection.negative }}>
                Statement cycle · sample
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed mt-6 pt-4 border-t" style={{ borderColor: currentDirection.border, color: currentDirection.inkMuted }}>
            {currentDirection.rationale}
          </p>
        </div>
      </section>

      {/* Live Theme & Effect Switcher */}
      <section className="space-y-4">
        <SectionHeader
          title="Theme & Effect Engine V3"
          subtitle={`Contrast audit (${activeTheme.shortName}): Text ${contrastAudit.normalTextOnCard}:1 · Modal ${contrastAudit.normalTextOnModal}:1 · Input ${contrastAudit.normalTextOnInput}:1 · CTA ${contrastAudit.accentButtonText}:1`}
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {[
            { id: 'system' as ThemeId, name: 'System', tagline: `OS (${systemPreference})`, swatches: ['#110f0d', '#f6f3ed', '#7a5026'] },
            ...THEME_PRESET_LIST.map((t) => ({ id: t.id, name: t.shortName, tagline: t.mode, swatches: t.swatches })),
          ].map((item) => {
            const active = appearance.themeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => updateAppearance({ themeId: item.id })}
                className={`min-h-[64px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)] truncate">
                    {item.name}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-muted)] capitalize">
                    {item.tagline}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  {item.swatches.slice(0, 4).map((hex, i) => (
                    <span
                      key={i}
                      className="w-4 h-2 rounded-sm border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {EFFECT_INTENSITY_OPTIONS.map((opt) => {
            const active = appearance.effectIntensity === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateAppearance({ effectIntensity: opt.id })}
                className={`min-h-[52px] px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                }`}
              >
                <span className="text-xs font-semibold font-heading block">{opt.label}</span>
                <span className="text-[10px] text-[var(--color-text-muted)] block">{opt.description}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Typography Scale */}
      <section className="space-y-4">
        <SectionHeader title="Typography Scale" subtitle="Bundled Fraunces Variable display serif + Manrope Variable body sans" />
        <FinancialCard variant="elevated" className="space-y-5">
          <div className="space-y-1 border-b border-[var(--color-divider)] pb-4">
            <span className="af-editorial-eyebrow">Hero Balance</span>
            <p className="af-type-hero text-[var(--color-text-primary)]">₹22,98,400</p>
          </div>
          <div className="space-y-1 border-b border-[var(--color-divider)] pb-4">
            <span className="af-editorial-eyebrow">Major Metric</span>
            <p className="af-type-major text-[var(--color-text-primary)]">₹8,45,250.50</p>
          </div>
          <div className="space-y-1 border-b border-[var(--color-divider)] pb-4">
            <span className="af-editorial-eyebrow">Card Primary Amount</span>
            <p className="af-type-card-amount text-[var(--color-text-primary)]">₹1,24,600</p>
          </div>
          <div className="space-y-1">
            <span className="af-editorial-eyebrow">Page Title</span>
            <p className="af-type-page text-[var(--color-text-primary)]">Private Wealth Overview</p>
          </div>
          <div className="space-y-1">
            <span className="af-editorial-eyebrow">Section Heading</span>
            <p className="af-type-section text-[var(--color-text-primary)]">Recent Ledger Activity</p>
          </div>
          <p className="af-type-body text-[var(--color-text-secondary)]">
            High-contrast editorial prose and tabular numerals designed for crisp readability on sunlit alabaster ivory light modes and deep espresso-obsidian dark themes.
          </p>
        </FinancialCard>
      </section>

      {/* Coordinated Card Variants */}
      <section className="space-y-4">
        <SectionHeader title="Card System" subtitle="Quiet hairline surfaces and tonal hierarchy" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <FinancialCard variant="standard" title="Standard Card" subtitle="Primary resting surface">
            <p className="text-xs text-[var(--color-text-secondary)]">Neutral surface for everyday financial lists.</p>
          </FinancialCard>
          <FinancialCard variant="elevated" title="Elevated Card" subtitle="Stronger visual lift">
            <p className="text-xs text-[var(--color-text-secondary)]">Used for focused metrics and summary panels.</p>
          </FinancialCard>
          <FinancialCard variant="glass" title="Glass Card" subtitle="Scaled by effect intensity">
            <p className="text-xs text-[var(--color-text-secondary)]">Translucent backdrop blur adapts per tier.</p>
          </FinancialCard>
          <FinancialCard variant="highlight" title="Highlight Card" subtitle="Hairline accent border">
            <p className="text-xs text-[var(--color-text-secondary)]">Calls gentle attention to priority insights.</p>
          </FinancialCard>
          <FinancialCard
            variant="interactive"
            onClick={() => setIsModalOpen(true)}
            title="Interactive Card"
            subtitle="Tap to open Modal demo"
            action={<ArrowUpRight className="w-4 h-4 text-[var(--color-accent-primary)]" />}
          >
            <p className="text-xs text-[var(--color-text-secondary)]">Keyboard and touch accessible action surface.</p>
          </FinancialCard>
          <MetricCard
            title="Monthly Surplus"
            amount={66200}
            icon={TrendingUp}
            iconColor="emerald"
            changePercentage={11.4}
            changeLabel="vs last month"
            animate
          />
          <CompactMetricCard
            label="Liquid Cash"
            value="₹4,12,000"
            delta="+₹18,500"
            icon={<Wallet className="w-3.5 h-3.5" />}
            tone="accent"
          />
          <ProgressCard
            title="Emergency Fund"
            subtitle="6-month target"
            valueLabel="₹3,60,000"
            targetLabel="of ₹5,00,000"
            icon={<PiggyBank className="w-5 h-5" />}
            status={<Badge variant="emerald" size="sm">72%</Badge>}
            progressBar={<ProgressBar value={72} variant="emerald" size="md" />}
          />
          <TransactionCard
            title="Index Equity SIP"
            subtitle="Auto-debit · Illustrative"
            icon={<ArrowUpRight className="w-4 h-4" />}
            amount={<MoneyDisplay amount={-15000} size="sm" sentimentColor showSign />}
            meta="Dec 24"
          />
        </div>

        <StatusCard
          title="Sample Status Banner"
          message="All semantic status indicators maintain readable contrast across dark and light palettes."
          tone="positive"
          icon={<ShieldCheck className="w-5 h-5" />}
          action={<Button size="sm" variant="secondary" onClick={() => setIsSheetOpen(true)}>Sheet</Button>}
        />
      </section>

      {/* Buttons, Badges & Controls */}
      <section className="space-y-4">
        <SectionHeader title="Buttons, Actions & Controls" subtitle="44px+ mobile touch targets with clear active states" />
        <FinancialCard variant="elevated" className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />}>Primary CTA</Button>
            <Button variant="secondary" leftIcon={<Layers className="w-4 h-4" />}>Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Delete</Button>
            <Button variant="icon" aria-label="Send sample"><Send className="w-4 h-4" /></Button>
            <Button variant="primary" loading>Saving</Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="emerald">Positive</Badge>
            <Badge variant="blue">Info</Badge>
            <Badge variant="purple">Accent</Badge>
            <Badge variant="amber">Warning</Badge>
            <Badge variant="rose">Negative</Badge>
            <Badge variant="outline">Outline</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SegmentedControl
              ariaLabel="Cashflow View"
              value={segmentValue}
              onChange={(val) => setSegmentValue(val as 'overview' | 'income' | 'expense')}
              options={[
                { value: 'overview', label: 'Overview' },
                { value: 'income', label: 'Income' },
                { value: 'expense', label: 'Expense' },
              ]}
            />
            <DateSelector
              ariaLabel="Reporting Month"
              value={periodValue}
              onChange={setPeriodValue}
              items={[
                { value: '2026-10', label: 'Oct', sublabel: '2026' },
                { value: '2026-11', label: 'Nov', sublabel: '2026' },
                { value: '2026-12', label: 'Dec', sublabel: '2026' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['all', 'banks', 'investments', 'credit'].map((id) => (
              <FilterChip
                key={id}
                active={activeChips.includes(id)}
                count={id === 'all' ? 12 : 4}
                onClick={() => toggleChip(id)}
              >
                {id.charAt(0).toUpperCase() + id.slice(1)}
              </FilterChip>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <Switch checked={switchOn} onChange={setSwitchOn} label="Smooth motion" description="Compositor-only" />
            <Checkbox checked={checked} onChange={setChecked} label="Include FDs" description="Sample toggle" />
            <div className="space-y-2">
              <RadioControl name="risk" checked={radioValue === 'balanced'} onChange={() => setRadioValue('balanced')} label="Balanced" />
              <RadioControl name="risk" checked={radioValue === 'growth'} onChange={() => setRadioValue('growth')} label="Growth" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            <QuickAction icon={Plus} label="Add Entry" sublabel="Quick flow" iconColor="cyan" onClick={() => setIsSheetOpen(true)} />
            <QuickAction icon={ArrowDownLeft} label="Income" sublabel="Sample" iconColor="emerald" onClick={() => {}} />
            <QuickAction icon={CreditCard} label="Card Bill" sublabel="Sample" iconColor="gold" onClick={() => {}} />
            <QuickAction icon={Sparkles} label="Select" sublabel="Multi-picker" iconColor="purple" onClick={() => setIsSelectSheetOpen(true)} />
          </div>
        </FinancialCard>
      </section>

      {/* Inputs & Validation */}
      <section className="space-y-4">
        <SectionHeader title="Inputs & Form Fields" subtitle="16px+ mobile-safe font sizes with theme-aware focus rings" />
        <FinancialCard variant="elevated" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Transaction Amount" required hint="Supports negative values">
            <FinancialAmountInput value={amountDraft} onChange={setAmountDraft} />
          </FormField>

          <FormField label="Search Records">
            <SearchInput value={searchDraft} onChange={setSearchDraft} placeholder="Search sample accounts..." />
          </FormField>

          <FormField label="Title" required>
            <TextInput value={textDraft} onChange={(e) => setTextDraft(e.target.value)} />
          </FormField>

          <FormField label="With Validation Error" error="Please enter a valid positive limit.">
            <TextInput value="-500" onChange={() => {}} hasError />
          </FormField>

          <SelectField
            label="Theme-Aware SelectionSheet Field"
            value={selectValue}
            options={SAMPLE_SELECT_OPTIONS}
            onChange={setSelectValue}
          />

          <FormField label="Native Select Control">
            <SelectControl value={nativeSelect} onChange={(e) => setNativeSelect(e.target.value)}>
              <option value="savings">Savings Account</option>
              <option value="current">Current Account</option>
              <option value="deposit">Fixed Deposit</option>
            </SelectControl>
          </FormField>

          <FormField label="Date Input">
            <DateInput value={dateValue} onChange={(e) => setDateValue(e.target.value)} />
          </FormField>

          <FormField label="Notes">
            <NotesField value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} rows={2} />
          </FormField>
        </FinancialCard>
      </section>

      {/* Theme-Aware Charts */}
      <section className="space-y-4">
        <SectionHeader title="Theme-Aware Charts" subtitle="Dynamic Recharts palettes & contrast-safe tooltips" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <FinancialCard variant="elevated" title="Net Worth Trajectory" subtitle="Illustrative 6-month series">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={SAMPLE_TREND} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="showcaseAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartTheme.primary} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={chartTheme.primary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  {chartTheme.showGrid && (
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
                  )}
                  <XAxis dataKey="month" tick={{ fill: chartTheme.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: chartTheme.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 100000).toFixed(0)}L`} />
                  <Tooltip content={<ChartTooltipCard formatValue={(v) => `₹${(Number(v) / 100000).toFixed(2)}L`} />} />
                  <Area type="monotone" dataKey="netWorth" name="Net Worth" stroke={chartTheme.primary} strokeWidth={2.5} fill="url(#showcaseAreaFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </FinancialCard>

          <FinancialCard variant="elevated" title="Monthly Cashflow" subtitle="Illustrative monthly surplus">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SAMPLE_TREND} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  {chartTheme.showGrid && (
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
                  )}
                  <XAxis dataKey="month" tick={{ fill: chartTheme.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: chartTheme.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip content={<ChartTooltipCard formatValue={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />} />
                  <Bar dataKey="cashflow" name="Surplus" fill={chartTheme.secondary} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </FinancialCard>
        </div>
      </section>

      {/* Progress, Skeletons & Empty State */}
      <section className="space-y-4">
        <SectionHeader title="Progress, Loading & Empty States" subtitle="Consistent across light and dark modes" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FinancialCard variant="surface" title="Progress Tracks" className="space-y-3">
            <ProgressBar label="Savings Goal" value={76} variant="emerald" showPercentage />
            <ProgressBar label="Credit Utilization" value={38} variant="dynamic" showPercentage />
            <ProgressBar label="Annual Target" value={88} variant="blue" showPercentage />
            <ProgressBar label="Alert Threshold" value={92} variant="coral" showPercentage />
          </FinancialCard>

          <FinancialCard variant="surface" title="Theme-Aware Skeletons" className="space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-12 w-full" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          </FinancialCard>
        </div>

        <EmptyState
          icon={Inbox}
          title="Sample Empty State"
          description="No items match the current view. Theme-aware dashed containers guide the next action cleanly."
          actionText="Open Bottom Sheet"
          onAction={() => setIsSheetOpen(true)}
        />
      </section>

      {/* Overlay Demos */}
      <section className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>Preview Modal</Button>
        <Button variant="secondary" onClick={() => setIsSheetOpen(true)}>Preview Bottom Sheet</Button>
        <Button variant="secondary" onClick={() => setIsSelectSheetOpen(true)}>Preview Multi SelectionSheet</Button>
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Theme-Aware Modal"
        subtitle="Uses semantic V3 surfaces across all 9 themes"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Close</Button>
            <Button variant="primary" onClick={() => setIsModalOpen(false)}>Done</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
            No dark cards leak into light themes. Focus trap, Escape dismissal, and 44px close controls remain active.
          </p>
          <StatusCard
            title="Verification Notice"
            message="Synthetic preview only — no vault data modified."
            tone="warning"
            icon={<AlertTriangle className="w-4 h-4" />}
          />
        </div>
      </Modal>

      <BottomSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title="Theme-Aware Bottom Sheet"
        subtitle="Mobile-first drag handle & sticky footer"
        footer={
          <Button variant="primary" fullWidth onClick={() => setIsSheetOpen(false)}>
            Acknowledge Preview
          </Button>
        }
      >
        <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
          Swipe-friendly mobile modal surface adapting automatically to light, dark, and AMOLED themes.
        </p>
        <ProgressBar label="Sample Completion" value={64} variant="blue" showPercentage />
      </BottomSheet>

      <SelectionSheet
        isOpen={isSelectSheetOpen}
        onClose={() => setIsSelectSheetOpen(false)}
        title="Multi-Select Accounts"
        description="Theme-aware replacement for the previously hardcoded dark sheet"
        options={SAMPLE_SELECT_OPTIONS}
        multiSelect
        selectedValues={multiValues}
        onMultiSelect={setMultiValues}
        showDoneButton
        doneLabel="Apply Preview"
      />

      <FloatingActionButton
        label="Open Bottom Sheet Demo"
        onClick={() => setIsSheetOpen(true)}
        icon={<Plus className="w-5 h-5" />}
      />
    </div>
  );
};
