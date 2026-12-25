import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  RefreshCw,
  Shield,
  Swords,
  Trophy,
  Wifi,
} from 'lucide-react';
import type { ElementId } from '../core/types';
import type { OnlineClient, OnlineSessionState } from '../multiplayer/OnlineClient';
import {
  MULTIPLAYER_ARENA_ORDER,
  MULTIPLAYER_ARENAS,
  type MultiplayerArenaId,
} from '../../shared/ArenaConfigs';
import {
  PLACEMENT_MATCHES_REQUIRED,
  SEASON_CONFIG,
  getPlacementProgress,
  getRankForMmr,
  getRankProgressPct,
} from '../../shared/competitive';
import { ElementGlyph } from '../UI/ElementGlyph';

interface RankedPanelProps {
  selectedElement: ElementId;
  selectedArenaId: MultiplayerArenaId;
  onlineClient: OnlineClient;
  onlineState: OnlineSessionState;
  onSelectArena: (arenaId: MultiplayerArenaId) => void;
  onConnect: () => void;
  onBack: () => void;
  onOpenLeaderboard: () => void;
}

export function RankedPanel({
  selectedElement,
  selectedArenaId,
  onlineClient,
  onlineState,
  onSelectArena,
  onConnect,
  onBack,
  onOpenLeaderboard,
}: RankedPanelProps) {
  const [arenaChoice, setArenaChoice] = useState<MultiplayerArenaId>(selectedArenaId);

  const connected =
    onlineState.connectionStatus === 'connected' ||
    onlineState.connectionStatus === 'unstable';
  const mmr = onlineState.profile?.mmr ?? 1000;
  const rank = getRankForMmr(mmr);
  const rankPct = getRankProgressPct(mmr);
  const placement = getPlacementProgress(
    onlineState.profile ?? { rankedWins: 0, rankedLosses: 0, rankedDraws: 0 },
  );
  const inQueue = onlineState.queueStatus === 'queued' && onlineState.queueMode === 'ranked';

  useEffect(() => {
    if (connected) {
      onlineClient.requestLiveMatches();
    }
  }, [connected, onlineClient]);

  const handleToggleQueue = () => {
    if (!connected) {
      onConnect();
      return;
    }
    if (inQueue) {
      onlineClient.leaveQueue();
    } else {
      onlineClient.joinQueue('ranked', arenaChoice);
    }
  };

  return (
    <div
      className="fixed inset-0 z-20 bg-[#080c14]/92 overflow-y-auto ea-scroll p-4 sm:p-6"
      data-testid="ranked-panel"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 bg-[#101824] hover:bg-[#1b293b] border border-white/15 text-[#f3f0ea] text-xs font-display font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f7e1b5] uppercase flex items-center gap-2">
                <Shield size={18} className="text-[#38bdf8]" />
                <span>Ranked 1v1 Arena</span>
              </h1>
              <p className="text-xs text-[#9aa4b4]">
                {SEASON_CONFIG.label} · Rating-proximity matchmaking · Server-validated MMR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="px-3 py-2 bg-[#101824] hover:bg-[#1b293b] border border-[#d99b43]/40 text-[#f7e1b5] text-xs font-display font-bold uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Trophy size={14} className="text-[#d99b43]" />
            <span>Seasonal Leaderboard</span>
          </button>
        </div>

        {/* Connection Banner */}
        {!connected && (
          <div className="bg-[#161c28] border border-[#d99b43]/45 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#e2e8f0] flex items-center gap-2">
              <Wifi size={15} className="text-[#d99b43]" />
              <span>Connect to the multiplayer server to enter Ranked matchmaking or watch live matches.</span>
            </div>
            <button
              type="button"
              onClick={onConnect}
              className="px-3.5 py-1.5 bg-[#d99b43] hover:bg-[#e5a852] text-[#0b0d12] text-xs font-display font-bold uppercase cursor-pointer"
            >
              Connect Server
            </button>
          </div>
        )}

        {/* Rank Summary & Queue Control */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 bg-[#0d1119] border border-white/12 p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-display uppercase tracking-widest text-[#9aa4b4]">
                  Current Division
                </div>
                <div
                  className="font-display text-2xl font-bold mt-0.5"
                  style={{ color: rank.colorHex }}
                >
                  {rank.label}
                </div>
                <div className="font-mono-num text-sm text-[#f7e1b5] mt-1">
                  {mmr} MMR · Peak {onlineState.profile?.peakMmr ?? mmr}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-display uppercase tracking-widest text-[#9aa4b4]">
                  Placements
                </div>
                <div className="font-mono-num text-lg font-bold text-[#f3f0ea]">
                  {placement.completed} / {PLACEMENT_MATCHES_REQUIRED}
                </div>
                <div className="text-[10px] text-[#7dd3fc]">
                  {placement.inPlacement ? 'Calibrating (K=48)' : 'Calibrated'}
                </div>
              </div>
            </div>

            {/* Division Progress */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-[#cbd5e1]">
                <span>Division Progress</span>
                <span className="font-mono-num">{rankPct}%</span>
              </div>
              <div className="h-2.5 bg-[#161c28] border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{ width: `${rankPct}%`, backgroundColor: rank.colorHex }}
                />
              </div>
            </div>

            {/* Placement Tracker Steps */}
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: PLACEMENT_MATCHES_REQUIRED }).map((_, i) => {
                const done = i < placement.completed;
                return (
                  <div
                    key={i}
                    className={`h-2 border ${
                      done
                        ? 'bg-[#38bdf8] border-[#7dd3fc]'
                        : 'bg-[#090c12] border-white/15'
                    }`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-center">
              <div className="bg-[#090c12] border border-white/10 p-2.5">
                <div className="text-[10px] uppercase text-[#9aa4b4]">Ranked W/L</div>
                <div className="font-mono-num text-sm font-bold text-[#f3f0ea] mt-0.5">
                  {onlineState.profile?.rankedWins ?? 0} / {onlineState.profile?.rankedLosses ?? 0}
                </div>
              </div>
              <div className="bg-[#090c12] border border-white/10 p-2.5">
                <div className="text-[10px] uppercase text-[#9aa4b4]">Draws</div>
                <div className="font-mono-num text-sm font-bold text-[#f3f0ea] mt-0.5">
                  {onlineState.profile?.rankedDraws ?? 0}
                </div>
              </div>
              <div className="bg-[#090c12] border border-white/10 p-2.5">
                <div className="text-[10px] uppercase text-[#9aa4b4]">Best Combo</div>
                <div className="font-mono-num text-sm font-bold text-[#4ade80] mt-0.5">
                  {onlineState.profile?.maxCombo ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* Queue Card */}
          <div className="lg:col-span-2 bg-[#0d1119] border border-[#d99b43]/35 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="text-xs font-display font-bold uppercase tracking-widest text-[#d99b43]">
                Matchmaking Queue
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#9aa4b4] mb-1">
                  Preferred Arena
                </label>
                <select
                  value={arenaChoice}
                  onChange={(e) => {
                    const next = e.target.value as MultiplayerArenaId;
                    setArenaChoice(next);
                    onSelectArena(next);
                  }}
                  disabled={inQueue}
                  className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea] focus:outline-none focus:border-[#d99b43]"
                >
                  {MULTIPLAYER_ARENA_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {MULTIPLAYER_ARENAS[id].name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bg-[#090c12] border border-white/10 p-3 flex items-center gap-2.5">
                <ElementGlyph element={selectedElement} size={22} />
                <div className="text-xs">
                  <div className="font-display font-bold text-[#f3f0ea] uppercase">
                    {selectedElement}
                  </div>
                  <div className="text-[10px] text-[#9aa4b4]">
                    Window expands automatically while searching
                  </div>
                </div>
              </div>
              {inQueue && (
                <div className="bg-[#162235] border border-[#38bdf8]/60 p-3 text-center">
                  <div className="text-xs font-display font-bold text-[#7dd3fc] uppercase">
                    Searching for Ranked Opponent...
                  </div>
                  <div className="font-mono-num text-xs text-[#cbd5e1] mt-1">
                    Wait: {onlineState.queueWaitSeconds}s · Queue: {onlineState.queueSize}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="ranked-queue-btn"
              onClick={handleToggleQueue}
              className={`w-full py-3 font-display text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer ${
                inQueue
                  ? 'bg-[#7f1d1d] hover:bg-[#991b1b] text-[#fecaca] border border-[#ef4444]'
                  : 'bg-[#d99b43] hover:bg-[#e8ae58] text-[#0b0d12]'
              }`}
            >
              <Swords size={15} />
              <span>
                {!connected
                  ? 'Connect to Queue'
                  : inQueue
                    ? 'Cancel Search'
                    : 'Find Ranked Match'}
              </span>
            </button>
          </div>
        </div>

        {/* Live Matches / Spectator Browser */}
        <div
          className="bg-[#0d1119] border border-white/12 p-4 sm:p-5 flex flex-col gap-3"
          data-testid="spectate-browser"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-widest text-[#7dd3fc] flex items-center gap-2">
              <Eye size={15} />
              <span>Live Matches · Spectator Mode</span>
            </h2>
            <button
              type="button"
              disabled={!connected}
              onClick={() => onlineClient.requestLiveMatches()}
              className="px-2.5 py-1.5 bg-[#161c28] hover:bg-[#1f2937] border border-white/15 text-[11px] text-[#cbd5e1] flex items-center gap-1 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>Refresh</span>
            </button>
          </div>

          {onlineState.liveMatches.length === 0 ? (
            <div className="py-8 text-center bg-[#090c12] border border-white/10 text-xs text-[#9aa4b4]">
              {connected
                ? 'No live online matches right now. Start a Ranked duel or private room to appear here.'
                : 'Connect to the multiplayer server to browse live matches.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {onlineState.liveMatches.map((m) => (
                <div
                  key={m.matchId}
                  className="bg-[#090c12] border border-white/12 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-display uppercase tracking-widest text-[#d99b43]">
                      {m.queueMode} · {MULTIPLAYER_ARENAS[m.arenaId]?.name ?? m.arenaId}
                    </div>
                    <div className="text-xs font-semibold text-[#f3f0ea] mt-1 truncate">
                      {m.players[0].displayName} ({m.players[0].mmr ?? 1000}) vs{' '}
                      {m.players[1].displayName} ({m.players[1].mmr ?? 1000})
                    </div>
                    <div className="text-[10px] text-[#9aa4b4] mt-0.5 font-mono-num">
                      {Math.floor(m.timeRemaining)}s left · {m.spectatorCount} watching
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onlineClient.spectateJoin(m.matchId)}
                    className="px-3 py-2 bg-[#1b293b] hover:bg-[#273a54] border border-[#38bdf8]/60 text-[#e0f2fe] text-[11px] font-display font-bold uppercase flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Eye size={13} />
                    <span>Watch</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
