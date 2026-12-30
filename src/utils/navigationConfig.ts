/**
 * Afinity Authoritative Navigation Configuration & Route Metadata (UI Redesign 02)
 *
 * Single source of truth shared across TopHeader, BottomNav, DesktopSidebar,
 * SecondaryMenuSheet (More Menu), App.tsx route titles, and automated tests.
 * Preserves EVERY existing route, alias, modal trigger, and deep link.
 */

export interface PrimaryNavItem {
  key: 'home' | 'accounts' | 'update' | 'investments' | 'credit' | 'cashflow';
  label: string;
  shortLabel: string;
  path: string;
  matchPaths: ReadonlyArray<string>;
  isAction?: boolean;
}

export interface SidebarNavItem {
  key: string;
  label: string;
  path: string;
  iconName: string;
  matchPaths: ReadonlyArray<string>;
}

export interface ModuleLauncherItem {
  key: string;
  label: string;
  desc: string;
  iconName: string;
  tone: 'accent' | 'positive' | 'warning' | 'negative' | 'info' | 'neutral';
  route?: string;
  modalKey?: 'pdf_export' | 'categories' | 'import_data' | 'backup' | 'settings';
}

export interface ModuleLauncherGroup {
  id: string;
  title: string;
  items: ReadonlyArray<ModuleLauncherItem>;
}

export const MOBILE_PRIMARY_NAV: ReadonlyArray<PrimaryNavItem> = [
  {
    key: 'home',
    label: 'Home',
    shortLabel: 'Home',
    path: '/',
    matchPaths: ['/', '/dashboard', '/home'],
  },
  {
    key: 'accounts',
    label: 'Accounts',
    shortLabel: 'Accounts',
    path: '/accounts',
    matchPaths: ['/accounts', '/banks', '/cash', '/cash-denominations', '/wallets', '/khatabook', '/dues-receivables'],
  },
  {
    key: 'update',
    label: 'Quick Update',
    shortLabel: 'Update',
    path: '#',
    matchPaths: [],
    isAction: true,
  },
  {
    key: 'investments',
    label: 'Investments',
    shortLabel: 'Invest',
    path: '/investments',
    matchPaths: ['/investments', '/portfolio', '/ipo', '/ipo-tracker'],
  },
  {
    key: 'credit',
    label: 'Credit',
    shortLabel: 'Credit',
    path: '/credit',
    matchPaths: ['/credit', '/credit-cards', '/creditcards'],
  },
  {
    key: 'cashflow',
    label: 'Cashflow',
    shortLabel: 'Cashflow',
    path: '/cashflow',
    matchPaths: ['/cashflow', '/cashflow/upcoming', '/cashflow/analytics'],
  },
];

export const SIDEBAR_GROUPS: ReadonlyArray<{
  id: string;
  title: string;
  items: ReadonlyArray<SidebarNavItem>;
}> = [
  {
    id: 'core',
    title: 'Command Center',
    items: [
      { key: 'home', label: 'Home', path: '/', iconName: 'LayoutDashboard', matchPaths: ['/', '/dashboard', '/home'] },
      { key: 'cashflow', label: 'Cashflow', path: '/cashflow', iconName: 'ArrowLeftRight', matchPaths: ['/cashflow', '/cashflow/upcoming', '/cashflow/analytics'] },
    ],
  },
  {
    id: 'wealth',
    title: 'Wealth & Credit',
    items: [
      { key: 'accounts', label: 'Accounts & Cash', path: '/accounts', iconName: 'WalletCards', matchPaths: ['/accounts', '/banks', '/cash', '/cash-denominations', '/wallets', '/khatabook', '/dues-receivables'] },
      { key: 'investments', label: 'Investments', path: '/investments', iconName: 'TrendingUp', matchPaths: ['/investments', '/portfolio', '/ipo', '/ipo-tracker'] },
      { key: 'credit', label: 'Credit Cards', path: '/credit', iconName: 'CreditCard', matchPaths: ['/credit', '/credit-cards', '/creditcards'] },
    ],
  },
  {
    id: 'insights',
    title: 'Health & Analytics',
    items: [
      { key: 'analysis', label: 'Analytics', path: '/analysis', iconName: 'PieChart', matchPaths: ['/analysis', '/analytics', '/snapshots'] },
      { key: 'health', label: 'Financial Health', path: '/health', iconName: 'ShieldCheck', matchPaths: ['/health', '/financial-health', '/insights'] },
      { key: 'integrity', label: 'Data Integrity', path: '/integrity', iconName: 'ShieldAlert', matchPaths: ['/integrity', '/data-integrity', '/reconciliation'] },
    ],
  },
];

