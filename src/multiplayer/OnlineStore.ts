import type { LocalOnlineMatchHistoryEntry } from '../../shared/multiplayerProtocol';

const ONLINE_PROFILE_KEY = 'elemental_arena_online_profile_v1';
const ONLINE_HISTORY_KEY = 'elemental_arena_online_history_v1';
const MAX_LOCAL_HISTORY = 25;

export interface LocalOnlineProfile {
  displayName: string;
}

export function loadOnlineProfile(): LocalOnlineProfile {
  try {
    const raw = localStorage.getItem(ONLINE_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalOnlineProfile>;
      if (typeof parsed.displayName === 'string' && parsed.displayName.trim().length >= 2) {
        return { displayName: parsed.displayName.trim().slice(0, 18) };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { displayName: 'ElementalDuelist' };
}

export function saveOnlineProfile(profile: LocalOnlineProfile): void {
  try {
    localStorage.setItem(
      ONLINE_PROFILE_KEY,
      JSON.stringify({ displayName: profile.displayName.trim().slice(0, 18) }),
    );
  } catch {
    // ignore storage errors
  }
}

export function loadOnlineMatchHistory(): LocalOnlineMatchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(ONLINE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalOnlineMatchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendOnlineMatchHistory(
  entry: LocalOnlineMatchHistoryEntry,
): LocalOnlineMatchHistoryEntry[] {
  const existing = loadOnlineMatchHistory().filter((item) => item.matchId !== entry.matchId);
  const next = [entry, ...existing].slice(0, MAX_LOCAL_HISTORY);
  try {
    localStorage.setItem(ONLINE_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
