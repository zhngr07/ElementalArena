import type { ElementId } from '../core/types';
import type { MultiplayerArenaId } from '../../shared/ArenaConfigs';
import type {
  ClanEmblemId,
  ClanInvitation,
  ClanLeaderboardEntry,
  ClanRecord,
  LeaderboardEntry,
  MatchHistoryRecord,
  PersistentPlayerProfile,
  PlatformKind,
  PlayerReportRecord,
  QueueMode,
  SchoolAnnouncement,
  SchoolTournament,
  SeasonConfig,
} from '../../shared/competitive';
import type { BossId } from '../../shared/bosses';
import type {
  ClientMessage,
  HubPlayerPresence,
  LiveMatchSummary,
  MatchmakingStatus,
  NetInputPayload,
  OnlineConnectionStatus,
  OnlineMatchConfig,
  OnlineMatchResultPayload,
  OnlinePlayerIdentity,
  PrivateRoomState,
  ServerMessage,
} from '../../shared/multiplayerProtocol';

export interface OnlineSessionState {
  connectionStatus: OnlineConnectionStatus;
  connectionError: string | null;
  pingMs: number | null;
  jitterMs: number;
  playerId: string | null;
  accountId: string | null;
  identity: OnlinePlayerIdentity | null;
  profile: PersistentPlayerProfile | null;
  queueStatus: MatchmakingStatus;
  queueMode: QueueMode;
  queueWaitSeconds: number;
  queueSize: number;
  room: PrivateRoomState | null;
  activeMatch: Extract<ServerMessage, { type: 'match_start' }> | null;
  matchResult: OnlineMatchResultPayload | null;
  rematchVotes: string[];
  reconnectNotice: Extract<ServerMessage, { type: 'match_reconnect_notice' }> | null;
  leaderboardGlobal: LeaderboardEntry[];
  leaderboardSchool: LeaderboardEntry[];
  leaderboardSeasonal: LeaderboardEntry[];
  leaderboardClans: ClanLeaderboardEntry[];
  leaderboardSchoolTag: string | null;
  announcements: SchoolAnnouncement[];
  tournaments: SchoolTournament[];
  // Update 1.3 additions
  hubPlayers: HubPlayerPresence[];
  liveMatches: LiveMatchSummary[];
  spectatingMatch: Extract<ServerMessage, { type: 'spectate_started' }> | null;
  myClan: ClanRecord | null;
  clans: ClanRecord[];
  clanInvites: ClanInvitation[];
  clanLeaderboard: ClanLeaderboardEntry[];
  seasonState: {
    season: SeasonConfig;
    seasonXp: number;
    progress: Record<string, number>;
    claimedRewardIds: string[];
  } | null;
  serverMatchHistory: MatchHistoryRecord[];
  activeBossSessionId: string | null;
  lastBossReward: Extract<ServerMessage, { type: 'boss_reward_granted' }> | null;
  actionNotice: string | null;
  serverError: string | null;
}

