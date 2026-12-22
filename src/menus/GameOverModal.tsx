import type { MatchResultStats } from '../core/types';
import { useI18n } from '../i18n/i18n';

interface GameOverModalProps {
  stats: MatchResultStats;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({ stats, onPlayAgain, onMainMenu }: GameOverModalProps) {
  const { t } = useI18n();
  const modeLabel = t.modes[stats.mode ?? 'duel'].label;
  const personalityName = stats.aiPersonality
    ? t.personalities[stats.aiPersonality].name
    : t.modes.duel.label;
  const tierLabel = stats.aiDifficulty ? t.tiers[stats.aiDifficulty].label : t.tiers.fighter.label;
  const playerElName = t.elements[stats.playerElement].name;

  const reasonText =
    stats.reason === 'challenge_complete'
      ? t.gameOver.reasons.challenge_complete
      : stats.reason === 'challenge_failed'
        ? t.gameOver.reasons.challenge_failed
        : stats.reason === 'trial_complete'
          ? t.gameOver.reasons.trial_complete
          : stats.reason === 'ko'
            ? stats.victory
              ? t.gameOver.reasons.ko_win
              : t.gameOver.reasons.ko_loss
            : t.gameOver.reasons.timeout;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-[#06090f]/88 ea-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={stats.victory ? t.gameOver.victory : t.gameOver.defeat}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto ea-scroll bg-[#0d1119] border border-[#d99b43]/45 p-5 sm:p-7 flex flex-col gap-4"
      >
        <div className="text-center border-b border-white/10 pb-3.5">
          <div className="text-[11px] font-display tracking-[0.2em] text-[#d99b43] uppercase mb-1">
            {modeLabel} · {personalityName} ({tierLabel})
          </div>
          <div
            className="font-display text-3xl font-extrabold tracking-[0.16em]"
            style={{ color: stats.victory ? '#f7e1b5' : '#ef4444' }}
          >
            {stats.victory ? t.gameOver.victory : t.gameOver.defeat}
          </div>
          <p className="text-xs text-[#9aa4b4] mt-1.5">
            {reasonText} · {playerElName}
          </p>
        </div>

        {stats.newlyUnlockedTier && (
          <div
            data-testid="tier-unlock-banner"
            className="bg-[#1b2434] border border-[#fbbf24]/60 px-4 py-2.5 text-center"
          >
            <div className="text-[10px] font-display tracking-[0.2em] text-[#fbbf24] uppercase">
              {t.gameOver.newTierUnlocked}
            </div>
            <div className="font-display text-sm font-bold text-[#f7e1b5] mt-0.5">
              {t.tiers[stats.newlyUnlockedTier].label}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">
              {t.gameOver.duration}
            </div>
            <div className="font-mono-num text-lg font-bold text-[#f3f0ea] mt-0.5">
              {stats.durationSeconds}
              {t.common.secondsShort}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">
              {t.gameOver.damageDealt}
            </div>
            <div className="font-mono-num text-lg font-bold text-[#f7e1b5] mt-0.5">
              {stats.damageDealt}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">
              {t.gameOver.maxCombo}
            </div>
            <div className="font-mono-num text-lg font-bold text-[#f3f0ea] mt-0.5">
              {stats.maxCombo ?? 0}x
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">
              {t.gameOver.perfectGuardDodge}
            </div>
            <div className="font-mono-num text-lg font-bold text-[#7dd3fc] mt-0.5">
              {(stats.perfectBlocks ?? 0) + (stats.perfectDodges ?? 0)}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">
              {t.gameOver.countersCombos}
            </div>
            <div className="font-mono-num text-lg font-bold text-[#fbbf24] mt-0.5">
              {stats.countersLanded ?? 0} / {stats.interactionsTriggered}
            </div>
          </div>
          <div className="bg-[#090c12] border border-white/10 p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9aa4b4]">
              {t.gameOver.battlePassXp}
            </div>
            <div className="font-mono-num text-lg font-bold text-[#fde68a] mt-0.5">
              +{stats.xpEarned ?? 0} XP
            </div>
          </div>
        </div>

        {(stats.propsDestroyed ?? 0) > 0 || (stats.roundsCleared ?? 0) > 1 ? (
          <div className="flex items-center justify-between text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10 px-3.5 py-2">
            <span>
              {t.gameOver.propsBroken}:{' '}
              <strong className="text-[#f3f0ea]">{stats.propsDestroyed ?? 0}</strong>
            </span>
            <span>
              {t.gameOver.roundsCleared}:{' '}
              <strong className="text-[#f3f0ea]">{stats.roundsCleared ?? 0}</strong>
            </span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-3 font-display text-sm font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer"
          >
            {t.gameOver.playAgain}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 text-sm font-semibold text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
          >
            {t.common.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
}
