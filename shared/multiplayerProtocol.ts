import type {
  AbilityId,
  AbilitySlot,
  ElementId,
  FighterActionState,
  HitReactionType,
} from '../src/core/types.ts';
import type { MultiplayerArenaId } from './ArenaConfigs.ts';

export type OnlineConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'unstable'
  | 'reconnecting';

export type MatchmakingStatus =
  | 'idle'
  | 'queued'
  | 'match_found'
  | 'connecting'
  | 'ready';

export interface OnlinePlayerIdentity {
  playerId: string;
  displayName: string;
  element: ElementId;
  characterSkinId: string | null;
  auraId: string | null;
  abilitySkinId: string | null;
  level: number;
  connected: boolean;
}

export interface OnlineMatchConfig {
  arenaId: MultiplayerArenaId;
  durationSeconds: number;
}

export interface PrivateRoomMember extends OnlinePlayerIdentity {
  isHost: boolean;
  isReady: boolean;
}

export interface PrivateRoomState {
  roomCode: string;
  hostId: string;
  config: OnlineMatchConfig;
  status: 'lobby' | 'starting' | 'in_match';
  createdAt: number;
  expiresAt: number;
  players: PrivateRoomMember[];
}

export interface NetInputPayload {
  seq: number;
  moveX: number;
  moveZ: number;
  walkHeld: boolean;
  sprintHeld: boolean;
  blockHeld: boolean;
  jumpPressed: boolean;
  dodgePressed: boolean;
  lightAttackPressed: boolean;
  heavyAttackPressed: boolean;
  abilitySlot: AbilitySlot | null;
  aimYaw: number;
  facingYaw: number;
}

export interface NetworkFighterSync {
  playerId: string;
  slotIndex: 0 | 1;
  displayName: string;
  element: ElementId;
  characterSkinId: string | null;
  auraId: string | null;
  abilitySkinId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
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
  perfectGuardActive: boolean;
  counterWindowActive: boolean;
  castingSlot: AbilitySlot | null;
  castingAbilityId: AbilityId | null;
  castingProgress: number;
  comboStage: number;
  comboHits: number;
  comboRouteLabel: string | null;
  cooldowns: {
    attack: number;
    dodge: number;
    abilities: Record<AbilitySlot, number>;
  };
}

