import type {
  AbilityId,
  AbilitySlot,
  ElementId,
  FighterActionState,
  HitReactionType,
} from '../src/core/types.ts';
import type { MultiplayerArenaId } from './ArenaConfigs.ts';
import type {
  LeaderboardEntry,
  PersistentPlayerProfile,
  PlatformKind,
  PlayerReportRecord,
  QueueMode,
  SchoolAnnouncement,
  SchoolTournament,
} from './competitive.ts';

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
  accountId?: string;
  displayName: string;
  element: ElementId;
  characterSkinId: string | null;
  auraId: string | null;
  abilitySkinId: string | null;
  level: number;
  connected: boolean;
  schoolAffiliation?: string | null;
  platform?: PlatformKind;
  mmr?: number;
  rankTierLabel?: string;
}

export interface OnlineMatchConfig {
  arenaId: MultiplayerArenaId;
  durationSeconds: number;
  queueMode?: QueueMode | 'private';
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
  trapPressed?: boolean;
  decoyPressed?: boolean;
  awakeningPressed?: boolean;
  ultimatePressed?: boolean;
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
  // Combat Evolution 1.2 sync
  awakeningMeter?: number;
  awakenedActive?: boolean;
  awakenedRemaining?: number;
  ultimateMeter?: number;
  ultimatePhase?: 'none' | 'startup' | 'active' | 'recovery';
  trapCooldown?: number;
  decoyCooldown?: number;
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

export interface NetworkTrapVisualSync {
  id: number;
  ownerId: string;
  element: ElementId;
  kind: string;
  x: number;
  z: number;
  radius: number;
  armed: boolean;
  life: number;
  maxLife: number;
}

export interface NetworkDecoyVisualSync {
  id: number;
  ownerId: string;
  element: ElementId;
  x: number;
  z: number;
  yaw: number;
  life: number;
  maxLife: number;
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
    }
  | {
      kind: 'trap_placed';
      trapId: number;
      ownerId: string;
      element: ElementId;
      x: number;
      z: number;
    }
  | {
      kind: 'trap_triggered';
      trapId: number;
      ownerId: string;
      victimId: string;
      element: ElementId;
      x: number;
      z: number;
      damage: number;
    }
  | {
      kind: 'decoy_spawned';
      decoyId: number;
      ownerId: string;
      element: ElementId;
      x: number;
      z: number;
    }
  | {
      kind: 'awakening_started';
      fighterId: string;
      element: ElementId;
      name: string;
    }
  | {
      kind: 'awakening_ended';
      fighterId: string;
      element: ElementId;
    }
  | {
      kind: 'ultimate_started';
      fighterId: string;
      element: ElementId;
      ultimateId: string;
      name: string;
      x: number;
      z: number;
    }
  | {
      kind: 'ultimate_active';
      fighterId: string;
      element: ElementId;
      ultimateId: string;
      x: number;
      z: number;
      radius: number;
    }
  | {
      kind: 'ultimate_hit';
      attackerId: string;
      targetId: string;
      element: ElementId;
      damage: number;
      x: number;
      y: number;
      z: number;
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
  traps?: NetworkTrapVisualSync[];
  decoys?: NetworkDecoyVisualSync[];
  events: NetworkCombatEvent[];
}

export interface OnlineFighterMatchSummary {
  playerId: string;
  accountId?: string;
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

export interface RankedMatchRewardDTO {
  accountId: string;
  mmrBefore: number;
  mmrAfter: number;
  mmrDelta: number;
  tierLabel: string;
  xpEarned: number;
  newLevel: number;
  newlyUnlockedAchievements: string[];
}

export interface OnlineMatchResultPayload {
  matchId: string;
  arenaId: MultiplayerArenaId;
  queueMode?: QueueMode | 'private';
  durationSeconds: number;
  winnerId: string | null;
  loserId: string | null;
  reason: 'ko' | 'timeout' | 'forfeit' | 'disconnect_timeout';
  rematchVotes: string[];
  players: [OnlineFighterMatchSummary, OnlineFighterMatchSummary];
  rankedRewards?: Record<string, RankedMatchRewardDTO>;
}

export interface LocalOnlineMatchHistoryEntry {
  matchId: string;
  playedAt: string;
  arenaId: MultiplayerArenaId;
  queueMode?: QueueMode | 'private';
  localPlayerName: string;
  opponentName: string;
  localElement: ElementId;
  opponentElement: ElementId;
  won: boolean;
  reason: OnlineMatchResultPayload['reason'];
  durationSeconds: number;
  damageDealt: number;
  damageTaken: number;
  mmrDelta?: number;
}

export type ClientMessage =
  | {
      type: 'hello';
      accountId?: string;
      displayName: string;
      element: ElementId;
      level?: number;
      characterSkinId?: string | null;
      auraId?: string | null;
      abilitySkinId?: string | null;
      schoolAffiliation?: string | null;
      platform?: PlatformKind;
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
      schoolAffiliation?: string | null;
      platform?: PlatformKind;
    }
  | { type: 'queue_join'; queueMode?: QueueMode; arenaId?: MultiplayerArenaId }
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
  | { type: 'ping'; clientTimeMs: number }
  | { type: 'request_leaderboard'; schoolTag?: string | null }
  | { type: 'request_community_state' }
  | {
      type: 'report_player';
      reportedAccountId: string;
      reportedDisplayName: string;
      reason: PlayerReportRecord['reason'];
      details: string;
    }
  | { type: 'block_player'; blockedAccountId: string }
  | { type: 'add_friend'; friendAccountId: string }
  | {
      type: 'create_tournament';
      name: string;
      schoolTag: string;
      arenaId: MultiplayerArenaId;
      maxParticipants: 4 | 8;
    }
  | { type: 'join_tournament'; tournamentId: string }
  | { type: 'start_tournament'; tournamentId: string }
  | {
      type: 'create_announcement';
      title: string;
      body: string;
      category: SchoolAnnouncement['category'];
      schoolTag: string;
    };

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      accountId?: string;
      reconnectToken: string;
      identity: OnlinePlayerIdentity;
      profile?: PersistentPlayerProfile;
      serverTimeMs: number;
    }
  | { type: 'profile_updated'; identity: OnlinePlayerIdentity; profile?: PersistentPlayerProfile }
  | { type: 'error'; code: string; message: string }
  | {
      type: 'queue_status';
      status: MatchmakingStatus;
      queueMode?: QueueMode;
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
  | { type: 'pong'; clientTimeMs: number; serverTimeMs: number }
  | { type: 'leaderboard_data'; global: LeaderboardEntry[]; school: LeaderboardEntry[]; schoolTag: string | null }
  | { type: 'community_state'; announcements: SchoolAnnouncement[]; tournaments: SchoolTournament[] }
  | { type: 'action_notice'; message: string };