function isUsableWsUrl(candidate: string): boolean {
  if (!candidate) return false;
  if (/^(ws|wss):\/\/https?:\/\//i.test(candidate)) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return false;
    const isPageHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    if (isPageHttps && parsed.protocol === 'ws:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'http' || host === 'https') return false;
    if (host === 'elemental-arena.ai.studio' || host.endsWith('.example.com')) {
      return false;
    }
    const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
    if (isLoopback && isPageHttps) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function resolveMultiplayerWsUrl(explicitUrl?: string): string {
  const envUrl =
    explicitUrl?.trim() ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_WS_URL
      ? String(import.meta.env.VITE_WS_URL).trim()
      : '');
  if (isUsableWsUrl(envUrl)) {
    // Ensure standalone server URLs like ws://localhost:3001 connect to the /ws upgrade path
    try {
      const parsed = new URL(envUrl);
      if (!parsed.pathname || parsed.pathname === '/') {
        parsed.pathname = '/ws';
        return parsed.toString();
      }
      return envUrl;
    } catch {
      return envUrl;
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function resolveApiBaseUrl(): string {
  const wsUrl = resolveMultiplayerWsUrl();
  try {
    const parsed = new URL(wsUrl);
    const httpProto = parsed.protocol === 'wss:' ? 'https:' : 'http:';
    if (parsed.host !== window.location.host) {
      return `${httpProto}//${parsed.host}`;
    }
  } catch {
    // fallback same-origin
  }
  return '';
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private reconnectToken: string | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 5;
  private lastPongAtMs = 0;
  private prevRttMs: number | null = null;
  private manualDisconnect = false;
  private latestHelloArgs: {
    accountId?: string;
    displayName: string;
    element: ElementId;
    level: number;
    characterSkinId: string | null;
    auraId: string | null;
    abilitySkinId: string | null;
    schoolAffiliation?: string | null;
    platform?: PlatformKind;
  } | null = null;

  private stateListeners = new Set<(state: OnlineSessionState) => void>();
  private messageListeners = new Set<(msg: ServerMessage) => void>();
  private browserListenersAttached = false;
  private readonly handleBrowserOnline = () => {
    if (!this.manualDisconnect && this.latestHelloArgs && (!this.ws || this.ws.readyState === WebSocket.CLOSED)) {
      this.reconnectAttempts = 0;
      this.connect(this.latestHelloArgs);
    }
  };
  private readonly handleBrowserOffline = () => {
    if (!this.manualDisconnect && this.state.connectionStatus === 'connected') {
      this.patchState({ connectionStatus: 'unstable', connectionError: 'Network offline — waiting to reconnect…' });
    }
  };
  private readonly handleVisibilityChange = () => {
    if (typeof document === 'undefined' || document.hidden) return;
    if (!this.manualDisconnect && this.latestHelloArgs && (!this.ws || this.ws.readyState === WebSocket.CLOSED)) {
      this.reconnectAttempts = 0;
      this.connect(this.latestHelloArgs);
    }
  };

  private attachBrowserListeners(): void {
    if (this.browserListenersAttached || typeof window === 'undefined') return;
    this.browserListenersAttached = true;
    window.addEventListener('online', this.handleBrowserOnline);
    window.addEventListener('offline', this.handleBrowserOffline);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  private detachBrowserListeners(): void {
    if (!this.browserListenersAttached || typeof window === 'undefined') return;
    this.browserListenersAttached = false;
    window.removeEventListener('online', this.handleBrowserOnline);
    window.removeEventListener('offline', this.handleBrowserOffline);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  private state: OnlineSessionState = {
    connectionStatus: 'disconnected',
    connectionError: null,
    pingMs: null,
    jitterMs: 0,
    playerId: null,
    accountId: null,
    identity: null,
    profile: null,
    queueStatus: 'idle',
    queueMode: 'casual',
    queueWaitSeconds: 0,
    queueSize: 0,
    room: null,
    activeMatch: null,
    matchResult: null,
    rematchVotes: [],
    reconnectNotice: null,
    leaderboardGlobal: [],
    leaderboardSchool: [],
    leaderboardSeasonal: [],
    leaderboardClans: [],
    leaderboardSchoolTag: null,
    announcements: [],
    tournaments: [],
    hubPlayers: [],
    liveMatches: [],
    spectatingMatch: null,
    myClan: null,
    clans: [],
    clanInvites: [],
    clanLeaderboard: [],
    seasonState: null,
    serverMatchHistory: [],
    activeBossSessionId: null,
    lastBossReward: null,
    actionNotice: null,
    serverError: null,
  };

  getState(): OnlineSessionState {
    return this.state;
  }

  subscribeState(cb: (state: OnlineSessionState) => void): () => void {
    this.stateListeners.add(cb);
    cb(this.state);
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  subscribeMessages(cb: (msg: ServerMessage) => void): () => void {
    this.messageListeners.add(cb);
    return () => {
      this.messageListeners.delete(cb);
    };
  }

  private patchState(partial: Partial<OnlineSessionState>): void {
    this.state = { ...this.state, ...partial };
    for (const cb of this.stateListeners) {
      cb(this.state);
    }
  }

  connect(args: {
    accountId?: string;
    displayName: string;
    element: ElementId;
    level: number;
    characterSkinId: string | null;
    auraId: string | null;
    abilitySkinId: string | null;
    schoolAffiliation?: string | null;
    platform?: PlatformKind;
  }): void {
    this.latestHelloArgs = { ...args };
    this.manualDisconnect = false;
    this.attachBrowserListeners();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({
          type: 'update_profile',
          displayName: args.displayName,
          element: args.element,
          level: args.level,
          characterSkinId: args.characterSkinId,
          auraId: args.auraId,
          abilitySkinId: args.abilitySkinId,
          schoolAffiliation: args.schoolAffiliation,
          platform: args.platform,
        });
      }
      return;
    }

    this.clearTimers();
    this.patchState({
      connectionStatus: this.reconnectToken ? 'reconnecting' : 'connecting',
      connectionError: null,
      serverError: null,
      actionNotice: null,
    });

    const url = resolveMultiplayerWsUrl();
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.patchState({
        connectionStatus: 'disconnected',
        connectionError: `Unable to open connection to ${url}.`,
      });
      return;
    }

    this.ws = socket;
    const connectTimeout = window.setTimeout(() => {
      if (socket.readyState === WebSocket.CONNECTING) {
        try {
          socket.close();
        } catch {
          // ignore
        }
        this.patchState({
          connectionStatus: 'disconnected',
          connectionError: 'Multiplayer server did not respond in time. Please check server availability.',
        });
      }
    }, 6500);

    socket.addEventListener('open', () => {
      window.clearTimeout(connectTimeout);
      if (this.ws !== socket) return;
      this.lastPongAtMs = performance.now();
      const helloArgs = this.latestHelloArgs!;
      this.send({
        type: 'hello',
        accountId: helloArgs.accountId,
        displayName: helloArgs.displayName,
        element: helloArgs.element,
        level: helloArgs.level,
        characterSkinId: helloArgs.characterSkinId,
        auraId: helloArgs.auraId,
        abilitySkinId: helloArgs.abilitySkinId,
        schoolAffiliation: helloArgs.schoolAffiliation,
        platform: helloArgs.platform,
        reconnectToken: this.reconnectToken,
      });

      this.pingTimer = window.setInterval(() => {
        if (this.ws !== socket || socket.readyState !== WebSocket.OPEN) return;
        this.send({ type: 'ping', clientTimeMs: performance.now() });
        const elapsedSincePong = performance.now() - this.lastPongAtMs;
        if (elapsedSincePong > 5500 && this.state.connectionStatus === 'connected') {
          this.patchState({ connectionStatus: 'unstable' });
        }
      }, 2200);
    });

    socket.addEventListener('message', (ev) => {
      if (this.ws !== socket) return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
      for (const cb of this.messageListeners) {
        cb(msg);
      }
    });

    socket.addEventListener('error', () => {
      window.clearTimeout(connectTimeout);
      if (this.ws !== socket) return;
      this.patchState({
        connectionError: 'Unable to reach multiplayer server. Ensure the server is running.',
      });
    });

    socket.addEventListener('close', () => {
      window.clearTimeout(connectTimeout);
      if (this.ws !== socket) return;
      this.ws = null;
      this.clearTimers();

      if (this.manualDisconnect) {
        this.patchState({
          connectionStatus: 'disconnected',
          queueStatus: 'idle',
          room: null,
        });
        return;
      }

      const hadActiveMatch = Boolean(this.state.activeMatch && !this.state.matchResult);
      const canRetry =
        hadActiveMatch &&
        this.reconnectToken &&
        this.latestHelloArgs &&
        this.reconnectAttempts < this.maxReconnectAttempts;

      if (canRetry) {
        this.reconnectAttempts += 1;
        const backoffMs = [1000, 2000, 3500, 5000, 5000][Math.min(this.reconnectAttempts - 1, 4)];
        this.patchState({
          connectionStatus: 'reconnecting',
          connectionError: `Connection interrupted — rejoining match (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`,
          queueStatus: 'idle',
        });
        this.reconnectTimer = window.setTimeout(() => {
          if (!this.manualDisconnect && this.latestHelloArgs) {
            this.connect(this.latestHelloArgs);
          }
        }, backoffMs);
      } else {
        this.patchState({
          connectionStatus: 'disconnected',
          connectionError: hadActiveMatch
            ? 'Unable to rejoin match — connection lost.'
            : 'Disconnected from multiplayer server.',
          queueStatus: 'idle',
        });
      }
    });
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'welcome':
        this.reconnectToken = msg.reconnectToken;
        this.reconnectAttempts = 0;
        this.lastPongAtMs = performance.now();
        this.patchState({
          connectionStatus: 'connected',
          connectionError: null,
          playerId: msg.playerId,
          accountId: msg.accountId ?? msg.profile?.accountId ?? null,
          identity: msg.identity,
          profile: msg.profile ?? null,
          serverError: null,
        });
        this.requestLeaderboard();
        this.requestCommunityState();
        break;

      case 'profile_updated':
        this.patchState({
          identity: msg.identity,
          profile: msg.profile ?? this.state.profile,
          serverError: null,
        });
        break;

      case 'error':
        this.patchState({ serverError: msg.message });
        break;

      case 'action_notice':
        this.patchState({ actionNotice: msg.message, serverError: null });
        break;

      case 'queue_status':
        this.patchState({
          queueStatus: msg.status,
          queueMode: msg.queueMode ?? this.state.queueMode,
          queueWaitSeconds: msg.waitSeconds,
          queueSize: msg.queueSize,
          serverError: null,
        });
        break;

      case 'room_state':
        this.patchState({ room: msg.room, serverError: null });
        break;

      case 'match_start':
        this.patchState({
          activeMatch: msg,
          matchResult: null,
          rematchVotes: [],
          reconnectNotice: null,
          queueStatus: 'ready',
          room: null,
          serverError: null,
        });
        break;

      case 'match_reconnect_notice':
        this.patchState({
          reconnectNotice: msg.status === 'match_resumed' ? null : msg,
        });
        break;

      case 'match_result':
        this.patchState({
          matchResult: msg.result,
          rematchVotes: msg.result.rematchVotes,
          reconnectNotice: null,
        });
        this.requestLeaderboard();
        break;

      case 'rematch_status':
        this.patchState({ rematchVotes: msg.votes });
        break;

      case 'leaderboard_data':
        this.patchState({
          leaderboardGlobal: msg.global,
          leaderboardSchool: msg.school,
          leaderboardSeasonal: msg.seasonal ?? this.state.leaderboardSeasonal,
          leaderboardClans: msg.clans ?? this.state.leaderboardClans,
          leaderboardSchoolTag: msg.schoolTag,
        });
        break;

      case 'community_state':
        this.patchState({
          announcements: msg.announcements,
          tournaments: msg.tournaments,
        });
        break;

      case 'hub_state':
        this.patchState({ hubPlayers: msg.players });
        break;

      case 'live_matches_list':
        this.patchState({ liveMatches: msg.matches });
        break;

      case 'spectate_started':
        this.patchState({ spectatingMatch: msg, serverError: null });
        break;

      case 'spectate_stopped':
        this.patchState({ spectatingMatch: null });
        break;

      case 'clans_state':
        this.patchState({
          myClan: msg.myClan,
          clanInvites: msg.pendingInvites,
          clanLeaderboard: msg.leaderboard,
          clans: msg.clans,
        });
        break;

      case 'season_state':
        this.patchState({
          seasonState: {
            season: msg.season,
            seasonXp: msg.seasonXp,
            progress: msg.progress,
            claimedRewardIds: msg.claimedRewardIds,
          },
        });
        break;

      case 'match_history_data':
        this.patchState({ serverMatchHistory: msg.history });
        break;

      case 'boss_session_started':
        this.patchState({ activeBossSessionId: msg.sessionId, lastBossReward: null });
        break;

      case 'boss_reward_granted':
        this.patchState({ activeBossSessionId: null, lastBossReward: msg });
        break;

      case 'pong': {
        this.lastPongAtMs = performance.now();
        const rtt = Math.max(1, Math.round(performance.now() - msg.clientTimeMs));
        const nextJitter =
          this.prevRttMs !== null
            ? Math.round(this.state.jitterMs + (Math.abs(rtt - this.prevRttMs) - this.state.jitterMs) * 0.25)
            : 0;
        this.prevRttMs = rtt;
        this.patchState({
          pingMs: rtt,
          jitterMs: nextJitter,
          connectionStatus: rtt > 260 ? 'unstable' : 'connected',
        });
        break;
      }
    }
  }

  send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  updateProfile(patch: {
    displayName?: string;
    element?: ElementId;
    level?: number;
    characterSkinId?: string | null;
    auraId?: string | null;
    abilitySkinId?: string | null;
    schoolAffiliation?: string | null;
    platform?: PlatformKind;
  }): void {
    if (this.latestHelloArgs) {
      this.latestHelloArgs = {
        ...this.latestHelloArgs,
        ...patch,
      };
    }
    this.send({ type: 'update_profile', ...patch });
  }

  joinQueue(queueMode: QueueMode = 'casual', arenaId?: MultiplayerArenaId): void {
    this.patchState({ serverError: null, queueMode });
    this.send({ type: 'queue_join', queueMode, arenaId });
  }

  leaveQueue(): void {
    this.send({ type: 'queue_leave' });
  }

  createPrivateRoom(config: OnlineMatchConfig): void {
    this.patchState({ serverError: null });
    this.send({ type: 'room_create', config });
  }

  joinPrivateRoom(roomCode: string): void {
    this.patchState({ serverError: null });
    this.send({ type: 'room_join', roomCode });
  }

  leavePrivateRoom(): void {
    this.send({ type: 'room_leave' });
  }

  updateRoomConfig(config: OnlineMatchConfig): void {
    this.send({ type: 'room_update_config', config });
  }

  setRoomReady(ready: boolean): void {
    this.send({ type: 'room_set_ready', ready });
  }

  startPrivateMatch(): void {
    this.patchState({ serverError: null });
    this.send({ type: 'room_start' });
  }

  sendMatchInput(input: NetInputPayload): void {
    this.send({ type: 'match_input', input });
  }

  leaveActiveMatch(): void {
    this.send({ type: 'match_leave' });
    this.clearMatchState();
  }

  voteRematch(): void {
    this.send({ type: 'rematch_vote' });
  }

  requestLeaderboard(schoolTag?: string | null): void {
    this.send({ type: 'request_leaderboard', schoolTag });
  }

  requestCommunityState(): void {
    this.send({ type: 'request_community_state' });
  }

  reportPlayer(args: {
    reportedAccountId: string;
    reportedDisplayName: string;
    reason: PlayerReportRecord['reason'];
    details: string;
  }): void {
    this.send({ type: 'report_player', ...args });
  }

  blockPlayer(blockedAccountId: string): void {
    this.send({ type: 'block_player', blockedAccountId });
  }

  addFriend(friendAccountId: string): void {
    this.send({ type: 'add_friend', friendAccountId });
  }

  createTournament(args: {
    name: string;
    schoolTag: string;
    arenaId: MultiplayerArenaId;
    maxParticipants: 4 | 8;
  }): void {
    this.send({ type: 'create_tournament', ...args });
  }

  joinTournament(tournamentId: string): void {
    this.send({ type: 'join_tournament', tournamentId });
  }

  startTournament(tournamentId: string): void {
    this.send({ type: 'start_tournament', tournamentId });
  }

  createAnnouncement(args: {
    title: string;
    body: string;
    category: SchoolAnnouncement['category'];
    schoolTag: string;
  }): void {
    this.send({ type: 'create_announcement', ...args });
  }

  launchTournamentMatch(tournamentId: string, slotId: string): void {
    this.patchState({ serverError: null });
    this.send({ type: 'tournament_launch_match', tournamentId, slotId });
  }

  updateCosmetics(patch: {
    selectedTitleId?: string;
    selectedFrameId?: string;
    selectedPoseId?: string;
    selectedEmoteId?: string;
    selectedColorVariantId?: string;
  }): void {
    this.send({ type: 'update_cosmetics', ...patch });
  }

  hubJoin(): void {
    this.send({ type: 'hub_join' });
  }

  hubLeave(): void {
    this.send({ type: 'hub_leave' });
  }

  hubMove(x: number, z: number, yaw: number, moving: boolean): void {
    this.send({ type: 'hub_move', x, z, yaw, moving });
  }

  hubEmote(emoteId: string): void {
    this.send({ type: 'hub_emote', emoteId });
  }

  requestLiveMatches(): void {
    this.send({ type: 'spectate_list' });
  }

  spectateJoin(matchId: string): void {
    this.patchState({ serverError: null });
    this.send({ type: 'spectate_join', matchId });
  }

  spectateLeave(): void {
    this.send({ type: 'spectate_leave' });
    this.patchState({ spectatingMatch: null });
  }

  requestClansState(): void {
    this.send({ type: 'request_clans_state' });
  }

  createClan(args: { name: string; tag: string; emblemId: ClanEmblemId; description: string }): void {
    this.patchState({ serverError: null });
    this.send({ type: 'clan_create', ...args });
  }

  inviteToClan(inviteeAccountId: string): void {
    this.send({ type: 'clan_invite', inviteeAccountId });
  }

  respondClanInvite(inviteId: string, accept: boolean): void {
    this.send({ type: 'clan_respond_invite', inviteId, accept });
  }

  leaveClan(): void {
    this.send({ type: 'clan_leave' });
  }

  kickClanMember(memberAccountId: string): void {
    this.send({ type: 'clan_kick', memberAccountId });
  }

  requestSeasonState(): void {
    this.send({ type: 'request_season_state' });
  }

  claimSeasonReward(rewardId: string): void {
    this.send({ type: 'claim_season_reward', rewardId });
  }

  requestMatchHistory(): void {
    this.send({ type: 'request_match_history' });
  }

  startBossSession(bossId: BossId): void {
    this.patchState({ activeBossSessionId: null, lastBossReward: null });
    this.send({ type: 'boss_session_start', bossId });
  }

  completeBossSession(args: {
    sessionId: string;
    bossId: BossId;
    victory: boolean;
    durationSeconds: number;
    damageDealt: number;
  }): void {
    this.send({ type: 'boss_session_complete', ...args });
  }

  clearMatchState(): void {
    this.patchState({
      activeMatch: null,
      matchResult: null,
      rematchVotes: [],
      reconnectNotice: null,
      queueStatus: 'idle',
    });
  }

  clearServerError(): void {
    this.patchState({ serverError: null, connectionError: null, actionNotice: null });
  }

  private clearTimers(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  disconnect(): void {
    this.manualDisconnect = true;
    this.detachBrowserListeners();
    this.clearTimers();
    this.reconnectToken = null;
    this.reconnectAttempts = 0;
    this.prevRttMs = null;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.patchState({
      connectionStatus: 'disconnected',
      pingMs: null,
      jitterMs: 0,
      playerId: null,
      identity: null,
      queueStatus: 'idle',
      room: null,
      activeMatch: null,
      matchResult: null,
      rematchVotes: [],
      reconnectNotice: null,
    });
  }
}
