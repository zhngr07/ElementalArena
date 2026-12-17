import type { ElementId } from '../core/types.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { HealthSystem } from '../combat/HealthSystem.ts';
import type {
  ActiveElementalInstance,
  ElementalInteractionEvent,
  ElementalInteractionType,
  EnvironmentZone,
} from './ElementalTypes.ts';

interface InteractionSpec {
  type: ElementalInteractionType;
  label: string;
  markKind: EnvironmentZone['markKind'];
  duration: number;
  radius: number;
  bonusDamage: number;
  slowFactor?: number;
  slowDuration?: number;
  damagePerSecond?: number;
}

const INTERACTION_MATRIX: Record<string, InteractionSpec> = {
  'fire+water': {
    type: 'steam_cloud',
    label: 'STEAM CLOUD',
    markKind: 'wet',
    duration: 4.0,
    radius: 4.4,
    bonusDamage: 28,
  },
  'air+fire': {
    type: 'firestorm_spread',
    label: 'FIRESTORM SPREAD',
    markKind: 'scorch',
    duration: 3.4,
    radius: 5.2,
    bonusDamage: 52,
    damagePerSecond: 16,
  },
  'earth+water': {
    type: 'mud_surge',
    label: 'MUD SURGE',
    markKind: 'mud',
    duration: 4.6,
    radius: 4.2,
    bonusDamage: 18,
    slowFactor: 0.5,
    slowDuration: 2.2,
  },
  'air+water': {
    type: 'water_vortex',
    label: 'WATER VORTEX',
    markKind: 'wet',
    duration: 3.6,
    radius: 4.4,
    bonusDamage: 38,
    slowFactor: 0.72,
    slowDuration: 1.5,
  },
  'earth+fire': {
    type: 'magma_stone',
    label: 'MAGMA STONE',
    markKind: 'cracks',
    duration: 4.8,
    radius: 3.8,
    bonusDamage: 46,
    damagePerSecond: 20,
  },
  'air+earth': {
    type: 'sand_dust_vortex',
    label: 'SAND & DUST VORTEX',
    markKind: 'dust',
    duration: 3.8,
    radius: 4.6,
    bonusDamage: 32,
    slowFactor: 0.78,
    slowDuration: 1.5,
  },
};

