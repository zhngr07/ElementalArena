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
export const PLACEMENT_MATCHES_REQUIRED = 5;
export const CURRENT_SEASON_ID = 'S1-AWAKENING';
export const CURRENT_SEASON_NUMBER = 1;
export const CURRENT_SEASON_LABEL = 'Season 1: Elemental Awakening';

export interface SeasonConfig {
  seasonNumber: number;
  seasonId: string;
  label: string;
  description: string;
  startDate: string;
  endDate: string;
  durationDays: number;
}

export const SEASON_CONFIG: SeasonConfig = {
  seasonNumber: CURRENT_SEASON_NUMBER,
  seasonId: CURRENT_SEASON_ID,
  label: CURRENT_SEASON_LABEL,
  description: 'Compete in Ranked 1v1, clear PvE Boss trials, and earn exclusive cosmetic crests. Zero pay-to-win mechanics.',
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2027-03-01T00:00:00.000Z',
  durationDays: 90,
};

export interface SeasonalChallengeDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  seasonXpReward: number;
  metric: 'matches_played' | 'ranked_matches' | 'wins' | 'abilities_cast' | 'boss_kills' | 'damage_dealt';
}

export const SEASONAL_CHALLENGES: SeasonalChallengeDefinition[] = [
  {
    id: 'sc_matches_5',
    title: 'Arena Challenger',
    description: 'Complete 5 online matches (Casual or Ranked).',
    target: 5,
    seasonXpReward: 150,
    metric: 'matches_played',
  },
  {
    id: 'sc_ranked_3',
    title: 'Ranked Contender',
    description: 'Play 3 Ranked 1v1 duels toward your division.',
    target: 3,
    seasonXpReward: 180,
    metric: 'ranked_matches',
  },
  {
    id: 'sc_wins_3',
    title: 'Elemental Momentum',
    description: 'Win 3 online duels this season.',
    target: 3,
    seasonXpReward: 220,
    metric: 'wins',
  },
  {
    id: 'sc_abilities_25',
    title: 'Arcane Surge',
    description: 'Cast 25 elemental abilities in online matches.',
    target: 25,
    seasonXpReward: 160,
    metric: 'abilities_cast',
  },
  {
    id: 'sc_boss_1',
    title: 'Vault Breaker',
    description: 'Defeat any PvE Boss in Boss Mode.',
    target: 1,
    seasonXpReward: 250,
    metric: 'boss_kills',
  },
  {
    id: 'sc_damage_2500',
    title: 'Tempest Output',
    description: 'Deal 2,500 total damage in online combat.',
    target: 2500,
    seasonXpReward: 200,
    metric: 'damage_dealt',
  },
];

export interface SeasonRewardDefinition {
  id: string;
  tier: number;
  requiredSeasonXp: number;
  rewardKind: 'title' | 'frame' | 'color_variant' | 'emblem';
  rewardRefId: string;
  label: string;
  description: string;
  accentHex: string;
}

export const SEASON_REWARDS: SeasonRewardDefinition[] = [
  {
    id: 'sr_tier_1',
    tier: 1,
    requiredSeasonXp: 100,
    rewardKind: 'emblem',
    rewardRefId: 'emblem_s1_spark',
    label: 'S1 Spark Crest',
    description: 'Seasonal participant mark displayed on your profile.',
    accentHex: '#cbd5e1',
  },
  {
    id: 'sr_tier_2',
    tier: 2,
    requiredSeasonXp: 250,
    rewardKind: 'title',
    rewardRefId: 'title_season_vanguard',
    label: 'Title: Awakening Vanguard',
    description: 'Exclusive Season 1 player title.',
    accentHex: '#fde047',
  },
  {
    id: 'sr_tier_3',
    tier: 3,
    requiredSeasonXp: 500,
    rewardKind: 'color_variant',
    rewardRefId: 'var_astral',
    label: 'Color: Astral Dawn',
    description: 'Luminous pale-cyan cosmetic trim for all elements.',
    accentHex: '#7dd3fc',
  },
  {
    id: 'sr_tier_4',
    tier: 4,
    requiredSeasonXp: 800,
    rewardKind: 'frame',
    rewardRefId: 'frame_season_crest',
    label: 'Frame: S1 Awakening Crest',
    description: 'Golden ornamental profile border for Season 1.',
    accentHex: '#fbbf24',
  },
];

export interface SeasonHistoryRecord {
  seasonId: string;
  seasonNumber: number;
  finalMmr: number;
  peakMmr: number;
  tierLabel: string;
  wins: number;
  losses: number;
  completedAt: string;
}

export interface BossPlayerRecord {
  bossId: string;
  kills: number;
  attempts: number;
  bestTimeSec: number | null;
  lastKilledAt: string | null;
}

