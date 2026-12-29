import React, { ComponentType, LazyExoticComponent } from 'react';

const DYNAMIC_IMPORT_PATTERNS = [
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'error loading dynamically imported module',
  'loading chunk',
  'chunkloaderror',
  'failed to load module script',
];

/**
 * Detects transient ESM dynamic-import / Vite chunk-load failures that occur
 * after dev-server restarts, deployments, or brief network interruptions.
 */
export function isDynamicImportError(error: unknown): boolean {
  if (!error) return false;
  const name = error instanceof Error ? error.name.toLowerCase() : '';
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
      ? error.toLowerCase()
      : '';

  if (name === 'chunkloaderror') return true;
  return DYNAMIC_IMPORT_PATTERNS.some((pattern) => message.includes(pattern));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wraps React.lazy with automatic short-backoff retry for transient dynamic
 * import failures so a single brief hiccup does not crash route/modal loading.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  options?: { maxRetries?: number; retryDelayMs?: number }
): LazyExoticComponent<T> {
  const maxRetries = options?.maxRetries ?? 2;
  const retryDelayMs = options?.retryDelayMs ?? 350;

  return React.lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === maxRetries) {
          throw err;
        }
        await delay(retryDelayMs * (attempt + 1));
      }
    }
    throw lastError;
  });
}

const PRELOAD_RELOAD_KEY = 'afinity_preload_reload_ts';
const PRELOAD_RELOAD_COOLDOWN_MS = 15_000;

/**
 * Triggers a single guarded page reload when Vite signals a stale module graph
 * or chunk manifest, preventing infinite reload loops via sessionStorage.
 */
export function tryGuardedReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const prev = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY) || 0);
    if (prev > 0 && now - prev < PRELOAD_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}
