import { ARENA_PILLARS, ARENA_RADIUS, FIGHTER_RADIUS } from '../core/Constants.ts';
import type { DynamicObstacle, PillarObstacle } from '../core/types.ts';

export interface Vec2XZ {
  x: number;
  z: number;
}

export function getArenaGroundHeight(_x: number, _z: number): number {
  return 0;
}

/**
 * Resolves circular arena boundary, stone pillars, and dynamic elemental barriers
 * (Earth Wall oriented box, Ice Prison containment ring) on the XZ plane.
 */
export function resolveArenaCollisions(
  x: number,
  z: number,
  entityRadius: number = FIGHTER_RADIUS,
  arenaRadius: number = ARENA_RADIUS,
  pillars: PillarObstacle[] = ARENA_PILLARS,
  dynamicObstacles: DynamicObstacle[] = [],
  entityId?: string,
  entityTeam?: 'team_a' | 'team_b',
): Vec2XZ {
  let outX = x;
  let outZ = z;

  // 1. Push out of circular pillars
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    const dx = outX - p.x;
    const dz = outZ - p.z;
    const minDist = p.radius + entityRadius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const nx = dx / dist;
        const nz = dz / dist;
        outX = p.x + nx * minDist;
        outZ = p.z + nz * minDist;
      } else {
        outX = p.x + minDist;
      }
    }
  }

  // 2. Resolve temporary elemental physical obstacles (Earth Wall & Ice Prison)
  for (let i = 0; i < dynamicObstacles.length; i++) {
    const obs = dynamicObstacles[i];
    if (obs.kind === 'earth_wall') {
      if (!obs.blocksOwner && entityTeam && obs.ownerTeam === entityTeam) {
        // Owner can still be pushed out if directly intersecting core slab
      }
      // Transform entity into Earth Wall local space (rotated by obs.yaw)
      const dx = outX - obs.x;
      const dz = outZ - obs.z;
      const cosY = Math.cos(obs.yaw);
      const sinY = Math.sin(obs.yaw);
      const localX = dx * cosY - dz * sinY;
      const localZ = dx * sinY + dz * cosY;

      const clampedX = Math.max(-obs.halfWidth, Math.min(obs.halfWidth, localX));
      const clampedZ = Math.max(-obs.halfDepth, Math.min(obs.halfDepth, localZ));
      const penX = localX - clampedX;
      const penZ = localZ - clampedZ;
      const distSq = penX * penX + penZ * penZ;

      if (distSq < entityRadius * entityRadius) {
        let pushLocalX = 0;
        let pushLocalZ = 0;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = entityRadius - dist;
          pushLocalX = (penX / dist) * overlap;
          pushLocalZ = (penZ / dist) * overlap;
        } else {
          // Inside box center — push out along shallowest axis
          const toRight = obs.halfWidth - Math.abs(localX);
          const toFront = obs.halfDepth - Math.abs(localZ);
          if (toFront <= toRight) {
            pushLocalZ = (localZ >= 0 ? 1 : -1) * (toFront + entityRadius);
          } else {
            pushLocalX = (localX >= 0 ? 1 : -1) * (toRight + entityRadius);
          }
        }
        // Rotate local push back to world space
        outX += pushLocalX * cosY + pushLocalZ * sinY;
        outZ += -pushLocalX * sinY + pushLocalZ * cosY;
      }
    } else if (obs.kind === 'destructible_prop') {
      const dx = outX - obs.x;
      const dz = outZ - obs.z;
      const minDist = obs.radius + entityRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.0001;
        outX = obs.x + (dx / dist) * minDist;
        outZ = obs.z + (dz / dist) * minDist;
      }
    } else if (obs.kind === 'ice_prison_ring') {
      const prisonR = obs.prisonRadius ?? obs.radius;
      if (entityId && obs.prisonTargetId === entityId) {
        // Confine trapped target inside the ice prison radius
        const dx = outX - obs.x;
        const dz = outZ - obs.z;
        const maxInside = Math.max(0.4, prisonR - entityRadius - 0.15);
        const distSq = dx * dx + dz * dz;
        if (distSq > maxInside * maxInside) {
          const dist = Math.sqrt(distSq) || 0.001;
          outX = obs.x + (dx / dist) * maxInside;
          outZ = obs.z + (dz / dist) * maxInside;
        }
      } else {
        // Keep outside fighters from walking directly through crystal walls
        const dx = outX - obs.x;
        const dz = outZ - obs.z;
        const minDist = prisonR + entityRadius * 0.4;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > (prisonR * 0.65) * (prisonR * 0.65)) {
          const dist = Math.sqrt(distSq) || 0.001;
          outX = obs.x + (dx / dist) * minDist;
          outZ = obs.z + (dz / dist) * minDist;
        }
      }
    }
  }

  // 3. Clamp inside circular outer arena rim
  const maxR = Math.max(0.5, arenaRadius - entityRadius);
  const rSq = outX * outX + outZ * outZ;
  if (rSq > maxR * maxR) {
    const r = Math.sqrt(rSq);
    outX = (outX / r) * maxR;
    outZ = (outZ / r) * maxR;
  }

  return { x: outX, z: outZ };
}

