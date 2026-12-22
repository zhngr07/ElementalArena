import type { ArenaDestructibleProp, CosmeticAppearanceSpec, ElementId } from '../src/core/types.ts';

export type MultiplayerArenaId =
  | 'elemental_temple'
  | 'volcanic_domain'
  | 'frozen_sanctuary'
  | 'sky_kingdom'
  | 'forgotten_forest';

export type LegacyArenaId = 'sanctum_stone' | 'obsidian_foundry' | 'celestial_spire';
export type AnyArenaId = MultiplayerArenaId | LegacyArenaId;

export interface ArenaThemePalette {
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  sunGlowHex: string;
  fogHex: string;
  fogDensity: number;
  floorHex: string;
  subPlinthHex: string;
  trimMetalHex: string;
  pillarHex: string;
  valleyHex: string;
  mountainHex: string;
  mountainHue: number;
  mountainSat: number;
  keyLightHex: string;
  keyLightIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimLightHex: string;
  rimLightIntensity: number;
  flamePalette: [string, string, string, string];
  ambienceType: 'temple_wind' | 'volcanic_rumble' | 'glacial_breeze' | 'high_altitude_wind' | 'forest_breeze';
  particleHex: string;
}

export interface MultiplayerArenaConfig {
  id: MultiplayerArenaId;
  name: string;
  subtitle: string;
  biomeTag: string;
  spawnPoints: [
    { x: number; z: number; yaw: number },
    { x: number; z: number; yaw: number },
  ];
  appearance: CosmeticAppearanceSpec;
  palette: ArenaThemePalette;
}

export const MULTIPLAYER_ARENAS: Record<MultiplayerArenaId, MultiplayerArenaConfig> = {
  elemental_temple: {
    id: 'elemental_temple',
    name: 'Elemental Temple',
    subtitle: 'Ancient monolith sanctuary ringed by bronze braziers and mountain ridges',
    biomeTag: 'Sanctum',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#dcd6cb',
      arenaSkyHorizonHex: '#dce6f2',
      arenaFlameHex: '#ea580c',
    },
    palette: {
      skyTopHex: '#2f62a6',
      skyMidHex: '#719fd6',
      skyHorizonHex: '#dde7f2',
      sunGlowHex: '#fff0cf',
      fogHex: '#bfd1e6',
      fogDensity: 0.0046,
      floorHex: '#e2ddd4',
      subPlinthHex: '#8d96a3',
      trimMetalHex: '#c7a059',
      pillarHex: '#e6e2da',
      valleyHex: '#7c96b2',
      mountainHex: '#637894',
      mountainHue: 0.59,
      mountainSat: 0.22,
      keyLightHex: '#fff1d6',
      keyLightIntensity: 2.35,
      hemiSkyHex: '#a8cdf2',
      hemiGroundHex: '#8c7e6a',
      hemiIntensity: 1.25,
      rimLightHex: '#9ac5f5',
      rimLightIntensity: 1.1,
      flamePalette: ['#f97316', '#38bdf8', '#d99b43', '#38bdf8'],
      ambienceType: 'temple_wind',
      particleHex: '#fff3cc',
    },
  },
  volcanic_domain: {
    id: 'volcanic_domain',
    name: 'Volcanic Domain',
    subtitle: 'Obsidian caldera ringed by molten magma fissures and ember-lit spires',
    biomeTag: 'Caldera',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#3a2b2b',
      arenaSkyHorizonHex: '#4e1d16',
      arenaFlameHex: '#ff4d24',
    },
    palette: {
      skyTopHex: '#0d0608',
      skyMidHex: '#2b1012',
      skyHorizonHex: '#6b2416',
      sunGlowHex: '#ff5a1f',
      fogHex: '#1e0e0e',
      fogDensity: 0.0072,
      floorHex: '#59423e',
      subPlinthHex: '#1a1111',
      trimMetalHex: '#c2572b',
      pillarHex: '#6a5652',
      valleyHex: '#3b130c',
      mountainHex: '#1c1212',
      mountainHue: 0.03,
      mountainSat: 0.25,
      keyLightHex: '#ffab70',
      keyLightIntensity: 2.6,
      hemiSkyHex: '#8c4438',
      hemiGroundHex: '#3d150c',
      hemiIntensity: 0.95,
      rimLightHex: '#ff6e40',
      rimLightIntensity: 1.4,
      flamePalette: ['#ff3b14', '#ff7b00', '#ff5722', '#ffaa00'],
      ambienceType: 'volcanic_rumble',
      particleHex: '#ff6b2c',
    },
  },
  frozen_sanctuary: {
    id: 'frozen_sanctuary',
    name: 'Frozen Sanctuary',
    subtitle: 'Glacial marble terrace encircled by crystalline ice spires and aurora mist',
    biomeTag: 'Glacier',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#98bdd8',
      arenaSkyHorizonHex: '#1f3e59',
      arenaFlameHex: '#38bdf8',
    },
    palette: {
      skyTopHex: '#061224',
      skyMidHex: '#112a46',
      skyHorizonHex: '#346385',
      sunGlowHex: '#9ce0ff',
      fogHex: '#122436',
      fogDensity: 0.0066,
      floorHex: '#b2d1e8',
      subPlinthHex: '#1c344a',
      trimMetalHex: '#7fd0f5',
      pillarHex: '#cbe4f5',
      valleyHex: '#162d42',
      mountainHex: '#25425e',
      mountainHue: 0.57,
      mountainSat: 0.34,
      keyLightHex: '#d8f1ff',
      keyLightIntensity: 2.4,
      hemiSkyHex: '#a8dcff',
      hemiGroundHex: '#1f354a',
      hemiIntensity: 1.15,
      rimLightHex: '#38bdf8',
      rimLightIntensity: 1.35,
      flamePalette: ['#38bdf8', '#7dd3fc', '#22d3ee', '#bae6fd'],
      ambienceType: 'glacial_breeze',
      particleHex: '#e0f2fe',
    },
  },
  sky_kingdom: {
    id: 'sky_kingdom',
    name: 'Sky Kingdom',
    subtitle: 'Sunlit alabaster citadel suspended above sunlit clouds and golden windrings',
    biomeTag: 'Citadel',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#e8e2d3',
      arenaSkyHorizonHex: '#84b2d9',
      arenaFlameHex: '#fde047',
    },
    palette: {
      skyTopHex: '#1a3f75',
      skyMidHex: '#3e77b6',
      skyHorizonHex: '#c8dceb',
      sunGlowHex: '#fff3c4',
      fogHex: '#5f8cb5',
      fogDensity: 0.0048,
      floorHex: '#eae3d2',
      subPlinthHex: '#68798f',
      trimMetalHex: '#d4a346',
      pillarHex: '#f5f0e4',
      valleyHex: '#bfd6e8',
      mountainHex: '#92acc7',
      mountainHue: 0.58,
      mountainSat: 0.28,
      keyLightHex: '#fff0c9',
      keyLightIntensity: 2.75,
      hemiSkyHex: '#b8dcff',
      hemiGroundHex: '#807058',
      hemiIntensity: 1.25,
      rimLightHex: '#93c5fd',
      rimLightIntensity: 1.2,
      flamePalette: ['#fde047', '#f59e0b', '#e0f2fe', '#fcd34d'],
      ambienceType: 'high_altitude_wind',
      particleHex: '#fef3c7',
    },
  },
  forgotten_forest: {
    id: 'forgotten_forest',
    name: 'Forgotten Forest',
    subtitle: 'Moss-covered rune clearing beneath towering ancient canopy and spirit lanterns',
    biomeTag: 'Grove',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#6c8264',
      arenaSkyHorizonHex: '#1f3b2c',
      arenaFlameHex: '#34d399',
    },
    palette: {
      skyTopHex: '#071411',
      skyMidHex: '#122e25',
      skyHorizonHex: '#2e5742',
      sunGlowHex: '#9de0b5',
      fogHex: '#10241c',
      fogDensity: 0.0074,
      floorHex: '#7d9174',
      subPlinthHex: '#1b261d',
      trimMetalHex: '#6a8e58',
      pillarHex: '#98a18c',
      valleyHex: '#132418',
      mountainHex: '#183022',
      mountainHue: 0.39,
      mountainSat: 0.32,
      keyLightHex: '#d9f2cc',
      keyLightIntensity: 2.35,
      hemiSkyHex: '#86c49e',
      hemiGroundHex: '#212b1c',
      hemiIntensity: 1.05,
      rimLightHex: '#34d399',
      rimLightIntensity: 1.3,
      flamePalette: ['#34d399', '#6ee7b7', '#2dd4bf', '#a3e635'],
      ambienceType: 'forest_breeze',
      particleHex: '#86efac',
    },
  },
};

