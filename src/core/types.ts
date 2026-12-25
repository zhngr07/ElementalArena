export type ElementId = 'fire' | 'water' | 'earth' | 'air';

export type AbilitySlot = 'Q' | 'E' | 'R' | 'F';

export type AbilityId =
  | 'fireball'
  | 'flame_wave'
  | 'fire_dash'
  | 'inferno'
  | 'water_projectile'
  | 'ice_spear'
  | 'water_shield'
  | 'ice_prison'
  | 'rock_throw'
  | 'earth_wall'
  | 'stone_spikes'
  | 'earthquake'
  | 'air_blast'
  | 'wind_dash'
  | 'tornado'
  | 'wind_barrier';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type CombatVfxQuality = 'standard' | 'high' | 'ultra';

export type ResolutionScale = 0.75 | 1.0 | 1.25 | 1.5;

export type ArenaBiomeId =
  | 'elemental_temple'
  | 'volcanic_domain'
  | 'frozen_sanctuary'
  | 'sky_kingdom'
  | 'forgotten_forest';

export type TouchControlMode = 'auto' | 'always' | 'off';

export type TouchButtonId =
  | 'joystick'
  | 'Q'
  | 'E'
  | 'R'
  | 'F'
  | 'jump'
  | 'dodge'
  | 'block'
  | 'heavy'
  | 'light'
  | 'trap'
  | 'decoy'
  | 'awakening'
  | 'ultimate';

export interface TouchButtonPosition {
  xPct: number; // 0..100 viewport width percent (center of button)
  yPct: number; // 0..100 viewport height percent (center of button)
}

export interface TouchControlSettings {
  mode: TouchControlMode;
  buttonScale: number; // 0.75 to 1.35
  buttonOpacity: number; // 0.35 to 1.0
  cameraSensitivity: number; // 0.5 to 2.0
  hiddenButtons?: TouchButtonId[];
  buttonPositions?: Partial<Record<TouchButtonId, TouchButtonPosition>>;
}

export type KeyActionId =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'jump'
  | 'dodge'
  | 'sprint'
  | 'block'
  | 'heavyAttack'
  | 'abilityQ'
  | 'abilityE'
  | 'abilityR'
  | 'abilityF'
  | 'trap'
  | 'decoy'
  | 'awakening'
  | 'ultimate'
  | 'pause';

export type KeyBindings = Record<KeyActionId, string>;

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  mouseSensitivity: number; // 0.3 to 2.4
  soundVolume: number; // 0 to 1 (SFX)
  musicVolume: number; // 0 to 1
  masterVolume: number; // 0 to 1
  environmentVolume: number; // 0 to 1
  uiVolume?: number; // 0 to 1
  hapticsEnabled?: boolean;
  resolutionScale: ResolutionScale;
  cameraShakeIntensity: number; // 0 to 2.0
  combatVfxQuality: CombatVfxQuality;
  particleDensity: number; // 0.3 to 1.5
  aiDebugMode: boolean;
  showDamageNumbers: boolean;
  screenEffectsEnabled: boolean;
  selectedArenaId?: ArenaBiomeId;
  touchControls?: TouchControlSettings;
  // Prototype 0.9 additions (all optional for full localStorage backwards compatibility)
  language?: 'ru' | 'en';
  hudScale?: number; // 0.75 to 1.25
  invertCameraX?: boolean;
  invertCameraY?: boolean;
  keybindings?: Partial<KeyBindings>;
  adaptiveResolution?: boolean;
  reducedMotion?: boolean;
  highContrastHud?: boolean;
  largerText?: boolean;
}

export type GameMode =
  | 'duel'
  | 'training'
  | 'survival'
  | 'challenge'
  | 'elemental_trial'
  | 'endurance'
  | 'boss'
  | 'online';

export type AIPersonalityId =
  | 'aggressor'
  | 'defender'
  | 'tactician'
  | 'trickster'
  | 'master';

export type AIDifficultyTier =
  | 'beginner'
  | 'fighter'
  | 'elite'
  | 'champion'
  | 'elemental_master';

export type TrainingDummyMode =
  | 'stationary'
  | 'moving'
  | 'defensive'
  | 'sparring';

export interface AIDebugSnapshot {
  personality: AIPersonalityId;
  difficulty: AIDifficultyTier;
  currentIntent: string;
  preferredRange: string;
  distanceToPlayer: number;
  energyReserve: number;
  feinting: boolean;
  adaptationNote: string;
  patternDetected: string;
}

export type GameScreen =
  | 'title'
  | 'hub'
  | 'online'
  | 'ranked'
  | 'tournaments'
  | 'boss_mode'
  | 'clans'
  | 'season'
  | 'profile'
  | 'leaderboards'
  | 'control_guide'
  | 'elements'
  | 'store'
  | 'inventory'
  | 'battle_pass'
  | 'settings'
  | 'playing'
  | 'spectating'
  | 'paused'
  | 'gameover'
  | 'online_results'
  | 'exited';

