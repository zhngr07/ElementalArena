import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITY_DEFINITIONS, getAbilityForSlot } from '../abilities/AbilityRegistry';
import { CombatManager, createCombatFighter } from '../combat/CombatManager';
import { StunSystem } from '../combat/StunSystem';
import { ARENA_RADIUS } from '../core/Constants';
import type { ElementId } from '../core/types';
import { checkEnvironmentProjectileHit, resolveArenaCollisions } from '../physics/ArenaBounds';
import { ElementalAbilityManager } from './ElementalAbilityManager';
import { ElementalInteractionManager } from './ElementalInteractionManager';

function makePair(elA: ElementId = 'fire', elB: ElementId = 'water') {
  const cm = new CombatManager();
  const a = createCombatFighter('p1', 'team_a', 'Player', elA);
  a.z = 5;
  const b = createCombatFighter('ai', 'team_b', 'Opponent', elB);
  b.z = -5;
  b.yaw = Math.PI;
  cm.registerFighter(a);
  cm.registerFighter(b);
  return { cm, a, b };
}

test('All 16 abilities have full Prototype 0.5 configurations', () => {
  const keys = Object.keys(ABILITY_DEFINITIONS);
  assert.equal(keys.length, 16);
  for (const id of keys) {
    const def = ABILITY_DEFINITIONS[id as keyof typeof ABILITY_DEFINITIONS];
    assert.ok(def.id, `${id} missing id`);
    assert.ok(def.castDuration > 0, `${id} missing castDuration`);
    assert.ok(def.collisionBehavior, `${id} missing collisionBehavior`);
    assert.ok(def.animationStyle, `${id} missing animationStyle`);
    assert.ok(def.visualProfile, `${id} missing visualProfile`);
    assert.ok(def.impactResponse, `${id} missing impactResponse`);
    assert.equal(def.implemented, true, `${id} should be marked implemented`);
  }
});

test('ElementalAbilityManager staged cast windup launches projectile & respects cooldown/energy', () => {
  const { cm, a, b } = makePair('fire', 'water');
  const mgr = new ElementalAbilityManager();

  const startRes = mgr.beginCast(a, 'Q', Math.PI, cm, b);
  assert.equal(startRes.result.started, true);
  assert.equal(startRes.result.instantCompleted, false);
  assert.equal(a.castingSlot, 'Q');
  assert.ok(a.castingTimer > 0);
  assert.ok(a.energy < a.maxEnergy);

  // Mid-cast should reject duplicate cast
  const dup = mgr.beginCast(a, 'E', Math.PI, cm, b);
  assert.equal(dup.result.started, false);
  assert.equal(dup.result.reason, 'casting');

  // Advance past castDuration
  const out = mgr.step(0.5, [a, b], cm);
  assert.equal(out.spawnedInstances.length, 1);
  assert.equal(out.spawnedInstances[0].ability.id, 'fireball');
  assert.equal(a.castingSlot, null);
  assert.equal(a.abilitiesCast, 1);

  // Immediate re-cast fails due to cooldown
  const onCd = mgr.beginCast(a, 'Q', Math.PI, cm, b);
  assert.equal(onCd.result.started, false);
  assert.equal(onCd.result.reason, 'cooldown');
});

test('StunSystem interrupts active elemental cast and sets castInterruptedTimer', () => {
  const { cm, a, b } = makePair('earth', 'air');
  const mgr = new ElementalAbilityManager();

  mgr.beginCast(a, 'F', Math.PI, cm, b); // Earthquake long windup
  assert.equal(a.castingSlot, 'F');
  assert.ok(a.castingTimer > 0.25);

  StunSystem.applyStun(a, 0.5, false);
  assert.equal(a.castingSlot, null);
  assert.equal(a.castingTimer, 0);
  assert.ok(a.castInterruptedTimer > 1.0);

  const stepOut = mgr.step(0.05, [a, b], cm);
  assert.equal(stepOut.castInterruptedFighterIds.includes(a.id), true);
  assert.equal(stepOut.spawnedInstances.length, 0);
});

test('Earth Wall creates DynamicObstacle blocking fighter movement and enemy projectiles', () => {
  const { cm, a, b } = makePair('earth', 'fire');
  const mgr = new ElementalAbilityManager();

  // Cast Earth Wall facing -Z
  mgr.beginCast(a, 'E', Math.PI, cm, b, undefined, true);
  const obstacles = mgr.getDynamicObstacles();
  assert.equal(obstacles.length, 1);
  assert.equal(obstacles[0].kind, 'earth_wall');

  const wall = obstacles[0];
  // Fighter placed inside wall slab is pushed out
  const pushed = resolveArenaCollisions(wall.x, wall.z, 0.45, ARENA_RADIUS, [], obstacles, b.id, b.team);
  const distFromCenter = Math.hypot(pushed.x - wall.x, pushed.z - wall.z);
  assert.ok(distFromCenter > 0.4, 'Fighter should be pushed outside Earth Wall');

  // Enemy projectile hits Earth Wall, owner projectile passes through
  const enemyBlocked = checkEnvironmentProjectileHit(wall.x, 1.0, wall.z, 0.4, ARENA_RADIUS, [], obstacles, 'team_b');
  const allyPasses = checkEnvironmentProjectileHit(wall.x, 1.0, wall.z, 0.4, ARENA_RADIUS, [], obstacles, 'team_a');
  assert.equal(enemyBlocked, true);
  assert.equal(allyPasses, false);
});

