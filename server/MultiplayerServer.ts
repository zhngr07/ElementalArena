import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import type { Express } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { MULTIPLAYER_ARENA_ORDER, type MultiplayerArenaId } from '../shared/ArenaConfigs.ts';
import { BOSS_REGISTRY, getBossPublicList, type BossId } from '../shared/bosses.ts';
import {
  CLAN_EMBLEMS,
  SEASON_CONFIG,
  SEASONAL_CHALLENGES,
  SEASON_REWARDS,
  findBestRankedPair,
  getAccountLevelFromXp,
  getRankForMmr,
  type ClanEmblemId,
  type QueueMode,
} from '../shared/competitive.ts';
import type {
  ClientMessage,
  HubPlayerPresence,
  LiveMatchSummary,
  OnlineMatchConfig,
  OnlinePlayerIdentity,
  PrivateRoomState,
  ServerMessage,
} from '../shared/multiplayerProtocol.ts';
import { CompetitiveDataStore } from './DataStore.ts';
import { MultiplayerMatch } from './MultiplayerMatch.ts';
import {
  clampFinite,
  sanitizeDisplayName,
  validateAccountId,
  validateArenaId,
  validateCosmeticId,
  validateDisplayName,
  validateElement,
  validatePlatform,
  validateQueueMode,
  validateSchoolAffiliation,
} from './NameValidator.ts';

interface ConnectedClientSession {
  socket: WebSocket;
  playerId: string;
  accountId: string;
  reconnectToken: string;
  identity: OnlinePlayerIdentity;
  roomCode: string | null;
  matchId: string | null;
  spectatingMatchId: string | null;
  inHub: boolean;
  hubX: number;
  hubZ: number;
  hubYaw: number;
  hubMoving: boolean;
  hubLastEmoteId: string | null;
  hubLastEmoteAtMs: number;
  inQueue: boolean;
  queueMode: QueueMode;
  preferredArenaId: MultiplayerArenaId | null;
  queuedAtMs: number;
  msgWindowStartMs: number;
  msgCountInWindow: number;
  lastActionCooldowns: Record<string, number>;
}

interface ActiveBossSession {
  sessionId: string;
  accountId: string;
  bossId: BossId;
  startedAtMs: number;
}

interface ServerPrivateRoom {
  roomCode: string;
  hostId: string;
  config: OnlineMatchConfig;
  status: 'lobby' | 'starting' | 'in_match';
  createdAt: number;
  expiresAt: number;
  members: Array<{
    playerId: string;
    isHost: boolean;
    isReady: boolean;
  }>;
}

const ROOM_EXPIRATION_MS = 15 * 60 * 1000;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_MESSAGES_PER_SEC = 90;
const HUB_RADIUS = 16;

export class MultiplayerServer {
  private wss: WebSocketServer;
  readonly dataStore: CompetitiveDataStore;
  private clientsByPlayerId = new Map<string, ConnectedClientSession>();
  private queues: Record<QueueMode, string[]> = { casual: [], ranked: [] };
  private rooms = new Map<string, ServerPrivateRoom>();
  private matches = new Map<string, MultiplayerMatch>();
  private reconnectTokenToMatchId = new Map<string, { matchId: string; playerId: string }>();
  private bossSessions = new Map<string, ActiveBossSession>();
  private maintenanceTimer: ReturnType<typeof setInterval>;
  private startedAtMs = Date.now();
  private httpServer: HttpServer;
  private upgradeHandler: (
    req: import('node:http').IncomingMessage,
    socket: import('node:stream').Duplex,
    head: Buffer,
  ) => void;

  constructor(httpServer: HttpServer, options?: { persistStore?: boolean; storePath?: string }) {
    this.httpServer = httpServer;
    this.dataStore = new CompetitiveDataStore({
      persistEnabled: options?.persistStore ?? true,
      filePath: options?.storePath,
    });
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
    this.wss.on('connection', (ws) => this.handleConnection(ws));

    this.upgradeHandler = (req, socket, head) => {
      const reqPath = (req.url || '').split('?')[0];
      if (reqPath !== '/ws') return;
      this.wss.handleUpgrade(req, socket, head, (ws) => {
        this.wss.emit('connection', ws, req);
      });
    };
    this.httpServer.on('upgrade', this.upgradeHandler);

    this.maintenanceTimer = setInterval(() => {
      this.cleanupExpiredRooms();
      this.cleanupExpiredBossSessions();
      this.tryPairMatchmaking('ranked');
      this.broadcastQueueStatus();
    }, 1000);
    this.maintenanceTimer.unref?.();
  }

  attachRestRoutes(app: Express): void {
    app.get('/api/leaderboard', (req, res) => {
      const schoolTag =
        typeof req.query.school === 'string' ? req.query.school.trim().slice(0, 32) : null;
      const global = this.dataStore.getLeaderboard({ limit: 50 });
      const school = schoolTag ? this.dataStore.getLeaderboard({ schoolTag, limit: 50 }) : [];
      const seasonal = this.dataStore.getLeaderboard({ seasonalOnly: true, limit: 50 });
      const clans = this.dataStore.getClanLeaderboard();
      res.json({ global, school, seasonal, clans, schoolTag });
    });

    app.get('/api/leaderboards/seasonal', (_req, res) => {
      res.json({
        season: SEASON_CONFIG,
        entries: this.dataStore.getLeaderboard({ seasonalOnly: true, limit: 50 }),
      });
    });

    app.get('/api/season', (_req, res) => {
      res.json({
        season: SEASON_CONFIG,
        challenges: SEASONAL_CHALLENGES,
        rewards: SEASON_REWARDS,
      });
    });

    app.get('/api/clans', (_req, res) => {
      res.json({
        clans: this.dataStore.getClans(),
        leaderboard: this.dataStore.getClanLeaderboard(),
      });
    });

    app.get('/api/bosses', (_req, res) => {
      res.json({ bosses: getBossPublicList() });
    });

    app.get('/api/matches/live', (_req, res) => {
      res.json({ matches: this.getLiveMatchSummaries() });
    });

    app.get('/api/announcements', (_req, res) => {
      res.json({ announcements: this.dataStore.getAnnouncements() });
    });

    app.get('/api/tournaments', (_req, res) => {
      res.json({ tournaments: this.dataStore.getTournaments() });
    });

    app.get('/api/profile/:accountId', (req, res) => {
      const accId = validateAccountId(req.params.accountId);
      if (!accId) {
        res.status(400).json({ error: 'Invalid account identifier.' });
        return;
      }
      // Public endpoint strictly returns sanitized PublicProfileDTO (no private friend/block lists)
      const profile = this.dataStore.getPublicProfile(accId);
      if (!profile) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      const history = this.dataStore.getMatchHistoryForAccount(accId, 20);
      res.json({ profile, history });
    });
  }

  getStats() {
    let hubPlayersCount = 0;
    for (const s of this.clientsByPlayerId.values()) {
      if (s.inHub) hubPlayersCount += 1;
    }
    return {
      status: 'ok',
      uptimeSeconds: Math.round((Date.now() - this.startedAtMs) / 1000),
      connectedPlayers: this.clientsByPlayerId.size,
      hubPlayers: hubPlayersCount,
      queueLength: this.queues.casual.length + this.queues.ranked.length,
      rankedQueueLength: this.queues.ranked.length,
      casualQueueLength: this.queues.casual.length,
      activeRooms: this.rooms.size,
      activeMatches: this.matches.size,
      clansCount: this.dataStore.getClans().length,
      tournamentsCount: this.dataStore.getTournaments().length,
      announcementsCount: this.dataStore.getAnnouncements().length,
      reportsCount: this.dataStore.getReportCount(),
      schemaVersion: this.dataStore.getSchemaVersion(),
    };
  }