export const MORE_MENU_GROUPS: ReadonlyArray<ModuleLauncherGroup> = [
  {
    id: 'money_management',
    title: 'Money Management',
    items: [
      { key: 'cashflow', label: 'Cashflow Overview', desc: 'Income, expenses & movement', iconName: 'ArrowLeftRight', tone: 'accent', route: '/cashflow' },
      { key: 'categories', label: 'Category Library', desc: 'Organize income & expense tags', iconName: 'Tags', tone: 'info', route: '/categories' },
      { key: 'cash', label: 'Cash & Denominations', desc: 'Physical notes & locker vault', iconName: 'Banknote', tone: 'warning', route: '/cash-denominations' },
    ],
  },
  {
    id: 'wealth_investments',
    title: 'Wealth & Investments',
    items: [
      { key: 'banks', label: 'Banks & Fixed Deposits', desc: 'Savings, salary & FD holdings', iconName: 'Building2', tone: 'info', route: '/banks' },
      { key: 'wallets', label: 'Digital Wallets', desc: 'Prepaid wallets & cashback', iconName: 'Smartphone', tone: 'positive', route: '/wallets' },
      { key: 'ipo', label: 'IPO Tracker', desc: 'Active bids & blocked ASBA', iconName: 'Sparkles', tone: 'accent', route: '/ipo-tracker' },
    ],
  },
  {
    id: 'credit_obligations',
    title: 'Credit & Obligations',
    items: [
      { key: 'khatabook', label: 'Dues & Receivables', desc: 'Lending & peer settlements', iconName: 'BookOpen', tone: 'accent', route: '/dues-receivables' },
      { key: 'sips', label: 'SIPs & Payment Safety', desc: 'Monthly mandates & bank cover', iconName: 'Calendar', tone: 'positive', route: '/investments?tab=sips' },
    ],
  },
  {
    id: 'planning_analysis',
    title: 'Analysis & Financial Health',
    items: [
      { key: 'health', label: 'Financial Health', desc: 'Runway, savings rate & insights', iconName: 'ShieldCheck', tone: 'positive', route: '/health' },
      { key: 'snapshots', label: 'Wealth Archive', desc: 'Historical net-worth snapshots', iconName: 'History', tone: 'info', route: '/snapshots' },
      { key: 'integrity', label: 'Data Integrity Audit', desc: 'Cross-ledger consistency check', iconName: 'ShieldAlert', tone: 'warning', route: '/integrity' },
    ],
  },
  {
    id: 'settings_tools',
    title: 'Settings & Tools',
    items: [
      { key: 'pdf_export', label: 'Report Studio (PDF)', desc: 'Unencrypted print-ready statements', iconName: 'FileText', tone: 'accent', modalKey: 'pdf_export' },
      { key: 'widgets', label: 'Widget Gallery', desc: 'Native companion & PWA preview', iconName: 'Smartphone', tone: 'info', route: '/widgets' },
      { key: 'import_data', label: 'Import Financial Data', desc: 'JSON backups & CSV ledgers', iconName: 'UploadCloud', tone: 'accent', modalKey: 'import_data' },
      { key: 'backup', label: 'Vault Recovery Center', desc: 'Unencrypted JSON snapshots & SHA-256', iconName: 'Database', tone: 'info', modalKey: 'backup' },
      { key: 'settings', label: 'Personalization Atelier', desc: 'Themes, layout, data & vault lock', iconName: 'Settings', tone: 'neutral', modalKey: 'settings' },
    ],
  },
  {
    id: 'about_support',
    title: 'About & Support',
    items: [
      { key: 'developer', label: 'Developer Profile', desc: 'Amit Kiran Kar · Creator & Maintainer', iconName: 'UserCheck', tone: 'accent', route: '/developer' },
    ],
  },
];

export const ALL_SUPPORTED_ROUTES: ReadonlyArray<string> = [
  '/',
  '/dashboard',
  '/home',
  '/accounts',
  '/cash',
  '/cash-denominations',
  '/dues-receivables',
  '/khatabook',
  '/banks',
  '/wallets',
  '/investments',
  '/portfolio',
  '/ipo',
  '/ipo-tracker',
  '/credit',
  '/credit-cards',
  '/creditcards',
  '/analysis',
  '/analytics',
  '/snapshots',
  '/widgets',
  '/android-widgets',
  '/categories',
  '/money-categories',
  '/cashflow',
  '/cashflow/upcoming',
  '/cashflow/analytics',
  '/health',
  '/financial-health',
  '/insights',
  '/integrity',
  '/data-integrity',
  '/reconciliation',
  '/settings',
  '/appearance',
  '/personalization',
  '/developer',
  '/about-developer',
];

