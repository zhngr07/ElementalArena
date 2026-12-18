import { useState } from 'react';
import { Megaphone, ShieldAlert, Swords, UserPlus } from 'lucide-react';
import type {
  PlayerReportRecord,
  SchoolAnnouncement,
  SchoolTournament,
} from '../../shared/competitive';
import { MULTIPLAYER_ARENAS, MULTIPLAYER_ARENA_ORDER, type MultiplayerArenaId } from '../../shared/ArenaConfigs';

interface CommunityPanelProps {
  connected: boolean;
  localAccountId: string | null;
  schoolTag: string;
  friends: string[];
  blockedIds: string[];
  announcements: SchoolAnnouncement[];
  tournaments: SchoolTournament[];
  onRefresh: () => void;
  onCreateAnnouncement: (args: {
    title: string;
    body: string;
    category: SchoolAnnouncement['category'];
    schoolTag: string;
  }) => void;
  onCreateTournament: (args: {
    name: string;
    schoolTag: string;
    arenaId: MultiplayerArenaId;
    maxParticipants: 4 | 8;
  }) => void;
  onJoinTournament: (tournamentId: string) => void;
  onStartTournament: (tournamentId: string) => void;
  onAddFriend: (accountId: string) => void;
  onBlockPlayer: (accountId: string) => void;
  onReportPlayer: (args: {
    reportedAccountId: string;
    reportedDisplayName: string;
    reason: PlayerReportRecord['reason'];
    details: string;
  }) => void;
}

