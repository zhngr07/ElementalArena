import type { AbilityId, AbilitySlot, ElementId, FighterActionState, HitReactionType } from '../core/types.ts';
import type { AttackStageConfig } from './CombatConfig.ts';

export type TeamId = 'team_a' | 'team_b';

export type AttackPhase = 'idle' | 'windup' | 'active' | 'recovery';

export interface ActiveMeleeAttack {
  attackInstanceId: number;
  config: AttackStageConfig;
  comboStage: 1 | 2 | 3;
  isFinisher: boolean;
  isCounter?: boolean;
  isBreaker?: boolean;
  routeLabel?: string;
  phase: AttackPhase;
  phaseTimer: number;
  hitTargetIds: Set<string>;
}

export interface ComboTrackerState {
  stage: number; // 0 = idle, 1 = light1, 2 = light2, 3 = heavy finisher
  windowTimer: number;
  totalHits: number;
  maxCombo: number;
  lastFinisherElement: ElementId | null;
  finisherFlashTimer: number;
  routeLabel: string | null;
  routeTimer: number;
}

export interface FighterCooldownState {
  attack: number;
  dodge: number;
  abilities: Record<AbilitySlot, number>;
}

export interface CombatFighter {
  id: string;
  team: TeamId;
  name: string;
  element: ElementId;

  // Spatial kinematics synced from physics body
  x: number;
  y: number;
  z: number;
  yaw: number;
  grounded: boolean;

  // Health & Energy
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  energyRegenDelay: number;

  // Combat Status & Timers
  actionState: FighterActionState;
  lastHitReaction: HitReactionType | null;
  isBlocking: boolean;
  isInvulnerable: boolean;
  iframeTimer: number;
  dodgeTimer: number;
  dodgeRecoveryTimer: number;
  perfectDodgeTimer: number;
  perfectBlockTimer: number;
  perfectBlockCooldown: number;
  counterWindowTimer: number;
  abilityRecoveryTimer: number;
  stunTimer: number;
  stunRecoveryTimer: number;
  hitReactionTimer: number;
  knockbackTimer: number;
  landTimer: number;
  castTimer: number;
  shieldTimer: number;
  shieldAmount: number;

  // Prototype 0.5 Casting & Elemental Statuses
  castingSlot: AbilitySlot | null;
  castingAbilityId: AbilityId | null;
  castingTimer: number;
  castingTotal: number;
  castAimYaw: number;
  castInterruptedTimer: number;
  moveSpeedScale: number;
  slowTimer: number;
  prisonTimer: number;
  mistTimer: number;

  // Knockback & Lunge velocity
  knockbackVx: number;
  knockbackVy: number;
  knockbackVz: number;

  // Sub-states
  cooldowns: FighterCooldownState;
  combo: ComboTrackerState;
  activeAttack: ActiveMeleeAttack | null;

  // Match telemetry stats
  damageDealt: number;
  damageTaken: number;
  abilitiesCast: number;
  hitsLanded: number;
  perfectBlocks: number;
  perfectDodges: number;
  countersLanded: number;

  // Combat Evolution 1.2 state (optional for backwards compatibility with fixtures)
  trapCooldown?: number;
  decoyCooldown?: number;
  burnDps?: number;
  burnTimer?: number;
  awakeningMeter?: number;
  awakenedActive?: boolean;
  awakenedTimer?: number;
  awakenedDuration?: number;
  ultimateMeter?: number;
  ultimateId?: 'inferno_ascension' | 'absolute_zero' | 'titans_wrath' | 'divine_tempest' | null;
  ultimatePhase?: 'none' | 'startup' | 'active' | 'recovery';
  ultimateTimer?: number;
  ultimateHitApplied?: boolean;
  ultimateTickAccum?: number;
  lastChargeTargetId?: string;
  lastChargeTimestamp?: number;
  lastChargeStreak?: number;
}

export interface AttackHitbox {
  attackInstanceId: number;
  attackerId: string;
  attackerTeam: TeamId;
  element: ElementId;
  kind: 'melee' | 'projectile' | 'wave' | 'nova' | 'pillar' | 'dash';
  abilityId?: AbilityId;
  originX: number;
  originY: number;
  originZ: number;
  yaw: number;
  radius: number;
  range: number;
  cosArcThreshold: number; // -1 for full 360 spheres/novas
  damage: number;
  knockback: number;
  stunDuration: number;
  isHeavy: boolean;
  isFinisher: boolean;
  isCounter?: boolean;
  isBreaker?: boolean;
  finisherLabel?: string;
  hitTargetIds: Set<string>;
}

export interface DamageEvent {
  attackerId: string;
  targetId: string;
  element: ElementId;
  rawDamage: number;
  appliedDamage: number;
  shieldAbsorbed: number;
  blocked: boolean;
  perfectBlock?: boolean;
  guardBroken: boolean;
  dodged: boolean;
  perfectDodge?: boolean;
  isCounter?: boolean;
  isHeavy: boolean;
  isFinisher: boolean;
  finisherLabel?: string;
  hitReaction?: HitReactionType;
  stunApplied: number;
  knockbackX: number;
  knockbackY: number;
  knockbackZ: number;
  heavyKnockback: boolean;
  causedKO: boolean;
  hitX: number;
  hitY: number;
  hitZ: number;
}