function pairKey(a: ElementId, b: ElementId): string {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

/**
 * ElementalInteractionManager detects physical proximity/collisions between
 * active elemental abilities and residual elemental floor zones, triggering the
 * 6 cross-elemental combat reactions without duplicate activations.
 */
export const ElementalInteractionManager = {
  detectAndTrigger(
    instances: ActiveElementalInstance[],
    zones: EnvironmentZone[],
    fighters: CombatFighter[],
    allocateZoneId: () => number,
  ): {
    interactions: ElementalInteractionEvent[];
    spawnedZones: EnvironmentZone[];
  } {
    const interactions: ElementalInteractionEvent[] = [];
    const spawnedZones: EnvironmentZone[] = [];

    const isDuplicateNearby = (type: ElementalInteractionType, x: number, z: number, radius: number): boolean => {
      for (const ev of interactions) {
        if (ev.type === type && Math.hypot(ev.x - x, ev.z - z) <= radius) return true;
      }
      for (const zZone of zones) {
        if (
          zZone.isInteractionZone &&
          zZone.interactionType === type &&
          zZone.life > zZone.maxLife - 0.6 &&
          Math.hypot(zZone.x - x, zZone.z - z) <= radius
        ) {
          return true;
        }
      }
      return false;
    };

    // 1. Active Ability <-> Active Ability overlaps
    for (let i = 0; i < instances.length; i++) {
      const a = instances[i];
      if (a.life <= 0) continue;

      for (let j = i + 1; j < instances.length; j++) {
        const b = instances[j];
        if (b.life <= 0 || a.element === b.element) continue;
        if (a.reactedWithIds.has(b.instanceId) || b.reactedWithIds.has(a.instanceId)) continue;

        const reach = a.radius + b.radius + 0.75;
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        if (dist <= reach) {
          a.reactedWithIds.add(b.instanceId);
          b.reactedWithIds.add(a.instanceId);

          const spec = INTERACTION_MATRIX[pairKey(a.element, b.element)];
          if (!spec) continue;

          const mx = (a.x + b.x) * 0.5;
          const my = Math.max(0.3, (a.y + b.y) * 0.5);
          const mz = (a.z + b.z) * 0.5;
          if (isDuplicateNearby(spec.type, mx, mz, spec.radius)) continue;

          const event: ElementalInteractionEvent = {
            type: spec.type,
            label: spec.label,
            x: mx,
            y: my,
            z: mz,
            radius: spec.radius,
            duration: spec.duration,
            primaryElement: a.element,
            secondaryElement: b.element,
            bonusDamage: spec.bonusDamage,
            slowFactor: spec.slowFactor,
            slowDuration: spec.slowDuration,
          };
          interactions.push(event);

          // Apply immediate interaction impact onto nearby fighters
          for (const f of fighters) {
            if (f.hp <= 0 || f.isInvulnerable) continue;
            if (Math.hypot(f.x - mx, f.z - mz) <= spec.radius) {
              if (spec.bonusDamage > 0 && f.id !== a.ownerId) {
                HealthSystem.applyDamage(f, spec.bonusDamage);
              }
              if (spec.slowFactor && spec.slowDuration) {
                f.moveSpeedScale = Math.min(f.moveSpeedScale, spec.slowFactor);
                f.slowTimer = Math.max(f.slowTimer, spec.slowDuration);
              }
            }
          }

          // Spawn persistent environmental interaction zone
          const zone: EnvironmentZone = {
            id: allocateZoneId(),
            element: a.element,
            markKind: spec.markKind,
            x: mx,
            z: mz,
            yaw: 0,
            radius: spec.radius,
            life: spec.duration,
            maxLife: spec.duration,
            slowFactor: spec.slowFactor,
            damagePerSecond: spec.damagePerSecond,
            isInteractionZone: true,
            interactionType: spec.type,
          };
          spawnedZones.push(zone);

          // Special Fire+Air boosts Fire radius briefly
          if (spec.type === 'firestorm_spread') {
            const fireInst = a.element === 'fire' ? a : b;
            fireInst.radius *= 1.35;
            fireInst.hitbox.radius *= 1.35;
          }
        }
      }
    }

    // 2. Active Ability <-> Non-interaction Residual Floor Zone overlaps
    for (const inst of instances) {
      if (inst.life <= 0) continue;
      for (const z of zones) {
        if (z.life <= 0 || z.isInteractionZone || z.element === inst.element) continue;
        if (inst.reactedWithIds.has(z.id)) continue;

        const dist = Math.hypot(inst.x - z.x, inst.z - z.z);
        if (dist <= inst.radius + z.radius * 0.7) {
          inst.reactedWithIds.add(z.id);
          const spec = INTERACTION_MATRIX[pairKey(inst.element, z.element)];
          if (!spec) continue;
          if (isDuplicateNearby(spec.type, inst.x, inst.z, spec.radius)) continue;

          // Consume original residual zone so it transforms cleanly once
          z.life = 0;

          const event: ElementalInteractionEvent = {
            type: spec.type,
            label: spec.label,
            x: inst.x,
            y: Math.max(0.25, inst.y),
            z: inst.z,
            radius: spec.radius,
            duration: spec.duration,
            primaryElement: inst.element,
            secondaryElement: z.element,
            bonusDamage: spec.bonusDamage,
            slowFactor: spec.slowFactor,
            slowDuration: spec.slowDuration,
          };
          interactions.push(event);

          for (const f of fighters) {
            if (f.hp <= 0 || f.isInvulnerable) continue;
            if (Math.hypot(f.x - inst.x, f.z - inst.z) <= spec.radius) {
              if (spec.bonusDamage > 0 && f.id !== inst.ownerId) {
                HealthSystem.applyDamage(f, spec.bonusDamage);
              }
              if (spec.slowFactor && spec.slowDuration) {
                f.moveSpeedScale = Math.min(f.moveSpeedScale, spec.slowFactor);
                f.slowTimer = Math.max(f.slowTimer, spec.slowDuration);
              }
            }
          }

          spawnedZones.push({
            id: allocateZoneId(),
            element: inst.element,
            markKind: spec.markKind,
            x: inst.x,
            z: inst.z,
            yaw: 0,
            radius: spec.radius,
            life: spec.duration,
            maxLife: spec.duration,
            slowFactor: spec.slowFactor,
            damagePerSecond: spec.damagePerSecond,
            isInteractionZone: true,
            interactionType: spec.type,
          });
        }
      }
    }

    return { interactions, spawnedZones };
  },
};
