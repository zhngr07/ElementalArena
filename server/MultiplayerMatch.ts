import {
  ARENA_PILLARS,
  ARENA_RADIUS,
  FIGHTER_RADIUS,
  GRAVITY,
  JUMP_VELOCITY,
  RUN_SPEED,
  SPRINT_SPEED,
  WALK_SPEED,
} from '../src/core/Constants.ts';
import type { ArenaDestructibleProp, DynamicObstacle } from '../src/core/types.ts';
import { AttackManager } from '../src/combat/AttackManager.ts';
import { BlockingSystem } from '../src/combat/BlockingSystem.ts';
import { CombatManager, createCombatFighter } from '../src/combat/CombatManager.ts';
import type { CombatFighter } from '../src/combat/CombatTypes.ts';
import { DodgeSystem } from '../src/combat/DodgeSystem.ts';
import { StunSystem } from '../src/combat/StunSystem.ts';
import { ElementalAbilityManager } from '../src/elements/ElementalAbilityManager.ts';
import { ElementalTrapSystem } from '../src/elements/ElementalTrapSystem.ts';
import { ElementalDecoySystem } from '../src/elements/ElementalDecoySystem.ts';
import { ElementalAwakeningSystem } from '../src/elements/ElementalAwakeningSystem.ts';
import { UltimateAbilitySystem } from '../src/elements/UltimateAbilitySystem.ts';
import { EVOLUTION_CONFIG } from '../src/combat/EvolutionConfig.ts';
import { resolveArenaCollisions } from '../src/physics/ArenaBounds.ts';
import { MULTIPLAYER_ARENAS, SHARED_INITIAL_PROPS } from '../shared/ArenaConfigs.ts';
import type {
  LiveMatchSummary,
  NetInputPayload,
  NetworkCombatEvent,
  NetworkFighterSync,
  NetworkMatchSnapshot,
  OnlineMatchConfig,
  OnlineMatchResultPayload,
  OnlinePlayerIdentity,
} from '../shared/multiplayerProtocol.ts';
import { clampFinite, validateAbilitySlot } from './NameValidator.ts';

interface ServerFighterRuntime {
  slotIndex: 0 | 1;
  playerId: string;
  reconnectToken: string;
  identity: OnlinePlayerIdentity;
  combat: CombatFighter;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  wasGrounded: boolean;
  moveHoldDuration: number;
  smoothedSpeed: number;
  latestInput: NetInputPayload;
  bufferedJump: boolean;
  bufferedDodge: boolean;
  bufferedDodgeTimer: number;
  bufferedLight: boolean;
  bufferedHeavy: boolean;
  bufferedAbilitySlot: ReturnType<typeof validateAbilitySlot>;
  bufferedTrap: boolean;
  bufferedDecoy: boolean;
  bufferedAwakening: boolean;
  bufferedUltimate: boolean;
  bufferedAimYaw: number;
  lastProcessedSeq: number;
  blocksSucceeded: number;
  dodgesSucceeded: number;
  disconnectAtMs: number | null;
}

export interface MatchBroadcastCallbacks {
  sendToPlayer: (playerId: string, payload: unknown) => void;
  onMatchFinished: (matchId: string) => void;
  onRecordMatchResult?: (
    result: OnlineMatchResultPayload,
  ) => Record<string, import('../shared/multiplayerProtocol.ts').RankedMatchRewardDTO> | undefined;
}

const SERVER_TICK_RATE = 30;
const SERVER_DT = 1 / SERVER_TICK_RATE;
const RECONNECT_GRACE_SECONDS = 20;
const COUNTDOWN_SECONDS = 3;

function normalizeAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function dampAngleValue(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngleDiff(current, target);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export class MultiplayerMatch {
  readonly matchId: string;
  readonly config: OnlineMatchConfig;
  private callbacks: MatchBroadcastCallbacks;
  private combatManager = new CombatManager();
  private elementalManager = new ElementalAbilityManager();
  private trapSystem = new ElementalTrapSystem();
  private decoySystem = new ElementalDecoySystem();
  private fighters: [ServerFighterRuntime, ServerFighterRuntime];
  private props: ArenaDestructibleProp[] = [];
  private hitAttackIdsByProp = new Map<string, Set<number>>();

  private tick = 0;
  private phase: 'countdown' | 'active' | 'paused_reconnect' | 'finished' = 'countdown';
  private countdownRemaining = COUNTDOWN_SECONDS;
  private timeRemaining: number;
  private matchElapsed = 0;
  private reconnectGraceRemaining = 0;
  private disconnectedPlayerId: string | null = null;
  private pendingEvents: NetworkCombatEvent[] = [];
  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private lastTickNs: bigint | null = null;
  private stepAccumulator = 0;
  private resultPayload: OnlineMatchResultPayload | null = null;
  private rematchVotes = new Set<string>();
  private spectators = new Set<string>();
  readonly tournamentLink?: { tournamentId: string; slotId: string };
  private disposed = false;

  constructor(
    matchId: string,
    config: OnlineMatchConfig,
    p0: { identity: OnlinePlayerIdentity; reconnectToken: string },
    p1: { identity: OnlinePlayerIdentity; reconnectToken: string },
    callbacks: MatchBroadcastCallbacks,
    tournamentLink?: { tournamentId: string; slotId: string },
  ) {
    this.matchId = matchId;
    this.tournamentLink = tournamentLink;
    this.config = {
      arenaId: config.arenaId,
      durationSeconds: Math.max(60, Math.min(300, config.durationSeconds || 180)),
      queueMode: config.queueMode ?? 'casual',
    };
    this.timeRemaining = this.config.durationSeconds;
    this.callbacks = callbacks;

    const arenaCfg = MULTIPLAYER_ARENAS[this.config.arenaId];
    const spawn0 = arenaCfg.spawnPoints[0];
    const spawn1 = arenaCfg.spawnPoints[1];

    const c0 = createCombatFighter(p0.identity.playerId, 'team_a', p0.identity.displayName, p0.identity.element);
    const c1 = createCombatFighter(p1.identity.playerId, 'team_b', p1.identity.displayName, p1.identity.element);
    this.combatManager.registerFighter(c0);
    this.combatManager.registerFighter(c1);

    this.fighters = [
      this.createRuntime(0, p0.identity, p0.reconnectToken, c0, spawn0.x, spawn0.z, spawn0.yaw),
      this.createRuntime(1, p1.identity, p1.reconnectToken, c1, spawn1.x, spawn1.z, spawn1.yaw),
    ];

    this.resetProps();
    this.resetFightersToSpawn();
  }

  private createRuntime(
    slotIndex: 0 | 1,
    identity: OnlinePlayerIdentity,
    reconnectToken: string,
    combat: CombatFighter,
    x: number,
    z: number,
    yaw: number,
  ): ServerFighterRuntime {
    return {
      slotIndex,
      playerId: identity.playerId,
      reconnectToken,
      identity: { ...identity, connected: true },
      combat,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      wasGrounded: true,
      moveHoldDuration: 0,
      smoothedSpeed: 0,
      latestInput: {
        seq: 0,
        moveX: 0,
        moveZ: 0,
        walkHeld: false,
        sprintHeld: false,
        blockHeld: false,
        jumpPressed: false,
        dodgePressed: false,
        lightAttackPressed: false,
        heavyAttackPressed: false,
        abilitySlot: null,
        aimYaw: yaw,
        facingYaw: yaw,
      },
      bufferedJump: false,
      bufferedDodge: false,
      bufferedDodgeTimer: 0,
      bufferedLight: false,
      bufferedHeavy: false,
      bufferedAbilitySlot: null,
      bufferedTrap: false,
      bufferedDecoy: false,
      bufferedAwakening: false,
      bufferedUltimate: false,
      bufferedAimYaw: yaw,
      lastProcessedSeq: 0,
      blocksSucceeded: 0,
      dodgesSucceeded: 0,
      disconnectAtMs: null,
    };
  }

  private resetProps(): void {
    this.props = SHARED_INITIAL_PROPS.map((p) => ({
      ...p,
      destroyed: false,
      respawnTimer: 0,
    }));
    this.hitAttackIdsByProp.clear();
    for (const p of this.props) {
      this.hitAttackIdsByProp.set(p.id, new Set<number>());
    }
  }

  private resetFightersToSpawn(): void {
    const arenaCfg = MULTIPLAYER_ARENAS[this.config.arenaId];
    const spawns = arenaCfg.spawnPoints;
    this.elementalManager.clear();
    this.trapSystem.clear();
    this.decoySystem.clear();
    this.combatManager.clearHitboxes();

    for (let i = 0; i < 2; i++) {
      const f = this.fighters[i];
      const sp = spawns[i];
      this.combatManager.resetFighter(f.combat, f.identity.element, sp.x, sp.z, sp.yaw);
      f.vx = 0;
      f.vy = 0;
      f.vz = 0;
      f.grounded = true;
      f.wasGrounded = true;
      f.moveHoldDuration = 0;
      f.smoothedSpeed = 0;
      f.bufferedJump = false;
      f.bufferedDodge = false;
      f.bufferedDodgeTimer = 0;
      f.bufferedLight = false;
      f.bufferedHeavy = false;
      f.bufferedAbilitySlot = null;
      f.bufferedTrap = false;
      f.bufferedDecoy = false;
      f.bufferedAwakening = false;
      f.bufferedUltimate = false;
      f.blocksSucceeded = 0;
      f.dodgesSucceeded = 0;
    }
  }

  start(): void {
    const identities: [OnlinePlayerIdentity, OnlinePlayerIdentity] = [
      this.fighters[0].identity,
      this.fighters[1].identity,
    ];
    for (const f of this.fighters) {
      this.callbacks.sendToPlayer(f.playerId, {
        type: 'match_start',
        matchId: this.matchId,
        arenaId: this.config.arenaId,
        config: this.config,
        yourSlot: f.slotIndex,
        fighters: identities,
        countdownSeconds: COUNTDOWN_SECONDS,
      });
    }
    this.broadcastSnapshot();
    this.lastTickNs = process.hrtime.bigint();
    this.stepAccumulator = 0;
    this.timerHandle = setInterval(() => {
      const nowNs = process.hrtime.bigint();
      const elapsedSec =
        this.lastTickNs !== null
          ? Number(nowNs - this.lastTickNs) / 1_000_000_000
          : SERVER_DT;
      this.lastTickNs = nowNs;
      // Clamp elapsed time to prevent spiral-of-death after event-loop stalls
      this.stepAccumulator += Math.min(0.1, Math.max(0, elapsedSec));
      let steps = 0;
      while (this.stepAccumulator >= SERVER_DT && steps < 3) {
        this.stepAccumulator -= SERVER_DT;
        this.stepSimulation(SERVER_DT);
        steps += 1;
      }
    }, 10);
  }

  hasPlayer(playerId: string): boolean {
    return this.fighters[0].playerId === playerId || this.fighters[1].playerId === playerId;
  }

  findPlayerByReconnectToken(token: string): ServerFighterRuntime | null {
    if (this.fighters[0].reconnectToken === token) return this.fighters[0];
    if (this.fighters[1].reconnectToken === token) return this.fighters[1];
    return null;
  }

  isFinished(): boolean {
    return this.phase === 'finished';
  }

  addSpectator(playerId: string): boolean {
    if (this.hasPlayer(playerId) || this.phase === 'finished') return false;
    if (this.spectators.size >= 12 && !this.spectators.has(playerId)) return false;
    this.spectators.add(playerId);
    const identities: [OnlinePlayerIdentity, OnlinePlayerIdentity] = [
      this.fighters[0].identity,
      this.fighters[1].identity,
    ];
    this.callbacks.sendToPlayer(playerId, {
      type: 'spectate_started',
      matchId: this.matchId,
      arenaId: this.config.arenaId,
      config: this.config,
      fighters: identities,
    });
    return true;
  }

  removeSpectator(playerId: string): void {
    this.spectators.delete(playerId);
  }

  getSpectatorCount(): number {
    return this.spectators.size;
  }

  getLiveSummary(): LiveMatchSummary {
    return {
      matchId: this.matchId,
      arenaId: this.config.arenaId,
      queueMode: this.config.queueMode ?? 'casual',
      phase: this.phase,
      timeRemaining: Math.round(this.timeRemaining),
      spectatorCount: this.spectators.size,
      players: [
        {
          displayName: this.fighters[0].identity.displayName,
          element: this.fighters[0].combat.element,
          hp: Math.round(this.fighters[0].combat.hp),
          maxHp: this.fighters[0].combat.maxHp,
          mmr: this.fighters[0].identity.mmr,
          rankTierLabel: this.fighters[0].identity.rankTierLabel,
        },
        {
          displayName: this.fighters[1].identity.displayName,
          element: this.fighters[1].combat.element,
          hp: Math.round(this.fighters[1].combat.hp),
          maxHp: this.fighters[1].combat.maxHp,
          mmr: this.fighters[1].identity.mmr,
          rankTierLabel: this.fighters[1].identity.rankTierLabel,
        },
      ],
    };
  }

  handleInput(playerId: string, raw: NetInputPayload): void {
    if (this.phase !== 'active') return;
    const f = this.fighters.find((item) => item.playerId === playerId);
    if (!f || !f.identity.connected) return;

    const seq = Math.floor(clampFinite(raw.seq, 0, 1_000_000_000, f.lastProcessedSeq));
    if (f.lastProcessedSeq > 0 && seq <= f.lastProcessedSeq) return;
    if (seq < f.lastProcessedSeq) return;

    let moveX = clampFinite(raw.moveX, -1, 1, 0);
    let moveZ = clampFinite(raw.moveZ, -1, 1, 0);
    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const aimYaw = clampFinite(raw.aimYaw, -Math.PI * 4, Math.PI * 4, f.combat.yaw);
    const facingYaw = clampFinite(raw.facingYaw, -Math.PI * 4, Math.PI * 4, f.combat.yaw);

    f.latestInput = {
      seq,
      moveX,
      moveZ,
      walkHeld: Boolean(raw.walkHeld),
      sprintHeld: Boolean(raw.sprintHeld),
      blockHeld: Boolean(raw.blockHeld),
      jumpPressed: Boolean(raw.jumpPressed),
      dodgePressed: Boolean(raw.dodgePressed),
      lightAttackPressed: Boolean(raw.lightAttackPressed),
      heavyAttackPressed: Boolean(raw.heavyAttackPressed),
      abilitySlot: validateAbilitySlot(raw.abilitySlot),
      trapPressed: Boolean(raw.trapPressed),
      decoyPressed: Boolean(raw.decoyPressed),
      awakeningPressed: Boolean(raw.awakeningPressed),
      ultimatePressed: Boolean(raw.ultimatePressed),
      aimYaw,
      facingYaw,
    };
    f.lastProcessedSeq = seq;

    if (f.latestInput.jumpPressed) f.bufferedJump = true;
    if (f.latestInput.dodgePressed) {
      f.bufferedDodge = true;
      f.bufferedDodgeTimer = 0.16;
    }
    if (f.latestInput.lightAttackPressed) f.bufferedLight = true;
    if (f.latestInput.heavyAttackPressed) f.bufferedHeavy = true;
    if (f.latestInput.abilitySlot) {
      f.bufferedAbilitySlot = f.latestInput.abilitySlot;
      f.bufferedAimYaw = aimYaw;
    }
    if (f.latestInput.trapPressed) {
      f.bufferedTrap = true;
      f.bufferedAimYaw = aimYaw;
    }
    if (f.latestInput.decoyPressed) {
      f.bufferedDecoy = true;
      f.bufferedAimYaw = aimYaw;
    }
    if (f.latestInput.awakeningPressed) f.bufferedAwakening = true;
    if (f.latestInput.ultimatePressed) f.bufferedUltimate = true;
  }

  handleDisconnect(playerId: string): void {
    if (this.phase === 'finished') return;
    const f = this.fighters.find((item) => item.playerId === playerId);
    if (!f || !f.identity.connected) return;

    f.identity.connected = false;
    f.disconnectAtMs = Date.now();

    const other = this.fighters.find((item) => item.playerId !== playerId)!;
    if (!other.identity.connected) {
      // Both players disconnected — finish cleanly as abandoned draw
      this.finishMatch(null, null, 'disconnect_timeout');
      return;
    }

    this.disconnectedPlayerId = playerId;
    this.reconnectGraceRemaining = RECONNECT_GRACE_SECONDS;
    this.phase = 'paused_reconnect';

    this.callbacks.sendToPlayer(other.playerId, {
      type: 'match_reconnect_notice',
      status: 'opponent_disconnected',
      playerId,
      graceSeconds: RECONNECT_GRACE_SECONDS,
    });
    this.broadcastSnapshot();
  }

  handleReconnect(playerId: string): void {
    if (this.phase === 'finished') return;
    const f = this.fighters.find((item) => item.playerId === playerId);
    if (!f) return;

    f.identity.connected = true;
    f.disconnectAtMs = null;

    const identities: [OnlinePlayerIdentity, OnlinePlayerIdentity] = [
      this.fighters[0].identity,
      this.fighters[1].identity,
    ];
    this.callbacks.sendToPlayer(f.playerId, {
      type: 'match_start',
      matchId: this.matchId,
      arenaId: this.config.arenaId,
      config: this.config,
      yourSlot: f.slotIndex,
      fighters: identities,
      countdownSeconds: 0,
    });

    if (this.disconnectedPlayerId === playerId) {
      this.disconnectedPlayerId = null;
      this.reconnectGraceRemaining = 0;
      this.phase = this.countdownRemaining > 0 ? 'countdown' : 'active';
      const other = this.fighters.find((item) => item.playerId !== playerId)!;
      this.callbacks.sendToPlayer(other.playerId, {
        type: 'match_reconnect_notice',
        status: 'match_resumed',
        playerId,
        graceSeconds: 0,
      });
    }
    this.broadcastSnapshot();
  }

  handleExplicitLeave(playerId: string): void {
    if (this.phase === 'finished') {
      const other = this.fighters.find((item) => item.playerId !== playerId);
      if (other) {
        this.callbacks.sendToPlayer(other.playerId, {
          type: 'rematch_status',
          votes: [],
          starting: false,
        });
      }
      return;
    }
    const leaver = this.fighters.find((item) => item.playerId === playerId);
    if (leaver) {
      leaver.identity.connected = false;
    }
    const winner = this.fighters.find((item) => item.playerId !== playerId) ?? null;
    this.finishMatch(winner?.playerId ?? null, playerId, 'forfeit');
  }

  handleRematchVote(playerId: string): void {
    if (this.phase !== 'finished') return;
    if (!this.hasPlayer(playerId)) return;
    const bothConnected = this.fighters[0].identity.connected && this.fighters[1].identity.connected;
    if (!bothConnected) {
      this.callbacks.sendToPlayer(playerId, {
        type: 'error',
        code: 'OPPONENT_GONE',
        message: 'Opponent has already left the match.',
      });
      return;
    }

    this.rematchVotes.add(playerId);
    const votes = Array.from(this.rematchVotes);
    const starting = this.rematchVotes.size >= 2;
    for (const f of this.fighters) {
      this.callbacks.sendToPlayer(f.playerId, {
        type: 'rematch_status',
        votes,
        starting,
      });
    }

    if (starting) {
      this.rematchVotes.clear();
      this.resultPayload = null;
      this.tick = 0;
      this.phase = 'countdown';
      this.countdownRemaining = COUNTDOWN_SECONDS;
      this.timeRemaining = this.config.durationSeconds;
      this.matchElapsed = 0;
      this.pendingEvents = [];
      this.resetProps();
      this.resetFightersToSpawn();

      const identities: [OnlinePlayerIdentity, OnlinePlayerIdentity] = [
        this.fighters[0].identity,
        this.fighters[1].identity,
      ];
      for (const f of this.fighters) {
        this.callbacks.sendToPlayer(f.playerId, {
          type: 'match_start',
          matchId: this.matchId,
          arenaId: this.config.arenaId,
          config: this.config,
          yourSlot: f.slotIndex,
          fighters: identities,
          countdownSeconds: COUNTDOWN_SECONDS,
        });
      }
      this.broadcastSnapshot();
    }
  }

  private stepSimulation(dt: number): void {
    if (this.disposed || this.phase === 'finished') return;
    this.tick += 1;

    if (this.phase === 'paused_reconnect') {
      this.reconnectGraceRemaining = Math.max(0, this.reconnectGraceRemaining - dt);
      if (this.reconnectGraceRemaining <= 0) {
        const winner = this.fighters.find((f) => f.identity.connected) ?? null;
        const loser = this.fighters.find((f) => !f.identity.connected) ?? null;
        this.finishMatch(winner?.playerId ?? null, loser?.playerId ?? null, 'disconnect_timeout');
        return;
      }
      if (this.tick % 5 === 0) {
        this.broadcastSnapshot();
      }
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownRemaining = Math.max(0, this.countdownRemaining - dt);
      if (this.countdownRemaining === 0) {
        this.phase = 'active';
      }
      this.broadcastSnapshot();
      return;
    }

    // Active combat tick
    this.matchElapsed += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);

    // 1. Apply each player's validated buffered actions & movement physics
    for (let i = 0; i < 2; i++) {
      const f = this.fighters[i];
      const opp = this.fighters[i === 0 ? 1 : 0];
      this.stepFighterControls(f, opp, dt);
    }

    // 2. Integrate fighter kinematics + arena boundaries + pillar/prop/elemental obstacle collisions
    const obstacles: DynamicObstacle[] = [
      ...this.elementalManager.getDynamicObstacles(),
      ...this.getPropDynamicObstacles(),
    ];
    this.stepPhysics(dt, obstacles);

    // 3. Step CombatManager (melee attacks, cooldowns, regen, blocks, dodges, knockback, stun)
    const combatEvents = this.combatManager.step(dt, false);
    this.recordAndQueueDamageEvents(combatEvents);

    // 4. Step destructible arena props (melee + projectiles)
    this.stepProps(dt);

    // 5. Step ElementalAbilityManager (cast windups, projectiles, zones, 6 elemental interactions)
    const elemOut = this.elementalManager.step(
      dt,
      [this.fighters[0].combat, this.fighters[1].combat],
      this.combatManager,
      undefined,
      this.getPropDynamicObstacles(),
    );

    for (const completed of elemOut.castCompletedAbilities) {
      this.pendingEvents.push({
        kind: 'ability_cast',
        fighterId: completed.fighterId,
        slot: completed.ability.slot,
        abilityId: completed.ability.id,
        element: completed.ability.element,
        aimYaw:
          this.fighters.find((f) => f.playerId === completed.fighterId)?.combat.castAimYaw ?? 0,
      });
    }
    for (const interruptedId of elemOut.castInterruptedFighterIds) {
      this.pendingEvents.push({
        kind: 'ability_interrupted',
        fighterId: interruptedId,
      });
    }
    for (const inter of elemOut.interactions) {
      this.pendingEvents.push({
        kind: 'interaction',
        label: inter.label,
        primaryElement: inter.primaryElement,
        secondaryElement: inter.secondaryElement,
        interactionType: inter.type,
        x: inter.x,
        z: inter.z,
      });
    }
    for (const blocked of elemOut.blockedProjectiles) {
      this.pendingEvents.push({
        kind: 'blocked_projectile',
        x: blocked.x,
        y: blocked.y,
        z: blocked.z,
        element: blocked.element,
      });
    }
    for (const shatter of elemOut.shatteredPrisons) {
      this.pendingEvents.push({
        kind: 'shattered_prison',
        x: shatter.x,
        y: shatter.y,
        z: shatter.z,
      });
    }
    this.recordAndQueueDamageEvents(elemOut.damageEvents);

    // 5b. Step Awakening timers, Traps, Decoys, and Signature Ultimates
    const bothCombat = [this.fighters[0].combat, this.fighters[1].combat];
    for (const c of bothCombat) {
      const awkOut = ElementalAwakeningSystem.step(c, dt);
      if (awkOut.ended) {
        this.pendingEvents.push({
          kind: 'awakening_ended',
          fighterId: c.id,
          element: c.element,
        });
      }
    }

    const trapEvents = this.trapSystem.step(dt, bothCombat, this.elementalManager.getActiveInstances());
    for (const trig of trapEvents.triggered) {
      const owner = bothCombat.find((c) => c.id === trig.trap.ownerId);
      if (owner) {
        UltimateAbilitySystem.chargeMeter(owner, EVOLUTION_CONFIG.meterCharge.perTrapTriggerUltimate, trig.victimId, this.matchElapsed);
        ElementalAwakeningSystem.chargeMeter(owner, EVOLUTION_CONFIG.meterCharge.perReactionAwakening * 0.7, trig.victimId, this.matchElapsed);
      }
      this.pendingEvents.push({
        kind: 'trap_triggered',
        trapId: trig.trap.id,
        ownerId: trig.trap.ownerId,
        victimId: trig.victimId,
        element: trig.trap.element,
        x: trig.trap.x,
        z: trig.trap.z,
        damage: Math.round(trig.damage),
      });
    }
    this.decoySystem.step(dt);

    const ultOut = UltimateAbilitySystem.stepAll(bothCombat, dt);
    for (const act of ultOut.enteredActive) {
      this.pendingEvents.push({
        kind: 'ultimate_active',
        fighterId: act.fighterId,
        element: act.element,
        ultimateId: act.ultimateId,
        x: act.x,
        z: act.z,
        radius: act.radius,
      });
    }
    for (const hit of ultOut.hits) {
      this.pendingEvents.push({
        kind: 'ultimate_hit',
        attackerId: hit.attackerId,
        targetId: hit.targetId,
        element: hit.element,
        damage: hit.damage,
        x: hit.x,
        y: hit.y,
        z: hit.z,
      });
    }
    if (elemOut.interactions.length > 0) {
      for (const c of bothCombat) {
        ElementalAwakeningSystem.chargeMeter(c, EVOLUTION_CONFIG.meterCharge.perReactionAwakening * 0.5);
        UltimateAbilitySystem.chargeMeter(c, EVOLUTION_CONFIG.meterCharge.perReactionUltimate * 0.5);
      }
    }

    // 6. Authoritative win/timeout checks
    const f0Dead = this.fighters[0].combat.hp <= 0;
    const f1Dead = this.fighters[1].combat.hp <= 0;
    if (f0Dead || f1Dead) {
      if (f0Dead && f1Dead) {
        this.finishMatch(null, null, 'ko');
      } else if (f1Dead) {
        this.finishMatch(this.fighters[0].playerId, this.fighters[1].playerId, 'ko');
      } else {
        this.finishMatch(this.fighters[1].playerId, this.fighters[0].playerId, 'ko');
      }
      return;
    }

    if (this.timeRemaining <= 0) {
      const hp0 = this.fighters[0].combat.hp;
      const hp1 = this.fighters[1].combat.hp;
      if (Math.abs(hp0 - hp1) < 0.5) {
        this.finishMatch(null, null, 'timeout');
      } else if (hp0 > hp1) {
        this.finishMatch(this.fighters[0].playerId, this.fighters[1].playerId, 'timeout');
      } else {
        this.finishMatch(this.fighters[1].playerId, this.fighters[0].playerId, 'timeout');
      }
      return;
    }

    this.broadcastSnapshot();
  }

  private stepFighterControls(
    f: ServerFighterRuntime,
    opp: ServerFighterRuntime,
    dt: number,
  ): void {
    const c = f.combat;
    if (c.hp <= 0) {
      f.vx = c.knockbackVx;
      f.vz = c.knockbackVz;
      f.smoothedSpeed = 0;
      return;
    }

    f.wasGrounded = f.grounded;
    const inp = f.latestInput;
    const isCasting = c.castingSlot !== null && c.castingTimer > 0;

    // Movement intent already validated in [-1, 1]
    const wishX = inp.moveX;
    const wishZ = inp.moveZ;
    const wishLen = Math.hypot(wishX, wishZ);

    // Dodge with brief grace buffer so presses near the end of cast recovery execute reliably
    if (f.bufferedDodge) {
      f.bufferedDodgeTimer = Math.max(0, f.bufferedDodgeTimer - dt);
      if (!isCasting) {
        const dirX = wishLen > 0.1 ? wishX : Math.sin(c.yaw);
        const dirZ = wishLen > 0.1 ? wishZ : Math.cos(c.yaw);
        if (DodgeSystem.triggerDodge(c, dirX, dirZ)) {
          f.bufferedDodge = false;
          f.bufferedDodgeTimer = 0;
          this.pendingEvents.push({
            kind: 'action_cue',
            fighterId: f.playerId,
            cue: 'dodge',
          });
        } else if (f.bufferedDodgeTimer === 0) {
          f.bufferedDodge = false;
        }
      } else if (f.bufferedDodgeTimer === 0) {
        f.bufferedDodge = false;
      }
    }

    // Jump
    if (
      f.bufferedJump &&
      f.grounded &&
      StunSystem.canAct(c) &&
      !isCasting &&
      c.abilityRecoveryTimer <= 0
    ) {
      f.vy = JUMP_VELOCITY;
      f.grounded = false;
      c.grounded = false;
      this.pendingEvents.push({
        kind: 'action_cue',
        fighterId: f.playerId,
        cue: 'jump',
      });
    }
    f.bufferedJump = false;

    // Blocking
    BlockingSystem.setBlocking(c, !isCasting && inp.blockHeld);

    // Elemental Ability request
    let castAttempted = false;
    if (f.bufferedAbilitySlot && c.abilityRecoveryTimer <= 0) {
      const slot = f.bufferedAbilitySlot;
      const aimYaw = f.bufferedAimYaw;
      f.bufferedAbilitySlot = null;
      const { result } = this.elementalManager.beginCast(
        c,
        slot,
        aimYaw,
        this.combatManager,
        opp.combat,
      );
      if (result.started) {
        c.yaw = aimYaw;
        castAttempted = true;
        if (result.instantCompleted) {
          this.pendingEvents.push({
            kind: 'ability_cast',
            fighterId: f.playerId,
            slot,
            abilityId: result.ability.id,
            element: result.ability.element,
            aimYaw,
          });
        }
      }
    } else {
      f.bufferedAbilitySlot = null;
    }

    // Combat Evolution 1.2 actions (server validated)
    if (f.bufferedTrap) {
      f.bufferedTrap = false;
      const placed = this.trapSystem.placeTrap(c, f.bufferedAimYaw);
      if (placed.ok && placed.trap) {
        this.pendingEvents.push({
          kind: 'trap_placed',
          trapId: placed.trap.id,
          ownerId: f.playerId,
          element: placed.trap.element,
          x: placed.trap.x,
          z: placed.trap.z,
        });
      }
    }
    if (f.bufferedDecoy) {
      f.bufferedDecoy = false;
      const spawned = this.decoySystem.spawnDecoy(c, f.bufferedAimYaw);
      if (spawned.ok && spawned.decoy) {
        this.pendingEvents.push({
          kind: 'decoy_spawned',
          decoyId: spawned.decoy.id,
          ownerId: f.playerId,
          element: spawned.decoy.element,
          x: spawned.decoy.x,
          z: spawned.decoy.z,
        });
      }
    }
    if (f.bufferedAwakening) {
      f.bufferedAwakening = false;
      const awk = ElementalAwakeningSystem.activate(c);
      if (awk.started && awk.name) {
        this.pendingEvents.push({
          kind: 'awakening_started',
          fighterId: f.playerId,
          element: c.element,
          name: awk.name,
        });
      }
    }
    if (f.bufferedUltimate) {
      f.bufferedUltimate = false;
      const ult = UltimateAbilitySystem.activate(c);
      if (ult.started && ult.ultimateId && ult.name) {
        this.pendingEvents.push({
          kind: 'ultimate_started',
          fighterId: f.playerId,
          element: c.element,
          ultimateId: ult.ultimateId,
          name: ult.name,
          x: c.x,
          z: c.z,
        });
      }
    }

    // Melee attacks
    if (!castAttempted && !isCasting && f.bufferedHeavy) {
      c.yaw = this.resolveAttackFacing(f, opp, wishX, wishZ, wishLen, inp.facingYaw);
      const res = AttackManager.startHeavyAttack(c);
      if (res.started) {
        this.pendingEvents.push({
          kind: 'action_cue',
          fighterId: f.playerId,
          cue: 'heavy_attack',
        });
      }
    } else if (!castAttempted && !isCasting && f.bufferedLight) {
      c.yaw = this.resolveAttackFacing(f, opp, wishX, wishZ, wishLen, inp.facingYaw);
      const res = AttackManager.startLightAttack(c);
      if (res.started) {
        this.pendingEvents.push({
          kind: 'action_cue',
          fighterId: f.playerId,
          cue: 'light_attack',
        });
      }
    }
    f.bufferedHeavy = false;
    f.bufferedLight = false;

    // Server-authoritative locomotion speed enforcement (prevents speed hacks)
    let targetSpeed = 0;
    const lockedByCombat =
      !StunSystem.canAct(c) || c.dodgeRecoveryTimer > 0 || c.stunRecoveryTimer > 0;

    if (lockedByCombat) {
      targetSpeed = 0;
      f.moveHoldDuration = 0;
    } else if (wishLen > 0.05) {
      f.moveHoldDuration += dt;
      if (isCasting || c.abilityRecoveryTimer > 0) {
        targetSpeed = WALK_SPEED * 0.4;
      } else if (c.activeAttack) {
        targetSpeed = WALK_SPEED * (c.activeAttack.phase === 'recovery' ? 0.42 : 0.35);
      } else if (c.isBlocking || inp.walkHeld) {
        targetSpeed = WALK_SPEED * (c.isBlocking ? 0.52 : 0.92);
        f.moveHoldDuration = 0;
      } else if (inp.sprintHeld || f.moveHoldDuration > 1.0) {
        targetSpeed = SPRINT_SPEED;
      } else if (f.moveHoldDuration > 0.16) {
        targetSpeed = RUN_SPEED;
      } else {
        targetSpeed = WALK_SPEED;
      }

      if (!c.activeAttack && c.castTimer <= 0 && !c.isBlocking) {
        c.yaw = dampAngleValue(c.yaw, Math.atan2(wishX, wishZ), 14, dt);
      } else if (c.isBlocking) {
        const toOppX = opp.combat.x - c.x;
        const toOppZ = opp.combat.z - c.z;
        c.yaw = dampAngleValue(c.yaw, Math.atan2(toOppX, toOppZ), 12, dt);
      }
    } else {
      f.moveHoldDuration = 0;
      if (c.isBlocking) {
        const toOppX = opp.combat.x - c.x;
        const toOppZ = opp.combat.z - c.z;
        c.yaw = dampAngleValue(c.yaw, Math.atan2(toOppX, toOppZ), 12, dt);
      }
    }

    targetSpeed *= c.moveSpeedScale * ElementalAwakeningSystem.getMoveSpeedMultiplier(c);
    f.smoothedSpeed = dampValue(f.smoothedSpeed, targetSpeed, 14, dt);
    f.vx = wishX * f.smoothedSpeed + c.knockbackVx;
    f.vz = wishZ * f.smoothedSpeed + c.knockbackVz;

    // Resolve authoritative animation state
    if (c.hp <= 0) {
      c.actionState = 'ko';
    } else if (StunSystem.isStunned(c)) {
      c.actionState = 'stunned';
    } else if (c.knockbackTimer > 0) {
      c.actionState = 'knockback';
    } else if (c.hitReactionTimer > 0) {
      c.actionState = 'hit';
    } else if (c.dodgeTimer > 0) {
      c.actionState = 'dodge';
    } else if (c.castingTimer > 0 || c.castTimer > 0) {
      c.actionState = 'cast';
    } else if (c.activeAttack) {
      c.actionState = c.activeAttack.config.kind === 'heavy' ? 'heavy_attack' : 'light_attack';
    } else if (c.isBlocking) {
      c.actionState = 'block';
    } else if (!f.grounded) {
      c.actionState = f.vy > 0.6 ? 'jump' : 'fall';
    } else if (c.landTimer > 0) {
      c.actionState = 'land';
    } else if (f.smoothedSpeed > SPRINT_SPEED * 0.88) {
      c.actionState = 'sprint';
    } else if (f.smoothedSpeed > WALK_SPEED * 1.15) {
      c.actionState = 'run';
    } else if (f.smoothedSpeed > 0.45) {
      c.actionState = 'walk';
    } else {
      c.actionState = 'idle';
    }
  }

  private resolveAttackFacing(
    f: ServerFighterRuntime,
    opp: ServerFighterRuntime,
    wishX: number,
    wishZ: number,
    wishLen: number,
    fallbackYaw: number,
  ): number {
    const dx = opp.combat.x - f.combat.x;
    const dz = opp.combat.z - f.combat.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 6.8) return Math.atan2(dx, dz);
    if (wishLen > 0.1) return Math.atan2(wishX, wishZ);
    return fallbackYaw;
  }

  private stepPhysics(dt: number, obstacles: DynamicObstacle[]): void {
    for (const f of this.fighters) {
      const c = f.combat;
      c.x += f.vx * dt;
      c.z += f.vz * dt;

      if (!f.grounded || f.vy > 0) {
        f.vy += GRAVITY * dt;
        c.y += f.vy * dt;
        if (c.y <= 0) {
          c.y = 0;
          f.vy = 0;
          f.grounded = true;
          c.landTimer = 0.2;
        }
      }
      c.grounded = f.grounded;

      const clamped = resolveArenaCollisions(
        c.x,
        c.z,
        FIGHTER_RADIUS,
        ARENA_RADIUS,
        ARENA_PILLARS,
        obstacles,
        c.id,
        c.team,
      );
      c.x = clamped.x;
      c.z = clamped.z;
    }

    // Soft separation between both fighters
    const a = this.fighters[0].combat;
    const b = this.fighters[1].combat;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const minDist = FIGHTER_RADIUS * 2.15;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.01;
      const overlap = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const nz = dz / dist;
      a.x -= nx * overlap;
      a.z -= nz * overlap;
      b.x += nx * overlap;
      b.z += nz * overlap;

      const ca = resolveArenaCollisions(a.x, a.z, FIGHTER_RADIUS, ARENA_RADIUS, ARENA_PILLARS, obstacles, a.id, a.team);
      a.x = ca.x;
      a.z = ca.z;
      const cb = resolveArenaCollisions(b.x, b.z, FIGHTER_RADIUS, ARENA_RADIUS, ARENA_PILLARS, obstacles, b.id, b.team);
      b.x = cb.x;
      b.z = cb.z;
    }
  }

  private getPropDynamicObstacles(): DynamicObstacle[] {
    const out: DynamicObstacle[] = [];
    for (const p of this.props) {
      if (p.destroyed) continue;
      out.push({
        id: p.id,
        kind: 'destructible_prop',
        x: p.x,
        z: p.z,
        yaw: 0,
        halfWidth: p.radius,
        halfDepth: p.radius,
        radius: p.radius,
        height: p.height,
        ownerTeam: 'team_a',
        blocksOwner: true,
      });
    }
    return out;
  }

  private stepProps(_dt: number): void {
    const instances = this.elementalManager.getActiveInstances();
    const combatFighters = [this.fighters[0].combat, this.fighters[1].combat];

    for (const prop of this.props) {
      if (prop.destroyed) continue;
      const seen = this.hitAttackIdsByProp.get(prop.id)!;

      for (const f of combatFighters) {
        const atk = f.activeAttack;
        if (!atk || atk.phase !== 'active') continue;
        if (seen.has(atk.attackInstanceId)) continue;
        const dist = Math.hypot(f.x - prop.x, f.z - prop.z);
        if (dist <= atk.config.range + prop.radius) {
          seen.add(atk.attackInstanceId);
          this.damageProp(prop, atk.config.damage, f);
          if (prop.destroyed) break;
        }
      }
      if (prop.destroyed) continue;

      for (const inst of instances) {
        if (inst.life <= 0 || !inst.canHit) continue;
        if (seen.has(inst.hitbox.attackInstanceId)) continue;
        const dist = Math.hypot(inst.x - prop.x, inst.z - prop.z);
        if (dist <= inst.radius + prop.radius + 0.35) {
          seen.add(inst.hitbox.attackInstanceId);
          const owner = combatFighters.find((f) => f.id === inst.ownerId);
          this.damageProp(prop, inst.hitbox.damage, owner);
          if (inst.ability.collisionBehavior === 'projectile_single') {
            inst.life = 0;
          }
          if (prop.destroyed) break;
        }
      }
    }
  }

  private damageProp(
    prop: ArenaDestructibleProp,
    dmg: number,
    attacker: CombatFighter | undefined,
  ): void {
    prop.hp = Math.max(0, prop.hp - dmg);
    if (prop.hp <= 0) {
      prop.destroyed = true;
      if (attacker && attacker.hp > 0) {
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 12);
      }
      this.pendingEvents.push({
        kind: 'prop_destroyed',
        propId: prop.id,
        destroyerId: attacker?.id,
        x: prop.x,
        z: prop.z,
        elementAffinity: prop.elementAffinity,
      });
    }
  }

  private recordAndQueueDamageEvents(events: ReturnType<CombatManager['step']>): void {
    for (const ev of events) {
      const targetRuntime = this.fighters.find((f) => f.playerId === ev.targetId);
      if (targetRuntime) {
        if (ev.blocked && !ev.guardBroken) targetRuntime.blocksSucceeded += 1;
        if (ev.dodged) targetRuntime.dodgesSucceeded += 1;
        if (ev.perfectBlock || ev.perfectDodge) {
          ElementalAwakeningSystem.chargeMeter(targetRuntime.combat, EVOLUTION_CONFIG.meterCharge.perPerfectDefenseAwakening, ev.attackerId, this.matchElapsed);
          UltimateAbilitySystem.chargeMeter(targetRuntime.combat, EVOLUTION_CONFIG.meterCharge.perPerfectDefenseUltimate, ev.attackerId, this.matchElapsed);
        } else if (ev.appliedDamage > 0) {
          const takenCharge = ev.appliedDamage * EVOLUTION_CONFIG.meterCharge.perDamageTakenRatio;
          ElementalAwakeningSystem.chargeMeter(targetRuntime.combat, takenCharge);
          UltimateAbilitySystem.chargeMeter(targetRuntime.combat, takenCharge);
        }
      }
      const attackerRuntime = this.fighters.find((f) => f.playerId === ev.attackerId);
      if (attackerRuntime && !ev.dodged && ev.appliedDamage > 0) {
        const hitUlt = EVOLUTION_CONFIG.meterCharge.perHitDealtUltimate + (ev.isHeavy ? EVOLUTION_CONFIG.meterCharge.perHeavyHitBonusUltimate : 0);
        ElementalAwakeningSystem.chargeMeter(attackerRuntime.combat, EVOLUTION_CONFIG.meterCharge.perHitDealtAwakening, ev.targetId, this.matchElapsed);
        UltimateAbilitySystem.chargeMeter(attackerRuntime.combat, hitUlt, ev.targetId, this.matchElapsed);
      }

      this.pendingEvents.push({
        kind: 'damage',
        attackerId: ev.attackerId,
        targetId: ev.targetId,
        element: ev.element,
        amount: ev.appliedDamage,
        blocked: ev.blocked,
        perfectBlock: Boolean(ev.perfectBlock),
        dodged: ev.dodged,
        perfectDodge: Boolean(ev.perfectDodge),
        guardBroken: ev.guardBroken,
        isCounter: Boolean(ev.isCounter),
        isHeavy: ev.isHeavy,
        isFinisher: ev.isFinisher,
        finisherLabel: ev.finisherLabel,
        hitReaction: ev.hitReaction,
        x: ev.hitX,
        y: ev.hitY,
        z: ev.hitZ,
      });
    }
  }

  private buildFighterSync(f: ServerFighterRuntime): NetworkFighterSync {
    const c = f.combat;
    const castingProgress =
      c.castingTotal > 0 ? Math.max(0, Math.min(1, 1 - c.castingTimer / c.castingTotal)) : 0;

    return {
      playerId: f.playerId,
      slotIndex: f.slotIndex,
      displayName: f.identity.displayName,
      element: c.element,
      characterSkinId: f.identity.characterSkinId,
      auraId: f.identity.auraId,
      abilitySkinId: f.identity.abilitySkinId,
      x: Number(c.x.toFixed(3)),
      y: Number(c.y.toFixed(3)),
      z: Number(c.z.toFixed(3)),
      vx: Number(f.vx.toFixed(3)),
      vy: Number(f.vy.toFixed(3)),
      vz: Number(f.vz.toFixed(3)),
      yaw: Number(c.yaw.toFixed(4)),
      grounded: f.grounded,
      hp: Math.round(c.hp),
      maxHp: c.maxHp,
      energy: Math.round(c.energy),
      maxEnergy: c.maxEnergy,
      actionState: c.actionState,
      isBlocking: c.isBlocking,
      isInvulnerable: c.isInvulnerable,
      isShielded: c.shieldTimer > 0,
      isStunned: StunSystem.isStunned(c),
      isSlowed: c.slowTimer > 0,
      isImprisoned: c.prisonTimer > 0,
      perfectGuardActive: c.perfectBlockTimer > 0,
      counterWindowActive: c.counterWindowTimer > 0,
      castingSlot: c.castingSlot,
      castingAbilityId: c.castingAbilityId,
      castingProgress: Number(castingProgress.toFixed(3)),
      comboStage: c.combo.stage,
      comboHits: c.combo.totalHits,
      comboRouteLabel: c.combo.routeLabel,
      cooldowns: {
        attack: Number(c.cooldowns.attack.toFixed(2)),
        dodge: Number(c.cooldowns.dodge.toFixed(2)),
        abilities: {
          Q: Number(c.cooldowns.abilities.Q.toFixed(2)),
          E: Number(c.cooldowns.abilities.E.toFixed(2)),
          R: Number(c.cooldowns.abilities.R.toFixed(2)),
          F: Number(c.cooldowns.abilities.F.toFixed(2)),
        },
      },
      awakeningMeter: Number((c.awakeningMeter ?? 0).toFixed(1)),
      awakenedActive: Boolean(c.awakenedActive),
      awakenedRemaining: Number((c.awakenedTimer ?? 0).toFixed(2)),
      ultimateMeter: Number((c.ultimateMeter ?? 0).toFixed(1)),
      ultimatePhase: c.ultimatePhase ?? 'none',
      trapCooldown: Number((c.trapCooldown ?? 0).toFixed(2)),
      decoyCooldown: Number((c.decoyCooldown ?? 0).toFixed(2)),
    };
  }

  private broadcastSnapshot(): void {
    const snapshot: NetworkMatchSnapshot = {
      matchId: this.matchId,
      tick: this.tick,
      serverTimeMs: Date.now(),
      phase: this.phase,
      countdownRemaining: Number(this.countdownRemaining.toFixed(2)),
      timeRemaining: Number(this.timeRemaining.toFixed(2)),
      matchElapsed: Number(this.matchElapsed.toFixed(2)),
      reconnectGraceRemaining: Number(this.reconnectGraceRemaining.toFixed(1)),
      disconnectedPlayerId: this.disconnectedPlayerId,
      lastProcessedSeqByPlayer: {
        [this.fighters[0].playerId]: this.fighters[0].lastProcessedSeq,
        [this.fighters[1].playerId]: this.fighters[1].lastProcessedSeq,
      },
      fighters: [
        this.buildFighterSync(this.fighters[0]),
        this.buildFighterSync(this.fighters[1]),
      ],
      props: this.props.map((p) => ({
        id: p.id,
        hp: Math.round(p.hp),
        maxHp: p.maxHp,
        destroyed: p.destroyed,
      })),
      activeInstances: this.elementalManager.getActiveInstances().map((inst) => ({
        instanceId: inst.instanceId,
        ownerId: inst.ownerId,
        element: inst.element,
        abilityId: inst.ability.id,
        x: Number(inst.x.toFixed(3)),
        y: Number(inst.y.toFixed(3)),
        z: Number(inst.z.toFixed(3)),
        yaw: Number(inst.yaw.toFixed(3)),
        vx: Number(inst.vx.toFixed(3)),
        vy: Number(inst.vy.toFixed(3)),
        vz: Number(inst.vz.toFixed(3)),
        radius: inst.radius,
        life: Number(inst.life.toFixed(3)),
        maxLife: inst.maxLife,
        tintHex: inst.tintHex,
        secondaryTintHex: inst.secondaryTintHex,
      })),
      zones: this.elementalManager.getEnvironmentZones().map((z) => ({
        id: z.id,
        element: z.element,
        markKind: z.markKind,
        x: Number(z.x.toFixed(3)),
        z: Number(z.z.toFixed(3)),
        yaw: Number(z.yaw.toFixed(3)),
        radius: z.radius,
        life: Number(z.life.toFixed(3)),
        maxLife: z.maxLife,
        isInteractionZone: z.isInteractionZone,
        interactionType: z.interactionType,
      })),
      traps: this.trapSystem.getActiveTraps().map((t) => ({
        id: t.id,
        ownerId: t.ownerId,
        element: t.element,
        kind: t.kind,
        x: Number(t.x.toFixed(3)),
        z: Number(t.z.toFixed(3)),
        radius: t.radius,
        armed: t.armed,
        life: Number(t.life.toFixed(2)),
        maxLife: t.maxLife,
      })),
      decoys: this.decoySystem.getActiveDecoys().map((d) => ({
        id: d.id,
        ownerId: d.ownerId,
        element: d.element,
        x: Number(d.x.toFixed(3)),
        z: Number(d.z.toFixed(3)),
        yaw: Number(d.yaw.toFixed(3)),
        life: Number(d.life.toFixed(2)),
        maxLife: d.maxLife,
      })),
      events: this.pendingEvents,
    };
    this.pendingEvents = [];

    for (const f of this.fighters) {
      if (f.identity.connected) {
        this.callbacks.sendToPlayer(f.playerId, {
          type: 'match_snapshot',
          snapshot,
        });
      }
    }
    for (const specId of this.spectators) {
      this.callbacks.sendToPlayer(specId, {
        type: 'match_snapshot',
        snapshot,
      });
    }
  }

  private finishMatch(
    winnerId: string | null,
    loserId: string | null,
    reason: OnlineMatchResultPayload['reason'],
  ): void {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }

    this.broadcastSnapshot();

    const summarize = (f: ServerFighterRuntime) => ({
      playerId: f.playerId,
      accountId: f.identity.accountId,
      displayName: f.identity.displayName,
      element: f.combat.element,
      hpRemaining: Math.round(f.combat.hp),
      damageDealt: Math.round(f.combat.damageDealt),
      damageTaken: Math.round(f.combat.damageTaken),
      hitsLanded: f.combat.hitsLanded,
      blocksSucceeded: f.blocksSucceeded,
      dodgesSucceeded: f.dodgesSucceeded,
      perfectBlocks: f.combat.perfectBlocks,
      perfectDodges: f.combat.perfectDodges,
      countersLanded: f.combat.countersLanded,
      abilitiesCast: f.combat.abilitiesCast,
      maxCombo: Math.max(f.combat.combo.maxCombo, f.combat.combo.totalHits),
    });

    this.resultPayload = {
      matchId: this.matchId,
      arenaId: this.config.arenaId,
      queueMode: this.config.queueMode ?? 'casual',
      durationSeconds: Math.round(this.matchElapsed),
      winnerId,
      loserId,
      reason,
      rematchVotes: [],
      players: [summarize(this.fighters[0]), summarize(this.fighters[1])],
    };

    const rewards = this.callbacks.onRecordMatchResult?.(this.resultPayload);
    if (rewards) {
      this.resultPayload.rankedRewards = rewards;
    }

    for (const f of this.fighters) {
      if (f.identity.connected) {
        this.callbacks.sendToPlayer(f.playerId, {
          type: 'match_result',
          result: this.resultPayload,
        });
      }
    }
    for (const specId of this.spectators) {
      this.callbacks.sendToPlayer(specId, {
        type: 'match_result',
        result: this.resultPayload,
      });
      this.callbacks.sendToPlayer(specId, {
        type: 'spectate_stopped',
        reason: 'Match finished.',
      });
    }
    this.spectators.clear();
    this.callbacks.onMatchFinished(this.matchId);
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
