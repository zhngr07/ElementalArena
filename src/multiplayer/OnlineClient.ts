import type { ElementId } from '../core/types';
import type {
  ClientMessage,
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
  playerId: string | null;
  identity: OnlinePlayerIdentity | null;
  queueStatus: MatchmakingStatus;
  queueWaitSeconds: number;
  queueSize: number;
  room: PrivateRoomState | null;
  activeMatch: Extract<ServerMessage, { type: 'match_start' }> | null;
  matchResult: OnlineMatchResultPayload | null;
  rematchVotes: string[];
  reconnectNotice: Extract<ServerMessage, { type: 'match_reconnect_notice' }> | null;
  serverError: string | null;
}

function isUsableWsUrl(candidate: string): boolean {
  if (!candidate) return false;
  if (/^(ws|wss):\/\/https?:\/\//i.test(candidate)) return false;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return false;
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && parsed.protocol === 'ws:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'http' || host === 'https') return false;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === 'elemental-arena.ai.studio' ||
      host.endsWith('.example.com')
    ) {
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
  if (isUsableWsUrl(envUrl)) return envUrl;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private reconnectToken: string | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private lastPongAtMs = 0;
  private manualDisconnect = false;
  private latestHelloArgs: {
    displayName: string;
    element: ElementId;
    level: number;
    characterSkinId: string | null;
    auraId: string | null;
    abilitySkinId: string | null;
  } | null = null;

  private stateListeners = new Set<(state: OnlineSessionState) => void>();
  private messageListeners = new Set<(msg: ServerMessage) => void>();

  private state: OnlineSessionState = {
    connectionStatus: 'disconnected',
    connectionError: null,
    pingMs: null,
    playerId: null,
    identity: null,
    queueStatus: 'idle',
    queueWaitSeconds: 0,
    queueSize: 0,
    room: null,
    activeMatch: null,
    matchResult: null,
    rematchVotes: [],
    reconnectNotice: null,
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
    displayName: string;
    element: ElementId;
    level: number;
    characterSkinId: string | null;
    auraId: string | null;
    abilitySkinId: string | null;
  }): void {
    this.latestHelloArgs = { ...args };
    this.manualDisconnect = false;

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
        });
      }
      return;
    }

    this.clearTimers();
    this.patchState({
      connectionStatus: this.reconnectToken ? 'reconnecting' : 'connecting',
      connectionError: null,
      serverError: null,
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
        displayName: helloArgs.displayName,
        element: helloArgs.element,
        level: helloArgs.level,
        characterSkinId: helloArgs.characterSkinId,
        auraId: helloArgs.auraId,
        abilitySkinId: helloArgs.abilitySkinId,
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

      // Attempt auto-reconnect if we dropped unexpectedly during an active match or session
      const hadActiveMatch = Boolean(this.state.activeMatch && !this.state.matchResult);
      this.patchState({
        connectionStatus: hadActiveMatch ? 'reconnecting' : 'disconnected',
        connectionError: hadActiveMatch
          ? 'Connection interrupted — attempting to rejoin match...'
          : 'Disconnected from multiplayer server.',
        queueStatus: 'idle',
      });

      if (hadActiveMatch && this.reconnectToken && this.latestHelloArgs) {
        this.reconnectTimer = window.setTimeout(() => {
          if (!this.manualDisconnect && this.latestHelloArgs) {
            this.connect(this.latestHelloArgs);
          }
        }, 1600);
      }
    });
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'welcome':
        this.reconnectToken = msg.reconnectToken;
        this.lastPongAtMs = performance.now();
        this.patchState({
          connectionStatus: 'connected',
          connectionError: null,
          playerId: msg.playerId,
          identity: msg.identity,
          serverError: null,
        });
        break;

      case 'profile_updated':
        this.patchState({ identity: msg.identity, serverError: null });
        break;

      case 'error':
        this.patchState({ serverError: msg.message });
        break;

      case 'queue_status':
        this.patchState({
          queueStatus: msg.status,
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
        break;

      case 'rematch_status':
        this.patchState({ rematchVotes: msg.votes });
        break;

      case 'pong': {
        this.lastPongAtMs = performance.now();
        const rtt = Math.max(1, Math.round(performance.now() - msg.clientTimeMs));
        this.patchState({
          pingMs: rtt,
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
  }): void {
    if (this.latestHelloArgs) {
      this.latestHelloArgs = {
        ...this.latestHelloArgs,
        ...patch,
      };
    }
    this.send({ type: 'update_profile', ...patch });
  }

  joinQueue(): void {
    this.patchState({ serverError: null });
    this.send({ type: 'queue_join' });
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
    this.patchState({ serverError: null, connectionError: null });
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
    this.clearTimers();
    this.reconnectToken = null;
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
