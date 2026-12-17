import type { AbilityId, AbilitySlot, AbilityStateSnapshot, ElementId } from '../core/types.ts';
import type { CombatFighter } from '../combat/CombatTypes.ts';
import { ComboSystem } from '../combat/ComboSystem.ts';
import { CooldownManager } from '../combat/CooldownManager.ts';
import { EnergySystem } from '../combat/EnergySystem.ts';
import { StunSystem } from '../combat/StunSystem.ts';
import type { AbilityCooldownMap, AbilityDefinition } from './AbilityTypes.ts';

/**
 * Balanced for MAX_HEALTH = 1000 matches (4-8% Q, 8-10% E, 7-9% R / 160 shield, 12-15% F)
 * Prototype 0.5 complete per-ability configuration.
 */
export const ABILITY_DEFINITIONS: Record<AbilityId, AbilityDefinition> = {
  // ================= FIRE =================
  fireball: {
    id: 'fireball',
    element: 'fire',
    slot: 'Q',
    name: 'Fireball',
    description: 'Hurl a superheated orb of magma that detonates on impact and scorches the stone.',
    archetype: 'projectile',
    collisionBehavior: 'projectile_single',
    visualProfile: 'Plasma core, animated flame corona, heat ring, spark/smoke trail',
    animationStyle: 'fire_thrust',
    impactResponse: 'Fiery detonation, medium knockback, scorch mark',
    castDuration: 0.16,
    effectDuration: 1.36,
    cooldown: 2.8,
    energyCost: 22,
    damage: 82,
    knockback: 11,
    stunDuration: 0.24,
    speed: 25,
    radius: 0.68,
    range: 34,
    envMarkType: 'scorch',
    implemented: true,
  },
  flame_wave: {
    id: 'flame_wave',
    element: 'fire',
    slot: 'E',
    name: 'Flame Wave',
    description: 'Unleash a sweeping ground-hugging wave of searing fire with dynamic ground lighting.',
    archetype: 'aoe_wave',
    collisionBehavior: 'ground_wave',
    visualProfile: 'Ground flame wall arc, ember smoke plume, warm dynamic floor light',
    animationStyle: 'fire_sweep',
    impactResponse: 'Heavy knockback wave, scorch trail across stone',
    castDuration: 0.2,
    effectDuration: 0.72,
    cooldown: 5.0,
    energyCost: 28,
    damage: 76,
    knockback: 13.5,
    stunDuration: 0.3,
    speed: 18,
    radius: 3.4,
    range: 13,
    envMarkType: 'scorch',
    implemented: true,
  },
  fire_dash: {
    id: 'fire_dash',
    element: 'fire',
    slot: 'R',
    name: 'Fire Dash',
    description: 'Propulse forward in a blazing comet wake, scorching foes passed with brief evasion.',
    archetype: 'dash',
    collisionBehavior: 'dash_body',
    visualProfile: 'Rocket cone wake, trailing ember burst, scorch path',
    animationStyle: 'fire_surge',
    impactResponse: 'Dash collision burst and scorch wake',
    castDuration: 0.08,
    effectDuration: 0.38,
    cooldown: 6.5,
    energyCost: 24,
    damage: 68,
    knockback: 10,
    stunDuration: 0.26,
    speed: 26,
    radius: 1.85,
    range: 9.5,
    envMarkType: 'scorch',
    implemented: true,
  },
  inferno: {
    id: 'inferno',
    element: 'fire',
    slot: 'F',
    name: 'Inferno',
    description: 'Channel a rising flame vortex ring that erupts across the arena floor.',
    archetype: 'nova',
    collisionBehavior: 'nova_aoe',
    visualProfile: 'Expanding molten ring, rising flame pillars, shockwave and smoke crown',
    animationStyle: 'fire_eruption',
    impactResponse: 'Area explosion, heavy knockback, wide scorch crater',
    castDuration: 0.34,
    effectDuration: 1.15,
    cooldown: 11.0,
    energyCost: 42,
    damage: 138,
    knockback: 18,
    stunDuration: 0.52,
    speed: 14,
    radius: 6.8,
    range: 6.8,
    envMarkType: 'scorch',
    implemented: true,
  },

  // ================= WATER =================
  water_projectile: {
    id: 'water_projectile',
    element: 'water',
    slot: 'Q',
    name: 'Water Surge',
    description: 'Fire a flowing crescent bolt of high-pressure water that wets the arena.',
    archetype: 'projectile',
    collisionBehavior: 'projectile_single',
    visualProfile: 'Refractive flow shader core, cresting wave ring, droplet spray',
    animationStyle: 'water_flow',
    impactResponse: 'Splash burst, medium knockback, slick water puddle',
    castDuration: 0.14,
    effectDuration: 1.25,
    cooldown: 2.4,
    energyCost: 18,
    damage: 72,
    knockback: 10.5,
    stunDuration: 0.22,
    speed: 28,
    radius: 0.62,
    range: 34,
    envMarkType: 'wet',
    implemented: true,
  },
  ice_spear: {
    id: 'ice_spear',
    element: 'water',
    slot: 'E',
    name: 'Ice Spear',
    description: 'Launch a crystalline glacial lance with trailing ice shards that chills foes.',
    archetype: 'projectile',
    collisionBehavior: 'projectile_single',
    visualProfile: 'Faceted glacial crystal lance, satellite shards, frost sheen',
    animationStyle: 'water_pierce',
    impactResponse: 'Crystal shatter, 25% chill slow, frost decal',
    castDuration: 0.18,
    effectDuration: 1.1,
    cooldown: 4.5,
    energyCost: 26,
    damage: 98,
    knockback: 12,
    stunDuration: 0.38,
    speed: 36,
    radius: 0.54,
    range: 38,
    envMarkType: 'frost',
    slowFactor: 0.75,
    slowDuration: 1.8,
    implemented: true,
  },
  water_shield: {
    id: 'water_shield',
    element: 'water',
    slot: 'R',
    name: 'Water Shield',
    description: 'Surround yourself with a swirling hydro barrier absorbing 160 damage and blocking projectiles.',
    archetype: 'shield',
    collisionBehavior: 'defensive_shield',
    visualProfile: 'Translucent Fresnel ripple dome and orbiting water rings',
    animationStyle: 'water_ward',
    impactResponse: 'Absorbs incoming damage and intercepts hostile projectiles',
    castDuration: 0.12,
    effectDuration: 4.5,
    cooldown: 9.0,
    energyCost: 30,
    damage: 0,
    knockback: 6,
    stunDuration: 0,
    speed: 0,
    radius: 1.65,
    range: 0,
    envMarkType: 'wet',
    implemented: true,
  },
  ice_prison: {
    id: 'ice_prison',
    element: 'water',
    slot: 'F',
    name: 'Ice Prison',
    description: 'Trap nearby foes inside an erupting glacial crystal cage that restricts movement before shattering.',
    archetype: 'nova',
    collisionBehavior: 'snare_prison',
    visualProfile: '8-spire crystalline enclosure, frozen floor sheen, shatter burst on expiry',
    animationStyle: 'water_snare',
    impactResponse: 'Physical ice cage snare (2.2s), 65% slow, frost zone',
    castDuration: 0.28,
    effectDuration: 2.2,
    cooldown: 10.5,
    energyCost: 40,
    damage: 122,
    knockback: 10,
    stunDuration: 0.55,
    speed: 14,
    radius: 6.5,
    range: 6.5,
    envMarkType: 'frost',
    slowFactor: 0.35,
    slowDuration: 2.2,
    implemented: true,
  },

  // ================= EARTH =================
  rock_throw: {
    id: 'rock_throw',
    element: 'earth',
    slot: 'Q',
    name: 'Rock Throw',
    description: 'Rip a faceted basalt boulder from the floor and hurl it with crushing force.',
    archetype: 'projectile',
    collisionBehavior: 'projectile_single',
    visualProfile: 'Rotating fractured boulder, orbiting rock chips, dust wake',
    animationStyle: 'earth_heave',
    impactResponse: 'Crushing impact, heavy knockback, stone crack mark',
    castDuration: 0.22,
    effectDuration: 1.5,
    cooldown: 3.1,
    energyCost: 22,
    damage: 96,
    knockback: 15,
    stunDuration: 0.34,
    speed: 21,
    radius: 0.85,
    range: 32,
    envMarkType: 'cracks',
    implemented: true,
  },
  earth_wall: {
    id: 'earth_wall',
    element: 'earth',
    slot: 'E',
    name: 'Earth Wall',
    description: 'Raise a solid basalt monolith that slams foes and physically blocks movement and projectiles.',
    archetype: 'pillar',
    collisionBehavior: 'blocking_wall',
    visualProfile: 'Rising jagged monolith cluster with tectonic floor fracture',
    animationStyle: 'earth_raise',
    impactResponse: 'Physical blocking barrier (4.2s), slam knockback, fissure mark',
    castDuration: 0.2,
    effectDuration: 4.2,
    cooldown: 6.5,
    energyCost: 28,
    damage: 74,
    knockback: 16,
    stunDuration: 0.48,
    speed: 0,
    radius: 2.6,
    range: 5.0,
    envMarkType: 'cracks',
    implemented: true,
  },
  stone_spikes: {
    id: 'stone_spikes',
    element: 'earth',
    slot: 'R',
    name: 'Stone Spikes',
    description: 'Erupt sequential tectonic spires along the arena stone, clamping safely inside the ring.',
    archetype: 'aoe_wave',
    collisionBehavior: 'ground_wave',
    visualProfile: 'Sequential erupting basalt spires and traveling fissure line',
    animationStyle: 'earth_stomp',
    impactResponse: 'Sequential spire launch, heavy stun, fractured stone line',
    castDuration: 0.22,
    effectDuration: 0.9,
    cooldown: 6.0,
    energyCost: 30,
    damage: 92,
    knockback: 14.5,
    stunDuration: 0.42,
    speed: 20,
    radius: 2.4,
    range: 13,
    envMarkType: 'cracks',
    implemented: true,
  },
  earthquake: {
    id: 'earthquake',
    element: 'earth',
    slot: 'F',
    name: 'Earthquake',
    description: 'Shatter the arena floor in a seismic fissure shockwave with heavy camera tremor.',
    archetype: 'nova',
    collisionBehavior: 'nova_aoe',
    visualProfile: 'Molten fissure crack shader disc, rising debris chunks, dust dome',
    animationStyle: 'earth_quake',
    impactResponse: 'Massive radial knockback, long stun, seismic camera shake',
    castDuration: 0.36,
    effectDuration: 1.4,
    cooldown: 12.0,
    energyCost: 45,
    damage: 145,
    knockback: 20,
    stunDuration: 0.72,
    speed: 16,
    radius: 7.5,
    range: 7.5,
    envMarkType: 'cracks',
    implemented: true,
  },

  // ================= AIR =================
  air_blast: {
    id: 'air_blast',
    element: 'air',
    slot: 'Q',
    name: 'Air Blast',
    description: 'Project a compressed swirling gale pulse with forceful knockback.',
    archetype: 'projectile',
    collisionBehavior: 'projectile_single',
    visualProfile: 'Twisted vortex ring shader, distortion core, wind streak motes',
    animationStyle: 'air_snap',
    impactResponse: 'High-velocity wind pushback and dust swirl',
    castDuration: 0.12,
    effectDuration: 1.08,
    cooldown: 2.2,
    energyCost: 16,
    damage: 64,
    knockback: 17,
    stunDuration: 0.24,
    speed: 32,
    radius: 0.75,
    range: 34,
    envMarkType: 'dust',
    implemented: true,
  },
  wind_dash: {
    id: 'wind_dash',
    element: 'air',
    slot: 'E',
    name: 'Wind Dash',
    description: 'Surge forward on a cyclone slipstream with animated wind ribbons and evasion.',
    archetype: 'dash',
    collisionBehavior: 'dash_body',
    visualProfile: 'Helical slipstream sheath and swirling dust trail',
    animationStyle: 'air_slipstream',
    impactResponse: 'Rapid dash strike and dust displacement',
    castDuration: 0.06,
    effectDuration: 0.34,
    cooldown: 4.5,
    energyCost: 18,
    damage: 58,
    knockback: 11,
    stunDuration: 0.22,
    speed: 30,
    radius: 1.75,
    range: 10.5,
    envMarkType: 'dust',
    implemented: true,
  },
  tornado: {
    id: 'tornado',
    element: 'air',
    slot: 'R',
    name: 'Tornado',
    description: 'Summon an advancing 3D wind funnel that pulls foes inward and scours the stone.',
    archetype: 'aoe_wave',
    collisionBehavior: 'vortex_aoe',
    visualProfile: 'Dual counter-rotating wind funnels, vortex dust spiral, debris lift',
    animationStyle: 'air_cyclone',
    impactResponse: 'Inward vortex pull, sustained lift disruption, dust trail',
    castDuration: 0.24,
    effectDuration: 2.4,
    cooldown: 7.5,
    energyCost: 32,
    damage: 94,
    knockback: 16.5,
    stunDuration: 0.45,
    speed: 8.5,
    radius: 2.9,
    range: 20,
    envMarkType: 'dust',
    slowFactor: 0.72,
    slowDuration: 1.2,
    implemented: true,
  },
  wind_barrier: {
    id: 'wind_barrier',
    element: 'air',
    slot: 'F',
    name: 'Wind Barrier',
    description: 'Encase yourself in shearing vortex rings that deflect hostile projectiles and repel foes.',
    archetype: 'shield',
    collisionBehavior: 'defensive_shield',
    visualProfile: 'Orbital twisted air rings, wind distortion shell, gale shockwave',
    animationStyle: 'air_vortex',
    impactResponse: 'Absorbs hits, deflects enemy projectiles, repels nearby foes',
    castDuration: 0.16,
    effectDuration: 3.6,
    cooldown: 9.5,
    energyCost: 34,
    damage: 66,
    knockback: 18,
    stunDuration: 0.36,
    speed: 0,
    radius: 4.2,
    range: 4.2,
    envMarkType: 'dust',
    implemented: true,
  },
};

