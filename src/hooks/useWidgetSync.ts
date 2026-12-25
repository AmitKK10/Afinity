/**
 * Afinity Widget Synchronization Hook
 * Observes financial data context changes, Privacy Mode toggles, and demo-data status
 * to keep cached snapshots and widget previews synchronized and masked.
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useFinancialData } from '../context/FinancialDataContext';
import { AfinityWidgetSnapshot, WidgetSyncSettings } from '../types/widget';
import {
  generateLiveWidgetSnapshot,
  generateSampleDemoSnapshot,
  inferIsDemoVault,
  maskWidgetSnapshot,
} from '../services/widgetDataService';
import { capacitorWidgetBridge } from '../services/capacitorWidgetBridge';
import { APPEARANCE_CHANGE_EVENT } from '../services/themeEngine';
import { getGlobalDisplayPreferences } from '../utils/formatters';

export function useWidgetSync() {
  const {
    netWorth,
    totalAssets,
    totalLiabilities,
    bankAccounts,
    creditCards,
    sips,
    portfolioSummary,
    creditPosition,
    bankPosition,
    sipSafetyReport,
    auditEvents,
  } = useFinancialData();

  const [settings, setSettings] = useState<WidgetSyncSettings>(() =>
    capacitorWidgetBridge.getSettings()
  );
  const [privacyMode, setPrivacyMode] = useState<boolean>(() =>
    Boolean(getGlobalDisplayPreferences().privacyMode)
  );
  const [snapshot, setSnapshot] = useState<AfinityWidgetSnapshot>(() =>
    capacitorWidgetBridge.getSnapshot()
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(
    settings.lastSyncedAt || null
  );
  const [previewDataSource, setPreviewDataSource] = useState<'live' | 'demo'>('live');

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isVaultDemoData = useMemo(() => inferIsDemoVault(auditEvents), [auditEvents]);

  // Listen for Privacy Mode / Appearance toggles across the app
  useEffect(() => {
    const handleAppearanceChange = (event: Event) => {
      const detail = (event as CustomEvent<{ appearance?: { privacyMode?: boolean } }>).detail;
      const nextPrivacy =
        typeof detail?.appearance?.privacyMode === 'boolean'
          ? detail.appearance.privacyMode
          : Boolean(getGlobalDisplayPreferences().privacyMode);
      setPrivacyMode(nextPrivacy);
    };
    window.addEventListener(APPEARANCE_CHANGE_EVENT, handleAppearanceChange);
    return () => {
      window.removeEventListener(APPEARANCE_CHANGE_EVENT, handleAppearanceChange);
    };
  }, []);

  // Generates current live snapshot from React context using authoritative demo/privacy flags
  const computeCurrentSnapshot = useCallback(
    (customSettings?: WidgetSyncSettings): AfinityWidgetSnapshot => {
      const effectiveSettings = customSettings || settings;
      const base = generateLiveWidgetSnapshot({
        netWorth,
        totalAssets,
        totalLiabilities,
        bankAccounts,
        creditCards,
        sips,
        portfolioSummary,
        creditPosition,
        bankPosition,
        sipSafetyReport,
        isDemoData: isVaultDemoData,
        settings: {
          ...effectiveSettings,
          maskSensitiveValues: Boolean(effectiveSettings.maskSensitiveValues || privacyMode),
        },
      });
      return privacyMode || effectiveSettings.maskSensitiveValues
        ? maskWidgetSnapshot(base)
        : base;
    },
    [
      netWorth,
      totalAssets,
      totalLiabilities,
      bankAccounts,
      creditCards,
      sips,
      portfolioSummary,
      creditPosition,
      bankPosition,
      sipSafetyReport,
      isVaultDemoData,
      privacyMode,
      settings,
    ]
  );

  // Synchronize snapshot with storage and native bridge
  const syncNow = useCallback(
    async (overrideSnapshot?: AfinityWidgetSnapshot) => {
      setIsSyncing(true);
      try {
        const target = overrideSnapshot || computeCurrentSnapshot();
        const res = await capacitorWidgetBridge.syncSnapshot(target);
        setSnapshot(target);
        const timeStr = new Date(res.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setLastSyncedTime(timeStr);
        return { success: res.success, timestamp: timeStr, isNative: res.isNative };
      } catch (err) {
        console.error('Widget sync error:', err);
        return { success: false, timestamp: null, isNative: false };
      } finally {
        setIsSyncing(false);
      }
    },
    [computeCurrentSnapshot]
  );

  // Immediately re-sync and overwrite cached localStorage snapshot when privacyMode or maskSensitiveValues changes
  useEffect(() => {
    const refreshed = computeCurrentSnapshot();
    setSnapshot(refreshed);
    if (privacyMode || settings.maskSensitiveValues) {
      void capacitorWidgetBridge.syncSnapshot(refreshed);
    }
  }, [privacyMode, settings.maskSensitiveValues, computeCurrentSnapshot]);

  // Auto-sync whenever core financial balances or demo state change (debounced 1.5s)
  useEffect(() => {
    if (!settings.autoSyncEnabled) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const newSnap = computeCurrentSnapshot();
      void syncNow(newSnap);
    }, 1500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    netWorth,
    totalAssets,
    totalLiabilities,
    bankAccounts,
    creditCards,
    sips,
    isVaultDemoData,
    privacyMode,
    settings.autoSyncEnabled,
    settings.maskSensitiveValues,
    computeCurrentSnapshot,
    syncNow,
  ]);

  // Update sync settings
  const updateSettings = useCallback((updates: Partial<WidgetSyncSettings>) => {
    const updated = capacitorWidgetBridge.saveSettings(updates);
    setSettings(updated);
  }, []);

  const demoSnapshot = useMemo(() => {
    const raw = generateSampleDemoSnapshot();
    return privacyMode || settings.maskSensitiveValues ? maskWidgetSnapshot(raw) : raw;
  }, [privacyMode, settings.maskSensitiveValues]);

  const effectiveLiveSnapshot = useMemo(() => {
    return privacyMode || settings.maskSensitiveValues ? maskWidgetSnapshot(snapshot) : snapshot;
  }, [snapshot, privacyMode, settings.maskSensitiveValues]);

  const activeSnapshot = previewDataSource === 'demo' ? demoSnapshot : effectiveLiveSnapshot;

  return {
    snapshot: activeSnapshot,
    liveSnapshot: effectiveLiveSnapshot,
    demoSnapshot,
    previewDataSource,
    setPreviewDataSource,
    isSyncing,
    lastSyncedTime,
    isNative: capacitorWidgetBridge.isNative(),
    settings,
    updateSettings,
    syncNow,
  };
}
