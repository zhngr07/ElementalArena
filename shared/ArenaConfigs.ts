import type { ArenaDestructibleProp, CosmeticAppearanceSpec, ElementId } from '../src/core/types.ts';

export type MultiplayerArenaId = 'sanctum_stone' | 'obsidian_foundry' | 'celestial_spire';

export interface MultiplayerArenaConfig {
  id: MultiplayerArenaId;
  name: string;
  subtitle: string;
  spawnPoints: [
    { x: number; z: number; yaw: number },
    { x: number; z: number; yaw: number },
  ];
  appearance: CosmeticAppearanceSpec;
}

export const MULTIPLAYER_ARENAS: Record<MultiplayerArenaId, MultiplayerArenaConfig> = {
  sanctum_stone: {
    id: 'sanctum_stone',
    name: 'Sanctum of Ash & Stone',
    subtitle: 'Classic monolith court with golden braziers and balanced cover',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#252b34',
      arenaSkyHorizonHex: '#1d2738',
      arenaFlameHex: '#ff7d2c',
    },
  },
  obsidian_foundry: {
    id: 'obsidian_foundry',
    name: 'Obsidian Crucible',
    subtitle: 'Volcanic basalt ring bathed in ember-lit forge haze',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#1f171a',
      arenaSkyHorizonHex: '#2a1514',
      arenaFlameHex: '#ff4d24',
    },
  },
  celestial_spire: {
    id: 'celestial_spire',
    name: 'Celestial Tide Terrace',
    subtitle: 'Moonlit slate sanctuary with crisp cyan astral braziers',
    spawnPoints: [
      { x: 0, z: 10, yaw: Math.PI },
      { x: 0, z: -10, yaw: 0 },
    ],
    appearance: {
      arenaFloorHex: '#192432',
      arenaSkyHorizonHex: '#112236',
      arenaFlameHex: '#38bdf8',
    },
  },
};

export const MULTIPLAYER_ARENA_ORDER: MultiplayerArenaId[] = [
  'sanctum_stone',
  'obsidian_foundry',
  'celestial_spire',
];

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
