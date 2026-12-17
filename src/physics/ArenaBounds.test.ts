import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkEnvironmentProjectileHit,
  computeCameraCollisionDistance,
  resolveArenaCollisions,
} from './ArenaBounds';
import { ARENA_PILLARS, ARENA_RADIUS, FIGHTER_RADIUS } from '../core/Constants';

test('fighter cannot leave circular arena boundary', () => {
  const pos = resolveArenaCollisions(ARENA_RADIUS + 15, 0, FIGHTER_RADIUS, ARENA_RADIUS, ARENA_PILLARS);
  const dist = Math.hypot(pos.x, pos.z);
  assert.ok(dist <= ARENA_RADIUS - FIGHTER_RADIUS + 0.001);
});

test('fighter is pushed outside stone pillars', () => {
  const pillar = ARENA_PILLARS[0];
  const pos = resolveArenaCollisions(pillar.x + 0.2, pillar.z, FIGHTER_RADIUS, ARENA_RADIUS, ARENA_PILLARS);
  const distToPillar = Math.hypot(pos.x - pillar.x, pos.z - pillar.z);
  assert.ok(distToPillar >= pillar.radius + FIGHTER_RADIUS - 0.001);
});

test('projectile hits pillar and ground accurately', () => {
  const pillar = ARENA_PILLARS[0];
  assert.equal(checkEnvironmentProjectileHit(pillar.x, 1.5, pillar.z, 0.5), true);
  assert.equal(checkEnvironmentProjectileHit(0, 1.5, 0, 0.5), false);
  assert.equal(checkEnvironmentProjectileHit(0, 0.05, 0, 0.5), true);
});

test('camera collision pulls distance inward when a pillar blocks line of sight', () => {
  const pillar = ARENA_PILLARS[0];
  const originX = pillar.x - 4;
  const originY = 1.6;
  const originZ = pillar.z;
  // Ray pointing straight through pillar center (+X)
  const clamped = computeCameraCollisionDistance(originX, originY, originZ, 1, 0, 0, 7.0, ARENA_PILLARS);
  assert.ok(clamped < 4.0);
});
