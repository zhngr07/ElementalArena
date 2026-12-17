import test from 'node:test';
import assert from 'node:assert/strict';
import { AttackManager } from './AttackManager';
import { BlockingSystem } from './BlockingSystem';
import { COMBAT_CONFIG } from './CombatConfig';
import { CombatManager, createCombatFighter } from './CombatManager';
import { ComboSystem } from './ComboSystem';
import { DamageSystem } from './DamageSystem';
import { DodgeSystem } from './DodgeSystem';
import { EnergySystem } from './EnergySystem';
import { HitDetection } from './HitDetection';
import { StunSystem } from './StunSystem';

function setupDuel() {
  const cm = new CombatManager();
  const player = createCombatFighter('player', 'team_a', 'Challenger', 'fire');
  const opponent = createCombatFighter('opponent', 'team_b', 'Warden', 'water');
  player.x = 0;
  player.z = 1.8;
  player.yaw = Math.PI; // Facing -Z toward opponent
  opponent.x = 0;
  opponent.z = 0;
  opponent.yaw = 0; // Facing +Z toward player
  cm.registerFighter(player);
  cm.registerFighter(opponent);
  return { cm, player, opponent };
}

test('1 & 8 & 9: light attack creates active hitbox, detects single hit per instance, and reduces 1000 HP', () => {
  const { cm, player, opponent } = setupDuel();
  const start = AttackManager.startLightAttack(player);
  assert.equal(start.started, true);
  assert.equal(start.stage, 1);
  assert.equal(player.actionState, 'light_attack');

  // Cannot spam while attack cooldown is active
  const spam = AttackManager.startLightAttack(player);
  assert.equal(spam.started, false);

  // Step through windup into active phase across multiple frames — must only hit ONCE
  const allEvents = [];
  for (let i = 0; i < 12; i++) {
    allEvents.push(...cm.step(0.025));
  }

  assert.equal(allEvents.length, 1);
  assert.equal(allEvents[0].appliedDamage, COMBAT_CONFIG.attacks.light1.damage);
  assert.equal(opponent.hp, COMBAT_CONFIG.health.maxHp - COMBAT_CONFIG.attacks.light1.damage);
  assert.equal(player.hitsLanded, 1);
});

test('2 & 11: heavy attack consumes energy, applies heavy knockback, and respects arc/range', () => {
  const { cm, player, opponent } = setupDuel();
  const energyBefore = player.energy;
  const start = AttackManager.startHeavyAttack(player);
  assert.equal(start.started, true);
  assert.equal(start.isHeavy, true);
  assert.equal(player.energy, energyBefore - COMBAT_CONFIG.attacks.heavy.energyCost);

  const events = [];
  for (let i = 0; i < 20; i++) {
    events.push(...cm.step(0.025));
  }

  assert.equal(events.length, 1);
  assert.equal(events[0].heavyKnockback, true);
  assert.ok(events[0].knockbackZ < -5); // Pushed away along -Z
  assert.equal(opponent.actionState, 'knockback');
});

test('3: 3-stage combo Light -> Light -> Heavy Finish triggers elemental finisher and resets after completion or inactivity', () => {
  const { cm, player, opponent } = setupDuel();

  // Stage 1 Light
  const s1 = AttackManager.startLightAttack(player);
  assert.equal(s1.stage, 1);
  assert.equal(s1.isFinisher, false);
  for (let i = 0; i < 16; i++) cm.step(0.025); // 0.40s passes stage 1 cooldown

  // Stage 2 Light
  const s2 = AttackManager.startLightAttack(player);
  assert.equal(s2.stage, 2);
  assert.equal(s2.isFinisher, false);
  for (let i = 0; i < 16; i++) cm.step(0.025);

  // Stage 3 Heavy Finish
  const s3 = AttackManager.startLightAttack(player);
  assert.equal(s3.stage, 3);
  assert.equal(s3.isHeavy, true);
  assert.equal(s3.isFinisher, true);

  const finisherEvents = [];
  for (let i = 0; i < 22; i++) {
    finisherEvents.push(...cm.step(0.025));
  }
  assert.equal(finisherEvents.length, 1);
  assert.equal(finisherEvents[0].isFinisher, true);
  assert.equal(finisherEvents[0].finisherLabel, COMBAT_CONFIG.elementFinishers.fire.label);
  assert.equal(opponent.hp < COMBAT_CONFIG.health.maxHp - 150, true);

  // After stage 3 completes, next attack restarts at stage 1 (prevents infinite chaining)
  for (let i = 0; i < 16; i++) cm.step(0.025);
  const next = AttackManager.startLightAttack(player);
  assert.equal(next.stage, 1);

  // Combo resets after inactivity timeout
  for (let i = 0; i < 60; i++) cm.step(0.025); // 1.5s > 1.15s window
  assert.equal(player.combo.stage, 0);
});