  private getLiveMatchSummaries(): LiveMatchSummary[] {
    const out: LiveMatchSummary[] = [];
    for (const match of this.matches.values()) {
      if (!match.isFinished()) {
        out.push(match.getLiveSummary());
      }
    }
    return out;
  }

  private checkActionCooldown(session: ConnectedClientSession, action: string, cooldownMs: number): boolean {
    const now = Date.now();
    const last = session.lastActionCooldowns[action] ?? 0;
    if (now - last < cooldownMs) return false;
    session.lastActionCooldowns[action] = now;
    return true;
  }

  private syncSessionIdentityFromProfile(session: ConnectedClientSession): void {
    const profile = this.dataStore.getProfile(session.accountId);
    if (!profile) return;
    session.identity.accountId = profile.accountId;
    session.identity.mmr = profile.mmr;
    session.identity.rankTierLabel = getRankForMmr(profile.mmr).label;
    // Server-authoritative account level strictly derived from XP
    session.identity.level = getAccountLevelFromXp(profile.accountXp).level;
  }

  private handleConnection(ws: WebSocket): void {
    const playerId = `ply_${crypto.randomUUID().slice(0, 12)}`;
    const reconnectToken = crypto.randomBytes(20).toString('hex');

    const session: ConnectedClientSession = {
      socket: ws,
      playerId,
      accountId: `acc_${playerId.slice(4)}`,
      reconnectToken,
      identity: {
        playerId,
        accountId: `acc_${playerId.slice(4)}`,
        displayName: `Duelist_${playerId.slice(-4).toUpperCase()}`,
        element: 'fire',
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
        level: 1,
        connected: true,
        schoolAffiliation: null,
        platform: 'desktop',
        mmr: 1000,
        rankTierLabel: 'Silver',
      },
      roomCode: null,
      matchId: null,
      spectatingMatchId: null,
      inHub: false,
      hubX: 0,
      hubZ: 4,
      hubYaw: 0,
      hubMoving: false,
      hubLastEmoteId: null,
      hubLastEmoteAtMs: 0,
      inQueue: false,
      queueMode: 'casual',
      preferredArenaId: null,
      queuedAtMs: 0,
      msgWindowStartMs: Date.now(),
      msgCountInWindow: 0,
      lastActionCooldowns: {},
    };

    this.clientsByPlayerId.set(playerId, session);

    ws.on('message', (data) => {
      if (!this.checkRateLimit(session)) {
        this.send(ws, {
          type: 'error',
          code: 'RATE_LIMITED',
          message: 'Too many requests sent to the arena server.',
        });
        return;
      }

      let msg: ClientMessage;
      try {
        msg = JSON.parse(data.toString()) as ClientMessage;
      } catch {
        this.send(ws, {
          type: 'error',
          code: 'INVALID_JSON',
          message: 'Malformed message payload.',
        });
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        this.send(ws, {
          type: 'error',
          code: 'INVALID_MESSAGE',
          message: 'Unknown message format.',
        });
        return;
      }

      this.handleMessage(session, msg);
    });

    ws.on('close', () => {
      this.handleDisconnect(session);
    });

    ws.on('error', () => {
      this.handleDisconnect(session);
    });
  }

