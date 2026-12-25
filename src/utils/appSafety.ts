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