test('4: blocking mitigates damage by 70%, drains energy, and triggers guard-break stun when depleted', () => {
  const { cm, opponent } = setupDuel();
  BlockingSystem.setBlocking(opponent, true);
  assert.equal(opponent.isBlocking, true);
  // Advance past the initial 0.18s Perfect Block window so this tests standard held guard
  BlockingSystem.tick(opponent, 0.25);

  const energyBefore = opponent.energy;
  const hit1 = cm.evaluateSingleHitbox({
    attackInstanceId: cm.allocateAttackInstanceId(),
    attackerId: 'player',
    attackerTeam: 'team_a',
    element: 'fire',
    kind: 'melee',
    originX: 0,
    originY: 0,
    originZ: 1.8,
    yaw: Math.PI,
    radius: 1.5,
    range: 3.5,
    cosArcThreshold: 0.1,
    damage: 100,
    knockback: 10,
    stunDuration: 0.2,
    isHeavy: false,
    isFinisher: false,
    hitTargetIds: new Set<string>(),
  });

  assert.equal(hit1.length, 1);
  assert.equal(hit1[0].blocked, true);
  assert.equal(hit1[0].guardBroken, false);
  assert.equal(hit1[0].appliedDamage, Math.round(100 * (1 - COMBAT_CONFIG.block.damageMitigation)));
  assert.ok(opponent.energy < energyBefore);

  // Drain block energy low enough to trigger guard break on next hit
  opponent.energy = 6;
  const hit2 = cm.evaluateSingleHitbox({
    attackInstanceId: cm.allocateAttackInstanceId(),
    attackerId: 'player',
    attackerTeam: 'team_a',
    element: 'fire',
    kind: 'melee',
    originX: 0,
    originY: 0,
    originZ: 1.8,
    yaw: Math.PI,
    radius: 1.5,
    range: 3.5,
    cosArcThreshold: 0.1,
    damage: 80,
    knockback: 10,
    stunDuration: 0.2,
    isHeavy: false,
    isFinisher: false,
    hitTargetIds: new Set<string>(),
  });

  assert.equal(hit2[0].guardBroken, true);
  assert.equal(opponent.isBlocking, false);
  assert.equal(StunSystem.isStunned(opponent), true);
  assert.equal(opponent.actionState, 'stunned');
});

test('5 & 6 & 7: dodge consumes energy, applies directional impulse & i-frames, enforces cooldown, and energy regens', () => {
  const { cm, player } = setupDuel();
  const didDodge = DodgeSystem.triggerDodge(player, 1, 0);
  assert.equal(didDodge, true);
  assert.equal(player.energy, COMBAT_CONFIG.energy.maxEnergy - COMBAT_CONFIG.dodge.energyCost);
  assert.equal(player.isInvulnerable, true);
  assert.ok(player.knockbackVx > 10);

  // Cooldown prevents dodge spam
  assert.equal(DodgeSystem.triggerDodge(player, -1, 0), false);

  // Incoming hit during i-frames is dodged
  const dodgedRes = DamageSystem.resolveHit(
    {
      attackInstanceId: 999,
      attackerId: 'opponent',
      attackerTeam: 'team_b',
      element: 'water',
      kind: 'melee',
      originX: player.x,
      originY: 0,
      originZ: player.z,
      yaw: 0,
      radius: 2,
      range: 3,
      cosArcThreshold: -1,
      damage: 90,
      knockback: 12,
      stunDuration: 0.3,
      isHeavy: true,
      isFinisher: false,
      hitTargetIds: new Set<string>(),
    },
    player,
  );
  assert.equal(dodgedRes.dodged, true);
  assert.equal(dodgedRes.appliedDamage, 0);
  assert.equal(player.hp, COMBAT_CONFIG.health.maxHp);

  // Advance past i-frames and regen delay -> energy regenerates
  for (let i = 0; i < 40; i++) cm.step(0.03);
  assert.equal(player.isInvulnerable, false);
  assert.ok(player.energy > COMBAT_CONFIG.energy.maxEnergy - COMBAT_CONFIG.dodge.energyCost);
});