export interface NetworkPropSync {
  id: string;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

export interface NetworkAbilityVisualSync {
  instanceId: number;
  ownerId: string;
  element: ElementId;
  abilityId: AbilityId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  life: number;
  maxLife: number;
  tintHex?: string;
  secondaryTintHex?: string;
}

export interface NetworkZoneVisualSync {
  id: number;
  element: ElementId;
  markKind: string;
  x: number;
  z: number;
  yaw: number;
  radius: number;
  life: number;
  maxLife: number;
  isInteractionZone?: boolean;
  interactionType?: string;
}

export type NetworkCombatEvent =
  | {
      kind: 'damage';
      attackerId: string;
      targetId: string;
      element: ElementId;
      amount: number;
      blocked: boolean;
      perfectBlock: boolean;
      dodged: boolean;
      perfectDodge: boolean;
      guardBroken: boolean;
      isCounter: boolean;
      isHeavy: boolean;
      isFinisher: boolean;
      finisherLabel?: string;
      hitReaction?: HitReactionType;
      x: number;
      y: number;
      z: number;
    }
  | {
      kind: 'ability_cast';
      fighterId: string;
      slot: AbilitySlot;
      abilityId: AbilityId;
      element: ElementId;
      aimYaw: number;
    }
  | {
      kind: 'ability_interrupted';
      fighterId: string;
    }
  | {
      kind: 'interaction';
      label: string;
      primaryElement: ElementId;
      secondaryElement: ElementId;
      interactionType: string;
      x: number;
      z: number;
    }
  | {
      kind: 'prop_destroyed';
      propId: string;
      destroyerId?: string;
      x: number;
      z: number;
      elementAffinity?: ElementId;
    }
  | {
      kind: 'blocked_projectile';
      x: number;
      y: number;
      z: number;
      element: ElementId;
    }
  | {
      kind: 'shattered_prison';
      x: number;
      y: number;
      z: number;
    }
  | {
      kind: 'action_cue';
      fighterId: string;
      cue: 'jump' | 'dodge' | 'light_attack' | 'heavy_attack';
    };

export interface NetworkMatchSnapshot {
  matchId: string;
  tick: number;
  serverTimeMs: number;
  phase: 'countdown' | 'active' | 'paused_reconnect' | 'finished';
  countdownRemaining: number;
  timeRemaining: number;
  matchElapsed: number;
  reconnectGraceRemaining: number;
  disconnectedPlayerId: string | null;
  lastProcessedSeqByPlayer: Record<string, number>;
  fighters: [NetworkFighterSync, NetworkFighterSync];
  props: NetworkPropSync[];
  activeInstances: NetworkAbilityVisualSync[];
  zones: NetworkZoneVisualSync[];
  events: NetworkCombatEvent[];
}

export interface OnlineFighterMatchSummary {
  playerId: string;
  displayName: string;
  element: ElementId;
  hpRemaining: number;
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  blocksSucceeded: number;
  dodgesSucceeded: number;
  perfectBlocks: number;
  perfectDodges: number;
  countersLanded: number;
  abilitiesCast: number;
  maxCombo: number;
}

export interface OnlineMatchResultPayload {
  matchId: string;
  arenaId: MultiplayerArenaId;
  durationSeconds: number;
  winnerId: string | null;
  loserId: string | null;
  reason: 'ko' | 'timeout' | 'forfeit' | 'disconnect_timeout';
  rematchVotes: string[];
  players: [OnlineFighterMatchSummary, OnlineFighterMatchSummary];
}

export interface LocalOnlineMatchHistoryEntry {
  matchId: string;
  playedAt: string;
  arenaId: MultiplayerArenaId;
  localPlayerName: string;
  opponentName: string;
  localElement: ElementId;
  opponentElement: ElementId;
  won: boolean;
  reason: OnlineMatchResultPayload['reason'];
  durationSeconds: number;
  damageDealt: number;
  damageTaken: number;
}

export type ClientMessage =
  | {
      type: 'hello';
      displayName: string;
      element: ElementId;
      level?: number;
      characterSkinId?: string | null;
      auraId?: string | null;
      abilitySkinId?: string | null;
      reconnectToken?: string | null;
    }
  | {
      type: 'update_profile';
      displayName?: string;
      element?: ElementId;
      level?: number;
      characterSkinId?: string | null;
      auraId?: string | null;
      abilitySkinId?: string | null;
    }
  | { type: 'queue_join' }
  | { type: 'queue_leave' }
  | { type: 'room_create'; config: OnlineMatchConfig }
  | { type: 'room_join'; roomCode: string }
  | { type: 'room_leave' }
  | { type: 'room_update_config'; config: OnlineMatchConfig }
  | { type: 'room_set_ready'; ready: boolean }
  | { type: 'room_start' }
  | { type: 'match_input'; input: NetInputPayload }
  | { type: 'match_leave' }
  | { type: 'rematch_vote' }
  | { type: 'ping'; clientTimeMs: number };

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      reconnectToken: string;
      identity: OnlinePlayerIdentity;
      serverTimeMs: number;
    }
  | { type: 'profile_updated'; identity: OnlinePlayerIdentity }
  | { type: 'error'; code: string; message: string }
  | {
      type: 'queue_status';
      status: MatchmakingStatus;
      waitSeconds: number;
      queueSize: number;
      matchId?: string;
    }
  | { type: 'room_state'; room: PrivateRoomState | null }
  | {
      type: 'match_start';
      matchId: string;
      arenaId: MultiplayerArenaId;
      config: OnlineMatchConfig;
      yourSlot: 0 | 1;
      fighters: [OnlinePlayerIdentity, OnlinePlayerIdentity];
      countdownSeconds: number;
    }
  | { type: 'match_snapshot'; snapshot: NetworkMatchSnapshot }
  | {
      type: 'match_reconnect_notice';
      status: 'opponent_disconnected' | 'opponent_reconnected' | 'match_resumed';
      playerId: string;
      graceSeconds: number;
    }
  | { type: 'match_result'; result: OnlineMatchResultPayload }
  | { type: 'rematch_status'; votes: string[]; starting: boolean }
  | { type: 'pong'; clientTimeMs: number; serverTimeMs: number };
