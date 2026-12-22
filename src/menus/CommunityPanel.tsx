import { useState } from 'react';
import { Megaphone, ShieldAlert, Swords, UserPlus } from 'lucide-react';
import type {
  PlayerReportRecord,
  SchoolAnnouncement,
  SchoolTournament,
} from '../../shared/competitive';
import { MULTIPLAYER_ARENA_ORDER, type MultiplayerArenaId } from '../../shared/ArenaConfigs';
import { useI18n } from '../i18n/i18n';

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
  const { t } = useI18n();
  const effectiveSchool = schoolTag.trim() || 'OQU School';

  const [tName, setTName] = useState('');
  const [tArena, setTArena] = useState<MultiplayerArenaId>('elemental_temple');
  const [tMax, setTMax] = useState<4 | 8>(4);

  const [aTitle, setATitle] = useState('');
  const [aBody, setABody] = useState('');
  const [aCat, setACat] = useState<SchoolAnnouncement['category']>('community');

  const [friendInput, setFriendInput] = useState('');
  const [reportAccId, setReportAccId] = useState('');
  const [reportName, setReportName] = useState('');
  const [reportReason, setReportReason] = useState<PlayerReportRecord['reason']>('harassment');
  const [reportDetails, setReportDetails] = useState('');

  return (
    <div
      className="bg-[#0d1119] border border-white/10 p-4 sm:p-5 flex flex-col gap-5"
      data-testid="community-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-sm font-bold tracking-widest text-[#7dd3fc]">
            {effectiveSchool.toUpperCase()} {t.online.communityTitleSuffix}
          </h2>
          <p className="text-[11px] text-[#9aa4b4] mt-0.5">{t.online.communityNote}</p>
        </div>
        <button
          type="button"
          disabled={!connected}
          onClick={onRefresh}
          className="px-3 py-1.5 text-xs bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#cbd5e1] disabled:opacity-45 cursor-pointer"
        >
          {t.online.syncCommunity}
        </button>
      </div>

      {/* Tournaments */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-display font-bold tracking-widest text-[#d99b43]">
          <Swords size={15} />
          <span>{t.online.tournaments}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-[#090c12] border border-white/10 p-3">
          <input
            type="text"
            value={tName}
            onChange={(e) => setTName(e.target.value)}
            maxLength={36}
            placeholder={t.online.tournamentNamePlaceholder}
            className="md:col-span-1 bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          />
          <select
            value={tArena}
            onChange={(e) => setTArena(e.target.value as MultiplayerArenaId)}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          >
            {MULTIPLAYER_ARENA_ORDER.map((id) => (
              <option key={id} value={id}>
                {t.arenas[id].name}
              </option>
            ))}
          </select>
          <select
            value={tMax}
            onChange={(e) => setTMax(Number(e.target.value) as 4 | 8)}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          >
            <option value={4}>{t.online.players4}</option>
            <option value={8}>{t.online.players8}</option>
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
            {t.online.create}
          </button>
        </div>

        {tournaments.length === 0 ? (
          <div className="p-4 text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10">
            {t.online.noTournaments}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tournaments.map((tr) => {
              const joined = Boolean(
                localAccountId && tr.participants.some((p) => p.accountId === localAccountId),
              );
              const canStart = tr.status === 'registration' && tr.participants.length >= 2;
              return (
                <div key={tr.id} className="bg-[#090c12] border border-white/10 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-xs font-bold text-[#f3f0ea]">{tr.name}</div>
                      <div className="text-[10px] text-[#9aa4b4]">
                        {tr.schoolTag} · {t.arenas[tr.arenaId]?.name ?? tr.arenaId} ·{' '}
                        {tr.participants.length}/{tr.maxParticipants}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-[#161c28] border border-white/15 text-[#7dd3fc]">
                      {tr.status}
                    </span>
                  </div>
                  {tr.winnerAccountId && (
                    <div className="text-[11px] text-[#4ade80] font-semibold">
                      {t.online.champion}:{' '}
                      {tr.participants.find((p) => p.accountId === tr.winnerAccountId)?.displayName ??
                        tr.winnerAccountId}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {tr.status === 'registration' && !joined && (
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => onJoinTournament(tr.id)}
                        className="px-3 py-1 text-[11px] font-bold bg-[#38bdf8] text-[#0b0d12] cursor-pointer disabled:opacity-45"
                      >
                        {t.online.joinBracket}
                      </button>
                    )}
                    {canStart && (
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => onStartTournament(tr.id)}
                        className="px-3 py-1 text-[11px] font-bold bg-[#d99b43] text-[#0b0d12] cursor-pointer disabled:opacity-45"
                      >
                        {t.online.startTournament}
                      </button>
                    )}
                  </div>
                  {tr.bracket.length > 0 && (
                    <div className="border-t border-white/10 pt-2 space-y-1">
                      {tr.bracket.map((m) => (
                        <div key={m.id} className="text-[10px] text-[#cbd5e1] flex justify-between">
                          <span>
                            {t.hud.roundShort}
                            {m.round}: {m.playerAName ?? 'TBD'} vs {m.playerBName ?? 'BYE'}
                          </span>
                          <span className="text-[#fde68a]">
                            {m.winnerId
                              ? `${m.winnerName ?? (m.winnerId === m.playerAId ? m.playerAName : m.playerBName)}`
                              : '—'}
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
          <span>{t.online.announcements}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-[#090c12] border border-white/10 p-3">
          <input
            type="text"
            value={aTitle}
            onChange={(e) => setATitle(e.target.value)}
            maxLength={60}
            placeholder={t.online.announcementTitlePlaceholder}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          />
          <input
            type="text"
            value={aBody}
            onChange={(e) => setABody(e.target.value)}
            maxLength={220}
            placeholder={t.online.announcementBodyPlaceholder}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          />
          <select
            value={aCat}
            onChange={(e) => setACat(e.target.value as SchoolAnnouncement['category'])}
            className="bg-[#121722] border border-white/15 px-2.5 py-2 text-xs text-[#f3f0ea]"
          >
            <option value="community">{t.online.catCommunity}</option>
            <option value="tournament">{t.online.catTournament}</option>
            <option value="update">{t.online.catUpdate}</option>
            <option value="maintenance">{t.online.catMaintenance}</option>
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
            {t.online.post}
          </button>
        </div>

        {announcements.length === 0 ? (
          <div className="p-3 text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10">
            {t.online.noAnnouncements}
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto ea-scroll">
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

      {/* Friends & Safety */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
        <div className="space-y-2 bg-[#090c12] border border-white/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#cbd5e1]">
            <UserPlus size={14} className="text-[#4ade80]" />
            <span>
              {t.online.friends} ({friends.length})
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={friendInput}
              onChange={(e) => setFriendInput(e.target.value)}
              placeholder={t.online.friendIdPlaceholder}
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
              {t.online.add}
            </button>
          </div>
          {friends.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {friends.map((id) => (
                <span
                  key={id}
                  className="text-[10px] font-mono-num px-2 py-0.5 bg-[#121722] border border-white/10 text-[#cbd5e1]"
                >
                  {id}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 bg-[#090c12] border border-white/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#fca5a5]">
            <ShieldAlert size={14} />
            <span>
              {t.online.reportBlock} ({t.online.blockedCount}: {blockedIds.length})
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={reportAccId}
              onChange={(e) => setReportAccId(e.target.value)}
              placeholder={t.online.accountId}
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            />
            <input
              type="text"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              placeholder={t.online.displayName}
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as PlayerReportRecord['reason'])}
              className="bg-[#121722] border border-white/15 px-2.5 py-1.5 text-xs text-[#f3f0ea]"
            >
              <option value="harassment">{t.online.reasonHarassment}</option>
              <option value="cheating">{t.online.reasonCheating}</option>
              <option value="griefing">{t.online.reasonGriefing}</option>
              <option value="name">{t.online.reasonName}</option>
              <option value="other">{t.online.reasonOther}</option>
            </select>
            <input
              type="text"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder={t.online.briefReason}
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
              {t.online.submitReport}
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
              {t.online.block}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
