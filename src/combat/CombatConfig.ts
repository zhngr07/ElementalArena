import type { ElementId } from '../core/types.ts';

export interface AttackStageConfig {
  stage: 1 | 2 | 3;
  kind: 'light' | 'heavy';
  damage: number;
  cooldown: number;
  windupDuration: number;
  activeDuration: number;
  recoveryDuration: number;
  range: number;
  hitboxRadius: number;
  cosArcThreshold: number;
  knockback: number;
  stunDuration: number;
  energyCost: number;
  forwardLungeSpeed: number;
}

export interface ElementFinisherProfile {
  element: ElementId;
  bonusDamage: number;
  extraKnockback: number;
  extraStun: number;
  aoeBurstRadius: number;
  label: string;
}

export const COMBAT_CONFIG = {
  health: {
    maxHp: 1000,
    trainingRegenPerSec: 65,
  },
  energy: {
    maxEnergy: 100,
    regenPerSec: 15,
    trainingRegenPerSec: 40,
    regenDelayAfterSpend: 0.22,
  },
  block: {
    damageMitigation: 0.7, // 70% damage mitigated; fighter still takes 30%
    knockbackScale: 0.3,
    energyDrainPerSec: 8.5,
    hitEnergyCost: 8,
    minEnergyToBlock: 2.5,
    guardBreakStun: 0.55,
    perfectWindow: 0.18,
    perfectCooldown: 0.55,
    perfectEnergyReward: 10,
  },
  dodge: {
    speed: 18.0,
    duration: 0.34,
    iframeDuration: 0.26,
    perfectWindow: 0.16,
    recoveryDuration: 0.12,
    cooldown: 1.05,
    energyCost: 18,
    perfectEnergyReward: 14,
  },
  counter: {
    windowDuration: 1.4,
    damageMultiplier: 1.45,
    windupScale: 0.65,
    bonusKnockback: 4.5,
    bonusStun: 0.16,
  },
  stun: {
    lightHitStun: 0.18,
    heavyHitStun: 0.42,
    maxStunDuration: 0.85,
    recoveryDuration: 0.14,
    heavyKnockbackThreshold: 11.0,
  },
  knockback: {
    frictionDecayRate: 10.5,
    heavyVerticalPop: 2.2,
    stopThreshold: 0.06,
  },
  combo: {
    maxStages: 3,
    windowSeconds: 1.15,
    hudComboTimeoutSeconds: 2.8,
    breakerDamageMultiplier: 1.18,
    breakerGuardDrainBonus: 12,
  },
  attacks: {
    light1: {
      stage: 1,
      kind: 'light',
      damage: 34,
      cooldown: 0.38,
      windupDuration: 0.07,
      activeDuration: 0.16,
      recoveryDuration: 0.15,
      range: 3.05,
      hitboxRadius: 0.95,
      cosArcThreshold: 0.22,
      knockback: 6.5,
      stunDuration: 0.16,
      energyCost: 0,
      forwardLungeSpeed: 4.5,
    } satisfies AttackStageConfig,
    light2: {
      stage: 2,
      kind: 'light',
      damage: 42,
      cooldown: 0.4,
      windupDuration: 0.07,
      activeDuration: 0.16,
      recoveryDuration: 0.17,
      range: 3.15,
      hitboxRadius: 1.0,
      cosArcThreshold: 0.18,
      knockback: 7.8,
      stunDuration: 0.2,
      energyCost: 0,
      forwardLungeSpeed: 5.5,
    } satisfies AttackStageConfig,
    heavy: {
      stage: 3,
      kind: 'heavy',
      damage: 74,
      cooldown: 0.72,
      windupDuration: 0.16,
      activeDuration: 0.2,
      recoveryDuration: 0.28,
      range: 3.55,
      hitboxRadius: 1.18,
      cosArcThreshold: 0.12,
      knockback: 15.0,
      stunDuration: 0.42,
      energyCost: 14,
      forwardLungeSpeed: 7.2,
    } satisfies AttackStageConfig,
  },
  elementFinishers: {
    fire: {
      element: 'fire',
      bonusDamage: 24,
      extraKnockback: 3.0,
      extraStun: 0.12,
      aoeBurstRadius: 2.6,
      label: 'BLAZE FINISHER',
    },
    water: {
      element: 'water',
      bonusDamage: 16,
      extraKnockback: 2.0,
      extraStun: 0.24,
      aoeBurstRadius: 2.4,
      label: 'TIDAL CRASH',
    },
    earth: {
      element: 'earth',
      bonusDamage: 22,
      extraKnockback: 5.5,
      extraStun: 0.28,
      aoeBurstRadius: 2.8,
      label: 'SEISMIC CRUSH',
    },
    air: {
      element: 'air',
      bonusDamage: 14,
      extraKnockback: 7.5,
      extraStun: 0.16,
      aoeBurstRadius: 2.7,
      label: 'GALE TEMPEST',
    },
  } satisfies Record<ElementId, ElementFinisherProfile>,
} as const;
