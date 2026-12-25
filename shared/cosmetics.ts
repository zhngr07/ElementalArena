import type { ElementId } from '../src/core/types.ts';

export type PlayerTitleId =
  | 'title_initiate'
  | 'title_arena_victor'
  | 'title_flow_weaver'
  | 'title_gold_duelist'
  | 'title_colossus_breaker'
  | 'title_storm_breaker'
  | 'title_season_vanguard'
  | 'title_tournament_champion';

export type ProfileFrameId =
  | 'frame_default'
  | 'frame_bronze'
  | 'frame_silver'
  | 'frame_gold'
  | 'frame_obsidian'
  | 'frame_celestial'
  | 'frame_season_crest';

export type VictoryPoseId =
  | 'pose_guardian'
  | 'pose_ascend'
  | 'pose_blazing_crest'
  | 'pose_tempest_spin'
  | 'pose_monolith_stance';

export type HubEmoteId =
  | 'emote_salute'
  | 'emote_channel'
  | 'emote_wave'
  | 'emote_victory_cheer';

export type ColorVariantId =
  | 'var_default'
  | 'var_gilded'
  | 'var_obsidian'
  | 'var_astral';

export interface CustomizationOption<T extends string = string> {
  id: T;
  label: string;
  description: string;
  accentHex: string;
  freeDefault?: boolean;
  unlockRequirementLabel?: string;
  requiredAchievementId?: string;
  requiredSeasonRewardId?: string;
}

export const COLOR_VARIATIONS: Array<
  CustomizationOption<ColorVariantId> & { tintByElement?: Partial<Record<ElementId, string>> }
> = [
  {
    id: 'var_default',
    label: 'Canonical Palette',
    description: 'Signature Fire, Water, Earth, and Air elemental armor colors.',
    accentHex: '#d99b43',
    freeDefault: true,
  },
  {
    id: 'var_gilded',
    label: 'Sanctuary Gold Trim',
    description: 'Warm gilded crest accents preserving core elemental silhouettes.',
    accentHex: '#fbbf24',
    freeDefault: true,
  },
  {
    id: 'var_obsidian',
    label: 'Obsidian Slate',
    description: 'Charcoal-slate armor undertones highlighting glowing runes.',
    accentHex: '#64748b',
    freeDefault: true,
  },
  {
    id: 'var_astral',
    label: 'Astral Dawn',
    description: 'Luminous pale-cyan trim inspired by the Floating Citadel.',
    accentHex: '#7dd3fc',
    requiredSeasonRewardId: 'sr_tier_3',
    unlockRequirementLabel: 'Season 1 Reward (500 Season XP)',
  },
];

export const VICTORY_POSES: Array<CustomizationOption<VictoryPoseId>> = [
  {
    id: 'pose_guardian',
    label: 'Guardian Stance',
    description: 'Grounded ceremonial combat salute.',
    accentHex: '#cbd5e1',
    freeDefault: true,
  },
  {
    id: 'pose_ascend',
    label: 'Elemental Ascent',
    description: 'Steady upward channel focusing elemental energy.',
    accentHex: '#38bdf8',
    freeDefault: true,
  },
  {
    id: 'pose_blazing_crest',
    label: 'Blazing Crest',
    description: 'Triumphant twin-gauntlet skyward raise.',
    accentHex: '#f59e0b',
    freeDefault: true,
  },
  {
    id: 'pose_tempest_spin',
    label: 'Tempest Sovereign',
    description: 'Commanding turn into a regal guardian pose.',
    accentHex: '#a78bfa',
    requiredAchievementId: 'element_master_combo',
    unlockRequirementLabel: 'Unlock: Chain Tactician Achievement',
  },
  {
    id: 'pose_monolith_stance',
    label: 'Monolith Roar',
    description: 'Heavy defensive slam into resolute posture.',
    accentHex: '#ef4444',
    requiredAchievementId: 'boss_colossus_slayer',
    unlockRequirementLabel: 'Unlock: Defeat Obsidian Colossus',
  },
];

export const HUB_EMOTES: Array<CustomizationOption<HubEmoteId>> = [
  {
    id: 'emote_salute',
    label: 'Duelist Salute',
    description: 'Formal bow and raised crest.',
    accentHex: '#d99b43',
    freeDefault: true,
  },
  {
    id: 'emote_wave',
    label: 'Sanctuary Wave',
    description: 'Friendly greeting inside the Elemental Hub.',
    accentHex: '#4ade80',
    freeDefault: true,
  },
  {
    id: 'emote_channel',
    label: 'Channel Aura',
    description: 'Draws ambient elemental rings around your stance.',
    accentHex: '#38bdf8',
    freeDefault: true,
  },
  {
    id: 'emote_victory_cheer',
    label: 'Champion Cheer',
    description: 'Celebratory burst for tournament winners.',
    accentHex: '#fbbf24',
    requiredAchievementId: 'first_victory',
    unlockRequirementLabel: 'Unlock: First Spark Achievement',
  },
];

