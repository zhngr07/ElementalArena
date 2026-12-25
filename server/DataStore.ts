import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ElementId } from '../src/core/types.ts';
import type { MultiplayerArenaId } from '../shared/ArenaConfigs.ts';
import { BOSS_REGISTRY, type BossId } from '../shared/bosses.ts';
import {
  COLOR_VARIATIONS,
  HUB_EMOTES,
  PLAYER_TITLES,
  PROFILE_FRAMES,
  VICTORY_POSES,
  isOptionUnlocked,
} from '../shared/cosmetics.ts';
import {
  CURRENT_SEASON_ID,
  DEFAULT_MMR,
  SEASONAL_CHALLENGES,
  SEASON_CONFIG,
  SEASON_REWARDS,
  buildSingleEliminationBracket,
  calculateMatchXp,
  calculateMmrDelta,
  createDefaultPlayerProfile,
  evaluateProfileAchievements,
  getAccountLevelFromXp,
  getRankForMmr,
  toPublicProfileDTO,
  type ClanEmblemId,
  type ClanInvitation,
  type ClanLeaderboardEntry,
  type ClanRecord,
  type LeaderboardEntry,
  type MatchHistoryRecord,
  type PersistentPlayerProfile,
  type PlatformKind,
  type PlayerReportRecord,
  type PublicProfileDTO,
  type QueueMode,
  type SchoolAnnouncement,
  type SchoolTournament,
  type SeasonConfig,
  type SeasonHistoryRecord,
} from '../shared/competitive.ts';

interface PersistedSchema {
  version: number;
  seasonId: string;
  profiles: Record<string, PersistentPlayerProfile>;
  matchHistory: MatchHistoryRecord[];
  processedMatchIds: string[];
  announcements: SchoolAnnouncement[];
  tournaments: SchoolTournament[];
  reports: PlayerReportRecord[];
  // Update 1.3 v2 collections (backward compatible)
  clans: ClanRecord[];
  clanInvites: ClanInvitation[];
  seasonHistory: SeasonHistoryRecord[];
}

export interface RecordOnlineMatchInput {
  matchId: string;
  queueMode: QueueMode | 'private';
  arenaId: MultiplayerArenaId;
  durationSeconds: number;
  reason: 'ko' | 'timeout' | 'forfeit' | 'disconnect_timeout';
  winnerAccountId: string | null;
  loserAccountId: string | null;
  players: [
    {
      accountId: string;
      displayName: string;
      element: ElementId;
      damageDealt: number;
      damageTaken: number;
      hitsLanded: number;
      abilitiesCast: number;
      perfectBlocks: number;
      perfectDodges: number;
      maxCombo: number;
    },
    {
      accountId: string;
      displayName: string;
      element: ElementId;
      damageDealt: number;
      damageTaken: number;
      hitsLanded: number;
      abilitiesCast: number;
      perfectBlocks: number;
      perfectDodges: number;
      maxCombo: number;
    },
  ];
}

export interface RecordedMatchReward {
  accountId: string;
  mmrBefore: number;
  mmrAfter: number;
  mmrDelta: number;
  tierLabel: string;
  xpEarned: number;
  newLevel: number;
  newlyUnlockedAchievements: string[];
}

const DEFAULT_STORE_PATH = path.resolve(process.cwd(), '.data', 'elemental_arena_store.json');

/**
 * File-backed server-side competitive & community store (Schema v2).
 *
 * Production DB migration architecture:
 * Keep this repository interface and replace disk persistence with PostgreSQL/Cloud SQL
 * (tables: profiles, match_history, processed_matches, tournaments, tournament_slots,
 * clans, clan_members, clan_invites, announcements, reports, season_history) or Firestore.
 *
 * Contains ZERO fabricated players, clans, scores, or school records.
 */
export class CompetitiveDataStore {
  private filePath: string;
  private persistEnabled: boolean;
  private data: PersistedSchema;

  constructor(options?: { filePath?: string; persistEnabled?: boolean }) {
    this.filePath = options?.filePath ?? DEFAULT_STORE_PATH;
    this.persistEnabled = options?.persistEnabled ?? true;
    this.data = this.createEmptySchema();
    if (this.persistEnabled) {
      this.loadFromDisk();
    }
  }

  private createEmptySchema(): PersistedSchema {
    return {
      version: 2,
      seasonId: CURRENT_SEASON_ID,
      profiles: {},
      matchHistory: [],
      processedMatchIds: [],
      announcements: [],
      tournaments: [],
      reports: [],
      clans: [],
      clanInvites: [],
      seasonHistory: [],
    };
  }