  private checkRateLimit(session: ConnectedClientSession): boolean {
    const now = Date.now();
    if (now - session.msgWindowStartMs >= 1000) {
      session.msgWindowStartMs = now;
      session.msgCountInWindow = 1;
      return true;
    }
    session.msgCountInWindow += 1;
    return session.msgCountInWindow <= MAX_MESSAGES_PER_SEC;
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private sendToPlayer = (playerId: string, payload: unknown): void => {
    const session = this.clientsByPlayerId.get(playerId);
    if (session && session.socket.readyState === WebSocket.OPEN) {
      session.socket.send(JSON.stringify(payload));
    }
  };

  private buildHubPlayersList(): HubPlayerPresence[] {
    const list: HubPlayerPresence[] = [];
    for (const s of this.clientsByPlayerId.values()) {
      if (!s.inHub || s.socket.readyState !== WebSocket.OPEN) continue;
      const profile = this.dataStore.getProfile(s.accountId);
      list.push({
        playerId: s.playerId,
        accountId: s.accountId,
        displayName: s.identity.displayName,
        element: s.identity.element,
        level: profile ? getAccountLevelFromXp(profile.accountXp).level : s.identity.level,
        mmr: profile?.mmr ?? s.identity.mmr ?? 1000,
        rankTierLabel: profile ? getRankForMmr(profile.mmr).label : s.identity.rankTierLabel ?? 'Silver',
        clanTag: profile?.clanTag ?? null,
        selectedTitleId: profile?.selectedTitleId ?? 'title_initiate',
        selectedFrameId: profile?.selectedFrameId ?? 'frame_default',
        selectedColorVariantId: profile?.selectedColorVariantId ?? 'var_default',
        x: Number(s.hubX.toFixed(2)),
        z: Number(s.hubZ.toFixed(2)),
        yaw: Number(s.hubYaw.toFixed(3)),
        moving: s.hubMoving,
        lastEmoteId: s.hubLastEmoteId,
        lastEmoteAtMs: s.hubLastEmoteAtMs,
      });
    }
    return list;
  }

  private broadcastHubState(): void {
    const players = this.buildHubPlayersList();
    for (const s of this.clientsByPlayerId.values()) {
      if (s.inHub && s.socket.readyState === WebSocket.OPEN) {
        this.send(s.socket, { type: 'hub_state', players });
      }
    }
  }

  private sendClansState(session: ConnectedClientSession): void {
    this.send(session.socket, {
      type: 'clans_state',
      myClan: this.dataStore.getClanForAccount(session.accountId),
      pendingInvites: this.dataStore.getPendingInvitesForAccount(session.accountId),
      leaderboard: this.dataStore.getClanLeaderboard(),
      clans: this.dataStore.getClans(),
    });
  }

  private sendSeasonState(session: ConnectedClientSession): void {
    const s = this.dataStore.getSeasonStateForAccount(session.accountId);
    this.send(session.socket, {
      type: 'season_state',
      ...s,
    });
  }

  private handleMessage(session: ConnectedClientSession, msg: ClientMessage): void {
    switch (msg.type) {
      case 'ping': {
        const clientTimeMs = clampFinite(msg.clientTimeMs, 0, Number.MAX_SAFE_INTEGER, Date.now());
        this.send(session.socket, {
          type: 'pong',
          clientTimeMs,
          serverTimeMs: Date.now(),
        });
        return;
      }

      case 'hello': {
        // Attempt seamless match reconnection if a valid server-issued reconnectToken is presented
        if (typeof msg.reconnectToken === 'string' && msg.reconnectToken.length > 10) {
          const entry = this.reconnectTokenToMatchId.get(msg.reconnectToken);
          const activeMatch = entry ? this.matches.get(entry.matchId) : undefined;
          if (entry && activeMatch && !activeMatch.isFinished()) {
            const existingRuntime = activeMatch.findPlayerByReconnectToken(msg.reconnectToken);
            if (existingRuntime) {
              this.clientsByPlayerId.delete(session.playerId);
              session.playerId = entry.playerId;
              session.reconnectToken = msg.reconnectToken;
              session.matchId = entry.matchId;
              // Preserve original server-validated accountId, mmr, rank tier & server-derived level
              session.accountId = existingRuntime.identity.accountId ?? session.accountId;
              session.identity = {
                ...existingRuntime.identity,
                displayName: sanitizeDisplayName(msg.displayName, existingRuntime.identity.displayName),
                element: validateElement(msg.element, existingRuntime.identity.element),
                characterSkinId: validateCosmeticId(msg.characterSkinId),
                auraId: validateCosmeticId(msg.auraId),
                abilitySkinId: validateCosmeticId(msg.abilitySkinId),
                connected: true,
              };
              this.syncSessionIdentityFromProfile(session);
              this.clientsByPlayerId.set(session.playerId, session);
              const prof = this.dataStore.getProfile(session.accountId) ?? undefined;
              this.send(session.socket, {
                type: 'welcome',
                playerId: session.playerId,
                accountId: session.accountId,
                reconnectToken: session.reconnectToken,
                identity: session.identity,
                profile: prof,
                serverTimeMs: Date.now(),
              });
              activeMatch.handleReconnect(session.playerId);
              return;
            }
          }
        }

        const nameCheck = validateDisplayName(msg.displayName);
        session.identity.displayName = nameCheck.ok
          ? nameCheck.name
          : sanitizeDisplayName(msg.displayName, session.identity.displayName);
        session.identity.element = validateElement(msg.element, 'fire');
        session.identity.characterSkinId = validateCosmeticId(msg.characterSkinId);
        session.identity.auraId = validateCosmeticId(msg.auraId);
        session.identity.abilitySkinId = validateCosmeticId(msg.abilitySkinId);
        session.identity.platform = validatePlatform(msg.platform);
        session.identity.schoolAffiliation = validateSchoolAffiliation(msg.schoolAffiliation);

        const requestedAccountId = validateAccountId(msg.accountId);
        const profile = this.dataStore.ensureProfile({
          accountId: requestedAccountId ?? session.accountId,
          displayName: session.identity.displayName,
          preferredElement: session.identity.element,
          platform: session.identity.platform,
          schoolAffiliation: session.identity.schoolAffiliation,
        });
        session.accountId = profile.accountId;
        this.syncSessionIdentityFromProfile(session);

        this.send(session.socket, {
          type: 'welcome',
          playerId: session.playerId,
          accountId: session.accountId,
          reconnectToken: session.reconnectToken,
          identity: session.identity,
          profile,
          serverTimeMs: Date.now(),
        });
        this.sendSeasonState(session);
        return;
      }

      case 'update_profile': {
        if (msg.displayName !== undefined) {
          const check = validateDisplayName(msg.displayName);
          if (!check.ok) {
            this.send(session.socket, {
              type: 'error',
              code: 'INVALID_NAME',
              message: check.message,
            });
            return;
          }
          session.identity.displayName = check.name;
        }
        if (msg.element !== undefined) {
          session.identity.element = validateElement(msg.element, session.identity.element);
        }
        // NOTE: msg.level is intentionally IGNORED — level is derived strictly from server accountXp
        if (msg.characterSkinId !== undefined) {
          session.identity.characterSkinId = validateCosmeticId(msg.characterSkinId);
        }
        if (msg.auraId !== undefined) {
          session.identity.auraId = validateCosmeticId(msg.auraId);
        }
        if (msg.abilitySkinId !== undefined) {
          session.identity.abilitySkinId = validateCosmeticId(msg.abilitySkinId);
        }
        if (msg.schoolAffiliation !== undefined) {
          session.identity.schoolAffiliation = validateSchoolAffiliation(msg.schoolAffiliation);
        }
        if (msg.platform !== undefined) {
          session.identity.platform = validatePlatform(msg.platform);
        }

        const profile = this.dataStore.ensureProfile({
          accountId: session.accountId,
          displayName: session.identity.displayName,
          preferredElement: session.identity.element,
          platform: session.identity.platform,
          schoolAffiliation: session.identity.schoolAffiliation,
        });
        this.syncSessionIdentityFromProfile(session);

        this.send(session.socket, {
          type: 'profile_updated',
          identity: session.identity,
          profile,
        });
        if (session.roomCode) {
          this.broadcastRoomState(session.roomCode);
        }
        if (session.inHub) {
          this.broadcastHubState();
        }
        return;
      }

      case 'update_cosmetics': {
        const res = this.dataStore.updateCosmeticLoadout(session.accountId, {
          selectedTitleId: typeof msg.selectedTitleId === 'string' ? msg.selectedTitleId : undefined,
          selectedFrameId: typeof msg.selectedFrameId === 'string' ? msg.selectedFrameId : undefined,
          selectedPoseId: typeof msg.selectedPoseId === 'string' ? msg.selectedPoseId : undefined,
          selectedEmoteId: typeof msg.selectedEmoteId === 'string' ? msg.selectedEmoteId : undefined,
          selectedColorVariantId:
            typeof msg.selectedColorVariantId === 'string' ? msg.selectedColorVariantId : undefined,
        });
        if (!res.ok || !res.profile) {
          this.send(session.socket, {
            type: 'error',
            code: 'COSMETIC_LOCKED',
            message: res.error || 'Could not equip selected cosmetic.',
          });
          return;
        }
        this.send(session.socket, {
          type: 'profile_updated',
          identity: session.identity,
          profile: res.profile,
        });
        this.send(session.socket, {
          type: 'action_notice',
          message: 'Cosmetic loadout saved.',
        });
        if (session.inHub) {
          this.broadcastHubState();
        }
        return;
      }

      // ================= ELEMENTAL HUB (Real Connected Players Only) =================
      case 'hub_join': {
        if (!session.inHub) {
          session.inHub = true;
          const angle = Math.random() * Math.PI * 2;
          session.hubX = Math.cos(angle) * 3.5;
          session.hubZ = Math.sin(angle) * 3.5;
          session.hubYaw = Math.atan2(-session.hubX, -session.hubZ);
          session.hubMoving = false;
        }
        this.broadcastHubState();
        return;
      }

      case 'hub_leave': {
        if (session.inHub) {
          session.inHub = false;
          session.hubMoving = false;
          this.broadcastHubState();
        }
        return;
      }

      case 'hub_move': {
        if (!session.inHub) return;
        let x = clampFinite(msg.x, -HUB_RADIUS, HUB_RADIUS, session.hubX);
        let z = clampFinite(msg.z, -HUB_RADIUS, HUB_RADIUS, session.hubZ);
        const dist = Math.hypot(x, z);
        if (dist > HUB_RADIUS) {
          x = (x / dist) * HUB_RADIUS;
          z = (z / dist) * HUB_RADIUS;
        }
        session.hubX = x;
        session.hubZ = z;
        session.hubYaw = clampFinite(msg.yaw, -Math.PI * 4, Math.PI * 4, session.hubYaw);
        session.hubMoving = Boolean(msg.moving);
        this.broadcastHubState();
        return;
      }

      case 'hub_emote': {
        if (!session.inHub) return;
        if (!this.checkActionCooldown(session, 'hub_emote', 700)) return;
        const emoteId = validateCosmeticId(msg.emoteId) ?? 'emote_salute';
        session.hubLastEmoteId = emoteId;
        session.hubLastEmoteAtMs = Date.now();
        for (const s of this.clientsByPlayerId.values()) {
          if (s.inHub && s.socket.readyState === WebSocket.OPEN) {
            this.send(s.socket, {
              type: 'hub_player_emote',
              playerId: session.playerId,
              emoteId,
            });
          }
        }
        return;
      }

      // ================= SPECTATOR MODE (Strictly Read-Only) =================
      case 'spectate_list': {
        this.send(session.socket, {
          type: 'live_matches_list',
          matches: this.getLiveMatchSummaries(),
        });
        return;
      }

      case 'spectate_join': {
        if (session.matchId) {
          this.send(session.socket, {
            type: 'error',
            code: 'ALREADY_IN_MATCH',
            message: 'Leave your active match before spectating.',
          });
          return;
        }
        if (session.spectatingMatchId) {
          const prev = this.matches.get(session.spectatingMatchId);
          prev?.removeSpectator(session.playerId);
          session.spectatingMatchId = null;
        }
        const targetMatchId = String(msg.matchId || '');
        const match = this.matches.get(targetMatchId);
        if (!match || match.isFinished()) {
          this.send(session.socket, {
            type: 'error',
            code: 'MATCH_UNAVAILABLE',
            message: 'That match is no longer live.',
          });
          return;
        }
        const added = match.addSpectator(session.playerId);
        if (!added) {
          this.send(session.socket, {
            type: 'error',
            code: 'SPECTATE_FULL',
            message: 'Unable to join match as spectator (room may be full).',
          });
          return;
        }
        session.spectatingMatchId = targetMatchId;
        if (session.inHub) {
          session.inHub = false;
          this.broadcastHubState();
        }
        return;
      }

      case 'spectate_leave': {
        if (session.spectatingMatchId) {
          const match = this.matches.get(session.spectatingMatchId);
          match?.removeSpectator(session.playerId);
          session.spectatingMatchId = null;
          this.send(session.socket, { type: 'spectate_stopped' });
        }
        return;
      }

      // ================= MATCHMAKING & PRIVATE ROOMS =================
      case 'queue_join': {
        if (session.inQueue) {
          this.send(session.socket, {
            type: 'error',
            code: 'ALREADY_IN_QUEUE',
            message: 'You are already in the matchmaking queue.',
          });
          return;
        }
        if (session.roomCode) {
          this.send(session.socket, {
            type: 'error',
            code: 'IN_PRIVATE_ROOM',
            message: 'Leave your private room before joining matchmaking.',
          });
          return;
        }
        if (session.matchId) {
          const existing = this.matches.get(session.matchId);
          if (existing && !existing.isFinished()) {
            this.send(session.socket, {
              type: 'error',
              code: 'ALREADY_IN_MATCH',
              message: 'Cannot join matchmaking while already in an active match.',
            });
            return;
          }
          session.matchId = null;
        }

        const qMode = validateQueueMode(msg.queueMode);
        session.inQueue = true;
        session.queueMode = qMode;
        session.preferredArenaId = msg.arenaId
          ? validateArenaId(msg.arenaId, 'elemental_temple')
          : null;
        session.queuedAtMs = Date.now();
        this.queues[qMode].push(session.playerId);

        this.send(session.socket, {
          type: 'queue_status',
          status: 'queued',
          queueMode: qMode,
          waitSeconds: 0,
          queueSize: this.queues[qMode].length,
        });

        this.tryPairMatchmaking(qMode);
        return;
      }

      case 'queue_leave': {
        const mode = session.queueMode;
        this.removeFromQueue(session.playerId);
        this.send(session.socket, {
          type: 'queue_status',
          status: 'idle',
          queueMode: mode,
          waitSeconds: 0,
          queueSize: this.queues[mode].length,
        });
        return;
      }

      case 'room_create': {
        if (session.inQueue) this.removeFromQueue(session.playerId);
        if (session.roomCode) this.leaveRoom(session);
        if (session.matchId) {
          const existing = this.matches.get(session.matchId);
          if (existing && !existing.isFinished()) {
            this.send(session.socket, {
              type: 'error',
              code: 'ALREADY_IN_MATCH',
              message: 'Finish or leave your current match before creating a room.',
            });
            return;
          }
          session.matchId = null;
        }

        const roomCode = this.generateUniqueRoomCode();
        const now = Date.now();
        const config: OnlineMatchConfig = {
          arenaId: validateArenaId(msg.config?.arenaId, 'elemental_temple'),
          durationSeconds: Math.round(clampFinite(msg.config?.durationSeconds, 60, 300, 180)),
          queueMode: 'private',
        };
        const room: ServerPrivateRoom = {
          roomCode,
          hostId: session.playerId,
          config,
          status: 'lobby',
          createdAt: now,
          expiresAt: now + ROOM_EXPIRATION_MS,
          members: [{ playerId: session.playerId, isHost: true, isReady: true }],
        };
        this.rooms.set(roomCode, room);
        session.roomCode = roomCode;
        this.broadcastRoomState(roomCode);
        return;
      }

      case 'room_join': {
        if (session.inQueue) this.removeFromQueue(session.playerId);
        if (session.matchId) {
          const existing = this.matches.get(session.matchId);
          if (existing && !existing.isFinished()) {
            this.send(session.socket, {
              type: 'error',
              code: 'ALREADY_IN_MATCH',
              message: 'Cannot join a room while already in an active match.',
            });
            return;
          }
          session.matchId = null;
        }

        const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
        if (!/^[A-Z0-9]{4,8}$/.test(code)) {
          this.send(session.socket, {
            type: 'error',
            code: 'INVALID_ROOM_CODE',
            message: 'Enter a valid 6-character room code.',
          });
          return;
        }
        const room = this.rooms.get(code);
        if (!room) {
          this.send(session.socket, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: `Private room "${code}" was not found or has expired.`,
          });
          return;
        }
        if (room.status !== 'lobby') {
          this.send(session.socket, {
            type: 'error',
            code: 'ROOM_IN_MATCH',
            message: 'That room is already inside an active match.',
          });
          return;
        }
        if (room.members.some((m) => m.playerId === session.playerId)) {
          this.broadcastRoomState(code);
          return;
        }
        if (room.members.length >= 2) {
          this.send(session.socket, {
            type: 'error',
            code: 'ROOM_FULL',
            message: 'Private room is full (2/2 players).',
          });
          return;
        }
        if (session.roomCode) this.leaveRoom(session);
        room.members.push({ playerId: session.playerId, isHost: false, isReady: false });
        room.expiresAt = Date.now() + ROOM_EXPIRATION_MS;
        session.roomCode = code;
        this.broadcastRoomState(code);
        return;
      }

      case 'room_leave': {
        this.leaveRoom(session);
        this.send(session.socket, { type: 'room_state', room: null });
        return;
      }

      case 'room_update_config': {
        if (!session.roomCode) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.hostId !== session.playerId || room.status !== 'lobby') {
          this.send(session.socket, {
            type: 'error',
            code: 'NOT_HOST',
            message: 'Only the room host can update match settings.',
          });
          return;
        }
        room.config = {
          arenaId: validateArenaId(msg.config?.arenaId, room.config.arenaId),
          durationSeconds: Math.round(
            clampFinite(msg.config?.durationSeconds, 60, 300, room.config.durationSeconds),
          ),
        };
        room.expiresAt = Date.now() + ROOM_EXPIRATION_MS;
        this.broadcastRoomState(room.roomCode);
        return;
      }

      case 'room_set_ready': {
        if (!session.roomCode) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'lobby') return;
        const member = room.members.find((m) => m.playerId === session.playerId);
        if (!member) return;
        member.isReady = Boolean(msg.ready);
        room.expiresAt = Date.now() + ROOM_EXPIRATION_MS;
        this.broadcastRoomState(room.roomCode);
        return;
      }