test('Ice Prison confines trapped target inside ring and applies slow', () => {
  const { cm, a, b } = makePair('water', 'fire');
  const mgr = new ElementalAbilityManager();

  mgr.beginCast(a, 'F', Math.PI, cm, b, undefined, true);
  mgr.step(0.05, [a, b], cm);

  assert.ok(b.prisonTimer > 0);
  assert.ok(b.moveSpeedScale < 0.5);

  const obstacles = mgr.getDynamicObstacles();
  const prison = obstacles.find((o) => o.kind === 'ice_prison_ring');
  assert.ok(prison, 'Expected active ice_prison_ring obstacle');

  // Attempting to move far outside gets clamped inside prison radius
  const escaped = resolveArenaCollisions(prison.x + 8, prison.z, 0.45, ARENA_RADIUS, [], obstacles, b.id, b.team);
  assert.ok(Math.hypot(escaped.x - prison.x, escaped.z - prison.z) <= (prison.prisonRadius ?? 2.35));
});

test('Stone Spikes are clamped safely inside arena bounds', () => {
  const { cm, a, b } = makePair('earth', 'water');
  a.x = 0;
  a.z = ARENA_RADIUS - 1.2;
  const mgr = new ElementalAbilityManager();

  mgr.beginCast(a, 'R', 0, cm, b, undefined, true); // Facing outward (+Z)
  for (let i = 0; i < 40; i++) {
    mgr.step(0.05, [a, b], cm);
  }
  for (const inst of mgr.getActiveInstances()) {
    const r = Math.hypot(inst.x, inst.z);
    assert.ok(r <= ARENA_RADIUS, `Stone Spikes exited arena radius: ${r}`);
  }
});

test('Water Shield absorbs and Wind Barrier reflects enemy projectiles', () => {
  const { cm, a, b } = makePair('water', 'fire');
  const mgr = new ElementalAbilityManager();

  // Water Shield on player A, Fireball from B nearby
  mgr.beginCast(a, 'R', 0, cm, b, undefined, true);
  b.x = a.x;
  b.z = a.z + 1.0;
  mgr.beginCast(b, 'Q', Math.PI, cm, a, undefined, true);
  const res1 = mgr.step(0.02, [a, b], cm);
  assert.ok(res1.blockedProjectiles.some((p) => p.element === 'water'));

  // Wind Barrier on Air fighter reflects enemy fireball
  const pair2 = makePair('air', 'fire');
  const mgr2 = new ElementalAbilityManager();
  mgr2.beginCast(pair2.a, 'F', 0, pair2.cm, pair2.b, undefined, true);
  pair2.b.x = pair2.a.x;
  pair2.b.z = pair2.a.z + 1.1;
  mgr2.beginCast(pair2.b, 'Q', Math.PI, pair2.cm, pair2.a, undefined, true);
  const res2 = mgr2.step(0.02, [pair2.a, pair2.b], pair2.cm);
  assert.ok(res2.blockedProjectiles.some((p) => p.element === 'air'));
  const fireball = mgr2.getActiveInstances().find((i) => i.ability.id === 'fireball');
  assert.ok(fireball && fireball.ownerId === pair2.a.id, 'Wind Barrier should flip projectile ownership on deflection');
});

test('All 6 cross-elemental interactions trigger accurately', () => {
  const pairs: Array<[ElementId, ElementId, string]> = [
    ['fire', 'water', 'steam_cloud'],
    ['fire', 'air', 'firestorm_spread'],
    ['water', 'earth', 'mud_surge'],
    ['water', 'air', 'water_vortex'],
    ['earth', 'fire', 'magma_stone'],
    ['earth', 'air', 'sand_dust_vortex'],
  ];

  for (const [elA, elB, expectedType] of pairs) {
    const { cm, a, b } = makePair(elA, elB);
    a.x = 0;
    a.z = 0;
    b.x = 0.5;
    b.z = 0.5;
    const mgr = new ElementalAbilityManager();
    mgr.beginCast(a, 'Q', 0, cm, b, undefined, true);
    mgr.beginCast(b, 'Q', 0, cm, a, undefined, true);

    const { interactions } = ElementalInteractionManager.detectAndTrigger(
      [...mgr.getActiveInstances()],
      [...mgr.getEnvironmentZones()],
      [a, b],
      (() => {
        let id = 9000;
        return () => id++;
      })(),
    );

    assert.equal(interactions.length, 1, `Expected 1 interaction for ${elA}+${elB}`);
    assert.equal(interactions[0].type, expectedType);
  }
  assert.ok(getAbilityForSlot('air', 'F').id === 'wind_barrier');
});
