import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSingleEliminationBracket,
  calculateMatchXp,
  calculateMmrDelta,
  evaluateProfileAchievements,
  getAccountLevelFromXp,
  getRankForMmr,
  getRankProgressPct,
  type PersistentPlayerProfile,
} from './competitive.ts';
import {
  MULTIPLAYER_ARENA_ORDER,
  MULTIPLAYER_ARENAS,
  normalizeArenaId,
} from './ArenaConfigs.ts';

test('all 5 arenas exist with distinct ambience profiles and legacy alias mapping', () => {
  assert.equal(MULTIPLAYER_ARENA_ORDER.length, 5);
  const ambiences = new Set(
    MULTIPLAYER_ARENA_ORDER.map((id) => MULTIPLAYER_ARENAS[id].palette.ambienceType),
  );
  assert.equal(ambiences.size, 5);
  assert.equal(normalizeArenaId('sanctum_stone'), 'elemental_temple');
  assert.equal(normalizeArenaId('obsidian_foundry'), 'volcanic_domain');
  assert.equal(normalizeArenaId('celestial_spire'), 'frozen_sanctuary');
  assert.equal(normalizeArenaId('unknown_arena'), 'elemental_temple');
});

test('MMR calculation and rank tier progression are symmetric and bounded', () => {
  const winDelta = calculateMmrDelta(1000, 1000, 'win', 5);
  const lossDelta = calculateMmrDelta(1000, 1000, 'loss', 5);
  assert.ok(winDelta > 0);
  assert.ok(lossDelta < 0);
  assert.equal(winDelta, -lossDelta);

  const upsetWin = calculateMmrDelta(900, 1300, 'win', 5);
  const expectedWin = calculateMmrDelta(1300, 900, 'win', 5);
  assert.ok(upsetWin > expectedWin);

  assert.equal(getRankForMmr(800).id, 'bronze');
  assert.equal(getRankForMmr(1050).id, 'silver');
  assert.equal(getRankForMmr(1250).id, 'gold');
  assert.equal(getRankForMmr(1500).id, 'platinum');
  assert.equal(getRankForMmr(1650).id, 'diamond');
  assert.equal(getRankForMmr(1900).id, 'master');
  assert.equal(getRankForMmr(2200).id, 'grandmaster');
  assert.equal(getRankProgressPct(2500), 100);
});

test('XP leveling and achievement evaluation award expected milestones', () => {
  const xpWin = calculateMatchXp({
    won: true,
    isDraw: false,
    queueMode: 'ranked',
    damageDealt: 400,
    hitsLanded: 12,
    abilitiesCast: 6,
    perfectBlocks: 2,
    perfectDodges: 1,
  });
  const xpLoss = calculateMatchXp({
    won: false,
    isDraw: false,
    queueMode: 'ranked',
    damageDealt: 200,
    hitsLanded: 5,
    abilitiesCast: 3,
    perfectBlocks: 0,
    perfectDodges: 0,
  });
  assert.ok(xpWin > xpLoss);

  const lvl = getAccountLevelFromXp(450);
  assert.ok(lvl.level >= 2);
  assert.ok(lvl.xpIntoLevel >= 0);

  const now = new Date().toISOString();
  const profile: PersistentPlayerProfile = {
    accountId: 'acc_test_1',
    displayName: 'TestMage',
    schoolAffiliation: 'OQU School',
    preferredElement: 'fire',
    platform: 'desktop',
    mmr: 1240,
    seasonMmr: 1240,
    peakMmr: 1240,
    seasonId: 'S1-AWAKENING',
    rankedWins: 1,
    rankedLosses: 0,
    rankedDraws: 0,
    casualWins: 0,
    casualLosses: 0,
    casualDraws: 0,
    totalDamageDealt: 1000,
    totalDamageTaken: 320,
    totalHitsLanded: 14,
    totalAbilitiesCast: 25,
    totalPerfectBlocks: 3,
    totalPerfectDodges: 2,
    maxCombo: 5,
    accountXp: 200,
    unlockedAchievements: [],
    unlockedCosmeticIds: [],
    elementStats: {
      fire: { wins: 1, losses: 0, draws: 0, matches: 1, damageDealt: 1000, abilitiesCast: 25 },
      water: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
      earth: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
      air: { wins: 0, losses: 0, draws: 0, matches: 0, damageDealt: 0, abilitiesCast: 0 },
    },
    friendIds: [],
    blockedAccountIds: [],
    lastSeenAt: now,
    createdAt: now,
  };

  const newlyUnlocked = evaluateProfileAchievements(profile);
  assert.ok(newlyUnlocked.includes('first_victory'));
  assert.ok(newlyUnlocked.includes('silver_ascendant'));
  assert.ok(newlyUnlocked.includes('gold_duelist'));
  assert.ok(newlyUnlocked.includes('element_master_combo'));
  assert.ok(newlyUnlocked.includes('guard_breaker'));
  assert.ok(newlyUnlocked.includes('ability_adept'));
});

test('single elimination tournament bracket builder handles 4 participants and byes', () => {
  const matches = buildSingleEliminationBracket(
    [
      { accountId: 'a1', displayName: 'One' },
      { accountId: 'a2', displayName: 'Two' },
      { accountId: 'a3', displayName: 'Three' },
    ],
    4,
  );
  assert.equal(matches.length, 3);
  assert.equal(matches[0].round, 1);
  assert.equal(matches[2].round, 2);
  // Third participant gets a round-1 bye auto-advance
  assert.equal(matches[1].winnerId, 'a3');
});
