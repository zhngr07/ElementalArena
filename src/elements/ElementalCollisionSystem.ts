import { ARENA_PILLARS, ARENA_RADIUS } from '../core/Constants.ts';
import type { DynamicObstacle, ElementId } from '../core/types.ts';
import type { CombatManager } from '../combat/CombatManager.ts';
import type { CombatFighter, DamageEvent } from '../combat/CombatTypes.ts';
import { HealthSystem } from '../combat/HealthSystem.ts';
import { checkEnvironmentProjectileHit } from '../physics/ArenaBounds.ts';
import type { ActiveElementalInstance, EnvironmentZone } from './ElementalTypes.ts';

export interface CollisionResolutionResult {
  damageEvents: DamageEvent[];
  blockedProjectiles: Array<{ x: number; y: number; z: number; element: ElementId }>;
  shatteredPrisons: Array<{ x: number; y: number; z: number }>;
}

/**
 * ElementalCollisionSystem resolves:
 * - Active offensive hitboxes via CombatManager (damage, block, dodge, knockback, stun)
 * - Status debuffs (Ice Spear chill, Ice Prison snare/slow, Tornado disruption)
 * - Defensive shield interception (Water Shield & Wind Barrier intercept/deflect hostile projectiles)
 * - Environment/Earth Wall projectile blocking
 * - Floor EnvironmentZone continuous effects (Mud slow, Frost chill, Magma burn)
 */
export const ElementalCollisionSystem = {
  resolveStep(
    instances: ActiveElementalInstance[],
    zones: EnvironmentZone[],
    fighters: CombatFighter[],
    dynamicObstacles: DynamicObstacle[],
    combatManager: CombatManager,
    dt: number,
  ): CollisionResolutionResult {
    const damageEvents: DamageEvent[] = [];
    const blockedProjectiles: Array<{ x: number; y: number; z: number; element: ElementId }> = [];
    const shatteredPrisons: Array<{ x: number; y: number; z: number }> = [];

    // 1. Defensive Barrier (Water Shield / Wind Barrier) intercepting opposing projectiles
    const defenders = instances.filter((i) => i.life > 0 && i.deflectsProjectiles);
    for (const proj of instances) {
      if (proj.life <= 0 || proj.ability.collisionBehavior !== 'projectile_single') continue;
      for (const shield of defenders) {
        if (shield.ownerTeam === proj.ownerTeam) continue;
        const dist = Math.hypot(proj.x - shield.x, proj.z - shield.z);
        if (dist <= shield.radius + proj.radius) {
          if (shield.ability.id === 'wind_barrier') {
            // Deflect projectile back along reversed vector
            proj.ownerId = shield.ownerId;
            proj.ownerTeam = shield.ownerTeam;
            proj.hitbox.attackerId = shield.ownerId;
            proj.hitbox.attackerTeam = shield.ownerTeam;
            proj.hitbox.hitTargetIds.clear();
            proj.vx = -proj.vx * 1.15;
            proj.vz = -proj.vz * 1.15;
            proj.yaw = Math.atan2(proj.vx, proj.vz);
            blockedProjectiles.push({ x: proj.x, y: proj.y, z: proj.z, element: 'air' });
          } else {
            // Water Shield absorbs projectile cleanly
            proj.life = 0;
            blockedProjectiles.push({ x: proj.x, y: proj.y, z: proj.z, element: 'water' });
          }
          break;
        }
      }
    }

    // 2. Evaluate active hitboxes & apply elemental status modifiers
    for (const inst of instances) {
      if (inst.life <= 0 || !inst.canHit) continue;
      const events = combatManager.evaluateSingleHitbox(inst.hitbox);
      if (events.length > 0) {
        for (const ev of events) {
          damageEvents.push(ev);
          if (!ev.dodged && !ev.blocked) {
            const victim = fighters.find((f) => f.id === ev.targetId);
            if (victim && victim.hp > 0) {
              if (inst.ability.slowFactor && inst.ability.slowDuration) {
                victim.moveSpeedScale = Math.min(victim.moveSpeedScale, inst.ability.slowFactor);
                victim.slowTimer = Math.max(victim.slowTimer, inst.ability.slowDuration);
              }
              if (inst.ability.id === 'ice_prison') {
                victim.prisonTimer = Math.max(victim.prisonTimer, inst.ability.effectDuration);
                victim.moveSpeedScale = Math.min(victim.moveSpeedScale, 0.35);
                if (inst.obstacle) {
                  inst.obstacle.prisonTargetId = victim.id;
                  inst.obstacle.x = victim.x;
                  inst.obstacle.z = victim.z;
                  inst.x = victim.x;
                  inst.z = victim.z;
                }
              }
            }
          }
        }

        if (
          inst.ability.collisionBehavior === 'projectile_single' &&
          events.some((ev) => !ev.dodged)
        ) {
          inst.life = 0;
        }
      }
    }

    // 3. Projectile collision against arena pillars, ground, rim, and active Earth Walls
    for (const inst of instances) {
      if (inst.life <= 0 || inst.ability.collisionBehavior !== 'projectile_single') continue;
      const hitEnv = checkEnvironmentProjectileHit(
        inst.x,
        inst.y,
        inst.z,
        inst.radius * 0.5,
        ARENA_RADIUS + 2,
        ARENA_PILLARS,
        dynamicObstacles,
        inst.ownerTeam,
      );
      if (hitEnv) {
        blockedProjectiles.push({ x: inst.x, y: Math.max(0.25, inst.y), z: inst.z, element: inst.element });
        inst.life = 0;
      }
    }

    // 4. Track Ice Prison expiry shatter event
    for (const inst of instances) {
      if (inst.life <= 0 && inst.ability.id === 'ice_prison') {
        shatteredPrisons.push({ x: inst.x, y: 0.9, z: inst.z });
      }
    }

    // 5. Environmental Floor Zones (Mud slow, Frost chill & ice-slip, Magma sizzling burn)
    for (const zone of zones) {
      if (zone.life <= 0) continue;
      for (const f of fighters) {
        if (f.hp <= 0) continue;
        const dist = Math.hypot(f.x - zone.x, f.z - zone.z);
        if (dist <= zone.radius) {
          if (zone.slowFactor && zone.slowFactor < 1 && (!zone.ownerTeam || f.team !== zone.ownerTeam || zone.isInteractionZone)) {
            f.moveSpeedScale = Math.min(f.moveSpeedScale, zone.slowFactor);
            f.slowTimer = Math.max(f.slowTimer, 0.25);
          }
          if (zone.markKind === 'frost' && (!zone.ownerTeam || f.team !== zone.ownerTeam)) {
            // Subtle slippery ice momentum nudge along facing direction when moving across frost
            f.knockbackVx += Math.sin(f.yaw) * 3.2 * dt;
            f.knockbackVz += Math.cos(f.yaw) * 3.2 * dt;
          }
          if (zone.damagePerSecond && zone.damagePerSecond > 0 && (!zone.ownerTeam || f.team !== zone.ownerTeam || zone.isInteractionZone)) {
            const awkResist = f.awakenedActive && f.element === 'earth' ? 0.78 : f.awakenedActive && f.element === 'water' ? 0.82 : 1.0;
            HealthSystem.applyDamage(f, zone.damagePerSecond * awkResist * dt);
          }
          if (zone.interactionType === 'steam_cloud' || zone.interactionType === 'sand_dust_vortex' || zone.interactionType === 'water_vortex') {
            f.mistTimer = Math.max(f.mistTimer, 0.25);
          }
        }
      }
    }

    return { damageEvents, blockedProjectiles, shatteredPrisons };
  },
};
