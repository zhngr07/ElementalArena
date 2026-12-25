import type {
  CosmeticCategory,
  CosmeticItem,
  EconomyState,
  ElementId,
  EquippedCosmetics,
  MatchResultStats,
  RarityTier,
} from '../core/types';
import {
  BATTLE_PASS_TIERS,
  CURRENCY_PACKAGES,
  MAX_BATTLE_PASS_LEVEL,
  PREMIUM_PASS_PRICE_ELM,
  RARITY_CONFIG,
  STORE_CATALOG,
  XP_PER_LEVEL,
  createDefaultDailyChallenges,
} from './StoreCatalog';

const STORAGE_KEY = 'elemental_arena_economy_v1';
const STARTER_ELM_BALANCE = 1500;

export function createInitialEconomyState(): EconomyState {
  return {
    elmBalance: STARTER_ELM_BALANCE,
    ownedItemIds: [],
    favoriteItemIds: [],
    equipped: {
      characterSkinId: null,
      abilitySkinId: null,
      auraId: null,
      emoteId: null,
      victoryAnimId: null,
      arenaId: null,
      profileId: null,
    },
    battlePassXp: 150, // Starts at Level 1.5 so player can claim Level 1 immediately
    premiumPassUnlocked: false,
    claimedFreeLevels: [],
    claimedPremiumLevels: [],
    claimHistory: [],
    challenges: createDefaultDailyChallenges(),
    totalMatchesCompleted: 0,
    totalInteractionsTriggered: 0,
  };
}

export function loadEconomyState(): EconomyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialEconomyState();
    const parsed = JSON.parse(raw) as Partial<EconomyState>;
    const defaults = createInitialEconomyState();
    const existingChallenges = Array.isArray(parsed.challenges) ? parsed.challenges : [];
    const defaultChallenges = createDefaultDailyChallenges();
    const mergedChallenges = [...existingChallenges];
    for (const defCh of defaultChallenges) {
      if (!mergedChallenges.some((c) => c.id === defCh.id)) {
        mergedChallenges.push(defCh);
      }
    }
    return {
      ...defaults,
      ...parsed,
      equipped: { ...defaults.equipped, ...(parsed.equipped ?? {}) },
      challenges: mergedChallenges.length > 0 ? mergedChallenges : defaults.challenges,
      ownedItemIds: Array.isArray(parsed.ownedItemIds) ? parsed.ownedItemIds : [],
      favoriteItemIds: Array.isArray(parsed.favoriteItemIds) ? parsed.favoriteItemIds : [],
      claimedFreeLevels: Array.isArray(parsed.claimedFreeLevels) ? parsed.claimedFreeLevels : [],
      claimedPremiumLevels: Array.isArray(parsed.claimedPremiumLevels) ? parsed.claimedPremiumLevels : [],
      claimHistory: Array.isArray(parsed.claimHistory) ? parsed.claimHistory : [],
    };
  } catch {
    return createInitialEconomyState();
  }
}

export function saveEconomyState(state: EconomyState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getCosmeticById(id: string | null | undefined): CosmeticItem | undefined {
  if (!id) return undefined;
  return STORE_CATALOG.find((item) => item.id === id);
}

export function getBattlePassLevel(xp: number): number {
  return Math.min(MAX_BATTLE_PASS_LEVEL, Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1));
}

export function getBattlePassLevelProgress(xp: number): { level: number; currentXpInLevel: number; xpNeeded: number } {
  const level = getBattlePassLevel(xp);
  if (level >= MAX_BATTLE_PASS_LEVEL) {
    return { level, currentXpInLevel: XP_PER_LEVEL, xpNeeded: XP_PER_LEVEL };
  }
  const currentXpInLevel = xp % XP_PER_LEVEL;
  return { level, currentXpInLevel, xpNeeded: XP_PER_LEVEL };
}

export function purchaseSimulatedCurrencyPackage(state: EconomyState, packageId: string): EconomyState {
  const pkg = CURRENCY_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return state;
  return {
    ...state,
    elmBalance: state.elmBalance + pkg.elmAmount + pkg.bonusElm,
  };
}

export function isItemOwned(state: EconomyState, itemId: string): boolean {
  const item = getCosmeticById(itemId);
  if (!item) return false;
  if (item.category === 'bundles' && item.bundleItemIds) {
    return item.bundleItemIds.every((cid) => state.ownedItemIds.includes(cid));
  }
  return state.ownedItemIds.includes(itemId);
}

export function toggleFavoriteItem(state: EconomyState, itemId: string): EconomyState {
  const prev = state.favoriteItemIds ?? [];
  const exists = prev.includes(itemId);
  return {
    ...state,
    favoriteItemIds: exists ? prev.filter((id) => id !== itemId) : [...prev, itemId],
  };
}