  private hydrateProfile(p: PersistentPlayerProfile): PersistentPlayerProfile {
    if (!p.selectedTitleId) p.selectedTitleId = 'title_initiate';
    if (!p.selectedFrameId) p.selectedFrameId = 'frame_default';
    if (!p.selectedPoseId) p.selectedPoseId = 'pose_guardian';
    if (!p.selectedEmoteId) p.selectedEmoteId = 'emote_salute';
    if (!p.selectedColorVariantId) p.selectedColorVariantId = 'var_default';
    if (p.clanId === undefined) p.clanId = null;
    if (p.clanTag === undefined) p.clanTag = null;
    if (p.tournamentsWon === undefined) p.tournamentsWon = 0;
    if (!p.bossRecords) p.bossRecords = {};
    if (p.seasonXp === undefined) p.seasonXp = 0;
    if (!p.seasonalProgress) p.seasonalProgress = {};
    if (!p.claimedSeasonRewardIds) p.claimedSeasonRewardIds = [];
    if (!p.seasonHistory) p.seasonHistory = [];
    return p;
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedSchema>;
      const rawProfiles =
        parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {};
      const profiles: Record<string, PersistentPlayerProfile> = {};
      for (const [key, val] of Object.entries(rawProfiles)) {
        if (val && typeof val === 'object') {
          profiles[key] = this.hydrateProfile(val as PersistentPlayerProfile);
        }
      }
      // v1 -> v2 upgrade strictly preserves all existing profiles, MMR, history, and tournaments
      this.data = {
        version: 2,
        seasonId: typeof parsed.seasonId === 'string' ? parsed.seasonId : CURRENT_SEASON_ID,
        profiles,
        matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
        processedMatchIds: Array.isArray(parsed.processedMatchIds) ? parsed.processedMatchIds : [],
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
        tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        clans: Array.isArray(parsed.clans) ? parsed.clans : [],
        clanInvites: Array.isArray(parsed.clanInvites) ? parsed.clanInvites : [],
        seasonHistory: Array.isArray(parsed.seasonHistory) ? parsed.seasonHistory : [],
      };
    } catch {
      this.data = this.createEmptySchema();
    }
  }

  private saveToDisk(): void {
    if (!this.persistEnabled) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Non-fatal in read-only containers; state remains in memory
    }
  }

  ensureProfile(args: {
    accountId?: string;
    displayName: string;
    preferredElement: ElementId;
    platform?: PlatformKind;
    schoolAffiliation?: string | null;
  }): PersistentPlayerProfile {
    const cleanId =
      args.accountId && /^[a-zA-Z0-9_-]{6,48}$/.test(args.accountId)
        ? args.accountId
        : `acc_${crypto.randomUUID().slice(0, 14)}`;
    const now = new Date().toISOString();
    const existing = this.data.profiles[cleanId];
    if (existing) {
      this.hydrateProfile(existing);
      existing.displayName = args.displayName;
      existing.preferredElement = args.preferredElement;
      if (args.platform) existing.platform = args.platform;
      if (args.schoolAffiliation !== undefined) {
        existing.schoolAffiliation = args.schoolAffiliation;
      }
      existing.lastSeenAt = now;
      this.saveToDisk();
      return existing;
    }

    const profile = createDefaultPlayerProfile(
      cleanId,
      args.displayName,
      args.preferredElement,
      args.platform ?? 'desktop',
      args.schoolAffiliation ?? null,
    );
    this.data.profiles[cleanId] = profile;
    this.saveToDisk();
    return profile;
  }

  getProfile(accountId: string): PersistentPlayerProfile | null {
    const p = this.data.profiles[accountId];
    return p ? this.hydrateProfile(p) : null;
  }

  getPublicProfile(accountId: string): PublicProfileDTO | null {
    const p = this.getProfile(accountId);
    return p ? toPublicProfileDTO(p) : null;
  }

  getSchemaVersion(): number {
    return this.data.version;
  }

  updateCosmeticLoadout(
    accountId: string,
    patch: {
      selectedTitleId?: string;
      selectedFrameId?: string;
      selectedPoseId?: string;
      selectedEmoteId?: string;
      selectedColorVariantId?: string;
    },
  ): { ok: boolean; error?: string; profile?: PersistentPlayerProfile } {
    const profile = this.getProfile(accountId);
    if (!profile) return { ok: false, error: 'Profile not found.' };

    const achievements = profile.unlockedAchievements ?? [];
    const claimedRewards = profile.claimedSeasonRewardIds ?? [];

    const checkAndApply = <T extends { id: string; freeDefault?: boolean; requiredAchievementId?: string; requiredSeasonRewardId?: string; label: string; description: string; accentHex: string }>(
      id: string | undefined,
      catalog: T[],
      apply: (validId: string) => void,
    ): string | null => {
      if (id === undefined) return null;
      const opt = catalog.find((o) => o.id === id);
      if (!opt) return 'Selected cosmetic option does not exist.';
      if (!isOptionUnlocked(opt, achievements, claimedRewards)) {
        return `"${opt.label}" is still locked.`;
      }
      apply(opt.id);
      return null;
    };

    const err =
      checkAndApply(patch.selectedTitleId, PLAYER_TITLES, (id) => {
        profile.selectedTitleId = id;
      }) ||
      checkAndApply(patch.selectedFrameId, PROFILE_FRAMES, (id) => {
        profile.selectedFrameId = id;
      }) ||
      checkAndApply(patch.selectedPoseId, VICTORY_POSES, (id) => {
        profile.selectedPoseId = id;
      }) ||
      checkAndApply(patch.selectedEmoteId, HUB_EMOTES, (id) => {
        profile.selectedEmoteId = id;
      }) ||
      checkAndApply(patch.selectedColorVariantId, COLOR_VARIATIONS, (id) => {
        profile.selectedColorVariantId = id;
      });

    if (err) return { ok: false, error: err };
    profile.lastSeenAt = new Date().toISOString();
    this.saveToDisk();
    return { ok: true, profile };
  }

  private advanceSeasonalChallenge(
    profile: PersistentPlayerProfile,
    metric: (typeof SEASONAL_CHALLENGES)[number]['metric'],
    delta: number,
  ): void {
    if (!profile.seasonalProgress) profile.seasonalProgress = {};
    if (profile.seasonXp === undefined) profile.seasonXp = 0;

    for (const def of SEASONAL_CHALLENGES) {
      if (def.metric !== metric) continue;
      const prev = profile.seasonalProgress[def.id] ?? 0;
      if (prev >= def.target) continue;
      const next = Math.min(def.target, prev + delta);
      profile.seasonalProgress[def.id] = next;
      if (next >= def.target) {
        profile.seasonXp += def.seasonXpReward;
      }
    }
  }

  getSeasonConfig(): SeasonConfig {
    return SEASON_CONFIG;
  }

  getSeasonStateForAccount(accountId: string): {
    season: SeasonConfig;
    seasonXp: number;
    progress: Record<string, number>;
    claimedRewardIds: string[];
  } {
    const profile = this.getProfile(accountId);
    return {
      season: SEASON_CONFIG,
      seasonXp: profile?.seasonXp ?? 0,
      progress: { ...(profile?.seasonalProgress ?? {}) },
      claimedRewardIds: [...(profile?.claimedSeasonRewardIds ?? [])],
    };
  }

  claimSeasonReward(
    accountId: string,
    rewardId: string,
  ): { ok: boolean; error?: string; profile?: PersistentPlayerProfile } {
    const profile = this.getProfile(accountId);
    if (!profile) return { ok: false, error: 'Profile not found.' };
    const reward = SEASON_REWARDS.find((r) => r.id === rewardId);
    if (!reward) return { ok: false, error: 'Season reward not found.' };
    if (!profile.claimedSeasonRewardIds) profile.claimedSeasonRewardIds = [];
    if (profile.claimedSeasonRewardIds.includes(rewardId)) {
      return { ok: false, error: 'Reward already claimed.' };
    }
    if ((profile.seasonXp ?? 0) < reward.requiredSeasonXp) {
      return { ok: false, error: `Requires ${reward.requiredSeasonXp} Season XP.` };
    }
    profile.claimedSeasonRewardIds.push(rewardId);
    this.saveToDisk();
    return { ok: true, profile };
  }

  /**
   * Idempotent server-side match recording: duplicate matchIds are ignored
   * so MMR, XP, clan stats, and win/loss records can never be double-counted.
   */
  recordMatchResult(input: RecordOnlineMatchInput): {
    recorded: boolean;
    rewards: Record<string, RecordedMatchReward>;
  } {
    if (this.data.processedMatchIds.includes(input.matchId)) {
      return { recorded: false, rewards: {} };
    }

    const p0 = this.ensureProfile({
      accountId: input.players[0].accountId,
      displayName: input.players[0].displayName,
      preferredElement: input.players[0].element,
    });
    const p1 = this.ensureProfile({
      accountId: input.players[1].accountId,
      displayName: input.players[1].displayName,
      preferredElement: input.players[1].element,
    });

    const isDraw = input.winnerAccountId === null;
    const p0Won = input.winnerAccountId === p0.accountId;
    const p1Won = input.winnerAccountId === p1.accountId;
    const isRanked = input.queueMode === 'ranked';

    const p0Matches = p0.rankedWins + p0.rankedLosses + p0.rankedDraws;
    const p1Matches = p1.rankedWins + p1.rankedLosses + p1.rankedDraws;

    const p0MmrBefore = p0.mmr;
    const p1MmrBefore = p1.mmr;

    const p0Delta = isRanked
      ? calculateMmrDelta(p0MmrBefore, p1MmrBefore, isDraw ? 'draw' : p0Won ? 'win' : 'loss', p0Matches)
      : 0;
    const p1Delta = isRanked
      ? calculateMmrDelta(p1MmrBefore, p0MmrBefore, isDraw ? 'draw' : p1Won ? 'win' : 'loss', p1Matches)
      : 0;

    const rewards: Record<string, RecordedMatchReward> = {};
    const participants: MatchHistoryRecord['participants'] = [];

    const applySide = (
      profile: PersistentPlayerProfile,
      stats: RecordOnlineMatchInput['players'][number],
      won: boolean,
      mmrBefore: number,
      mmrDelta: number,
    ) => {
      if (isRanked) {
        profile.mmr = Math.max(100, mmrBefore + mmrDelta);
        profile.seasonMmr = profile.mmr;
        profile.peakMmr = Math.max(profile.peakMmr, profile.mmr);
        if (isDraw) profile.rankedDraws += 1;
        else if (won) profile.rankedWins += 1;
        else profile.rankedLosses += 1;
      } else {
        if (isDraw) profile.casualDraws += 1;
        else if (won) profile.casualWins += 1;
        else profile.casualLosses += 1;
      }

      const elRec = profile.elementStats[stats.element];
      elRec.matches += 1;
      if (isDraw) elRec.draws += 1;
      else if (won) elRec.wins += 1;
      else elRec.losses += 1;
      elRec.damageDealt += Math.round(stats.damageDealt);
      elRec.abilitiesCast += stats.abilitiesCast;

      profile.totalDamageDealt += Math.round(stats.damageDealt);
      profile.totalDamageTaken += Math.round(stats.damageTaken);
      profile.totalHitsLanded += stats.hitsLanded;
      profile.totalAbilitiesCast += stats.abilitiesCast;
      profile.totalPerfectBlocks += stats.perfectBlocks;
      profile.totalPerfectDodges += stats.perfectDodges;
      profile.maxCombo = Math.max(profile.maxCombo, stats.maxCombo);

      const xpEarned = calculateMatchXp({
        won,
        isDraw,
        queueMode: isRanked ? 'ranked' : 'casual',
        damageDealt: stats.damageDealt,
        hitsLanded: stats.hitsLanded,
        abilitiesCast: stats.abilitiesCast,
        perfectBlocks: stats.perfectBlocks,
        perfectDodges: stats.perfectDodges,
      });
      profile.accountXp += xpEarned;

      // Advance seasonal challenges & passive season XP
      profile.seasonXp = (profile.seasonXp ?? 0) + (won ? 40 : 20);
      this.advanceSeasonalChallenge(profile, 'matches_played', 1);
      if (isRanked) this.advanceSeasonalChallenge(profile, 'ranked_matches', 1);
      if (won) this.advanceSeasonalChallenge(profile, 'wins', 1);
      this.advanceSeasonalChallenge(profile, 'abilities_cast', stats.abilitiesCast);
      this.advanceSeasonalChallenge(profile, 'damage_dealt', Math.round(stats.damageDealt));

      // Update clan stats if member
      if (profile.clanId) {
        const clan = this.data.clans.find((c) => c.id === profile.clanId);
        if (clan) {
          clan.totalMatches += 1;
          if (!isDraw) {
            if (won) {
              clan.totalWins += 1;
              clan.rating += isRanked ? 18 : 8;
            } else {
              clan.totalLosses += 1;
              clan.rating = Math.max(100, clan.rating - (isRanked ? 10 : 4));
            }
          }
          const m = clan.members.find((mem) => mem.accountId === profile.accountId);
          if (m) {
            m.mmr = profile.mmr;
            m.level = getAccountLevelFromXp(profile.accountXp).level;
            m.element = profile.preferredElement;
            m.displayName = profile.displayName;
          }
        }
      }

      const unlocked = evaluateProfileAchievements(profile);
      profile.unlockedAchievements.push(...unlocked);
      profile.lastSeenAt = new Date().toISOString();

      const tier = getRankForMmr(profile.mmr);
      const lvlInfo = getAccountLevelFromXp(profile.accountXp);

      rewards[profile.accountId] = {
        accountId: profile.accountId,
        mmrBefore,
        mmrAfter: profile.mmr,
        mmrDelta,
        tierLabel: tier.label,
        xpEarned,
        newLevel: lvlInfo.level,
        newlyUnlockedAchievements: unlocked,
      };

      participants.push({
        accountId: profile.accountId,
        displayName: stats.displayName,
        element: stats.element,
        mmrBefore,
        mmrAfter: profile.mmr,
        mmrDelta,
        xpEarned,
        damageDealt: Math.round(stats.damageDealt),
        damageTaken: Math.round(stats.damageTaken),
        hitsLanded: stats.hitsLanded,
        abilitiesCast: stats.abilitiesCast,
        maxCombo: stats.maxCombo,
      });
    };

    applySide(p0, input.players[0], p0Won, p0MmrBefore, p0Delta);
    applySide(p1, input.players[1], p1Won, p1MmrBefore, p1Delta);

    const record: MatchHistoryRecord = {
      matchId: input.matchId,
      seasonId: this.data.seasonId,
      queueMode: input.queueMode,
      arenaId: input.arenaId,
      playedAt: new Date().toISOString(),
      durationSeconds: input.durationSeconds,
      reason: input.reason,
      winnerAccountId: input.winnerAccountId,
      loserAccountId: input.loserAccountId,
      participants,
    };

    this.data.processedMatchIds.push(input.matchId);
    if (this.data.processedMatchIds.length > 500) {
      this.data.processedMatchIds.shift();
    }
    this.data.matchHistory.unshift(record);
    if (this.data.matchHistory.length > 200) {
      this.data.matchHistory.length = 200;
    }

    this.saveToDisk();
    return { recorded: true, rewards };
  }

  recordBossResult(args: {
    accountId: string;
    bossId: BossId;
    victory: boolean;
    durationSeconds: number;
  }): {
    ok: boolean;
    error?: string;
    xpEarned: number;
    elmBonus: number;
    newlyUnlockedAchievements: string[];
    newLevel: number;
    profile?: PersistentPlayerProfile;
  } {
    const profile = this.getProfile(args.accountId);
    const boss = BOSS_REGISTRY[args.bossId];
    if (!profile || !boss) {
      return { ok: false, error: 'Invalid boss or profile.', xpEarned: 0, elmBonus: 0, newlyUnlockedAchievements: [], newLevel: 1 };
    }
    if (!profile.bossRecords) profile.bossRecords = {};
    const prev = profile.bossRecords[args.bossId] ?? {
      bossId: args.bossId,
      kills: 0,
      attempts: 0,
      bestTimeSec: null,
      lastKilledAt: null,
    };
    prev.attempts += 1;

    let xpEarned = 35;
    let elmBonus = 0;
    if (args.victory) {
      prev.kills += 1;
      prev.lastKilledAt = new Date().toISOString();
      const clampedDur = Math.max(boss.minVictoryDurationSec, Math.round(args.durationSeconds));
      prev.bestTimeSec = prev.bestTimeSec === null ? clampedDur : Math.min(prev.bestTimeSec, clampedDur);
      xpEarned = boss.rewards.xp;
      elmBonus = boss.rewards.elmBonus;
      profile.seasonXp = (profile.seasonXp ?? 0) + 90;
      this.advanceSeasonalChallenge(profile, 'boss_kills', 1);
    } else {
      profile.seasonXp = (profile.seasonXp ?? 0) + 15;
    }
    profile.bossRecords[args.bossId] = prev;
    profile.accountXp += xpEarned;
    const unlocked = evaluateProfileAchievements(profile);
    profile.unlockedAchievements.push(...unlocked);
    profile.lastSeenAt = new Date().toISOString();
    this.saveToDisk();

    return {
      ok: true,
      xpEarned,
      elmBonus,
      newlyUnlockedAchievements: unlocked,
      newLevel: getAccountLevelFromXp(profile.accountXp).level,
      profile,
    };
  }

  getLeaderboard(options?: { schoolTag?: string | null; seasonalOnly?: boolean; limit?: number }): LeaderboardEntry[] {
    const limit = Math.max(1, Math.min(100, options?.limit ?? 50));
    const schoolFilter = options?.schoolTag ? options.schoolTag.trim().toLowerCase() : null;

    const rows = Object.values(this.data.profiles)
      .filter((p) => {
        const played =
          p.rankedWins + p.rankedLosses + p.rankedDraws + p.casualWins + p.casualLosses + p.casualDraws;
        if (played === 0) return false;
        if (options?.seasonalOnly && p.seasonId !== this.data.seasonId) return false;
        if (schoolFilter) {
          return (p.schoolAffiliation || '').toLowerCase() === schoolFilter;
        }
        return true;
      })
      .sort((a, b) => {
        const aMmr = options?.seasonalOnly ? a.seasonMmr : a.mmr;
        const bMmr = options?.seasonalOnly ? b.seasonMmr : b.mmr;
        if (bMmr !== aMmr) return bMmr - aMmr;
        return b.rankedWins - a.rankedWins;
      })
      .slice(0, limit);

    return rows.map((p, idx) => {
      const wins = p.rankedWins + p.casualWins;
      const losses = p.rankedLosses + p.casualLosses;
      const total = wins + losses;
      const score = options?.seasonalOnly ? p.seasonMmr : p.mmr;
      const tier = getRankForMmr(score || DEFAULT_MMR);
      return {
        rank: idx + 1,
        accountId: p.accountId,
        displayName: p.displayName,
        schoolAffiliation: p.schoolAffiliation,
        preferredElement: p.preferredElement,
        mmr: score,
        tier: tier.id,
        tierLabel: tier.label,
        wins,
        losses,
        winRatePct: total > 0 ? Math.round((wins / total) * 100) : 0,
        level: getAccountLevelFromXp(p.accountXp).level,
        clanTag: p.clanTag ?? null,
        selectedTitleId: p.selectedTitleId ?? 'title_initiate',
      };
    });
  }

  getMatchHistoryForAccount(accountId: string, limit = 25): MatchHistoryRecord[] {
    return this.data.matchHistory
      .filter((m) => m.participants.some((p) => p.accountId === accountId))
      .slice(0, limit);
  }

  addFriend(accountId: string, friendAccountId: string): boolean {
    const profile = this.data.profiles[accountId];
    if (!profile || accountId === friendAccountId) return false;
    if (!this.data.profiles[friendAccountId]) return false;
    if (!profile.friendIds.includes(friendAccountId)) {
      profile.friendIds.push(friendAccountId);
      this.saveToDisk();
    }
    return true;
  }

  removeFriend(accountId: string, friendAccountId: string): void {
    const profile = this.data.profiles[accountId];
    if (!profile) return;
    profile.friendIds = profile.friendIds.filter((id) => id !== friendAccountId);
    this.saveToDisk();
  }

  blockPlayer(accountId: string, blockedId: string): boolean {
    const profile = this.data.profiles[accountId];
    if (!profile || accountId === blockedId) return false;
    if (!profile.blockedAccountIds.includes(blockedId)) {
      profile.blockedAccountIds.push(blockedId);
      profile.friendIds = profile.friendIds.filter((id) => id !== blockedId);
      this.saveToDisk();
    }
    return true;
  }

  unblockPlayer(accountId: string, blockedId: string): void {
    const profile = this.data.profiles[accountId];
    if (!profile) return;
    profile.blockedAccountIds = profile.blockedAccountIds.filter((id) => id !== blockedId);
    this.saveToDisk();
  }

  // ==================== CLANS & GUILDS ====================

  getClans(): ClanRecord[] {
    return [...this.data.clans];
  }

  getClanForAccount(accountId: string): ClanRecord | null {
    const p = this.getProfile(accountId);
    if (!p?.clanId) return null;
    return this.data.clans.find((c) => c.id === p.clanId) ?? null;
  }

  getPendingInvitesForAccount(accountId: string): ClanInvitation[] {
    return this.data.clanInvites.filter(
      (inv) => inv.inviteeAccountId === accountId && inv.status === 'pending',
    );
  }

  getClanLeaderboard(): ClanLeaderboardEntry[] {
    return [...this.data.clans]
      .sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.totalWins - a.totalWins;
      })
      .slice(0, 50)
      .map((c, idx) => {
        const total = c.totalWins + c.totalLosses;
        return {
          rank: idx + 1,
          clanId: c.id,
          name: c.name,
          tag: c.tag,
          emblemId: c.emblemId,
          memberCount: c.members.length,
          rating: c.rating,
          wins: c.totalWins,
          losses: c.totalLosses,
          winRatePct: total > 0 ? Math.round((c.totalWins / total) * 100) : 0,
        };
      });
  }

  createClan(args: {
    leaderAccountId: string;
    name: string;
    tag: string;
    emblemId: ClanEmblemId;
    description: string;
  }): { ok: boolean; error?: string; clan?: ClanRecord } {
    const leader = this.getProfile(args.leaderAccountId);
    if (!leader) return { ok: false, error: 'Profile not found.' };
    if (leader.clanId) return { ok: false, error: 'Leave your current clan first.' };

    const cleanName = args.name.replace(/[<>]/g, '').trim().slice(0, 28);
    const cleanTag = args.tag.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 5);
    if (cleanName.length < 3) return { ok: false, error: 'Clan name must be at least 3 characters.' };
    if (cleanTag.length < 2) return { ok: false, error: 'Clan tag must be 2–5 alphanumeric characters.' };

    if (this.data.clans.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, error: 'A clan with that name already exists.' };
    }
    if (this.data.clans.some((c) => c.tag === cleanTag)) {
      return { ok: false, error: 'That clan tag is already taken.' };
    }

    const clan: ClanRecord = {
      id: `cln_${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      tag: cleanTag,
      emblemId: args.emblemId,
      description: args.description.replace(/[<>]/g, '').trim().slice(0, 140),
      leaderAccountId: leader.accountId,
      members: [
        {
          accountId: leader.accountId,
          displayName: leader.displayName,
          element: leader.preferredElement,
          role: 'leader',
          mmr: leader.mmr,
          level: getAccountLevelFromXp(leader.accountXp).level,
          joinedAt: new Date().toISOString(),
        },
      ],
      totalWins: 0,
      totalLosses: 0,
      totalMatches: 0,
      rating: 1000,
      createdAt: new Date().toISOString(),
    };

    this.data.clans.unshift(clan);
    leader.clanId = clan.id;
    leader.clanTag = clan.tag;
    this.saveToDisk();
    return { ok: true, clan };
  }

  inviteToClan(args: {
    inviterAccountId: string;
    inviteeAccountId: string;
  }): { ok: boolean; error?: string; invite?: ClanInvitation } {
    const inviter = this.getProfile(args.inviterAccountId);
    const invitee = this.getProfile(args.inviteeAccountId);
    if (!inviter?.clanId) return { ok: false, error: 'You are not in a clan.' };
    if (!invitee) return { ok: false, error: 'Target account ID not found.' };
    if (invitee.clanId) return { ok: false, error: 'That player is already in a clan.' };

    const clan = this.data.clans.find((c) => c.id === inviter.clanId);
    if (!clan) return { ok: false, error: 'Clan not found.' };
    const member = clan.members.find((m) => m.accountId === inviter.accountId);
    if (!member || (member.role !== 'leader' && member.role !== 'officer')) {
      return { ok: false, error: 'Only clan leaders or officers can invite members.' };
    }
    if (clan.members.length >= 25) return { ok: false, error: 'Clan member limit reached (25).' };

    const duplicate = this.data.clanInvites.find(
      (i) => i.clanId === clan.id && i.inviteeAccountId === invitee.accountId && i.status === 'pending',
    );
    if (duplicate) return { ok: false, error: 'An invitation is already pending for this player.' };

    const invite: ClanInvitation = {
      id: `inv_${crypto.randomUUID().slice(0, 8)}`,
      clanId: clan.id,
      clanName: clan.name,
      clanTag: clan.tag,
      inviterAccountId: inviter.accountId,
      inviterName: inviter.displayName,
      inviteeAccountId: invitee.accountId,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.data.clanInvites.unshift(invite);
    if (this.data.clanInvites.length > 100) this.data.clanInvites.length = 100;
    this.saveToDisk();
    return { ok: true, invite };
  }

  respondClanInvite(args: {
    accountId: string;
    inviteId: string;
    accept: boolean;
  }): { ok: boolean; error?: string; clan?: ClanRecord | null } {
    const invite = this.data.clanInvites.find((i) => i.id === args.inviteId);
    if (!invite || invite.inviteeAccountId !== args.accountId || invite.status !== 'pending') {
      return { ok: false, error: 'Invitation not found or expired.' };
    }
    const profile = this.getProfile(args.accountId);
    if (!profile) return { ok: false, error: 'Profile not found.' };

    if (!args.accept) {
      invite.status = 'declined';
      this.saveToDisk();
      return { ok: true, clan: null };
    }

    if (profile.clanId) return { ok: false, error: 'Leave your current clan before accepting.' };
    const clan = this.data.clans.find((c) => c.id === invite.clanId);
    if (!clan) return { ok: false, error: 'Clan no longer exists.' };
    if (clan.members.length >= 25) return { ok: false, error: 'Clan is full.' };

    invite.status = 'accepted';
    clan.members.push({
      accountId: profile.accountId,
      displayName: profile.displayName,
      element: profile.preferredElement,
      role: 'member',
      mmr: profile.mmr,
      level: getAccountLevelFromXp(profile.accountXp).level,
      joinedAt: new Date().toISOString(),
    });
    profile.clanId = clan.id;
    profile.clanTag = clan.tag;
    this.saveToDisk();
    return { ok: true, clan };
  }

  leaveClan(accountId: string): { ok: boolean; error?: string } {
    const profile = this.getProfile(accountId);
    if (!profile?.clanId) return { ok: false, error: 'You are not in a clan.' };
    const clanIdx = this.data.clans.findIndex((c) => c.id === profile.clanId);
    if (clanIdx === -1) {
      profile.clanId = null;
      profile.clanTag = null;
      this.saveToDisk();
      return { ok: true };
    }
    const clan = this.data.clans[clanIdx];
    clan.members = clan.members.filter((m) => m.accountId !== accountId);
    profile.clanId = null;
    profile.clanTag = null;

    if (clan.members.length === 0) {
      this.data.clans.splice(clanIdx, 1);
    } else if (clan.leaderAccountId === accountId) {
      clan.members[0].role = 'leader';
      clan.leaderAccountId = clan.members[0].accountId;
    }
    this.saveToDisk();
    return { ok: true };
  }

  kickClanMember(args: {
    requesterAccountId: string;
    memberAccountId: string;
  }): { ok: boolean; error?: string } {
    const requester = this.getProfile(args.requesterAccountId);
    if (!requester?.clanId) return { ok: false, error: 'You are not in a clan.' };
    const clan = this.data.clans.find((c) => c.id === requester.clanId);
    if (!clan) return { ok: false, error: 'Clan not found.' };
    if (clan.leaderAccountId !== requester.accountId) {
      return { ok: false, error: 'Only the clan leader can remove members.' };
    }
    if (args.memberAccountId === requester.accountId) {
      return { ok: false, error: 'Use Leave Clan to exit your own clan.' };
    }
    const targetExists = clan.members.some((m) => m.accountId === args.memberAccountId);
    if (!targetExists) return { ok: false, error: 'Member not found in this clan.' };

    clan.members = clan.members.filter((m) => m.accountId !== args.memberAccountId);
    const targetProfile = this.getProfile(args.memberAccountId);
    if (targetProfile) {
      targetProfile.clanId = null;
      targetProfile.clanTag = null;
    }
    this.saveToDisk();
    return { ok: true };
  }

  // ==================== ANNOUNCEMENTS & TOURNAMENTS ====================

  getAnnouncements(): SchoolAnnouncement[] {
    return [...this.data.announcements];
  }

  createAnnouncement(args: {
    title: string;
    body: string;
    category: SchoolAnnouncement['category'];
    schoolTag: string;
    authorLabel: string;
  }): SchoolAnnouncement {
    const item: SchoolAnnouncement = {
      id: `ann_${crypto.randomUUID().slice(0, 8)}`,
      title: args.title.trim().slice(0, 80),
      body: args.body.trim().slice(0, 420),
      category: args.category,
      schoolTag: args.schoolTag.trim().slice(0, 32) || 'OQU School',
      createdAt: new Date().toISOString(),
      authorLabel: args.authorLabel.trim().slice(0, 32) || 'Organizer',
    };
    this.data.announcements.unshift(item);
    if (this.data.announcements.length > 50) this.data.announcements.length = 50;
    this.saveToDisk();
    return item;
  }

  getTournaments(): SchoolTournament[] {
    return [...this.data.tournaments];
  }

  createTournament(args: {
    name: string;
    schoolTag: string;
    arenaId: MultiplayerArenaId;
    maxParticipants: 4 | 8;
    creatorAccountId: string;
    creatorDisplayName: string;
    creatorElement: ElementId;
    scheduledAt?: string | null;
  }): SchoolTournament {
    const t: SchoolTournament = {
      id: `trn_${crypto.randomUUID().slice(0, 8)}`,
      name: args.name.trim().slice(0, 48),
      schoolTag: args.schoolTag.trim().slice(0, 32) || 'OQU School',
      arenaId: args.arenaId,
      maxParticipants: args.maxParticipants,
      status: 'registration',
      creatorAccountId: args.creatorAccountId,
      scheduledAt: args.scheduledAt ?? null,
      participants: [
        {
          accountId: args.creatorAccountId,
          displayName: args.creatorDisplayName,
          element: args.creatorElement,
        },
      ],
      bracket: [],
      winnerAccountId: null,
      winnerDisplayName: null,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
    };
    this.data.tournaments.unshift(t);
    if (this.data.tournaments.length > 30) this.data.tournaments.length = 30;
    this.saveToDisk();
    return t;
  }

  joinTournament(args: {
    tournamentId: string;
    accountId: string;
    displayName: string;
    element: ElementId;
  }): { ok: boolean; error?: string; tournament?: SchoolTournament } {
    const t = this.data.tournaments.find((item) => item.id === args.tournamentId);
    if (!t) return { ok: false, error: 'Tournament not found.' };
    if (t.status !== 'registration') return { ok: false, error: 'Tournament registration is closed.' };
    if (t.participants.some((p) => p.accountId === args.accountId)) {
      return { ok: true, tournament: t };
    }
    if (t.participants.length >= t.maxParticipants) {
      return { ok: false, error: 'Tournament is full.' };
    }
    t.participants.push({
      accountId: args.accountId,
      displayName: args.displayName,
      element: args.element,
    });
    if (t.participants.length === t.maxParticipants) {
      t.status = 'in_progress';
      t.startedAt = new Date().toISOString();
      t.bracket = buildSingleEliminationBracket(t.participants, t.maxParticipants);
    }
    this.saveToDisk();
    return { ok: true, tournament: t };
  }

  startTournament(
    tournamentId: string,
    requesterAccountId?: string,
  ): { ok: boolean; error?: string; tournament?: SchoolTournament } {
    const t = this.data.tournaments.find((item) => item.id === tournamentId);
    if (!t) return { ok: false, error: 'Tournament not found.' };
    if (requesterAccountId && t.creatorAccountId && t.creatorAccountId !== requesterAccountId) {
      return { ok: false, error: 'Only the tournament creator can start the bracket.' };
    }
    if (t.status !== 'registration') return { ok: false, error: 'Tournament already started.' };
    if (t.participants.length < 2) return { ok: false, error: 'Need at least 2 participants to start.' };
    t.status = 'in_progress';
    t.startedAt = new Date().toISOString();
    t.bracket = buildSingleEliminationBracket(t.participants, t.maxParticipants);
    this.saveToDisk();
    return { ok: true, tournament: t };
  }

  markTournamentSlotInMatch(
    tournamentId: string,
    slotId: string,
    matchId: string,
  ): { ok: boolean; error?: string; tournament?: SchoolTournament } {
    const t = this.data.tournaments.find((item) => item.id === tournamentId);
    if (!t || t.status !== 'in_progress') return { ok: false, error: 'Active tournament not found.' };
    const slot = t.bracket.find((s) => s.id === slotId);
    if (!slot || slot.status !== 'ready') return { ok: false, error: 'Match slot is not ready.' };
    slot.status = 'in_match';
    slot.activeMatchId = matchId;
    this.saveToDisk();
    return { ok: true, tournament: t };
  }

  reportTournamentWinner(
    tournamentId: string,
    slotId: string,
    winnerAccountId: string,
  ): { ok: boolean; error?: string; tournament?: SchoolTournament } {
    const t = this.data.tournaments.find((item) => item.id === tournamentId);
    if (!t || t.status !== 'in_progress') return { ok: false, error: 'Active tournament not found.' };
    const slot = t.bracket.find((s) => s.id === slotId);
    if (!slot || slot.status === 'completed') return { ok: false, error: 'Match slot unavailable.' };
    if (slot.playerAId !== winnerAccountId && slot.playerBId !== winnerAccountId) {
      return { ok: false, error: 'Winner must belong to this match slot.' };
    }
    slot.winnerId = winnerAccountId;
    slot.winnerName = slot.playerAId === winnerAccountId ? slot.playerAName : slot.playerBName;
    slot.status = 'completed';
    slot.activeMatchId = null;

    const nextRound = slot.round + 1;
    const nextSlotIndex = Math.floor(slot.slotIndex / 2);
    const nextSlot = t.bracket.find((s) => s.round === nextRound && s.slotIndex === nextSlotIndex);
    if (nextSlot) {
      if (slot.slotIndex % 2 === 0) {
        nextSlot.playerAId = slot.winnerId;
        nextSlot.playerAName = slot.winnerName;
      } else {
        nextSlot.playerBId = slot.winnerId;
        nextSlot.playerBName = slot.winnerName;
      }
      if (nextSlot.playerAId && nextSlot.playerBId) {
        nextSlot.status = 'ready';
      }
    } else {
      t.status = 'completed';
      t.winnerAccountId = slot.winnerId;
      t.winnerDisplayName = slot.winnerName;
      t.completedAt = new Date().toISOString();
      const champProfile = this.getProfile(winnerAccountId);
      if (champProfile) {
        champProfile.tournamentsWon = (champProfile.tournamentsWon ?? 0) + 1;
        champProfile.seasonXp = (champProfile.seasonXp ?? 0) + 200;
        const unlocked = evaluateProfileAchievements(champProfile);
        champProfile.unlockedAchievements.push(...unlocked);
      }
    }

    this.saveToDisk();
    return { ok: true, tournament: t };
  }

  createReport(args: {
    reporterAccountId: string;
    reportedAccountId: string;
    reportedDisplayName: string;
    reason: PlayerReportRecord['reason'];
    details: string;
  }): PlayerReportRecord {
    const report: PlayerReportRecord = {
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      reporterAccountId: args.reporterAccountId,
      reportedAccountId: args.reportedAccountId,
      reportedDisplayName: args.reportedDisplayName.trim().slice(0, 24),
      reason: args.reason,
      details: args.details.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };
    this.data.reports.unshift(report);
    if (this.data.reports.length > 200) this.data.reports.length = 200;
    this.saveToDisk();
    return report;
  }

  getReportCount(): number {
    return this.data.reports.length;
  }
}