export type FighterActionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'dodge'
  | 'block'
  | 'light_attack'
  | 'heavy_attack'
  | 'cast'
  | 'hit'
  | 'stunned'
  | 'knockback'
  | 'victory'
  | 'ko';

export type HitReactionType =
  | 'light_hit'
  | 'heavy_hit'
  | 'elemental_hit'
  | 'knockback'
  | 'stun';

export interface AbilityStateSnapshot {
  id: AbilityId;
  slot: AbilitySlot;
  name: string;
  description: string;
  cooldownRemaining: number;
  cooldownTotal: number;
  energyCost: number;
  implemented: boolean;
}

export interface FighterSnapshot {
  id: string;
  name: string;
  element: ElementId;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  actionState: FighterActionState;
  isBlocking: boolean;
  isInvulnerable: boolean;
  isShielded: boolean;
  isStunned: boolean;
  isSlowed: boolean;
  isImprisoned: boolean;
  castingAbilityName: string | null;
  castingProgress: number; // 0..1
  comboStage: number;
  counterWindowActive?: boolean;
  perfectGuardActive?: boolean;
  comboRouteName?: string | null;
  abilities: AbilityStateSnapshot[];
  // Combat Evolution 1.2 additions
  awakeningMeter?: number; // 0..100
  awakenedActive?: boolean;
  awakenedRemaining?: number;
  awakenedDuration?: number;
  awakeningName?: string;
  ultimateMeter?: number; // 0..100
  ultimateName?: string;
  ultimatePhase?: 'none' | 'startup' | 'active' | 'recovery';
  trapCooldown?: number;
  decoyCooldown?: number;
  activeTrapCount?: number;
  activeDecoyCount?: number;
}

export interface FloatingDamageEvent {
  id: number;
  amount: number;
  label?: string;
  isCritical: boolean;
  isBlocked: boolean;
  isDodged?: boolean;
  isCounter?: boolean;
  isPerfect?: boolean;
  element: ElementId;
  screenX: number;
  screenY: number;
  createdAt: number;
}

export interface HUDFeedbackBanner {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'interaction' | 'hit';
  element?: ElementId;
}

export interface MatchHUDState {
  player: FighterSnapshot;
  opponent: FighterSnapshot;
  matchTimeRemaining: number;
  matchElapsed: number;
  currentRound: number;
  mode: GameMode;
  pointerLocked: boolean;
  comboCount: number;
  comboStage: number;
  comboFinisherElement: ElementId | null;
  comboRouteLabel: string | null;
  lastHitTimestamp: number;
  damageEvents: FloatingDamageEvent[];
  feedbackBanner: HUDFeedbackBanner | null;
  activeInteractions: string[];
  // Prototype 0.6 additions
  introActive: boolean;
  introTimer: number;
  aiPersonality: AIPersonalityId;
  aiDifficulty: AIDifficultyTier;
  modeLabel: string;
  modeObjective: string | null;
  modeProgressText: string | null;
  trainingDummyMode: TrainingDummyMode;
  trainingDps: number;
  trainingLastHitDamage: number;
  playerCounterReady: boolean;
  aiDebug: AIDebugSnapshot | null;
  screenFlashTone: 'perfect_block' | 'perfect_dodge' | 'counter' | 'heavy_hit' | null;
  // Prototype 0.7 Online telemetry
  online?: {
    connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'unstable' | 'reconnecting';
    pingMs: number | null;
    jitterMs?: number | null;
    interpDelayMs?: number | null;
    countdownSeconds: number;
    phase: 'countdown' | 'active' | 'paused_reconnect' | 'finished';
    reconnectNotice: string | null;
    reconnectGraceRemaining: number;
  };
  // Combat Evolution 1.2 arena telemetry
  activeTerrainCount?: number;
  activeTrapCount?: number;
  activeDecoyCount?: number;
  activeTerrainLabels?: string[];
  // Update 1.3 PvE Boss HUD data
  boss?: {
    bossId: string;
    name: string;
    epithet: string;
    phase: 1 | 2 | 3;
    phaseLabel: string;
    auraHex: string;
    hp: number;
    maxHp: number;
    telegraphText: string | null;
    telegraphProgress: number;
  } | null;
  spectating?: boolean;
}