      case 'room_start': {
        if (!session.roomCode) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.hostId !== session.playerId) {
          this.send(session.socket, {
            type: 'error',
            code: 'NOT_HOST',
            message: 'Only the host can start the private match.',
          });
          return;
        }
        if (room.members.length < 2) {
          this.send(session.socket, {
            type: 'error',
            code: 'NEED_OPPONENT',
            message: 'Wait for a second player to join the room before starting.',
          });
          return;
        }
        const guest = room.members.find((m) => !m.isHost);
        if (!guest || !guest.isReady) {
          this.send(session.socket, {
            type: 'error',
            code: 'OPPONENT_NOT_READY',
            message: 'Both players must mark Ready before starting.',
          });
          return;
        }
        const p0 = this.clientsByPlayerId.get(room.members[0].playerId);
        const p1 = this.clientsByPlayerId.get(room.members[1].playerId);
        if (!p0 || !p1) {
          this.send(session.socket, {
            type: 'error',
            code: 'PLAYER_DISCONNECTED',
            message: 'One of the room players disconnected.',
          });
          return;
        }
        room.status = 'in_match';
        this.broadcastRoomState(room.roomCode);
        this.spawnMatch(p0, p1, room.config);
        this.rooms.delete(room.roomCode);
        p0.roomCode = null;
        p1.roomCode = null;
        return;
      }

      case 'match_input': {
        // Spectators strictly CANNOT inject inputs into any match
        if (!session.matchId || session.spectatingMatchId) return;
        const match = this.matches.get(session.matchId);
        if (!match) return;
        match.handleInput(session.playerId, msg.input);
        return;
      }

      case 'match_leave': {
        if (!session.matchId) return;
        const match = this.matches.get(session.matchId);
        const matchId = session.matchId;
        session.matchId = null;
        this.reconnectTokenToMatchId.delete(session.reconnectToken);
        if (match) {
          match.handleExplicitLeave(session.playerId);
          if (match.isFinished()) {
            const cleanupTimer = setTimeout(() => {
              const m = this.matches.get(matchId);
              if (m && m.isFinished()) {
                m.dispose();
                this.matches.delete(matchId);
              }
            }, 30_000);
            cleanupTimer.unref?.();
          }
        }
        return;
      }

      case 'rematch_vote': {
        if (!session.matchId) return;
        const match = this.matches.get(session.matchId);
        if (!match) {
          this.send(session.socket, {
            type: 'error',
            code: 'MATCH_EXPIRED',
            message: 'Match session has already closed.',
          });
          return;
        }
        match.handleRematchVote(session.playerId);
        return;
      }

      // ================= LEADERBOARDS, SEASON & HISTORY =================
      case 'request_leaderboard': {
        const schoolTag = validateSchoolAffiliation(
          msg.schoolTag ?? session.identity.schoolAffiliation,
        );
        this.send(session.socket, {
          type: 'leaderboard_data',
          global: this.dataStore.getLeaderboard({ limit: 50 }),
          school: schoolTag ? this.dataStore.getLeaderboard({ schoolTag, limit: 50 }) : [],
          seasonal: this.dataStore.getLeaderboard({ seasonalOnly: true, limit: 50 }),
          clans: this.dataStore.getClanLeaderboard(),
          schoolTag,
        });
        return;
      }

      case 'request_season_state': {
        this.sendSeasonState(session);
        return;
      }

      case 'claim_season_reward': {
        const res = this.dataStore.claimSeasonReward(session.accountId, String(msg.rewardId || ''));
        if (!res.ok || !res.profile) {
          this.send(session.socket, {
            type: 'error',
            code: 'SEASON_REWARD_ERROR',
            message: res.error || 'Could not claim reward.',
          });
          return;
        }
        this.send(session.socket, {
          type: 'profile_updated',
          identity: session.identity,
          profile: res.profile,
        });
        this.sendSeasonState(session);
        this.send(session.socket, {
          type: 'action_notice',
          message: 'Seasonal cosmetic reward claimed!',
        });
        return;
      }

      case 'request_match_history': {
        this.send(session.socket, {
          type: 'match_history_data',
          history: this.dataStore.getMatchHistoryForAccount(session.accountId, 25),
        });
        return;
      }

      case 'request_community_state': {
        this.send(session.socket, {
          type: 'community_state',
          announcements: this.dataStore.getAnnouncements(),
          tournaments: this.dataStore.getTournaments(),
        });
        return;
      }

      // ================= CLANS & GUILDS =================
      case 'request_clans_state': {
        this.sendClansState(session);
        return;
      }

      case 'clan_create': {
        if (!this.checkActionCooldown(session, 'clan_create', 2000)) return;
        const allowedEmblems = new Set<ClanEmblemId>(CLAN_EMBLEMS.map((e) => e.id));
        const emblemId: ClanEmblemId = allowedEmblems.has(msg.emblemId) ? msg.emblemId : 'shield';
        const res = this.dataStore.createClan({
          leaderAccountId: session.accountId,
          name: String(msg.name || ''),
          tag: String(msg.tag || ''),
          emblemId,
          description: String(msg.description || ''),
        });
        if (!res.ok || !res.clan) {
          this.send(session.socket, {
            type: 'error',
            code: 'CLAN_ERROR',
            message: res.error || 'Could not create clan.',
          });
          return;
        }
        const prof = this.dataStore.getProfile(session.accountId);
        if (prof) {
          this.send(session.socket, { type: 'profile_updated', identity: session.identity, profile: prof });
        }
        this.sendClansState(session);
        this.send(session.socket, {
          type: 'action_notice',
          message: `Clan [${res.clan.tag}] ${res.clan.name} created!`,
        });
        return;
      }

      case 'clan_invite': {
        const targetId = validateAccountId(msg.inviteeAccountId);
        if (!targetId) {
          this.send(session.socket, { type: 'error', code: 'INVALID_ACCOUNT', message: 'Enter a valid account ID.' });
          return;
        }
        const res = this.dataStore.inviteToClan({
          inviterAccountId: session.accountId,
          inviteeAccountId: targetId,
        });
        if (!res.ok) {
          this.send(session.socket, { type: 'error', code: 'CLAN_ERROR', message: res.error || 'Could not send invite.' });
          return;
        }
        this.send(session.socket, { type: 'action_notice', message: 'Clan invitation sent.' });
        // Notify invitee if currently online
        for (const s of this.clientsByPlayerId.values()) {
          if (s.accountId === targetId) {
            this.sendClansState(s);
          }
        }
        return;
      }

      case 'clan_respond_invite': {
        const res = this.dataStore.respondClanInvite({
          accountId: session.accountId,
          inviteId: String(msg.inviteId || ''),
          accept: Boolean(msg.accept),
        });
        if (!res.ok) {
          this.send(session.socket, { type: 'error', code: 'CLAN_ERROR', message: res.error || 'Could not respond to invite.' });
          return;
        }
        const prof = this.dataStore.getProfile(session.accountId);
        if (prof) {
          this.send(session.socket, { type: 'profile_updated', identity: session.identity, profile: prof });
        }
        this.sendClansState(session);
        this.send(session.socket, {
          type: 'action_notice',
          message: msg.accept ? 'Joined clan!' : 'Invitation declined.',
        });
        return;
      }

      case 'clan_leave': {
        const res = this.dataStore.leaveClan(session.accountId);
        if (!res.ok) {
          this.send(session.socket, { type: 'error', code: 'CLAN_ERROR', message: res.error || 'Could not leave clan.' });
          return;
        }
        const prof = this.dataStore.getProfile(session.accountId);
        if (prof) {
          this.send(session.socket, { type: 'profile_updated', identity: session.identity, profile: prof });
        }
        this.sendClansState(session);
        this.send(session.socket, { type: 'action_notice', message: 'Left clan.' });
        return;
      }

      case 'clan_kick': {
        const targetId = validateAccountId(msg.memberAccountId);
        if (!targetId) return;
        const res = this.dataStore.kickClanMember({
          requesterAccountId: session.accountId,
          memberAccountId: targetId,
        });
        if (!res.ok) {
          this.send(session.socket, { type: 'error', code: 'CLAN_ERROR', message: res.error || 'Permission denied.' });
          return;
        }
        this.sendClansState(session);
        for (const s of this.clientsByPlayerId.values()) {
          if (s.accountId === targetId) {
            const tp = this.dataStore.getProfile(targetId);
            if (tp) this.send(s.socket, { type: 'profile_updated', identity: s.identity, profile: tp });
            this.sendClansState(s);
          }
        }
        this.send(session.socket, { type: 'action_notice', message: 'Member removed from clan.' });
        return;
      }

      // ================= SAFETY / FRIENDS =================
      case 'report_player': {
        if (!this.checkActionCooldown(session, 'report_player', 2000)) return;
        const targetId = validateAccountId(msg.reportedAccountId) ?? 'unknown';
        const allowedReasons = new Set(['harassment', 'cheating', 'name', 'griefing', 'other']);
        const reason = allowedReasons.has(msg.reason) ? msg.reason : 'other';
        this.dataStore.createReport({
          reporterAccountId: session.accountId,
          reportedAccountId: targetId,
          reportedDisplayName: sanitizeDisplayName(msg.reportedDisplayName, 'Player'),
          reason,
          details: typeof msg.details === 'string' ? msg.details : '',
        });
        this.send(session.socket, {
          type: 'action_notice',
          message: 'Report submitted for moderation review.',
        });
        return;
      }

      case 'block_player': {
        const targetId = validateAccountId(msg.blockedAccountId);
        if (targetId && this.dataStore.blockPlayer(session.accountId, targetId)) {
          this.send(session.socket, {
            type: 'action_notice',
            message: 'Player added to your block list.',
          });
          const updated = this.dataStore.getProfile(session.accountId);
          if (updated) {
            this.send(session.socket, {
              type: 'profile_updated',
              identity: session.identity,
              profile: updated,
            });
          }
        }
        return;
      }

      case 'add_friend': {
        const targetId = validateAccountId(msg.friendAccountId);
        if (targetId && this.dataStore.addFriend(session.accountId, targetId)) {
          this.send(session.socket, {
            type: 'action_notice',
            message: 'Player added to your friends list.',
          });
          const updated = this.dataStore.getProfile(session.accountId);
          if (updated) {
            this.send(session.socket, {
              type: 'profile_updated',
              identity: session.identity,
              profile: updated,
            });
          }
        } else {
          this.send(session.socket, {
            type: 'error',
            code: 'FRIEND_NOT_FOUND',
            message: 'Account ID not found on this server.',
          });
        }
        return;
      }

      // ================= TOURNAMENTS =================
      case 'create_tournament': {
        if (!this.checkActionCooldown(session, 'create_tournament', 2500)) {
          this.send(session.socket, {
            type: 'error',
            code: 'COOLDOWN',
            message: 'Wait a moment before creating another tournament.',
          });
          return;
        }
        const cleanName =
          typeof msg.name === 'string' ? msg.name.replace(/[<>]/g, '').trim().slice(0, 48) : '';
        if (cleanName.length < 3) {
          this.send(session.socket, {
            type: 'error',
            code: 'INVALID_TOURNAMENT_NAME',
            message: 'Tournament name must be at least 3 characters.',
          });
          return;
        }
        const schoolTag = validateSchoolAffiliation(msg.schoolTag) ?? 'OQU School';
        const maxParticipants: 4 | 8 = msg.maxParticipants === 8 ? 8 : 4;
        const scheduledAt =
          typeof msg.scheduledAt === 'string' && msg.scheduledAt.length <= 40
            ? msg.scheduledAt
            : null;
        this.dataStore.createTournament({
          name: cleanName,
          schoolTag,
          arenaId: validateArenaId(msg.arenaId, 'elemental_temple'),
          maxParticipants,
          creatorAccountId: session.accountId,
          creatorDisplayName: session.identity.displayName,
          creatorElement: session.identity.element,
          scheduledAt,
        });
        this.broadcastCommunityState();
        this.send(session.socket, {
          type: 'action_notice',
          message: `Tournament "${cleanName}" created.`,
        });
        return;
      }

      case 'join_tournament': {
        const res = this.dataStore.joinTournament({
          tournamentId: String(msg.tournamentId || ''),
          accountId: session.accountId,
          displayName: session.identity.displayName,
          element: session.identity.element,
        });
        if (!res.ok) {
          this.send(session.socket, {
            type: 'error',
            code: 'TOURNAMENT_ERROR',
            message: res.error || 'Could not join.',
          });
          return;
        }
        this.broadcastCommunityState();
        return;
      }

      case 'start_tournament': {
        // Permission check: only creator can start their tournament
        const res = this.dataStore.startTournament(String(msg.tournamentId || ''), session.accountId);
        if (!res.ok) {
          this.send(session.socket, {
            type: 'error',
            code: 'TOURNAMENT_ERROR',
            message: res.error || 'Could not start.',
          });
          return;
        }
        this.broadcastCommunityState();
        return;
      }

      case 'tournament_launch_match': {
        const trnId = String(msg.tournamentId || '');
        const slotId = String(msg.slotId || '');
        const tournament = this.dataStore.getTournaments().find((t) => t.id === trnId);
        if (!tournament || tournament.status !== 'in_progress') {
          this.send(session.socket, { type: 'error', code: 'TOURNAMENT_ERROR', message: 'Active tournament not found.' });
          return;
        }
        const slot = tournament.bracket.find((s) => s.id === slotId);
        if (!slot || slot.status !== 'ready' || !slot.playerAId || !slot.playerBId) {
          this.send(session.socket, { type: 'error', code: 'TOURNAMENT_ERROR', message: 'Bracket match is not ready.' });
          return;
        }
        const isParticipant =
          session.accountId === slot.playerAId || session.accountId === slot.playerBId;
        const isCreator = tournament.creatorAccountId === session.accountId;
        if (!isParticipant && !isCreator) {
          this.send(session.socket, {
            type: 'error',
            code: 'PERMISSION_DENIED',
            message: 'Only match participants or the tournament host can launch this match.',
          });
          return;
        }
        const p0 = this.findSessionByAccountId(slot.playerAId);
        const p1 = this.findSessionByAccountId(slot.playerBId);
        if (!p0 || !p1) {
          this.send(session.socket, {
            type: 'error',
            code: 'OPPONENT_OFFLINE',
            message: 'Both players must be connected online to launch the bracket match.',
          });
          return;
        }
        if (p0.matchId || p1.matchId) {
          this.send(session.socket, {
            type: 'error',
            code: 'PLAYER_BUSY',
            message: 'One of the players is already in another match.',
          });
          return;
        }
        const matchId = `tm_${crypto.randomUUID().slice(0, 8)}`;
        this.dataStore.markTournamentSlotInMatch(trnId, slotId, matchId);
        this.broadcastCommunityState();
        this.spawnMatch(
          p0,
          p1,
          { arenaId: tournament.arenaId, durationSeconds: 180, queueMode: 'private' },
          matchId,
          { tournamentId: trnId, slotId },
        );
        return;
      }

      case 'create_announcement': {
        if (!this.checkActionCooldown(session, 'create_announcement', 3000)) return;
        const title =
          typeof msg.title === 'string' ? msg.title.replace(/[<>]/g, '').trim() : '';
        const body =
          typeof msg.body === 'string' ? msg.body.replace(/[<>]/g, '').trim() : '';
        if (title.length < 3 || body.length < 5) {
          this.send(session.socket, {
            type: 'error',
            code: 'INVALID_ANNOUNCEMENT',
            message: 'Provide both a title and announcement details.',
          });
          return;
        }
        const allowedCats = new Set(['update', 'tournament', 'community', 'maintenance']);
        const category = allowedCats.has(msg.category) ? msg.category : 'community';
        this.dataStore.createAnnouncement({
          title,
          body,
          category,
          schoolTag: validateSchoolAffiliation(msg.schoolTag) ?? 'OQU School',
          authorLabel: session.identity.displayName,
        });
        this.broadcastCommunityState();
        return;
      }

      // ================= PVE BOSS MODE (Server-Validated Sessions) =================
      case 'boss_session_start': {
        const bossId = msg.bossId;
        if (!BOSS_REGISTRY[bossId]) {
          this.send(session.socket, {
            type: 'error',
            code: 'INVALID_BOSS',
            message: 'Unknown boss encounter.',
          });
          return;
        }
        const sessionId = `bs_${crypto.randomUUID().slice(0, 10)}`;
        this.bossSessions.set(sessionId, {
          sessionId,
          accountId: session.accountId,
          bossId,
          startedAtMs: Date.now(),
        });
        this.send(session.socket, {
          type: 'boss_session_started',
          sessionId,
          bossId,
        });
        return;
      }

      case 'boss_session_complete': {
        const active = this.bossSessions.get(String(msg.sessionId || ''));
        if (!active || active.accountId !== session.accountId || active.bossId !== msg.bossId) {
          this.send(session.socket, {
            type: 'error',
            code: 'INVALID_BOSS_SESSION',
            message: 'Boss session token could not be verified.',
          });
          return;
        }
        this.bossSessions.delete(active.sessionId);
        const boss = BOSS_REGISTRY[active.bossId];
        const serverElapsedSec = (Date.now() - active.startedAtMs) / 1000;
        // Anti-cheat validation: disallow instant forged boss victories
        if (msg.victory && serverElapsedSec < boss.minVictoryDurationSec) {
          this.send(session.socket, {
            type: 'error',
            code: 'BOSS_VALIDATION_FAILED',
            message: 'Boss victory duration failed server validation.',
          });
          return;
        }
        const rec = this.dataStore.recordBossResult({
          accountId: session.accountId,
          bossId: active.bossId,
          victory: Boolean(msg.victory),
          durationSeconds: serverElapsedSec,
        });
        if (rec.ok && rec.profile) {
          this.syncSessionIdentityFromProfile(session);
          this.send(session.socket, {
            type: 'boss_reward_granted',
            bossId: active.bossId,
            victory: Boolean(msg.victory),
            xpEarned: rec.xpEarned,
            elmBonus: rec.elmBonus,
            newlyUnlockedAchievements: rec.newlyUnlockedAchievements,
            newLevel: rec.newLevel,
          });
          this.send(session.socket, {
            type: 'profile_updated',
            identity: session.identity,
            profile: rec.profile,
          });
          this.sendSeasonState(session);
        }
        return;
      }
    }
  }

  private findSessionByAccountId(accountId: string): ConnectedClientSession | null {
    for (const s of this.clientsByPlayerId.values()) {
      if (s.accountId === accountId && s.socket.readyState === WebSocket.OPEN) {
        return s;
      }
    }
    return null;
  }

  private handleDisconnect(session: ConnectedClientSession): void {
    const active = this.clientsByPlayerId.get(session.playerId);
    if (!active || active.socket !== session.socket) return;

    session.identity.connected = false;
    this.removeFromQueue(session.playerId);
    if (session.roomCode) this.leaveRoom(session);
    if (session.spectatingMatchId) {
      const m = this.matches.get(session.spectatingMatchId);
      m?.removeSpectator(session.playerId);
      session.spectatingMatchId = null;
    }
    if (session.matchId) {
      const match = this.matches.get(session.matchId);
      if (match && !match.isFinished()) {
        match.handleDisconnect(session.playerId);
      } else {
        this.reconnectTokenToMatchId.delete(session.reconnectToken);
      }
    }

    const wasInHub = session.inHub;
    session.inHub = false;
    this.clientsByPlayerId.delete(session.playerId);
    if (wasInHub) {
      this.broadcastHubState();
    }
  }

  private removeFromQueue(playerId: string): void {
    const s = this.clientsByPlayerId.get(playerId);
    if (s) s.inQueue = false;
    this.queues.casual = this.queues.casual.filter((id) => id !== playerId);
    this.queues.ranked = this.queues.ranked.filter((id) => id !== playerId);
  }

  private tryPairMatchmaking(qMode: QueueMode): void {
    const queue = this.queues[qMode];
    // Prune closed sockets first
    this.queues[qMode] = queue.filter((id) => {
      const s = this.clientsByPlayerId.get(id);
      return Boolean(s && s.socket.readyState === WebSocket.OPEN && s.inQueue);
    });
    const activeQueue = this.queues[qMode];

    while (activeQueue.length >= 2) {
      const now = Date.now();
      const candidates = activeQueue.map((id) => {
        const s = this.clientsByPlayerId.get(id)!;
        const prof = this.dataStore.getProfile(s.accountId);
        const blockedWith = new Set<string>();
        if (prof?.blockedAccountIds.length) {
          for (const otherId of activeQueue) {
            const other = this.clientsByPlayerId.get(otherId);
            if (other && prof.blockedAccountIds.includes(other.accountId)) {
              blockedWith.add(otherId);
            }
          }
        }
        return {
          playerId: id,
          mmr: prof?.mmr ?? s.identity.mmr ?? 1000,
          waitSeconds: Math.max(0, (now - s.queuedAtMs) / 1000),
          blockedWith,
        };
      });

      let pair: [number, number] | null = null;
      if (qMode === 'ranked') {
        pair = findBestRankedPair(candidates);
      } else {
        // Casual pairs any two non-blocked players immediately
        outer: for (let i = 0; i < candidates.length; i++) {
          for (let j = i + 1; j < candidates.length; j++) {
            const a = candidates[i];
            const b = candidates[j];
            if (!a.blockedWith.has(b.playerId) && !b.blockedWith.has(a.playerId)) {
              pair = [i, j];
              break outer;
            }
          }
        }
      }

      if (!pair) return;

      const [idxA, idxB] = pair;
      const id0 = activeQueue[idxA];
      const id1 = activeQueue[idxB];
      // Remove higher index first so lower index remains valid
      activeQueue.splice(Math.max(idxA, idxB), 1);
      activeQueue.splice(Math.min(idxA, idxB), 1);

      const p0 = this.clientsByPlayerId.get(id0);
      const p1 = this.clientsByPlayerId.get(id1);
      if (!p0 || !p1) continue;

      p0.inQueue = false;
      p1.inQueue = false;

      const matchId = `m_${crypto.randomUUID().slice(0, 10)}`;
      for (const p of [p0, p1]) {
        this.send(p.socket, {
          type: 'queue_status',
          status: 'match_found',
          queueMode: qMode,
          waitSeconds: Math.round((now - p.queuedAtMs) / 1000),
          queueSize: activeQueue.length,
          matchId,
        });
      }

      const chosenArena =
        p0.preferredArenaId ||
        p1.preferredArenaId ||
        MULTIPLAYER_ARENA_ORDER[crypto.randomInt(0, MULTIPLAYER_ARENA_ORDER.length)];

      this.spawnMatch(
        p0,
        p1,
        { arenaId: chosenArena, durationSeconds: 180, queueMode: qMode },
        matchId,
      );
    }
  }

  private spawnMatch(
    p0: ConnectedClientSession,
    p1: ConnectedClientSession,
    config: OnlineMatchConfig,
    explicitMatchId?: string,
    tournamentLink?: { tournamentId: string; slotId: string },
  ): void {
    const matchId = explicitMatchId ?? `m_${crypto.randomUUID().slice(0, 10)}`;
    if (p0.inHub) p0.inHub = false;
    if (p1.inHub) p1.inHub = false;
    this.broadcastHubState();

    p0.matchId = matchId;
    p1.matchId = matchId;
    this.reconnectTokenToMatchId.set(p0.reconnectToken, { matchId, playerId: p0.playerId });
    this.reconnectTokenToMatchId.set(p1.reconnectToken, { matchId, playerId: p1.playerId });

    const match = new MultiplayerMatch(
      matchId,
      config,
      { identity: p0.identity, reconnectToken: p0.reconnectToken },
      { identity: p1.identity, reconnectToken: p1.reconnectToken },
      {
        sendToPlayer: this.sendToPlayer,
        onRecordMatchResult: (result) => {
          const winnerAccountId =
            result.winnerId === p0.playerId
              ? p0.accountId
              : result.winnerId === p1.playerId
                ? p1.accountId
                : null;
          const loserAccountId =
            result.loserId === p0.playerId
              ? p0.accountId
              : result.loserId === p1.playerId
                ? p1.accountId
                : null;

          const rec = this.dataStore.recordMatchResult({
            matchId: result.matchId,
            queueMode: result.queueMode ?? 'casual',
            arenaId: result.arenaId,
            durationSeconds: result.durationSeconds,
            reason: result.reason,
            winnerAccountId,
            loserAccountId,
            players: [
              {
                accountId: p0.accountId,
                displayName: result.players[0].displayName,
                element: result.players[0].element,
                damageDealt: result.players[0].damageDealt,
                damageTaken: result.players[0].damageTaken,
                hitsLanded: result.players[0].hitsLanded,
                abilitiesCast: result.players[0].abilitiesCast,
                perfectBlocks: result.players[0].perfectBlocks,
                perfectDodges: result.players[0].perfectDodges,
                maxCombo: result.players[0].maxCombo,
              },
              {
                accountId: p1.accountId,
                displayName: result.players[1].displayName,
                element: result.players[1].element,
                damageDealt: result.players[1].damageDealt,
                damageTaken: result.players[1].damageTaken,
                hitsLanded: result.players[1].hitsLanded,
                abilitiesCast: result.players[1].abilitiesCast,
                perfectBlocks: result.players[1].perfectBlocks,
                perfectDodges: result.players[1].perfectDodges,
                maxCombo: result.players[1].maxCombo,
              },
            ],
          });

          // If this match is linked to a tournament bracket slot, auto-advance server-authoritatively
          if (tournamentLink && winnerAccountId) {
            this.dataStore.reportTournamentWinner(
              tournamentLink.tournamentId,
              tournamentLink.slotId,
              winnerAccountId,
            );
            this.broadcastCommunityState();
          }

          for (const s of [p0, p1]) {
            this.syncSessionIdentityFromProfile(s);
            const prof = this.dataStore.getProfile(s.accountId);
            if (prof && s.socket.readyState === WebSocket.OPEN) {
              this.send(s.socket, {
                type: 'profile_updated',
                identity: s.identity,
                profile: prof,
              });
              this.sendSeasonState(s);
            }
          }
          return rec.recorded ? rec.rewards : undefined;
        },
        onMatchFinished: (finishedId) => {
          const gcTimer = setTimeout(() => {
            const m = this.matches.get(finishedId);
            if (m && m.isFinished()) {
              m.dispose();
              this.matches.delete(finishedId);
              this.reconnectTokenToMatchId.delete(p0.reconnectToken);
              this.reconnectTokenToMatchId.delete(p1.reconnectToken);
            }
          }, 120_000);
          gcTimer.unref?.();
        },
      },
      tournamentLink,
    );

    this.matches.set(matchId, match);
    match.start();
  }

  private broadcastCommunityState(): void {
    const payload: ServerMessage = {
      type: 'community_state',
      announcements: this.dataStore.getAnnouncements(),
      tournaments: this.dataStore.getTournaments(),
    };
    for (const session of this.clientsByPlayerId.values()) {
      this.send(session.socket, payload);
    }
  }

  private leaveRoom(session: ConnectedClientSession): void {
    const code = session.roomCode;
    if (!code) return;
    session.roomCode = null;
    const room = this.rooms.get(code);
    if (!room) return;

    room.members = room.members.filter((m) => m.playerId !== session.playerId);
    if (room.members.length === 0) {
      this.rooms.delete(code);
      return;
    }

    if (room.hostId === session.playerId) {
      room.members[0].isHost = true;
      room.members[0].isReady = true;
      room.hostId = room.members[0].playerId;
    }
    this.broadcastRoomState(code);
  }

  private broadcastRoomState(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    const dto: PrivateRoomState = {
      roomCode: room.roomCode,
      hostId: room.hostId,
      config: room.config,
      status: room.status,
      createdAt: room.createdAt,
      expiresAt: room.expiresAt,
      players: room.members
        .map((m) => {
          const client = this.clientsByPlayerId.get(m.playerId);
          if (!client) return null;
          return {
            ...client.identity,
            isHost: m.isHost,
            isReady: m.isReady,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    };

    for (const m of room.members) {
      const client = this.clientsByPlayerId.get(m.playerId);
      if (client) {
        this.send(client.socket, { type: 'room_state', room: dto });
      }
    }
  }

  private cleanupExpiredRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (room.status === 'lobby' && now >= room.expiresAt) {
        for (const m of room.members) {
          const c = this.clientsByPlayerId.get(m.playerId);
          if (c) {
            c.roomCode = null;
            this.send(c.socket, { type: 'room_state', room: null });
            this.send(c.socket, {
              type: 'error',
              code: 'ROOM_EXPIRED',
              message: `Room ${code} expired due to inactivity.`,
            });
          }
        }
        this.rooms.delete(code);
      }
    }
  }

  private cleanupExpiredBossSessions(): void {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [id, bs] of this.bossSessions.entries()) {
      if (bs.startedAtMs < cutoff) {
        this.bossSessions.delete(id);
      }
    }
  }

  private broadcastQueueStatus(): void {
    const now = Date.now();
    for (const qMode of ['casual', 'ranked'] as QueueMode[]) {
      const queue = this.queues[qMode];
      for (const playerId of queue) {
        const c = this.clientsByPlayerId.get(playerId);
        if (!c || c.socket.readyState !== WebSocket.OPEN) continue;
        this.send(c.socket, {
          type: 'queue_status',
          status: 'queued',
          queueMode: qMode,
          waitSeconds: Math.max(0, Math.round((now - c.queuedAtMs) / 1000)),
          queueSize: queue.length,
        });
      }
    }
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[crypto.randomInt(0, ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  dispose(): void {
    clearInterval(this.maintenanceTimer);
    this.httpServer.off('upgrade', this.upgradeHandler);
    for (const m of this.matches.values()) {
      m.dispose();
    }
    this.matches.clear();
    this.bossSessions.clear();
    this.wss.close();
  }
}
