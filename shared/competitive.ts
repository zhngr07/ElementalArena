import type { ElementId } from '../src/core/types.ts';
import type { MultiplayerArenaId } from './ArenaConfigs.ts';

export type QueueMode = 'casual' | 'ranked';

export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'grandmaster';

export interface RankTierDefinition {
  id: RankTierId;
  label: string;
  minMmr: number;
  maxMmr: number | null;
  colorHex: string;
  badgeAccentHex: string;
}

export const RANK_TIERS: RankTierDefinition[] = [
  { id: 'bronze', label: 'Bronze', minMmr: 0, maxMmr: 999, colorHex: '#cd7f32', badgeAccentHex: '#8b4513' },
  { id: 'silver', label: 'Silver', minMmr: 1000, maxMmr: 1199, colorHex: '#cbd5e1', badgeAccentHex: '#64748b' },
  { id: 'gold', label: 'Gold', minMmr: 1200, maxMmr: 1399, colorHex: '#fbbf24', badgeAccentHex: '#b45309' },
  { id: 'platinum', label: 'Platinum', minMmr: 1400, maxMmr: 1599, colorHex: '#38bdf8', badgeAccentHex: '#0284c7' },
  { id: 'diamond', label: 'Diamond', minMmr: 1600, maxMmr: 1849, colorHex: '#818cf8', badgeAccentHex: '#4f46e5' },
  { id: 'master', label: 'Master', minMmr: 1850, maxMmr: 2099, colorHex: '#f472b6', badgeAccentHex: '#be185d' },
  { id: 'grandmaster', label: 'Grandmaster', minMmr: 2100, maxMmr: null, colorHex: '#fde047', badgeAccentHex: '#dc2626' },
];

export const DEFAULT_MMR = 1000;
export const CURRENT_SEASON_ID = 'S1-AWAKENING';
export const CURRENT_SEASON_LABEL = 'Season 1: Elemental Awakening';

export function getRankForMmr(mmr: number): RankTierDefinition {
  const safe = Math.max(0, Math.round(Number.isFinite(mmr) ? mmr : DEFAULT_MMR));
  let matched = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (safe >= tier.minMmr) matched = tier;
  }
  return matched;
}

export function getRankProgressPct(mmr: number): number {
  const tier = getRankForMmr(mmr);
  if (tier.maxMmr === null) return 100;
  const span = Math.max(1, tier.maxMmr - tier.minMmr + 1);
  return Math.max(0, Math.min(100, Math.round(((mmr - tier.minMmr) / span) * 100)));
}

/**
 * Pure server-side Elo calculation. K-factor adapts for placement/early matches
 * and narrows once players have established match counts.
 */
export function calculateMmrDelta(
  playerMmr: number,
  opponentMmr: number,
  outcome: 'win' | 'loss' | 'draw',
  playerMatchesPlayed: number,
): number {
  const safePlayer = Math.max(100, playerMmr);
  const safeOpponent = Math.max(100, opponentMmr);
  const expected = 1 / (1 + Math.pow(10, (safeOpponent - safePlayer) / 400));
  const score = outcome === 'win' ? 1 : outcome === 'loss' ? 0 : 0.5;
  const kFactor = playerMatchesPlayed < 10 ? 36 : playerMatchesPlayed < 30 ? 28 : 22;
  const raw = Math.round(kFactor * (score - expected));
  if (outcome === 'win') return Math.max(8, raw);
  if (outcome === 'loss') return Math.min(-6, raw);
  return raw;
}

export interface AccountLevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
}

export function getAccountLevelFromXp(totalXp: number): AccountLevelInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 1;
  let remaining = safeXp;
  while (level < 100) {
    const req = 180 + (level - 1) * 45;
    if (remaining < req) {
      return {
        level,
        xpIntoLevel: remaining,
        xpForNextLevel: req,
        progressPct: Math.round((remaining / req) * 100),
      };
    }
    remaining -= req;
    level += 1;
  }
  return { level: 100, xpIntoLevel: 0, xpForNextLevel: 0, progressPct: 100 };
}

export function calculateMatchXp(args: {
  won: boolean;
  isDraw: boolean;
  queueMode: QueueMode;
  damageDealt: number;
  hitsLanded: number;
  abilitiesCast: number;
  perfectBlocks: number;
  perfectDodges: number;
}): number {
  const base = args.won ? 120 : args.isDraw ? 80 : 55;
  const modeBonus = args.queueMode === 'ranked' ? 25 : 0;
  const performanceBonus = Math.min(
    90,
    Math.floor(args.damageDealt / 30) +
      args.hitsLanded * 2 +
      args.abilitiesCast * 3 +
      (args.perfectBlocks + args.perfectDodges) * 6,
  );
  return base + modeBonus + performanceBonus;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  cosmeticRewardLabel: string;
  evaluate: (profile: PersistentPlayerProfile) => boolean;
}

