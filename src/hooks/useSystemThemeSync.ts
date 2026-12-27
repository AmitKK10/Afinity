import { useEffect, useState, useCallback } from 'react';
import {
  AppearancePreferences,
  THEME_STORAGE_KEY,
  APPEARANCE_STORAGE_KEY,
  PRIVACY_STORAGE_KEY,
  THEME_CHANGE_EVENT,
  APPEARANCE_CHANGE_EVENT,
  ThemeColorMode,
  ThemeId,
  applyAppearanceToDocument,
  getLegacyThemeMode,
  getThemeDefinition,
  normalizeThemeId,
  persistAppearanceToStorage,
  readStoredAppearance,
  resetAppearancePreferences,
  sanitizeAppearancePreferences,
} from '../services/themeEngine';
import { setGlobalDisplayPreferences } from '../utils/formatters';

export type ThemeMode = ThemeColorMode;

export {
  THEME_STORAGE_KEY,
  APPEARANCE_STORAGE_KEY,
  PRIVACY_STORAGE_KEY,
  THEME_CHANGE_EVENT,
  APPEARANCE_CHANGE_EVENT,
};

/**
 * Reads OS / system color scheme preference safely.
 */
export function getSystemThemePreference(): ThemeColorMode {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Legacy helper kept for backward compatibility. Delegates straight to the
 * authoritative theme engine without creating a competing theme pipeline.
 */
export function applyThemeToDocument(theme: ThemeMode | ThemeId) {
  const current = readStoredAppearance();
  const normalized = normalizeThemeId(theme);
  const next: AppearancePreferences = { ...current, themeId: normalized };
  applyAppearanceToDocument(next, getSystemThemePreference());
}

/**
 * Authoritative hook synchronizing full AppearancePreferences (theme presets,
 * system appearance, accents, typography, density, card style, chart options,
 * animations, and device-local privacy mode) with the DOM, formatters, and
 * cross-tab storage listeners.
 */
export function useSystemThemeSync() {
  const [systemTheme, setSystemTheme] = useState<ThemeColorMode>(() => getSystemThemePreference());
  const [appearance, setAppearanceState] = useState<AppearancePreferences>(() => readStoredAppearance());

  const activeThemeDef = getThemeDefinition(appearance.themeId, systemTheme);
  const resolvedTheme: ThemeColorMode = activeThemeDef.mode;
  const isSystemSynchronized = appearance.themeId === 'system';

  // Apply appearance tokens to document + formatter display preferences
  useEffect(() => {
    applyAppearanceToDocument(appearance, systemTheme);
    setGlobalDisplayPreferences({
      numberingSystem: appearance.numberingSystem,
      numberDisplayMode: appearance.numberDisplayMode,
      decimals: appearance.numberDecimals,
      privacyMode: appearance.privacyMode,
    });
  }, [appearance, systemTheme]);

  // Listen to OS color-scheme changes in real time
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = (e: MediaQueryListEvent | MediaQueryList) => {
      const nextSys: ThemeColorMode = e.matches ? 'dark' : 'light';
      setSystemTheme(nextSys);
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleSystemThemeChange);
      return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
    } else if ('addListener' in mediaQuery) {
      mediaQuery.addListener(handleSystemThemeChange);
      return () => mediaQuery.removeListener(handleSystemThemeChange);
    }
  }, []);

  // Sync across tabs & internal events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorageChange = (e: StorageEvent) => {
      if (
        e.key === THEME_STORAGE_KEY ||
        e.key === APPEARANCE_STORAGE_KEY ||
        e.key === PRIVACY_STORAGE_KEY
      ) {
        setAppearanceState(readStoredAppearance());
      }
    };

    const handleAppearanceEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ appearance?: AppearancePreferences }>)?.detail;
      if (detail?.appearance) {
        setAppearanceState(sanitizeAppearancePreferences(detail.appearance));
      } else {
        setAppearanceState(readStoredAppearance());
      }
    };

    const handleLegacyThemeEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ theme?: string | null; themeId?: ThemeId }>)?.detail;
      if (detail?.themeId) {
        setAppearanceState((prev) =>
          prev.themeId === detail.themeId ? prev : { ...prev, themeId: detail.themeId! }
        );
      } else if (detail && detail.theme !== undefined) {
        setAppearanceState((prev) => {
          const incoming = detail.theme ? normalizeThemeId(detail.theme) : 'system';
          // Do not clobber a curated preset of the same color mode when a generic legacy 'dark'/'light' event echoes
          const prevMode = getThemeDefinition(prev.themeId, getSystemThemePreference()).mode;
          if (
            (detail.theme === 'dark' && prevMode === 'dark') ||
            (detail.theme === 'light' && prevMode === 'light')
          ) {
            return prev;
          }
          return { ...prev, themeId: incoming };
        });
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener(APPEARANCE_CHANGE_EVENT, handleAppearanceEvent);
    window.addEventListener(THEME_CHANGE_EVENT, handleLegacyThemeEvent);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener(APPEARANCE_CHANGE_EVENT, handleAppearanceEvent);
      window.removeEventListener(THEME_CHANGE_EVENT, handleLegacyThemeEvent);
    };
  }, []);

  const updateAppearance = useCallback(
    (patch: Partial<AppearancePreferences>): AppearancePreferences => {
      const base = readStoredAppearance();
      const merged = sanitizeAppearancePreferences({ ...base, ...patch });
      persistAppearanceToStorage(merged);
      setAppearanceState(merged);
      applyAppearanceToDocument(merged, getSystemThemePreference());
      setGlobalDisplayPreferences({
        numberingSystem: merged.numberingSystem,
        numberDisplayMode: merged.numberDisplayMode,
        decimals: merged.numberDecimals,
        privacyMode: merged.privacyMode,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(APPEARANCE_CHANGE_EVENT, { detail: { appearance: merged } })
        );
        window.dispatchEvent(
          new CustomEvent(THEME_CHANGE_EVENT, {
            detail: {
              theme: getLegacyThemeMode(merged.themeId, getSystemThemePreference()),
              themeId: merged.themeId,
            },
          })
        );
      }
      return merged;
    },
    []
  );

  const setManualTheme = useCallback(
    (theme: ThemeMode | ThemeId | null) => {
      updateAppearance({ themeId: theme ? normalizeThemeId(theme) : 'system' });
    },
    [updateAppearance]
  );

  const resetToSystemTheme = useCallback(() => {
    updateAppearance({ themeId: 'system' });
  }, [updateAppearance]);

  const resetAppearance = useCallback(() => {
    const clean = resetAppearancePreferences();
    return updateAppearance(clean);
  }, [updateAppearance]);

  return {
    theme: resolvedTheme,
    activeTheme: activeThemeDef,
    appearance,
    isSystemSynchronized,
    systemPreference: systemTheme,
    manualTheme: appearance.themeId === 'system' ? null : appearance.themeId,
    setManualTheme,
    updateAppearance,
    resetToSystemTheme,
    resetAppearance,
  };
}