export const ELEMENT_SLOT_MAP: Record<ElementId, Record<AbilitySlot, AbilityId>> = {
  fire: { Q: 'fireball', E: 'flame_wave', R: 'fire_dash', F: 'inferno' },
  water: { Q: 'water_projectile', E: 'ice_spear', R: 'water_shield', F: 'ice_prison' },
  earth: { Q: 'rock_throw', E: 'earth_wall', R: 'stone_spikes', F: 'earthquake' },
  air: { Q: 'air_blast', E: 'wind_dash', R: 'tornado', F: 'wind_barrier' },
};

export function createInitialCooldowns(): AbilityCooldownMap {
  return { Q: 0, E: 0, R: 0, F: 0 };
}

export function tickCooldowns(cooldowns: AbilityCooldownMap, dt: number): void {
  cooldowns.Q = Math.max(0, cooldowns.Q - dt);
  cooldowns.E = Math.max(0, cooldowns.E - dt);
  cooldowns.R = Math.max(0, cooldowns.R - dt);
  cooldowns.F = Math.max(0, cooldowns.F - dt);
}

export function getAbilityForSlot(element: ElementId, slot: AbilitySlot): AbilityDefinition {
  const id = ELEMENT_SLOT_MAP[element][slot];
  return ABILITY_DEFINITIONS[id];
}

