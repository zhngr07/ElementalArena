import test from 'node:test';
import assert from 'node:assert/strict';
import { AIController } from './AIController';
import { AI_DIFFICULTY_TUNINGS, AI_PERSONALITIES, AI_PERSONALITY_ORDER } from './AIPersonality';
import { createCombatFighter } from '../combat/CombatManager';
import { AttackManager } from '../combat/AttackManager';

test('AI personalities have distinct combat spacing, aggression, defense, and feint profiles', () => {
  assert.equal(AI_PERSONALITY_ORDER.length, 5);
  assert.ok(AI_PERSONALITIES.aggressor.aggression > AI_PERSONALITIES.defender.aggression);
  assert.ok(AI_PERSONALITIES.defender.defenseBias > AI_PERSONALITIES.aggressor.defenseBias);
  assert.ok(AI_PERSONALITIES.tactician.preferredMinRange > AI_PERSONALITIES.aggressor.preferredMinRange);
  assert.ok(AI_PERSONALITIES.trickster.feintChance > AI_PERSONALITIES.defender.feintChance);
  assert.equal(AI_PERSONALITIES.master.adaptsToPatterns, true);
});

test('Aggressor closes distance while Tactician spaces at mid-range at identical starting positions', () => {
  const player = createCombatFighter('player', 'team_a', 'Challenger', 'fire');
  player.x = 0;
  player.z = 5.0;

  const aggressorBot = createCombatFighter('opp1', 'team_b', 'Aggressor', 'earth');
  aggressorBot.x = 0;
  aggressorBot.z = 0;
  const agAi = new AIController();
  agAi.reset('aggressor', 'fighter');

  const tacticianBot = createCombatFighter('opp2', 'team_b', 'Tactician', 'water');
  tacticianBot.x = 0;
  tacticianBot.z = 0;
  const tacAi = new AIController();
  tacAi.reset('tactician', 'fighter');

  const agRes = agAi.step(0.05, 1.0, aggressorBot, player, 'duel');
  const tacRes = tacAi.step(0.05, 1.0, tacticianBot, player, 'duel');

  // At 5.0m: Aggressor wants 1.8..3.1m (moves forward +Z), Tactician wants 6.2..10.5m (steps back -Z)
  assert.ok(agRes.moveZ > 0, `Expected Aggressor moveZ > 0, got ${agRes.moveZ}`);
  assert.ok(tacRes.moveZ < 0, `Expected Tactician moveZ < 0, got ${tacRes.moveZ}`);
});

test('Adaptive AI detects repeated player actions and Training Dummy respects stationary/moving/defensive modes', () => {
  const ai = new AIController();
  ai.reset('master', 'elemental_master');
  const aiFighter = createCombatFighter('opp', 'team_b', 'Master', 'air');
  const player = createCombatFighter('player', 'team_a', 'Challenger', 'fire');
  aiFighter.x = 0;
  aiFighter.z = 0;
  player.x = 0;
  player.z = 3.0;

  // Simulate repeated player light attacks
  for (let i = 0; i < 6; i++) {
    player.activeAttack = null;
    player.cooldowns.attack = 0;
    AttackManager.startLightAttack(player);
    ai.step(0.18, i * 0.2, aiFighter, player, 'duel');
  }
  const dbg = ai.getDebugSnapshot(aiFighter, player);
  assert.equal(dbg.patternDetected, 'Light Attack Spam');

  // Fresh dummy fighter at 3m from player
  const dummyFighter = createCombatFighter('dummy', 'team_b', 'Dummy', 'earth');
  dummyFighter.x = 0;
  dummyFighter.z = 0;

  // Stationary dummy stays idle
  ai.reset('tactician', 'fighter');
  ai.trainingDummyMode = 'stationary';
  const stationary = ai.step(0.1, 1.0, dummyFighter, player, 'training');
  assert.equal(stationary.moveSpeed, 0);
  assert.equal(stationary.attackStarted, null);

  // Moving dummy circles without attacking
  ai.trainingDummyMode = 'moving';
  const moving = ai.step(0.1, 1.1, dummyFighter, player, 'training');
  assert.ok(moving.moveSpeed > 0);
  assert.equal(moving.attackStarted, null);

  // Defensive dummy blocks incoming attacks
  ai.trainingDummyMode = 'defensive';
  player.cooldowns.attack = 0;
  AttackManager.startLightAttack(player);
  ai.step(0.1, 1.2, dummyFighter, player, 'training', () => 0.9);
  assert.equal(dummyFighter.isBlocking, true);
});

test('Difficulty tiers scale reaction time and counter execution monotonically', () => {
  assert.ok(AI_DIFFICULTY_TUNINGS.beginner.decisionIntervalScale > AI_DIFFICULTY_TUNINGS.elemental_master.decisionIntervalScale);
  assert.ok(AI_DIFFICULTY_TUNINGS.elemental_master.counterExecutionChance > AI_DIFFICULTY_TUNINGS.beginner.counterExecutionChance);
});