export interface ElementStatsRecord {
  wins: number;
  losses: number;
  draws: number;
  matches: number;
  damageDealt: number;
  abilitiesCast: number;
}

export type PlatformKind = 'desktop' | 'android' | 'ios' | 'mobile_web';

export interface PersistentPlayerProfile {
  accountId: string;
  displayName: string;
  schoolAffiliation: string | null;
  preferredElement: ElementId;
  platform: PlatformKind;
  mmr: number;
  seasonMmr: number;
  peakMmr: number;
  seasonId: string;
  rankedWins: number;
  rankedLosses: number;
  rankedDraws: number;
  casualWins: number;
  casualLosses: number;
  casualDraws: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalHitsLanded: number;
  totalAbilitiesCast: number;
  totalPerfectBlocks: number;
  totalPerfectDodges: number;
  maxCombo: number;
  accountXp: number;
  unlockedAchievements: string[];
  unlockedCosmeticIds: string[];
  elementStats: Record<ElementId, ElementStatsRecord>;
  friendIds: string[];
  blockedAccountIds: string[];
  lastSeenAt: string;
  createdAt: string;
}

export interface MatchHistoryRecord {
  matchId: string;
  seasonId: string;
  queueMode: QueueMode | 'private';
  arenaId: MultiplayerArenaId;
  playedAt: string;
  durationSeconds: number;
  reason: 'ko' | 'timeout' | 'forfeit' | 'disconnect_timeout';
  winnerAccountId: string | null;
  loserAccountId: string | null;
  participants: Array<{
    accountId: string;
    displayName: string;
    element: ElementId;
    mmrBefore: number;
    mmrAfter: number;
    mmrDelta: number;
    xpEarned: number;
    damageDealt: number;
    damageTaken: number;
    hitsLanded: number;
    abilitiesCast: number;
    maxCombo: number;
  }>;
}

export interface LeaderboardEntry {
  rank: number;
  accountId: string;
  displayName: string;
  schoolAffiliation: string | null;
  preferredElement: ElementId;
  mmr: number;
  tier: RankTierId;
  tierLabel: string;
  wins: number;
  losses: number;
  winRatePct: number;
  level: number;
}

export interface SchoolAnnouncement {
  id: string;
  title: string;
  body: string;
  category: 'update' | 'tournament' | 'community' | 'maintenance';
  schoolTag: string;
  createdAt: string;
  authorLabel: string;
}

export interface TournamentMatchSlot {
  id: string;
  round: number;
  slotIndex: number;
  playerAId: string | null;
  playerAName: string | null;
  playerBId: string | null;
  playerBName: string | null;
  winnerId: string | null;
  winnerName: string | null;
  status: 'pending' | 'ready' | 'completed';
}

export interface SchoolTournament {
  id: string;
  name: string;
  schoolTag: string;
  arenaId: MultiplayerArenaId;
  maxParticipants: 4 | 8;
  status: 'registration' | 'in_progress' | 'completed';
  participants: Array<{ accountId: string; displayName: string; element: ElementId }>;
  bracket: TournamentMatchSlot[];
  winnerAccountId: string | null;
  winnerDisplayName: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface PlayerReportRecord {
  id: string;
  reporterAccountId: string;
  reportedAccountId: string;
  reportedDisplayName: string;
  reason: 'harassment' | 'cheating' | 'name' | 'griefing' | 'other';
  details: string;
  createdAt: string;
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_victory',
    title: 'First Spark',
    description: 'Win your first online 1v1 duel.',
    cosmeticRewardLabel: 'Profile Title: Arena Victor',
    evaluate: (p) => p.rankedWins + p.casualWins >= 1,
  },
  {
    id: 'ranked_initiate',
    title: 'Competitive Initiate',
    description: 'Complete 3 ranked online duels.',
    cosmeticRewardLabel: 'Emblem Border: Forged Bronze',
    evaluate: (p) => p.rankedWins + p.rankedLosses + p.rankedDraws >= 3,
  },
  {
    id: 'silver_ascendant',
    title: 'Silver Ascendant',
    description: 'Reach Silver rank (1000+ MMR) with at least 1 ranked win.',
    cosmeticRewardLabel: 'Aura Trim: Silver Glint',
    evaluate: (p) => p.peakMmr >= 1000 && p.rankedWins >= 1,
  },
  {
    id: 'gold_duelist',
    title: 'Gold Standard',
    description: 'Reach Gold rank (1200+ MMR).',
    cosmeticRewardLabel: 'Profile Frame: Gilded Crest',
    evaluate: (p) => p.peakMmr >= 1200,
  },
  {
    id: 'element_master_combo',
    title: 'Chain Tactician',
    description: 'Achieve a 5-hit or higher combo in online combat.',
    cosmeticRewardLabel: 'Title: Flow Weaver',
    evaluate: (p) => p.maxCombo >= 5,
  },
  {
    id: 'guard_breaker',
    title: 'Unshakeable Guard',
    description: 'Land 5 Perfect Blocks or Perfect Dodges online.',
    cosmeticRewardLabel: 'Emblem: Iron Reflex',
    evaluate: (p) => p.totalPerfectBlocks + p.totalPerfectDodges >= 5,
  },
  {
    id: 'ability_adept',
    title: 'Elemental Scholar',
    description: 'Cast 25 elemental abilities in online matches.',
    cosmeticRewardLabel: 'Trail Tint: Astral Pulse',
    evaluate: (p) => p.totalAbilitiesCast >= 25,
  },
  {
    id: 'ten_matches',
    title: 'Arena Regular',
    description: 'Complete 10 online duels (Casual or Ranked).',
    cosmeticRewardLabel: 'Banner: Veteran Duelist',
    evaluate: (p) =>
      p.rankedWins + p.rankedLosses + p.rankedDraws + p.casualWins + p.casualLosses + p.casualDraws >= 10,
  },
];

