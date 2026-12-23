import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatFighter } from '../combat/CombatManager.ts';
import { EVOLUTION_CONFIG, getElementPairKey } from '../combat/EvolutionConfig.ts';
import type { ElementId } from '../core/types.ts';
import { ElementalAwakeningSystem } from './ElementalAwakeningSystem.ts';
import { ElementalDecoySystem } from './ElementalDecoySystem.ts';
import { ElementalTerrainSystem } from './ElementalTerrainSystem.ts';
import { ElementalTrapSystem } from './ElementalTrapSystem.ts';
import { EnvironmentalReactionSystem } from './EnvironmentalReactionSystem.ts';
import { UltimateAbilitySystem } from './UltimateAbilitySystem.ts';
import type { ActiveElementalInstance, EnvironmentZone } from './ElementalTypes.ts';
import { ABILITY_DEFINITIONS } from '../abilities/AbilityRegistry.ts';

function makeFighter(id: string, team: 'team_a' | 'team_b', element: ElementId, x = 0, z = 0) {
  const f = createCombatFighter(id, team, id.toUpperCase(), element);
  f.x = x;
  f.z = z;
  f.y = 0;
  return f;
}

test('EvolutionConfig defines all 6 distinct element pair reaction rules', () => {
  const pairs: Array<[ElementId, ElementId, string]> = [
    ['fire', 'water', 'steam_cloud'],
    ['fire', 'air', 'firestorm_spread'],
    ['water', 'earth', 'mud_surge'],
    ['water', 'air', 'water_vortex'],
    ['fire', 'earth', 'magma_stone'],
    ['earth', 'air', 'sand_dust_vortex'],
  ];

  for (const [a, b, expectedType] of pairs) {
    const key = getElementPairKey(a, b);
    const reverseKey = getElementPairKey(b, a);
    assert.equal(key, reverseKey, 'Pair key must be order-independent');
    const rule = EVOLUTION_CONFIG.reactions.rules[key];
    assert.ok(rule, `Missing reaction rule for ${key}`);
    assert.equal(rule.type, expectedType);
    assert.equal(rule.maxChainDepth, 2);
    assert.ok(rule.cooldownSec > 0);
  }
});

test('EnvironmentalReactionSystem chains heated stone + water -> thermal steam and respects maxChainDepth', () => {
  const sys = new EnvironmentalReactionSystem();
  let idCounter = 100;
  const zones: EnvironmentZone[] = [
    {
      id: 1,
      element: 'fire',
      markKind: 'scorch',
      x: 0,
      z: 0,
      yaw: 0,
      radius: 3.5,
      life: 5,
      maxLife: 5,
      isInteractionZone: true,
      interactionType: 'magma_stone',
      chainDepth: 1,
    },
    {
      id: 2,
      element: 'water',
      markKind: 'wet',
      x: 1.0,
      z: 0,
      yaw: 0,
      radius: 3.5,
      life: 4,
      maxLife: 4,
      chainDepth: 0,
    },
  ];

  const first = sys.stepChains(zones, () => idCounter++, 0.016);
  assert.equal(first.length, 1);
  assert.equal(first[0].label, 'THERMAL STEAM');
  assert.equal(first[0].depth, 2);
  assert.equal(first[0].spawnedZone?.interactionType, 'steam_cloud');

  // Adding another overlapping wet zone next to the depth-2 steam cloud must NOT exceed maxChainDepth=2
  zones.push({
    id: 3,
    element: 'fire',
    markKind: 'scorch',
    x: 0.5,
    z: 0,
    yaw: 0,
    radius: 3.5,
    life: 4,
    maxLife: 4,
    chainDepth: 2,
  });
  const second = sys.stepChains(zones, () => idCounter++, 0.016);
  assert.equal(second.length, 0, 'Depth-2 zones must not recursively spawn depth-3 chains');
});

