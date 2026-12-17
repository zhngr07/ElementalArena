import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATCH_MODE_CONFIGS,
  SELECTABLE_PLAY_MODES,
  getElementForTrialRound,
  getTierForEnduranceRound,
} from './MatchModes';
import {
  createInitialProgressionState,
  isTierUnlocked,
  recordMatchProgression,
} from '../store/ProgressionStore';

test('MatchModes configure Duel, Survival, Challenge, Elemental Trial, Endurance, and Training', () => {
  assert.equal(SELECTABLE_PLAY_MODES.length, 6);
  assert.equal(MATCH_MODE_CONFIGS.survival.totalRounds, 3);
  assert.equal(MATCH_MODE_CONFIGS.elemental_trial.totalRounds, 4);
  assert.equal(MATCH_MODE_CONFIGS.endurance.totalRounds, 3);
  assert.equal(MATCH_MODE_CONFIGS.training.hasTimer, false);

  // Elemental Trial cycles through all 4 elements across rounds 1..4
  const seen = new Set([1, 2, 3, 4].map((r) => getElementForTrialRound('fire', r)));
  assert.equal(seen.size, 4);

  // Endurance escalates tier across waves
  assert.equal(getTierForEnduranceRound('fighter', 1), 'fighter');
  assert.equal(getTierForEnduranceRound('fighter', 2), 'elite');
  assert.equal(getTierForEnduranceRound('fighter', 3), 'champion');
});

test('ProgressionStore unlocks opponent difficulty tiers sequentially on victories and ignores training', () => {
  let state = createInitialProgressionState();
  assert.equal(isTierUnlocked(state, 'beginner'), true);
  assert.equal(isTierUnlocked(state, 'fighter'), true);
  assert.equal(isTierUnlocked(state, 'elite'), false);

  // Training win does not unlock ranked tiers
  const tr = recordMatchProgression(state, {
    victory: true,
    reason: 'ko',
    mode: 'training',
    aiDifficulty: 'fighter',
    aiPersonality: 'tactician',
    durationSeconds: 30,
    damageDealt: 500,
    damageTaken: 0,
    abilitiesCast: 4,
    hitsLanded: 8,
    interactionsTriggered: 0,
    playerElement: 'fire',
    opponentElement: 'water',
    playerHpRemaining: 1000,
    opponentHpRemaining: 1000,
  });
  assert.equal(tr.newlyUnlockedTier, null);
  assert.equal(isTierUnlocked(tr.nextState, 'elite'), false);

  // Fighter Duel win unlocks Elite
  const r1 = recordMatchProgression(state, {
    victory: true,
    reason: 'ko',
    mode: 'duel',
    aiDifficulty: 'fighter',
    aiPersonality: 'aggressor',
    durationSeconds: 45,
    damageDealt: 1000,
    damageTaken: 240,
    abilitiesCast: 6,
    hitsLanded: 12,
    interactionsTriggered: 1,
    playerElement: 'fire',
    opponentElement: 'water',
    playerHpRemaining: 760,
    opponentHpRemaining: 0,
  });
  state = r1.nextState;
  assert.equal(r1.newlyUnlockedTier, 'elite');
  assert.equal(isTierUnlocked(state, 'elite'), true);

  // Elite win unlocks Champion; Champion win unlocks Elemental Master
  const r2 = recordMatchProgression(state, {
    victory: true,
    reason: 'ko',
    mode: 'duel',
    aiDifficulty: 'elite',
    aiPersonality: 'defender',
    durationSeconds: 60,
    damageDealt: 1000,
    damageTaken: 300,
    abilitiesCast: 7,
    hitsLanded: 15,
    interactionsTriggered: 2,
    playerElement: 'earth',
    opponentElement: 'air',
    playerHpRemaining: 700,
    opponentHpRemaining: 0,
  });
  state = r2.nextState;
  assert.equal(r2.newlyUnlockedTier, 'champion');

  const r3 = recordMatchProgression(state, {
    victory: true,
    reason: 'ko',
    mode: 'duel',
    aiDifficulty: 'champion',
    aiPersonality: 'master',
    durationSeconds: 70,
    damageDealt: 1000,
    damageTaken: 350,
    abilitiesCast: 9,
    hitsLanded: 18,
    interactionsTriggered: 2,
    playerElement: 'air',
    opponentElement: 'fire',
    playerHpRemaining: 650,
    opponentHpRemaining: 0,
  });
  assert.equal(r3.newlyUnlockedTier, 'elemental_master');
  assert.equal(isTierUnlocked(r3.nextState, 'elemental_master'), true);
});
