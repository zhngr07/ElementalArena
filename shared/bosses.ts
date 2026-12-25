import type { ElementId } from '../src/core/types.ts';
import type { MultiplayerArenaId } from './ArenaConfigs.ts';

export type BossId = 'obsidian_colossus' | 'tempest_sovereign';

export type BossAttackKind =
  | 'ground_slam'
  | 'wave_barrage'
  | 'hazard_meteors'
  | 'cataclysm_ring'
  | 'gust_sweep';

export interface BossAttackPattern {
  id: string;
  name: string;
  kind: BossAttackKind;
  element: ElementId;
  damage: number;
  telegraphSeconds: number;
  activeRadius: number;
  cooldownSeconds: number;
  minPhase: 1 | 2 | 3;
  knockbackForce: number;
  description: string;
}

export interface BossPhaseDefinition {
  phase: 1 | 2 | 3;
  label: string;
  hpThresholdPct: number; // Enters when boss HP% <= this threshold
  speedMultiplier: number;
  damageMultiplier: number;
  cooldownMultiplier: number;
  auraHex: string;
  bannerText: string;
}

export interface BossRewardDefinition {
  xp: number;
  elmBonus: number;
  achievementId: string;
  titleId: string;
  titleLabel: string;
  frameId?: string;
}

export interface BossDefinition {
  id: BossId;
  name: string;
  epithet: string;
  primaryElement: ElementId;
  secondaryElement: ElementId;
  arenaId: MultiplayerArenaId;
  maxHp: number;
  scale: number;
  difficultyLabel: 'Standard' | 'Heroic' | 'Mythic';
  recommendedLevel: number;
  minVictoryDurationSec: number; // Anti-cheat floor for server validation
  maxCoopPlayers: number; // Foundation prepared for future coop lobbies
  supportedModes: Array<'solo' | 'coop_future'>;
  armorHex: string;
  clothHex: string;
  glowHex: string;
  crownStyle: 'obsidian_horns' | 'tempest_halo';
  phases: BossPhaseDefinition[];
  patterns: BossAttackPattern[];
  rewards: BossRewardDefinition;
  lore: string;
}

export const BOSS_ORDER: BossId[] = ['obsidian_colossus', 'tempest_sovereign'];