export type ClanEmblemId = 'flame' | 'wave' | 'stone' | 'gale' | 'crown' | 'shield';
export type ClanRole = 'leader' | 'officer' | 'member';

export const CLAN_EMBLEMS: Array<{ id: ClanEmblemId; label: string; colorHex: string }> = [
  { id: 'flame', label: 'Solar Flame', colorHex: '#f97316' },
  { id: 'wave', label: 'Glacial Tide', colorHex: '#38bdf8' },
  { id: 'stone', label: 'Iron Bastion', colorHex: '#a3e635' },
  { id: 'gale', label: 'Sky Tempest', colorHex: '#a78bfa' },
  { id: 'crown', label: 'Sovereign Crown', colorHex: '#fbbf24' },
  { id: 'shield', label: 'Sanctuary Shield', colorHex: '#e2e8f0' },
];

export interface ClanMember {
  accountId: string;
  displayName: string;
  element: ElementId;
  role: ClanRole;
  mmr: number;
  level: number;
  joinedAt: string;
}

export interface ClanRecord {
  id: string;
  name: string;
  tag: string;
  emblemId: ClanEmblemId;
  description: string;
  leaderAccountId: string;
  members: ClanMember[];
  totalWins: number;
  totalLosses: number;
  totalMatches: number;
  rating: number;
  createdAt: string;
}

export interface ClanInvitation {
  id: string;
  clanId: string;
  clanName: string;
  clanTag: string;
  inviterAccountId: string;
  inviterName: string;
  inviteeAccountId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface ClanLeaderboardEntry {
  rank: number;
  clanId: string;
  name: string;
  tag: string;
  emblemId: ClanEmblemId;
  memberCount: number;
  rating: number;
  wins: number;
  losses: number;
  winRatePct: number;
}

export function getPlacementMatchesPlayed(profile: Pick<PersistentPlayerProfile, 'rankedWins' | 'rankedLosses' | 'rankedDraws'>): number {
  return (profile.rankedWins || 0) + (profile.rankedLosses || 0) + (profile.rankedDraws || 0);
}

export function isInPlacement(profile: Pick<PersistentPlayerProfile, 'rankedWins' | 'rankedLosses' | 'rankedDraws'>): boolean {
  return getPlacementMatchesPlayed(profile) < PLACEMENT_MATCHES_REQUIRED;
}

export function getPlacementProgress(profile: Pick<PersistentPlayerProfile, 'rankedWins' | 'rankedLosses' | 'rankedDraws'>): {
  completed: number;
  required: number;
  inPlacement: boolean;
} {
  const completed = Math.min(PLACEMENT_MATCHES_REQUIRED, getPlacementMatchesPlayed(profile));
  return {
    completed,
    required: PLACEMENT_MATCHES_REQUIRED,
    inPlacement: completed < PLACEMENT_MATCHES_REQUIRED,
  };
}

/**
 * Pure rating-proximity matchmaking selector.
 * Expands acceptable MMR gap over queue wait time so low-population servers still pair safely.
 */
export function findBestRankedPair(
  candidates: Array<{ playerId: string; mmr: number; waitSeconds: number; blockedWith?: Set<string> }>,
): [number, number] | null {
  if (candidates.length < 2) return null;
  let bestPair: [number, number] | null = null;
  let bestDiff = Number.POSITIVE_INFINITY;

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (a.blockedWith?.has(b.playerId) || b.blockedWith?.has(a.playerId)) {
        continue;
      }
      const maxWait = Math.max(a.waitSeconds, b.waitSeconds);
      const allowedGap = Math.min(800, 150 + maxWait * 15);
      const diff = Math.abs(a.mmr - b.mmr);
      if (diff <= allowedGap && diff < bestDiff) {
        bestDiff = diff;
        bestPair = [i, j];
      }
    }
  }
  return bestPair;
}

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
  const kFactor =
    playerMatchesPlayed < PLACEMENT_MATCHES_REQUIRED
      ? 48
      : playerMatchesPlayed < 15
        ? 36
        : playerMatchesPlayed < 30
          ? 28
          : 22;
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
  // Update 1.3 optional backward-compatible fields
  selectedTitleId?: string;
  selectedFrameId?: string;
  selectedPoseId?: string;
  selectedEmoteId?: string;
  selectedColorVariantId?: string;
  clanId?: string | null;
  clanTag?: string | null;
  tournamentsWon?: number;
  bossRecords?: Record<string, BossPlayerRecord>;
  seasonXp?: number;
  seasonalProgress?: Record<string, number>;
  claimedSeasonRewardIds?: string[];
  seasonHistory?: SeasonHistoryRecord[];
}