export const MULTIPLAYER_ARENA_ORDER: MultiplayerArenaId[] = [
  'elemental_temple',
  'volcanic_domain',
  'frozen_sanctuary',
  'sky_kingdom',
  'forgotten_forest',
];

const LEGACY_ARENA_MAP: Record<LegacyArenaId, MultiplayerArenaId> = {
  sanctum_stone: 'elemental_temple',
  obsidian_foundry: 'volcanic_domain',
  celestial_spire: 'frozen_sanctuary',
};

export function normalizeArenaId(
  raw: unknown,
  fallback: MultiplayerArenaId = 'elemental_temple',
): MultiplayerArenaId {
  if (typeof raw !== 'string') return fallback;
  if (raw in MULTIPLAYER_ARENAS) return raw as MultiplayerArenaId;
  if (raw in LEGACY_ARENA_MAP) return LEGACY_ARENA_MAP[raw as LegacyArenaId];
  return fallback;
}

export const SHARED_INITIAL_PROPS: Array<
  Omit<ArenaDestructibleProp, 'destroyed' | 'respawnTimer'>
> = [
  { id: 'prop-cairn-e', kind: 'boulder', x: 9.2, z: 0, radius: 1.05, height: 1.85, hp: 70, maxHp: 70 },
  { id: 'prop-cairn-w', kind: 'boulder', x: -9.2, z: 0, radius: 1.05, height: 1.85, hp: 70, maxHp: 70 },
  {
    id: 'prop-crystal-ne',
    kind: 'crystal',
    x: 7.5,
    z: -8.5,
    radius: 0.78,
    height: 2.1,
    hp: 55,
    maxHp: 55,
    elementAffinity: 'fire' as ElementId,
  },
  {
    id: 'prop-crystal-nw',
    kind: 'crystal',
    x: -7.5,
    z: -8.5,
    radius: 0.78,
    height: 2.1,
    hp: 55,
    maxHp: 55,
    elementAffinity: 'water' as ElementId,
  },
  {
    id: 'prop-urn-se',
    kind: 'urn',
    x: 7.5,
    z: 8.5,
    radius: 0.72,
    height: 1.55,
    hp: 45,
    maxHp: 45,
    elementAffinity: 'earth' as ElementId,
  },
  {
    id: 'prop-urn-sw',
    kind: 'urn',
    x: -7.5,
    z: 8.5,
    radius: 0.72,
    height: 1.55,
    hp: 45,
    maxHp: 45,
    elementAffinity: 'air' as ElementId,
  },
];