test('EnvironmentalReactionSystem chains dust/wind corridor onto steam cloud and cracked earth + water -> mud', () => {
  const sys = new EnvironmentalReactionSystem();
  let idCounter = 200;
  const zones: EnvironmentZone[] = [
    {
      id: 10,
      element: 'air',
      markKind: 'dust',
      x: 0,
      z: 0,
      yaw: Math.PI * 0.5, // +X wind direction
      radius: 4.0,
      life: 4,
      maxLife: 4,
      chainDepth: 0,
    },
    {
      id: 11,
      element: 'water',
      markKind: 'wet',
      x: 1.0,
      z: 0,
      yaw: 0,
      radius: 4.0,
      life: 4,
      maxLife: 4,
      isInteractionZone: true,
      interactionType: 'steam_cloud',
      chainDepth: 1,
    },
    {
      id: 12,
      element: 'earth',
      markKind: 'cracks',
      x: 12,
      z: 12,
      yaw: 0,
      radius: 3.0,
      life: 4,
      maxLife: 4,
      isInteractionZone: false,
      chainDepth: 0,
    },
    {
      id: 13,
      element: 'water',
      markKind: 'wet',
      x: 12.5,
      z: 12,
      yaw: 0,
      radius: 3.0,
      life: 3,
      maxLife: 3,
      isInteractionZone: false,
      chainDepth: 0,
    },
  ];

  const results = sys.stepChains(zones, () => idCounter++, 0.016);
  const windShift = results.find((r) => r.label === 'WIND-CARRIED MIST');
  const mudChain = results.find((r) => r.label === 'MUD TERRAIN');
  assert.ok(windShift, 'Expected wind-carried mist shift');
  assert.ok(mudChain, 'Expected cracked earth + water mud terrain chain');
  assert.ok((zones.find((z) => z.id === 11)?.driftVx ?? 0) > 0, 'Cloud should gain +X wind drift');
});

test('ElementalTerrainSystem enforces maxActiveZones cap and bends projectiles in wind corridors', () => {
  const zones: EnvironmentZone[] = [];
  const removed: number[] = [];
  for (let i = 0; i < 22; i++) {
    zones.push({
      id: i + 1,
      element: 'fire',
      markKind: 'scorch',
      x: i,
      z: 0,
      yaw: 0,
      radius: 2,
      life: 5,
      maxLife: 5,
      isInteractionZone: i >= 18,
    });
  }
  ElementalTerrainSystem.enforceCap(zones, removed);
  assert.equal(zones.length, EVOLUTION_CONFIG.terrain.maxActiveZones);
  assert.equal(removed.length, 4);
  // Plain non-interaction zones evicted first
  assert.ok(zones.some((z) => z.isInteractionZone));

  const windZones: EnvironmentZone[] = [
    {
      id: 99,
      element: 'air',
      markKind: 'dust',
      x: 0,
      z: 0,
      yaw: Math.PI * 0.5, // +X
      radius: 6,
      life: 4,
      maxLife: 4,
      isWindCorridor: true,
    },
  ];
  const fighter = makeFighter('target', 'team_b', 'water', 0, 0);
  const proj: ActiveElementalInstance = {
    instanceId: 500,
    ownerId: 'p1',
    ownerTeam: 'team_a',
    element: 'fire',
    ability: ABILITY_DEFINITIONS.fireball,
    hitbox: {
      attackInstanceId: 500,
      attackerId: 'p1',
      attackerTeam: 'team_a',
      element: 'fire',
      kind: 'projectile',
      abilityId: 'fireball',
      originX: 0,
      originY: 1.2,
      originZ: 0,
      yaw: 0,
      radius: 0.7,
      range: 20,
      cosArcThreshold: -1,
      damage: 40,
      knockback: 4,
      stunDuration: 0.15,
      isHeavy: false,
      isFinisher: false,
      hitTargetIds: new Set(),
    },
    x: 0,
    y: 1.2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 12,
    yaw: 0,
    radius: 0.7,
    life: 2,
    maxLife: 2,
    followOwner: false,
    canHit: true,
    deflectsProjectiles: false,
    vortexPullStrength: 0,
    trailTimer: 0,
    decalTimer: 0,
    reactedWithIds: new Set(),
  };
  ElementalTerrainSystem.stepTerrainPhysics(0.1, windZones, [fighter], [proj]);
  assert.ok(fighter.knockbackVx > 0, 'Wind corridor should push grounded fighter along +X');
  assert.ok(proj.vx > 0, 'Wind corridor should bend projectile trajectory along +X');
});

