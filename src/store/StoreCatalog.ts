import type {
  BattlePassRewardTier,
  CosmeticCategory,
  CosmeticItem,
  CurrencyPackage,
  DailyChallenge,
  RarityTier,
} from '../core/types';

export const CURRENCY_NAME = 'ELEMENTS';
export const CURRENCY_SHORT = 'ELM';

export const CATEGORY_LABELS: Record<CosmeticCategory, string> = {
  character_skins: 'Character Skins',
  ability_skins: 'Ability Skins',
  auras: 'Auras',
  emotes: 'Emotes',
  victory_animations: 'Victory Animations',
  arenas: 'Arenas',
  profile_cosmetics: 'Profile Cosmetics',
  bundles: 'Bundles',
};

export const CATEGORY_ORDER: CosmeticCategory[] = [
  'character_skins',
  'ability_skins',
  'auras',
  'emotes',
  'victory_animations',
  'arenas',
  'profile_cosmetics',
  'bundles',
];

export const RARITY_CONFIG: Record<RarityTier, { label: string; colorHex: string; borderHex: string; rank: number }> = {
  common: { label: 'Common', colorHex: '#cbd5e1', borderHex: '#64748b', rank: 1 },
  rare: { label: 'Rare', colorHex: '#38bdf8', borderHex: '#0284c7', rank: 2 },
  epic: { label: 'Epic', colorHex: '#c084fc', borderHex: '#9333ea', rank: 3 },
  legendary: { label: 'Legendary', colorHex: '#fbbf24', borderHex: '#d97706', rank: 4 },
};

export const CURRENCY_PACKAGES: CurrencyPackage[] = [
  {
    id: 'elm_pack_500',
    label: '500 ELM Pack',
    elmAmount: 500,
    bonusElm: 0,
    simulatedPriceLabel: 'Simulated · $4.99 Demo',
  },
  {
    id: 'elm_pack_1200',
    label: '1,200 ELM Pack',
    elmAmount: 1200,
    bonusElm: 150,
    simulatedPriceLabel: 'Simulated · $9.99 Demo',
    tag: 'Popular',
  },
  {
    id: 'elm_pack_2800',
    label: '2,800 ELM Pack',
    elmAmount: 2800,
    bonusElm: 400,
    simulatedPriceLabel: 'Simulated · $19.99 Demo',
  },
  {
    id: 'elm_pack_6000',
    label: '6,000 ELM Vault',
    elmAmount: 6000,
    bonusElm: 1200,
    simulatedPriceLabel: 'Simulated · $39.99 Demo',
    tag: 'Best Value',
  },
];

export const PREMIUM_PASS_PRICE_ELM = 950;
export const XP_PER_LEVEL = 100;
export const MAX_BATTLE_PASS_LEVEL = 50;

