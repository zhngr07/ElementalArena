import { useState } from 'react';
import { Award, ShieldAlert } from 'lucide-react';
import type { OnlineMatchResultPayload } from '../../shared/multiplayerProtocol';
import type { PlayerReportRecord } from '../../shared/competitive';
import { MULTIPLAYER_ARENAS } from '../../shared/ArenaConfigs';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { ElementGlyph } from '../UI/ElementGlyph';

interface OnlineMatchResultsModalProps {
  result: OnlineMatchResultPayload;
  localPlayerId: string;
  rematchVotes: string[];
  onVoteRematch: () => void;
  onReturnToOnline: () => void;
  onMainMenu: () => void;
  onReportOpponent?: (args: {
    reportedAccountId: string;
    reportedDisplayName: string;
    reason: PlayerReportRecord['reason'];
    details: string;
  }) => void;
  onBlockOpponent?: (blockedAccountId: string) => void;
}

export function OnlineMatchResultsModal({
  result,
  localPlayerId,
  rematchVotes,
  onVoteRematch,
  onReturnToOnline,
  onMainMenu,
  onReportOpponent,
  onBlockOpponent,
}: OnlineMatchResultsModalProps) {
  const [safetyActionMsg, setSafetyActionMsg] = useState<string | null>(null);
  const isDraw = result.winnerId === null;
  const didWin = result.winnerId === localPlayerId;
  const myVoted = rematchVotes.includes(localPlayerId);
  const arenaName = MULTIPLAYER_ARENAS[result.arenaId]?.name ?? 'Elemental Arena';
  const opponent = result.players.find((p) => p.playerId !== localPlayerId);
  const myReward = result.rankedRewards?.[localPlayerId];
  const queueLabel =
    result.queueMode === 'ranked'
      ? 'Ranked 1v1'
      : result.queueMode === 'private'
        ? 'Private Duel'
        : 'Casual 1v1';

  const reasonLabel =
    result.reason === 'ko'
      ? 'Knockout Victory'
      : result.reason === 'timeout'
        ? 'Time Expired — Health Decision'
        : result.reason === 'forfeit'
          ? 'Opponent Left Match'
          : 'Opponent Disconnect Timeout';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-[#06090f]/88">
      <div
        role="dialog"
        aria-modal="true"
        data-testid="online-results-modal"
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#0d1119] border border-[#d99b43]/45 p-6 flex flex-col gap-5"
      >
        <div className="text-center border-b border-white/10 pb-3.5">
          <div className="text-[11px] font-display tracking-[0.2em] text-[#d99b43] uppercase mb-1">
            {queueLabel} · {arenaName} · {result.durationSeconds}s
          </div>
          <div
            className="font-display text-3xl font-extrabold tracking-[0.16em]"
            style={{ color: isDraw ? '#fde68a' : didWin ? '#4ade80' : '#ef4444' }}
          >
            {isDraw ? 'DRAW' : didWin ? 'VICTORY' : 'DEFEAT'}
          </div>
          <p className="text-xs text-[#9aa4b4] mt-1">{reasonLabel}</p>

          {myReward && (
            <div
              data-testid="ranked-rewards-banner"
              className="mt-3 flex flex-wrap items-center justify-center gap-4 bg-[#090c12] border border-[#d99b43]/35 px-4 py-2 text-xs"
            >
              <div>
                <span className="text-[#9aa4b4] mr-1.5">MMR:</span>
                <span className="font-mono-num font-bold text-[#f3f0ea]">
                  {myReward.mmrBefore} → {myReward.mmrAfter}
                </span>
                <span
                  className={`font-mono-num font-bold ml-1.5 ${
                    myReward.mmrDelta >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'
                  }`}
                >
                  ({myReward.mmrDelta >= 0 ? `+${myReward.mmrDelta}` : myReward.mmrDelta})
                </span>
              </div>
              <div className="text-[#d99b43] font-display font-bold">{myReward.tierLabel}</div>
              <div className="text-[#7dd3fc] font-mono-num font-bold">+{myReward.xpEarned} XP</div>
              {myReward.newlyUnlockedAchievements.length > 0 && (
                <div className="flex items-center gap-1 text-[#fde68a] font-bold">
                  <Award size={13} />
                  <span>{myReward.newlyUnlockedAchievements.length} Achievement Unlocked</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Side-by-side Combatant Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {result.players.map((p) => {
            const isLocal = p.playerId === localPlayerId;
            const isWinner = result.winnerId === p.playerId;
            const elMeta = ELEMENT_DEFINITIONS[p.element];
            return (
              <div
                key={p.playerId}
                className={`bg-[#090c12] border p-4 flex flex-col gap-2.5 ${
                  isWinner ? 'border-[#d99b43]/60' : 'border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ElementGlyph element={p.element} size={22} />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[#f3f0ea] truncate">
                        {p.displayName} {isLocal ? '(You)' : ''}
                      </div>
                      <div className="text-[11px]" style={{ color: elMeta.secondaryHex }}>
                        {elMeta.name}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-display font-bold border ${
                      isWinner
                        ? 'bg-[#132a1e] border-[#4ade80]/50 text-[#4ade80]'
                        : 'bg-[#1d1316] border-red-400/35 text-[#fca5a5]'
                    }`}
                  >
                    {isDraw ? 'DRAW' : isWinner ? 'WINNER' : 'LOSER'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs">
                  <span className="text-[#9aa4b4]">HP Remaining</span>
                  <span className="font-mono-num text-right text-[#f3f0ea]">{p.hpRemaining}</span>

                  <span className="text-[#9aa4b4]">Damage Dealt</span>
                  <span className="font-mono-num text-right text-[#f7e1b5]">{p.damageDealt}</span>

                  <span className="text-[#9aa4b4]">Damage Received</span>
                  <span className="font-mono-num text-right text-[#fca5a5]">{p.damageTaken}</span>

                  <span className="text-[#9aa4b4]">Hits Landed</span>
                  <span className="font-mono-num text-right text-[#f3f0ea]">{p.hitsLanded}</span>

                  <span className="text-[#9aa4b4]">Blocks (Perfect)</span>
                  <span className="font-mono-num text-right text-[#cbd5e1]">
                    {p.blocksSucceeded} ({p.perfectBlocks})
                  </span>

                  <span className="text-[#9aa4b4]">Dodges (Perfect)</span>
                  <span className="font-mono-num text-right text-[#7dd3fc]">
                    {p.dodgesSucceeded} ({p.perfectDodges})
                  </span>

                  <span className="text-[#9aa4b4]">Abilities Cast</span>
                  <span className="font-mono-num text-right text-[#f3f0ea]">{p.abilitiesCast}</span>

                  <span className="text-[#9aa4b4]">Max Combo</span>
                  <span className="font-mono-num text-right text-[#fde68a]">{p.maxCombo}x</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            data-testid="rematch-btn"
            disabled={myVoted || result.reason === 'forfeit' || result.reason === 'disconnect_timeout'}
            onClick={onVoteRematch}
            className="flex-1 py-3 font-display text-xs font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] disabled:opacity-45 cursor-pointer"
          >
            {myVoted
              ? `REMATCH VOTED (${rematchVotes.length}/2)`
              : `REMATCH (${rematchVotes.length}/2)`}
          </button>
          <button
            type="button"
            data-testid="return-online-btn"
            onClick={onReturnToOnline}
            className="flex-1 py-3 font-display text-xs font-bold tracking-widest text-[#f3f0ea] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
          >
            ONLINE LOBBY
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="px-5 py-3 text-xs font-semibold text-[#cbd5e1] bg-[#0a0d14] hover:bg-[#161c28] border border-white/15 cursor-pointer"
          >
            Main Menu
          </button>
        </div>
        {opponent?.accountId && (onReportOpponent || onBlockOpponent) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px]">
            <span className="text-[#9aa4b4] flex items-center gap-1.5">
              <ShieldAlert size={13} className="text-[#fca5a5]" />
              {safetyActionMsg || `Match safety tools for ${opponent.displayName}`}
            </span>
            <div className="flex items-center gap-2">
              {onReportOpponent && (
                <button
                  type="button"
                  onClick={() => {
                    onReportOpponent({
                      reportedAccountId: opponent.accountId!,
                      reportedDisplayName: opponent.displayName,
                      reason: 'harassment',
                      details: `Reported after match ${result.matchId}`,
                    });
                    setSafetyActionMsg(`Report submitted for ${opponent.displayName}.`);
                  }}
                  className="px-2.5 py-1 bg-[#2b1418] border border-red-400/35 text-[#fca5a5] hover:bg-[#3a1a20] cursor-pointer"
                >
                  Report
                </button>
              )}
              {onBlockOpponent && (
                <button
                  type="button"
                  onClick={() => {
                    onBlockOpponent(opponent.accountId!);
                    setSafetyActionMsg(`${opponent.displayName} added to your block list.`);
                  }}
                  className="px-2.5 py-1 bg-[#161c28] border border-white/15 text-[#cbd5e1] hover:bg-[#1f2838] cursor-pointer"
                >
                  Block
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