export const BOSS_REGISTRY: Record<BossId, BossDefinition> = {
  obsidian_colossus: {
    id: 'obsidian_colossus',
    name: 'Obsidian Colossus',
    epithet: 'Warden of the Volcanic Vault',
    primaryElement: 'earth',
    secondaryElement: 'fire',
    arenaId: 'volcanic_domain',
    maxHp: 2200,
    scale: 1.55,
    difficultyLabel: 'Standard',
    recommendedLevel: 1,
    minVictoryDurationSec: 12,
    maxCoopPlayers: 4,
    supportedModes: ['solo', 'coop_future'],
    armorHex: '#231c1a',
    clothHex: '#5b1f14',
    glowHex: '#ff6a2b',
    crownStyle: 'obsidian_horns',
    lore: 'An ancient temple sentinel forged from basalt and caldera veins. Its tectonic slams reshape the ground across three escalating phases.',
    phases: [
      {
        phase: 1,
        label: 'Phase I · Stone Bastion',
        hpThresholdPct: 100,
        speedMultiplier: 0.92,
        damageMultiplier: 1.0,
        cooldownMultiplier: 1.0,
        auraHex: '#f59e0b',
        bannerText: 'OBSIDIAN COLOSSUS AWAKENS',
      },
      {
        phase: 2,
        label: 'Phase II · Molten Core',
        hpThresholdPct: 60,
        speedMultiplier: 1.12,
        damageMultiplier: 1.18,
        cooldownMultiplier: 0.84,
        auraHex: '#f97316',
        bannerText: 'PHASE II · MOLTEN CORE EXPOSED',
      },
      {
        phase: 3,
        label: 'Phase III · Cataclysm',
        hpThresholdPct: 30,
        speedMultiplier: 1.28,
        damageMultiplier: 1.32,
        cooldownMultiplier: 0.72,
        auraHex: '#ef4444',
        bannerText: 'PHASE III · CALDERA CATACLYSM',
      },
    ],
    patterns: [
      {
        id: 'tectonic_slam',
        name: 'Tectonic Slam',
        kind: 'ground_slam',
        element: 'earth',
        damage: 24,
        telegraphSeconds: 1.15,
        activeRadius: 5.4,
        cooldownSeconds: 4.5,
        minPhase: 1,
        knockbackForce: 14,
        description: 'Crushes the ground around the Colossus after a glowing amber warning ring.',
      },
      {
        id: 'magma_wave',
        name: 'Magma Wave Barrage',
        kind: 'wave_barrage',
        element: 'fire',
        damage: 20,
        telegraphSeconds: 0.95,
        activeRadius: 2.2,
        cooldownSeconds: 5.2,
        minPhase: 1,
        knockbackForce: 10,
        description: 'Launches twin sweeping fire arcs toward the challenger.',
      },
      {
        id: 'cinder_meteors',
        name: 'Caldera Meteorfall',
        kind: 'hazard_meteors',
        element: 'fire',
        damage: 26,
        telegraphSeconds: 1.35,
        activeRadius: 3.3,
        cooldownSeconds: 6.4,
        minPhase: 2,
        knockbackForce: 13,
        description: 'Marks three strike zones that erupt after a crimson telegraph.',
      },
      {
        id: 'faultline_cataclysm',
        name: 'Obsidian Cataclysm',
        kind: 'cataclysm_ring',
        element: 'earth',
        damage: 34,
        telegraphSeconds: 1.55,
        activeRadius: 8.6,
        cooldownSeconds: 8.0,
        minPhase: 3,
        knockbackForce: 18,
        description: 'Expanding shockwave ring — jump or dash through the outer timing gap.',
      },
    ],
    rewards: {
      xp: 260,
      elmBonus: 180,
      achievementId: 'boss_colossus_slayer',
      titleId: 'title_colossus_breaker',
      titleLabel: 'Colossus Breaker',
      frameId: 'frame_obsidian',
    },
  },
  tempest_sovereign: {
    id: 'tempest_sovereign',
    name: 'Tempest Sovereign',
    epithet: 'Monarch of the Frozen Spire',
    primaryElement: 'air',
    secondaryElement: 'water',
    arenaId: 'frozen_sanctuary',
    maxHp: 2800,
    scale: 1.6,
    difficultyLabel: 'Heroic',
    recommendedLevel: 3,
    minVictoryDurationSec: 15,
    maxCoopPlayers: 4,
    supportedModes: ['solo', 'coop_future'],
    armorHex: '#182436',
    clothHex: '#0f3046',
    glowHex: '#38bdf8',
    crownStyle: 'tempest_halo',
    lore: 'An ethereal sovereign weaving glacial spears with cyclone gusts. Dodge its sweeping vortex waves and strike during recovery windows.',
    phases: [
      {
        phase: 1,
        label: 'Phase I · Glacial Veil',
        hpThresholdPct: 100,
        speedMultiplier: 1.0,
        damageMultiplier: 1.05,
        cooldownMultiplier: 0.94,
        auraHex: '#38bdf8',
        bannerText: 'TEMPEST SOVEREIGN DESCENDS',
      },
      {
        phase: 2,
        label: 'Phase II · Storm Surge',
        hpThresholdPct: 60,
        speedMultiplier: 1.18,
        damageMultiplier: 1.22,
        cooldownMultiplier: 0.8,
        auraHex: '#22d3ee',
        bannerText: 'PHASE II · CYCLONE SURGE',
      },
      {
        phase: 3,
        label: 'Phase III · Zero Kelvin',
        hpThresholdPct: 30,
        speedMultiplier: 1.32,
        damageMultiplier: 1.38,
        cooldownMultiplier: 0.68,
        auraHex: '#a5f3fc',
        bannerText: 'PHASE III · ABSOLUTE STORM',
      },
    ],
    patterns: [
      {
        id: 'frost_burst',
        name: 'Glacial Shatter',
        kind: 'ground_slam',
        element: 'water',
        damage: 26,
        telegraphSeconds: 1.05,
        activeRadius: 5.6,
        cooldownSeconds: 4.2,
        minPhase: 1,
        knockbackForce: 13,
        description: 'Shatters a wide radial ice sigil around the Sovereign.',
      },
      {
        id: 'gale_sweep',
        name: 'Cyclone Sweep',
        kind: 'gust_sweep',
        element: 'air',
        damage: 22,
        telegraphSeconds: 0.9,
        activeRadius: 2.6,
        cooldownSeconds: 4.8,
        minPhase: 1,
        knockbackForce: 15,
        description: 'Fires high-velocity slicing wind bolts in a fan.',
      },
      {
        id: 'hail_convergence',
        name: 'Shattered Hailstorm',
        kind: 'hazard_meteors',
        element: 'water',
        damage: 29,
        telegraphSeconds: 1.25,
        activeRadius: 3.6,
        cooldownSeconds: 6.0,
        minPhase: 2,
        knockbackForce: 12,
        description: 'Summons falling glacial spikes on locked arena coordinates.',
      },
      {
        id: 'eye_of_tempest',
        name: 'Eye of the Tempest',
        kind: 'cataclysm_ring',
        element: 'air',
        damage: 38,
        telegraphSeconds: 1.4,
        activeRadius: 9.2,
        cooldownSeconds: 7.4,
        minPhase: 3,
        knockbackForce: 20,
        description: 'Massive hurricane pressure wave spanning the arena floor.',
      },
    ],
    rewards: {
      xp: 360,
      elmBonus: 260,
      achievementId: 'boss_tempest_slayer',
      titleId: 'title_storm_breaker',
      titleLabel: 'Tempest Breaker',
      frameId: 'frame_celestial',
    },
  },
};

