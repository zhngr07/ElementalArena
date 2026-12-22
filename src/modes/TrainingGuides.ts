import type { AbilityId, AbilitySlot, ElementId } from '../core/types.ts';
import { ABILITY_DEFINITIONS } from '../abilities/AbilityRegistry.ts';

export type TrainingTabId = 'movement' | 'combat' | 'abilities' | 'combos';

export interface TrainingLessonStep {
  id: string;
  keyBadge: string;
  title: string;
  description: string;
}

export interface TrainingLessonGroup {
  id: TrainingTabId;
  label: string;
  summary: string;
  steps: TrainingLessonStep[];
}

export const TRAINING_LESSONS: TrainingLessonGroup[] = [
  {
    id: 'movement',
    label: 'Movement',
    summary: 'Master positioning, evasive dashes, and arena control before engaging.',
    steps: [
      { id: 'mv-1', keyBadge: 'W A S D', title: 'Omni Locomotion', description: 'Strafe around the Practice Sentinel to read facing angles.' },
      { id: 'mv-2', keyBadge: 'Ctrl', title: 'Sprint Close', description: 'Hold Sprint to close distance after knocking an opponent back.' },
      { id: 'mv-3', keyBadge: 'Space', title: 'Arena Jump', description: 'Vault over ground ripples or clear earth hazards.' },
      { id: 'mv-4', keyBadge: 'Shift', title: 'Evasive Dash', description: 'Dash grants brief invulnerability frames. Time it against attacks for a Perfect Dodge.' },
    ],
  },
  {
    id: 'combat',
    label: 'Combat',
    summary: 'Core melee timing, guard breaks, and counter windows.',
    steps: [
      { id: 'cb-1', keyBadge: 'LMB', title: 'Light Attack Chain', description: 'Tap Left Click quickly to weave a fast 3-hit melee combo.' },
      { id: 'cb-2', keyBadge: 'Hold LMB / V', title: 'Heavy Finisher', description: 'Hold Left Click (0.22s+) or press V to launch a guard-pressuring heavy blow.' },
      { id: 'cb-3', keyBadge: 'RMB / B', title: 'Block & Perfect Guard', description: 'Hold Right Click to mitigate 70% damage. Raising guard just before impact triggers a Counter window.' },
      { id: 'cb-4', keyBadge: 'Arena Props', title: 'Destructible Synergy', description: 'Shatter crystals and urns during fights for +12 bonus energy bursts.' },
    ],
  },
  {
    id: 'abilities',
    label: 'Abilities',
    summary: 'Inspect live damage, energy cost, and cooldown for every slot.',
    steps: [],
  },
  {
    id: 'combos',
    label: 'Combos',
    summary: 'Combine melee strings with elemental interactions for bonus pressure.',
    steps: [
      { id: 'cm-1', keyBadge: 'LMB -> Q', title: 'Poke Cancel', description: 'Open with a quick light tap, then launch your Q projectile while the foe reels.' },
      { id: 'cm-2', keyBadge: 'Shift -> V', title: 'Evade Punish', description: 'Perfect Dodge an attack to open a Counter window, then slam a heavy hit.' },
      { id: 'cm-3', keyBadge: 'E -> R', title: 'Control Into Finisher', description: 'Chain your utility ability with your signature control skill to lock movement.' },
      { id: 'cm-4', keyBadge: 'Fire + Water', title: 'Elemental Reactions', description: 'Opposing elements collide for Steam, Frozen Burst, Mud Slow, or Dust Cloud effects.' },
    ],
  },
];

export interface TrainingAbilityDetail {
  id: AbilityId;
  slot: AbilitySlot;
  name: string;
  description: string;
  damage: number;
  energyCost: number;
  cooldownSeconds: number;
  range: number;
}

const SLOT_ORDER: AbilitySlot[] = ['Q', 'E', 'R', 'F'];

export function getTrainingAbilityDetails(element: ElementId): TrainingAbilityDetail[] {
  return Object.values(ABILITY_DEFINITIONS)
    .filter((def) => def.element === element)
    .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
    .map((def) => ({
      id: def.id,
      slot: def.slot,
      name: def.name,
      description: def.description,
      damage: def.damage,
      energyCost: def.energyCost,
      cooldownSeconds: def.cooldown,
      range: def.range,
    }));
}