export const STORE_CATALOG: CosmeticItem[] = [
  // ================= CHARACTER SKINS (12 required elemental sets + variants) =================
  // FIRE
  {
    id: 'skin_golden_flame',
    name: 'Golden Flame',
    description: 'Sun-forged gilded plates and radiant solar flame mantle.',
    category: 'character_skins',
    rarity: 'epic',
    element: 'fire',
    priceElm: 750,
    appearance: {
      armorHex: '#b45309',
      clothHex: '#7c2d12',
      trimClothHex: '#fbbf24',
      metalHex: '#fef08a',
      primaryHex: '#f59e0b',
      glowHex: '#fde047',
      eyeHex: '#fef08a',
      ornamentStyle: 'crown',
    },
  },
  {
    id: 'skin_shadow_fire',
    name: 'Shadow Fire',
    description: 'Charred obsidian warplate infused with violet-crimson embers.',
    category: 'character_skins',
    rarity: 'legendary',
    element: 'fire',
    priceElm: 1200,
    appearance: {
      armorHex: '#18181b',
      clothHex: '#27121e',
      trimClothHex: '#be123c',
      metalHex: '#52525b',
      primaryHex: '#e11d48',
      glowHex: '#a855f7',
      eyeHex: '#fb7185',
      ornamentStyle: 'spikes',
    },
  },
  {
    id: 'skin_inferno_armor',
    name: 'Inferno Armor',
    description: 'Molten volcanic carapace forged with glowing magma seams.',
    category: 'character_skins',
    rarity: 'rare',
    element: 'fire',
    priceElm: 480,
    appearance: {
      armorHex: '#450a0a',
      clothHex: '#9a3412',
      trimClothHex: '#fb923c',
      metalHex: '#d97706',
      primaryHex: '#ea580c',
      glowHex: '#fb923c',
      eyeHex: '#fde047',
      ornamentStyle: 'pauldrons',
    },
  },
  // WATER
  {
    id: 'skin_crystal_water',
    name: 'Crystal Water',
    description: 'Translucent prism-silver regalia reflecting glacial currents.',
    category: 'character_skins',
    rarity: 'epic',
    element: 'water',
    priceElm: 750,
    appearance: {
      armorHex: '#0e7490',
      clothHex: '#164e63',
      trimClothHex: '#a5f3fc',
      metalHex: '#f0f9ff',
      primaryHex: '#06b6d4',
      glowHex: '#67e8f9',
      eyeHex: '#ecfeff',
      ornamentStyle: 'halo',
    },
  },
  {
    id: 'skin_frozen_spirit',
    name: 'Frozen Spirit',
    description: 'Ancient permafrost vestments crowned with spectral frost horns.',
    category: 'character_skins',
    rarity: 'legendary',
    element: 'water',
    priceElm: 1200,
    appearance: {
      armorHex: '#1e293b',
      clothHex: '#0f172a',
      trimClothHex: '#7dd3fc',
      metalHex: '#e0f2fe',
      primaryHex: '#38bdf8',
      glowHex: '#bae6fd',
      eyeHex: '#e0f2fe',
      ornamentStyle: 'crown',
    },
  },
  {
    id: 'skin_ocean_armor',
    name: 'Ocean Armor',
    description: 'Abyssal cobalt plate tempered beneath crushing ocean trenches.',
    category: 'character_skins',
    rarity: 'rare',
    element: 'water',
    priceElm: 450,
    appearance: {
      armorHex: '#172554',
      clothHex: '#1e3a8a',
      trimClothHex: '#38bdf8',
      metalHex: '#94a3b8',
      primaryHex: '#2563eb',
      glowHex: '#60a5fa',
      eyeHex: '#93c5fd',
      ornamentStyle: 'pauldrons',
    },
  },
  // EARTH
  {
    id: 'skin_ancient_stone',
    name: 'Ancient Stone',
    description: 'Carved sanctuary granite inscribed with moss-lit ley lines.',
    category: 'character_skins',
    rarity: 'common',
    element: 'earth',
    priceElm: 260,
    appearance: {
      armorHex: '#44403c',
      clothHex: '#292524',
      trimClothHex: '#65a30d',
      metalHex: '#a8a29e',
      primaryHex: '#84cc16',
      glowHex: '#bef264',
      eyeHex: '#d9f99d',
      ornamentStyle: 'none',
    },
  },
  {
    id: 'skin_golden_earth',
    name: 'Golden Earth',
    description: 'Royal auric marble forged from sacred deep-vein ore.',
    category: 'character_skins',
    rarity: 'epic',
    element: 'earth',
    priceElm: 780,
    appearance: {
      armorHex: '#78350f',
      clothHex: '#451a03',
      trimClothHex: '#facc15',
      metalHex: '#fde047',
      primaryHex: '#eab308',
      glowHex: '#fef08a',
      eyeHex: '#fef08a',
      ornamentStyle: 'crown',
    },
  },
  {
    id: 'skin_mountain_guardian',
    name: 'Mountain Guardian',
    description: 'Colossal obsidian-basalt bastion with glowing amber monoliths.',
    category: 'character_skins',
    rarity: 'legendary',
    element: 'earth',
    priceElm: 1200,
    appearance: {
      armorHex: '#1c1917',
      clothHex: '#3f2e21',
      trimClothHex: '#d97706',
      metalHex: '#78716c',
      primaryHex: '#f59e0b',
      glowHex: '#fb923c',
      eyeHex: '#fbbf24',
      ornamentStyle: 'pauldrons',
    },
  },
  // AIR
  {
    id: 'skin_celestial_wind',
    name: 'Celestial Wind',
    description: 'Ivory sky-silk vestments edged in radiant platinum filigree.',
    category: 'character_skins',
    rarity: 'epic',
    element: 'air',
    priceElm: 760,
    appearance: {
      armorHex: '#cbd5e1',
      clothHex: '#f1f5f9',
      trimClothHex: '#38bdf8',
      metalHex: '#fef08a',
      primaryHex: '#7dd3fc',
      glowHex: '#e0f2fe',
      eyeHex: '#ffffff',
      ornamentStyle: 'wings',
    },
  },
  {
    id: 'skin_storm_spirit',
    name: 'Storm Spirit',
    description: 'Thundercloud armor crackling with indigo gale arcs.',
    category: 'character_skins',
    rarity: 'legendary',
    element: 'air',
    priceElm: 1200,
    appearance: {
      armorHex: '#1e1b4b',
      clothHex: '#312e81',
      trimClothHex: '#67e8f9',
      metalHex: '#a5b4fc',
      primaryHex: '#6366f1',
      glowHex: '#22d3ee',
      eyeHex: '#67e8f9',
      ornamentStyle: 'wings',
    },
  },
  {
    id: 'skin_sky_guardian',
    name: 'Sky Guardian',
    description: 'High-altitude silvered gale armor built for aerial swiftness.',
    category: 'character_skins',
    rarity: 'rare',
    element: 'air',
    priceElm: 460,
    appearance: {
      armorHex: '#334155',
      clothHex: '#64748b',
      trimClothHex: '#bae6fd',
      metalHex: '#e2e8f0',
      primaryHex: '#38bdf8',
      glowHex: '#bae6fd',
      eyeHex: '#e0f2fe',
      ornamentStyle: 'halo',
    },
  },

  // ================= ABILITY SKINS =================
  {
    id: 'vfx_solar_pyre',
    name: 'Solar Flare Casting',
    description: 'Recolors Fire projectiles and waves into blinding white-gold solar plasma.',
    category: 'ability_skins',
    rarity: 'epic',
    element: 'fire',
    priceElm: 620,
    appearance: { abilityTintHex: '#f59e0b', abilitySecondaryHex: '#fef9c3' },
  },
  {
    id: 'vfx_abyssal_tide',
    name: 'Abyssal Tide Casting',
    description: 'Transforms Water surges and ice cages into luminous teal bioluminescence.',
    category: 'ability_skins',
    rarity: 'epic',
    element: 'water',
    priceElm: 620,
    appearance: { abilityTintHex: '#0d9488', abilitySecondaryHex: '#99f6e4' },
  },
  {
    id: 'vfx_emerald_monolith',
    name: 'Jade Leystone Casting',
    description: 'Infuses Earth boulders and spires with glowing emerald ley-crystal energy.',
    category: 'ability_skins',
    rarity: 'rare',
    element: 'earth',
    priceElm: 420,
    appearance: { abilityTintHex: '#10b981', abilitySecondaryHex: '#a7f3d0' },
  },
  {
    id: 'vfx_violet_tempest',
    name: 'Ion Storm Casting',
    description: 'Charges Air blasts, tornadoes, and barriers with electric violet lightning.',
    category: 'ability_skins',
    rarity: 'legendary',
    element: 'air',
    priceElm: 900,
    appearance: { abilityTintHex: '#8b5cf6', abilitySecondaryHex: '#e9d5ff' },
  },

  // ================= AURAS =================
  {
    id: 'aura_ember_halo',
    name: 'Cinder Halo Aura',
    description: 'Orbiting solar rings drifting calmly around your combat stance.',
    category: 'auras',
    rarity: 'rare',
    element: 'fire',
    priceElm: 390,
    appearance: { auraHex: '#fb923c', auraStyle: 'embers' },
  },
  {
    id: 'aura_glacial_crown',
    name: 'Glacial Crown Aura',
    description: 'Floating crystalline frost rings orbiting at shoulder height.',
    category: 'auras',
    rarity: 'epic',
    element: 'water',
    priceElm: 580,
    appearance: { auraHex: '#7dd3fc', auraStyle: 'frost' },
  },
  {
    id: 'aura_tectonic_orbit',
    name: 'Tectonic Orbit Aura',
    description: 'Levitating rune-carved stone shards circling your armor.',
    category: 'auras',
    rarity: 'rare',
    element: 'earth',
    priceElm: 390,
    appearance: { auraHex: '#f59e0b', auraStyle: 'stones' },
  },
  {
    id: 'aura_celestial_rings',
    name: 'Astral Wind Rings',
    description: 'Twin counter-rotating astral halo rings shimmering in light.',
    category: 'auras',
    rarity: 'legendary',
    element: 'all',
    priceElm: 850,
    appearance: { auraHex: '#e0f2fe', auraStyle: 'rings' },
  },

  // ================= EMOTES =================
  {
    id: 'emote_elemental_salute',
    name: 'Duelist Salute',
    description: 'Formal championship bow and raised elemental crest salute.',
    category: 'emotes',
    rarity: 'common',
    element: 'all',
    priceElm: 200,
    appearance: { emoteStyle: 'salute' },
  },
  {
    id: 'emote_arcane_channel',
    name: 'Elemental Convergence',
    description: 'Draw ambient energy upward into a hovering stance flourish.',
    category: 'emotes',
    rarity: 'rare',
    element: 'all',
    priceElm: 340,
    appearance: { emoteStyle: 'channel' },
  },

  // ================= VICTORY ANIMATIONS =================
  {
    id: 'victory_blazing_crest',
    name: 'Blazing Ascension',
    description: 'Triumphant upward thrust raising both elemental gauntlets skyward.',
    category: 'victory_animations',
    rarity: 'epic',
    element: 'all',
    priceElm: 540,
    appearance: { victoryStyle: 'blazing_crest' },
  },
  {
    id: 'victory_tempest_spin',
    name: 'Tempest Sovereign',
    description: 'Crisp ceremonial spin into a commanding guardian stance.',
    category: 'victory_animations',
    rarity: 'legendary',
    element: 'all',
    priceElm: 780,
    appearance: { victoryStyle: 'tempest_spin' },
  },

  // ================= ARENAS =================
  {
    id: 'arena_obsidian_caldera',
    name: 'Obsidian Caldera Theme',
    description: 'Recasts the Sanctuary sky, stone braziers, and torchlight into volcanic twilight.',
    category: 'arenas',
    rarity: 'epic',
    element: 'fire',
    priceElm: 680,
    appearance: {
      arenaFloorHex: '#2c1f1d',
      arenaSkyHorizonHex: '#6b2217',
      arenaFlameHex: '#ff5722',
    },
  },
  {
    id: 'arena_frozen_sanctum',
    name: 'Frozen Sanctum Theme',
    description: 'Bathes the arena stone and outer braziers in crisp glacial aurora light.',
    category: 'arenas',
    rarity: 'legendary',
    element: 'water',
    priceElm: 950,
    appearance: {
      arenaFloorHex: '#1b2b3b',
      arenaSkyHorizonHex: '#164e63',
      arenaFlameHex: '#38bdf8',
    },
  },

  // ================= PROFILE COSMETICS =================
  {
    id: 'profile_guild_vanguard',
    name: 'Vanguard Crest Frame',
    description: 'Brushed bronze nameplate frame & Challenger Vanguard title.',
    category: 'profile_cosmetics',
    rarity: 'common',
    element: 'all',
    priceElm: 180,
    appearance: { profileFrameHex: '#d99b43', profileTitle: 'Arena Vanguard' },
  },
  {
    id: 'profile_grandmaster_seal',
    name: 'Grandmaster Seal',
    description: 'Gilded royal obsidian nameplate frame & Grandmaster Sovereign title.',
    category: 'profile_cosmetics',
    rarity: 'legendary',
    element: 'all',
    priceElm: 640,
    appearance: { profileFrameHex: '#fbbf24', profileTitle: 'Elemental Sovereign' },
  },

  // ================= BUNDLES =================
  {
    id: 'bundle_shadow_pyre',
    name: 'Shadow Pyre Bundle',
    description: 'Includes Shadow Fire armor, Solar Flare Casting VFX, and Cinder Halo Aura.',
    category: 'bundles',
    rarity: 'legendary',
    element: 'fire',
    priceElm: 1650,
    bundleItemIds: ['skin_shadow_fire', 'vfx_solar_pyre', 'aura_ember_halo'],
    appearance: {
      armorHex: '#18181b',
      glowHex: '#a855f7',
      auraHex: '#fb923c',
    },
  },
  {
    id: 'bundle_glacial_sovereign',
    name: 'Glacial Sovereign Bundle',
    description: 'Includes Frozen Spirit armor, Abyssal Tide VFX, Glacial Crown Aura, and Frozen Sanctum.',
    category: 'bundles',
    rarity: 'legendary',
    element: 'water',
    priceElm: 2100,
    bundleItemIds: ['skin_frozen_spirit', 'vfx_abyssal_tide', 'aura_glacial_crown', 'arena_frozen_sanctum'],
    appearance: {
      armorHex: '#1e293b',
      glowHex: '#bae6fd',
      auraHex: '#7dd3fc',
    },
  },
];