export function evaluateBossPhase(boss: BossDefinition, hp: number): BossPhaseDefinition {
  const pct = boss.maxHp > 0 ? Math.max(0, (hp / boss.maxHp) * 100) : 0;
  let current = boss.phases[0];
  for (const ph of boss.phases) {
    if (pct <= ph.hpThresholdPct) {
      current = ph;
    }
  }
  return current;
}

export function pickBossAttackPattern(
  boss: BossDefinition,
  phaseNumber: 1 | 2 | 3,
  distanceToPlayer: number,
  seed: number,
): BossAttackPattern {
  const eligible = boss.patterns.filter((p) => p.minPhase <= phaseNumber);
  if (eligible.length === 0) return boss.patterns[0];

  // Prefer radial slam when player is close, projectiles/meteors when mid/far
  const weighted: BossAttackPattern[] = [];
  for (const p of eligible) {
    let w = 1;
    if (distanceToPlayer < 6.5 && (p.kind === 'ground_slam' || p.kind === 'cataclysm_ring')) w = 3;
    if (distanceToPlayer >= 6.5 && (p.kind === 'wave_barrage' || p.kind === 'gust_sweep' || p.kind === 'hazard_meteors')) w = 3;
    if (p.minPhase === phaseNumber) w += 1;
    for (let i = 0; i < w; i++) weighted.push(p);
  }
  const idx = Math.abs(Math.floor(seed)) % weighted.length;
  return weighted[idx];
}

export function getBossPublicList(): Array<{
  id: BossId;
  name: string;
  epithet: string;
  primaryElement: ElementId;
  secondaryElement: ElementId;
  arenaId: MultiplayerArenaId;
  maxHp: number;
  difficultyLabel: string;
  recommendedLevel: number;
  maxCoopPlayers: number;
  supportedModes: Array<'solo' | 'coop_future'>;
  rewards: BossRewardDefinition;
  lore: string;
}> {
  return BOSS_ORDER.map((id) => {
    const b = BOSS_REGISTRY[id];
    return {
      id: b.id,
      name: b.name,
      epithet: b.epithet,
      primaryElement: b.primaryElement,
      secondaryElement: b.secondaryElement,
      arenaId: b.arenaId,
      maxHp: b.maxHp,
      difficultyLabel: b.difficultyLabel,
      recommendedLevel: b.recommendedLevel,
      maxCoopPlayers: b.maxCoopPlayers,
      supportedModes: b.supportedModes,
      rewards: b.rewards,
      lore: b.lore,
    };
  });
}
