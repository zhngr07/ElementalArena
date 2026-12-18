import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ElementId } from '../src/core/types.ts';
import type { MultiplayerArenaId } from '../shared/ArenaConfigs.ts';
import {
  CURRENT_SEASON_ID,
  DEFAULT_MMR,
  buildSingleEliminationBracket,
  calculateMatchXp,
  calculateMmrDelta,
  createDefaultPlayerProfile,
  evaluateProfileAchievements,
  getAccountLevelFromXp,
  getRankForMmr,
  type LeaderboardEntry,
  type MatchHistoryRecord,
  type PersistentPlayerProfile,
  type PlatformKind,
  type PlayerReportRecord,
  type QueueMode,
  type SchoolAnnouncement,
  type SchoolTournament,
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
 * File-backed server-side competitive & community store.
 * Designed behind a clean repository interface so production multi-instance
 * deployments can swap in PostgreSQL / Firestore without changing protocol or game logic.
 * Contains ZERO fabricated players, scores, or school records.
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
      version: 1,
      seasonId: CURRENT_SEASON_ID,
      profiles: {},
      matchHistory: [],
      processedMatchIds: [],
      announcements: [],
      tournaments: [],
      reports: [],
    };
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedSchema>;
      this.data = {
        version: 1,
        seasonId: typeof parsed.seasonId === 'string' ? parsed.seasonId : CURRENT_SEASON_ID,
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
        matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
        processedMatchIds: Array.isArray(parsed.processedMatchIds) ? parsed.processedMatchIds : [],
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
        tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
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
    return this.data.profiles[accountId] ?? null;
  }

  /**
   * Idempotent server-side match recording: duplicate matchIds are ignored
   * so MMR, XP, and win/loss stats can never be double-counted.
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

  getLeaderboard(options?: { schoolTag?: string | null; limit?: number }): LeaderboardEntry[] {
    const limit = Math.max(1, Math.min(100, options?.limit ?? 50));
    const schoolFilter = options?.schoolTag ? options.schoolTag.trim().toLowerCase() : null;

    const rows = Object.values(this.data.profiles)
      .filter((p) => {
        const played =
          p.rankedWins + p.rankedLosses + p.rankedDraws + p.casualWins + p.casualLosses + p.casualDraws;
        if (played === 0) return false;
        if (schoolFilter) {
          return (p.schoolAffiliation || '').toLowerCase() === schoolFilter;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.mmr !== a.mmr) return b.mmr - a.mmr;
        return b.rankedWins - a.rankedWins;
      })
      .slice(0, limit);

    return rows.map((p, idx) => {
      const wins = p.rankedWins + p.casualWins;
      const losses = p.rankedLosses + p.casualLosses;
      const total = wins + losses;
      const tier = getRankForMmr(p.mmr || DEFAULT_MMR);
      return {
        rank: idx + 1,
        accountId: p.accountId,
        displayName: p.displayName,
        schoolAffiliation: p.schoolAffiliation,
        preferredElement: p.preferredElement,
        mmr: p.mmr,
        tier: tier.id,
        tierLabel: tier.label,
        wins,
        losses,
        winRatePct: total > 0 ? Math.round((wins / total) * 100) : 0,
        level: getAccountLevelFromXp(p.accountXp).level,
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
  }): SchoolTournament {
    const t: SchoolTournament = {
      id: `trn_${crypto.randomUUID().slice(0, 8)}`,
      name: args.name.trim().slice(0, 48),
      schoolTag: args.schoolTag.trim().slice(0, 32) || 'OQU School',
      arenaId: args.arenaId,
      maxParticipants: args.maxParticipants,
      status: 'registration',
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

  startTournament(tournamentId: string): { ok: boolean; error?: string; tournament?: SchoolTournament } {
    const t = this.data.tournaments.find((item) => item.id === tournamentId);
    if (!t) return { ok: false, error: 'Tournament not found.' };
    if (t.status !== 'registration') return { ok: false, error: 'Tournament already started.' };
    if (t.participants.length < 2) return { ok: false, error: 'Need at least 2 participants to start.' };
    t.status = 'in_progress';
    t.startedAt = new Date().toISOString();
    t.bracket = buildSingleEliminationBracket(t.participants, t.maxParticipants);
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
