import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig.ts';
import type { ElementId } from '../core/types.ts';
import type { ElementalInteractionType, EnvironmentZone } from './ElementalTypes.ts';

export interface ReactionChainResult {
  id: number;
  label: string;
  interactionType: ElementalInteractionType;
  primaryElement: ElementId;
  secondaryElement: ElementId;
  x: number;
  z: number;
  radius: number;
  depth: number;
  spawnedZone?: EnvironmentZone;
  shiftedZones: number;
}

/**
 * EnvironmentalReactionSystem manages deterministic, depth-capped zone-to-zone
 * reaction chains (e.g. heated stone + water -> steam, wind pushing steam/mist,
 * earth crack + water -> mud) with strict cooldowns and anti-infinite-loop guards.
 */
export class EnvironmentalReactionSystem {
  private pairCooldowns = new Map<string, number>();

  clear(): void {
    this.pairCooldowns.clear();
  }

  tickCooldowns(dt: number): void {
    for (const [key, remaining] of this.pairCooldowns.entries()) {
      const next = remaining - dt;
      if (next <= 0) this.pairCooldowns.delete(key);
      else this.pairCooldowns.set(key, next);
    }
  }

  /**
   * Checks overlapping environmental floor zones for controlled secondary reactions.
   * Respects maxChainDepth and per-pair cooldowns to prevent infinite loops or spam.
   */
  stepChains(
    zones: EnvironmentZone[],
    allocateZoneId: () => number,
    dt: number,
  ): ReactionChainResult[] {
    this.tickCooldowns(dt);
    const results: ReactionChainResult[] = [];
    const maxDepth = EVOLUTION_CONFIG.reactions.maxChainDepth;
    const maxPerTick = EVOLUTION_CONFIG.reactions.maxSimultaneousReactionsPerTick;

    for (let i = 0; i < zones.length; i++) {
      if (results.length >= maxPerTick) break;
      const a = zones[i];
      if (a.life <= 0) continue;
      const depthA = a.chainDepth ?? 0;
      if (depthA >= maxDepth) continue;

      for (let j = i + 1; j < zones.length; j++) {
        if (results.length >= maxPerTick) break;
        const b = zones[j];
        if (b.life <= 0) continue;
        const depthB = b.chainDepth ?? 0;
        if (depthB >= maxDepth) continue;
        if (a.element === b.element && a.markKind === b.markKind) continue;

        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        if (dist > (a.radius + b.radius) * 0.65) continue;

        const nextDepth = Math.max(depthA, depthB) + 1;
        if (nextDepth > maxDepth) continue;

        // 1. Heated stone / scorch + wet/frost -> steam cloud chain
        const heatedA = a.interactionType === 'magma_stone' || (a.element === 'fire' && a.markKind === 'scorch');
        const heatedB = b.interactionType === 'magma_stone' || (b.element === 'fire' && b.markKind === 'scorch');
        const wetA = a.markKind === 'wet' || a.markKind === 'frost';
        const wetB = b.markKind === 'wet' || b.markKind === 'frost';

        if ((heatedA && wetB) || (heatedB && wetA)) {
          const key = `steam_chain:${Math.round((a.x + b.x) * 0.25)}:${Math.round((a.z + b.z) * 0.25)}`;
          if (this.pairCooldowns.has(key)) continue;
          this.pairCooldowns.set(key, 2.6);

          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          const radius = Math.min(5.2, Math.max(a.radius, b.radius) + 0.6);

          // Consume shorter-lived source so the chain resolves cleanly once
          if (a.life < b.life) a.life = 0;
          else b.life = 0;

          const spawned: EnvironmentZone = {
            id: allocateZoneId(),
            element: 'water',
            markKind: 'wet',
            x: mx,
            z: mz,
            yaw: 0,
            radius,
            life: 3.8,
            maxLife: 3.8,
            isInteractionZone: true,
            interactionType: 'steam_cloud',
            chainDepth: nextDepth,
          };
          zones.push(spawned);
          results.push({
            id: spawned.id,
            label: 'THERMAL STEAM',
            interactionType: 'steam_cloud',
            primaryElement: 'fire',
            secondaryElement: 'water',
            x: mx,
            z: mz,
            radius,
            depth: nextDepth,
            spawnedZone: spawned,
            shiftedZones: 0,
          });
          continue;
        }

        // 2. Air dust/wind corridor pushes nearby steam cloud or mist vortex across the arena
        const airA = a.element === 'air' && (a.markKind === 'dust' || a.interactionType === 'sand_dust_vortex');
        const airB = b.element === 'air' && (b.markKind === 'dust' || b.interactionType === 'sand_dust_vortex');
        const cloudA = a.interactionType === 'steam_cloud' || a.interactionType === 'water_vortex';
        const cloudB = b.interactionType === 'steam_cloud' || b.interactionType === 'water_vortex';

        if ((airA && cloudB) || (airB && cloudA)) {
          const windZone = airA ? a : b;
          const cloudZone = airA ? b : a;
          const key = `wind_shift:${cloudZone.id}`;
          if (this.pairCooldowns.has(key)) continue;
          this.pairCooldowns.set(key, 1.4);

          cloudZone.driftVx = (cloudZone.driftVx ?? 0) + Math.sin(windZone.yaw) * 4.2;
          cloudZone.driftVz = (cloudZone.driftVz ?? 0) + Math.cos(windZone.yaw) * 4.2;
          cloudZone.chainDepth = nextDepth;

          results.push({
            id: cloudZone.id,
            label: 'WIND-CARRIED MIST',
            interactionType: cloudZone.interactionType ?? 'steam_cloud',
            primaryElement: 'air',
            secondaryElement: cloudZone.element,
            x: cloudZone.x,
            z: cloudZone.z,
            radius: cloudZone.radius,
            depth: nextDepth,
            shiftedZones: 1,
          });
          continue;
        }

        // 3. Cracked earth + water -> unstable mud terrain chain
        const crackA = a.element === 'earth' && a.markKind === 'cracks' && !a.isInteractionZone;
        const crackB = b.element === 'earth' && b.markKind === 'cracks' && !b.isInteractionZone;
        if ((crackA && wetB) || (crackB && wetA)) {
          const key = `mud_chain:${Math.round((a.x + b.x) * 0.25)}:${Math.round((a.z + b.z) * 0.25)}`;
          if (this.pairCooldowns.has(key)) continue;
          this.pairCooldowns.set(key, 2.8);

          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          const radius = Math.min(4.8, Math.max(a.radius, b.radius));
          if (a.life < b.life) a.life = 0;
          else b.life = 0;

          const spawned: EnvironmentZone = {
            id: allocateZoneId(),
            element: 'earth',
            markKind: 'mud',
            x: mx,
            z: mz,
            yaw: 0,
            radius,
            life: EVOLUTION_CONFIG.reactions.rules['earth+water'].duration,
            maxLife: EVOLUTION_CONFIG.reactions.rules['earth+water'].duration,
            slowFactor: EVOLUTION_CONFIG.terrain.mudSlowFactor,
            isInteractionZone: true,
            interactionType: 'mud_surge',
            chainDepth: nextDepth,
          };
          zones.push(spawned);
          results.push({
            id: spawned.id,
            label: 'MUD TERRAIN',
            interactionType: 'mud_surge',
            primaryElement: 'earth',
            secondaryElement: 'water',
            x: mx,
            z: mz,
            radius,
            depth: nextDepth,
            spawnedZone: spawned,
            shiftedZones: 0,
          });
        }
      }
    }

    return results;
  }
}