test('10 & 12: stun interrupts attacks/combos and lethal damage causes KO defeat at 0 HP', () => {
  const { cm, player, opponent } = setupDuel();
  AttackManager.startLightAttack(player);
  assert.ok(player.activeAttack !== null);
  assert.equal(player.combo.stage, 1);

  StunSystem.applyStun(player, 0.55, false);
  assert.equal(player.activeAttack, null);
  assert.equal(player.combo.stage, 0);
  assert.equal(StunSystem.canAct(player), false);
  assert.equal(AttackManager.startLightAttack(player).started, false);

  // Lethal blow reduces HP to 0 and triggers KO
  const koEvents = cm.evaluateSingleHitbox({
    attackInstanceId: cm.allocateAttackInstanceId(),
    attackerId: player.id,
    attackerTeam: player.team,
    element: 'fire',
    kind: 'nova',
    originX: opponent.x,
    originY: opponent.y,
    originZ: opponent.z,
    yaw: 0,
    radius: 3,
    range: 3,
    cosArcThreshold: -1,
    damage: COMBAT_CONFIG.health.maxHp + 150,
    knockback: 18,
    stunDuration: 0.5,
    isHeavy: true,
    isFinisher: true,
    hitTargetIds: new Set<string>(),
  });
  assert.equal(koEvents[0].causedKO, true);
  assert.equal(opponent.hp, 0);
  assert.equal(opponent.actionState, 'ko');
});

test('8b: HitDetection ignores teammates, self, and out-of-arc targets', () => {
  const fighterA = createCombatFighter('a', 'team_a', 'A', 'fire');
  const ally = createCombatFighter('a2', 'team_a', 'Ally', 'air');
  const enemy = createCombatFighter('b', 'team_b', 'B', 'earth');
  fighterA.x = 0;
  fighterA.z = 0;
  fighterA.yaw = 0; // Facing +Z
  ally.x = 0;
  ally.z = 1.5;
  enemy.x = 0;
  enemy.z = -1.5; // Behind fighterA

  const hits = HitDetection.collectValidHits(
    {
      attackInstanceId: 77,
      attackerId: 'a',
      attackerTeam: 'team_a',
      element: 'fire',
      kind: 'melee',
      originX: 0,
      originY: 0,
      originZ: 0,
      yaw: 0,
      radius: 1.5,
      range: 3.0,
      cosArcThreshold: 0.25,
      damage: 34,
      knockback: 6,
      stunDuration: 0.16,
      isHeavy: false,
      isFinisher: false,
      hitTargetIds: new Set<string>(),
    },
    [fighterA, ally, enemy],
  );
  assert.equal(hits.length, 0);

  // Move enemy in front (+Z) -> valid hit
  enemy.z = 1.8;
  const frontHits = HitDetection.collectValidHits(
    {
      attackInstanceId: 78,
      attackerId: 'a',
      attackerTeam: 'team_a',
      element: 'fire',
      kind: 'melee',
      originX: 0,
      originY: 0,
      originZ: 0,
      yaw: 0,
      radius: 1.5,
      range: 3.0,
      cosArcThreshold: 0.25,
      damage: 34,
      knockback: 6,
      stunDuration: 0.16,
      isHeavy: false,
      isFinisher: false,
      hitTargetIds: new Set<string>(),
    },
    [fighterA, ally, enemy],
  );
  assert.equal(frontHits.length, 1);
  assert.equal(frontHits[0].id, 'b');
});

test('13: EnergySystem drains while blocking and ComboSystem resets cleanly', () => {
  const f = createCombatFighter('p1', 'team_a', 'P1', 'air');
  BlockingSystem.setBlocking(f, true);
  EnergySystem.tick(f, 1.0, false);
  assert.equal(f.energy, COMBAT_CONFIG.energy.maxEnergy - COMBAT_CONFIG.block.energyDrainPerSec);
  ComboSystem.advanceStage(f, false);
  assert.equal(f.combo.stage, 1);
  ComboSystem.interrupt(f);
  assert.equal(f.combo.stage, 0);
});

