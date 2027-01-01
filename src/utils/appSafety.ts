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
let activeVaultWriteCount = 0;
let inProcessWriteQueue: Promise<void> = Promise.resolve();

type WebLockOptions = { mode: 'exclusive'; ifAvailable?: boolean };
type WebLockLike = {
  request: <R>(
    name: string,
    options: WebLockOptions,
    callback: (lock: unknown) => Promise<R>
  ) => Promise<R>;
};

function getWebLockManager(): WebLockLike | null {
  if (typeof navigator === 'undefined') return null;
  const locks = (navigator as Navigator & { locks?: WebLockLike }).locks;
  return locks && typeof locks.request === 'function' ? locks : null;
}

export function isVaultMutationInProgress(): boolean {
  return activeVaultMutation;
}

export function isVaultWriteInProgress(): boolean {
  return activeVaultMutation || activeVaultWriteCount > 0;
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
  coordinationMode: 'web-locks-and-in-process' | 'in-process-only';
} {
  const hasWebLocks = Boolean(getWebLockManager());
  return {
    inProcessMutex: true,
    crossTabWebLocks: hasWebLocks,
    coordinationMode: hasWebLocks ? 'web-locks-and-in-process' : 'in-process-only',
  };
}

/**
 * Exclusive fail-fast lock for destructive / whole-vault operations
 * (full restore, import, clearAllData, resetToDemoData).
 */
export async function runWithVaultMutationLock<T>(
  operationLabel: string,
  fn: () => Promise<T>
): Promise<T> {
  if (activeVaultMutation || activeVaultWriteCount > 0) {
    throw new Error(`Another database operation is already in progress. Cannot start ${operationLabel}.`);
  }

  const execute = async (): Promise<T> => {
    if (activeVaultMutation || activeVaultWriteCount > 0) {
      throw new Error(`Another database operation is already in progress. Cannot start ${operationLabel}.`);
    }
    activeVaultMutation = true;
    try {
      return await fn();
    } finally {
      activeVaultMutation = false;
    }
  };

  const lockManager = getWebLockManager();
  if (lockManager) {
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

/**
 * Serialized exclusive write lock for ordinary financial mutations.
 * - Immediately rejects if an exclusive restore/import/reset is active in this tab.
 * - Acquires the SAME shared Web Lock (`VAULT_MUTATION_LOCK_NAME`) across tabs when supported,
 *   queuing ordinary writes so concurrent tabs serialize safely instead of racing.
 * - Falls back to an in-process async FIFO queue when Web Locks are unavailable.
 */
export async function runWithVaultWriteLock<T>(
  operationLabel: string,
  fn: () => Promise<T>
): Promise<T> {
  assertVaultWritable(operationLabel);

  const runQueuedInProcess = async (): Promise<T> => {
    const previous = inProcessWriteQueue;
    let releaseQueue!: () => void;
    inProcessWriteQueue = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });

    await previous;
    try {
      assertVaultWritable(operationLabel);
      activeVaultWriteCount++;
      try {
        return await fn();
      } finally {
        activeVaultWriteCount--;
      }
    } finally {
      releaseQueue();
    }
  };

  const lockManager = getWebLockManager();
  if (lockManager) {
    return await lockManager.request(
      VAULT_MUTATION_LOCK_NAME,
      { mode: 'exclusive' },
      async () => {
        assertVaultWritable(operationLabel);
        activeVaultWriteCount++;
        try {
          return await fn();
        } finally {
          activeVaultWriteCount--;
        }
      }
    );
  }

  return await runQueuedInProcess();
}

// ============================================================
// RESET GENERATION & CROSS-TAB INVALIDATION (RESET 01)
// ============================================================

export const VAULT_SYNC_CHANNEL_NAME = 'afinity_vault_sync_channel';

export interface VaultResetBroadcastMessage {
  type: 'VAULT_RESET_STARTED' | 'VAULT_RESET_COMPLETED' | 'VAULT_RESTORED';
  resetType?: 'start_fresh' | 'factory_reset';
  generation: number;
  timestamp: string;
}

let vaultResetGeneration = 0;
const resetBroadcastListeners = new Set<(msg: VaultResetBroadcastMessage) => void>();
let syncChannel: BroadcastChannel | null = null;

function getSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!syncChannel) {
    try {
      syncChannel = new BroadcastChannel(VAULT_SYNC_CHANNEL_NAME);
      syncChannel.onmessage = (event: MessageEvent<VaultResetBroadcastMessage>) => {
        const data = event?.data;
        if (!data || typeof data.type !== 'string') return;
        if (typeof data.generation === 'number' && data.generation > vaultResetGeneration) {
          vaultResetGeneration = data.generation;
        }
        resetBroadcastListeners.forEach((listener) => {
          try {
            listener(data);
          } catch {
            // Ignore listener errors
          }
        });
      };
    } catch {
      syncChannel = null;
    }
  }
  return syncChannel;
}

export function getVaultResetGeneration(): number {
  return vaultResetGeneration;
}

export function bumpVaultResetGeneration(): number {
  vaultResetGeneration += 1;
  return vaultResetGeneration;
}

export function isVaultGenerationCurrent(expectedGeneration: number): boolean {
  return expectedGeneration === vaultResetGeneration;
}

export function broadcastVaultSyncEvent(
  event: Omit<VaultResetBroadcastMessage, 'generation' | 'timestamp'> & { generation?: number }
): VaultResetBroadcastMessage {
  const msg: VaultResetBroadcastMessage = {
    type: event.type,
    resetType: event.resetType,
    generation: event.generation ?? vaultResetGeneration,
    timestamp: new Date().toISOString(),
  };
  const ch = getSyncChannel();
  if (ch) {
    try {
      ch.postMessage(msg);
    } catch {
      // Ignore postMessage errors
    }
  }
  // Notify same-tab subscribers as well
  resetBroadcastListeners.forEach((listener) => {
    try {
      listener(msg);
    } catch {
      // Ignore listener errors
    }
  });
  return msg;
}

export function subscribeVaultSyncEvents(
  listener: (msg: VaultResetBroadcastMessage) => void
): () => void {
  // Ensure channel is lazily initialized in browser
  getSyncChannel();
  resetBroadcastListeners.add(listener);
  return () => {
    resetBroadcastListeners.delete(listener);
  };
}

