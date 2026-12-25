import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Play,
  Plus,
  RefreshCw,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { OnlineClient, OnlineSessionState } from '../multiplayer/OnlineClient';
import {
  MULTIPLAYER_ARENA_ORDER,
  MULTIPLAYER_ARENAS,
  type MultiplayerArenaId,
} from '../../shared/ArenaConfigs';
import type { SchoolTournament } from '../../shared/competitive';

interface TournamentsPanelProps {
  schoolAffiliation: string;
  onlineClient: OnlineClient;
  onlineState: OnlineSessionState;
  onConnect: () => void;
  onBack: () => void;
}

export function TournamentsPanel({
  schoolAffiliation,
  onlineClient,
  onlineState,
  onConnect,
  onBack,
}: TournamentsPanelProps) {
  const [name, setName] = useState('');
  const [arenaId, setArenaId] = useState<MultiplayerArenaId>('elemental_temple');
  const [maxParticipants, setMaxParticipants] = useState<4 | 8>(4);

  const connected =
    onlineState.connectionStatus === 'connected' ||
    onlineState.connectionStatus === 'unstable';
  const myAccountId = onlineState.accountId;

  useEffect(() => {
    if (connected) {
      onlineClient.requestCommunityState();
    }
  }, [connected, onlineClient]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected || name.trim().length < 3) return;
    onlineClient.createTournament({
      name: name.trim(),
      schoolTag: schoolAffiliation || 'Sanctuary',
      arenaId,
      maxParticipants,
    });
    setName('');
  };

  const renderBracket = (t: SchoolTournament) => {
    const roundNums = Array.from(new Set(t.bracket.map((b) => b.round))).sort((a, b) => a - b);
    const totalRounds = t.maxParticipants === 8 ? 3 : 2;
    const roundLabel = (r: number) => {
      if (r === totalRounds) return 'Finals';
      if (r === totalRounds - 1) return 'Semifinals';
      return `Round ${r}`;
    };

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
        {roundNums.map((r) => (
          <div key={r} className="space-y-2">
            <div className="text-[10px] font-display font-bold uppercase tracking-widest text-[#d99b43]">
              {roundLabel(r)}
            </div>
            {t.bracket
              .filter((s) => s.round === r)
              .map((slot) => {
                const isParticipant =
                  Boolean(myAccountId) &&
                  (slot.playerAId === myAccountId || slot.playerBId === myAccountId);
                const canLaunch =
                  t.status === 'in_progress' &&
                  slot.status === 'ready' &&
                  Boolean(slot.playerAId) &&
                  Boolean(slot.playerBId) &&
                  isParticipant;
                return (
                  <div
                    key={slot.id}
                    className="bg-[#090c12] border border-white/12 p-2.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={
                          slot.winnerId && slot.winnerId === slot.playerAId
                            ? 'text-[#4ade80] font-bold'
                            : 'text-[#e2e8f0]'
                        }
                      >
                        {slot.playerAName ?? 'TBD'}
                      </span>
                      <span className="text-[#64748b] text-[10px]">vs</span>
                      <span
                        className={
                          slot.winnerId && slot.winnerId === slot.playerBId
                            ? 'text-[#4ade80] font-bold'
                            : 'text-[#e2e8f0]'
                        }
                      >
                        {slot.playerBName ?? 'TBD'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#9aa4b4]">
                      <span className="uppercase">{slot.status.replace('_', ' ')}</span>
                      {canLaunch && (
                        <button
                          type="button"
                          onClick={() => onlineClient.launchTournamentMatch(t.id, slot.id)}
                          className="px-2 py-0.5 bg-[#d99b43] hover:bg-[#e7ac58] text-[#0b0d12] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                        >
                          <Swords size={10} />
                          <span>Play Match</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-20 bg-[#080c14]/92 overflow-y-auto ea-scroll p-4 sm:p-6"
      data-testid="tournaments-panel"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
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
                <Trophy size={18} className="text-[#d99b43]" />
                <span>Tournaments</span>
              </h1>
              <p className="text-xs text-[#9aa4b4]">
                Server-validated brackets · Semifinals & Finals · Real 1v1 matches auto-advance winners
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!connected}
            onClick={() => onlineClient.requestCommunityState()}
            className="px-3 py-2 bg-[#101824] hover:bg-[#1b293b] border border-white/15 text-[#cbd5e1] text-xs flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Create Tournament Form */}
        <form
          onSubmit={handleCreate}
          className="bg-[#0d1119] border border-white/12 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div className="md:col-span-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9aa4b4] mb-1">
              Tournament Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Autumn Sanctuary Cup"
              className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea] focus:outline-none focus:border-[#d99b43]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#9aa4b4] mb-1">
              Arena
            </label>
            <select
              value={arenaId}
              onChange={(e) => setArenaId(e.target.value as MultiplayerArenaId)}
              className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea]"
            >
              {MULTIPLAYER_ARENA_ORDER.map((id) => (
                <option key={id} value={id}>
                  {MULTIPLAYER_ARENAS[id].name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#9aa4b4] mb-1">
              Bracket Size
            </label>
            <select
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value) as 4 | 8)}
              className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea]"
            >
              <option value={4}>4 Players (Semis → Final)</option>
              <option value={8}>8 Players (QF → SF → Final)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={connected && name.trim().length < 3}
            onClick={(e) => {
              if (!connected) {
                e.preventDefault();
                onConnect();
              }
            }}
            className="py-2 px-4 bg-[#d99b43] hover:bg-[#e8ae58] disabled:opacity-45 text-[#0b0d12] font-display text-xs font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>{connected ? 'Create Bracket' : 'Connect Server'}</span>
          </button>
        </form>

        {/* Tournament List */}
        {onlineState.tournaments.length === 0 ? (
          <div className="bg-[#0d1119] border border-white/10 py-12 text-center text-xs text-[#9aa4b4]">
            {connected
              ? 'No active or past tournaments yet. Create the first bracket above.'
              : 'Connect to the multiplayer server to browse and join tournaments.'}
          </div>
        ) : (
          <div className="space-y-4">
            {onlineState.tournaments.map((t) => {
              const joined = Boolean(
                myAccountId && t.participants.some((p) => p.accountId === myAccountId),
              );
              const isCreator = !t.creatorAccountId || t.creatorAccountId === myAccountId;
              return (
                <div
                  key={t.id}
                  className="bg-[#0d1119] border border-white/12 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#f7e1b5]">
                          {t.name}
                        </span>
                        <span
                          className={`text-[10px] font-display font-bold uppercase px-1.5 py-0.5 border ${
                            t.status === 'completed'
                              ? 'border-[#4ade80] text-[#4ade80]'
                              : t.status === 'in_progress'
                                ? 'border-[#38bdf8] text-[#7dd3fc]'
                                : 'border-[#d99b43] text-[#d99b43]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9aa4b4] flex flex-wrap items-center gap-3 mt-1">
                        <span className="flex items-center gap-1">
                          <Users size={11} />
                          {t.participants.length}/{t.maxParticipants}
                        </span>
                        <span>{MULTIPLAYER_ARENAS[t.arenaId]?.name ?? t.arenaId}</span>
                        <span className="flex items-center gap-1">
                          <Calendar size={11} />
                          {t.scheduledAt
                            ? new Date(t.scheduledAt).toLocaleString()
                            : new Date(t.createdAt).toLocaleDateString()}
                        </span>
                        {t.winnerDisplayName && (
                          <span className="text-[#4ade80] font-bold">
                            Champion: {t.winnerDisplayName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {t.status === 'registration' && !joined && connected && (
                        <button
                          type="button"
                          onClick={() => onlineClient.joinTournament(t.id)}
                          className="px-3 py-1.5 bg-[#1b293b] hover:bg-[#273a54] border border-[#38bdf8]/60 text-[#e0f2fe] text-xs font-display font-bold uppercase cursor-pointer"
                        >
                          Register
                        </button>
                      )}
                      {t.status === 'registration' &&
                        t.participants.length >= 2 &&
                        isCreator &&
                        connected && (
                          <button
                            type="button"
                            onClick={() => onlineClient.startTournament(t.id)}
                            className="px-3 py-1.5 bg-[#d99b43] hover:bg-[#e8ae58] text-[#0b0d12] text-xs font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                          >
                            <Play size={12} />
                            <span>Start</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {t.bracket.length > 0 && renderBracket(t)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
