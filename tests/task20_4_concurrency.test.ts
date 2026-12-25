/**
 * Afinity Task 20.4 — Concurrency, Cross-Tab Web Locks, Double-Submit & SW Update Safety Tests
 * Runs deterministically in Node with zero browser data touched.
 *
 * Run with:
 *   npx tsx --test tests/task20_4_concurrency.test.ts
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  runWithVaultMutationLock,
  isVaultMutationInProgress,
  getVaultMutationLockCapabilities,
} from '../src/services/backupRestoreService';
import {
  createAsyncSubmitGuard,
  setUnsavedFormState,
  hasUnsavedForms,
  getUnsavedFormIds,
  clearAllUnsavedFormsForTest,
} from '../src/utils/appSafety';

const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

function restoreNavigator() {
  if (originalNavigatorDescriptor) {
    Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
  }
}

describe('Task 20.4 — Concurrency, Double-Submit & Update Safety', () => {
  afterEach(() => {
    restoreNavigator();
    clearAllUnsavedFormsForTest();
  });

  it('in-process mutex rejects concurrent vault mutations and releases cleanly after error', async () => {
    assert.equal(isVaultMutationInProgress(), false);

    let releaseFirst!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const p1 = runWithVaultMutationLock('restore-A', async () => {
      assert.equal(isVaultMutationInProgress(), true);
      await gate;
      return 'done';
    });

    await assert.rejects(
      () => runWithVaultMutationLock('import-B', async () => 'should-not-run'),
      /already in progress/i
    );

    releaseFirst();
    const res = await p1;
    assert.equal(res, 'done');
    assert.equal(isVaultMutationInProgress(), false);

    // Must release lock after thrown failure so future operations succeed
    await assert.rejects(
      () =>
        runWithVaultMutationLock('failing-op', async () => {
          throw new Error('simulated crash');
        }),
      /simulated crash/
    );
    assert.equal(isVaultMutationInProgress(), false);

    const afterRecovery = await runWithVaultMutationLock('recovery-op', async () => 42);
    assert.equal(afterRecovery, 42);
  });

  it('Web Locks API cross-tab coordination rejects when another tab holds the exclusive lock', async () => {
    let lockHeldByOtherTab = true;
    const mockNavigator = {
      ...(globalThis.navigator || {}),
      locks: {
        request: async <R>(
          _name: string,
          opts: { mode: 'exclusive'; ifAvailable: true },
          cb: (lock: unknown) => Promise<R>
        ): Promise<R> => {
          assert.equal(opts.mode, 'exclusive');
          assert.equal(opts.ifAvailable, true);
          if (lockHeldByOtherTab) {
            return await cb(null);
          }
          lockHeldByOtherTab = true;
          try {
            return await cb({ name: _name });
          } finally {
            lockHeldByOtherTab = false;
          }
        },
      },
    };
    Object.defineProperty(globalThis, 'navigator', {
      value: mockNavigator,
      configurable: true,
    });

    assert.equal(getVaultMutationLockCapabilities().crossTabWebLocks, true);

    await assert.rejects(
      () => runWithVaultMutationLock('restore', async () => 'blocked'),
      /Another tab is currently modifying the vault/i
    );
    assert.equal(isVaultMutationInProgress(), false);

    // Once other tab releases lock, mutation proceeds normally and releases afterward
    lockHeldByOtherTab = false;
    const result = await runWithVaultMutationLock('restore', async () => 'ok');
    assert.equal(result, 'ok');
    assert.equal(lockHeldByOtherTab, false);
    assert.equal(isVaultMutationInProgress(), false);
  });

  it('createAsyncSubmitGuard blocks rapid duplicate submissions and recovers after errors', async () => {
    const guard = createAsyncSubmitGuard();
    let callCount = 0;

    let finishFirst!: () => void;
    const firstGate = new Promise<void>((r) => {
      finishFirst = r;
    });

    const first = guard.run(async () => {
      callCount += 1;
      await firstGate;
      return 'saved';
    });

    // Rapid second and third taps before first finishes must be ignored
    const second = await guard.run(async () => {
      callCount += 1;
      return 'duplicate';
    });
    const third = await guard.run(async () => {
      callCount += 1;
      return 'duplicate';
    });

    assert.equal(second.executed, false);
    assert.equal(third.executed, false);
    assert.equal(guard.isInFlight(), true);

    finishFirst();
    const firstResult = await first;
    assert.deepEqual(firstResult, { executed: true, value: 'saved' });
    assert.equal(callCount, 1);
    assert.equal(guard.isInFlight(), false);

    // Recoverable failure must NOT permanently disable future submits
    await assert.rejects(
      () =>
        guard.run(async () => {
          callCount += 1;
          throw new Error('network error');
        }),
      /network error/
    );
    assert.equal(guard.isInFlight(), false);

    const retry = await guard.run(async () => {
      callCount += 1;
      return 'retry-ok';
    });
    assert.deepEqual(retry, { executed: true, value: 'retry-ok' });
    assert.equal(callCount, 3);
  });

  it('unsaved form registry protects active financial forms from silent SW reload', () => {
    assert.equal(hasUnsavedForms(), false);
    setUnsavedFormState('add-expense-modal', true);
    assert.equal(hasUnsavedForms(), true);
    assert.deepEqual(getUnsavedFormIds(), ['add-expense-modal']);

    setUnsavedFormState('add-income-modal', true);
    assert.equal(getUnsavedFormIds().length, 2);

    setUnsavedFormState('add-expense-modal', false);
    assert.equal(hasUnsavedForms(), true);
    assert.deepEqual(getUnsavedFormIds(), ['add-income-modal']);

    setUnsavedFormState('add-income-modal', false);
    assert.equal(hasUnsavedForms(), false);
  });
});
