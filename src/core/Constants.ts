import type { GameSettings, GraphicsQuality, PillarObstacle, QualityPresetConfig } from './types.ts';

export const ARENA_RADIUS = 32;
export const ARENA_WALL_HEIGHT = 1.6;
export const FIGHTER_RADIUS = 0.65;
export const FIGHTER_HEIGHT = 1.95;

export const GRAVITY = -24;
export const JUMP_VELOCITY = 9.8;
export const WALK_SPEED = 5.4;
export const RUN_SPEED = 8.6;
export const SPRINT_SPEED = 11.4;
export const DODGE_SPEED = 18.0;
export const DODGE_DURATION = 0.34;
export const DODGE_IFRAME_DURATION = 0.26;
export const DODGE_COOLDOWN = 1.05;
export const DODGE_ENERGY_COST = 18;

export const MAX_HEALTH = 1000;
export const MAX_ENERGY = 100;
export const ENERGY_REGEN_PER_SEC = 15;
export const BLOCK_DAMAGE_MITIGATION = 0.7; // 70% damage reduced when blocking
export const BLOCK_ENERGY_DRAIN_PER_SEC = 8.5;

export const BASIC_ATTACK_DAMAGE = 34;
export const BASIC_ATTACK_RANGE = 3.05;
export const BASIC_ATTACK_COOLDOWN = 0.38;
export const BASIC_ATTACK_KNOCKBACK = 6.5;

export const HEAVY_ATTACK_DAMAGE = 74;
export const HEAVY_ATTACK_RANGE = 3.55;
export const HEAVY_ATTACK_COOLDOWN = 0.72;
export const HEAVY_ATTACK_KNOCKBACK = 15.0;
export const HEAVY_ATTACK_ENERGY_COST = 14;

export const MATCH_DURATION_SECONDS = 180;

export const ARENA_PILLARS: PillarObstacle[] = [
  { id: 'pillar-ne', x: 14.5, z: -14.5, radius: 1.55, height: 8.5 },
  { id: 'pillar-nw', x: -14.5, z: -14.5, radius: 1.55, height: 8.5 },
  { id: 'pillar-se', x: 14.5, z: 14.5, radius: 1.55, height: 8.5 },
  { id: 'pillar-sw', x: -14.5, z: 14.5, radius: 1.55, height: 8.5 },
  { id: 'pillar-n', x: 0, z: -23.5, radius: 1.9, height: 11.2 },
  { id: 'pillar-s', x: 0, z: 23.5, radius: 1.9, height: 11.2 },
];

export const GRAPHICS_PRESETS: Record<GraphicsQuality, QualityPresetConfig> = {
  low: {
    label: 'Low',
    shadowMapSize: 512,
    shadowsEnabled: false,
    maxParticles: 120,
    pixelRatioCap: 1,
    fogDensity: 0.0085,
    environmentDetail: 'minimal',
  },
  medium: {
    label: 'Medium',
    shadowMapSize: 1024,
    shadowsEnabled: true,
    maxParticles: 240,
    pixelRatioCap: 1.25,
    fogDensity: 0.0075,
    environmentDetail: 'standard',
  },
  high: {
    label: 'High',
    shadowMapSize: 1536,
    shadowsEnabled: true,
    maxParticles: 400,
    pixelRatioCap: 1.75,
    fogDensity: 0.0068,
    environmentDetail: 'full',
  },
  ultra: {
    label: 'Ultra',
    shadowMapSize: 2048,
    shadowsEnabled: true,
    maxParticles: 600,
    pixelRatioCap: 2.0,
    fogDensity: 0.0062,
    environmentDetail: 'full',
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  mouseSensitivity: 1.0,
  soundVolume: 0.75,
  musicVolume: 0.45,
  masterVolume: 1.0,
  environmentVolume: 0.65,
  resolutionScale: 1.0,
  cameraShakeIntensity: 1.0,
  combatVfxQuality: 'high',
  particleDensity: 1.0,
  aiDebugMode: false,
  showDamageNumbers: true,
  screenEffectsEnabled: true,
  selectedArenaId: 'elemental_temple',
  touchControls: {
    mode: 'auto',
    buttonScale: 1.0,
    buttonOpacity: 0.8,
    cameraSensitivity: 1.0,
  },
};