export function canCastAbility(
  fighter: CombatFighter,
  slot: AbilitySlot,
): { ok: boolean; reason?: 'dead' | 'stunned' | 'casting' | 'cooldown' | 'energy'; ability: AbilityDefinition } {
  const ability = getAbilityForSlot(fighter.element, slot);
  if (fighter.hp <= 0) return { ok: false, reason: 'dead', ability };
  if (!StunSystem.canAct(fighter)) {
    return { ok: false, reason: 'stunned', ability };
  }
  if (fighter.castingSlot !== null || fighter.castingTimer > 0) {
    return { ok: false, reason: 'casting', ability };
  }
  if (!CooldownManager.isAbilityReady(fighter, slot)) {
    return { ok: false, reason: 'cooldown', ability };
  }
  if (!EnergySystem.canAfford(fighter, ability.energyCost)) {
    return { ok: false, reason: 'energy', ability };
  }
  return { ok: true, ability };
}

/**
 * Direct immediate ability execution (preserved for backwards-compatible unit tests & instant AI/showcase calls).
 * Full gameplay windup + interruption runs through ElementalAbilityManager.
 */
export function executeAbilitySlot(
  fighter: CombatFighter,
  slot: AbilitySlot,
): AbilityDefinition | null {
  const check = canCastAbility(fighter, slot);
  if (!check.ok) return null;

  if (!EnergySystem.consume(fighter, check.ability.energyCost)) return null;

  CooldownManager.setAbilityCooldown(fighter, slot, check.ability.cooldown);
  fighter.castTimer = 0.28;
  fighter.isBlocking = false;
  fighter.activeAttack = null;
  ComboSystem.interrupt(fighter);
  fighter.actionState = 'cast';
  fighter.abilitiesCast += 1;

  if (check.ability.archetype === 'shield') {
    fighter.shieldTimer = check.ability.effectDuration;
    fighter.shieldAmount = check.ability.id === 'water_shield' ? 160 : 120;
  }

  return check.ability;
}

export function getAbilitySnapshots(
  element: ElementId,
  cooldowns: AbilityCooldownMap,
): AbilityStateSnapshot[] {
  const slots: AbilitySlot[] = ['Q', 'E', 'R', 'F'];
  return slots.map((slot) => {
    const def = getAbilityForSlot(element, slot);
    return {
      id: def.id,
      slot,
      name: def.name,
      description: def.description,
      cooldownRemaining: cooldowns[slot],
      cooldownTotal: def.cooldown,
      energyCost: def.energyCost,
      implemented: def.implemented,
    };
  });
}
