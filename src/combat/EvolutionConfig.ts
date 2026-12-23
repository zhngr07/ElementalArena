import type { ElementId } from '../core/types.ts';
import type { ElementalInteractionType } from '../elements/ElementalTypes.ts';
import type { EnvironmentMarkKind } from '../abilities/AbilityTypes.ts';

export type UltimateAbilityId =
  | 'inferno_ascension'
  | 'absolute_zero'
  | 'titans_wrath'
  | 'divine_tempest';

export type TrapKind = 'flame_seal' | 'frost_seal' | 'stone_snare' | 'wind_seal';

export interface ReactionRuleConfig {
  type: ElementalInteractionType;
  label: string;
  markKind: EnvironmentMarkKind;
  duration: number;
  radius: number;
  bonusDamage: number;
  cooldownSec: number;
  slowFactor?: number;
  slowDuration?: number;
  damagePerSecond?: number;
  visibilityDisrupt?: boolean;
  windSpreadMultiplier?: number;
  maxChainDepth: number;
}

export interface TrapConfig {
  kind: TrapKind;
  element: ElementId;
  name: string;
  energyCost: number;
  cooldown: number;
  placementDistance: number;
  activationRadius: number;
  armingDelay: number;
  duration: number;
  maxActivePerPlayer: number;
  hp: number;
  damage: number;
  knockback: number;
  slowFactor?: number;
  slowDuration?: number;
  stunDuration?: number;
  burnDps?: number;
  burnDuration?: number;
}

export interface DecoyConfig {
  element: ElementId;
  name: string;
  energyCost: number;
  cooldown: number;
  duration: number;
  maxActivePerPlayer: number;
  spawnOffset: number;
  driftSpeed: number;
}

export interface AwakeningConfig {
  element: ElementId;
  name: string;
  duration: number;
  chargeMax: number;
  damageBonusPct: number;
  damageReductionPct: number;
  moveSpeedBonusPct: number;
  energyRegenBonusPct: number;
  abilityCooldownScale: number;
  knockbackResist: number;
  auraHex: string;
  accentHex: string;
}

export interface UltimateConfig {
  id: UltimateAbilityId;
  element: ElementId;
  name: string;
  description: string;
  chargeMax: number;
  startupSec: number;
  activeSec: number;
  recoverySec: number;
  radius: number;
  damage: number;
  tickDamage: number;
  knockback: number;
  stunDuration: number;
  slowFactor?: number;
  slowDuration?: number;
  primaryHex: string;
  secondaryHex: string;
  cameraTrauma: number;
}

/**
 * Centralized balance & gameplay configuration for ELEMENTAL ARENA — COMBAT EVOLUTION 1.2.
 * Shared identically by client simulation and authoritative Node.js multiplayer server.
 */
