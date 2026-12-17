import { useState } from 'react';
import {
  Check,
  Copy,
  History,
  KeyRound,
  RefreshCw,
  Shield,
  Swords,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { ElementId } from '../core/types';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER } from '../elements/ElementDefinitions';
import {
  MULTIPLAYER_ARENAS,
  MULTIPLAYER_ARENA_ORDER,
  type MultiplayerArenaId,
} from '../../shared/ArenaConfigs';
import type { LocalOnlineMatchHistoryEntry } from '../../shared/multiplayerProtocol';
import type { OnlineSessionState } from '../multiplayer/OnlineClient';
import { ElementGlyph } from '../UI/ElementGlyph';

interface OnlineMenuProps {
  onlineState: OnlineSessionState;
  displayName: string;
  selectedElement: ElementId;
  playerLevel: number;
  matchHistory: LocalOnlineMatchHistoryEntry[];
  onRetryConnect: () => void;
  onSaveDisplayName: (name: string) => void;
  onSelectElement: (element: ElementId) => void;
  onJoinQueue: () => void;
  onLeaveQueue: () => void;
  onCreateRoom: (arenaId: MultiplayerArenaId, durationSeconds: number) => void;
  onJoinRoom: (roomCode: string) => void;
  onUpdateRoomConfig: (arenaId: MultiplayerArenaId, durationSeconds: number) => void;
  onSetRoomReady: (ready: boolean) => void;
  onStartRoomMatch: () => void;
  onLeaveRoom: () => void;
  onBackToMainMenu: () => void;
}

type OnlineTab = 'quick_match' | 'private_room' | 'history';