test('ElementalTrapSystem enforces arming delay, jump counterplay, melee destruction, and per-player cap', () => {
  const traps = new ElementalTrapSystem();
  const caster = makeFighter('p1', 'team_a', 'fire', 0, 0);
  const victim = makeFighter('p2', 'team_b', 'water', 0, 3.4);

  const placed = traps.placeTrap(caster, 0); // aimYaw=0 -> +Z at 3.4m
  assert.equal(placed.ok, true);
  assert.ok(placed.trap);

  // Before arming delay elapses, victim standing inside should NOT trigger
  const early = traps.step(0.1, [caster, victim], []);
  assert.equal(early.triggered.length, 0);

  // Jump counterplay: airborne victim above y=1.8 should NOT trigger even after armed
  victim.y = 2.2;
  const jumped = traps.step(0.6, [caster, victim], []);
  assert.equal(jumped.triggered.length, 0);
  assert.equal(traps.getActiveTraps()[0]?.armed, true);

  // Grounded victim triggers trap and takes damage + burn
  victim.y = 0;
  const hit = traps.step(0.05, [caster, victim], []);
  assert.equal(hit.triggered.length, 1);
  assert.ok(hit.triggered[0].damage > 0);
  assert.ok((victim.burnTimer ?? 0) > 0);
  assert.equal(traps.getActiveTraps().length, 0);

  // Per-player cap (2) evicts oldest when placing 3rd
  caster.trapCooldown = 0;
  caster.energy = 100;
  traps.placeTrap(caster, 0);
  caster.trapCooldown = 0;
  traps.placeTrap(caster, Math.PI * 0.5);
  caster.trapCooldown = 0;
  const third = traps.placeTrap(caster, Math.PI);
  assert.equal(traps.countForOwner(caster.id), 2);
  assert.ok(third.evictedId !== undefined);

  // Enemy melee attack destroys targeted trap cleanly without hitting opposite trap
  const targetTrap = traps.getActiveTraps()[0];
  victim.x = targetTrap.x;
  victim.z = targetTrap.z;
  victim.activeAttack = {
    attackInstanceId: 900,
    comboStage: 3,
    isFinisher: true,
    phase: 'active',
    phaseTimer: 0.2,
    hitTargetIds: new Set(),
    config: {
      stage: 3,
      kind: 'heavy',
      damage: 80,
      cooldown: 0.6,
      windupDuration: 0.1,
      activeDuration: 0.2,
      recoveryDuration: 0.2,
      range: 3.5,
      hitboxRadius: 1.2,
      cosArcThreshold: 0.2,
      knockback: 10,
      stunDuration: 0.25,
      energyCost: 10,
      forwardLungeSpeed: 4,
    },
  };
  const cleared = traps.step(0.05, [caster, victim], []);
  assert.equal(cleared.destroyed.length, 1);
});

test('ElementalDecoySystem spawns perpendicular non-damaging illusions with cap and expiry', () => {
  const sys = new ElementalDecoySystem();
  const caster = makeFighter('p1', 'team_a', 'air', 0, 0);

  const first = sys.spawnDecoy(caster, 0); // aim +Z, offset +X
  assert.equal(first.ok, true);
  assert.ok(first.decoy);
  assert.ok(Math.abs(first.decoy.x) > 1.0, 'Decoy should spawn offset perpendicularly');

  // Second spawn while active replaces oldest (cap 1 per player)
  caster.decoyCooldown = 0;
  caster.energy = 100;
  const second = sys.spawnDecoy(caster, 0);
  assert.equal(second.evictedId, first.decoy.id);
  assert.equal(sys.getActiveDecoys().length, 1);

  // Decoys drift and expire cleanly
  const expired = sys.step(10.0);
  assert.equal(expired.length, 1);
  assert.equal(sys.getActiveDecoys().length, 0);
});

