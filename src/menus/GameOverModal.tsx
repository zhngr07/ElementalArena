import type { MatchResultStats } from '../core/types';
import { AI_PERSONALITIES } from '../ai/AIPersonality';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { MATCH_MODE_CONFIGS } from '../modes/MatchModes';
import { TIER_METADATA } from '../store/ProgressionStore';

interface GameOverModalProps {
  stats: MatchResultStats;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({ stats, onPlayAgain, onMainMenu }: GameOverModalProps) {
  const playerEl = ELEMENT_DEFINITIONS[stats.playerElement];
  const modeLabel = MATCH_MODE_CONFIGS[stats.mode ?? 'duel'].label;
  const personalityName = stats.aiPersonality ? AI_PERSONALITIES[stats.aiPersonality].name : 'AI Opponent';
  const tierLabel = stats.aiDifficulty ? TIER_METADATA[stats.aiDifficulty].label : 'Fighter';

  const reasonText =
    stats.reason === 'challenge_complete'
      ? 'Challenge objective & victory achieved'
      : stats.reason === 'challenge_failed'
        ? 'Challenge objective incomplete (2 Counters or Combos required)'
        : stats.reason === 'trial_complete'
          ? 'All four elemental wardens conquered'
          : stats.reason === 'ko'
            ? stats.victory
              ? 'Opponent defeated in elemental combat'
              : 'Your stance fell in the arena'
            : 'Time expired — decided by remaining vitality';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-[#06090f]/86">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={stats.victory ? 'Victory' : 'Defeat'}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-[#0d1119] border border-[#d99b43]/45 p-6 md:p-7 flex flex-col gap-4"
      >
        <div className="text-center border-b border-white/10 pb-3.5">
          <div className="text-[11px] font-display tracking-[0.2em] text-[#d99b43] uppercase mb-1">
            {modeLabel} · {personalityName} ({tierLabel})
          </div>
          <div
            className="font-display text-3xl font-extrabold tracking-[0.16em]"
            style={{ color: stats.victory ? '#f7e1b5' : '#ef4444' }}
          >
            {stats.victory ? 'VICTORY' : 'DEFEAT'}
          </div>
          <p className="text-xs text-[#9aa4b4] mt-1.5">
            {reasonText} · {playerEl.name} Discipline
          </p>
        </div>

        {stats.newlyUnlockedTier && (
          <div
            data-testid="tier-unlock-banner"
            className="bg-[#1b2434] border border-[#fbbf24]/60 px-4 py-2.5 text-center"
          >
            <div className="text-[10px] font-display tracking-[0.2em] text-[#fbbf24] uppercase">
              New Opponent Tier Unlocked
            </div>
            <div className="font-display text-sm font-bold text-[#f7e1b5] mt-0.5">
              {TIER_METADATA[stats.newlyUnlockedTier].label} Tier
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">Duration</div>
            <div className="font-mono-num text-lg font-bold text-[#f3f0ea] mt-0.5">
              {stats.durationSeconds}s
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">Damage Dealt</div>
            <div className="font-mono-num text-lg font-bold text-[#f7e1b5] mt-0.5">
              {stats.damageDealt}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">Max Combo</div>
            <div className="font-mono-num text-lg font-bold text-[#f3f0ea] mt-0.5">
              {stats.maxCombo ?? 0}x
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">Perfect Guard/Dodge</div>
            <div className="font-mono-num text-lg font-bold text-[#7dd3fc] mt-0.5">
              {(stats.perfectBlocks ?? 0) + (stats.perfectDodges ?? 0)}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">Counters / Combos</div>
            <div className="font-mono-num text-lg font-bold text-[#fbbf24] mt-0.5">
              {(stats.countersLanded ?? 0)} / {stats.interactionsTriggered}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">Battle Pass XP</div>
            <div className="font-mono-num text-lg font-bold text-[#fde68a] mt-0.5">
              +{stats.xpEarned ?? 0} XP
            </div>
          </div>
        </div>

        {(stats.propsDestroyed ?? 0) > 0 || (stats.roundsCleared ?? 0) > 1 ? (
          <div className="flex items-center justify-between text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10 px-3.5 py-2">
            <span>Arena Props Broken: <strong className="text-[#f3f0ea]">{stats.propsDestroyed ?? 0}</strong></span>
            <span>Rounds Cleared: <strong className="text-[#f3f0ea]">{stats.roundsCleared ?? 0}</strong></span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-3 font-display text-sm font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer"
          >
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 text-sm font-semibold text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
