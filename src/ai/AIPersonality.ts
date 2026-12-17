import type { AIDifficultyTier, AIPersonalityId } from '../core/types';

export interface AIPersonalityProfile {
  id: AIPersonalityId;
  name: string;
  title: string;
  description: string;
  preferredMinRange: number;
  preferredMaxRange: number;
  aggression: number; // 0..1
  defenseBias: number; // 0..1
  dodgeBias: number; // 0..1
  abilityBias: number; // 0..1
  comboFollowupChance: number; // 0..1
  feintChance: number; // 0..1
  interruptBias: number; // 0..1
  strafeSwitchChance: number; // 0..1
  energyReserveMin: number;
  retreatHpThreshold: number;
  adaptsToPatterns: boolean;
}

export interface AIDifficultyTuning {
  id: AIDifficultyTier;
  label: string;
  decisionIntervalScale: number; // lower = faster reactions
  reactionChanceScale: number; // 0..1 multiplier on defensive/counter reactions
  counterExecutionChance: number; // likelihood of immediately countering after perfect guard/dodge
  abilityUsageScale: number;
  comboCommitScale: number;
  patternMemoryWeight: number;
}

export const AI_PERSONALITY_ORDER: AIPersonalityId[] = [
  'aggressor',
  'defender',
  'tactician',
  'trickster',
  'master',
];

export const AI_PERSONALITIES: Record<AIPersonalityId, AIPersonalityProfile> = {
  aggressor: {
    id: 'aggressor',
    name: 'The Aggressor',
    title: 'Relentless Rusher',
    description: 'Pressures relentlessly at close quarters, chains combos, interrupts casts, and rarely retreats.',
    preferredMinRange: 1.8,
    preferredMaxRange: 3.1,
    aggression: 0.94,
    defenseBias: 0.22,
    dodgeBias: 0.36,
    abilityBias: 0.56,
    comboFollowupChance: 0.86,
    feintChance: 0.08,
    interruptBias: 0.82,
    strafeSwitchChance: 0.28,
    energyReserveMin: 12,
    retreatHpThreshold: 0.1,
    adaptsToPatterns: false,
  },
  defender: {
    id: 'defender',
    name: 'The Defender',
    title: 'Iron Bastion',
    description: 'Holds disciplined guard spacing, blocks and dodges frequently, and punishes reckless strikes with counters.',
    preferredMinRange: 3.8,
    preferredMaxRange: 6.4,
    aggression: 0.38,
    defenseBias: 0.88,
    dodgeBias: 0.62,
    abilityBias: 0.48,
    comboFollowupChance: 0.46,
    feintChance: 0.06,
    interruptBias: 0.45,
    strafeSwitchChance: 0.35,
    energyReserveMin: 24,
    retreatHpThreshold: 0.38,
    adaptsToPatterns: true,
  },
  tactician: {
    id: 'tactician',
    name: 'The Tactician',
    title: 'Arcane Strategist',
    description: 'Controls mid-range spacing, conserves energy, times elemental abilities, and studies repeated player patterns.',
    preferredMinRange: 6.2,
    preferredMaxRange: 10.5,
    aggression: 0.58,
    defenseBias: 0.56,
    dodgeBias: 0.58,
    abilityBias: 0.84,
    comboFollowupChance: 0.64,
    feintChance: 0.14,
    interruptBias: 0.66,
    strafeSwitchChance: 0.72,
    energyReserveMin: 30,
    retreatHpThreshold: 0.32,
    adaptsToPatterns: true,
  },
  trickster: {
    id: 'trickster',
    name: 'The Trickster',
    title: 'Phantom Duelist',
    description: 'Alternates close and ranged pacing, uses animation feints, erratic strafing, and staggered strike timing.',
    preferredMinRange: 2.5,
    preferredMaxRange: 9.5,
    aggression: 0.7,
    defenseBias: 0.42,
    dodgeBias: 0.78,
    abilityBias: 0.68,
    comboFollowupChance: 0.62,
    feintChance: 0.44,
    interruptBias: 0.58,
    strafeSwitchChance: 0.88,
    energyReserveMin: 18,
    retreatHpThreshold: 0.25,
    adaptsToPatterns: false,
  },
  master: {
    id: 'master',
    name: 'The Master',
    title: 'Grand Arbiter',
    description: 'Dynamically shifts between pressure, counters, and elemental zoning while adapting to player habits.',
    preferredMinRange: 3.0,
    preferredMaxRange: 8.0,
    aggression: 0.82,
    defenseBias: 0.78,
    dodgeBias: 0.8,
    abilityBias: 0.82,
    comboFollowupChance: 0.85,
    feintChance: 0.28,
    interruptBias: 0.85,
    strafeSwitchChance: 0.68,
    energyReserveMin: 22,
    retreatHpThreshold: 0.26,
    adaptsToPatterns: true,
  },
};

export const AI_DIFFICULTY_TUNINGS: Record<AIDifficultyTier, AIDifficultyTuning> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    decisionIntervalScale: 1.48,
    reactionChanceScale: 0.38,
    counterExecutionChance: 0.15,
    abilityUsageScale: 0.52,
    comboCommitScale: 0.45,
    patternMemoryWeight: 0.15,
  },
  fighter: {
    id: 'fighter',
    label: 'Fighter',
    decisionIntervalScale: 1.0,
    reactionChanceScale: 0.68,
    counterExecutionChance: 0.48,
    abilityUsageScale: 0.78,
    comboCommitScale: 0.72,
    patternMemoryWeight: 0.45,
  },
  elite: {
    id: 'elite',
    label: 'Elite',
    decisionIntervalScale: 0.78,
    reactionChanceScale: 0.86,
    counterExecutionChance: 0.74,
    abilityUsageScale: 0.94,
    comboCommitScale: 0.88,
    patternMemoryWeight: 0.75,
  },
  champion: {
    id: 'champion',
    label: 'Champion',
    decisionIntervalScale: 0.62,
    reactionChanceScale: 0.96,
    counterExecutionChance: 0.88,
    abilityUsageScale: 1.05,
    comboCommitScale: 0.96,
    patternMemoryWeight: 0.92,
  },
  elemental_master: {
    id: 'elemental_master',
    label: 'Elemental Master',
    decisionIntervalScale: 0.48,
    reactionChanceScale: 1.05,
    counterExecutionChance: 0.98,
    abilityUsageScale: 1.15,
    comboCommitScale: 1.04,
    patternMemoryWeight: 1.0,
  },
};
