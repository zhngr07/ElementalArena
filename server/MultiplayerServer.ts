import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import type { Express } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { MULTIPLAYER_ARENA_ORDER, type MultiplayerArenaId } from '../shared/ArenaConfigs.ts';
import { getRankForMmr, type QueueMode } from '../shared/competitive.ts';
import type {
  ClientMessage,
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
  inQueue: boolean;
  queueMode: QueueMode;
  preferredArenaId: MultiplayerArenaId | null;
  queuedAtMs: number;
  msgWindowStartMs: number;
  msgCountInWindow: number;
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

export class MultiplayerServer {
  private wss: WebSocketServer;
  readonly dataStore: CompetitiveDataStore;
  private clientsByPlayerId = new Map<string, ConnectedClientSession>();
  private queues: Record<QueueMode, string[]> = { casual: [], ranked: [] };
  private rooms = new Map<string, ServerPrivateRoom>();
  private matches = new Map<string, MultiplayerMatch>();
  private reconnectTokenToMatchId = new Map<string, { matchId: string; playerId: string }>();
  private maintenanceTimer: ReturnType<typeof setInterval>;
  private startedAtMs = Date.now();
  private httpServer: HttpServer;
  private upgradeHandler: (req: import('node:http').IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => void;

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
      this.broadcastQueueStatus();
    }, 1000);
    this.maintenanceTimer.unref?.();
  }

  attachRestRoutes(app: Express): void {
    app.get('/api/leaderboard', (req, res) => {
      const schoolTag = typeof req.query.school === 'string' ? req.query.school.trim().slice(0, 32) : null;
      const global = this.dataStore.getLeaderboard({ limit: 50 });
      const school = schoolTag ? this.dataStore.getLeaderboard({ schoolTag, limit: 50 }) : [];
      res.json({ global, school, schoolTag });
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
      const profile = this.dataStore.getProfile(accId);
      if (!profile) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      const history = this.dataStore.getMatchHistoryForAccount(accId, 20);
      res.json({ profile, history });
    });
  }

  getStats() {
    return {
      status: 'ok',
      uptimeSeconds: Math.round((Date.now() - this.startedAtMs) / 1000),
      connectedPlayers: this.clientsByPlayerId.size,
      queueLength: this.queues.casual.length + this.queues.ranked.length,
      rankedQueueLength: this.queues.ranked.length,
      casualQueueLength: this.queues.casual.length,
      activeRooms: this.rooms.size,
      activeMatches: this.matches.size,
      tournamentsCount: this.dataStore.getTournaments().length,
      announcementsCount: this.dataStore.getAnnouncements().length,
      reportsCount: this.dataStore.getReportCount(),
    };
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
      inQueue: false,
      queueMode: 'casual',
      preferredArenaId: null,
      queuedAtMs: 0,
      msgWindowStartMs: Date.now(),
      msgCountInWindow: 0,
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
              // Migrate socket ownership back to the original playerId in the match
              this.clientsByPlayerId.delete(session.playerId);
              session.playerId = entry.playerId;
              session.reconnectToken = msg.reconnectToken;
              session.matchId = entry.matchId;
              session.identity = {
                playerId: entry.playerId,
                displayName: sanitizeDisplayName(msg.displayName, session.identity.displayName),
                element: validateElement(msg.element, session.identity.element),
                characterSkinId: validateCosmeticId(msg.characterSkinId),
                auraId: validateCosmeticId(msg.auraId),
                abilitySkinId: validateCosmeticId(msg.abilitySkinId),
                level: Math.floor(clampFinite(msg.level, 1, 50, 1)),
                connected: true,
              };
              this.clientsByPlayerId.set(session.playerId, session);
              this.send(session.socket, {
                type: 'welcome',
                playerId: session.playerId,
                reconnectToken: session.reconnectToken,
                identity: session.identity,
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
        session.identity.level = Math.floor(clampFinite(msg.level, 1, 50, 1));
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
        session.identity.accountId = profile.accountId;
        session.identity.mmr = profile.mmr;
        session.identity.rankTierLabel = getRankForMmr(profile.mmr).label;

        this.send(session.socket, {
          type: 'welcome',
          playerId: session.playerId,
          accountId: session.accountId,
          reconnectToken: session.reconnectToken,
          identity: session.identity,
          profile,
          serverTimeMs: Date.now(),
        });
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
        if (msg.level !== undefined) {
          session.identity.level = Math.floor(clampFinite(msg.level, 1, 50, session.identity.level));
        }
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
        session.identity.mmr = profile.mmr;
        session.identity.rankTierLabel = getRankForMmr(profile.mmr).label;

        this.send(session.socket, {
          type: 'profile_updated',
          identity: session.identity,
          profile,
        });
        if (session.roomCode) {
          this.broadcastRoomState(session.roomCode);
        }
        return;
      }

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
        session.preferredArenaId = msg.arenaId ? validateArenaId(msg.arenaId, 'elemental_temple') : null;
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
        if (session.inQueue) {
          this.removeFromQueue(session.playerId);
        }
        if (session.roomCode) {
          this.leaveRoom(session);
        }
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
          members: [
            {
              playerId: session.playerId,
              isHost: true,
              isReady: true,
            },
          ],
        };
        this.rooms.set(roomCode, room);
        session.roomCode = roomCode;
        this.broadcastRoomState(roomCode);
        return;
      }

      case 'room_join': {
        if (session.inQueue) {
          this.removeFromQueue(session.playerId);
        }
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

        if (session.roomCode) {
          this.leaveRoom(session);
        }

        room.members.push({
          playerId: session.playerId,
          isHost: false,
          isReady: false,
        });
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
          durationSeconds: Math.round(clampFinite(msg.config?.durationSeconds, 60, 300, room.config.durationSeconds)),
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
        if (!session.matchId) return;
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
            // Keep match alive briefly if other player is viewing results, or cleanup when both leave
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

      case 'request_leaderboard': {
        const schoolTag = validateSchoolAffiliation(msg.schoolTag ?? session.identity.schoolAffiliation);
        this.send(session.socket, {
          type: 'leaderboard_data',
          global: this.dataStore.getLeaderboard({ limit: 50 }),
          school: schoolTag ? this.dataStore.getLeaderboard({ schoolTag, limit: 50 }) : [],
          schoolTag,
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

      case 'report_player': {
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
            this.send(session.socket, { type: 'profile_updated', identity: session.identity, profile: updated });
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
            this.send(session.socket, { type: 'profile_updated', identity: session.identity, profile: updated });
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

      case 'create_tournament': {
        const cleanName = typeof msg.name === 'string' ? msg.name.replace(/[<>]/g, '').trim().slice(0, 48) : '';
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
        this.dataStore.createTournament({
          name: cleanName,
          schoolTag,
          arenaId: validateArenaId(msg.arenaId, 'elemental_temple'),
          maxParticipants,
          creatorAccountId: session.accountId,
          creatorDisplayName: session.identity.displayName,
          creatorElement: session.identity.element,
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
          this.send(session.socket, { type: 'error', code: 'TOURNAMENT_ERROR', message: res.error || 'Could not join.' });
          return;
        }
        this.broadcastCommunityState();
        return;
      }

      case 'start_tournament': {
        const res = this.dataStore.startTournament(String(msg.tournamentId || ''));
        if (!res.ok) {
          this.send(session.socket, { type: 'error', code: 'TOURNAMENT_ERROR', message: res.error || 'Could not start.' });
          return;
        }
        this.broadcastCommunityState();
        return;
      }

      case 'create_announcement': {
        const title = typeof msg.title === 'string' ? msg.title.replace(/[<>]/g, '').trim() : '';
        const body = typeof msg.body === 'string' ? msg.body.replace(/[<>]/g, '').trim() : '';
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
    }
  }

  private handleDisconnect(session: ConnectedClientSession): void {
    const active = this.clientsByPlayerId.get(session.playerId);
    if (!active || active.socket !== session.socket) return;

    session.identity.connected = false;
    this.removeFromQueue(session.playerId);
    if (session.roomCode) {
      this.leaveRoom(session);
    }

    if (session.matchId) {
      const match = this.matches.get(session.matchId);
      if (match && !match.isFinished()) {
        match.handleDisconnect(session.playerId);
      } else {
        this.reconnectTokenToMatchId.delete(session.reconnectToken);
      }
    }

    this.clientsByPlayerId.delete(session.playerId);
  }

  private removeFromQueue(playerId: string): void {
    const s = this.clientsByPlayerId.get(playerId);
    if (s) s.inQueue = false;
    this.queues.casual = this.queues.casual.filter((id) => id !== playerId);
    this.queues.ranked = this.queues.ranked.filter((id) => id !== playerId);
  }

  private tryPairMatchmaking(qMode: QueueMode): void {
    const queue = this.queues[qMode];
    while (queue.length >= 2) {
      const id0 = queue.shift()!;
      const id1 = queue.shift()!;
      const p0 = this.clientsByPlayerId.get(id0);
      const p1 = this.clientsByPlayerId.get(id1);

      if (!p0 || p0.socket.readyState !== WebSocket.OPEN) {
        if (p1) queue.unshift(id1);
        continue;
      }
      if (!p1 || p1.socket.readyState !== WebSocket.OPEN) {
        queue.unshift(id0);
        continue;
      }

      // Respect block lists: avoid pairing blocked players when possible
      const p0Profile = this.dataStore.getProfile(p0.accountId);
      const p1Profile = this.dataStore.getProfile(p1.accountId);
      if (
        p0Profile?.blockedAccountIds.includes(p1.accountId) ||
        p1Profile?.blockedAccountIds.includes(p0.accountId)
      ) {
        queue.push(id1);
        queue.unshift(id0);
        if (queue.length <= 2) return;
        continue;
      }

      p0.inQueue = false;
      p1.inQueue = false;

      const matchId = `m_${crypto.randomUUID().slice(0, 10)}`;
      for (const p of [p0, p1]) {
        this.send(p.socket, {
          type: 'queue_status',
          status: 'match_found',
          queueMode: qMode,
          waitSeconds: Math.round((Date.now() - p.queuedAtMs) / 1000),
          queueSize: queue.length,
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
  ): void {
    const matchId = explicitMatchId ?? `m_${crypto.randomUUID().slice(0, 10)}`;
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
          const rec = this.dataStore.recordMatchResult({
            matchId: result.matchId,
            queueMode: result.queueMode ?? 'casual',
            arenaId: result.arenaId,
            durationSeconds: result.durationSeconds,
            reason: result.reason,
            winnerAccountId:
              result.winnerId === p0.playerId
                ? p0.accountId
                : result.winnerId === p1.playerId
                  ? p1.accountId
                  : null,
            loserAccountId:
              result.loserId === p0.playerId
                ? p0.accountId
                : result.loserId === p1.playerId
                  ? p1.accountId
                  : null,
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

          // Sync updated MMR back to connected sessions
          for (const s of [p0, p1]) {
            const prof = this.dataStore.getProfile(s.accountId);
            if (prof) {
              s.identity.mmr = prof.mmr;
              s.identity.rankTierLabel = getRankForMmr(prof.mmr).label;
              if (s.socket.readyState === WebSocket.OPEN) {
                this.send(s.socket, {
                  type: 'profile_updated',
                  identity: s.identity,
                  profile: prof,
                });
              }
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
    this.wss.close();
  }
}
