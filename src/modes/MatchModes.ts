import type { AIDifficultyTier, ElementId, GameMode } from '../core/types';
import { ELEMENT_ORDER } from '../elements/ElementDefinitions';

export interface MatchModeConfig {
  id: GameMode;
  label: string;
  shortTag: string;
  description: string;
  durationSeconds: number;
  hasTimer: boolean;
  totalRounds: number;
  objectiveLabel: string | null;
}

export const MATCH_MODE_CONFIGS: Record<GameMode, MatchModeConfig> = {
  duel: {
    id: 'duel',
    label: 'Standard Duel',
    shortTag: '1v1 Duel',
    description: 'Classic 3-minute 1v1 elemental showdown against your chosen AI personality and tier.',
    durationSeconds: 180,
    hasTimer: true,
    totalRounds: 1,
    objectiveLabel: null,
  },
  survival: {
    id: 'survival',
    label: 'Survival',
    shortTag: '3-Round Gauntlet',
    description: 'Face 3 consecutive AI challengers with partial HP & full energy recovery between rounds.',
    durationSeconds: 240,
    hasTimer: true,
    totalRounds: 3,
    objectiveLabel: 'Defeat 3 consecutive challengers',
  },
  challenge: {
    id: 'challenge',
    label: 'Challenge',
    shortTag: 'Tactical Trial',
    description: 'Victory requires defeating the opponent AND completing 2 Perfect Counters or Elemental Combos.',
    durationSeconds: 150,
    hasTimer: true,
    totalRounds: 1,
    objectiveLabel: 'Win + land 2 Counters or Elemental Interactions',
  },
  elemental_trial: {
    id: 'elemental_trial',
    label: 'Elemental Trial',
    shortTag: '4-Element Gauntlet',
    description: 'Conquer wardens of all four elements (Fire, Water, Earth, Air) in a master gauntlet.',
    durationSeconds: 300,
    hasTimer: true,
    totalRounds: 4,
    objectiveLabel: 'Conquer all 4 elemental wardens',
  },
  endurance: {
    id: 'endurance',
    label: 'Endurance',
    shortTag: 'Escalating AI',
    description: 'Outlast 3 escalating waves as opponent difficulty climbs from Fighter to Champion.',
    durationSeconds: 270,
    hasTimer: true,
    totalRounds: 3,
    objectiveLabel: 'Survive 3 escalating AI tier waves',
  },
  training: {
    id: 'training',
    label: 'Training Mode',
    shortTag: 'Practice',
    description: 'Timer-free sandbox with dummy behavior modes, live DPS, combo counter, and instant reset.',
    durationSeconds: 0,
    hasTimer: false,
    totalRounds: 1,
    objectiveLabel: 'Free practice — switch dummy modes anytime',
  },
  online: {
    id: 'online',
    label: 'Online 1v1',
    shortTag: 'Ranked / Private',
    description: 'Real-time server-authoritative 1v1 elemental battle against another live player.',
    durationSeconds: 180,
    hasTimer: true,
    totalRounds: 1,
    objectiveLabel: 'Defeat your online rival before time expires',
  },
  boss: {
    id: 'boss',
    label: 'PvE Boss Trial',
    shortTag: 'Boss Raid (Solo)',
    description: 'Confront colossal multi-phase guardians with telegraphed attacks and exclusive rewards.',
    durationSeconds: 240,
    hasTimer: true,
    totalRounds: 1,
    objectiveLabel: 'Survive 3 boss phases and defeat the Guardian',
  },
};

export const SELECTABLE_PLAY_MODES: GameMode[] = [
  'duel',
  'survival',
  'challenge',
  'elemental_trial',
  'endurance',
  'training',
];

export function getElementForTrialRound(playerElement: ElementId, roundIndex1Based: number): ElementId {
  const startIdx = (ELEMENT_ORDER.indexOf(playerElement) + 1) % ELEMENT_ORDER.length;
  return ELEMENT_ORDER[(startIdx + roundIndex1Based - 1) % ELEMENT_ORDER.length];
}

export function getTierForEnduranceRound(baseTier: AIDifficultyTier, roundIndex1Based: number): AIDifficultyTier {
  const order: AIDifficultyTier[] = ['beginner', 'fighter', 'elite', 'champion', 'elemental_master'];
  const idx = Math.max(0, order.indexOf(baseTier));
  return order[Math.min(order.length - 1, idx + (roundIndex1Based - 1))];
}
