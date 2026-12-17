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
    primaryHex: '#ea580c',
    secondaryHex: '#fbbf24',
    glowHex: '#ff6b1a',
    armorHex: '#3c1111',
    clothHex: '#7f1d1d',
    trimClothHex: '#f97316',
    metalHex: '#d99b43',
    leatherHex: '#271512',
    skinHex: '#cfa182',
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
    primaryHex: '#0284c7',
    secondaryHex: '#7dd3fc',
    glowHex: '#38bdf8',
    armorHex: '#163b63',
    clothHex: '#17385c',
    trimClothHex: '#cbd5e1',
    metalHex: '#e2e8f0',
    leatherHex: '#18273a',
    skinHex: '#d4ae96',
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
    primaryHex: '#ca8a04',
    secondaryHex: '#a3e635',
    glowHex: '#d97706',
    armorHex: '#1f3a29',
    clothHex: '#523a24',
    trimClothHex: '#3f6212',
    metalHex: '#78716c',
    leatherHex: '#3b2818',
    skinHex: '#b9896b',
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
    primaryHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    glowHex: '#7dd3fc',
    armorHex: '#4f8db3',
    clothHex: '#b9afa0',
    trimClothHex: '#dcebf7',
    metalHex: '#e2e8f0',
    leatherHex: '#635849',
    skinHex: '#d8b49c',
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
