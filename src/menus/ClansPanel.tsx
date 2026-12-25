import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { OnlineClient, OnlineSessionState } from '../multiplayer/OnlineClient';
import { CLAN_EMBLEMS, type ClanEmblemId } from '../../shared/competitive';

interface ClansPanelProps {
  onlineClient: OnlineClient;
  onlineState: OnlineSessionState;
  onConnect: () => void;
  onBack: () => void;
}

export function ClansPanel({
  onlineClient,
  onlineState,
  onConnect,
  onBack,
}: ClansPanelProps) {
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');
  const [emblemId, setEmblemId] = useState<ClanEmblemId>('flame');
  const [inviteId, setInviteId] = useState('');

  const connected =
    onlineState.connectionStatus === 'connected' ||
    onlineState.connectionStatus === 'unstable';
  const myClan = onlineState.myClan;
  const myAccountId = onlineState.accountId;
  const isLeader = Boolean(myClan && myAccountId && myClan.leaderAccountId === myAccountId);

  useEffect(() => {
    if (connected) {
      onlineClient.requestClansState();
    }
  }, [connected, onlineClient]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected || name.trim().length < 3 || tag.trim().length < 2) return;
    onlineClient.createClan({
      name: name.trim(),
      tag: tag.trim().toUpperCase(),
      emblemId,
      description: description.trim(),
    });
    setName('');
    setTag('');
    setDescription('');
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected || !inviteId.trim()) return;
    onlineClient.inviteToClan(inviteId.trim());
    setInviteId('');
  };

  const emblemMeta = (id: ClanEmblemId) =>
    CLAN_EMBLEMS.find((e) => e.id === id) ?? CLAN_EMBLEMS[0];

  return (
    <div
      className="fixed inset-0 z-20 bg-[#080c14]/94 overflow-y-auto ea-scroll p-4 sm:p-6"
      data-testid="clans-panel"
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
                <Users size={18} className="text-[#a78bfa]" />
                <span>Clans & Guilds</span>
              </h1>
              <p className="text-xs text-[#9aa4b4]">
                Persistent guild rosters, invitations, server-enforced roles & clan rankings
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!connected}
            onClick={() => onlineClient.requestClansState()}
            className="px-3 py-2 bg-[#101824] hover:bg-[#1b293b] border border-white/15 text-[#cbd5e1] text-xs flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Pending Invitations */}
        {onlineState.clanInvites.length > 0 && (
          <div className="bg-[#161c28] border border-[#38bdf8]/45 p-4 space-y-2.5">
            <div className="text-xs font-display font-bold uppercase tracking-widest text-[#7dd3fc]">
              Pending Clan Invitations
            </div>
            {onlineState.clanInvites.map((inv) => (
              <div
                key={inv.id}
                className="bg-[#090c12] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="text-xs text-[#e2e8f0]">
                  <span className="font-display font-bold text-[#f7e1b5]">
                    [{inv.clanTag}] {inv.clanName}
                  </span>{' '}
                  <span className="text-[#9aa4b4]">invited by {inv.inviterName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onlineClient.respondClanInvite(inv.id, true)}
                    className="px-2.5 py-1 bg-[#14532d] hover:bg-[#166534] border border-[#4ade80]/60 text-[#dcfce7] text-[11px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <Check size={12} />
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onlineClient.respondClanInvite(inv.id, false)}
                    className="px-2.5 py-1 bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#f87171]/60 text-[#fecaca] text-[11px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <X size={12} />
                    <span>Decline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: My Clan OR Create Clan */}
          {myClan ? (
            <div className="bg-[#0d1119] border border-[#d99b43]/40 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 flex items-center justify-center border font-display text-xs font-bold"
                      style={{
                        borderColor: emblemMeta(myClan.emblemId).colorHex,
                        color: emblemMeta(myClan.emblemId).colorHex,
                      }}
                    >
                      <Shield size={14} />
                    </span>
                    <div>
                      <div className="font-display text-lg font-bold text-[#f8fafc]">
                        [{myClan.tag}] {myClan.name}
                      </div>
                      <div className="text-[11px] text-[#9aa4b4]">
                        {myClan.description || 'Sanctuary Guild'}
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onlineClient.leaveClan()}
                  className="px-2.5 py-1.5 bg-[#1b1214] hover:bg-[#3f1d22] border border-[#ef4444]/40 text-[#fca5a5] text-[11px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  <LogOut size={12} />
                  <span>Leave</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#090c12] border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-[#9aa4b4]">Clan Rating</div>
                  <div className="font-mono-num text-sm font-bold text-[#f7e1b5]">
                    {myClan.rating}
                  </div>
                </div>
                <div className="bg-[#090c12] border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-[#9aa4b4]">Wins</div>
                  <div className="font-mono-num text-sm font-bold text-[#4ade80]">
                    {myClan.totalWins}
                  </div>
                </div>
                <div className="bg-[#090c12] border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-[#9aa4b4]">Losses</div>
                  <div className="font-mono-num text-sm font-bold text-[#f87171]">
                    {myClan.totalLosses}
                  </div>
                </div>
              </div>

              {/* Member Roster */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-display uppercase tracking-widest text-[#9aa4b4]">
                  Members ({myClan.members.length})
                </div>
                <div className="divide-y divide-white/5 border border-white/10 bg-[#090c12]">
                  {myClan.members.map((m) => (
                    <div
                      key={m.accountId}
                      className="px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {m.role === 'leader' && (
                          <Crown size={12} className="text-[#d99b43]" />
                        )}
                        <span className="font-semibold text-[#f1f5f9]">{m.displayName}</span>
                        <span className="text-[10px] uppercase text-[#9aa4b4]">{m.role}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-[11px] text-[#7dd3fc]">
                          {m.mmr} MMR
                        </span>
                        {isLeader && m.accountId !== myAccountId && (
                          <button
                            type="button"
                            onClick={() => onlineClient.kickClanMember(m.accountId)}
                            className="p-1 text-[#f87171] hover:bg-[#3f1d22] cursor-pointer"
                            title="Kick member"
                          >
                            <UserMinus size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Leader Invite */}
              {isLeader && (
                <form onSubmit={handleInvite} className="flex gap-2">
                  <input
                    value={inviteId}
                    onChange={(e) => setInviteId(e.target.value)}
                    placeholder="Invite by Account ID..."
                    className="flex-1 bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 bg-[#d99b43] hover:bg-[#e7ac58] text-[#0b0d12] text-xs font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus size={13} />
                    <span>Invite</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleCreate}
              className="bg-[#0d1119] border border-white/12 p-5 space-y-3"
            >
              <div className="text-xs font-display font-bold uppercase tracking-widest text-[#d99b43]">
                Create a Clan
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-[10px] uppercase text-[#9aa4b4] mb-1">
                    Clan Name
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Solar Vanguard"
                    maxLength={28}
                    className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#9aa4b4] mb-1">
                    Tag (2-5)
                  </label>
                  <input
                    value={tag}
                    onChange={(e) => setTag(e.target.value.toUpperCase())}
                    placeholder="SOL"
                    maxLength={5}
                    className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea] uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#9aa4b4] mb-1">
                  Emblem
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {CLAN_EMBLEMS.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => setEmblemId(em.id)}
                      className={`p-2 border text-[10px] font-display font-bold uppercase cursor-pointer ${
                        emblemId === em.id
                          ? 'bg-[#192233]'
                          : 'bg-[#090c12] border-white/10'
                      }`}
                      style={{
                        borderColor: emblemId === em.id ? em.colorHex : undefined,
                        color: em.colorHex,
                      }}
                    >
                      {em.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#9aa4b4] mb-1">
                  Description
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Elemental duelists united for ranked climbs."
                  maxLength={120}
                  className="w-full bg-[#090c12] border border-white/15 px-3 py-2 text-xs text-[#f3f0ea]"
                />
              </div>
              <button
                type="submit"
                onClick={(e) => {
                  if (!connected) {
                    e.preventDefault();
                    onConnect();
                  }
                }}
                disabled={connected && (name.trim().length < 3 || tag.trim().length < 2)}
                className="w-full py-2.5 bg-[#d99b43] hover:bg-[#e7ac58] disabled:opacity-45 text-[#0b0d12] font-display text-xs font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                <span>{connected ? 'Found Clan' : 'Connect Server to Create'}</span>
              </button>
            </form>
          )}

          {/* Right: Clan Leaderboard */}
          <div className="bg-[#0d1119] border border-white/12 p-5 space-y-3">
            <div className="text-xs font-display font-bold uppercase tracking-widest text-[#7dd3fc]">
              Clan Leaderboard
            </div>
            {onlineState.clanLeaderboard.length === 0 ? (
              <div className="py-10 text-center bg-[#090c12] border border-white/10 text-xs text-[#9aa4b4]">
                {connected
                  ? 'No clans founded yet. Be the first to lead the sanctuary.'
                  : 'Connect to view live clan rankings.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] font-display uppercase text-[#9aa4b4]">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-2">Clan</th>
                      <th className="py-2 pr-2 text-right">Members</th>
                      <th className="py-2 pr-2 text-right">W/L</th>
                      <th className="py-2 text-right">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {onlineState.clanLeaderboard.map((c) => (
                      <tr key={c.clanId}>
                        <td className="py-2 pr-2 font-mono-num text-[#d99b43] font-bold">
                          {c.rank}
                        </td>
                        <td className="py-2 pr-2">
                          <span className="text-[#38bdf8] font-bold">[{c.tag}]</span>{' '}
                          <span className="text-[#f1f5f9]">{c.name}</span>
                        </td>
                        <td className="py-2 pr-2 text-right font-mono-num text-[#cbd5e1]">
                          {c.memberCount}
                        </td>
                        <td className="py-2 pr-2 text-right font-mono-num text-[#cbd5e1]">
                          {c.wins}-{c.losses}
                        </td>
                        <td className="py-2 text-right font-mono-num font-bold text-[#f7e1b5]">
                          {c.rating}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