export const PROFILE_FRAMES: Array<CustomizationOption<ProfileFrameId>> = [
  {
    id: 'frame_default',
    label: 'Sanctuary Iron',
    description: 'Clean stone-charcoal border.',
    accentHex: '#64748b',
    freeDefault: true,
  },
  {
    id: 'frame_bronze',
    label: 'Forged Bronze',
    description: 'Warm bronze emblem frame.',
    accentHex: '#cd7f32',
    requiredAchievementId: 'ranked_initiate',
    unlockRequirementLabel: 'Unlock: Complete 3 Ranked Matches',
  },
  {
    id: 'frame_silver',
    label: 'Silver Glint',
    description: 'Polished silver filigree border.',
    accentHex: '#e2e8f0',
    requiredAchievementId: 'silver_ascendant',
    unlockRequirementLabel: 'Unlock: Silver Rank + 1 Win',
  },
  {
    id: 'frame_gold',
    label: 'Gilded Crest',
    description: 'Radiant gold tournament frame.',
    accentHex: '#fbbf24',
    requiredAchievementId: 'gold_duelist',
    unlockRequirementLabel: 'Unlock: Reach Gold Rank (1200+ MMR)',
  },
  {
    id: 'frame_obsidian',
    label: 'Obsidian Core',
    description: 'Magma-veined volcanic frame from the Colossus.',
    accentHex: '#f97316',
    requiredAchievementId: 'boss_colossus_slayer',
    unlockRequirementLabel: 'Unlock: Defeat Obsidian Colossus',
  },
  {
    id: 'frame_celestial',
    label: 'Celestial Tempest',
    description: 'Storm-lit platinum frame from the Sovereign.',
    accentHex: '#38bdf8',
    requiredAchievementId: 'boss_tempest_slayer',
    unlockRequirementLabel: 'Unlock: Defeat Tempest Sovereign',
  },
  {
    id: 'frame_season_crest',
    label: 'S1 Awakening Crest',
    description: 'Seasonal ornamental emblem border.',
    accentHex: '#fde047',
    requiredSeasonRewardId: 'sr_tier_4',
    unlockRequirementLabel: 'Season 1 Reward (800 Season XP)',
  },
];

export const PLAYER_TITLES: Array<CustomizationOption<PlayerTitleId>> = [
  {
    id: 'title_initiate',
    label: 'Elemental Initiate',
    description: 'Default sanctuary challenger title.',
    accentHex: '#cbd5e1',
    freeDefault: true,
  },
  {
    id: 'title_arena_victor',
    label: 'Arena Victor',
    description: 'Awarded for your first online victory.',
    accentHex: '#4ade80',
    requiredAchievementId: 'first_victory',
    unlockRequirementLabel: 'Unlock: First Spark Achievement',
  },
  {
    id: 'title_flow_weaver',
    label: 'Flow Weaver',
    description: 'Awarded for executing a 5+ hit chain.',
    accentHex: '#38bdf8',
    requiredAchievementId: 'element_master_combo',
    unlockRequirementLabel: 'Unlock: Chain Tactician Achievement',
  },
  {
    id: 'title_gold_duelist',
    label: 'Gilded Duelist',
    description: 'Awarded for reaching Gold division.',
    accentHex: '#fbbf24',
    requiredAchievementId: 'gold_duelist',
    unlockRequirementLabel: 'Unlock: Gold Standard Achievement',
  },
  {
    id: 'title_colossus_breaker',
    label: 'Colossus Breaker',
    description: 'Awarded for defeating the Obsidian Colossus.',
    accentHex: '#f97316',
    requiredAchievementId: 'boss_colossus_slayer',
    unlockRequirementLabel: 'Unlock: Defeat Obsidian Colossus',
  },
  {
    id: 'title_storm_breaker',
    label: 'Tempest Breaker',
    description: 'Awarded for defeating the Tempest Sovereign.',
    accentHex: '#22d3ee',
    requiredAchievementId: 'boss_tempest_slayer',
    unlockRequirementLabel: 'Unlock: Defeat Tempest Sovereign',
  },
  {
    id: 'title_season_vanguard',
    label: 'Awakening Vanguard',
    description: 'Season 1 milestone title.',
    accentHex: '#fde047',
    requiredSeasonRewardId: 'sr_tier_2',
    unlockRequirementLabel: 'Season 1 Reward (250 Season XP)',
  },
  {
    id: 'title_tournament_champion',
    label: 'Bracket Champion',
    description: 'Awarded to winners of official 1v1 tournaments.',
    accentHex: '#f472b6',
    requiredAchievementId: 'tournament_champion',
    unlockRequirementLabel: 'Unlock: Win a 1v1 Tournament',
  },
];

export function isOptionUnlocked(
  opt: CustomizationOption,
  unlockedAchievements: string[],
  claimedSeasonRewardIds: string[],
): boolean {
  if (opt.freeDefault) return true;
  if (opt.requiredAchievementId && unlockedAchievements.includes(opt.requiredAchievementId)) {
    return true;
  }
  if (opt.requiredSeasonRewardId && claimedSeasonRewardIds.includes(opt.requiredSeasonRewardId)) {
    return true;
  }
  return false;
}

export function getTitleLabel(id?: string | null): string {
  const found = PLAYER_TITLES.find((t) => t.id === id);
  return found ? found.label : PLAYER_TITLES[0].label;
}

export function getFrameHex(id?: string | null): string {
  const found = PROFILE_FRAMES.find((f) => f.id === id);
  return found ? found.accentHex : PROFILE_FRAMES[0].accentHex;
}

export function getColorVariantOption(id?: string | null) {
  return COLOR_VARIATIONS.find((c) => c.id === id) ?? COLOR_VARIATIONS[0];
}