export function CommunityPanel({
  connected,
  localAccountId,
  schoolTag,
  friends,
  blockedIds,
  announcements,
  tournaments,
  onRefresh,
  onCreateAnnouncement,
  onCreateTournament,
  onJoinTournament,
  onStartTournament,
  onAddFriend,
  onBlockPlayer,
  onReportPlayer,
}: CommunityPanelProps) {
  const effectiveSchool = schoolTag.trim() || 'OQU School';

  // Tournament creation form
  const [tName, setTName] = useState('');
  const [tArena, setTArena] = useState<MultiplayerArenaId>('elemental_temple');
  const [tMax, setTMax] = useState<4 | 8>(4);

  // Announcement creation form
  const [aTitle, setATitle] = useState('');
  const [aBody, setABody] = useState('');
  const [aCat, setACat] = useState<SchoolAnnouncement['category']>('community');

  // Social / Safety forms
  const [friendInput, setFriendInput] = useState('');
  const [reportAccId, setReportAccId] = useState('');
  const [reportName, setReportName] = useState('');
  const [reportReason, setReportReason] = useState<PlayerReportRecord['reason']>('harassment');
  const [reportDetails, setReportDetails] = useState('');

  return (
    <div className="bg-[#0d1119] border border-white/10 p-5 flex flex-col gap-5" data-testid="community-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-sm font-bold tracking-widest text-[#7dd3fc]">
            {effectiveSchool.toUpperCase()} COMMUNITY HUB
          </h2>
          <p className="text-[11px] text-[#9aa4b4] mt-0.5">
            Real server-backed foundation for tournaments, announcements, friends, and player safety. No placeholder students are pre-populated.
          </p>
        </div>
        <button
          type="button"
          disabled={!connected}
          onClick={onRefresh}
          className="px-3 py-1.5 text-xs bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#cbd5e1] disabled:opacity-45 cursor-pointer"
        >
          Sync Community
        </button>
      </div>

      {/* Tournaments */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-display font-bold tracking-widest text-[#d99b43]">
          <Swords size={15} />
          <span>TOURNAMENTS</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-[#090c12] border border-white/10 p-3">
          <input
            type="text"
            value={tName}
            onChange={(e) => setTName(e.target.value)}
            maxLength={36}
            placeholder="Tournament name"
            className="md:col-span-1 bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          />
          <select
            value={tArena}
            onChange={(e) => setTArena(e.target.value as MultiplayerArenaId)}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          >
            {MULTIPLAYER_ARENA_ORDER.map((id) => (
              <option key={id} value={id}>
                {MULTIPLAYER_ARENAS[id].name}
              </option>
            ))}
          </select>
          <select
            value={tMax}
            onChange={(e) => setTMax(Number(e.target.value) as 4 | 8)}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          >
            <option value={4}>4 Players</option>
            <option value={8}>8 Players</option>
          </select>
          <button
            type="button"
            disabled={!connected || tName.trim().length < 3}
            onClick={() => {
              onCreateTournament({
                name: tName.trim(),
                schoolTag: effectiveSchool,
                arenaId: tArena,
                maxParticipants: tMax,
              });
              setTName('');
            }}
            className="bg-[#d99b43] hover:bg-[#eab35e] text-[#0b0d12] font-display text-xs font-bold py-2 disabled:opacity-45 cursor-pointer"
          >
            CREATE
          </button>
        </div>

        {tournaments.length === 0 ? (
          <div className="p-4 text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10">
            No tournaments posted yet. Create one above to start registration.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tournaments.map((t) => {
              const joined = Boolean(
                localAccountId && t.participants.some((p) => p.accountId === localAccountId),
              );
              const canStart = t.status === 'registration' && t.participants.length >= 2;
              return (
                <div key={t.id} className="bg-[#090c12] border border-white/10 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-xs font-bold text-[#f3f0ea]">{t.name}</div>
                      <div className="text-[10px] text-[#9aa4b4]">
                        {t.schoolTag} · {MULTIPLAYER_ARENAS[t.arenaId]?.name ?? t.arenaId} ·{' '}
                        {t.participants.length}/{t.maxParticipants}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-[#161c28] border border-white/15 text-[#7dd3fc]">
                      {t.status}
                    </span>
                  </div>
                  {t.winnerAccountId && (
                    <div className="text-[11px] text-[#4ade80] font-semibold">
                      Champion:{' '}
                      {t.participants.find((p) => p.accountId === t.winnerAccountId)?.displayName ??
                        t.winnerAccountId}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {t.status === 'registration' && !joined && (
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => onJoinTournament(t.id)}
                        className="px-3 py-1 text-[11px] font-bold bg-[#38bdf8] text-[#0b0d12] cursor-pointer disabled:opacity-45"
                      >
                        Join Bracket
                      </button>
                    )}
                    {canStart && (
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => onStartTournament(t.id)}
                        className="px-3 py-1 text-[11px] font-bold bg-[#d99b43] text-[#0b0d12] cursor-pointer disabled:opacity-45"
                      >
                        Start Tournament
                      </button>
                    )}
                  </div>
                  {t.bracket.length > 0 && (
                    <div className="border-t border-white/10 pt-2 space-y-1">
                      {t.bracket.map((m) => (
                        <div key={m.id} className="text-[10px] text-[#cbd5e1] flex justify-between">
                          <span>R{m.round}: {m.playerAName ?? 'TBD'} vs {m.playerBName ?? 'BYE'}</span>
                          <span className="text-[#fde68a]">
                            {m.winnerId
                              ? `Win: ${m.winnerName ?? (m.winnerId === m.playerAId ? m.playerAName : m.playerBName)}`
                              : 'Pending'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Announcements */}
      <div className="space-y-3 pt-2 border-t border-white/10">
        <div className="flex items-center gap-2 text-xs font-display font-bold tracking-widest text-[#7dd3fc]">
          <Megaphone size={15} />
          <span>ANNOUNCEMENTS</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-[#090c12] border border-white/10 p-3">
          <input
            type="text"
            value={aTitle}
            onChange={(e) => setATitle(e.target.value)}
            maxLength={60}
            placeholder="Announcement title"
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          />
          <input
            type="text"
            value={aBody}
            onChange={(e) => setABody(e.target.value)}
            maxLength={220}
            placeholder="Message details..."
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          />
          <select
            value={aCat}
            onChange={(e) => setACat(e.target.value as SchoolAnnouncement['category'])}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          >
            <option value="community">Community</option>
            <option value="tournament">Tournament</option>
            <option value="update">Update</option>
            <option value="maintenance">Maintenance</option>
          </select>
          <button
            type="button"
            disabled={!connected || aTitle.trim().length < 3 || aBody.trim().length < 4}
            onClick={() => {
              onCreateAnnouncement({
                title: aTitle.trim(),
                body: aBody.trim(),
                category: aCat,
                schoolTag: effectiveSchool,
              });
              setATitle('');
              setABody('');
            }}
            className="bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0b0d12] font-display text-xs font-bold py-2 disabled:opacity-45 cursor-pointer"
          >
            POST
          </button>
        </div>

        {announcements.length === 0 ? (
          <div className="p-3 text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10">
            No announcements posted yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {announcements.map((a) => (
              <div key={a.id} className="bg-[#090c12] border border-white/10 p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#f3f0ea]">{a.title}</span>
                  <span className="text-[10px] uppercase text-[#7dd3fc]">{a.category}</span>
                </div>
                <p className="text-[11px] text-[#cbd5e1] mt-1">{a.body}</p>
                <div className="text-[10px] text-[#9aa4b4] mt-1">
                  {a.authorLabel} · {a.schoolTag}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Friends & Safety (Report / Block) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
        <div className="space-y-2 bg-[#090c12] border border-white/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#cbd5e1]">
            <UserPlus size={14} className="text-[#4ade80]" />
            <span>FRIENDS ({friends.length})</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={friendInput}
              onChange={(e) => setFriendInput(e.target.value)}
              placeholder="Paste friend Account ID"
              className="flex-1 bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            />
            <button
              type="button"
              disabled={!connected || friendInput.trim().length < 6}
              onClick={() => {
                onAddFriend(friendInput.trim());
                setFriendInput('');
              }}
              className="px-3 py-1.5 text-xs font-bold bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#f3f0ea] disabled:opacity-45 cursor-pointer"
            >
              Add
            </button>
          </div>
          {friends.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {friends.map((id) => (
                <span key={id} className="text-[10px] font-mono-num px-2 py-0.5 bg-[#121722] border border-white/10 text-[#cbd5e1]">
                  {id}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 bg-[#090c12] border border-white/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#fca5a5]">
            <ShieldAlert size={14} />
            <span>REPORT / BLOCK PLAYER ({blockedIds.length} blocked)</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={reportAccId}
              onChange={(e) => setReportAccId(e.target.value)}
              placeholder="Account ID"
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            />
            <input
              type="text"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              placeholder="Display name"
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as PlayerReportRecord['reason'])}
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            >
              <option value="harassment">Harassment</option>
              <option value="cheating">Cheating</option>
              <option value="griefing">Griefing</option>
              <option value="name">Inappropriate Name</option>
              <option value="other">Other</option>
            </select>
            <input
              type="text"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Brief reason"
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!connected || reportAccId.trim().length < 6}
              onClick={() => {
                onReportPlayer({
                  reportedAccountId: reportAccId.trim(),
                  reportedDisplayName: reportName.trim() || 'Unknown',
                  reason: reportReason,
                  details: reportDetails.trim(),
                });
                setReportDetails('');
              }}
              className="flex-1 py-1.5 text-xs font-bold bg-[#38161a] border border-red-400/40 text-[#fca5a5] disabled:opacity-45 cursor-pointer"
            >
              Submit Report
            </button>
            <button
              type="button"
              disabled={!connected || reportAccId.trim().length < 6}
              onClick={() => {
                onBlockPlayer(reportAccId.trim());
                setReportAccId('');
              }}
              className="px-4 py-1.5 text-xs font-bold bg-[#161c28] border border-white/15 text-[#cbd5e1] disabled:opacity-45 cursor-pointer"
            >
              Block
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
