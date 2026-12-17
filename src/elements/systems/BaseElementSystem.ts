import type { AbilityDefinition } from '../../abilities/AbilityTypes.ts';
import type { CombatFighter } from '../../combat/CombatTypes.ts';
import type { ActiveElementalInstance } from '../ElementalTypes.ts';

export interface ElementSystemSpawnArgs {
  instanceId: number;
  hitboxInstanceId: number;
  caster: CombatFighter;
  ability: AbilityDefinition;
  aimYaw: number;
  target?: CombatFighter;
  tintHex?: string;
  secondaryTintHex?: string;
}

export function createBaseElementalInstance(args: ElementSystemSpawnArgs): ActiveElementalInstance {
  const { instanceId, hitboxInstanceId, caster, ability, aimYaw, tintHex, secondaryTintHex } = args;
  const fwdX = Math.sin(aimYaw);
  const fwdZ = Math.cos(aimYaw);

  const isStaticCentered =
    ability.collisionBehavior === 'nova_aoe' ||
    ability.collisionBehavior === 'defensive_shield';

  const spawnDist = isStaticCentered ? 0 : ability.id === 'earth_wall' ? 3.2 : 1.15;
  const startX = caster.x + fwdX * spawnDist;
  const startZ = caster.z + fwdZ * spawnDist;
  const startY =
    ability.collisionBehavior === 'ground_wave' ||
    ability.collisionBehavior === 'blocking_wall' ||
    ability.collisionBehavior === 'vortex_aoe' ||
    ability.collisionBehavior === 'nova_aoe' ||
    ability.collisionBehavior === 'snare_prison' ||
    ability.collisionBehavior === 'defensive_shield'
      ? 0.06
      : caster.y + 1.25;

  const hitboxKind =
    ability.archetype === 'projectile'
      ? 'projectile'
      : ability.archetype === 'dash'
        ? 'dash'
        : ability.archetype === 'pillar'
          ? 'pillar'
          : ability.archetype === 'nova'
            ? 'nova'
            : 'wave';

  return {
    instanceId,
    ownerId: caster.id,
    ownerTeam: caster.team,
    element: ability.element,
    ability,
    x: startX,
    y: startY,
    z: startZ,
    vx: ability.speed > 0 && !isStaticCentered ? fwdX * ability.speed : 0,
    vy: 0,
    vz: ability.speed > 0 && !isStaticCentered ? fwdZ * ability.speed : 0,
    yaw: aimYaw,
    life: ability.effectDuration,
    maxLife: ability.effectDuration,
    radius: ability.radius,
    followOwner: ability.collisionBehavior === 'defensive_shield',
    canHit: ability.damage > 0,
    deflectsProjectiles: false,
    vortexPullStrength: 0,
    hitbox: {
      attackInstanceId: hitboxInstanceId,
      attackerId: caster.id,
      attackerTeam: caster.team,
      element: ability.element,
      kind: hitboxKind,
      abilityId: ability.id,
      originX: startX,
      originY: startY,
      originZ: startZ,
      yaw: aimYaw,
      radius: ability.radius,
      range: ability.radius,
      cosArcThreshold: -1,
      damage: ability.damage,
      knockback: ability.knockback,
      stunDuration: ability.stunDuration,
      isHeavy: true,
      isFinisher: false,
      hitTargetIds: new Set<string>(),
    },
    trailTimer: 0,
    decalTimer: 0,
    tintHex,
    secondaryTintHex,
    reactedWithIds: new Set<number>(),
  };
}