export function purchaseCosmeticItem(
  state: EconomyState,
  itemId: string,
): { nextState: EconomyState; ok: boolean; error?: string } {
  const item = getCosmeticById(itemId);
  if (!item) return { nextState: state, ok: false, error: 'Item not found.' };
  if (isItemOwned(state, itemId)) return { nextState: state, ok: false, error: 'Already owned.' };
  if (state.elmBalance < item.priceElm) {
    return { nextState: state, ok: false, error: `Insufficient ELM (${item.priceElm} ELM required).` };
  }

  const newOwned = new Set(state.ownedItemIds);
  newOwned.add(item.id);
  if (item.bundleItemIds) {
    for (const cid of item.bundleItemIds) {
      newOwned.add(cid);
    }
  }

  return {
    ok: true,
    nextState: {
      ...state,
      elmBalance: state.elmBalance - item.priceElm,
      ownedItemIds: Array.from(newOwned),
    },
  };
}

function getEquipSlotForCategory(category: CosmeticCategory): keyof EquippedCosmetics | null {
  switch (category) {
    case 'character_skins':
      return 'characterSkinId';
    case 'ability_skins':
      return 'abilitySkinId';
    case 'auras':
      return 'auraId';
    case 'emotes':
      return 'emoteId';
    case 'victory_animations':
      return 'victoryAnimId';
    case 'arenas':
      return 'arenaId';
    case 'profile_cosmetics':
      return 'profileId';
    case 'bundles':
      return null;
  }
}

export function isItemEquipped(state: EconomyState, itemId: string): boolean {
  const item = getCosmeticById(itemId);
  if (!item) return false;
  const slot = getEquipSlotForCategory(item.category);
  if (!slot) return false;
  return state.equipped[slot] === itemId;
}

export function equipCosmeticItem(state: EconomyState, itemId: string): EconomyState {
  if (!isItemOwned(state, itemId)) return state;
  const item = getCosmeticById(itemId);
  if (!item) return state;

  // Equipping a bundle equips its constituent items
  if (item.category === 'bundles' && item.bundleItemIds) {
    let updated = { ...state, equipped: { ...state.equipped } };
    for (const childId of item.bundleItemIds) {
      updated = equipCosmeticItem(updated, childId);
    }
    return updated;
  }

  const slot = getEquipSlotForCategory(item.category);
  if (!slot) return state;
  return {
    ...state,
    equipped: {
      ...state.equipped,
      [slot]: item.id,
    },
  };
}

export function unequipCosmeticSlot(state: EconomyState, slot: keyof EquippedCosmetics): EconomyState {
  return {
    ...state,
    equipped: {
      ...state.equipped,
      [slot]: null,
    },
  };
}

export function unequipCosmeticItem(state: EconomyState, itemId: string): EconomyState {
  const item = getCosmeticById(itemId);
  if (!item) return state;
  const slot = getEquipSlotForCategory(item.category);
  if (!slot) return state;
  if (state.equipped[slot] !== itemId) return state;
  return unequipCosmeticSlot(state, slot);
}

export function unlockPremiumBattlePass(state: EconomyState): { nextState: EconomyState; ok: boolean; error?: string } {
  if (state.premiumPassUnlocked) return { nextState: state, ok: false, error: 'Already unlocked.' };
  if (state.elmBalance < PREMIUM_PASS_PRICE_ELM) {
    return { nextState: state, ok: false, error: `Requires ${PREMIUM_PASS_PRICE_ELM} ELM.` };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      elmBalance: state.elmBalance - PREMIUM_PASS_PRICE_ELM,
      premiumPassUnlocked: true,
    },
  };
}