export function buildBattlePassTiers(): BattlePassRewardTier[] {
  const tiers: BattlePassRewardTier[] = [];
  const milestonePremiumCosmetics: Record<number, string> = {
    5: 'profile_guild_vanguard',
    10: 'skin_ancient_stone',
    15: 'emote_arcane_channel',
    20: 'skin_inferno_armor',
    25: 'vfx_emerald_monolith',
    30: 'skin_ocean_armor',
    35: 'aura_tectonic_orbit',
    40: 'skin_sky_guardian',
    45: 'victory_blazing_crest',
    50: 'skin_storm_spirit',
  };
  const milestoneFreeCosmetics: Record<number, string> = {
    12: 'emote_elemental_salute',
    28: 'aura_ember_halo',
    48: 'profile_grandmaster_seal',
  };

  for (let level = 1; level <= MAX_BATTLE_PASS_LEVEL; level++) {
    const freeCosmeticId = milestoneFreeCosmetics[level];
    const premCosmeticId = milestonePremiumCosmetics[level];

    const freeElm = level % 2 === 0 ? 50 + (level >= 30 ? 25 : 0) : 25;
    const premElm = 100 + Math.floor(level / 10) * 25;

    const freeCosmetic = freeCosmeticId ? STORE_CATALOG.find((c) => c.id === freeCosmeticId) : undefined;
    const premCosmetic = premCosmeticId ? STORE_CATALOG.find((c) => c.id === premCosmeticId) : undefined;

    tiers.push({
      level,
      xpRequired: level * XP_PER_LEVEL,
      freeReward: freeCosmetic
        ? { type: 'cosmetic', cosmeticId: freeCosmetic.id, label: freeCosmetic.name }
        : { type: 'elm', elm: freeElm, label: `+${freeElm} ELM` },
      premiumReward: premCosmetic
        ? { type: 'cosmetic', cosmeticId: premCosmetic.id, label: premCosmetic.name }
        : { type: 'elm', elm: premElm, label: `+${premElm} ELM` },
    });
  }
  return tiers;
}

export const BATTLE_PASS_TIERS = buildBattlePassTiers();

export function createDefaultDailyChallenges(): DailyChallenge[] {
  return [
    {
      id: 'dc_damage_1500',
      title: 'Tactical Striker',
      description: 'Deal 1,500 cumulative combat damage in Duel or Training.',
      target: 1500,
      progress: 0,
      rewardXp: 180,
      rewardElm: 120,
      claimed: false,
    },
    {
      id: 'dc_abilities_10',
      title: 'Elemental Channeler',
      description: 'Cast 10 elemental abilities across matches.',
      target: 10,
      progress: 0,
      rewardXp: 150,
      rewardElm: 100,
      claimed: false,
    },
    {
      id: 'dc_interactions_2',
      title: 'Catalyst Master',
      description: 'Trigger 2 cross-elemental interactions (e.g. Steam Cloud, Magma Stone).',
      target: 2,
      progress: 0,
      rewardXp: 240,
      rewardElm: 180,
      claimed: false,
    },
    {
      id: 'dc_match_1',
      title: 'Arena Trial',
      description: 'Complete 1 full match in the Sanctuary Arena.',
      target: 1,
      progress: 0,
      rewardXp: 120,
      rewardElm: 90,
      claimed: false,
    },
  ];
}