/**
 * Sanitized profile exposed on public REST routes — strips private lists (friends, blocked accounts).
 */
export interface PublicProfileDTO {
  accountId: string;
  displayName: string;
  schoolAffiliation: string | null;
  preferredElement: ElementId;
  mmr: number;
  seasonMmr: number;
  peakMmr: number;
  seasonId: string;
  tierLabel: string;
  level: number;
  rankedWins: number;
  rankedLosses: number;
  rankedDraws: number;
  casualWins: number;
  casualLosses: number;
  casualDraws: number;
  maxCombo: number;
  unlockedAchievements: string[];
  elementStats: Record<ElementId, ElementStatsRecord>;
  selectedTitleId: string;
  selectedFrameId: string;
  selectedPoseId: string;
  clanTag: string | null;
  tournamentsWon: number;
  bossKills: number;
  placementCompleted: number;
  placementRequired: number;
}

export function toPublicProfileDTO(p: PersistentPlayerProfile): PublicProfileDTO {
  const bossKills = Object.values(p.bossRecords ?? {}).reduce((sum, r) => sum + (r.kills || 0), 0);
  const placement = getPlacementProgress(p);
  return {
    accountId: p.accountId,
    displayName: p.displayName,
    schoolAffiliation: p.schoolAffiliation,
    preferredElement: p.preferredElement,
    mmr: p.mmr,
    seasonMmr: p.seasonMmr,
    peakMmr: p.peakMmr,
    seasonId: p.seasonId,
    tierLabel: getRankForMmr(p.mmr).label,
    level: getAccountLevelFromXp(p.accountXp).level,
    rankedWins: p.rankedWins,
    rankedLosses: p.rankedLosses,
    rankedDraws: p.rankedDraws,
    casualWins: p.casualWins,
    casualLosses: p.casualLosses,
    casualDraws: p.casualDraws,
    maxCombo: p.maxCombo,
    unlockedAchievements: [...p.unlockedAchievements],
    elementStats: p.elementStats,
    selectedTitleId: p.selectedTitleId ?? 'title_initiate',
    selectedFrameId: p.selectedFrameId ?? 'frame_default',
    selectedPoseId: p.selectedPoseId ?? 'pose_guardian',
    clanTag: p.clanTag ?? null,
    tournamentsWon: p.tournamentsWon ?? 0,
    bossKills,
    placementCompleted: placement.completed,
    placementRequired: placement.required,
  };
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
  clanTag?: string | null;
  selectedTitleId?: string;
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
  status: 'pending' | 'ready' | 'in_match' | 'completed';
  activeMatchId?: string | null;
}

export interface SchoolTournament {
  id: string;
  name: string;
  schoolTag: string;
  arenaId: MultiplayerArenaId;
  maxParticipants: 4 | 8;
  status: 'registration' | 'in_progress' | 'completed';
  creatorAccountId?: string;
  scheduledAt?: string | null;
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
    cosmeticRewardLabel: 'Frame: Silver Glint',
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
    cosmeticRewardLabel: 'Title: Flow Weaver & Victory Pose',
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
  {
    id: 'boss_colossus_slayer',
    title: 'Colossus Breaker',
    description: 'Defeat the Obsidian Colossus in PvE Boss Mode.',
    cosmeticRewardLabel: 'Title: Colossus Breaker & Obsidian Frame',
    evaluate: (p) => (p.bossRecords?.obsidian_colossus?.kills ?? 0) >= 1,
  },
  {
    id: 'boss_tempest_slayer',
    title: 'Tempest Breaker',
    description: 'Defeat the Tempest Sovereign in PvE Boss Mode.',
    cosmeticRewardLabel: 'Title: Tempest Breaker & Celestial Frame',
    evaluate: (p) => (p.bossRecords?.tempest_sovereign?.kills ?? 0) >= 1,
  },
  {
    id: 'tournament_champion',
    title: 'Bracket Champion',
    description: 'Win a server-validated 1v1 tournament.',
    cosmeticRewardLabel: 'Title: Bracket Champion',
    evaluate: (p) => (p.tournamentsWon ?? 0) >= 1,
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
    selectedTitleId: 'title_initiate',
    selectedFrameId: 'frame_default',
    selectedPoseId: 'pose_guardian',
    selectedEmoteId: 'emote_salute',
    selectedColorVariantId: 'var_default',
    clanId: null,
    clanTag: null,
    tournamentsWon: 0,
    bossRecords: {},
    seasonXp: 0,
    seasonalProgress: {},
    claimedSeasonRewardIds: [],
    seasonHistory: [],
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
      activeMatchId: null,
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
        activeMatchId: null,
      });
    }
    prevRoundCount = nextCount;
    round += 1;
  }
  return slots;
}

