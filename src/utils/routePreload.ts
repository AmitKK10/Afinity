/**
 * Controlled Route Preloading Utility (PERF 01)
 *
 * Preloads lazy route JS chunks during browser idle time or user intent (hover/focus),
 * strictly respecting:
 * - Vault lock state (never preloads when locked)
 * - Network Save-Data preference & slow 2g/slow-2g connections
 * - Single-shot deduplication (each route module imports at most once)
 * - Zero private data fetching (code bundles only)
 */

export type PreloadableRouteKey =
  | 'cashflow'
  | 'accounts'
  | 'investments'
  | 'credit'
  | 'analysis'
  | 'health'
  | 'integrity';

const ROUTE_LOADERS: Record<PreloadableRouteKey, () => Promise<unknown>> = {
  cashflow: () => import('../pages/Cashflow/CashflowPage'),
  accounts: () => import('../pages/Accounts/AccountsPage'),
  investments: () => import('../pages/Investments/InvestmentsPage'),
  credit: () => import('../pages/Credit/CreditPage'),
  analysis: () => import('../pages/Analysis/AnalysisPage'),
  health: () => import('../pages/Health/FinancialHealthPage'),
  integrity: () => import('../pages/Integrity/DataIntegrityPage'),
};

const PRIORITY_IDLE_ROUTES: ReadonlyArray<PreloadableRouteKey> = [
  'cashflow',
  'accounts',
  'investments',
  'credit',
];

const startedRoutes = new Set<PreloadableRouteKey>();

interface NetworkInfoLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function shouldAllowIdlePreload(opts?: {
  isLocked?: boolean;
  isOffline?: boolean;
  connection?: NetworkInfoLike | null;
}): boolean {
  if (opts?.isLocked || opts?.isOffline) return false;
  const conn =
    opts?.connection !== undefined
      ? opts.connection
      : typeof navigator !== 'undefined'
      ? ((navigator as unknown as { connection?: NetworkInfoLike }).connection ?? null)
      : null;

  if (conn?.saveData) return false;
  if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return false;
  return true;
}

export function resolveRouteKeyFromPath(path: string): PreloadableRouteKey | null {
  const clean = (path || '').split('?')[0].toLowerCase();
  if (clean.startsWith('/cashflow')) return 'cashflow';
  if (
    clean.startsWith('/accounts') ||
    clean.startsWith('/banks') ||
    clean.startsWith('/cash') ||
    clean.startsWith('/wallets') ||
    clean.startsWith('/khatabook') ||
    clean.startsWith('/dues-receivables')
  ) {
    return 'accounts';
  }
  if (clean.startsWith('/investments') || clean.startsWith('/portfolio') || clean.startsWith('/ipo')) {
    return 'investments';
  }
  if (clean.startsWith('/credit')) return 'credit';
  if (clean.startsWith('/analysis') || clean.startsWith('/analytics') || clean.startsWith('/snapshots')) {
    return 'analysis';
  }
  if (clean.startsWith('/health') || clean.startsWith('/financial-health') || clean.startsWith('/insights')) {
    return 'health';
  }
  if (clean.startsWith('/integrity') || clean.startsWith('/data-integrity') || clean.startsWith('/reconciliation')) {
    return 'integrity';
  }
  return null;
}

/**
 * Triggers a single deduplicated import of a route chunk.
 * Never throws on transient network failure; clears the mark so retry is possible later.
 */
export function preloadRouteChunk(
  routeKey: PreloadableRouteKey,
  customLoader?: () => Promise<unknown>
): Promise<boolean> {
  if (startedRoutes.has(routeKey)) {
    return Promise.resolve(false);
  }
  startedRoutes.add(routeKey);
  const loader = customLoader || ROUTE_LOADERS[routeKey];
  return loader()
    .then(() => true)
    .catch(() => {
      startedRoutes.delete(routeKey);
      return false;
    });
}

export function preloadRouteByPath(path: string): void {
  const key = resolveRouteKeyFromPath(path);
  if (key && !startedRoutes.has(key)) {
    void preloadRouteChunk(key);
  }
}

/**
 * Schedules staggered idle preloading for core tabs after initial mount/unlock.
 * Returns a cleanup function that cancels pending idle callbacks.
 */
export function scheduleIdleRoutePreload(opts: {
  isLocked: boolean;
  isOffline: boolean;
  initialDelayMs?: number;
}): () => void {
  if (typeof window === 'undefined' || !shouldAllowIdlePreload(opts)) {
    return () => {};
  }

  let cancelled = false;
  const timers: Array<ReturnType<typeof setTimeout>> = [];
  const idleIds: number[] = [];

  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, options?: { timeout?: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  const queueNext = (index: number) => {
    if (cancelled || index >= PRIORITY_IDLE_ROUTES.length) return;
    const key = PRIORITY_IDLE_ROUTES[index];
    const run = () => {
      if (cancelled) return;
      void preloadRouteChunk(key).finally(() => {
        if (!cancelled) {
          const t = setTimeout(() => queueNext(index + 1), 350);
          timers.push(t);
        }
      });
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(run, { timeout: 2500 });
      idleIds.push(id);
    } else {
      const t = setTimeout(run, 150);
      timers.push(t);
    }
  };

  const initialTimer = setTimeout(() => queueNext(0), opts.initialDelayMs ?? 1200);
  timers.push(initialTimer);

  return () => {
    cancelled = true;
    timers.forEach((t) => clearTimeout(t));
    if (typeof win.cancelIdleCallback === 'function') {
      idleIds.forEach((id) => win.cancelIdleCallback?.(id));
    }
  };
}

/** Reset helper strictly for unit tests. */
export function __resetRoutePreloadForTests(): void {
  startedRoutes.clear();
}