export const EVOLUTION_CONFIG = {
  terrain: {
    maxActiveZones: 18,
    maxActiveWindCorridors: 3,
    heatedGroundDuration: 5.0,
    heatedGroundDps: 14,
    mudSlowFactor: 0.56,
    frostSlipForce: 3.4,
    windCorridorForce: 11.5,
    windProjectileTurnRate: 1.9,
    dustVisibilityRadius: 4.8,
  },

  reactions: {
    maxChainDepth: 2,
    maxSimultaneousReactionsPerTick: 4,
    globalCooldownSec: 0.55,
    rules: {
      'fire+water': {
        type: 'steam_cloud',
        label: 'STEAM CLOUD',
        markKind: 'wet',
        duration: 4.4,
        radius: 4.6,
        bonusDamage: 28,
        cooldownSec: 1.4,
        visibilityDisrupt: true,
        maxChainDepth: 2,
      },
      'air+fire': {
        type: 'firestorm_spread',
        label: 'FIRESTORM SPREAD',
        markKind: 'scorch',
        duration: 3.6,
        radius: 5.4,
        bonusDamage: 48,
        cooldownSec: 1.5,
        damagePerSecond: 16,
        windSpreadMultiplier: 1.32,
        maxChainDepth: 2,
      },
      'earth+water': {
        type: 'mud_surge',
        label: 'MUD SURGE',
        markKind: 'mud',
        duration: 4.8,
        radius: 4.4,
        bonusDamage: 18,
        cooldownSec: 1.4,
        slowFactor: 0.52,
        slowDuration: 2.2,
        maxChainDepth: 2,
      },
      'air+water': {
        type: 'water_vortex',
        label: 'MIST VORTEX',
        markKind: 'wet',
        duration: 3.8,
        radius: 4.6,
        bonusDamage: 36,
        cooldownSec: 1.4,
        slowFactor: 0.72,
        slowDuration: 1.6,
        visibilityDisrupt: true,
        maxChainDepth: 2,
      },
      'earth+fire': {
        type: 'magma_stone',
        label: 'HEATED STONE',
        markKind: 'cracks',
        duration: 5.0,
        radius: 4.0,
        bonusDamage: 44,
        cooldownSec: 1.6,
        damagePerSecond: 18,
        maxChainDepth: 2,
      },
      'air+earth': {
        type: 'sand_dust_vortex',
        label: 'DUST VORTEX',
        markKind: 'dust',
        duration: 4.0,
        radius: 4.8,
        bonusDamage: 30,
        cooldownSec: 1.5,
        slowFactor: 0.78,
        slowDuration: 1.5,
        visibilityDisrupt: true,
        maxChainDepth: 2,
      },
    } as Record<string, ReactionRuleConfig>,
  },

  destructibles: {
    earthVsBoulderMultiplier: 1.65,
    fireHeatBoulderRadius: 3.8,
    fireHeatBoulderDuration: 4.8,
    waterWetRadius: 4.0,
    waterWetDuration: 4.2,
    airPushRadius: 4.6,
    airPushForce: 10.5,
    maxDebrisPool: 42,
    debrisLifeSec: 1.6,
  },

  meterCharge: {
    awakeningMax: 100,
    ultimateMax: 100,
    perHitDealtAwakening: 8,
    perHitDealtUltimate: 9,
    perHeavyHitBonusUltimate: 4,
    perDamageTakenRatio: 0.045,
    perPerfectDefenseAwakening: 16,
    perPerfectDefenseUltimate: 15,
    perReactionAwakening: 12,
    perReactionUltimate: 14,
    perTrapTriggerUltimate: 10,
    perPropBreakUltimate: 6,
    /** Prevents spamming identical light hits/reactions to infinitely farm meters */
    antiFarmWindowSec: 2.0,
    antiFarmMaxFullHits: 5,
    antiFarmDiminishScale: 0.35,
  },

  traps: {
    globalMaxActive: 8,
    fire: {
      kind: 'flame_seal',
      element: 'fire',
      name: 'Flame Seal',
      energyCost: 18,
      cooldown: 7.5,
      placementDistance: 3.4,
      activationRadius: 2.15,
      armingDelay: 0.55,
      duration: 11.0,
      maxActivePerPlayer: 2,
      hp: 45,
      damage: 58,
      knockback: 9.5,
      burnDps: 12,
      burnDuration: 2.5,
    },
    water: {
      kind: 'frost_seal',
      element: 'water',
      name: 'Frost Seal',
      energyCost: 18,
      cooldown: 7.5,
      placementDistance: 3.4,
      activationRadius: 2.25,
      armingDelay: 0.55,
      duration: 11.0,
      maxActivePerPlayer: 2,
      hp: 45,
      damage: 42,
      knockback: 5.5,
      slowFactor: 0.48,
      slowDuration: 2.4,
    },
    earth: {
      kind: 'stone_snare',
      element: 'earth',
      name: 'Stone Snare',
      energyCost: 20,
      cooldown: 8.5,
      placementDistance: 3.6,
      activationRadius: 2.1,
      armingDelay: 0.6,
      duration: 12.0,
      maxActivePerPlayer: 2,
      hp: 65,
      damage: 48,
      knockback: 4.0,
      slowFactor: 0.32,
      slowDuration: 1.8,
      stunDuration: 0.55,
    },
    air: {
      kind: 'wind_seal',
      element: 'air',
      name: 'Wind Seal',
      energyCost: 16,
      cooldown: 7.0,
      placementDistance: 3.4,
      activationRadius: 2.4,
      armingDelay: 0.45,
      duration: 10.5,
      maxActivePerPlayer: 2,
      hp: 40,
      damage: 38,
      knockback: 18.5,
      stunDuration: 0.25,
    },
  } as { globalMaxActive: number } & Record<ElementId, TrapConfig>,

  decoys: {
    globalMaxActive: 6,
    fire: {
      element: 'fire',
      name: 'Flame Mirage',
      energyCost: 16,
      cooldown: 9.0,
      duration: 4.2,
      maxActivePerPlayer: 1,
      spawnOffset: 1.9,
      driftSpeed: 3.6,
    },
    water: {
      element: 'water',
      name: 'Mirror Tide',
      energyCost: 16,
      cooldown: 9.0,
      duration: 4.6,
      maxActivePerPlayer: 1,
      spawnOffset: 2.0,
      driftSpeed: 2.8,
    },
    earth: {
      element: 'earth',
      name: 'Stone Effigy',
      energyCost: 18,
      cooldown: 10.0,
      duration: 5.0,
      maxActivePerPlayer: 1,
      spawnOffset: 1.7,
      driftSpeed: 0.9,
    },
    air: {
      element: 'air',
      name: 'Gale Afterimage',
      energyCost: 15,
      cooldown: 8.5,
      duration: 3.8,
      maxActivePerPlayer: 1,
      spawnOffset: 2.2,
      driftSpeed: 4.4,
    },
  } as { globalMaxActive: number } & Record<ElementId, DecoyConfig>,

  awakening: {
    fire: {
      element: 'fire',
      name: 'Ember Overdrive',
      duration: 9.0,
      chargeMax: 100,
      damageBonusPct: 0.14,
      damageReductionPct: 0.04,
      moveSpeedBonusPct: 0.08,
      energyRegenBonusPct: 0.22,
      abilityCooldownScale: 0.85,
      knockbackResist: 0.12,
      auraHex: '#f97316',
      accentHex: '#fde047',
    },
    water: {
      element: 'water',
      name: 'Tidal Clarity',
      duration: 9.5,
      chargeMax: 100,
      damageBonusPct: 0.06,
      damageReductionPct: 0.18,
      moveSpeedBonusPct: 0.06,
      energyRegenBonusPct: 0.3,
      abilityCooldownScale: 0.88,
      knockbackResist: 0.2,
      auraHex: '#38bdf8',
      accentHex: '#e0f2fe',
    },
    earth: {
      element: 'earth',
      name: 'Bastion Form',
      duration: 10.0,
      chargeMax: 100,
      damageBonusPct: 0.09,
      damageReductionPct: 0.22,
      moveSpeedBonusPct: 0.0,
      energyRegenBonusPct: 0.15,
      abilityCooldownScale: 0.92,
      knockbackResist: 0.55,
      auraHex: '#d97706',
      accentHex: '#fde68a',
    },
    air: {
      element: 'air',
      name: 'Zephyr Ascent',
      duration: 9.0,
      chargeMax: 100,
      damageBonusPct: 0.08,
      damageReductionPct: 0.08,
      moveSpeedBonusPct: 0.18,
      energyRegenBonusPct: 0.25,
      abilityCooldownScale: 0.82,
      knockbackResist: 0.08,
      auraHex: '#bae6fd',
      accentHex: '#f1f5f9',
    },
  } as Record<ElementId, AwakeningConfig>,

  ultimates: {
    fire: {
      id: 'inferno_ascension',
      element: 'fire',
      name: 'Inferno Ascension',
      description: 'Ignite into a solar eruption, launching an expanding ring of molten flame.',
      chargeMax: 100,
      startupSec: 0.55,
      activeSec: 1.35,
      recoverySec: 0.55,
      radius: 9.2,
      damage: 210,
      tickDamage: 32,
      knockback: 22,
      stunDuration: 0.65,
      primaryHex: '#ea580c',
      secondaryHex: '#fde047',
      cameraTrauma: 0.72,
    },
    water: {
      id: 'absolute_zero',
      element: 'water',
      name: 'Absolute Zero',
      description: 'Unleash a glacial whiteout storm that chills, slows, and shatters nearby foes.',
      chargeMax: 100,
      startupSec: 0.52,
      activeSec: 1.6,
      recoverySec: 0.5,
      radius: 9.6,
      damage: 185,
      tickDamage: 24,
      knockback: 14,
      stunDuration: 0.82,
      slowFactor: 0.4,
      slowDuration: 2.8,
      primaryHex: '#0284c7',
      secondaryHex: '#e0f2fe',
      cameraTrauma: 0.62,
    },
    earth: {
      id: 'titans_wrath',
      element: 'earth',
      name: "Titan's Wrath",
      description: 'Shatter the arena floor in a ring of colossal basalt monoliths.',
      chargeMax: 100,
      startupSec: 0.62,
      activeSec: 1.3,
      recoverySec: 0.62,
      radius: 9.0,
      damage: 225,
      tickDamage: 28,
      knockback: 24,
      stunDuration: 0.9,
      primaryHex: '#b45309',
      secondaryHex: '#fde68a',
      cameraTrauma: 0.85,
    },
    air: {
      id: 'divine_tempest',
      element: 'air',
      name: 'Divine Tempest',
      description: 'Summon a soaring sky vortex that pulls, whirls, and hurls opponents away.',
      chargeMax: 100,
      startupSec: 0.45,
      activeSec: 1.75,
      recoverySec: 0.48,
      radius: 10.2,
      damage: 190,
      tickDamage: 26,
      knockback: 26,
      stunDuration: 0.55,
      slowFactor: 0.68,
      slowDuration: 1.8,
      primaryHex: '#38bdf8',
      secondaryHex: '#f8fafc',
      cameraTrauma: 0.66,
    },
  } as Record<ElementId, UltimateConfig>,
} as const;

export function getElementPairKey(a: ElementId, b: ElementId): string {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}