test('14: Prototype 0.6 Perfect Block & Perfect Dodge open Counterstrike windows and empower next strike', () => {
  const { cm, player, opponent } = setupDuel();
  BlockingSystem.setBlocking(player, true);
  assert.ok(player.perfectBlockTimer > 0);

  const pbHit = cm.evaluateSingleHitbox({
    attackInstanceId: cm.allocateAttackInstanceId(),
    attackerId: opponent.id,
    attackerTeam: opponent.team,
    element: 'water',
    kind: 'melee',
    originX: player.x,
    originY: 0,
    originZ: player.z,
    yaw: 0,
    radius: 2,
    range: 3,
    cosArcThreshold: -1,
    damage: 80,
    knockback: 8,
    stunDuration: 0.2,
    isHeavy: false,
    isFinisher: false,
    hitTargetIds: new Set<string>(),
  });
  assert.equal(pbHit.length, 1);
  assert.equal(pbHit[0].perfectBlock, true);
  assert.equal(pbHit[0].appliedDamage, 0);
  assert.equal(player.perfectBlocks, 1);
  assert.ok(player.counterWindowTimer > 0);

  // Release block and immediately unleash Counterstrike
  BlockingSystem.setBlocking(player, false);
  const counterStart = AttackManager.startLightAttack(player);
  assert.equal(counterStart.started, true);
  assert.equal(counterStart.isCounter, true);

  const counterEvents = [];
  for (let i = 0; i < 16; i++) counterEvents.push(...cm.step(0.025));
  assert.equal(counterEvents.length, 1);
  assert.equal(counterEvents[0].isCounter, true);
  assert.equal(player.countersLanded, 1);

  // Test Perfect Dodge
  const didDodge = DodgeSystem.triggerDodge(opponent, 1, 0);
  assert.equal(didDodge, true);
  assert.ok(opponent.perfectDodgeTimer > 0);
  const pdRes = DamageSystem.resolveHit(
    {
      attackInstanceId: 9001,
      attackerId: player.id,
      attackerTeam: player.team,
      element: 'fire',
      kind: 'melee',
      originX: opponent.x,
      originY: 0,
      originZ: opponent.z,
      yaw: 0,
      radius: 2,
      range: 3,
      cosArcThreshold: -1,
      damage: 70,
      knockback: 10,
      stunDuration: 0.2,
      isHeavy: false,
      isFinisher: false,
      hitTargetIds: new Set<string>(),
    },
    opponent,
  );
  assert.equal(pdRes.dodged, true);
  assert.equal(pdRes.perfectDodge, true);
  assert.equal(opponent.perfectDodges, 1);
  assert.ok(opponent.counterWindowTimer > 0);
});

test('15: Prototype 0.6 Combo routes L->H Breaker Combo and L->L->H Overload Finisher work cleanly', () => {
  const { cm, player, opponent } = setupDuel();

  // Route A: Light -> Heavy = BREAKER COMBO
  const l1 = AttackManager.startLightAttack(player);
  assert.equal(l1.started, true);
  assert.equal(l1.stage, 1);
  for (let i = 0; i < 16; i++) cm.step(0.025); // 0.40s > 0.38s cooldown

  const h2 = AttackManager.startHeavyAttack(player);
  assert.equal(h2.started, true);
  assert.equal(h2.isBreaker, true);
  assert.equal(h2.routeLabel, 'BREAKER COMBO');
  for (let i = 0; i < 30; i++) cm.step(0.025); // 0.75s > 0.72s heavy cooldown

  // Route B: Light -> Light -> Heavy input = OVERLOAD FINISHER
  const b1 = AttackManager.startLightAttack(player);
  assert.equal(b1.stage, 1);
  for (let i = 0; i < 16; i++) cm.step(0.025);

  const b2 = AttackManager.startLightAttack(player);
  assert.equal(b2.stage, 2);
  for (let i = 0; i < 17; i++) cm.step(0.025); // 0.425s > 0.40s light2 cooldown

  const b3 = AttackManager.startHeavyAttack(player);
  assert.equal(b3.started, true);
  assert.equal(b3.isFinisher, true);
  assert.equal(b3.routeLabel, 'OVERLOAD FINISHER');
  for (let i = 0; i < 18; i++) cm.step(0.025);
  assert.ok(opponent.hp < COMBAT_CONFIG.health.maxHp);
});