export function OnlineMenu({
  onlineState,
  displayName,
  selectedElement,
  playerLevel,
  matchHistory,
  onRetryConnect,
  onSaveDisplayName,
  onSelectElement,
  onJoinQueue,
  onLeaveQueue,
  onCreateRoom,
  onJoinRoom,
  onUpdateRoomConfig,
  onSetRoomReady,
  onStartRoomMatch,
  onLeaveRoom,
  onBackToMainMenu,
}: OnlineMenuProps) {
  const [activeTab, setActiveTab] = useState<OnlineTab>('quick_match');
  const [nameInput, setNameInput] = useState(displayName);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [selectedArenaId, setSelectedArenaId] = useState<MultiplayerArenaId>('sanctum_stone');
  const [selectedDuration, setSelectedDuration] = useState<number>(180);
  const [copiedCode, setCopiedCode] = useState(false);

  const isConnected =
    onlineState.connectionStatus === 'connected' || onlineState.connectionStatus === 'unstable';
  const room = onlineState.room;
  const localMember = room?.players.find((p) => p.playerId === onlineState.playerId) ?? null;
  const isHost = Boolean(localMember?.isHost);
  const guestMember = room?.players.find((p) => !p.isHost) ?? null;
  const canHostStart = Boolean(
    room && isHost && room.players.length === 2 && guestMember?.isReady,
  );

  const statusColor =
    onlineState.connectionStatus === 'connected'
      ? '#4ade80'
      : onlineState.connectionStatus === 'unstable' || onlineState.connectionStatus === 'reconnecting'
        ? '#fbbf24'
        : '#f87171';

  const statusLabel =
    onlineState.connectionStatus === 'connected'
      ? 'Connected'
      : onlineState.connectionStatus === 'connecting'
        ? 'Connecting'
        : onlineState.connectionStatus === 'unstable'
          ? 'Unstable'
          : onlineState.connectionStatus === 'reconnecting'
            ? 'Reconnecting'
            : 'Disconnected';

  const queueStatusLabel =
    onlineState.queueStatus === 'queued'
      ? 'Searching for opponent...'
      : onlineState.queueStatus === 'match_found'
        ? 'Match Found!'
        : onlineState.queueStatus === 'connecting'
          ? 'Connecting to match...'
          : onlineState.queueStatus === 'ready'
            ? 'Match Ready'
            : 'Idle';

  const handleCopyRoomCode = async (code: string) => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // clipboard unsupported in headless context
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-[#070a10]/92">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#0d1119] border border-[#d99b43]/40 p-5 md:p-7 flex flex-col gap-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[0.14em] text-[#f3f0ea]">
              ONLINE 1v1 ARENA
            </h1>
            <p className="text-xs text-[#9aa4b4] mt-0.5">
              Server-authoritative real-time elemental duels across connected players
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              data-testid="online-connection-badge"
              className="flex items-center gap-2 px-3 py-1.5 bg-[#090c12] border border-white/15 text-xs"
            >
              {isConnected ? (
                <Wifi size={14} style={{ color: statusColor }} />
              ) : (
                <WifiOff size={14} style={{ color: statusColor }} />
              )}
              <span className="font-semibold" style={{ color: statusColor }}>
                {statusLabel}
              </span>
              <span className="text-[#64748b]">·</span>
              <span data-testid="online-ping-readout" className="font-mono-num text-[#f7e1b5]">
                {onlineState.pingMs !== null ? `${onlineState.pingMs} ms` : '-- ms'}
              </span>
            </div>

            {!isConnected && (
              <button
                type="button"
                data-testid="retry-connect-btn"
                onClick={onRetryConnect}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#161c28] hover:bg-[#1f2838] text-[#f7e1b5] border border-[#d99b43]/45 cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Reconnect</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToMainMenu}
              className="px-4 py-1.5 text-xs font-semibold text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>

        {/* Connection / Validation Error Banner */}
        {(onlineState.connectionError || onlineState.serverError) && (
          <div
            data-testid="online-error-banner"
            className="bg-[#231215] border border-red-400/50 px-4 py-2.5 text-xs text-[#fecaca] flex items-center justify-between gap-3"
          >
            <span>{onlineState.serverError || onlineState.connectionError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Player Identity & Element */}
          <div className="lg:col-span-4 flex flex-col gap-4 bg-[#090c12] border border-white/10 p-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-display text-xs font-bold tracking-widest text-[#d99b43] uppercase">
                Player Identity
              </span>
              <span className="font-mono-num text-[11px] text-[#fde68a]">Lv.{playerLevel}</span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="online-name-input" className="block text-[11px] text-[#9aa4b4]">
                Display Name (2–18 chars, server validated)
              </label>
              <div className="flex gap-1.5">
                <input
                  id="online-name-input"
                  data-testid="online-display-name-input"
                  type="text"
                  maxLength={18}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="flex-1 min-w-0 bg-[#121722] border border-white/15 px-3 py-1.5 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d99b43]"
                  placeholder="Enter display name"
                />
                <button
                  type="button"
                  data-testid="online-save-name-btn"
                  onClick={() => onSaveDisplayName(nameInput)}
                  className="px-3 py-1.5 text-xs font-display font-bold text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer shrink-0"
                >
                  Save
                </button>
              </div>
              {onlineState.playerId && (
                <div className="text-[10px] font-mono-num text-[#64748b] truncate">
                  Server ID: {onlineState.playerId}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-[#9aa4b4] uppercase tracking-wider font-semibold">
                Elemental Affinity
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ELEMENT_ORDER.map((el) => {
                  const meta = ELEMENT_DEFINITIONS[el];
                  const active = selectedElement === el;
                  return (
                    <button
                      key={el}
                      type="button"
                      data-testid={`online-element-${el}`}
                      onClick={() => onSelectElement(el)}
                      className={`p-2.5 text-left border flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#192233] border-[#d99b43] text-[#f3f0ea]'
                          : 'bg-[#0d1119] border-white/10 text-[#cbd5e1] hover:border-white/30'
                      }`}
                    >
                      <ElementGlyph element={el} size={20} />
                      <div className="min-w-0">
                        <div className="font-display text-xs font-bold truncate">{meta.name}</div>
                        <div className="text-[10px] text-[#9aa4b4] truncate">{meta.title}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Matchmaking, Private Rooms, History */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {/* Mode Navigation Tabs */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="tab-quick-match"
                onClick={() => setActiveTab('quick_match')}
                className={`py-2.5 px-3 flex items-center justify-center gap-2 font-display text-xs font-bold tracking-wider border cursor-pointer ${
                  activeTab === 'quick_match'
                    ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                    : 'bg-[#090c12] text-[#cbd5e1] border-white/15 hover:border-white/30'
                }`}
              >
                <Swords size={14} />
                <span>QUICK MATCH</span>
              </button>

              <button
                type="button"
                data-testid="tab-private-room"
                onClick={() => setActiveTab('private_room')}
                className={`py-2.5 px-3 flex items-center justify-center gap-2 font-display text-xs font-bold tracking-wider border cursor-pointer ${
                  activeTab === 'private_room'
                    ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                    : 'bg-[#090c12] text-[#cbd5e1] border-white/15 hover:border-white/30'
                }`}
              >
                <KeyRound size={14} />
                <span>PRIVATE ROOM</span>
              </button>

              <button
                type="button"
                data-testid="tab-online-history"
                onClick={() => setActiveTab('history')}
                className={`py-2.5 px-3 flex items-center justify-center gap-2 font-display text-xs font-bold tracking-wider border cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                    : 'bg-[#090c12] text-[#cbd5e1] border-white/15 hover:border-white/30'
                }`}
              >
                <History size={14} />
                <span>MATCH HISTORY</span>
              </button>
            </div>

            {/* TAB 1: QUICK MATCH */}
            {activeTab === 'quick_match' && (
              <div className="bg-[#090c12] border border-white/10 p-5 flex flex-col gap-4 min-h-[280px] justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#f3f0ea]">
                      1v1 Ranked Matchmaking
                    </h2>
                    <span className="font-mono-num text-xs text-[#9aa4b4]">
                      Sanctum Arena · 180s
                    </span>
                  </div>
                  <p className="text-xs text-[#9aa4b4] leading-relaxed">
                    Enter the live matchmaking queue to battle another connected player in real time.
                    Only genuine human opponents on the server are matched — never AI substitutes.
                  </p>
                </div>

                {onlineState.queueStatus === 'idle' ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      data-testid="quick-match-btn"
                      disabled={!isConnected || Boolean(room)}
                      onClick={onJoinQueue}
                      className="w-full py-3.5 font-display text-sm font-bold tracking-[0.16em] text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      FIND QUICK MATCH
                    </button>
                    {room && (
                      <p className="text-[11px] text-[#fbbf24]">
                        Leave private room {room.roomCode} before entering matchmaking.
                      </p>
                    )}
                  </div>
                ) : (
                  <div
                    data-testid="queue-status-card"
                    className="bg-[#111722] border border-[#d99b43]/50 p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-display tracking-widest text-[#d99b43] uppercase">
                          Queue Status
                        </div>
                        <div className="font-display text-base font-bold text-[#f7e1b5] mt-0.5">
                          {queueStatusLabel}
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div className="text-sm font-bold text-[#f3f0ea]">
                          {onlineState.queueWaitSeconds}s
                        </div>
                        <div className="text-[11px] text-[#9aa4b4]">
                          {onlineState.queueSize} in queue
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="cancel-queue-btn"
                      onClick={onLeaveQueue}
                      className="w-full py-2 text-xs font-semibold text-[#fca5a5] bg-[#1a1416] hover:bg-[#2a181c] border border-red-400/35 cursor-pointer"
                    >
                      Cancel Matchmaking
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: PRIVATE ROOMS */}
            {activeTab === 'private_room' && (
              <div className="bg-[#090c12] border border-white/10 p-5 flex flex-col gap-4 min-h-[280px]">
                {!room ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Create Private Room */}
                    <div className="bg-[#0d1119] border border-white/10 p-4 flex flex-col gap-3">
                      <div className="font-display text-sm font-bold text-[#f7e1b5]">
                        Create Private Match
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="room-arena-select" className="text-[11px] text-[#9aa4b4]">
                          Arena Court
                        </label>
                        <select
                          id="room-arena-select"
                          value={selectedArenaId}
                          onChange={(e) => setSelectedArenaId(e.target.value as MultiplayerArenaId)}
                          className="w-full bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
                        >
                          {MULTIPLAYER_ARENA_ORDER.map((id) => (
                            <option key={id} value={id}>
                              {MULTIPLAYER_ARENAS[id].name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="room-duration-select" className="text-[11px] text-[#9aa4b4]">
                          Match Timer
                        </label>
                        <select
                          id="room-duration-select"
                          value={selectedDuration}
                          onChange={(e) => setSelectedDuration(Number(e.target.value))}
                          className="w-full bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
                        >
                          <option value={120}>120s (2 Minutes)</option>
                          <option value={180}>180s (3 Minutes)</option>
                          <option value={240}>240s (4 Minutes)</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        data-testid="create-room-btn"
                        disabled={!isConnected}
                        onClick={() => onCreateRoom(selectedArenaId, selectedDuration)}
                        className="mt-auto py-2.5 font-display text-xs font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] disabled:opacity-45 cursor-pointer"
                      >
                        CREATE ROOM
                      </button>
                    </div>

                    {/* Join Private Room */}
                    <div className="bg-[#0d1119] border border-white/10 p-4 flex flex-col gap-3">
                      <div className="font-display text-sm font-bold text-[#f3f0ea]">
                        Join by Room Code
                      </div>
                      <p className="text-[11px] text-[#9aa4b4]">
                        Enter the 6-character code shared by the room host (2 players max per room).
                      </p>

                      <input
                        type="text"
                        data-testid="join-room-code-input"
                        maxLength={8}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="e.g. K7P3M9"
                        className="bg-[#121722] border border-white/15 px-3 py-2 font-mono-num text-base tracking-[0.25em] text-center uppercase text-[#f7e1b5] focus:outline-none focus:border-[#d99b43]"
                      />

                      <button
                        type="button"
                        data-testid="join-room-btn"
                        disabled={!isConnected || roomCodeInput.trim().length < 4}
                        onClick={() => onJoinRoom(roomCodeInput.trim())}
                        className="mt-auto py-2.5 font-display text-xs font-bold tracking-widest text-[#f3f0ea] bg-[#192233] hover:bg-[#233047] border border-[#d99b43]/50 disabled:opacity-45 cursor-pointer"
                      >
                        JOIN PRIVATE ROOM
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Active Private Room Lobby */
                  <div data-testid="private-room-lobby" className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-3">
                        <div>
                          <div className="text-[10px] uppercase tracking-widest text-[#9aa4b4]">
                            Room Code
                          </div>
                          <div
                            data-testid="room-code-display"
                            className="font-mono-num text-2xl font-extrabold tracking-[0.22em] text-[#f7e1b5]"
                          >
                            {room.roomCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyRoomCode(room.roomCode)}
                          className="px-2.5 py-1.5 bg-[#121722] border border-white/15 text-xs text-[#cbd5e1] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[#9aa4b4]">
                        <Users size={14} />
                        <span>{room.players.length} / 2 Duelists</span>
                      </div>
                    </div>

                    {/* Host Arena & Duration Config */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4] mb-1">
                          Arena
                        </div>
                        <select
                          disabled={!isHost}
                          value={room.config.arenaId}
                          onChange={(e) =>
                            onUpdateRoomConfig(
                              e.target.value as MultiplayerArenaId,
                              room.config.durationSeconds,
                            )
                          }
                          className="w-full bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea] disabled:opacity-75"
                        >
                          {MULTIPLAYER_ARENA_ORDER.map((id) => (
                            <option key={id} value={id}>
                              {MULTIPLAYER_ARENAS[id].name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4] mb-1">
                          Duration
                        </div>
                        <select
                          disabled={!isHost}
                          value={room.config.durationSeconds}
                          onChange={(e) =>
                            onUpdateRoomConfig(room.config.arenaId, Number(e.target.value))
                          }
                          className="w-full bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea] disabled:opacity-75"
                        >
                          <option value={120}>120s</option>
                          <option value={180}>180s</option>
                          <option value={240}>240s</option>
                        </select>
                      </div>
                    </div>

                    {/* 2 Player Slots */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[0, 1].map((slotIdx) => {
                        const member = room.players[slotIdx];
                        if (!member) {
                          return (
                            <div
                              key={slotIdx}
                              className="bg-[#0d1119] border border-dashed border-white/15 p-3.5 flex items-center justify-center text-xs text-[#64748b] min-h-[78px]"
                            >
                              Waiting for opponent to join with code {room.roomCode}...
                            </div>
                          );
                        }
                        const elMeta = ELEMENT_DEFINITIONS[member.element];
                        return (
                          <div
                            key={member.playerId}
                            className="bg-[#0d1119] border border-[#d99b43]/35 p-3 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ElementGlyph element={member.element} size={24} />
                              <div className="min-w-0">
                                <div className="font-display text-xs font-bold text-[#f3f0ea] truncate">
                                  {member.displayName}
                                  {member.playerId === onlineState.playerId ? ' (You)' : ''}
                                </div>
                                <div className="text-[11px] text-[#9aa4b4]">
                                  {member.isHost ? 'Host' : 'Guest'} · {elMeta.name} · Lv.{member.level}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold border ${
                                member.isReady
                                  ? 'bg-[#132a1e] border-[#4ade80]/50 text-[#4ade80]'
                                  : 'bg-[#1a1812] border-[#fbbf24]/40 text-[#fde68a]'
                              }`}
                            >
                              {member.isReady ? 'READY' : 'WAITING'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Room Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        data-testid="leave-room-btn"
                        onClick={onLeaveRoom}
                        className="px-4 py-2 text-xs font-semibold text-[#fca5a5] bg-[#161c28] hover:bg-[#23191d] border border-white/15 cursor-pointer"
                      >
                        Leave Room
                      </button>

                      <div className="flex items-center gap-2">
                        {!isHost && localMember && (
                          <button
                            type="button"
                            data-testid="room-ready-btn"
                            onClick={() => onSetRoomReady(!localMember.isReady)}
                            className={`px-5 py-2 font-display text-xs font-bold tracking-wider border cursor-pointer ${
                              localMember.isReady
                                ? 'bg-[#161c28] text-[#fde68a] border-[#d99b43]/50'
                                : 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                            }`}
                          >
                            {localMember.isReady ? 'CANCEL READY' : 'MARK READY'}
                          </button>
                        )}

                        {isHost && (
                          <button
                            type="button"
                            data-testid="room-start-btn"
                            disabled={!canHostStart}
                            onClick={onStartRoomMatch}
                            className="px-6 py-2 font-display text-xs font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                          >
                            START MATCH
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: LOCAL MATCH HISTORY */}
            {activeTab === 'history' && (
              <div
                data-testid="online-history-list"
                className="bg-[#090c12] border border-white/10 p-4 flex flex-col gap-3 min-h-[280px]"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-display text-sm font-bold text-[#f3f0ea]">
                    Recent Online Matches
                  </span>
                  <span className="text-[11px] text-[#9aa4b4] flex items-center gap-1">
                    <Shield size={12} /> Saved locally on this device
                  </span>
                </div>

                {matchHistory.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-[#64748b] py-10">
                    No completed online matches recorded on this device yet.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
                    {matchHistory.map((h) => (
                      <div
                        key={h.matchId}
                        className="bg-[#0d1119] border border-white/10 px-3 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ElementGlyph element={h.localElement} size={18} />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#f3f0ea] truncate">
                              vs {h.opponentName} ({ELEMENT_DEFINITIONS[h.opponentElement].name})
                            </div>
                            <div className="text-[10px] text-[#9aa4b4]">
                              {MULTIPLAYER_ARENAS[h.arenaId]?.name ?? h.arenaId} · {h.durationSeconds}s
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className="font-display font-bold"
                            style={{ color: h.won ? '#4ade80' : '#f87171' }}
                          >
                            {h.won ? 'VICTORY' : 'DEFEAT'}
                          </div>
                          <div className="font-mono-num text-[10px] text-[#9aa4b4]">
                            {h.damageDealt} dealt / {h.damageTaken} taken
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