export interface MatchResultStats {
  victory: boolean;
  reason: 'ko' | 'timeout' | 'challenge_complete' | 'trial_complete' | 'challenge_failed';
  durationSeconds: number;
  damageDealt: number;
  damageTaken: number;
  abilitiesCast: number;
  hitsLanded: number;
  interactionsTriggered: number;
  playerElement: ElementId;
  opponentElement: ElementId;
  playerHpRemaining: number;
  opponentHpRemaining: number;
  xpEarned?: number;
  mode?: GameMode;
  aiPersonality?: AIPersonalityId;
  aiDifficulty?: AIDifficultyTier;
  maxCombo?: number;
  perfectBlocks?: number;
  perfectDodges?: number;
  countersLanded?: number;
  propsDestroyed?: number;
  roundsCleared?: number;
  newlyUnlockedTier?: AIDifficultyTier | null;
}

export interface PillarObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface ArenaDestructibleProp {
  id: string;
  kind: 'crystal' | 'urn' | 'boulder';
  x: number;
  z: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  respawnTimer: number;
  elementAffinity?: ElementId;
}

export interface DynamicObstacle {
  id: string;
  kind: 'earth_wall' | 'ice_prison_ring' | 'destructible_prop';
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
  radius: number;
  height: number;
  ownerTeam: 'team_a' | 'team_b';
  blocksOwner: boolean;
  prisonTargetId?: string;
  prisonRadius?: number;
}

export interface QualityPresetConfig {
  label: string;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  maxParticles: number;
  pixelRatioCap: number;
  fogDensity: number;
  environmentDetail: 'minimal' | 'standard' | 'full';
}

// ================= PROGRESSION STATE =================

export interface ProgressionState {
  unlockedTiers: AIDifficultyTier[];
  winsByTier: Record<AIDifficultyTier, number>;
  winsByPersonality: Record<AIPersonalityId, number>;
  bestSurvivalStreak: number;
  challengesCompleted: number;
  trialsCompleted: number;
  bestEnduranceWave: number;
}

// ================= COSMETICS, STORE & BATTLE PASS =================

export type RarityTier = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type CosmeticCategory =
  | 'character_skins'
  | 'ability_skins'
  | 'auras'
  | 'emotes'
  | 'victory_animations'
  | 'arenas'
  | 'profile_cosmetics'
  | 'bundles';

export interface CosmeticAppearanceSpec {
  armorHex?: string;
  clothHex?: string;
  trimClothHex?: string;
  metalHex?: string;
  primaryHex?: string;
  glowHex?: string;
  eyeHex?: string;
  ornamentStyle?: 'none' | 'crown' | 'halo' | 'pauldrons' | 'wings' | 'spikes';
  auraHex?: string;
  auraStyle?: 'rings' | 'embers' | 'frost' | 'stones' | 'tempest';
  abilityTintHex?: string;
  abilitySecondaryHex?: string;
  arenaFloorHex?: string;
  arenaSkyHorizonHex?: string;
  arenaFlameHex?: string;
  profileFrameHex?: string;
  profileTitle?: string;
  emoteStyle?: 'salute' | 'channel' | 'flourish' | 'slam';
  victoryStyle?: 'ascend' | 'blazing_crest' | 'tidal_crown' | 'monolith_roar' | 'tempest_spin';
}

export interface CosmeticItem {
  id: string;
  name: string;
  description: string;
  category: CosmeticCategory;
  rarity: RarityTier;
  element: ElementId | 'all';
  priceElm: number;
  bundleItemIds?: string[];
  appearance: CosmeticAppearanceSpec;
}

export interface CurrencyPackage {
  id: string;
  label: string;
  elmAmount: number;
  bonusElm: number;
  simulatedPriceLabel: string;
  tag?: string;
}

export interface EquippedCosmetics {
  characterSkinId: string | null;
  abilitySkinId: string | null;
  auraId: string | null;
  emoteId: string | null;
  victoryAnimId: string | null;
  arenaId: string | null;
  profileId: string | null;
}

export interface BattlePassRewardTier {
  level: number;
  xpRequired: number;
  freeReward: {
    type: 'elm' | 'cosmetic';
    elm?: number;
    cosmeticId?: string;
    label: string;
  };
  premiumReward: {
    type: 'elm' | 'cosmetic';
    elm?: number;
    cosmeticId?: string;
    label: string;
  };
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardXp: number;
  rewardElm: number;
  claimed: boolean;
  challengeType?: 'daily' | 'weekly' | 'seasonal';
}

export interface ClaimHistoryEntry {
  id: string;
  label: string;
  track: 'free' | 'premium' | 'challenge';
  claimedAt: string;
}

export interface EconomyState {
  elmBalance: number;
  ownedItemIds: string[];
  favoriteItemIds?: string[];
  equipped: EquippedCosmetics;
  battlePassXp: number;
  premiumPassUnlocked: boolean;
  claimedFreeLevels: number[];
  claimedPremiumLevels: number[];
  claimHistory?: ClaimHistoryEntry[];
  challenges: DailyChallenge[];
  totalMatchesCompleted: number;
  totalInteractionsTriggered: number;
}
