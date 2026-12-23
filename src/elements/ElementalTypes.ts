import type { AbilityId, DynamicObstacle, ElementId } from '../core/types.ts';
import type { AbilityDefinition, EnvironmentMarkKind } from '../abilities/AbilityTypes.ts';
import type { AttackHitbox, CombatFighter, DamageEvent, TeamId } from '../combat/CombatTypes.ts';

export type ElementalInteractionType =
  | 'steam_cloud'
  | 'firestorm_spread'
  | 'mud_surge'
  | 'water_vortex'
  | 'magma_stone'
  | 'sand_dust_vortex';

export interface ActiveElementalInstance {
  instanceId: number;
  ownerId: string;
  ownerTeam: TeamId;
  element: ElementId;
  ability: AbilityDefinition;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  life: number;
  maxLife: number;
  radius: number;
  followOwner: boolean;
  canHit: boolean;
  deflectsProjectiles: boolean;
  vortexPullStrength: number;
  hitbox: AttackHitbox;
  obstacle?: DynamicObstacle;
  /** Optional custom trail/decal timer */
  trailTimer: number;
  decalTimer: number;
  /** Color override from equipped Ability Skin cosmetic */
  tintHex?: string;
  secondaryTintHex?: string;
  /** Interaction deduplication key so two abilities react once */
  reactedWithIds: Set<number>;
}

export interface EnvironmentZone {
  id: number;
  element: ElementId;
  markKind: EnvironmentMarkKind;
  x: number;
  z: number;
  yaw: number;
  radius: number;
  life: number;
  maxLife: number;
  slowFactor?: number;
  damagePerSecond?: number;
  ownerTeam?: TeamId;
  sourceAbilityId?: AbilityId;
  isInteractionZone?: boolean;
  interactionType?: ElementalInteractionType;
  chainDepth?: number;
  driftVx?: number;
  driftVz?: number;
  isWindCorridor?: boolean;
}

export interface ElementalInteractionEvent {
  type: ElementalInteractionType;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  duration: number;
  primaryElement: ElementId;
  secondaryElement: ElementId;
  bonusDamage: number;
  slowFactor?: number;
  slowDuration?: number;
}

export interface ElementalStepOutput {
  spawnedInstances: ActiveElementalInstance[];
  removedInstanceIds: number[];
  spawnedZones: EnvironmentZone[];
  removedZoneIds: number[];
  interactions: ElementalInteractionEvent[];
  damageEvents: DamageEvent[];
  blockedProjectiles: Array<{ x: number; y: number; z: number; element: ElementId }>;
  shatteredPrisons: Array<{ x: number; y: number; z: number }>;
  cameraTrauma: number;
  castCompletedAbilities: Array<{ fighterId: string; ability: AbilityDefinition }>;
  castInterruptedFighterIds: string[];
}
