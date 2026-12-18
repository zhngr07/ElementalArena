import type { LocalOnlineMatchHistoryEntry } from '../../shared/multiplayerProtocol';

const ONLINE_PROFILE_KEY = 'elemental_arena_online_profile_v1';
const ONLINE_HISTORY_KEY = 'elemental_arena_online_history_v1';
const MAX_LOCAL_HISTORY = 25;

export interface LocalOnlineProfile {
  accountId: string;
  displayName: string;
  schoolAffiliation: string;
}

function generateLocalAccountId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `acc_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `acc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function loadOnlineProfile(): LocalOnlineProfile {
  try {
    const raw = localStorage.getItem(ONLINE_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalOnlineProfile>;
      const accountId =
        typeof parsed.accountId === 'string' && parsed.accountId.trim().length >= 6
          ? parsed.accountId.trim().slice(0, 48)
          : generateLocalAccountId();
      const displayName =
        typeof parsed.displayName === 'string' && parsed.displayName.trim().length >= 2
          ? parsed.displayName.trim().slice(0, 18)
          : 'ElementalDuelist';
      const schoolAffiliation =
        typeof parsed.schoolAffiliation === 'string'
          ? parsed.schoolAffiliation.trim().slice(0, 24)
          : '';
      const result = { accountId, displayName, schoolAffiliation };
      if (!parsed.accountId) {
        saveOnlineProfile(result);
      }
      return result;
    }
  } catch {
    // ignore storage errors
  }
  const fresh: LocalOnlineProfile = {
    accountId: generateLocalAccountId(),
    displayName: 'ElementalDuelist',
    schoolAffiliation: '',
  };
  saveOnlineProfile(fresh);
  return fresh;
}

export function saveOnlineProfile(profile: LocalOnlineProfile): void {
  try {
    localStorage.setItem(
      ONLINE_PROFILE_KEY,
      JSON.stringify({
        accountId: profile.accountId.trim().slice(0, 48),
        displayName: profile.displayName.trim().slice(0, 18),
        schoolAffiliation: profile.schoolAffiliation.trim().slice(0, 24),
      }),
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
