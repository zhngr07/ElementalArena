import { useState } from 'react';
import { RefreshCw, Trophy, Users } from 'lucide-react';
import type { ClanLeaderboardEntry, LeaderboardEntry } from '../../shared/competitive';
import { useI18n } from '../i18n/i18n';
import { ElementGlyph } from '../UI/ElementGlyph';

interface LeaderboardPanelProps {
  globalEntries: LeaderboardEntry[];
  schoolEntries: LeaderboardEntry[];
  seasonalEntries?: LeaderboardEntry[];
  clanEntries?: ClanLeaderboardEntry[];
  schoolTag: string | null;
  localAccountId: string | null;
  connected: boolean;
  onRefresh: (schoolTag: string) => void;
}

export function LeaderboardPanel({
  globalEntries,
  schoolEntries,
  seasonalEntries = [],
  clanEntries = [],
  schoolTag,
  localAccountId,
  connected,
  onRefresh,
}: LeaderboardPanelProps) {
  const { t } = useI18n();
  const [scope, setScope] = useState<'global' | 'seasonal' | 'school' | 'clans'>('global');
  const activeTag = schoolTag || 'OQU School';
  const rows =
    scope === 'global'
      ? globalEntries
      : scope === 'seasonal'
        ? seasonalEntries
        : schoolEntries;

  return (
    <div
      className="bg-[#0d1119] border border-white/10 p-4 sm:p-5 flex flex-col gap-4"
      data-testid="leaderboard-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-sm font-bold tracking-widest text-[#d99b43] flex items-center gap-2">
            {scope === 'clans' ? <Users size={16} /> : <Trophy size={16} />}
            <span>
              {scope === 'global'
                ? t.online.globalBoard
                : scope === 'seasonal'
                  ? 'SEASONAL RANKINGS'
                  : scope === 'clans'
                    ? 'CLAN LEADERBOARD'
                    : `${activeTag.toUpperCase()} ${t.online.schoolBoardSuffix}`}
            </span>
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScope('global')}
            className={`px-2.5 py-1.5 text-[11px] font-display font-bold border cursor-pointer ${
              scope === 'global'
                ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                : 'bg-[#090c12] text-[#cbd5e1] border-white/15'
            }`}
          >
            {t.online.globalBoard}
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('seasonal');
              if (connected) onRefresh(activeTag);
            }}
            className={`px-2.5 py-1.5 text-[11px] font-display font-bold border cursor-pointer ${
              scope === 'seasonal'
                ? 'bg-[#4ade80] text-[#0b0d12] border-[#bbf7d0]'
                : 'bg-[#090c12] text-[#cbd5e1] border-white/15'
            }`}
          >
            Season 1
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('school');
              if (connected) onRefresh(activeTag);
            }}
            className={`px-2.5 py-1.5 text-[11px] font-display font-bold border cursor-pointer ${
              scope === 'school'
                ? 'bg-[#38bdf8] text-[#0b0d12] border-[#7dd3fc]'
                : 'bg-[#090c12] text-[#cbd5e1] border-white/15'
            }`}
          >
            {activeTag}
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('clans');
              if (connected) onRefresh(activeTag);
            }}
            className={`px-2.5 py-1.5 text-[11px] font-display font-bold border cursor-pointer ${
              scope === 'clans'
                ? 'bg-[#a78bfa] text-[#0b0d12] border-[#ddd6fe]'
                : 'bg-[#090c12] text-[#cbd5e1] border-white/15'
            }`}
          >
            Clans
          </button>
          <button
            type="button"
            disabled={!connected}
            onClick={() => onRefresh(activeTag)}
            className="px-2.5 py-1.5 text-xs bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#cbd5e1] disabled:opacity-45 cursor-pointer flex items-center gap-1"
            title={t.online.syncCommunity}
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {scope === 'clans' ? (
        clanEntries.length === 0 ? (
          <div className="py-10 text-center border border-white/10 bg-[#090c12] px-4">
            <p className="text-sm text-[#cbd5e1] font-medium">
              {connected ? 'No clans ranked yet.' : t.online.connectForRankings}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto ea-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[#9aa4b4] font-display text-[10px] tracking-wider uppercase">
                  <th className="py-2 pr-3">{t.online.colRank}</th>
                  <th className="py-2 pr-3">Clan</th>
                  <th className="py-2 pr-3 text-right">Members</th>
                  <th className="py-2 pr-3 text-right">{t.online.colWL}</th>
                  <th className="py-2 text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {clanEntries.map((c) => (
                  <tr key={c.clanId} className="hover:bg-white/[0.03]">
                    <td className="py-2.5 pr-3 font-mono-num text-[#d99b43] font-bold">{c.rank}</td>
                    <td className="py-2.5 pr-3">
                      <span className="text-[#38bdf8] font-bold">[{c.tag}]</span>{' '}
                      <span className="text-[#f3f0ea] font-semibold">{c.name}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-num text-[#cbd5e1]">{c.memberCount}</td>
                    <td className="py-2.5 pr-3 text-right font-mono-num text-[#cbd5e1]">
                      {c.wins}-{c.losses}
                    </td>
                    <td className="py-2.5 text-right font-mono-num font-bold text-[#f7e1b5]">
                      {c.rating}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : rows.length === 0 ? (
        <div className="py-10 text-center border border-white/10 bg-[#090c12] px-4">
          <p className="text-sm text-[#cbd5e1] font-medium">
            {connected ? t.online.noRankings : t.online.connectForRankings}
          </p>
          <p className="text-xs text-[#9aa4b4] mt-1">{t.online.rankClaimHint}</p>
        </div>
      ) : (
        <div className="overflow-x-auto ea-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[#9aa4b4] font-display text-[10px] tracking-wider uppercase">
                <th className="py-2 pr-3">{t.online.colRank}</th>
                <th className="py-2 pr-3">{t.online.colDuelist}</th>
                <th className="py-2 pr-3">{t.online.colTier}</th>
                <th className="py-2 pr-3 text-right">{t.online.colMmr}</th>
                <th className="py-2 pr-3 text-right">{t.online.colWL}</th>
                <th className="py-2 text-right">{t.online.colWinPct}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((entry) => {
                const isSelf = localAccountId && entry.accountId === localAccountId;
                return (
                  <tr
                    key={entry.accountId}
                    className={isSelf ? 'bg-[#192233]/70' : 'hover:bg-white/[0.03]'}
                  >
                    <td className="py-2.5 pr-3 font-mono-num text-[#d99b43] font-bold">
                      {entry.rank}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <ElementGlyph element={entry.preferredElement} size={18} />
                        <div>
                          <div className="font-semibold text-[#f3f0ea]">
                            {entry.displayName} {isSelf ? `(${t.common.you})` : ''}
                          </div>
                          {entry.schoolAffiliation && (
                            <div className="text-[10px] text-[#7dd3fc]">
                              {entry.schoolAffiliation}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[#cbd5e1]">
                      {t.rankTiers[entry.tierLabel] ?? entry.tierLabel}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-[#f7e1b5]">
                      {entry.mmr}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-num text-[#cbd5e1]">
                      {entry.wins}-{entry.losses}
                    </td>
                    <td className="py-2.5 text-right font-mono-num text-[#9aa4b4]">
                      {entry.winRatePct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