export function createEmptyElementStats(): Record<ElementId, ElementStatsRecord> {
  return {
    fire: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
    water: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
    earth: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
    air: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
  };
}

export function createDefaultPlayerProfile(
  accountId: string,
  displayName: string,
  preferredElement: ElementId,
  platform: PlatformKind = 'desktop',
  schoolAffiliation: string | null = null,
): PersistentPlayerProfile {
  const now = new Date().toISOString();
  return {
    accountId,
    displayName,
    schoolAffiliation,
    preferredElement,
    platform,
    mmr: DEFAULT_MMR,
    seasonMmr: DEFAULT_MMR,
    peakMmr: DEFAULT_MMR,
    seasonId: CURRENT_SEASON_ID,
    rankedWins: 0,
    rankedLosses: 0,
    rankedDraws: 0,
    casualWins: 0,
    casualLosses: 0,
    casualDraws: 0,
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalHitsLanded: 0,
    totalAbilitiesCast: 0,
    totalPerfectBlocks: 0,
    totalPerfectDodges: 0,
    maxCombo: 0,
    accountXp: 0,
    unlockedAchievements: [],
    unlockedCosmeticIds: [],
    elementStats: createEmptyElementStats(),
    friendIds: [],
    blockedAccountIds: [],
    lastSeenAt: now,
    createdAt: now,
  };
}

export function evaluateProfileAchievements(profile: PersistentPlayerProfile): string[] {
  const newlyUnlocked: string[] = [];
  const owned = new Set(profile.unlockedAchievements);
  for (const def of ACHIEVEMENT_CATALOG) {
    if (!owned.has(def.id) && def.evaluate(profile)) {
      owned.add(def.id);
      newlyUnlocked.push(def.id);
    }
  }
  return newlyUnlocked;
}

export function buildSingleEliminationBracket(
  participants: Array<{ accountId: string; displayName: string }>,
  maxParticipants: 4 | 8,
): TournamentMatchSlot[] {
  const slots: TournamentMatchSlot[] = [];
  const round1Pairs = maxParticipants / 2;
  for (let i = 0; i < round1Pairs; i++) {
    const a = participants[i * 2] ?? null;
    const b = participants[i * 2 + 1] ?? null;
    const autoBye = a && !b;
    slots.push({
      id: `r1_s${i}`,
      round: 1,
      slotIndex: i,
      playerAId: a?.accountId ?? null,
      playerAName: a?.displayName ?? null,
      playerBId: b?.accountId ?? null,
      playerBName: b?.displayName ?? null,
      winnerId: autoBye ? a.accountId : null,
      winnerName: autoBye ? a.displayName : null,
      status: autoBye ? 'completed' : a && b ? 'ready' : 'pending',
    });
  }

  let prevRoundCount = round1Pairs;
  let round = 2;
  while (prevRoundCount >= 2) {
    const nextCount = prevRoundCount / 2;
    for (let i = 0; i < nextCount; i++) {
      slots.push({
        id: `r${round}_s${i}`,
        round,
        slotIndex: i,
        playerAId: null,
        playerAName: null,
        playerBId: null,
        playerBName: null,
        winnerId: null,
        winnerName: null,
        status: 'pending',
      });
    }
    prevRoundCount = nextCount;
    round += 1;
  }
  return slots;
}
