/**
 * UI-only preferences for Card Design Gallery favorites & recently selected skins (CC 01).
 * Uses localStorage with safe fallbacks; never modifies IndexedDB or financial state.
 */

const FAVORITES_KEY = 'afinity_card_skin_favorites';
const RECENT_KEY = 'afinity_card_skin_recent';
const MAX_RECENT = 12;

function readStringList(key: string): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, 60) : [];
  } catch {
    return [];
  }
}

function writeStringList(key: string, items: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

export function getFavoriteCardSkinIds(): string[] {
  return readStringList(FAVORITES_KEY);
}

export function toggleFavoriteCardSkinId(skinId: string): string[] {
  const cur = readStringList(FAVORITES_KEY);
  const next = cur.includes(skinId) ? cur.filter((id) => id !== skinId) : [skinId, ...cur];
  writeStringList(FAVORITES_KEY, next);
  return next;
}

export function getRecentCardSkinIds(): string[] {
  return readStringList(RECENT_KEY);
}

export function recordRecentCardSkinId(skinId: string): string[] {
  const cur = readStringList(RECENT_KEY).filter((id) => id !== skinId);
  const next = [skinId, ...cur].slice(0, MAX_RECENT);
  writeStringList(RECENT_KEY, next);
  return next;
}