export function isRouteActive(pathname: string, matchPaths: ReadonlyArray<string>): boolean {
  const normalized = pathname === '' ? '/' : pathname;
  return matchPaths.includes(normalized);
}

export function getPageMeta(pathname: string): { title: string; shortTitle: string; subtitle: string } {
  switch (pathname) {
    case '/':
    case '/dashboard':
    case '/home':
      return { title: 'Executive Command Center', shortTitle: 'Home', subtitle: 'Overview of assets, liabilities & net-worth' };
    case '/accounts':
      return { title: 'Accounts & Liquid Cash', shortTitle: 'Accounts', subtitle: 'Bank accounts, FDs, lockers & Dues & Receivables' };
    case '/cash':
    case '/cash-denominations':
      return { title: 'Physical Cash Vault', shortTitle: 'Cash Vault', subtitle: 'Cash denominations, currency breakdown & locker notes' };
    case '/dues-receivables':
    case '/khatabook':
      return { title: 'Dues & Receivables Ledger', shortTitle: 'Dues', subtitle: 'Lending, borrowing & peer-to-peer receivables' };
    case '/banks':
      return { title: 'Bank Accounts & FDs', shortTitle: 'Banks & FDs', subtitle: 'Savings, salary, current accounts & fixed deposits' };
    case '/wallets':
      return { title: 'Digital Wallets & Balances', shortTitle: 'Wallets', subtitle: 'Prepaid wallets, gift cards & cashback rewards' };
    case '/investments':
    case '/portfolio':
      return { title: 'Investment Portfolio', shortTitle: 'Investments', subtitle: 'Mutual funds, direct equities, gold & IPOs' };
    case '/ipo':
    case '/ipo-tracker':
      return { title: 'IPO Applications Tracker', shortTitle: 'IPO Tracker', subtitle: 'Active bids, blocked funds & allotment status' };
    case '/credit':
    case '/credit-cards':
    case '/creditcards':
      return { title: 'Credit Cards & Limits', shortTitle: 'Credit Cards', subtitle: 'Outstanding dues, billing cycles & shared limit pools' };
    case '/analysis':
    case '/analytics':
      return { title: 'Financial Intelligence Center', shortTitle: 'Analytics', subtitle: 'Statements, trends, allocation & wealth archive' };
    case '/snapshots':
      return { title: 'Wealth Archive', shortTitle: 'Archive', subtitle: 'Historical snapshots, milestones & comparisons' };
    case '/widgets':
    case '/android-widgets':
      return { title: 'Widget Gallery', shortTitle: 'Widgets', subtitle: 'Native Android companion & web preview bridge' };
    case '/categories':
    case '/money-categories':
      return { title: 'Category Library', shortTitle: 'Categories', subtitle: 'Income, expense & transfer taxonomy studio' };
    case '/cashflow':
      return { title: 'Cashflow Ledger', shortTitle: 'Cashflow', subtitle: 'Track your income, expenses & money movement' };
    case '/cashflow/upcoming':
      return { title: 'Upcoming & Recurring', shortTitle: 'Upcoming', subtitle: 'Scheduled events, recurring commitments & cash movements' };
    case '/cashflow/analytics':
      return { title: 'Cashflow Analytics', shortTitle: 'CF Analytics', subtitle: 'Spending trends, category breakdown & audit trail' };
    case '/health':
    case '/financial-health':
    case '/insights':
      return { title: 'Financial Health & Insights', shortTitle: 'Health', subtitle: 'Savings rate, emergency runway & financial checks' };
    case '/integrity':
    case '/data-integrity':
    case '/reconciliation':
      return { title: 'Data Integrity & Reconciliation', shortTitle: 'Integrity', subtitle: 'Audit checks, cross-ledger consistency & diagnostics' };
    case '/settings':
    case '/appearance':
    case '/personalization':
      return { title: 'Personalization Atelier', shortTitle: 'Settings', subtitle: 'Themes, navigation, layout, security & preferences' };
    case '/developer':
    case '/about-developer':
      return { title: 'Developer Profile', shortTitle: 'Developer', subtitle: 'Amit Kiran Kar · Creator, Developer & Maintainer of Afinity' };
    case '/design-showcase':
      return { title: 'Design System Showcase', shortTitle: 'Showcase', subtitle: 'Development-only V2 theme, typography & component laboratory' };
    default:
      return { title: 'Afinity Command Center', shortTitle: 'Afinity', subtitle: 'Personal financial vault' };
  }
}
