import type { AbilityId, AbilitySlot, ElementId } from '../core/types.ts';

export interface ElementMetadata {
  id: ElementId;
  name: string;
  title: string;
  discipline: string;
  summary: string;
  primaryHex: string;
  secondaryHex: string;
  glowHex: string;
  armorHex: string;
  clothHex: string;
  trimClothHex: string;
  metalHex: string;
  leatherHex: string;
  skinHex: string;
  stats: {
    offense: number;
    defense: number;
    mobility: number;
    control: number;
  };
  kit: Array<{
    id: AbilityId;
    slot: AbilitySlot;
    name: string;
    role: string;
  }>;
}

export const ELEMENT_DEFINITIONS: Record<ElementId, ElementMetadata> = {
  fire: {
    id: 'fire',
    name: 'Fire',
    title: 'Pyromancer Vanguard',
    discipline: 'Relentless Offense · Explosive Burst',
    summary:
      'Channel volcanic fury into searing projectiles, sweeping flame arcs, and jet-propelled dashes that punish hesitation.',
    primaryHex: '#d96b27',
    secondaryHex: '#f5b963',
    glowHex: '#f0782e',
    armorHex: '#2f2524',
    clothHex: '#8d2624',
    trimClothHex: '#c45b28',
    metalHex: '#c79950',
    leatherHex: '#2a1d19',
    skinHex: '#d6a686',
    stats: { offense: 95, defense: 55, mobility: 80, control: 65 },
    kit: [
      { id: 'fireball', slot: 'Q', name: 'Fireball', role: 'Explosive ranged orb' },
      { id: 'flame_wave', slot: 'E', name: 'Flame Wave', role: 'Sweeping close-range arc' },
      { id: 'fire_dash', slot: 'R', name: 'Fire Dash', role: 'Blazing forward lunge' },
      { id: 'inferno', slot: 'F', name: 'Inferno', role: 'Nova ring eruption' },
    ],
  },
  water: {
    id: 'water',
    name: 'Water',
    title: 'Tidal Warden',
    discipline: 'Precision Tempo · Adaptive Defense',
    summary:
      'Bend pressurized currents and glacial shards to pierce enemy guards while enveloping yourself in restorative barriers.',
    primaryHex: '#2b8ed4',
    secondaryHex: '#8bd6fa',
    glowHex: '#59c2f5',
    armorHex: '#d5dfeb',
    clothHex: '#e4ecf5',
    trimClothHex: '#284c76',
    metalHex: '#cbd5e1',
    leatherHex: '#25364c',
    skinHex: '#e0c2b4',
    stats: { offense: 75, defense: 85, mobility: 78, control: 88 },
    kit: [
      { id: 'water_projectile', slot: 'Q', name: 'Water Surge', role: 'High-velocity hydro bolt' },
      { id: 'ice_spear', slot: 'E', name: 'Ice Spear', role: 'Armor-piercing lance' },
      { id: 'water_shield', slot: 'R', name: 'Water Shield', role: 'Damage-absorbing ward' },
      { id: 'ice_prison', slot: 'F', name: 'Ice Prison', role: 'Frost nova snare' },
    ],
  },
  earth: {
    id: 'earth',
    name: 'Earth',
    title: 'Basalt Colossus',
    discipline: 'Unbreakable Poise · Area Denial',
    summary:
      'Command tectonic bedrock to hurl crushing boulders, raise fortified stone monoliths, and shatter the arena floor.',
    primaryHex: '#b38b37',
    secondaryHex: '#d4c37b',
    glowHex: '#c79a42',
    armorHex: '#3c4338',
    clothHex: '#634d37',
    trimClothHex: '#4f683a',
    metalHex: '#948b7e',
    leatherHex: '#3f2e1f',
    skinHex: '#c49678',
    stats: { offense: 85, defense: 96, mobility: 52, control: 90 },
    kit: [
      { id: 'rock_throw', slot: 'Q', name: 'Rock Throw', role: 'Heavy kinetic boulder' },
      { id: 'earth_wall', slot: 'E', name: 'Earth Wall', role: 'Summoned stone barrier' },
      { id: 'stone_spikes', slot: 'R', name: 'Stone Spikes', role: 'Erupting ground spears' },
      { id: 'earthquake', slot: 'F', name: 'Earthquake', role: 'Seismic radial shockwave' },
    ],
  },
  air: {
    id: 'air',
    name: 'Air',
    title: 'Tempest Duelist',
    discipline: 'Peerless Agility · Repositioning',
    summary:
      'Harness razor-sharp gale currents for rapid dashes, repelling shockwaves, and swirling vortex control across the arena.',
    primaryHex: '#5ca4cc',
    secondaryHex: '#e0f0fa',
    glowHex: '#8bcbf0',
    armorHex: '#9ab6cc',
    clothHex: '#dcd6ca',
    trimClothHex: '#e8f0f7',
    metalHex: '#dce3ea',
    leatherHex: '#6b6254',
    skinHex: '#dec0ab',
    stats: { offense: 72, defense: 68, mobility: 98, control: 92 },
    kit: [
      { id: 'air_blast', slot: 'Q', name: 'Air Blast', role: 'High-knockback wind pulse' },
      { id: 'wind_dash', slot: 'E', name: 'Wind Dash', role: 'Instant gale blink' },
      { id: 'tornado', slot: 'R', name: 'Tornado', role: 'Tracking vortex cyclone' },
      { id: 'wind_barrier', slot: 'F', name: 'Wind Barrier', role: 'Deflecting gale aura' },
    ],
  },
};

export const ELEMENT_ORDER: ElementId[] = ['fire', 'water', 'earth', 'air'];