export function claimBattlePassReward(
  state: EconomyState,
  level: number,
  track: 'free' | 'premium',
): { nextState: EconomyState; ok: boolean; error?: string } {
  const currentLevel = getBattlePassLevel(state.battlePassXp);
  if (level > currentLevel) return { nextState: state, ok: false, error: 'Level not reached yet.' };
  const tier = BATTLE_PASS_TIERS.find((t) => t.level === level);
  if (!tier) return { nextState: state, ok: false, error: 'Invalid tier.' };

  if (track === 'premium') {
    if (!state.premiumPassUnlocked) return { nextState: state, ok: false, error: 'Premium Pass required.' };
    if (state.claimedPremiumLevels.includes(level)) return { nextState: state, ok: false, error: 'Already claimed.' };
  } else {
    if (state.claimedFreeLevels.includes(level)) return { nextState: state, ok: false, error: 'Already claimed.' };
  }

  const reward = track === 'free' ? tier.freeReward : tier.premiumReward;
  let nextElm = state.elmBalance;
  const nextOwned = new Set(state.ownedItemIds);

  if (reward.type === 'elm' && reward.elm) {
    nextElm += reward.elm;
  } else if (reward.type === 'cosmetic' && reward.cosmeticId) {
    nextOwned.add(reward.cosmeticId);
  }

  const historyEntry = {
    id: `bp_${track}_${level}`,
    label: `Lv.${level} ${track === 'free' ? 'Free' : 'Premium'} — ${reward.label}`,
    track,
    claimedAt: new Date().toISOString(),
  };

  return {
    ok: true,
    nextState: {
      ...state,
      elmBalance: nextElm,
      ownedItemIds: Array.from(nextOwned),
      claimedFreeLevels: track === 'free' ? [...state.claimedFreeLevels, level] : state.claimedFreeLevels,
      claimedPremiumLevels: track === 'premium' ? [...state.claimedPremiumLevels, level] : state.claimedPremiumLevels,
      claimHistory: [historyEntry, ...(state.claimHistory ?? [])].slice(0, 60),
    },
  };
}

export function applyMatchProgression(
  state: EconomyState,
  stats: MatchResultStats,
): { nextState: EconomyState; xpEarned: number } {
  const xpEarned = (stats.victory ? 160 : 95) + Math.min(80, stats.abilitiesCast * 6) + stats.interactionsTriggered * 25;
  const updatedChallenges = state.challenges.map((ch) => {
    if (ch.claimed) return ch;
    let delta = 0;
    if (ch.id === 'dc_damage_1500' || ch.id === 'wc_damage_6000') delta = stats.damageDealt;
    else if (ch.id === 'dc_abilities_10' || ch.id === 'wc_abilities_35') delta = stats.abilitiesCast;
    else if (ch.id === 'dc_interactions_2' || ch.id === 'sc_interactions_12') delta = stats.interactionsTriggered;
    else if (ch.id === 'dc_match_1' || ch.id === 'sc_matches_15') delta = 1;
    else if (ch.id === 'wc_wins_3' && stats.victory) delta = 1;
    return {
      ...ch,
      progress: Math.min(ch.target, ch.progress + delta),
    };
  });

  return {
    xpEarned,
    nextState: {
      ...state,
      battlePassXp: state.battlePassXp + xpEarned,
      challenges: updatedChallenges,
      totalMatchesCompleted: state.totalMatchesCompleted + 1,
      totalInteractionsTriggered: state.totalInteractionsTriggered + stats.interactionsTriggered,
    },
  };
}

export function claimDailyChallenge(
  state: EconomyState,
  challengeId: string,
): { nextState: EconomyState; ok: boolean } {
  const target = state.challenges.find((c) => c.id === challengeId);
  if (!target || target.claimed || target.progress < target.target) {
    return { nextState: state, ok: false };
  }
  const historyEntry = {
    id: `ch_${challengeId}_${Date.now()}`,
    label: `${target.title} (+${target.rewardXp} XP, +${target.rewardElm} ELM)`,
    track: 'challenge' as const,
    claimedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    nextState: {
      ...state,
      elmBalance: state.elmBalance + target.rewardElm,
      battlePassXp: state.battlePassXp + target.rewardXp,
      challenges: state.challenges.map((c) => (c.id === challengeId ? { ...c, claimed: true } : c)),
      claimHistory: [historyEntry, ...(state.claimHistory ?? [])].slice(0, 60),
    },
  };
}

export function advanceSimulatedChallengeProgress(state: EconomyState, challengeId: string): EconomyState {
  return {
    ...state,
    challenges: state.challenges.map((c) =>
      c.id === challengeId ? { ...c, progress: c.target } : c,
    ),
  };
}

export function filterAndSortOwnedItems(
  state: EconomyState,
  elementFilter: ElementId | 'all',
  raritySort: 'desc' | 'asc',
): CosmeticItem[] {
  const owned = STORE_CATALOG.filter((item) => item.category !== 'bundles' && state.ownedItemIds.includes(item.id));
  const filtered =
    elementFilter === 'all'
      ? owned
      : owned.filter((item) => item.element === elementFilter || item.element === 'all');

  return filtered.sort((a, b) => {
    const diff = RARITY_CONFIG[b.rarity].rank - RARITY_CONFIG[a.rarity].rank;
    return raritySort === 'desc' ? diff : -diff;
  });
}

export function getActiveRarityBadge(rarity: RarityTier) {
  return RARITY_CONFIG[rarity];
}