test('ElementalAwakeningSystem applies anti-farm diminishing returns, element perks, and expiry', () => {
  const water = makeFighter('w1', 'team_a', 'water', 0, 0);
  for (let i = 0; i < 6; i++) {
    ElementalAwakeningSystem.chargeMeter(water, 10, 'enemy1', 1.0 + i * 0.1);
  }
  // First 5 hits give full 10 each (50), 6th gives 10 * 0.35 = 3.5 -> total 53.5
  assert.ok(
    Math.abs((water.awakeningMeter ?? 0) - 53.5) < 0.01,
    `Expected diminished total 53.5, got ${water.awakeningMeter}`,
  );

  // Activate Water Awakening (Tidal Clarity)
  water.awakeningMeter = 100;
  const act = ElementalAwakeningSystem.activate(water);
  assert.equal(act.started, true);
  assert.equal(act.name, 'Tidal Clarity');
  assert.equal(water.awakenedActive, true);
  assert.equal(water.shieldAmount, 90);
  assert.ok(ElementalAwakeningSystem.getIncomingDamageMultiplier(water) < 1);

  // Step until expiration
  const end = ElementalAwakeningSystem.step(water, 12.0);
  assert.equal(end.ended, true);
  assert.equal(water.awakenedActive, false);
});

test('UltimateAbilitySystem runs all 4 elements through startup -> active -> recovery with dodge counterplay', () => {
  const elements: ElementId[] = ['fire', 'water', 'earth', 'air'];
  for (const el of elements) {
    const caster = makeFighter(`u_${el}`, 'team_a', el, 0, 0);
    const enemy = makeFighter(`e_${el}`, 'team_b', el === 'fire' ? 'water' : 'fire', 0, 4.0);
    caster.ultimateMeter = 100;

    const start = UltimateAbilitySystem.activate(caster);
    assert.equal(start.started, true);
    assert.equal(caster.ultimateMeter, 0);
    assert.equal(caster.ultimatePhase, 'startup');

    const cfg = EVOLUTION_CONFIG.ultimates[el];
    // Advance past startup -> active
    const mid = UltimateAbilitySystem.stepAll([caster, enemy], cfg.startupSec + 0.05);
    assert.equal(mid.enteredActive.length, 1);
    assert.equal(caster.ultimatePhase, 'active');

    // Burst hit lands cleanly on grounded non-dodging enemy
    const hpBefore = enemy.hp;
    const hitRes = UltimateAbilitySystem.stepAll([caster, enemy], 0.05);
    assert.ok(hitRes.hits.length >= 1, `${el} ultimate should land initial hit`);
    assert.ok(enemy.hp < hpBefore);
    assert.ok(enemy.hp > 0, 'Ultimate must never instant-kill full-HP fighter');

    // Advance past active -> recovery -> none
    UltimateAbilitySystem.stepAll([caster, enemy], cfg.activeSec + 0.05);
    assert.equal(caster.ultimatePhase, 'recovery');
    const done = UltimateAbilitySystem.stepAll([caster, enemy], cfg.recoverySec + 0.05);
    assert.equal(done.ended.length, 1);
    assert.equal(caster.ultimatePhase, 'none');
  }

  // Dodge i-frame counterplay avoids initial burst damage
  const fireCaster = makeFighter('fc', 'team_a', 'fire', 0, 0);
  const dodging = makeFighter('dv', 'team_b', 'water', 0, 3.0);
  dodging.isInvulnerable = true;
  fireCaster.ultimateMeter = 100;
  UltimateAbilitySystem.activate(fireCaster);
  UltimateAbilitySystem.stepAll([fireCaster, dodging], EVOLUTION_CONFIG.ultimates.fire.startupSec + 0.05);
  const dodgedRes = UltimateAbilitySystem.stepAll([fireCaster, dodging], 0.05);
  assert.equal(dodgedRes.hits.length, 0);
  assert.equal(dodging.hp, dodging.maxHp);
});
