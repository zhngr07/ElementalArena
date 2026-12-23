import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { clampPointToArena } from '../physics/ArenaBounds.ts';
import type { ActiveElementalInstance, EnvironmentZone } from './ElementalTypes.ts';

/**
 * ElementalTerrainSystem enforces dynamic battlefield surface limits, drifts
 * wind-carried mist/steam/dust zones, applies wind-corridor forces to fighters
 * and projectiles, and safely prunes oldest non-interaction zones when capped.
 */
export const ElementalTerrainSystem = {
  enforceCap(zones: EnvironmentZone[], removedZoneIds: number[]): void {
    const cap = EVOLUTION_CONFIG.terrain.maxActiveZones;
    while (zones.length > cap) {
      // Prefer evicting oldest plain non-interaction zone before reaction zones
      let idx = zones.findIndex((z) => !z.isInteractionZone);
      if (idx === -1) idx = 0;
      const [evicted] = zones.splice(idx, 1);
      if (evicted) removedZoneIds.push(evicted.id);
    }
  },

  stepTerrainPhysics(
    dt: number,
    zones: EnvironmentZone[],
    fighters: CombatFighter[],
    instances: ActiveElementalInstance[],
  ): void {
    const windTurn = EVOLUTION_CONFIG.terrain.windProjectileTurnRate;
    const windForce = EVOLUTION_CONFIG.terrain.windCorridorForce;

    for (const z of zones) {
      if (z.life <= 0) continue;

      // Drift steam/mist/dust clouds pushed by wind
      if ((z.driftVx && Math.abs(z.driftVx) > 0.05) || (z.driftVz && Math.abs(z.driftVz) > 0.05)) {
        const next = clampPointToArena(z.x + (z.driftVx ?? 0) * dt, z.z + (z.driftVz ?? 0) * dt, 1.5);
        z.x = next.x;
        z.z = next.z;
        const decay = Math.exp(-1.4 * dt);
        if (z.driftVx) z.driftVx *= decay;
        if (z.driftVz) z.driftVz *= decay;
      }

      // Wind corridors gently nudge moving fighters & bend opposing projectiles
      if (z.isWindCorridor || z.interactionType === 'sand_dust_vortex') {
        const dirX = Math.sin(z.yaw);
        const dirZ = Math.cos(z.yaw);

        if (z.isWindCorridor) {
          for (const f of fighters) {
            if (f.hp <= 0 || f.isInvulnerable) continue;
            if (Math.hypot(f.x - z.x, f.z - z.z) <= z.radius) {
              const resist = f.awakenedActive && f.element === 'earth' ? 0.35 : 1.0;
              f.knockbackVx += dirX * windForce * resist * dt;
              f.knockbackVz += dirZ * windForce * resist * dt;
            }
          }
        }

        for (const inst of instances) {
          if (inst.life <= 0 || inst.ability.collisionBehavior !== 'projectile_single') continue;
          if (Math.hypot(inst.x - z.x, inst.z - z.z) <= z.radius + inst.radius) {
            inst.vx += dirX * windTurn * dt * 8.0;
            inst.vz += dirZ * windTurn * dt * 8.0;
            inst.yaw = Math.atan2(inst.vx, inst.vz);
          }
        }
      }
    }
  },
};
