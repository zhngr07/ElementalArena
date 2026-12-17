import { ARENA_RADIUS } from '../core/Constants.ts';
import type { DynamicObstacle } from '../core/types.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { clampPointToArena } from '../physics/ArenaBounds.ts';
import type { ActiveElementalInstance } from './ElementalTypes.ts';

/**
 * ElementalPhysics advances projectile & wave trajectories, applies vortex pulls,
 * clamps ground eruptions strictly inside the arena rim, and updates dynamic physical barriers.
 */
export const ElementalPhysics = {
  stepInstance(
    inst: ActiveElementalInstance,
    dt: number,
    fighters: CombatFighter[],
  ): void {
    inst.life -= dt;
    inst.trailTimer += dt;
    inst.decalTimer += dt;

    if (inst.followOwner) {
      const owner = fighters.find((f) => f.id === inst.ownerId);
      if (owner) {
        inst.x = owner.x;
        inst.y = owner.y + 0.06;
        inst.z = owner.z;
        inst.yaw = owner.yaw;
      }
    } else {
      inst.x += inst.vx * dt;
      inst.y += inst.vy * dt;
      inst.z += inst.vz * dt;

      // Rock Throw heavy parabolic drop after slight initial lift
      if (inst.ability.id === 'rock_throw') {
        inst.vy -= 5.4 * dt;
      }

      // Ground-traveling abilities clamp safely inside arena rim so Stone Spikes / Tornado never clip outside
      if (
        inst.ability.collisionBehavior === 'ground_wave' ||
        inst.ability.collisionBehavior === 'vortex_aoe'
      ) {
        const clamped = clampPointToArena(inst.x, inst.z, 1.35, ARENA_RADIUS);
        inst.x = clamped.x;
        inst.z = clamped.z;
      }
    }

    inst.hitbox.originX = inst.x;
    inst.hitbox.originY = inst.ability.collisionBehavior === 'projectile_single' ? inst.y : 1.0;
    inst.hitbox.originZ = inst.z;

    // Tornado inward vortex pull on opposing fighters
    if (inst.vortexPullStrength > 0 && inst.life > 0) {
      for (const f of fighters) {
        if (f.id === inst.ownerId || f.team === inst.ownerTeam || f.hp <= 0 || f.isInvulnerable) {
          continue;
        }
        const dx = inst.x - f.x;
        const dz = inst.z - f.z;
        const dist = Math.hypot(dx, dz);
        const pullRadius = inst.radius * 2.4;
        if (dist > 0.45 && dist <= pullRadius) {
          const factor = (1 - dist / pullRadius) * inst.vortexPullStrength;
          const nx = dx / dist;
          const nz = dz / dist;
          // Combine inward suction + slight tangential swirl
          const swirlX = -nz * 0.35;
          const swirlZ = nx * 0.35;
          f.knockbackVx += (nx + swirlX) * factor * dt * 2.2;
          f.knockbackVz += (nz + swirlZ) * factor * dt * 2.2;
        }
      }
    }
  },

  collectDynamicObstacles(instances: ActiveElementalInstance[]): DynamicObstacle[] {
    const obstacles: DynamicObstacle[] = [];
    for (const inst of instances) {
      if (inst.life > 0 && inst.obstacle) {
        obstacles.push(inst.obstacle);
      }
    }
    return obstacles;
  },
};
