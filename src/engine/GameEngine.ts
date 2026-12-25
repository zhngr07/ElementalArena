import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  MATCH_DURATION_SECONDS,
} from '../core/Constants';
import type {
  AIDifficultyTier,
  AIPersonalityId,
  AbilityId,
  CosmeticAppearanceSpec,
  ElementId,
  EquippedCosmetics,
  FloatingDamageEvent,
  GameMode,
  GameSettings,
  HUDFeedbackBanner,
  MatchHUDState,
  MatchResultStats,
  TrainingDummyMode,
} from '../core/types';
import {
  MATCH_MODE_CONFIGS,
  getElementForTrialRound,
  getTierForEnduranceRound,
} from '../modes/MatchModes';
import { AI_DIFFICULTY_TUNINGS, AI_PERSONALITIES } from '../ai/AIPersonality';
import { AssetFactory } from './AssetFactory';
import { ArenaScene } from '../scenes/ArenaScene';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { buildHumanoidFighter } from '../characters/FighterBuilder';
import { FighterController } from '../characters/FighterController';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { InputManager } from '../controls/InputManager';
import { ParticleSystem } from '../effects/ParticleSystem';
import { ElementalVFXManager } from '../effects/ElementalVFXManager';
import { EvolutionVFXManager } from '../effects/EvolutionVFXManager';
import { AudioEngine } from '../audio/AudioEngine';
import { CombatFeedback } from '../combat/CombatFeedback';
import { CombatManager } from '../combat/CombatManager';
import { CombatEventSystem } from '../combat/CombatEventSystem';
import { EVOLUTION_CONFIG } from '../combat/EvolutionConfig';
import { COMBAT_CONFIG } from '../combat/CombatConfig';
import { HealthSystem } from '../combat/HealthSystem';
import type { DamageEvent } from '../combat/CombatTypes';
import { BOSS_REGISTRY, type BossId } from '../../shared/bosses';
import { BossEncounterSystem, type ActiveBossTelegraph } from '../modes/BossEncounterSystem';
import { ABILITY_DEFINITIONS } from '../abilities/AbilityRegistry';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER } from '../elements/ElementDefinitions';
import { ElementalAbilityManager } from '../elements/ElementalAbilityManager';
import { ElementalTrapSystem } from '../elements/ElementalTrapSystem';
import { ElementalDecoySystem } from '../elements/ElementalDecoySystem';
import { ElementalAwakeningSystem } from '../elements/ElementalAwakeningSystem';
import { UltimateAbilitySystem } from '../elements/UltimateAbilitySystem';
import { getCosmeticById } from '../store/EconomyStore';
import {
  MULTIPLAYER_ARENAS,
  normalizeArenaId,
  type MultiplayerArenaId,
} from '../../shared/ArenaConfigs';
import type {
  NetworkCombatEvent,
  NetworkMatchSnapshot,
  ServerMessage,
} from '../../shared/multiplayerProtocol';
import type { OnlineClient } from '../multiplayer/OnlineClient';
import {
  PredictionReconciliationBuffer,
  RemoteSnapshotBuffer,
} from '../multiplayer/SnapshotInterpolator';

export interface EngineCallbacks {
  onHudUpdate: (hud: MatchHUDState) => void;
  onPauseRequest: () => void;
  onMatchEnd: (result: MatchResultStats) => void;
}

export class GameEngine {
  readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private assets: AssetFactory;
  private arena: ArenaScene;
  private physics: PhysicsWorld;
  private particles: ParticleSystem;
  private elementalVfx: ElementalVFXManager;
  private evolutionVfx: EvolutionVFXManager;
  private elementalManager: ElementalAbilityManager;
  private trapSystem = new ElementalTrapSystem();
  private decoySystem = new ElementalDecoySystem();
  private evolutionEvents = new CombatEventSystem();
  readonly audio: AudioEngine;
  private cameraRig: ThirdPersonCamera;
  readonly input: InputManager;

  private combatManager: CombatManager;
  private combatFeedback: CombatFeedback;

  private player: FighterController;
  private opponent: FighterController;
  private damagePopups: FloatingDamageEvent[] = [];

  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private mode: GameMode = 'duel';
  private simState: 'title' | 'showcase' | 'playing' | 'paused' | 'gameover' = 'title';
  private currentRound = 1;
  private matchTimeRemaining = MATCH_DURATION_SECONDS;
  private matchElapsed = 0;
  private hitstopTimer = 0;
  private lastHitTimestamp = 0;
  private totalElapsed = 0;
  private lastFrameMs = 0;
  private hudEmitTimer = 0;
  private frameId = 0;
  private disposed = false;
  private dynamicResScale = 1.0;
  private frameTimeAccum = 0;
  private frameTimeCount = 0;

  // Prototype 0.5 Feedback & Cosmetic Loadout State
  private feedbackBanner: HUDFeedbackBanner | null = null;
  private feedbackBannerTimer = 0;
  private nextBannerId = 1;
  private interactionsTriggered = 0;
  private showcaseAnimTimer = 0;
  private playerAbilityTint: { primary?: string; secondary?: string } | undefined;
  private equippedLoadout: EquippedCosmetics = {
    characterSkinId: null,
    abilitySkinId: null,
    auraId: null,
    emoteId: null,
    victoryAnimId: null,
    arenaId: null,
    profileId: null,
  };

  // Prototype 0.6 Mode, AI, Intro, Props & Training State
  private aiPersonality: AIPersonalityId = 'tactician';
  private aiDifficulty: AIDifficultyTier = 'fighter';
  private trainingDummyMode: TrainingDummyMode = 'sparring';
  private totalStageRounds = 1;
  private roundsCleared = 0;
  private propsDestroyed = 0;
  private introTimer = 0;
  private readonly introDuration = 2.6;
  private roundTransitionTimer = 0;
  private dodgeTrailTimer = 0;
  private trainingDamageHistory: Array<{ t: number; dmg: number }> = [];
  private trainingLastHitDamage = 0;
  private screenFlashTone: MatchHUDState['screenFlashTone'] = null;
  private screenFlashTimer = 0;
  private winnerIsPlayer = true;

  // Prototype 0.7 / 0.8 Online Multiplayer State
  private onlineClient: OnlineClient | null = null;
  private onlineUnsubMessages: (() => void) | null = null;
  private onlineRemoteBuffer = new RemoteSnapshotBuffer();
  private onlinePredBuffer = new PredictionReconciliationBuffer();
  private onlineLocalPlayerId = '';
  private onlineMatchPhase: 'countdown' | 'active' | 'paused_reconnect' | 'finished' = 'countdown';
  private onlineCountdownSeconds = 3;
  private onlineReconnectNotice: string | null = null;
  private onlineReconnectGrace = 0;
  private onlineInputSeq = 0;
  private onlineInputSendTimer = 0;
  private onlineLatestSnapshot: NetworkMatchSnapshot | null = null;
  private selectedArenaId: MultiplayerArenaId = 'elemental_temple';

  // Update 1.3 PvE Boss Mode & Spectator Mode State
  private bossSystem: BossEncounterSystem | null = null;
  private activeBossId: BossId | null = null;
  private bossTelegraphMeshes = new Map<number, { group: THREE.Group; fill: THREE.Mesh; ring: THREE.Mesh }>();
  private isSpectating = false;
  private spectatorCameraMode: 'overview' | 'player1' | 'player2' = 'overview';
  private spectatorAngle = 0.55;
  private pageHidden = false;
  private contextLost = false;
  private readonly onVisibilityChange: () => void;
  private readonly onContextLost: (e: Event) => void;
  private readonly onContextRestored: () => void;

  private callbacks: EngineCallbacks;
  private resizeObserver: ResizeObserver;

  constructor(private container: HTMLElement, callbacks: EngineCallbacks) {
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.applyRendererResolution();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'arena-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.2, 420);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.assets = new AssetFactory();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.arena = new ArenaScene(this.scene, this.assets, this.isSoftwareGl, maxAniso);
    this.physics = new PhysicsWorld();
    void this.physics.init();

    this.particles = new ParticleSystem(this.scene, this.assets);
    this.elementalVfx = new ElementalVFXManager(
      this.scene,
      this.particles,
      this.assets,
      this.isSoftwareGl,
    );
    this.elementalManager = new ElementalAbilityManager();
    this.evolutionVfx = new EvolutionVFXManager(this.scene, this.assets);
    this.audio = new AudioEngine();
    this.cameraRig = new ThirdPersonCamera(this.camera);

    this.combatManager = new CombatManager();
    this.combatFeedback = new CombatFeedback(
      this.particles,
      this.audio,
      this.cameraRig,
      this.camera,
    );

    this.input = new InputManager(
      () => {
        if (this.simState === 'playing') {
          this.callbacks.onPauseRequest();
        }
      },
      () => {
        this.emitHudSnapshot();
      },
    );
    this.input.attachCanvas(this.renderer.domElement);

    const pBody = this.physics.registerFighter('player', 0, 0, 10);
    const oBody = this.physics.registerFighter('opponent', 0, 0, -10);

    const pRig = buildHumanoidFighter('PlayerFighter', 'fire', this.assets, this.arena.textures, this.isSoftwareGl);
    const oRig = buildHumanoidFighter('OpponentFighter', 'water', this.assets, this.arena.textures, this.isSoftwareGl);

    this.scene.add(pRig.root);
    this.scene.add(oRig.root);

    this.player = new FighterController('player', 'Challenger', 'fire', pRig, pBody, true);
    this.opponent = new FighterController('opponent', 'Warden AI', 'water', oRig, oBody, false);

    this.combatManager.registerFighter(this.player.combat);
    this.combatManager.registerFighter(this.opponent.combat);

    this.player.reset('fire', 0, 10, Math.PI);
    this.opponent.reset('water', 0, -10, 0);
    this.cameraRig.resetBehindPlayer(0, 10, 0, -10);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applySettings(this.settings);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.onVisibilityChange = () => {
      this.pageHidden = typeof document !== 'undefined' && document.hidden;
      if (this.pageHidden) {
        this.input.clearHeldInputs();
      } else {
        this.lastFrameMs = performance.now();
      }
    };
    this.onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.input.clearHeldInputs();
    };
    this.onContextRestored = () => {
      this.contextLost = false;
      this.lastFrameMs = performance.now();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    this.lastFrameMs = performance.now();
    this.startLoop();
  }

  updateCallbacks(callbacks: EngineCallbacks): void {
    this.callbacks = callbacks;
  }

  applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.input.setKeyBindings(next.keybindings);
    this.arena.applyQualityPreset(next.graphicsQuality);
    this.elementalVfx.setGraphicsQuality(next.graphicsQuality);
    this.particles.applyDensitySettings(
      next.graphicsQuality,
      next.particleDensity,
      next.combatVfxQuality,
    );
    this.audio.setVolumes(
      next.soundVolume,
      next.musicVolume,
      next.masterVolume,
      next.environmentVolume,
      next.uiVolume ?? 0.8,
    );
    this.audio.setHapticsEnabled(next.hapticsEnabled ?? true);
    this.cameraRig.setShakeIntensity(next.cameraShakeIntensity);
    if (!next.adaptiveResolution) {
      this.dynamicResScale = 1.0;
    }
    if (next.selectedArenaId && next.selectedArenaId !== this.selectedArenaId && this.mode !== 'online') {
      this.setArena(next.selectedArenaId);
    }
    this.applyRendererResolution();
    if (this.simState === 'playing' || this.simState === 'paused') {
      this.emitHudSnapshot();
    }
  }

  setArena(rawArenaId: string): void {
    const arenaId = normalizeArenaId(rawArenaId);
    this.selectedArenaId = arenaId;
    this.arena.loadArena(arenaId);
    this.audio.setArenaAmbience(MULTIPLAYER_ARENAS[arenaId].palette.ambienceType);
    this.arena.applyQualityPreset(this.settings.graphicsQuality);
    this.renderMenuFrameImmediate();
  }

  applyCosmeticLoadout(equipped: EquippedCosmetics): void {
    this.equippedLoadout = { ...equipped };
    this.refreshPlayerAppearance();
  }

  private refreshPlayerAppearance(
    previewSkinSpec?: CosmeticAppearanceSpec,
    previewAuraSpec?: CosmeticAppearanceSpec,
    previewArenaSpec?: CosmeticAppearanceSpec,
  ): void {
    const skinItem = getCosmeticById(this.equippedLoadout.characterSkinId);
    const auraItem = getCosmeticById(this.equippedLoadout.auraId);
    const vfxItem = getCosmeticById(this.equippedLoadout.abilitySkinId);
    const arenaItem = getCosmeticById(this.equippedLoadout.arenaId);
    const profileItem = getCosmeticById(this.equippedLoadout.profileId);

    const activeElement = this.player.combat.element;
    const effectiveSkinSpec =
      previewSkinSpec ||
      (skinItem && (skinItem.element === activeElement || skinItem.element === 'all')
        ? skinItem.appearance
        : undefined);
    const effectiveAuraSpec = previewAuraSpec || auraItem?.appearance;

    this.player.rig.applyCosmetics(activeElement, effectiveSkinSpec, effectiveAuraSpec);

    if (vfxItem && (vfxItem.element === activeElement || vfxItem.element === 'all')) {
      this.playerAbilityTint = {
        primary: vfxItem.appearance.abilityTintHex,
        secondary: vfxItem.appearance.abilitySecondaryHex,
      };
    } else {
      this.playerAbilityTint = undefined;
    }

    this.arena.applyArenaTheme(previewArenaSpec || arenaItem?.appearance);

    if (profileItem?.appearance.profileTitle) {
      this.player.combat.name = profileItem.appearance.profileTitle;
    } else {
      this.player.combat.name = 'Challenger';
    }
    this.renderMenuFrameImmediate();
  }

  private renderMenuFrameImmediate(): void {
    if (this.disposed) return;
    if (this.simState === 'title' || this.simState === 'showcase') {
      this.renderer.render(this.scene, this.camera);
    }
  }

  rotatePreviewFighter(deltaYaw: number): void {
    this.player.yaw += deltaYaw;
    this.player.combat.yaw = this.player.yaw;
    this.player.rig.root.rotation.y = this.player.yaw;
    this.renderMenuFrameImmediate();
  }

  resetPreviewRotation(): void {
    this.player.yaw = Math.PI;
    this.player.combat.yaw = Math.PI;
    this.player.rig.root.rotation.y = Math.PI;
    this.renderMenuFrameImmediate();
  }

  playUiSound(kind: 'click' | 'purchase' | 'claim' | 'equip' | 'victory' | 'defeat'): void {
    if (kind === 'purchase') this.audio.playPurchase();
    else if (kind === 'claim') this.audio.playRewardClaim();
    else if (kind === 'equip') this.audio.playEquip();
    else if (kind === 'victory') this.audio.playVictory();
    else if (kind === 'defeat') this.audio.playDefeat();
    else this.audio.playMenuClick();
  }

  previewCosmeticItem(spec?: CosmeticAppearanceSpec, category?: string): void {
    if (!spec || !category) {
      this.clearActiveEffects();
      this.refreshPlayerAppearance();
      return;
    }
    if (category === 'character_skins' || category === 'bundles') {
      this.refreshPlayerAppearance(spec, spec.auraHex ? spec : undefined);
    } else if (category === 'auras') {
      this.refreshPlayerAppearance(undefined, spec);
    } else if (category === 'arenas') {
      this.refreshPlayerAppearance(undefined, undefined, spec);
    } else if (category === 'ability_skins') {
      const el = this.player.combat.element;
      const sampleAbility: Record<ElementId, AbilityId> = {
        fire: 'fireball',
        water: 'water_projectile',
        earth: 'rock_throw',
        air: 'air_blast',
      };
      this.previewShowcaseAbility(el, sampleAbility[el], {
        primary: spec.abilityTintHex,
        secondary: spec.abilitySecondaryHex,
      });
    } else if (category === 'emotes') {
      this.showcaseAnimTimer = 1.2;
      this.player.animator.setState(spec.emoteStyle === 'slam' ? 'heavy_attack' : 'cast', 0.9, true);
      this.renderMenuFrameImmediate();
    } else if (category === 'victory_animations') {
      this.showcaseAnimTimer = 1.5;
      this.player.animator.setState('victory', 1, true);
      this.renderMenuFrameImmediate();
    }
  }

  setMenuMode(mode: 'title' | 'showcase'): void {
    if (this.simState === 'playing' || this.simState === 'paused') return;
    this.clearActiveEffects();
    this.simState = mode;
    if (mode === 'showcase') {
      this.physics.setFighterPosition('player', 0, 0, 10);
      this.player.yaw = Math.PI * 0.92;
      this.player.syncVisualTransform();
      this.cameraRig.snapShowcaseFocus(this.player.body.x, this.player.body.z, this.player.yaw);
    }
    this.renderMenuFrameImmediate();
  }

  previewShowcaseAbility(
    element: ElementId,
    abilityId: AbilityId,
    tintOverride?: { primary?: string; secondary?: string },
  ): void {
    this.previewPlayerElement(element);
    this.clearActiveEffects();
    const def = ABILITY_DEFINITIONS[abilityId];
    this.player.combat.hp = this.player.combat.maxHp;
    this.player.combat.energy = this.player.combat.maxEnergy;
    this.player.combat.cooldowns.abilities[def.slot] = 0;
    this.player.combat.castingSlot = null;
    this.player.combat.castingTimer = 0;
    this.player.yaw = Math.PI * 0.92;
    this.player.syncCombatKinematics();
    this.cameraRig.snapShowcaseFocus(this.player.body.x, this.player.body.z, this.player.yaw);

    this.showcaseAnimTimer = 0.85;
    this.player.elementalAnim.playShowcaseAbility(element, abilityId);
    this.audio.playAbilityCast(element);

    // Aim showcase projectiles slightly diagonally so they arc across the open arena side instead of into the camera lens
    const previewYaw = this.player.yaw - 0.62;
    const { spawned, zone } = this.elementalManager.beginCast(
      this.player.combat,
      def.slot,
      previewYaw,
      this.combatManager,
      undefined,
      tintOverride || this.playerAbilityTint,
      true,
    );
    if (spawned) {
      spawned.canHit = false;
      spawned.vx *= 0.45;
      spawned.vz *= 0.45;
      spawned.life = Math.min(spawned.life, 1.35);
      spawned.maxLife = spawned.life;
      this.elementalVfx.spawnAbilityVisual(spawned);
    }
    if (zone) {
      this.elementalVfx.spawnEnvironmentZone(zone);
    }
    this.renderMenuFrameImmediate();
  }

  private applyRendererResolution(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const preset = GRAPHICS_PRESETS[this.settings.graphicsQuality];
    const targetRatio = Math.min(
      preset.pixelRatioCap,
      (window.devicePixelRatio || 1) * this.settings.resolutionScale * this.dynamicResScale,
    );
    this.renderer.setPixelRatio(Math.max(0.65, targetRatio));
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyRendererResolution();
  }

  previewPlayerElement(element: ElementId): void {
    this.player.combat.element = element;
    this.player.rig.setElement(element);
    this.player.animController.setElement(element);
    const oppIdx = (ELEMENT_ORDER.indexOf(element) + 1) % ELEMENT_ORDER.length;
    const oppElement = ELEMENT_ORDER[oppIdx];
    this.opponent.combat.element = oppElement;
    this.opponent.rig.setElement(oppElement);
    this.opponent.animController.setElement(oppElement);
    this.refreshPlayerAppearance();
  }

  startMatch(
    playerElement: ElementId,
    mode: GameMode,
    aiPersonality: AIPersonalityId = this.aiPersonality,
    aiDifficulty: AIDifficultyTier = this.aiDifficulty,
    skipIntroImmediately = false,
  ): void {
    this.cleanupOnlineSession();
    this.bossSystem = null;
    this.activeBossId = null;
    this.opponent.rig.root.scale.setScalar(1);
    this.opponent.combat.maxHp = COMBAT_CONFIG.health.maxHp;
    const modeCfg = MATCH_MODE_CONFIGS[mode];
    this.currentRound = 1;
    this.totalStageRounds = modeCfg.totalRounds;
    this.roundsCleared = 0;
    this.aiPersonality = aiPersonality;
    this.aiDifficulty = aiDifficulty;

    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.arena.props.resetAll();
    this.damagePopups = [];
    this.feedbackBanner = null;
    this.feedbackBannerTimer = 0;
    this.interactionsTriggered = 0;
    this.propsDestroyed = 0;
    this.trainingDamageHistory = [];
    this.trainingLastHitDamage = 0;
    this.screenFlashTone = null;
    this.screenFlashTimer = 0;
    this.roundTransitionTimer = 0;
    this.mode = mode;
    this.matchTimeRemaining = modeCfg.hasTimer ? modeCfg.durationSeconds : MATCH_DURATION_SECONDS;
    this.matchElapsed = 0;
    this.hitstopTimer = 0;
    this.lastHitTimestamp = 0;

    const oppElement =
      mode === 'elemental_trial'
        ? getElementForTrialRound(playerElement, 1)
        : ELEMENT_ORDER[(ELEMENT_ORDER.indexOf(playerElement) + 1) % ELEMENT_ORDER.length];
    const effectiveTier =
      mode === 'endurance' ? getTierForEnduranceRound(aiDifficulty, 1) : aiDifficulty;

    this.physics.setFighterPosition('player', 0, 0, 10);
    this.physics.setFighterPosition('opponent', 0, 0, -10);

    this.player.reset(playerElement, 0, 10, Math.PI);
    this.opponent.reset(oppElement, 0, -10, 0);
    this.opponent.configureAI(
      aiPersonality,
      effectiveTier,
      mode === 'training' ? this.trainingDummyMode : undefined,
    );
    this.opponent.combat.name =
      mode === 'training'
        ? 'Practice Sentinel'
        : `${AI_PERSONALITIES[aiPersonality].name} (${ELEMENT_DEFINITIONS[oppElement].name})`;
    this.refreshPlayerAppearance();

    this.introTimer = mode === 'training' || skipIntroImmediately ? 0 : this.introDuration;
    this.cameraRig.resetBehindPlayer(0, 10, 0, -10);
    this.simState = 'playing';
    this.input.clearHeldInputs();
    this.input.setEnabled(this.introTimer <= 0);
    this.audio.startAmbientMusic();
    this.audio.startArenaAmbience();
    this.emitHudSnapshot();
  }

  startBossMatch(
    playerElement: ElementId,
    bossId: BossId,
    skipIntroImmediately = false,
  ): void {
    const boss = BOSS_REGISTRY[bossId];
    this.cleanupOnlineSession();
    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.selectedArenaId = normalizeArenaId(boss.arenaId);
    this.arena.loadArena(this.selectedArenaId);
    this.arena.applyQualityPreset(this.settings.graphicsQuality);
    this.arena.props.resetAll();
    this.audio.setArenaAmbience(MULTIPLAYER_ARENAS[this.selectedArenaId].palette.ambienceType);

    this.damagePopups = [];
    this.feedbackBanner = null;
    this.feedbackBannerTimer = 0;
    this.interactionsTriggered = 0;
    this.propsDestroyed = 0;
    this.trainingDamageHistory = [];
    this.trainingLastHitDamage = 0;
    this.screenFlashTone = null;
    this.screenFlashTimer = 0;
    this.roundTransitionTimer = 0;
    this.currentRound = 1;
    this.totalStageRounds = 1;
    this.roundsCleared = 0;
    this.mode = 'boss';
    this.activeBossId = bossId;
    this.bossSystem = new BossEncounterSystem(bossId);
    this.matchTimeRemaining = MATCH_MODE_CONFIGS.boss.durationSeconds;
    this.matchElapsed = 0;
    this.hitstopTimer = 0;
    this.lastHitTimestamp = 0;

    this.physics.setFighterPosition('player', 0, 0, 10.5);
    this.physics.setFighterPosition('opponent', 0, 0, -9.5);

    this.player.reset(playerElement, 0, 10.5, Math.PI);
    this.player.combat.maxHp = COMBAT_CONFIG.health.maxHp;
    this.player.combat.hp = this.player.combat.maxHp;

    this.opponent.reset(boss.primaryElement, 0, -9.5, 0);
    this.opponent.combat.maxHp = boss.maxHp;
    this.opponent.combat.hp = boss.maxHp;
    this.opponent.combat.name = boss.name;
    this.opponent.rig.root.scale.setScalar(boss.scale);
    this.opponent.rig.applyCosmetics(
      boss.primaryElement,
      {
        armorHex: boss.armorHex,
        clothHex: boss.clothHex,
        glowHex: boss.glowHex,
        trimClothHex: boss.glowHex,
      },
      { auraHex: boss.phases[0].auraHex },
    );

    this.refreshPlayerAppearance();

    this.introTimer = skipIntroImmediately ? 0 : 1.6;
    this.cameraRig.resetBehindPlayer(0, 10.5, 0, -9.5);
    this.simState = 'playing';
    this.input.clearHeldInputs();
    this.input.setEnabled(this.introTimer <= 0);
    this.audio.startAmbientMusic();
    this.audio.startArenaAmbience();
    this.pushBanner(boss.phases[0].bannerText, 'warn', boss.primaryElement, 2.2);
    this.emitHudSnapshot();
  }

  setSpectatorCameraMode(mode: 'overview' | 'player1' | 'player2'): void {
    this.spectatorCameraMode = mode;
  }

  startSpectateMatch(
    startMsg: Extract<ServerMessage, { type: 'spectate_started' }>,
    client: OnlineClient,
  ): void {
    this.cleanupOnlineSession();
    this.bossSystem = null;
    this.activeBossId = null;
    this.opponent.rig.root.scale.setScalar(1);
    this.opponent.combat.maxHp = COMBAT_CONFIG.health.maxHp;
    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.arena.props.resetAll();
    this.damagePopups = [];
    this.feedbackBanner = null;
    this.feedbackBannerTimer = 0;
    this.screenFlashTone = null;
    this.screenFlashTimer = 0;
    this.hitstopTimer = 0;
    this.lastHitTimestamp = 0;

    this.isSpectating = true;
    this.spectatorCameraMode = 'overview';
    this.spectatorAngle = 0.55;
    this.mode = 'online';
    this.onlineClient = client;

    const f0 = startMsg.fighters[0];
    const f1 = startMsg.fighters[1];
    this.onlineLocalPlayerId = f0.playerId;
    this.onlineMatchPhase = 'active';
    this.onlineCountdownSeconds = 0;
    this.matchTimeRemaining = startMsg.config.durationSeconds;
    this.matchElapsed = 0;
    this.introTimer = 0;

    const resolvedArenaId = normalizeArenaId(startMsg.arenaId);
    const arenaCfg = MULTIPLAYER_ARENAS[resolvedArenaId];
    this.selectedArenaId = resolvedArenaId;
    this.arena.loadArena(resolvedArenaId);
    this.arena.applyQualityPreset(this.settings.graphicsQuality);
    this.audio.setArenaAmbience(arenaCfg.palette.ambienceType);

    this.player.reset(f0.element, arenaCfg.spawnPoints[0].x, arenaCfg.spawnPoints[0].z, arenaCfg.spawnPoints[0].yaw);
    this.opponent.reset(f1.element, arenaCfg.spawnPoints[1].x, arenaCfg.spawnPoints[1].z, arenaCfg.spawnPoints[1].yaw);
    this.player.combat.name = f0.displayName;
    this.opponent.combat.name = f1.displayName;
    this.player.rig.applyCosmetics(f0.element);
    this.opponent.rig.applyCosmetics(f1.element);

    this.simState = 'playing';
    this.input.clearHeldInputs();
    this.input.setEnabled(false);
    this.audio.startAmbientMusic();
    this.audio.startArenaAmbience();

    this.onlineUnsubMessages = client.subscribeMessages((msg) => {
      if (!this.isSpectating) return;
      if (msg.type === 'match_snapshot') {
        this.handleSpectatorSnapshot(msg.snapshot);
      } else if (msg.type === 'match_result') {
        this.onlineMatchPhase = 'finished';
        this.simState = 'gameover';
        this.winnerIsPlayer = msg.result.winnerId === this.onlineLocalPlayerId;
        this.pushBanner('MATCH CONCLUDED', 'info', undefined, 2.5);
        this.emitHudSnapshot();
      } else if (msg.type === 'spectate_stopped') {
        this.pushBanner(msg.reason || 'SPECTATING ENDED', 'info', undefined, 2.0);
        this.emitHudSnapshot();
      }
    });

    this.emitHudSnapshot();
  }

  private handleSpectatorSnapshot(snapshot: NetworkMatchSnapshot): void {
    this.onlineLatestSnapshot = snapshot;
    this.onlineMatchPhase = snapshot.phase;
    this.onlineCountdownSeconds = snapshot.countdownRemaining;
    this.matchTimeRemaining = snapshot.timeRemaining;
    this.matchElapsed = snapshot.matchElapsed;

    const f0 = snapshot.fighters.find((f) => f.playerId === this.onlineLocalPlayerId) ?? snapshot.fighters[0];
    const f1 = snapshot.fighters.find((f) => f.playerId !== f0?.playerId) ?? snapshot.fighters[1];
    if (f0) {
      this.player.applyAuthoritativeLocalState(f0, { x: f0.x, z: f0.z });
    }
    if (f1) {
      this.opponent.applyRemoteCombatSync(f1);
      this.onlineRemoteBuffer.push(f1, performance.now());
    }
    this.arena.props.applyNetworkPropStates(snapshot.props);
    this.emitHudSnapshot();
  }

  skipIntro(): void {
    if (this.simState !== 'playing' || this.introTimer <= 0) return;
    this.introTimer = 0;
    this.input.clearHeldInputs();
    this.input.setEnabled(true);
    this.cameraRig.resetBehindPlayer(
      this.player.body.x,
      this.player.body.z,
      this.opponent.body.x,
      this.opponent.body.z,
    );
    this.pushBanner('FIGHT!', 'info', this.player.combat.element, 1.1);
    this.emitHudSnapshot();
  }

  setTrainingDummyMode(dummyMode: TrainingDummyMode): void {
    this.trainingDummyMode = dummyMode;
    this.opponent.ai.trainingDummyMode = dummyMode;
    this.pushBanner(`DUMMY: ${dummyMode.toUpperCase()}`, 'info', this.opponent.combat.element, 1.2);
    this.emitHudSnapshot();
  }

  resetTrainingArena(): void {
    if (this.mode !== 'training') return;
    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.arena.props.resetAll();
    this.damagePopups = [];
    this.trainingDamageHistory = [];
    this.trainingLastHitDamage = 0;
    this.physics.setFighterPosition('player', 0, 0, 10);
    this.physics.setFighterPosition('opponent', 0, 0, -10);
    this.player.reset(this.player.combat.element, 0, 10, Math.PI);
    this.opponent.reset(this.opponent.combat.element, 0, -10, 0);
    this.opponent.configureAI(this.aiPersonality, this.aiDifficulty, this.trainingDummyMode);
    this.opponent.combat.name = 'Practice Sentinel';
    this.refreshPlayerAppearance();
    this.cameraRig.resetBehindPlayer(0, 10, 0, -10);
    this.pushBanner('TRAINING ARENA RESET', 'info', this.player.combat.element, 1.2);
    this.emitHudSnapshot();
  }

  setPaused(paused: boolean): void {
    if (paused) {
      if (this.simState === 'playing') {
        this.simState = 'paused';
        this.input.setEnabled(false);
        this.input.exitPointerLock();
      }
    } else {
      if (this.simState === 'paused') {
        this.simState = 'playing';
        this.input.clearHeldInputs();
        this.input.setEnabled(true);
        this.lastFrameMs = performance.now();
        this.emitHudSnapshot();
      }
    }
  }

  private cleanupOnlineSession(): void {
    if (this.onlineUnsubMessages) {
      this.onlineUnsubMessages();
      this.onlineUnsubMessages = null;
    }
    this.onlineRemoteBuffer.clear();
    this.onlinePredBuffer.clear();
    this.onlineLatestSnapshot = null;
    this.onlineReconnectNotice = null;
    this.onlineReconnectGrace = 0;
    this.onlineClient = null;
    this.isSpectating = false;
  }

  startOnlineMatch(
    startMsg: Extract<ServerMessage, { type: 'match_start' }>,
    client: OnlineClient,
  ): void {
    this.cleanupOnlineSession();
    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.arena.props.resetAll();
    this.damagePopups = [];
    this.feedbackBanner = null;
    this.feedbackBannerTimer = 0;
    this.interactionsTriggered = 0;
    this.propsDestroyed = 0;
    this.screenFlashTone = null;
    this.screenFlashTimer = 0;
    this.roundTransitionTimer = 0;
    this.hitstopTimer = 0;
    this.lastHitTimestamp = 0;

    this.bossSystem = null;
    this.activeBossId = null;
    this.opponent.rig.root.scale.setScalar(1);
    this.opponent.combat.maxHp = COMBAT_CONFIG.health.maxHp;
    this.mode = 'online';
    this.currentRound = 1;
    this.totalStageRounds = 1;
    this.roundsCleared = 0;
    this.matchTimeRemaining = startMsg.config.durationSeconds;
    this.matchElapsed = 0;
    this.introTimer = 0;

    this.onlineClient = client;
    const localSlot = startMsg.yourSlot;
    const remoteSlot: 0 | 1 = localSlot === 0 ? 1 : 0;
    const localInfo = startMsg.fighters[localSlot];
    const remoteInfo = startMsg.fighters[remoteSlot];

    this.onlineLocalPlayerId = localInfo.playerId;
    this.onlineMatchPhase = startMsg.countdownSeconds > 0 ? 'countdown' : 'active';
    this.onlineCountdownSeconds = startMsg.countdownSeconds;
    this.onlineInputSeq = 0;
    this.onlineInputSendTimer = 0;

    const resolvedArenaId = normalizeArenaId(startMsg.arenaId);
    const arenaCfg = MULTIPLAYER_ARENAS[resolvedArenaId];
    const localSpawn = arenaCfg.spawnPoints[localSlot];
    const remoteSpawn = arenaCfg.spawnPoints[remoteSlot];

    this.physics.setFighterPosition('player', localSpawn.x, 0, localSpawn.z);
    this.physics.setFighterPosition('opponent', remoteSpawn.x, 0, remoteSpawn.z);

    this.player.reset(localInfo.element, localSpawn.x, localSpawn.z, localSpawn.yaw);
    this.opponent.reset(remoteInfo.element, remoteSpawn.x, remoteSpawn.z, remoteSpawn.yaw);
    // Apply each player's elemental look + optional cosmetics consistently
    this.refreshPlayerAppearance();
    this.player.combat.name = localInfo.displayName;
    this.opponent.combat.name = remoteInfo.displayName;
    const oppSkin = remoteInfo.characterSkinId ? getCosmeticById(remoteInfo.characterSkinId) : undefined;
    const oppAura = remoteInfo.auraId ? getCosmeticById(remoteInfo.auraId) : undefined;
    this.opponent.rig.applyCosmetics(
      remoteInfo.element,
      oppSkin && (oppSkin.element === remoteInfo.element || oppSkin.element === 'all') ? oppSkin.appearance : undefined,
      oppAura?.appearance,
    );
    this.selectedArenaId = resolvedArenaId;
    this.arena.loadArena(resolvedArenaId);
    this.arena.applyQualityPreset(this.settings.graphicsQuality);
    this.audio.setArenaAmbience(arenaCfg.palette.ambienceType);

    this.cameraRig.resetBehindPlayer(localSpawn.x, localSpawn.z, remoteSpawn.x, remoteSpawn.z);
    this.simState = 'playing';
    this.input.clearHeldInputs();
    this.input.setEnabled(true);
    this.audio.startAmbientMusic();
    this.audio.startArenaAmbience();

    this.onlineUnsubMessages = client.subscribeMessages((msg) => {
      if (this.mode !== 'online') return;
      if (msg.type === 'match_snapshot') {
        this.handleOnlineSnapshot(msg.snapshot);
      } else if (msg.type === 'match_reconnect_notice') {
        if (msg.status === 'opponent_disconnected') {
          this.onlineReconnectNotice = `Opponent disconnected — waiting ${msg.graceSeconds}s for reconnection...`;
          this.pushBanner('OPPONENT DISCONNECTED', 'warn', this.opponent.combat.element, 2.5);
        } else if (msg.status === 'match_resumed' || msg.status === 'opponent_reconnected') {
          this.onlineReconnectNotice = null;
          this.pushBanner('OPPONENT RECONNECTED — BATTLE RESUMED', 'info', this.player.combat.element, 1.8);
        }
        this.emitHudSnapshot();
      } else if (msg.type === 'match_result') {
        this.onlineMatchPhase = 'finished';
        this.simState = 'gameover';
        this.winnerIsPlayer = msg.result.winnerId === this.onlineLocalPlayerId;
        this.input.setEnabled(false);
        this.input.exitPointerLock();
        if (msg.result.winnerId === this.onlineLocalPlayerId) {
          this.player.setVictory();
        } else if (msg.result.winnerId) {
          this.opponent.setVictory();
        }
        this.audio.playMatchEnd(this.winnerIsPlayer);
        this.emitHudSnapshot();
      }
    });

    this.emitHudSnapshot();
  }

  returnToTitle(): void {
    this.cleanupOnlineSession();
    this.bossSystem = null;
    this.activeBossId = null;
    this.opponent.rig.root.scale.setScalar(1);
    this.opponent.combat.maxHp = COMBAT_CONFIG.health.maxHp;
    this.mode = 'duel';
    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.damagePopups = [];
    this.feedbackBanner = null;
    this.currentRound = 1;
    this.simState = 'title';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.physics.setFighterPosition('player', 0, 0, 10);
    this.physics.setFighterPosition('opponent', 0, 0, -10);
    this.player.reset(this.player.combat.element, 0, 10, Math.PI);
    this.opponent.reset(this.opponent.combat.element, 0, -10, 0);
    this.refreshPlayerAppearance();
  }

  requestPointerLock(): void {
    this.input.requestPointerLock();
  }

  private pushBanner(text: string, tone: HUDFeedbackBanner['tone'], element?: ElementId, duration = 1.6): void {
    this.feedbackBanner = {
      id: this.nextBannerId++,
      text,
      tone,
      element,
    };
    this.feedbackBannerTimer = duration;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastFrameMs) / 1000;
      this.lastFrameMs = now;

      if (this.pageHidden || this.contextLost) {
        if (this.isSoftwareGl) {
          this.frameId = window.setTimeout(tick, 200);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
        return;
      }

      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.step(dt);
      this.renderer.render(this.scene, this.camera);

      if (!this.isSoftwareGl && this.settings.adaptiveResolution && this.simState === 'playing') {
        this.frameTimeAccum += rawDt;
        this.frameTimeCount += 1;
        if (this.frameTimeCount >= 45) {
          const avgMs = (this.frameTimeAccum / this.frameTimeCount) * 1000;
          this.frameTimeAccum = 0;
          this.frameTimeCount = 0;
          const prevScale = this.dynamicResScale;
          if (avgMs > 28 && this.dynamicResScale > 0.68) {
            this.dynamicResScale = Math.max(0.68, this.dynamicResScale - 0.1);
          } else if (avgMs < 18 && this.dynamicResScale < 1.0) {
            this.dynamicResScale = Math.min(1.0, this.dynamicResScale + 0.05);
          }
          if (Math.abs(prevScale - this.dynamicResScale) > 0.001) {
            this.applyRendererResolution();
          }
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private step(dt: number): void {
    this.totalElapsed += dt;
    this.arena.update(this.totalElapsed);

    if (this.simState === 'title') {
      this.player.updateIdleShowcase(dt, this.totalElapsed);
      this.opponent.updateIdleShowcase(dt, this.totalElapsed + 0.7);
      this.particles.update(dt);
      this.cameraRig.updateTitleOrbit(dt);
      return;
    }

    if (this.simState === 'showcase') {
      if (this.showcaseAnimTimer > 0) {
        this.showcaseAnimTimer = Math.max(0, this.showcaseAnimTimer - dt);
      }
      this.player.updateIdleShowcase(dt, this.totalElapsed, this.showcaseAnimTimer > 0);
      this.opponent.updateIdleShowcase(dt, this.totalElapsed + 0.7);

      const elemOut = this.elementalManager.step(
        dt,
        [this.player.combat],
        this.combatManager,
      );
      for (const id of elemOut.removedInstanceIds) this.elementalVfx.removeAbilityVisual(id);
      for (const id of elemOut.removedZoneIds) this.elementalVfx.removeZoneVisual(id);
      this.elementalVfx.update(
        dt,
        this.totalElapsed,
        this.elementalManager.getActiveInstances(),
        this.elementalManager.getEnvironmentZones(),
      );
      this.particles.update(dt);
      this.cameraRig.updateShowcaseFocus(dt, this.player.body.x, this.player.body.z, this.player.yaw);
      return;
    }

    if (this.simState === 'paused') {
      if (this.mode === 'online') {
        // Keep remote fighter & elemental VFX alive in online mode even if local pause menu is open
        this.stepOnlineVisualsOnly(dt);
      }
      return;
    }

    if (this.feedbackBannerTimer > 0) {
      this.feedbackBannerTimer = Math.max(0, this.feedbackBannerTimer - dt);
      if (this.feedbackBannerTimer === 0) {
        this.feedbackBanner = null;
      }
    }

    if (this.screenFlashTimer > 0) {
      this.screenFlashTimer = Math.max(0, this.screenFlashTimer - dt);
      if (this.screenFlashTimer === 0) {
        this.screenFlashTone = null;
      }
    }

    // Pre-match cinematic camera intro sweep (skippable anytime)
    if (this.simState === 'playing' && this.introTimer > 0) {
      this.introTimer = Math.max(0, this.introTimer - dt);
      this.player.updateIdleShowcase(dt, this.totalElapsed);
      this.opponent.updateIdleShowcase(dt, this.totalElapsed + 0.5);
      this.particles.update(dt);
      const progress01 = 1 - this.introTimer / this.introDuration;
      this.cameraRig.updateIntroSweep(
        dt,
        progress01,
        this.player.body.x,
        this.player.body.z,
        this.opponent.body.x,
        this.opponent.body.z,
      );
      if (this.introTimer === 0) {
        this.input.clearHeldInputs();
        this.input.setEnabled(true);
        this.cameraRig.resetBehindPlayer(
          this.player.body.x,
          this.player.body.z,
          this.opponent.body.x,
          this.opponent.body.z,
        );
        this.audio.playMatchStart();
        this.pushBanner('FIGHT!', 'info', this.player.combat.element, 1.1);
        this.emitHudSnapshot();
      } else {
        this.hudEmitTimer += dt;
        if (this.hudEmitTimer >= 0.065) {
          this.hudEmitTimer = 0;
          this.emitHudSnapshot();
        }
      }
      return;
    }

    if (this.simState === 'playing' && this.roundTransitionTimer > 0) {
      this.roundTransitionTimer = Math.max(0, this.roundTransitionTimer - dt);
      this.player.updateIdleShowcase(dt, this.totalElapsed);
      this.opponent.updateIdleShowcase(dt, this.totalElapsed + 0.5);
      this.particles.update(dt);
      this.cameraRig.updateGameplay(
        dt,
        this.player.body.x,
        this.player.body.y,
        this.player.body.z,
        this.opponent.body.x,
        this.opponent.body.y,
        this.opponent.body.z,
        0,
        0,
        0,
        this.settings.mouseSensitivity,
        0,
        false,
        false,
      );
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.065) {
        this.hudEmitTimer = 0;
        this.emitHudSnapshot();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.particles.update(dt * 0.35);
      this.cameraRig.updateGameplay(
        dt,
        this.player.body.x,
        this.player.body.y,
        this.player.body.z,
        this.opponent.body.x,
        this.opponent.body.y,
        this.opponent.body.z,
        0,
        0,
        0,
        this.settings.mouseSensitivity,
        0,
        false,
        false,
      );
      return;
    }

    const inputSnap = this.input.tickAndRead(dt);

    if (this.simState === 'playing' && this.mode === 'online') {
      if (this.isSpectating) {
        this.stepSpectatorPlaying(dt);
      } else {
        this.stepOnlinePlaying(dt, inputSnap);
      }
      return;
    }

    if (this.simState === 'playing') {
      this.matchElapsed += dt;
      const modeCfg = MATCH_MODE_CONFIGS[this.mode];
      if (modeCfg.hasTimer) {
        this.matchTimeRemaining = Math.max(0, this.matchTimeRemaining - dt);
      }

      const pActions = this.player.updatePlayer(
        dt,
        inputSnap,
        this.cameraRig.yaw,
        this.opponent,
      );
      this.handleFighterActionSideEffects(this.player, pActions, true);

      if (this.mode === 'boss' && this.bossSystem) {
        const bossOut = this.bossSystem.step({
          dt,
          bossHp: this.opponent.combat.hp,
          bossX: this.opponent.body.x,
          bossZ: this.opponent.body.z,
          playerX: this.player.body.x,
          playerZ: this.player.body.z,
          playerY: this.player.body.y,
          playerInvulnerable:
            this.player.combat.isInvulnerable || this.player.combat.dodgeTimer > 0,
          playerBlocking: this.player.combat.isBlocking,
        });
        const speed = 5.4;
        this.opponent.body.vx = bossOut.desiredMoveX * speed;
        this.opponent.body.vz = bossOut.desiredMoveZ * speed;
        this.opponent.yaw = bossOut.desiredYaw;
        this.opponent.combat.yaw = bossOut.desiredYaw;

        if (bossOut.phaseChangedTo) {
          this.audio.playAwakeningStart(this.bossSystem.boss.primaryElement);
          this.cameraRig.addTrauma(0.45);
          this.opponent.rig.applyCosmetics(
            this.bossSystem.boss.primaryElement,
            {
              armorHex: this.bossSystem.boss.armorHex,
              clothHex: this.bossSystem.boss.clothHex,
              glowHex: bossOut.phaseChangedTo.auraHex,
              trimClothHex: bossOut.phaseChangedTo.auraHex,
            },
            { auraHex: bossOut.phaseChangedTo.auraHex },
          );
          this.pushBanner(
            bossOut.phaseChangedTo.bannerText,
            'warn',
            this.bossSystem.boss.primaryElement,
            2.4,
          );
        }

        for (const det of bossOut.detonations) {
          this.particles.emitShockwave(
            det.telegraph.x,
            0.08,
            det.telegraph.z,
            det.telegraph.element,
            det.telegraph.radius,
            0.55,
          );
          this.cameraRig.addTrauma(det.telegraph.kind === 'cataclysm_ring' ? 0.36 : 0.22);
          this.audio.playAbilityCast(det.telegraph.element);
          if (det.hitPlayer && det.damageApplied > 0) {
            HealthSystem.applyDamage(this.player.combat, det.damageApplied);
            this.player.combat.hitReactionTimer = 0.26;
            this.pushBanner(
              `${det.telegraph.patternName.toUpperCase()} -${det.damageApplied}`,
              'hit',
              det.telegraph.element,
              1.1,
            );
          } else if (det.telegraph.kind === 'cataclysm_ring' && this.player.body.y > 1.15) {
            this.pushBanner('DODGED SHOCKWAVE!', 'interaction', this.player.combat.element, 1.0);
          }
        }

        this.syncBossTelegraphMeshes(bossOut.activeTelegraphs);
      } else {
        const oActions = this.opponent.updateAI(dt, this.totalElapsed, this.player, this.mode);
        this.handleFighterActionSideEffects(this.opponent, oActions, false);
      }

      // Step physics with dynamic Earth Wall, Ice Prison & Destructible Prop obstacles
      const propObstacles = this.arena.props.getDynamicObstacles();
      const obstacles = [...this.elementalManager.getDynamicObstacles(), ...propObstacles];
      this.physics.step(dt, obstacles);
      this.player.syncCombatKinematics();
      this.opponent.syncCombatKinematics();

      const meleeAndQueuedEvents = this.combatManager.step(dt, this.mode === 'training');
      this.processDamageEvents(meleeAndQueuedEvents);

      // Interactive destructible arena props check (melee + projectiles + element reactions)
      const propDestroyEvents = this.arena.props.step(
        dt,
        this.totalElapsed,
        [this.player.combat, this.opponent.combat],
        this.elementalManager.getActiveInstances(),
        this.mode === 'training',
      );
      for (const pEv of propDestroyEvents) {
        this.propsDestroyed += 1;
        this.audio.playPropBreak();
        this.particles.emitPropShatter(pEv.prop.x, 0.3, pEv.prop.z, pEv.prop.elementAffinity);
        this.evolutionVfx.emitDebrisBurst(pEv.prop.x, 0.3, pEv.prop.z, pEv.triggerElement ?? pEv.prop.elementAffinity);
        this.cameraRig.addTrauma(0.18);
        if (pEv.spawnedZoneKind === 'heated_stone') {
          const z = this.elementalManager.injectExternalZone({
            element: 'fire',
            markKind: 'cracks',
            x: pEv.prop.x,
            z: pEv.prop.z,
            yaw: 0,
            radius: EVOLUTION_CONFIG.destructibles.fireHeatBoulderRadius,
            life: EVOLUTION_CONFIG.destructibles.fireHeatBoulderDuration,
            maxLife: EVOLUTION_CONFIG.destructibles.fireHeatBoulderDuration,
            damagePerSecond: EVOLUTION_CONFIG.terrain.heatedGroundDps,
            isInteractionZone: true,
            interactionType: 'magma_stone',
            chainDepth: 1,
          });
          this.elementalVfx.spawnEnvironmentZone(z);
        } else if (pEv.spawnedZoneKind === 'wet') {
          const z = this.elementalManager.injectExternalZone({
            element: 'water',
            markKind: 'wet',
            x: pEv.prop.x,
            z: pEv.prop.z,
            yaw: 0,
            radius: EVOLUTION_CONFIG.destructibles.waterWetRadius,
            life: EVOLUTION_CONFIG.destructibles.waterWetDuration,
            maxLife: EVOLUTION_CONFIG.destructibles.waterWetDuration,
            chainDepth: 0,
          });
          this.elementalVfx.spawnEnvironmentZone(z);
        }
        if (pEv.destroyerId === this.player.id) {
          UltimateAbilitySystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perPropBreakUltimate);
          this.pushBanner('ARENA OBJECT SHATTERED (+12 EN)', 'info', pEv.prop.elementAffinity, 1.3);
        }
      }

      // Combat Evolution 1.2 local player actions (Trap T, Decoy G, Awakening C, Ultimate X)
      if (inputSnap.trapBuffered) {
        const res = this.trapSystem.placeTrap(this.player.combat, this.cameraRig.yaw);
        if (res.ok && res.trap) {
          this.audio.playTrapPlace(res.trap.element);
          this.evolutionEvents.emit({ kind: 'trap_placed', trapId: res.trap.id, ownerId: this.player.id, element: res.trap.element, trapKind: res.trap.kind, x: res.trap.x, z: res.trap.z });
          this.pushBanner(`${EVOLUTION_CONFIG.traps[res.trap.element].name.toUpperCase()} SET`, 'info', res.trap.element, 1.2);
        }
      }
      if (inputSnap.decoyBuffered) {
        const res = this.decoySystem.spawnDecoy(this.player.combat, this.cameraRig.yaw);
        if (res.ok && res.decoy) {
          this.audio.playDecoySpawn();
          this.evolutionEvents.emit({ kind: 'decoy_spawned', decoyId: res.decoy.id, ownerId: this.player.id, element: res.decoy.element, x: res.decoy.x, z: res.decoy.z, yaw: res.decoy.yaw });
          this.pushBanner(`${EVOLUTION_CONFIG.decoys[res.decoy.element].name.toUpperCase()}!`, 'info', res.decoy.element, 1.1);
        }
      }
      if (inputSnap.awakeningBuffered) {
        const awk = ElementalAwakeningSystem.activate(this.player.combat);
        if (awk.started && awk.name) {
          this.audio.playAwakeningStart(this.player.combat.element);
          this.cameraRig.addTrauma(0.32);
          this.evolutionEvents.emit({ kind: 'awakening_started', fighterId: this.player.id, element: this.player.combat.element, name: awk.name });
          this.pushBanner(`${awk.name.toUpperCase()}!`, 'interaction', this.player.combat.element, 1.9);
        }
      }
      if (inputSnap.ultimateBuffered) {
        const ult = UltimateAbilitySystem.activate(this.player.combat);
        if (ult.started && ult.ultimateId && ult.name) {
          this.audio.playUltimate(this.player.combat.element);
          this.cameraRig.addTrauma(0.45);
          this.evolutionEvents.emit({ kind: 'ultimate_started', fighterId: this.player.id, element: this.player.combat.element, ultimateId: ult.ultimateId, name: ult.name, x: this.player.body.x, z: this.player.body.z });
          this.pushBanner(`${ult.name.toUpperCase()}!`, 'interaction', this.player.combat.element, 2.1);
        }
      }
      if (inputSnap.trapBuffered || inputSnap.decoyBuffered || inputSnap.awakeningBuffered || inputSnap.ultimateBuffered) {
        this.input.consumeEvolutionActions();
      }

      // Light tactical AI Evolution usage in non-training duels (disabled in boss mode — boss uses its own phases/patterns)
      if (this.mode !== 'training' && this.mode !== 'boss' && this.opponent.combat.hp > 0) {
        const aiDist = Math.hypot(this.player.body.x - this.opponent.body.x, this.player.body.z - this.opponent.body.z);
        if (UltimateAbilitySystem.canActivate(this.opponent.combat) && aiDist < 9.0) {
          const ult = UltimateAbilitySystem.activate(this.opponent.combat);
          if (ult.started && ult.name) {
            this.audio.playUltimate(this.opponent.combat.element);
            this.pushBanner(`ENEMY ${ult.name.toUpperCase()}!`, 'warn', this.opponent.combat.element, 1.9);
          }
        } else if (ElementalAwakeningSystem.canActivate(this.opponent.combat) && aiDist < 12.0) {
          const awk = ElementalAwakeningSystem.activate(this.opponent.combat);
          if (awk.started && awk.name) {
            this.audio.playAwakeningStart(this.opponent.combat.element);
            this.pushBanner(`ENEMY ${awk.name.toUpperCase()}!`, 'warn', this.opponent.combat.element, 1.6);
          }
        } else if ((this.opponent.combat.trapCooldown ?? 0) <= 0 && aiDist < 6.5 && this.opponent.combat.energy >= 45) {
          const aim = Math.atan2(this.player.body.x - this.opponent.body.x, this.player.body.z - this.opponent.body.z);
          this.trapSystem.placeTrap(this.opponent.combat, aim);
        }
      }

      // Step Prototype 0.5 ElementalAbilityManager
      const tintMap = new Map<string, { primary?: string; secondary?: string }>();
      if (this.playerAbilityTint) tintMap.set(this.player.id, this.playerAbilityTint);

      const elemOut = this.elementalManager.step(
        dt,
        [this.player.combat, this.opponent.combat],
        this.combatManager,
        tintMap,
        this.arena.props.getDynamicObstacles(),
      );

      for (const completed of elemOut.castCompletedAbilities) {
        this.audio.playAbilityCast(completed.ability.element);
        if (completed.fighterId === this.player.id) {
          this.pushBanner(`${completed.ability.name.toUpperCase()} CAST`, 'info', completed.ability.element, 1.15);
        }
      }
      for (const interruptedId of elemOut.castInterruptedFighterIds) {
        if (interruptedId === this.player.id) {
          this.pushBanner('ABILITY INTERRUPTED!', 'warn', this.player.combat.element, 1.4);
        }
      }
      for (const spawned of elemOut.spawnedInstances) {
        this.elementalVfx.spawnAbilityVisual(spawned);
      }
      for (const zone of elemOut.spawnedZones) {
        this.elementalVfx.spawnEnvironmentZone(zone);
      }
      for (const inter of elemOut.interactions) {
        this.interactionsTriggered += 1;
        this.audio.playReaction(inter.primaryElement);
        this.elementalVfx.triggerInteractionBurst(inter);
        ElementalAwakeningSystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perReactionAwakening * 0.5);
        UltimateAbilitySystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perReactionUltimate * 0.5);
        this.pushBanner(`${inter.label}!`, 'interaction', inter.primaryElement, 2.0);
      }
      for (const blocked of elemOut.blockedProjectiles) {
        this.audio.playBlockClang();
        this.particles.emitElementalImpact(blocked.x, blocked.y, blocked.z, blocked.element, 0.9);
      }
      for (const shatter of elemOut.shatteredPrisons) {
        this.elementalVfx.triggerIceShatter(shatter.x, shatter.y, shatter.z);
      }
      if (elemOut.cameraTrauma > 0) {
        this.cameraRig.addTrauma(elemOut.cameraTrauma);
      }
      this.processDamageEvents(elemOut.damageEvents);

      // Step Evolution 1.2 Awakening, Traps, Decoys, and Signature Ultimates
      const allCombat = [this.player.combat, this.opponent.combat];
      for (const c of allCombat) {
        const awkEnd = ElementalAwakeningSystem.step(c, dt);
        if (awkEnd.ended && c.id === this.player.id) {
          this.audio.playAwakeningEnd();
        }
      }
      const trapRes = this.trapSystem.step(dt, allCombat, this.elementalManager.getActiveInstances());
      for (const trig of trapRes.triggered) {
        this.audio.playTrapTrigger(trig.trap.element);
        this.particles.emitElementalImpact(trig.trap.x, 0.6, trig.trap.z, trig.trap.element, 1.3);
        const owner = allCombat.find((c) => c.id === trig.trap.ownerId);
        if (owner) {
          UltimateAbilitySystem.chargeMeter(owner, EVOLUTION_CONFIG.meterCharge.perTrapTriggerUltimate, trig.victimId, this.totalElapsed);
          ElementalAwakeningSystem.chargeMeter(owner, EVOLUTION_CONFIG.meterCharge.perReactionAwakening * 0.7, trig.victimId, this.totalElapsed);
        }
        this.pushBanner(`${EVOLUTION_CONFIG.traps[trig.trap.element].name.toUpperCase()} TRIGGERED!`, 'hit', trig.trap.element, 1.2);
      }
      this.decoySystem.step(dt);

      const ultOut = UltimateAbilitySystem.stepAll(allCombat, dt);
      for (const act of ultOut.enteredActive) {
        this.evolutionVfx.spawnUltimateCinematic(act.ultimateId, act.element, act.x, act.z, act.radius, EVOLUTION_CONFIG.ultimates[act.element].activeSec);
        this.particles.emitShockwave(act.x, 0.06, act.z, act.element, act.radius, 0.75);
      }
      if (ultOut.cameraTrauma > 0) this.cameraRig.addTrauma(ultOut.cameraTrauma);
      for (const hit of ultOut.hits) {
        this.particles.emitElementalImpact(hit.x, hit.y, hit.z, hit.element, 1.25);
        this.lastHitTimestamp = this.totalElapsed;
      }

      this.evolutionVfx.syncTraps(this.trapSystem.getActiveTraps(), this.totalElapsed);
      this.evolutionVfx.syncDecoys(this.decoySystem.getActiveDecoys(), this.totalElapsed);
      this.evolutionVfx.syncAwakeningAura(this.player.id, Boolean(this.player.combat.awakenedActive), this.player.combat.element, this.player.body.x, this.player.body.y, this.player.body.z, this.totalElapsed);
      this.evolutionVfx.syncAwakeningAura(this.opponent.id, Boolean(this.opponent.combat.awakenedActive), this.opponent.combat.element, this.opponent.body.x, this.opponent.body.y, this.opponent.body.z, this.totalElapsed);
      this.evolutionVfx.update(dt);

      for (const id of elemOut.removedInstanceIds) {
        this.elementalVfx.removeAbilityVisual(id);
      }
      for (const id of elemOut.removedZoneIds) {
        this.elementalVfx.removeZoneVisual(id);
      }

      this.elementalVfx.update(
        dt,
        this.totalElapsed,
        this.elementalManager.getActiveInstances(),
        this.elementalManager.getEnvironmentZones(),
      );

      // Dodge motion trails for both fighters
      this.dodgeTrailTimer += dt;
      if (this.dodgeTrailTimer >= 0.045) {
        this.dodgeTrailTimer = 0;
        if (this.player.combat.dodgeTimer > 0) {
          this.particles.emitDodgeTrail(
            this.player.body.x,
            this.player.body.y,
            this.player.body.z,
            this.player.combat.element,
            this.player.combat.perfectDodgeTimer > 0,
          );
        }
        if (this.opponent.combat.dodgeTimer > 0) {
          this.particles.emitDodgeTrail(
            this.opponent.body.x,
            this.opponent.body.y,
            this.opponent.body.z,
            this.opponent.combat.element,
            this.opponent.combat.perfectDodgeTimer > 0,
          );
        }
      }

      this.player.updateAnimationAndTransform(dt, this.totalElapsed);
      this.opponent.updateAnimationAndTransform(dt, this.totalElapsed);
      this.particles.update(dt);

      const pSpeed = Math.hypot(this.player.body.vx, this.player.body.vz);
      this.cameraRig.updateGameplay(
        dt,
        this.player.body.x,
        this.player.body.y,
        this.player.body.z,
        this.opponent.body.x,
        this.opponent.body.y,
        this.opponent.body.z,
        inputSnap.mouseDeltaX,
        inputSnap.mouseDeltaY,
        inputSnap.wheelDelta,
        this.settings.mouseSensitivity,
        pSpeed,
        this.player.combat.dodgeTimer > 0,
        this.player.combat.castTimer > 0 || this.player.combat.castingTimer > 0,
        Boolean(this.settings.invertCameraX),
        Boolean(this.settings.invertCameraY),
      );

      const nowSec = this.totalElapsed;
      this.damagePopups = this.damagePopups.filter((d) => nowSec - d.createdAt < 0.9);
      this.trainingDamageHistory = this.trainingDamageHistory.filter((h) => nowSec - h.t <= 3.0);

      if (this.mode !== 'training') {
        this.evaluateMatchRules();
      }
    } else if (this.simState === 'gameover') {
      this.player.updateIdleShowcase(dt, this.totalElapsed);
      this.opponent.updateIdleShowcase(dt, this.totalElapsed);
      if (this.mode === 'online' && this.onlineLatestSnapshot) {
        this.elementalVfx.syncNetworkState(
          dt,
          this.totalElapsed,
          this.onlineLatestSnapshot.activeInstances,
          this.onlineLatestSnapshot.zones,
        );
      } else {
        const elemOut = this.elementalManager.step(
          dt,
          [this.player.combat, this.opponent.combat],
          this.combatManager,
        );
        for (const id of elemOut.removedInstanceIds) this.elementalVfx.removeAbilityVisual(id);
        for (const id of elemOut.removedZoneIds) this.elementalVfx.removeZoneVisual(id);
        this.elementalVfx.update(
          dt,
          this.totalElapsed,
          this.elementalManager.getActiveInstances(),
          this.elementalManager.getEnvironmentZones(),
        );
      }
      this.particles.update(dt);
      const winner = this.winnerIsPlayer ? this.player : this.opponent;
      const loser = this.winnerIsPlayer ? this.opponent : this.player;
      this.cameraRig.updateFinisherKO(
        dt,
        this.totalElapsed,
        winner.body.x,
        winner.body.z,
        loser.body.x,
        loser.body.z,
      );
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private evaluateMatchRules(): void {
    if (this.player.combat.hp <= 0) {
      this.finishMatch(false, 'ko');
      return;
    }

    if (this.opponent.combat.hp <= 0) {
      this.roundsCleared += 1;
      if (this.currentRound < this.totalStageRounds) {
        this.advanceMultiRoundStage();
        return;
      }

      if (this.mode === 'challenge') {
        const objectiveMet = this.player.combat.countersLanded + this.interactionsTriggered >= 2;
        this.finishMatch(objectiveMet, objectiveMet ? 'challenge_complete' : 'challenge_failed');
        return;
      }

      if (this.mode === 'elemental_trial') {
        this.finishMatch(true, 'trial_complete');
        return;
      }

      this.finishMatch(true, 'ko');
      return;
    }

    if (this.matchTimeRemaining <= 0) {
      if (this.mode === 'challenge') {
        const wonHp = this.player.combat.hp >= this.opponent.combat.hp;
        const objectiveMet = this.player.combat.countersLanded + this.interactionsTriggered >= 2;
        this.finishMatch(wonHp && objectiveMet, wonHp && objectiveMet ? 'challenge_complete' : 'challenge_failed');
      } else {
        const won = this.player.combat.hp >= this.opponent.combat.hp;
        this.finishMatch(won, 'timeout');
      }
    }
  }

  private advanceMultiRoundStage(): void {
    this.currentRound += 1;
    this.roundTransitionTimer = 1.15;
    this.clearActiveEffects();
    this.combatManager.clearHitboxes();
    this.arena.props.resetAll();

    // Partial HP recovery (+320) & full energy recovery between survival/trial/endurance rounds
    const pEl = this.player.combat.element;
    const preservedHp = Math.min(this.player.combat.maxHp, this.player.combat.hp + 320);
    const prevDealt = this.player.combat.damageDealt;
    const prevTaken = this.player.combat.damageTaken;
    const prevCast = this.player.combat.abilitiesCast;
    const prevHits = this.player.combat.hitsLanded;
    const prevMaxCombo = this.player.combat.combo.maxCombo;
    const prevPB = this.player.combat.perfectBlocks;
    const prevPD = this.player.combat.perfectDodges;
    const prevCounters = this.player.combat.countersLanded;

    this.physics.setFighterPosition('player', 0, 0, 10);
    this.physics.setFighterPosition('opponent', 0, 0, -10);
    this.player.reset(pEl, 0, 10, Math.PI);
    this.player.combat.hp = preservedHp;
    this.player.combat.damageDealt = prevDealt;
    this.player.combat.damageTaken = prevTaken;
    this.player.combat.abilitiesCast = prevCast;
    this.player.combat.hitsLanded = prevHits;
    this.player.combat.combo.maxCombo = prevMaxCombo;
    this.player.combat.perfectBlocks = prevPB;
    this.player.combat.perfectDodges = prevPD;
    this.player.combat.countersLanded = prevCounters;

    const nextOppEl =
      this.mode === 'elemental_trial'
        ? getElementForTrialRound(pEl, this.currentRound)
        : ELEMENT_ORDER[(ELEMENT_ORDER.indexOf(this.opponent.combat.element) + 1) % ELEMENT_ORDER.length];
    const nextTier =
      this.mode === 'endurance'
        ? getTierForEnduranceRound(this.aiDifficulty, this.currentRound)
        : this.aiDifficulty;

    this.opponent.reset(nextOppEl, 0, -10, 0);
    this.opponent.configureAI(this.aiPersonality, nextTier);
    this.opponent.combat.name = `${AI_PERSONALITIES[this.aiPersonality].name} (${ELEMENT_DEFINITIONS[nextOppEl].name})`;
    this.refreshPlayerAppearance();

    this.cameraRig.resetBehindPlayer(0, 10, 0, -10);
    this.pushBanner(
      `${MATCH_MODE_CONFIGS[this.mode].label.toUpperCase()} — ROUND ${this.currentRound}/${this.totalStageRounds}`,
      'interaction',
      nextOppEl,
      1.8,
    );
  }

  private handleFighterActionSideEffects(
    fighter: FighterController,
    actions: ReturnType<FighterController['updatePlayer']>,
    isPlayer: boolean,
  ): void {
    if (actions.jumped) {
      if (isPlayer) this.input.consumeJump();
      this.audio.playJump();
      this.particles.emitBurst(fighter.body.x, 0.1, fighter.body.z, 'neutral', 5, 3.2, 0.7);
    }
    if (actions.landed) {
      this.particles.emitBurst(fighter.body.x, 0.1, fighter.body.z, 'neutral', 6, 3.8, 0.75);
    }
    if (actions.dodged) {
      if (isPlayer) this.input.consumeDodge();
      this.audio.playDodge();
      this.particles.emitElementalImpact(
        fighter.body.x,
        0.9,
        fighter.body.z,
        fighter.combat.element,
        0.7,
      );
    }
    if (actions.attackStarted) {
      if (isPlayer) this.input.consumeAttack();
      this.audio.playBasicAttack();
      const fwdX = Math.sin(fighter.yaw);
      const fwdZ = Math.cos(fighter.yaw);
      this.particles.emitElementalImpact(
        fighter.body.x + fwdX * 1.15,
        fighter.body.y + 1.15,
        fighter.body.z + fwdZ * 1.15,
        fighter.combat.element,
        actions.attackStarted.isFinisher ? 1.25 : actions.attackStarted.isHeavy ? 0.95 : 0.45,
      );
    }
    if (actions.requestedAbilitySlot) {
      if (isPlayer) this.input.consumeAbility();
      const { slot, aimYaw } = actions.requestedAbilitySlot;
      const target = isPlayer ? this.opponent.combat : this.player.combat;
      const tint = isPlayer ? this.playerAbilityTint : undefined;
      const { result, spawned, zone } = this.elementalManager.beginCast(
        fighter.combat,
        slot,
        aimYaw,
        this.combatManager,
        target,
        tint,
      );

      if (result.started) {
        fighter.yaw = aimYaw;
        fighter.combat.yaw = aimYaw;
        fighter.elementalAnim.beginAbilityCastAnimation(result.ability.id);
        if (result.instantCompleted) {
          this.audio.playAbilityCast(result.ability.element);
          if (spawned) this.elementalVfx.spawnAbilityVisual(spawned);
          if (zone) this.elementalVfx.spawnEnvironmentZone(zone);
          if (isPlayer) {
            this.pushBanner(`${result.ability.name.toUpperCase()} CAST`, 'info', result.ability.element, 1.15);
          }
        }
      } else if (isPlayer && result.reason) {
        if (result.reason === 'cooldown') {
          this.pushBanner(`${result.ability.name.toUpperCase()} ON COOLDOWN`, 'warn', result.ability.element, 1.0);
        } else if (result.reason === 'energy') {
          this.pushBanner('INSUFFICIENT ENERGY', 'warn', result.ability.element, 1.0);
        }
      }
    }
  }

  private processDamageEvents(events: DamageEvent[]): void {
    if (events.length === 0) return;
    let changed = false;

    for (const ev of events) {
      changed = true;
      const defender =
        ev.targetId === this.player.id
          ? this.player
          : ev.targetId === this.opponent.id
            ? this.opponent
            : undefined;

      const { hitstop, popup, flashTone } = this.combatFeedback.handleDamageEvent(
        ev,
        defender,
        this.totalElapsed,
        this.settings.showDamageNumbers,
      );
      if (hitstop > this.hitstopTimer) {
        this.hitstopTimer = hitstop;
      }
      if (popup) {
        this.damagePopups.push(popup);
      }
      if (flashTone && this.settings.screenEffectsEnabled) {
        this.screenFlashTone = flashTone;
        this.screenFlashTimer = 0.22;
      }
      if (ev.perfectBlock && ev.targetId === this.player.id) {
        ElementalAwakeningSystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perPerfectDefenseAwakening, ev.attackerId, this.totalElapsed);
        UltimateAbilitySystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perPerfectDefenseUltimate, ev.attackerId, this.totalElapsed);
        this.pushBanner('PERFECT BLOCK! COUNTER READY', 'interaction', this.player.combat.element, 1.2);
      } else if (ev.perfectDodge && ev.targetId === this.player.id) {
        ElementalAwakeningSystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perPerfectDefenseAwakening, ev.attackerId, this.totalElapsed);
        UltimateAbilitySystem.chargeMeter(this.player.combat, EVOLUTION_CONFIG.meterCharge.perPerfectDefenseUltimate, ev.attackerId, this.totalElapsed);
        this.pushBanner('PERFECT DODGE! COUNTER READY', 'interaction', this.player.combat.element, 1.2);
      } else if (ev.isCounter && ev.attackerId === this.player.id) {
        this.pushBanner('COUNTERSTRIKE!', 'hit', this.player.combat.element, 1.15);
      }

      if (ev.appliedDamage > 0 && !ev.dodged) {
        const attackerC = ev.attackerId === this.player.id ? this.player.combat : this.opponent.combat;
        const defenderC = ev.targetId === this.player.id ? this.player.combat : this.opponent.combat;
        const ultAmt = EVOLUTION_CONFIG.meterCharge.perHitDealtUltimate + (ev.isHeavy ? EVOLUTION_CONFIG.meterCharge.perHeavyHitBonusUltimate : 0);
        ElementalAwakeningSystem.chargeMeter(attackerC, EVOLUTION_CONFIG.meterCharge.perHitDealtAwakening, ev.targetId, this.totalElapsed);
        UltimateAbilitySystem.chargeMeter(attackerC, ultAmt, ev.targetId, this.totalElapsed);
        const defAmt = ev.appliedDamage * EVOLUTION_CONFIG.meterCharge.perDamageTakenRatio;
        ElementalAwakeningSystem.chargeMeter(defenderC, defAmt);
        UltimateAbilitySystem.chargeMeter(defenderC, defAmt);
      }

      if (ev.attackerId === this.player.id && !ev.dodged && !ev.blocked) {
        this.lastHitTimestamp = this.totalElapsed;
        if (ev.appliedDamage > 0) {
          this.trainingLastHitDamage = ev.appliedDamage;
          this.trainingDamageHistory.push({ t: this.totalElapsed, dmg: ev.appliedDamage });
        }
      }
    }

    if (changed) {
      this.emitHudSnapshot();
    }
  }

  private clearActiveEffects(): void {
    this.elementalManager.clear();
    this.trapSystem.clear();
    this.decoySystem.clear();
    this.evolutionEvents.clear();
    this.evolutionVfx.clear();
    this.elementalVfx.clearAll();
    this.clearBossTelegraphMeshes();
  }

  private clearBossTelegraphMeshes(): void {
    for (const entry of this.bossTelegraphMeshes.values()) {
      this.scene.remove(entry.group);
      entry.fill.geometry.dispose();
      (entry.fill.material as THREE.Material).dispose();
      entry.ring.geometry.dispose();
      (entry.ring.material as THREE.Material).dispose();
    }
    this.bossTelegraphMeshes.clear();
  }

  private syncBossTelegraphMeshes(telegraphs: ActiveBossTelegraph[]): void {
    const aliveIds = new Set(telegraphs.map((t) => t.id));
    for (const [id, entry] of this.bossTelegraphMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        entry.fill.geometry.dispose();
        (entry.fill.material as THREE.Material).dispose();
        entry.ring.geometry.dispose();
        (entry.ring.material as THREE.Material).dispose();
        this.bossTelegraphMeshes.delete(id);
      }
    }

    for (const tg of telegraphs) {
      let entry = this.bossTelegraphMeshes.get(tg.id);
      if (!entry) {
        const group = new THREE.Group();
        const hex = ELEMENT_DEFINITIONS[tg.element].primaryHex;
        const fillGeo = new THREE.CircleGeometry(1, 36);
        const fillMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const fill = new THREE.Mesh(fillGeo, fillMat);
        fill.rotation.x = -Math.PI / 2;
        fill.position.y = 0.05;

        const ringGeo = new THREE.RingGeometry(0.92, 1.0, 42);
        const ringMat = new THREE.MeshBasicMaterial({
          color: tg.kind === 'cataclysm_ring' ? '#fef08a' : hex,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.07;

        group.add(fill, ring);
        this.scene.add(group);
        entry = { group, fill, ring };
        this.bossTelegraphMeshes.set(tg.id, entry);
      }

      const progress = Math.max(0, Math.min(1, tg.elapsed / Math.max(0.05, tg.duration)));
      entry.group.position.set(tg.x, 0, tg.z);
      entry.group.visible = tg.elapsed >= 0;
      const fillScale = Math.max(0.08, tg.radius * progress);
      entry.fill.scale.setScalar(fillScale);
      entry.ring.scale.setScalar(tg.radius);
      const fillMat = entry.fill.material as THREE.MeshBasicMaterial;
      const ringMat = entry.ring.material as THREE.MeshBasicMaterial;
      if (tg.detonated) {
        const fade = Math.max(0, 1 - (tg.elapsed - tg.duration) / 0.35);
        fillMat.opacity = 0.5 * fade;
        ringMat.opacity = 0.95 * fade;
      } else {
        fillMat.opacity = 0.16 + progress * 0.28;
        ringMat.opacity = 0.55 + Math.sin(this.totalElapsed * 14) * 0.25;
      }
    }
  }

  private stepSpectatorPlaying(dt: number): void {
    this.spectatorAngle += dt * 0.09;
    const remoteSample = this.onlineRemoteBuffer.sample(performance.now());
    if (remoteSample) {
      this.opponent.applyInterpolatedRemoteState(remoteSample, dt, this.totalElapsed);
    }
    this.player.updateAnimationAndTransform(dt, this.totalElapsed);
    if (this.onlineLatestSnapshot) {
      this.elementalVfx.syncNetworkState(
        dt,
        this.totalElapsed,
        this.onlineLatestSnapshot.activeInstances,
        this.onlineLatestSnapshot.zones,
      );
      if (this.onlineLatestSnapshot.traps) {
        this.evolutionVfx.syncTraps(
          this.onlineLatestSnapshot.traps.map((t) => ({ ...t, element: t.element })),
          this.totalElapsed,
        );
      }
      if (this.onlineLatestSnapshot.decoys) {
        this.evolutionVfx.syncDecoys(this.onlineLatestSnapshot.decoys, this.totalElapsed);
      }
    }
    this.evolutionVfx.update(dt);
    this.particles.update(dt);

    const p1 = this.player.body;
    const p2 = this.opponent.body;
    let camX = 0;
    let camY = 9.5;
    let camZ = 18;
    let lookX = (p1.x + p2.x) * 0.5;
    let lookY = 1.4;
    let lookZ = (p1.z + p2.z) * 0.5;

    if (this.spectatorCameraMode === 'player1') {
      camX = p1.x - Math.sin(this.player.yaw) * 7.2;
      camY = 3.6;
      camZ = p1.z - Math.cos(this.player.yaw) * 7.2;
      lookX = p1.x * 0.65 + p2.x * 0.35;
      lookZ = p1.z * 0.65 + p2.z * 0.35;
    } else if (this.spectatorCameraMode === 'player2') {
      camX = p2.x - Math.sin(this.opponent.yaw) * 7.2;
      camY = 3.6;
      camZ = p2.z - Math.cos(this.opponent.yaw) * 7.2;
      lookX = p2.x * 0.65 + p1.x * 0.35;
      lookZ = p2.z * 0.65 + p1.z * 0.35;
    } else {
      const span = Math.max(12, Math.min(26, Math.hypot(p1.x - p2.x, p1.z - p2.z) + 10));
      camX = lookX + Math.sin(this.spectatorAngle) * span;
      camZ = lookZ + Math.cos(this.spectatorAngle) * span;
      camY = 7.4 + span * 0.22;
    }

    const alpha = 1 - Math.exp(-5 * dt);
    this.camera.position.x += (camX - this.camera.position.x) * alpha;
    this.camera.position.y += (camY - this.camera.position.y) * alpha;
    this.camera.position.z += (camZ - this.camera.position.z) * alpha;
    this.camera.lookAt(lookX, lookY, lookZ);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private finishMatch(
    victory: boolean,
    reason: MatchResultStats['reason'],
  ): void {
    if (this.simState === 'gameover') return;
    this.simState = 'gameover';
    this.winnerIsPlayer = victory;
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    if (victory) {
      this.player.setVictory();
    } else {
      this.opponent.setVictory();
    }
    this.audio.playMatchEnd(victory);
    this.emitHudSnapshot();

    this.callbacks.onMatchEnd({
      victory,
      reason,
      durationSeconds: Math.round(this.matchElapsed),
      damageDealt: Math.round(this.player.combat.damageDealt),
      damageTaken: Math.round(this.player.combat.damageTaken),
      abilitiesCast: this.player.combat.abilitiesCast,
      hitsLanded: this.player.combat.hitsLanded,
      interactionsTriggered: this.interactionsTriggered,
      playerElement: this.player.combat.element,
      opponentElement: this.opponent.combat.element,
      playerHpRemaining: Math.round(this.player.combat.hp),
      opponentHpRemaining: Math.round(this.opponent.combat.hp),
      mode: this.mode,
      aiPersonality: this.aiPersonality,
      aiDifficulty: this.aiDifficulty,
      maxCombo: Math.max(this.player.combat.combo.maxCombo, this.player.combat.combo.totalHits),
      perfectBlocks: this.player.combat.perfectBlocks,
      perfectDodges: this.player.combat.perfectDodges,
      countersLanded: this.player.combat.countersLanded,
      propsDestroyed: this.propsDestroyed,
      roundsCleared: this.roundsCleared,
    });
  }

  private stepOnlineVisualsOnly(dt: number): void {
    const remoteSample = this.onlineRemoteBuffer.sample(performance.now());
    if (remoteSample) {
      this.opponent.applyInterpolatedRemoteState(remoteSample, dt, this.totalElapsed);
    }
    this.player.updateAnimationAndTransform(dt, this.totalElapsed);
    if (this.onlineLatestSnapshot) {
      this.elementalVfx.syncNetworkState(
        dt,
        this.totalElapsed,
        this.onlineLatestSnapshot.activeInstances,
        this.onlineLatestSnapshot.zones,
      );
    }
    this.particles.update(dt);
  }

  private stepOnlinePlaying(dt: number, inputSnap: ReturnType<InputManager['tickAndRead']>): void {
    const canControl = this.onlineMatchPhase === 'active';
    const pred = canControl
      ? this.player.predictOnlineLocalMovement(dt, inputSnap, this.cameraRig.yaw, this.opponent)
      : { wishX: 0, wishZ: 0, aimYaw: this.cameraRig.yaw, predictedDodge: false };

    if (canControl) {
      if (pred.predictedDodge) {
        this.audio.playDodge();
        this.particles.emitElementalImpact(
          this.player.body.x,
          0.9,
          this.player.body.z,
          this.player.combat.element,
          0.65,
        );
      }
      this.physics.step(dt, this.arena.props.getDynamicObstacles());
      this.player.syncCombatKinematics();
    }

    // Send input packets at ~30 Hz, or immediately when any combat/jump/dodge/evolution action fires
    const hasEdgeAction =
      canControl &&
      (inputSnap.jumpBuffered ||
        inputSnap.dodgeBuffered ||
        inputSnap.lightAttackBuffered ||
        inputSnap.heavyAttackBuffered ||
        inputSnap.abilityBuffered !== null ||
        inputSnap.trapBuffered ||
        inputSnap.decoyBuffered ||
        inputSnap.awakeningBuffered ||
        inputSnap.ultimateBuffered);

    this.onlineInputSendTimer += dt;
    if (this.onlineClient && (hasEdgeAction || this.onlineInputSendTimer >= 0.033)) {
      this.onlineInputSendTimer = 0;
      this.onlineInputSeq += 1;
      this.onlineClient.sendMatchInput({
        seq: this.onlineInputSeq,
        moveX: canControl ? pred.wishX : 0,
        moveZ: canControl ? pred.wishZ : 0,
        walkHeld: canControl && inputSnap.walkHeld,
        sprintHeld: canControl && inputSnap.sprintHeld,
        blockHeld: canControl && inputSnap.blockHeld,
        jumpPressed: canControl && inputSnap.jumpBuffered,
        dodgePressed: canControl && inputSnap.dodgeBuffered,
        lightAttackPressed: canControl && inputSnap.lightAttackBuffered,
        heavyAttackPressed: canControl && inputSnap.heavyAttackBuffered,
        abilitySlot: canControl ? inputSnap.abilityBuffered : null,
        trapPressed: canControl && inputSnap.trapBuffered,
        decoyPressed: canControl && inputSnap.decoyBuffered,
        awakeningPressed: canControl && inputSnap.awakeningBuffered,
        ultimatePressed: canControl && inputSnap.ultimateBuffered,
        aimYaw: pred.aimYaw,
        facingYaw: this.player.yaw,
      });

      if (canControl && (Math.hypot(this.player.body.vx, this.player.body.vz) > 0.1 || pred.predictedDodge)) {
        this.onlinePredBuffer.record({
          seq: this.onlineInputSeq,
          dt,
          vx: this.player.body.vx,
          vz: this.player.body.vz,
        });
      }

      if (inputSnap.jumpBuffered) this.input.consumeJump();
      if (inputSnap.dodgeBuffered) this.input.consumeDodge();
      if (inputSnap.lightAttackBuffered || inputSnap.heavyAttackBuffered) this.input.consumeAttack();
      if (inputSnap.abilityBuffered) this.input.consumeAbility();
      if (inputSnap.trapBuffered || inputSnap.decoyBuffered || inputSnap.awakeningBuffered || inputSnap.ultimateBuffered) {
        this.input.consumeEvolutionActions();
      }
    } else if (canControl && Math.hypot(this.player.body.vx, this.player.body.vz) > 0.1) {
      // Tag un-sent local movement with the upcoming packet seq so server ack of onlineInputSeq doesn't prematurely prune it
      this.onlinePredBuffer.record({
        seq: this.onlineInputSeq + 1,
        dt,
        vx: this.player.body.vx,
        vz: this.player.body.vz,
      });
    }

    const remoteSample = this.onlineRemoteBuffer.sample(performance.now());
    if (remoteSample) {
      this.opponent.applyInterpolatedRemoteState(remoteSample, dt, this.totalElapsed);
    }

    this.player.updateAnimationAndTransform(dt, this.totalElapsed);
    if (this.onlineLatestSnapshot) {
      this.elementalVfx.syncNetworkState(
        dt,
        this.totalElapsed,
        this.onlineLatestSnapshot.activeInstances,
        this.onlineLatestSnapshot.zones,
      );
      if (this.onlineLatestSnapshot.traps) {
        this.evolutionVfx.syncTraps(
          this.onlineLatestSnapshot.traps.map((t) => ({ ...t, element: t.element })),
          this.totalElapsed,
        );
      }
      if (this.onlineLatestSnapshot.decoys) {
        this.evolutionVfx.syncDecoys(this.onlineLatestSnapshot.decoys, this.totalElapsed);
      }
    }
    this.evolutionVfx.syncAwakeningAura(this.player.id, Boolean(this.player.combat.awakenedActive), this.player.combat.element, this.player.body.x, this.player.body.y, this.player.body.z, this.totalElapsed);
    this.evolutionVfx.syncAwakeningAura(this.opponent.id, Boolean(this.opponent.combat.awakenedActive), this.opponent.combat.element, this.opponent.body.x, this.opponent.body.y, this.opponent.body.z, this.totalElapsed);
    this.evolutionVfx.update(dt);
    this.particles.update(dt);

    const pSpeed = Math.hypot(this.player.body.vx, this.player.body.vz);
    this.cameraRig.updateGameplay(
      dt,
      this.player.body.x,
      this.player.body.y,
      this.player.body.z,
      this.opponent.body.x,
      this.opponent.body.y,
      this.opponent.body.z,
      inputSnap.mouseDeltaX,
      inputSnap.mouseDeltaY,
      inputSnap.wheelDelta,
      this.settings.mouseSensitivity,
      pSpeed,
      this.player.combat.dodgeTimer > 0,
      this.player.combat.castTimer > 0 || this.player.combat.castingTimer > 0,
      Boolean(this.settings.invertCameraX),
      Boolean(this.settings.invertCameraY),
    );

    const nowSec = this.totalElapsed;
    this.damagePopups = this.damagePopups.filter((d) => nowSec - d.createdAt < 0.9);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private handleOnlineSnapshot(snapshot: NetworkMatchSnapshot): void {
    const prevPhase = this.onlineMatchPhase;
    this.onlineLatestSnapshot = snapshot;
    this.onlineMatchPhase = snapshot.phase;
    this.onlineCountdownSeconds = snapshot.countdownRemaining;
    this.matchTimeRemaining = snapshot.timeRemaining;
    this.matchElapsed = snapshot.matchElapsed;
    this.onlineReconnectGrace = snapshot.reconnectGraceRemaining;

    if (prevPhase === 'countdown' && snapshot.phase === 'active') {
      this.audio.playMatchStart();
      this.pushBanner('FIGHT!', 'info', this.player.combat.element, 1.1);
    }

    const localSync = snapshot.fighters.find((f) => f.playerId === this.onlineLocalPlayerId);
    const remoteSync = snapshot.fighters.find((f) => f.playerId !== this.onlineLocalPlayerId);

    if (localSync) {
      const ackSeq = snapshot.lastProcessedSeqByPlayer?.[this.onlineLocalPlayerId] ?? 0;
      const reconciled = this.onlinePredBuffer.reconcile(localSync.x, localSync.z, ackSeq);
      this.player.applyAuthoritativeLocalState(localSync, reconciled);
    }
    if (remoteSync) {
      this.opponent.applyRemoteCombatSync(remoteSync);
      this.onlineRemoteBuffer.push(remoteSync, performance.now());
    }

    this.arena.props.applyNetworkPropStates(snapshot.props);

    for (const ev of snapshot.events) {
      this.dispatchOnlineCombatEvent(ev);
    }
    this.emitHudSnapshot();
  }

  private dispatchOnlineCombatEvent(ev: NetworkCombatEvent): void {
    if (ev.kind === 'action_cue') {
      const actor = ev.fighterId === this.onlineLocalPlayerId ? this.player : this.opponent;
      if (ev.cue === 'jump') {
        this.audio.playJump();
        this.particles.emitBurst(actor.body.x, 0.1, actor.body.z, 'neutral', 5, 3.2, 0.7);
      } else if (ev.cue === 'dodge') {
        this.audio.playDodge();
        this.particles.emitElementalImpact(actor.body.x, 0.9, actor.body.z, actor.combat.element, 0.7);
      } else {
        this.audio.playBasicAttack();
        const fwdX = Math.sin(actor.yaw);
        const fwdZ = Math.cos(actor.yaw);
        this.particles.emitElementalImpact(
          actor.body.x + fwdX * 1.1,
          actor.body.y + 1.15,
          actor.body.z + fwdZ * 1.1,
          actor.combat.element,
          ev.cue === 'heavy_attack' ? 0.95 : 0.45,
        );
      }
      return;
    }

    if (ev.kind === 'ability_cast') {
      const actor = ev.fighterId === this.onlineLocalPlayerId ? this.player : this.opponent;
      const ability = ABILITY_DEFINITIONS[ev.abilityId];
      this.audio.playAbilityCast(ev.element);
      actor.elementalAnim.beginAbilityCastAnimation(ev.abilityId);
      if (ev.fighterId === this.onlineLocalPlayerId && ability) {
        this.pushBanner(`${ability.name.toUpperCase()} CAST`, 'info', ev.element, 1.15);
      }
      return;
    }

    if (ev.kind === 'ability_interrupted') {
      if (ev.fighterId === this.onlineLocalPlayerId) {
        this.pushBanner('ABILITY INTERRUPTED!', 'warn', this.player.combat.element, 1.4);
      }
      return;
    }

    if (ev.kind === 'interaction') {
      this.interactionsTriggered += 1;
      this.elementalVfx.triggerInteractionBurst({
        type: ev.interactionType as 'steam_cloud',
        label: ev.label,
        primaryElement: ev.primaryElement,
        secondaryElement: ev.secondaryElement,
        x: ev.x,
        y: 0.4,
        z: ev.z,
        radius: 3.4,
        duration: 2.0,
        bonusDamage: 0,
      });
      this.pushBanner(`${ev.label}!`, 'interaction', ev.primaryElement, 2.0);
      return;
    }

    if (ev.kind === 'prop_destroyed') {
      this.propsDestroyed += 1;
      this.audio.playPropBreak();
      this.particles.emitPropShatter(ev.x, 0.3, ev.z, ev.elementAffinity);
      this.evolutionVfx.emitDebrisBurst(ev.x, 0.3, ev.z, ev.elementAffinity);
      this.cameraRig.addTrauma(0.18);
      if (ev.destroyerId === this.onlineLocalPlayerId) {
        this.pushBanner('ARENA OBJECT SHATTERED (+12 EN)', 'info', ev.elementAffinity, 1.3);
      }
      return;
    }

    if (ev.kind === 'trap_placed') {
      this.audio.playTrapPlace(ev.element);
      return;
    }

    if (ev.kind === 'trap_triggered') {
      this.audio.playTrapTrigger(ev.element);
      this.particles.emitElementalImpact(ev.x, 0.6, ev.z, ev.element, 1.3);
      this.pushBanner(`${EVOLUTION_CONFIG.traps[ev.element].name.toUpperCase()} TRIGGERED!`, 'hit', ev.element, 1.2);
      return;
    }

    if (ev.kind === 'decoy_spawned') {
      this.audio.playDecoySpawn();
      return;
    }

    if (ev.kind === 'awakening_started') {
      this.audio.playAwakeningStart(ev.element);
      this.cameraRig.addTrauma(0.32);
      const isMe = ev.fighterId === this.onlineLocalPlayerId;
      this.pushBanner(isMe ? `${ev.name.toUpperCase()}!` : `ENEMY ${ev.name.toUpperCase()}!`, isMe ? 'interaction' : 'warn', ev.element, 1.9);
      return;
    }

    if (ev.kind === 'awakening_ended') {
      if (ev.fighterId === this.onlineLocalPlayerId) this.audio.playAwakeningEnd();
      return;
    }

    if (ev.kind === 'ultimate_started') {
      this.audio.playUltimate(ev.element);
      this.cameraRig.addTrauma(0.45);
      const isMe = ev.fighterId === this.onlineLocalPlayerId;
      this.pushBanner(isMe ? `${ev.name.toUpperCase()}!` : `ENEMY ${ev.name.toUpperCase()}!`, isMe ? 'interaction' : 'warn', ev.element, 2.0);
      return;
    }

    if (ev.kind === 'ultimate_active') {
      this.evolutionVfx.spawnUltimateCinematic(ev.ultimateId as 'inferno_ascension', ev.element, ev.x, ev.z, ev.radius, EVOLUTION_CONFIG.ultimates[ev.element].activeSec);
      this.particles.emitShockwave(ev.x, 0.06, ev.z, ev.element, ev.radius, 0.75);
      this.cameraRig.addTrauma(EVOLUTION_CONFIG.ultimates[ev.element].cameraTrauma);
      return;
    }

    if (ev.kind === 'ultimate_hit') {
      this.particles.emitElementalImpact(ev.x, ev.y, ev.z, ev.element, 1.25);
      return;
    }

    if (ev.kind === 'blocked_projectile') {
      this.audio.playBlockClang();
      this.particles.emitElementalImpact(ev.x, ev.y, ev.z, ev.element, 0.9);
      return;
    }

    if (ev.kind === 'shattered_prison') {
      this.elementalVfx.triggerIceShatter(ev.x, ev.y, ev.z);
      return;
    }

    if (ev.kind === 'damage') {
      const target = ev.targetId === this.onlineLocalPlayerId ? this.player : this.opponent;
      const syntheticEv: DamageEvent = {
        attackerId: ev.attackerId,
        targetId: ev.targetId,
        element: ev.element,
        rawDamage: ev.amount,
        appliedDamage: ev.amount,
        shieldAbsorbed: 0,
        blocked: ev.blocked,
        perfectBlock: ev.perfectBlock,
        guardBroken: ev.guardBroken,
        dodged: ev.dodged,
        perfectDodge: ev.perfectDodge,
        isCounter: ev.isCounter,
        isHeavy: ev.isHeavy,
        isFinisher: ev.isFinisher,
        finisherLabel: ev.finisherLabel,
        hitReaction: ev.hitReaction,
        stunApplied: 0,
        knockbackX: 0,
        knockbackY: 0,
        knockbackZ: 0,
        heavyKnockback: ev.isHeavy || ev.isFinisher,
        causedKO: false,
        hitX: ev.x,
        hitY: ev.y,
        hitZ: ev.z,
      };
      const { popup, flashTone } = this.combatFeedback.handleDamageEvent(
        syntheticEv,
        target,
        this.totalElapsed,
        this.settings.showDamageNumbers,
      );
      if (popup) this.damagePopups.push(popup);
      if (flashTone && this.settings.screenEffectsEnabled) {
        this.screenFlashTone = flashTone;
        this.screenFlashTimer = 0.22;
      }
      if (ev.perfectBlock && ev.targetId === this.onlineLocalPlayerId) {
        this.pushBanner('PERFECT BLOCK! COUNTER READY', 'interaction', this.player.combat.element, 1.2);
      } else if (ev.perfectDodge && ev.targetId === this.onlineLocalPlayerId) {
        this.pushBanner('PERFECT DODGE! COUNTER READY', 'interaction', this.player.combat.element, 1.2);
      } else if (ev.isCounter && ev.attackerId === this.onlineLocalPlayerId) {
        this.pushBanner('COUNTERSTRIKE!', 'hit', this.player.combat.element, 1.15);
      }
      if (ev.attackerId === this.onlineLocalPlayerId && !ev.dodged && !ev.blocked) {
        this.lastHitTimestamp = this.totalElapsed;
      }
    }
  }

  private emitHudSnapshot(): void {
    const pCombo = this.player.combat.combo;
    const comboActive =
      pCombo.windowTimer > 0 ||
      Boolean(this.player.combat.activeAttack) ||
      this.totalElapsed - this.lastHitTimestamp < 2.2;

    const rawZones =
      this.mode === 'online'
        ? this.onlineLatestSnapshot?.zones ?? []
        : this.elementalManager.getEnvironmentZones();
    const activeInteractions = rawZones
      .filter((z) => z.isInteractionZone && z.interactionType)
      .map((z) => z.interactionType!.replace(/_/g, ' ').toUpperCase());

    const modeCfg = MATCH_MODE_CONFIGS[this.mode];
    const recentDmg = this.trainingDamageHistory.reduce((acc, item) => acc + item.dmg, 0);
    const trainingDps = Math.round(recentDmg / 3.0);

    let modeProgressText: string | null = null;
    if (this.mode === 'challenge') {
      const done = this.player.combat.countersLanded + this.interactionsTriggered;
      modeProgressText = `Counters / Combos: ${Math.min(2, done)} / 2`;
    } else if (this.totalStageRounds > 1) {
      const tierLabel =
        this.mode === 'endurance'
          ? ` · ${AI_DIFFICULTY_TUNINGS[getTierForEnduranceRound(this.aiDifficulty, this.currentRound)].label}`
          : '';
      modeProgressText = `Round ${this.currentRound} / ${this.totalStageRounds}${tierLabel}`;
    }

    const onlineClientState = this.onlineClient?.getState();

    this.callbacks.onHudUpdate({
      player: this.player.getSnapshot(),
      opponent: this.opponent.getSnapshot(),
      matchTimeRemaining: Math.ceil(this.matchTimeRemaining),
      matchElapsed: this.matchElapsed,
      currentRound: this.currentRound,
      mode: this.mode,
      pointerLocked: this.input.isPointerLocked(),
      comboCount: comboActive ? pCombo.totalHits : 0,
      comboStage: pCombo.stage,
      comboFinisherElement: pCombo.finisherFlashTimer > 0 ? pCombo.lastFinisherElement : null,
      comboRouteLabel: pCombo.routeTimer > 0 ? pCombo.routeLabel : null,
      lastHitTimestamp: this.lastHitTimestamp,
      damageEvents: this.settings.showDamageNumbers ? [...this.damagePopups] : [],
      feedbackBanner: this.feedbackBanner,
      activeInteractions: Array.from(new Set(activeInteractions)),
      activeTerrainCount: rawZones.length,
      activeTrapCount: this.mode === 'online' ? (this.onlineLatestSnapshot?.traps?.length ?? 0) : this.trapSystem.getActiveTraps().length,
      activeDecoyCount: this.mode === 'online' ? (this.onlineLatestSnapshot?.decoys?.length ?? 0) : this.decoySystem.getActiveDecoys().length,
      introActive: this.introTimer > 0,
      introTimer: Number(this.introTimer.toFixed(1)),
      aiPersonality: this.aiPersonality,
      aiDifficulty: this.aiDifficulty,
      modeLabel: modeCfg.label,
      modeObjective: modeCfg.objectiveLabel,
      modeProgressText,
      trainingDummyMode: this.trainingDummyMode,
      trainingDps,
      trainingLastHitDamage: this.trainingLastHitDamage,
      playerCounterReady: this.player.combat.counterWindowTimer > 0,
      aiDebug:
        this.mode !== 'online' && this.settings.aiDebugMode
          ? this.opponent.getAIDebugSnapshot(this.player)
          : null,
      screenFlashTone: this.settings.screenEffectsEnabled ? this.screenFlashTone : null,
      online:
        this.mode === 'online'
          ? {
              connectionStatus: onlineClientState?.connectionStatus ?? 'disconnected',
              pingMs: onlineClientState?.pingMs ?? null,
              jitterMs: onlineClientState?.jitterMs ?? this.onlineRemoteBuffer.getJitterMs(),
              interpDelayMs: this.onlineRemoteBuffer.getInterpDelayMs(),
              countdownSeconds: Math.ceil(this.onlineCountdownSeconds),
              phase: this.onlineMatchPhase,
              reconnectNotice: this.onlineReconnectNotice,
              reconnectGraceRemaining: Math.ceil(this.onlineReconnectGrace),
            }
          : undefined,
      boss:
        this.mode === 'boss' && this.bossSystem && this.activeBossId
          ? (() => {
              const banner = this.bossSystem.getCurrentBanner();
              return {
                bossId: this.bossSystem.boss.id,
                name: this.bossSystem.boss.name,
                epithet: this.bossSystem.boss.epithet,
                phase: this.bossSystem.currentPhase.phase,
                phaseLabel: this.bossSystem.currentPhase.label,
                auraHex: this.bossSystem.currentPhase.auraHex,
                hp: Math.max(0, Math.round(this.opponent.combat.hp)),
                maxHp: this.opponent.combat.maxHp,
                telegraphText: banner ? banner.text : null,
                telegraphProgress: banner ? banner.progress : 0,
              };
            })()
          : null,
      spectating: this.isSpectating,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.clearActiveEffects();
    this.evolutionVfx.dispose();
    this.arena.dispose();
    this.input.dispose();
    this.physics.dispose();
    this.audio.dispose();
    this.envRT?.dispose();
    this.assets.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
