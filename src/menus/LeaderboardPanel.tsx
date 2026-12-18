import { useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '../../shared/competitive';
import { ElementGlyph } from '../UI/ElementGlyph';

interface LeaderboardPanelProps {
  globalEntries: LeaderboardEntry[];
  schoolEntries: LeaderboardEntry[];
  schoolTag: string | null;
  localAccountId: string | null;
  connected: boolean;
  onRefresh: (schoolTag: string) => void;
}

export function LeaderboardPanel({
  globalEntries,
  schoolEntries,
  schoolTag,
  localAccountId,
  connected,
  onRefresh,
}: LeaderboardPanelProps) {
  const [scope, setScope] = useState<'global' | 'school'>('global');
  const activeTag = schoolTag || 'OQU School';
  const rows = scope === 'global' ? globalEntries : schoolEntries;

  return (
    <div className="bg-[#0d1119] border border-white/10 p-5 flex flex-col gap-4" data-testid="leaderboard-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-sm font-bold tracking-widest text-[#d99b43] flex items-center gap-2">
            <Trophy size={16} />
            <span>{scope === 'global' ? 'GLOBAL LEADERBOARD' : `${activeTag.toUpperCase()} RANKINGS`}</span>
          </h2>
          <p className="text-[11px] text-[#9aa4b4] mt-0.5">
            Live server-verified ranked standings. No fabricated players are shown.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setScope('global')}
            className={`px-3 py-1.5 text-xs font-display font-bold border cursor-pointer ${
              scope === 'global'
                ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                : 'bg-[#090c12] text-[#cbd5e1] border-white/15'
            }`}
          >
            Global
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('school');
              if (connected) onRefresh(activeTag);
            }}
            className={`px-3 py-1.5 text-xs font-display font-bold border cursor-pointer ${
              scope === 'school'
                ? 'bg-[#38bdf8] text-[#0b0d12] border-[#7dd3fc]'
                : 'bg-[#090c12] text-[#cbd5e1] border-white/15'
            }`}
          >
            {activeTag}
          </button>
          <button
            type="button"
            disabled={!connected}
            onClick={() => onRefresh(activeTag)}
            className="px-2.5 py-1.5 text-xs bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#cbd5e1] disabled:opacity-45 cursor-pointer flex items-center gap-1"
            title="Refresh standings"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center border border-white/10 bg-[#090c12]">
          <p className="text-sm text-[#cbd5e1] font-medium">
            {connected
              ? 'No ranked matches recorded yet.'
              : 'Connect to the multiplayer server to view live standings.'}
          </p>
          <p className="text-xs text-[#9aa4b4] mt-1">
            Complete a Ranked 1v1 duel to claim the first verified spot on the ladder.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[#9aa4b4] font-display text-[10px] tracking-wider uppercase">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Duelist</th>
                <th className="py-2 pr-3">Rank</th>
                <th className="py-2 pr-3 text-right">MMR</th>
                <th className="py-2 pr-3 text-right">W-L</th>
                <th className="py-2 text-right">Win %</th>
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
                            {entry.displayName} {isSelf ? '(You)' : ''}
                          </div>
                          {entry.schoolAffiliation && (
                            <div className="text-[10px] text-[#7dd3fc]">{entry.schoolAffiliation}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[#cbd5e1]">{entry.tierLabel}</td>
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