/**
 * Clamps an arbitrary world point inside the playable arena floor radius.
 */
export function clampPointToArena(x: number, z: number, margin = 1.0, arenaRadius = ARENA_RADIUS): Vec2XZ {
  const maxR = Math.max(0.5, arenaRadius - margin);
  const rSq = x * x + z * z;
  if (rSq <= maxR * maxR) return { x, z };
  const r = Math.sqrt(rSq) || 1;
  return { x: (x / r) * maxR, z: (z / r) * maxR };
}

/**
 * Checks if a 3D projectile collides with any arena pillar, dynamic Earth Wall, destructible prop, or exits the playable rim.
 */
export function checkEnvironmentProjectileHit(
  x: number,
  y: number,
  z: number,
  projectileRadius: number,
  arenaRadius: number = ARENA_RADIUS + 2,
  pillars: PillarObstacle[] = ARENA_PILLARS,
  dynamicObstacles: DynamicObstacle[] = [],
  projectileOwnerTeam?: 'team_a' | 'team_b',
): boolean {
  if (y < projectileRadius * 0.4) return true;
  if (x * x + z * z > arenaRadius * arenaRadius) return true;
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    if (y > p.height) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const sumR = p.radius + projectileRadius;
    if (dx * dx + dz * dz <= sumR * sumR) {
      return true;
    }
  }

  for (let i = 0; i < dynamicObstacles.length; i++) {
    const obs = dynamicObstacles[i];
    if (y > obs.height) continue;
    if (obs.kind === 'destructible_prop') {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const sumR = obs.radius + projectileRadius;
      if (dx * dx + dz * dz <= sumR * sumR) {
        return true;
      }
      continue;
    }
    if (obs.kind !== 'earth_wall') continue;
    if (!obs.blocksOwner && projectileOwnerTeam && obs.ownerTeam === projectileOwnerTeam) {
      continue;
    }
    const dx = x - obs.x;
    const dz = z - obs.z;
    const cosY = Math.cos(obs.yaw);
    const sinY = Math.sin(obs.yaw);
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;
    if (
      Math.abs(localX) <= obs.halfWidth + projectileRadius &&
      Math.abs(localZ) <= obs.halfDepth + projectileRadius
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Computes maximum safe camera ray distance before hitting any arena pillar or outer rim.
 */
export function computeCameraCollisionDistance(
  originX: number,
  originY: number,
  originZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  desiredDist: number,
  pillars: PillarObstacle[] = ARENA_PILLARS,
  arenaOuterLimit: number = ARENA_RADIUS + 5.5,
): number {
  let clampedDist = desiredDist;

  // Floor clearance
  if (dirY < -0.001) {
    const floorDist = (0.45 - originY) / dirY;
    if (floorDist > 0.4 && floorDist < clampedDist) {
      clampedDist = floorDist;
    }
  }

  // Pillar cylinder raycast in XZ
  const dirXZLenSq = dirX * dirX + dirZ * dirZ;
  if (dirXZLenSq > 0.0001) {
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const ocX = originX - p.x;
      const ocZ = originZ - p.z;
      const a = dirXZLenSq;
      const b = 2 * (ocX * dirX + ocZ * dirZ);
      const r = p.radius + 0.35;
      const c = ocX * ocX + ocZ * ocZ - r * r;
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sqrtDisc = Math.sqrt(disc);
        const t = (-b - sqrtDisc) / (2 * a);
        if (t > 0.2 && t < clampedDist) {
          const hitY = originY + dirY * t;
          if (hitY <= p.height + 0.4) {
            clampedDist = Math.max(1.2, t - 0.15);
          }
        }
      }
    }
  }

  // Prevent camera from going far outside stone monument rim
  const endX = originX + dirX * clampedDist;
  const endZ = originZ + dirZ * clampedDist;
  const endR = Math.sqrt(endX * endX + endZ * endZ);
  if (endR > arenaOuterLimit) {
    const ratio = arenaOuterLimit / endR;
    clampedDist = Math.max(1.4, clampedDist * ratio);
  }

  return clampedDist;
}
