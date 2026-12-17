import type { AbilityId, AbilitySlot, ElementId } from '../core/types.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';

export type AbilityArchetype = 'projectile' | 'aoe_wave' | 'dash' | 'nova' | 'shield' | 'pillar';

export type AbilityCollisionBehavior =
  | 'projectile_single'
  | 'ground_wave'
  | 'dash_body'
  | 'nova_aoe'
  | 'defensive_shield'
  | 'blocking_wall'
  | 'snare_prison'
  | 'vortex_aoe';

export type ElementalAnimationStyle =
  | 'fire_thrust'
  | 'fire_sweep'
  | 'fire_surge'
  | 'fire_eruption'
  | 'water_flow'
  | 'water_pierce'
  | 'water_ward'
  | 'water_snare'
  | 'earth_heave'
  | 'earth_raise'
  | 'earth_stomp'
  | 'earth_quake'
  | 'air_snap'
  | 'air_slipstream'
  | 'air_cyclone'
  | 'air_vortex';

export type EnvironmentMarkKind = 'scorch' | 'wet' | 'frost' | 'cracks' | 'mud' | 'dust';

export interface AbilityDefinition {
  id: AbilityId;
  element: ElementId;
  slot: AbilitySlot;
  name: string;
  description: string;
  archetype: AbilityArchetype;
  collisionBehavior: AbilityCollisionBehavior;
  visualProfile: string;
  animationStyle: ElementalAnimationStyle;
  impactResponse: string;
  castDuration: number;
  effectDuration: number;
  cooldown: number;
  energyCost: number;
  damage: number;
  knockback: number;
  stunDuration: number;
  speed: number;
  radius: number;
  range: number;
  envMarkType?: EnvironmentMarkKind;
  slowFactor?: number;
  slowDuration?: number;
  implemented: boolean;
}

export interface AbilityCooldownMap {
  Q: number;
  E: number;
  R: number;
  F: number;
}

export interface AbilityCastContext {
  caster: CombatFighter;
  casterX: number;
  casterY: number;
  casterZ: number;
  aimDirX: number;
  aimDirY: number;
  aimDirZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}
