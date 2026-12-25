/**
 * Afinity Lightweight Safety Utilities
 * - Tracks active unsaved financial forms so Service Worker updates never silently discard user input.
 * - Provides deterministic synchronous submission lock helpers to prevent rapid double-submits.
 */

const activeUnsavedFormIds = new Set<string>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function setUnsavedFormState(formId: string, isDirty: boolean): void {
  const had = activeUnsavedFormIds.has(formId);
  if (isDirty && !had) {
    activeUnsavedFormIds.add(formId);
    notifyListeners();
  } else if (!isDirty && had) {
    activeUnsavedFormIds.delete(formId);
    notifyListeners();
  }
}

export function hasUnsavedForms(): boolean {
  return activeUnsavedFormIds.size > 0;
}

export function getUnsavedFormIds(): string[] {
  return Array.from(activeUnsavedFormIds);
}

export function subscribeUnsavedForms(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearAllUnsavedFormsForTest(): void {
  activeUnsavedFormIds.clear();
  notifyListeners();
}

/**
 * Synchronous submission gate for async handlers.
 * Blocks re-entrant calls occurring before React state commits,
 * and always releases the lock on resolution or rejection.
 */
export function createAsyncSubmitGuard() {
  let inFlight = false;
  return {
    isInFlight: () => inFlight,
    run: async <T>(fn: () => Promise<T>): Promise<{ executed: true; value: T } | { executed: false }> => {
      if (inFlight) {
        return { executed: false };
      }
      inFlight = true;
      try {
        const value = await fn();
        return { executed: true, value };
      } finally {
        inFlight = false;
      }
    },
  };
}

// ============================================================
// SHARED VAULT MUTATION LOCK (IN-PROCESS + CROSS-TAB WEB LOCKS)
// ============================================================

export const VAULT_MUTATION_LOCK_NAME = 'afinity-vault-mutation-lock';
let activeVaultMutation = false;

export function isVaultMutationInProgress(): boolean {
  return activeVaultMutation;
}

export function assertVaultWritable(operationLabel: string): void {
  if (activeVaultMutation) {
    throw new Error(
      `A backup restore or import is currently in progress. Please wait before running ${operationLabel}.`
    );
  }
}

export function getVaultMutationLockCapabilities(): {
  inProcessMutex: boolean;
  crossTabWebLocks: boolean;
} {
  const hasWebLocks =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { locks?: { request?: unknown } }).locks?.request);
  return {
    inProcessMutex: true,
    crossTabWebLocks: hasWebLocks,
  };
}

export async function runWithVaultMutationLock<T>(
  operationLabel: string,
  fn: () => Promise<T>
): Promise<T> {
  if (activeVaultMutation) {
    throw new Error(`Another database operation is already in progress. Cannot start ${operationLabel}.`);
  }

  const execute = async (): Promise<T> => {
    if (activeVaultMutation) {
      throw new Error(`Another database operation is already in progress. Cannot start ${operationLabel}.`);
    }
    activeVaultMutation = true;
    try {
      return await fn();
    } finally {
      activeVaultMutation = false;
    }
  };

  type WebLockLike = {
    request: <R>(
      name: string,
      options: { mode: 'exclusive'; ifAvailable: true },
      callback: (lock: unknown) => Promise<R>
    ) => Promise<R>;
  };
  const lockManager =
    typeof navigator !== 'undefined'
      ? ((navigator as Navigator & { locks?: WebLockLike }).locks ?? null)
      : null;

  if (lockManager && typeof lockManager.request === 'function') {
    return await lockManager.request(
      VAULT_MUTATION_LOCK_NAME,
      { mode: 'exclusive', ifAvailable: true },
      async (lock) => {
        if (!lock) {
          throw new Error(
            `Another tab is currently modifying the vault. Cannot start ${operationLabel}.`
          );
        }
        return await execute();
      }
    );
  }

  return await execute();
}
