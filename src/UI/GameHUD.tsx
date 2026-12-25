import { useEffect, useState } from 'react';
import {
  Crown,
  Eye,
  Flame,
  Pause,
  RotateCcw,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { MatchHUDState, TrainingDummyMode } from '../core/types';
import { COMBAT_CONFIG } from '../combat/CombatConfig';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { useI18n } from '../i18n/i18n';
import { AbilityIcon } from './AbilityIcon';
import { ElementGlyph } from './ElementGlyph';
import {
  TRAINING_LESSONS,
  getTrainingAbilityDetails,
  type TrainingTabId,
} from '../modes/TrainingGuides';

interface GameHUDProps {
  hud: MatchHUDState;
  muted: boolean;
  hideBottomDockForTouch?: boolean;
  hudScale?: number;
  highContrast?: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRequestLock: () => void;
  onSkipIntro: () => void;
  onChangeDummyMode: (mode: TrainingDummyMode) => void;
  onResetTraining: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GameHUD({
  hud,
  muted,
  hideBottomDockForTouch = false,
  hudScale = 1.0,
  highContrast = false,
  onToggleMute,
  onPause,
  onRequestLock,
  onSkipIntro,
  onChangeDummyMode,
  onResetTraining,
}: GameHUDProps) {
  const { t } = useI18n();
  const { player, opponent } = hud;
  const playerPalette = ELEMENT_DEFINITIONS[player.element];
  const oppPalette = ELEMENT_DEFINITIONS[opponent.element];
  const playerElName = t.elements[player.element].name;
  const oppElName = t.elements[opponent.element].name;

  const [trainingPanelView, setTrainingPanelView] = useState<'controls' | 'tutorials' | 'abilities'>('controls');
  const [activeLessonTab, setActiveLessonTab] = useState<TrainingTabId>('movement');
  const [trainingPanelOpen, setTrainingPanelOpen] = useState(
    () => !hideBottomDockForTouch && (typeof window === 'undefined' || window.innerHeight >= 520),
  );

  useEffect(() => {
    const syncOpen = () => {
      setTrainingPanelOpen(!hideBottomDockForTouch && window.innerHeight >= 520);
    };
    syncOpen();
    window.addEventListener('resize', syncOpen);
    return () => window.removeEventListener('resize', syncOpen);
  }, [hideBottomDockForTouch]);

  // Trailing damage ghost bars for crisp fighting-game impact feel
  const [playerTrail, setPlayerTrail] = useState(player.hp);
  const [oppTrail, setOppTrail] = useState(opponent.hp);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setPlayerTrail(player.hp);
      setOppTrail(opponent.hp);
    }, 280);
    return () => window.clearTimeout(id);
  }, [player.hp, opponent.hp]);

  const playerHpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const playerTrailPct = Math.max(playerHpPct, Math.min(100, (playerTrail / player.maxHp) * 100));
  const playerEnergyPct = Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100));

  const oppHpPct = Math.max(0, Math.min(100, (opponent.hp / opponent.maxHp) * 100));
  const oppTrailPct = Math.max(oppHpPct, Math.min(100, (oppTrail / opponent.maxHp) * 100));
  const oppEnergyPct = Math.max(0, Math.min(100, (opponent.energy / opponent.maxEnergy) * 100));

  const lowHp = playerHpPct <= 30 && player.hp > 0;
  const finisherBanner = hud.comboFinisherElement
    ? COMBAT_CONFIG.elementFinishers[hud.comboFinisherElement].label
    : null;

  const screenFlashColor =
    hud.screenFlashTone === 'perfect_block'
      ? 'rgba(251, 191, 36, 0.36)'
      : hud.screenFlashTone === 'perfect_dodge'
        ? 'rgba(56, 189, 248, 0.34)'
        : hud.screenFlashTone === 'counter'
          ? 'rgba(249, 115, 22, 0.38)'
          : hud.screenFlashTone === 'heavy_hit'
            ? 'rgba(220, 38, 38, 0.28)'
            : null;

  const dummyModes: Array<{ id: TrainingDummyMode; label: string }> = [
    { id: 'stationary', label: t.hud.dummyStationary },
    { id: 'moving', label: t.hud.dummyMoving },
    { id: 'defensive', label: t.hud.dummyDefensive },
    { id: 'sparring', label: t.hud.dummySparring },
  ];

  const effectiveScale = hideBottomDockForTouch ? 1.0 : Math.max(0.75, Math.min(1.25, hudScale));
  const panelCls = highContrast
    ? 'ea-hud-panel bg-black/92 border-white/85'
    : 'ea-hud-panel bg-[#101824]/68 border-white/22';

  const modeLabel = t.modes[hud.mode]?.label ?? hud.modeLabel;
  const connLabel = hud.online
    ? hud.online.connectionStatus === 'connected'
      ? t.common.connected
      : hud.online.connectionStatus === 'connecting'
        ? t.common.connecting
        : hud.online.connectionStatus === 'unstable'
          ? t.common.unstable
          : hud.online.connectionStatus === 'reconnecting'
            ? t.common.reconnecting
            : t.common.disconnected
    : '';

  const oppStateText = opponent.isStunned
    ? t.hud.stunned
    : opponent.isImprisoned
      ? t.hud.imprisoned
      : opponent.isSlowed
        ? t.hud.slowed
        : opponent.isBlocking
          ? t.hud.blocking
          : opponent.isShielded
            ? t.hud.shielded
            : t.common.active;

  const actionStateText = (state: string) => t.hud.states[state] ?? state.replace('_', ' ');

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Subtle critical low-HP peripheral border vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(185, 28, 28, 0.55)',
          }}
        />
      )}

      {/* Optional brief screen feedback edge flash */}
      {screenFlashColor && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px ${screenFlashColor}`,
          }}
        />
      )}

      {/* Center Target Reticle */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="2"
            fill="rgba(247, 225, 181, 0.85)"
            stroke="rgba(0,0,0,0.75)"
            strokeWidth="1"
          />
          <path
            d="M12 3V6M12 18V21M3 12H6M18 12H21"
            stroke="rgba(247, 225, 181, 0.45)"
            strokeWidth="1.2"
          />
        </svg>
      </div>

      {/* Floating 3D-Projected Damage, Block, Dodge & Guard-Break Callouts */}
      {hud.damageEvents.map((ev) => (
        <div
          key={ev.id}
          className="fixed -translate-x-1/2 -translate-y-1/2 font-mono-num font-bold hud-text-shadow pointer-events-none text-center"
          style={{
            left: `${ev.screenX}%`,
            top: `${Math.max(12, ev.screenY - 4)}%`,
            color: ev.isDodged
              ? '#7dd3fc'
              : ev.isBlocked
                ? '#cbd5e1'
                : ev.isCritical
                  ? ELEMENT_DEFINITIONS[ev.element].secondaryHex
                  : '#f8fafc',
            fontSize: ev.isCritical ? '1.3rem' : '1rem',
          }}
        >
          {ev.label && (
            <div className="text-[11px] font-display tracking-widest uppercase">
              {ev.label}
            </div>
          )}
          {!ev.isDodged && (
            <div>
              {ev.isBlocked ? `${t.hud.blocked} -${ev.amount}` : `-${ev.amount}`}
            </div>
          )}
        </div>
      ))}

      {/* Subtle Top Atmospheric Scrim so white typography stays legible over sunlit sky */}
      <div className="fixed inset-x-0 top-0 h-24 sm:h-28 bg-gradient-to-b from-[#0b1320]/48 via-[#0b1320]/16 to-transparent pointer-events-none" />

      {/* TOP BAR: Player Diamond Portrait & Tapered Vital | Center Diamond Timer | Opponent Vital & Diamond Portrait */}
      <div
        className="relative w-full px-3 sm:px-6 md:px-8 pt-2.5 sm:pt-4 flex items-start justify-between gap-2 sm:gap-5"
        style={
          effectiveScale !== 1
            ? {
                transform: `scale(${effectiveScale})`,
                transformOrigin: 'top center',
              }
            : undefined
        }
      >
        {/* Player Cluster */}
        <div className="flex-1 min-w-0 max-w-[380px] flex items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
          {/* Rotated Diamond Portrait Frame */}
          <div className="relative w-10 h-10 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center">
            <div
              className="absolute inset-0 rotate-45 border transition-colors"
              style={{
                backgroundColor: highContrast ? 'rgba(0,0,0,0.92)' : 'rgba(16,24,36,0.72)',
                borderColor: highContrast ? '#ffffff' : 'rgba(232,226,214,0.58)',
                boxShadow: `inset 0 0 12px ${playerPalette.primaryHex}44, 0 2px 10px rgba(0,0,0,0.35)`,
              }}
            />
            <div
              className="absolute inset-[3px] rotate-45 border border-white/15 pointer-events-none"
            />
            <div className="relative z-10 flex items-center justify-center">
              <ElementGlyph element={player.element} size={22} />
            </div>
          </div>

          {/* Sleek Tapered Bars */}
          <div className="flex-1 min-w-0 flex flex-col gap-1 -ml-1 sm:-ml-2">
            <div className="flex items-baseline justify-between gap-1.5 pl-1.5 sm:pl-2 pr-1">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-display text-[11px] sm:text-[13px] font-semibold tracking-wide text-[#f8fafc] hud-text-shadow truncate">
                  {player.name}
                </span>
                <span
                  className="hidden lg:inline text-[11px] font-medium hud-text-shadow shrink-0"
                  style={{ color: playerPalette.secondaryHex }}
                >
                  {playerElName}
                </span>
              </div>
              <span className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-[#f1f5f9] hud-text-shadow whitespace-nowrap shrink-0">
                {player.hp} / {player.maxHp}
              </span>
            </div>

            {/* Tapered Jade Health Bar */}
            <div
              className="relative h-2.5 sm:h-3 overflow-hidden border"
              style={{
                backgroundColor: highContrast ? 'rgba(0,0,0,0.88)' : 'rgba(13,20,30,0.68)',
                borderColor: highContrast ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.28)',
                clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
              }}
            >
              <div
                className="absolute inset-y-0 left-0 bg-[#f6ecd4]/70 transition-[width] duration-300"
                style={{ width: `${playerTrailPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-100"
                style={{
                  width: `${playerHpPct}%`,
                  background: lowHp
                    ? 'linear-gradient(90deg, #b91c1c 0%, #ef4444 100%)'
                    : 'linear-gradient(90deg, #2fa363 0%, #5ee08f 100%)',
                }}
              />
            </div>

            {/* Slim Cyan Energy Bar */}
            <div className="flex items-center gap-2 pr-3 sm:pr-6">
              <div
                className="relative flex-1 h-1.5 sm:h-[7px] overflow-hidden border"
                style={{
                  backgroundColor: highContrast ? 'rgba(0,0,0,0.86)' : 'rgba(13,20,30,0.62)',
                  borderColor: highContrast ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.22)',
                  clipPath: 'polygon(0 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
                }}
              >
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${playerEnergyPct}%`,
                    background: 'linear-gradient(90deg, #0284c7 0%, #67e8f9 100%)',
                  }}
                />
              </div>
              <span className="hidden sm:inline font-mono-num text-[10px] text-[#e2e8f0] hud-text-shadow whitespace-nowrap shrink-0">
                {player.energy}/{player.maxEnergy}
              </span>
            </div>

            {(player.isBlocking ||
              player.isShielded ||
              player.isStunned ||
              player.isSlowed ||
              player.isImprisoned ||
              player.awakenedActive ||
              hud.playerCounterReady) && (
              <div className="flex flex-wrap items-center gap-1.5 pl-1.5 text-[10px] font-semibold tracking-wider hud-text-shadow">
                {player.awakenedActive && (
                  <span
                    className="flex items-center gap-1 px-1.5 py-0.5 border text-[#fde68a]"
                    style={{
                      backgroundColor: 'rgba(20, 16, 12, 0.85)',
                      borderColor: `${playerPalette.glowHex}cc`,
                    }}
                  >
                    <Flame size={10} />
                    {(player.awakeningName ?? 'AWAKENED').toUpperCase()}
                    {player.awakenedRemaining ? ` ${player.awakenedRemaining.toFixed(1)}s` : ''}
                  </span>
                )}
                {hud.playerCounterReady && (
                  <span className="px-1.5 py-0.5 bg-[#1a2230]/80 border border-[#f5c878]/75 text-[#fde68a]">
                    {t.hud.counterReady}
                  </span>
                )}
                {player.isBlocking && (
                  <span className="flex items-center gap-1 text-[#f1f5f9]">
                    <Shield size={11} /> {t.hud.blocking}
                  </span>
                )}
                {player.isShielded && (
                  <span className="flex items-center gap-1 text-[#bae6fd]">
                    <Sparkles size={11} /> {t.hud.shielded}
                  </span>
                )}
                {player.isSlowed && <span className="text-[#7dd3fc]">{t.hud.slowed}</span>}
                {player.isImprisoned && <span className="text-[#a5f3fc]">{t.hud.imprisoned}</span>}
                {player.isStunned && (
                  <span className="flex items-center gap-1 text-[#fecaca]">
                    <Zap size={11} /> {t.hud.stunned}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Top-Center Translucent Diamond Match Badge & Subtle Controls */}
        <div className="flex flex-col items-center gap-2 shrink-0 pt-0.5">
          <div className="relative flex items-center justify-center w-[86px] h-[62px] sm:w-[112px] sm:h-[78px]">
            {/* Rotated Translucent Diamond Backing */}
            <div
              className="absolute w-[60px] h-[60px] sm:w-[76px] sm:h-[76px] rotate-45 border"
              style={{
                backgroundColor: highContrast ? 'rgba(0,0,0,0.92)' : 'rgba(15,23,36,0.74)',
                borderColor: highContrast ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.38)',
                boxShadow: '0 4px 18px rgba(0,0,0,0.32)',
              }}
            />
            <div className="relative z-10 flex flex-col items-center justify-center text-center leading-tight">
              <span
                className={`font-mono-num font-semibold text-white hud-text-shadow whitespace-nowrap ${
                  hud.mode === 'training'
                    ? 'text-[10px] sm:text-[13px] tracking-[0.12em]'
                    : 'text-sm sm:text-[22px] tracking-wider'
                }`}
              >
                {hud.mode === 'training' ? t.hud.trainingTitle : formatTimer(hud.matchTimeRemaining)}
              </span>
              <span className="font-display text-[7px] sm:text-[9px] tracking-[0.14em] text-[#e2e8f0] uppercase hud-text-shadow whitespace-nowrap mt-0.5">
                {hud.mode === 'training'
                  ? t.hud.practiceArena
                  : `${t.hud.roundShort}${hud.currentRound}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 mt-2 sm:mt-3 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? t.hud.unmute : t.hud.mute}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center bg-[#101824]/58 hover:bg-[#1b293b]/80 border border-white/25 text-[#f1f5f9] cursor-pointer transition-colors"
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.hud.pause}
              data-testid="hud-pause-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-7 h-7 sm:w-auto sm:px-2.5 sm:h-8 rounded-full flex items-center justify-center gap-1.5 bg-[#101824]/58 hover:bg-[#1b293b]/80 border border-white/25 text-[11px] font-medium text-[#f8fafc] cursor-pointer transition-colors"
            >
              <Pause size={12} />
              <span className="hidden sm:inline">{t.hud.pause}</span>
            </button>
          </div>
          {hud.modeProgressText && hud.mode !== 'training' && (
            <span className="hidden sm:block text-[10px] text-[#f1f5f9] hud-text-shadow tracking-wide">
              {hud.modeProgressText}
            </span>
          )}
        </div>

        {/* Opponent Cluster */}
        <div className="flex-1 min-w-0 max-w-[380px] flex items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
          {/* Sleek Tapered Bars (Right-Aligned) */}
          <div className="flex-1 min-w-0 flex flex-col gap-1 -mr-1 sm:-mr-2">
            <div className="flex items-baseline justify-between gap-1.5 pl-1 pr-1.5 sm:pr-2">
              <span className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-[#f1f5f9] hud-text-shadow whitespace-nowrap shrink-0">
                {opponent.hp} / {opponent.maxHp}
              </span>
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span
                  className="hidden lg:inline text-[11px] font-medium hud-text-shadow shrink-0"
                  style={{ color: oppPalette.secondaryHex }}
                >
                  {oppElName}
                </span>
                <span className="font-display text-[11px] sm:text-[13px] font-semibold tracking-wide text-[#f8fafc] hud-text-shadow truncate">
                  {opponent.name}
                </span>
              </div>
            </div>

            {/* Tapered Crimson Health Bar */}
            <div
              className="relative h-2.5 sm:h-3 overflow-hidden border"
              style={{
                backgroundColor: highContrast ? 'rgba(0,0,0,0.88)' : 'rgba(13,20,30,0.68)',
                borderColor: highContrast ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.28)',
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 8px 100%)',
              }}
            >
              <div
                className="absolute inset-y-0 right-0 bg-[#f6ecd4]/70 transition-[width] duration-300"
                style={{ width: `${oppTrailPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 transition-[width] duration-100"
                style={{
                  width: `${oppHpPct}%`,
                  background: 'linear-gradient(270deg, #b91c2e 0%, #ef4454 100%)',
                }}
              />
            </div>

            {/* Slim Cyan Energy Bar */}
            <div className="flex items-center justify-end gap-2 pl-3 sm:pl-6">
              <span className="hidden sm:inline font-mono-num text-[10px] text-[#e2e8f0] hud-text-shadow whitespace-nowrap shrink-0">
                {opponent.energy}/{opponent.maxEnergy}
              </span>
              <div
                className="relative flex-1 h-1.5 sm:h-[7px] overflow-hidden border"
                style={{
                  backgroundColor: highContrast ? 'rgba(0,0,0,0.86)' : 'rgba(13,20,30,0.62)',
                  borderColor: highContrast ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.22)',
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 6px 100%)',
                }}
              >
                <div
                  className="h-full ml-auto transition-[width] duration-75"
                  style={{
                    width: `${oppEnergyPct}%`,
                    background: 'linear-gradient(270deg, #0284c7 0%, #67e8f9 100%)',
                  }}
                />
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-between pr-1.5 text-[10px] text-[#e2e8f0] hud-text-shadow">
              <span>{oppStateText}</span>
              <span className="font-mono-num uppercase tracking-wider opacity-85">
                {actionStateText(opponent.actionState)}
              </span>
            </div>
          </div>

          {/* Rotated Diamond Portrait Frame */}
          <div className="relative w-10 h-10 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center">
            <div
              className="absolute inset-0 rotate-45 border transition-colors"
              style={{
                backgroundColor: highContrast ? 'rgba(0,0,0,0.92)' : 'rgba(16,24,36,0.72)',
                borderColor: highContrast ? '#ffffff' : 'rgba(232,226,214,0.58)',
                boxShadow: `inset 0 0 12px ${oppPalette.primaryHex}44, 0 2px 10px rgba(0,0,0,0.35)`,
              }}
            />
            <div
              className="absolute inset-[3px] rotate-45 border border-white/15 pointer-events-none"
            />
            <div className="relative z-10 flex items-center justify-center">
              <ElementGlyph element={opponent.element} size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* UPDATE 1.3: PvE BOSS HEALTH BAR, PHASE MARKERS & TELEGRAPH WARNING */}
      {hud.boss && (
        <div
          data-testid="boss-health-bar"
          className="fixed top-[152px] sm:top-[160px] left-1/2 -translate-x-1/2 w-[min(94vw,620px)] pointer-events-none z-20"
        >
          <div className="bg-[#0d1119]/90 border px-4 py-2.5 shadow-2xl" style={{ borderColor: `${hud.boss.auraHex}99` }}>
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#f8fafc] uppercase leading-tight whitespace-nowrap">
                  {hud.boss.name}
                </div>
                <div className="hidden sm:block text-[10px] uppercase tracking-widest text-[#cbd5e1] leading-tight mt-0.5 whitespace-nowrap">
                  {hud.boss.epithet}
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className="text-[10px] font-display font-bold uppercase tracking-widest px-2 py-0.5 border whitespace-nowrap"
                  style={{ borderColor: hud.boss.auraHex, color: hud.boss.auraHex }}
                >
                  {hud.boss.phaseLabel}
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-[#f1f5f9] whitespace-nowrap">
                  {hud.boss.hp} / {hud.boss.maxHp}
                </span>
              </div>
            </div>
            <div className="relative h-3 bg-[#101824] border border-white/25 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                  background: `linear-gradient(90deg, ${hud.boss.auraHex} 0%, #ef4444 100%)`,
                }}
              />
              {/* Phase threshold markers: 60% & 30% */}
              <div className="absolute inset-y-0 left-[60%] w-[2px] bg-white/75" />
              <div className="absolute inset-y-0 left-[30%] w-[2px] bg-white/75" />
            </div>
            {hud.boss.telegraphText && (
              <div data-testid="boss-telegraph-bar" className="mt-1.5">
                <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-widest text-[#fef08a] mb-0.5">
                  <span>{hud.boss.telegraphText}</span>
                  <span>{Math.round(hud.boss.telegraphProgress * 100)}%</span>
                </div>
                <div className="h-1.5 bg-black/60 border border-[#f59e0b]/60 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#f59e0b] to-[#ef4444]"
                    style={{ width: `${Math.max(0, Math.min(100, hud.boss.telegraphProgress * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UPDATE 1.3: SPECTATOR READ-ONLY INDICATOR */}
      {hud.spectating && (
        <div
          data-testid="spectator-hud-badge"
          className="fixed top-[84px] left-1/2 -translate-x-1/2 px-3 py-1 bg-[#0d1119]/85 border border-[#38bdf8]/70 text-[#e0f2fe] font-display text-[11px] font-bold tracking-[0.2em] uppercase flex items-center gap-1.5 z-20"
        >
          <Eye size={13} className="text-[#38bdf8]" />
          <span>SPECTATING LIVE</span>
        </div>
      )}

      {/* FEEDBACK BANNER & ACTIVE ELEMENTAL INTERACTIONS */}
      {(hud.feedbackBanner || hud.activeInteractions.length > 0) && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-20 ${
            hud.boss ? 'top-[236px] sm:top-[244px]' : 'top-[148px] sm:top-[158px]'
          }`}
        >
          {hud.feedbackBanner && (
            <div
              data-testid="hud-feedback-banner"
              className="px-4 py-1.5 border font-display text-xs font-bold tracking-[0.16em] uppercase hud-text-shadow"
              style={{
                backgroundColor:
                  hud.feedbackBanner.tone === 'warn'
                    ? 'rgba(127, 29, 29, 0.9)'
                    : hud.feedbackBanner.tone === 'interaction'
                      ? 'rgba(15, 23, 42, 0.94)'
                      : 'rgba(10, 13, 20, 0.9)',
                borderColor:
                  hud.feedbackBanner.tone === 'warn'
                    ? '#ef4444'
                    : hud.feedbackBanner.tone === 'interaction'
                      ? '#fbbf24'
                      : hud.feedbackBanner.element
                        ? ELEMENT_DEFINITIONS[hud.feedbackBanner.element].glowHex
                        : '#d99b43',
                color:
                  hud.feedbackBanner.tone === 'warn'
                    ? '#fecaca'
                    : hud.feedbackBanner.tone === 'interaction'
                      ? '#fde68a'
                      : '#f8fafc',
              }}
            >
              {hud.feedbackBanner.text}
            </div>
          )}

          {hud.activeInteractions.length > 0 && (
            <div
              data-testid="hud-active-interactions"
              className="flex flex-wrap items-center justify-center gap-1.5"
            >
              {hud.activeInteractions.map((label) => (
                <span
                  key={label}
                  className="px-2.5 py-0.5 bg-[#0a0d14]/90 border border-[#fbbf24]/50 text-[10px] font-display font-bold tracking-widest text-[#fde68a] uppercase"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* LEFT-MID COMBO CHAIN TRACKER */}
      {(hud.comboCount > 0 || hud.comboStage > 0 || finisherBanner || hud.comboRouteLabel) && (
        <div
          data-testid="combo-hud"
          className={`fixed left-3 sm:left-6 md:left-8 top-28 sm:top-36 border px-3 sm:px-4 py-2 flex flex-col gap-1 ${panelCls}`}
        >
          <div className="flex items-baseline gap-2">
            {hud.comboCount > 0 && (
              <span
                className="font-mono-num text-xl sm:text-2xl font-bold leading-none"
                style={{ color: playerPalette.secondaryHex }}
              >
                {hud.comboCount}x
              </span>
            )}
            <span className="font-display text-[11px] sm:text-xs font-bold tracking-widest text-[#f7e1b5] uppercase">
              {finisherBanner
                ? `${finisherBanner}!`
                : hud.comboRouteLabel
                  ? hud.comboRouteLabel
                  : t.hud.comboChain}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((stageNum) => {
              const filled = hud.comboStage >= stageNum || Boolean(finisherBanner);
              return (
                <div
                  key={stageNum}
                  className="h-1.5 w-6 sm:w-7 transition-colors duration-100"
                  style={{
                    backgroundColor: filled
                      ? stageNum === 3
                        ? playerPalette.secondaryHex
                        : playerPalette.primaryHex
                      : 'rgba(255,255,255,0.14)',
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* TRAINING MODE PRACTICE & TUTORIAL PANEL */}
      {hud.mode === 'training' && (
        <div
          data-testid="training-toolbar"
          className={`fixed right-3 sm:right-6 md:right-8 top-28 sm:top-36 bg-[#0a0d14]/92 border border-[#d99b43]/40 flex flex-col gap-2 pointer-events-auto ${
            trainingPanelOpen ? 'w-72 max-h-[56vh] overflow-y-auto ea-scroll p-3' : 'w-auto px-2.5 py-1.5'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 ${
              trainingPanelOpen ? 'border-b border-white/10 pb-1.5' : ''
            }`}
          >
            <button
              type="button"
              tabIndex={-1}
              data-testid="training-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setTrainingPanelOpen((v) => !v);
              }}
              className="font-display text-[11px] font-bold tracking-widest text-[#d99b43] uppercase cursor-pointer"
            >
              {trainingPanelOpen ? `${t.hud.trainingPanel} ▾` : `${t.hud.trainingPanelShort} ▸`}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="training-reset-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetTraining();
              }}
              className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-[#f7e1b5] bg-[#161c28] hover:bg-[#1f2838] border border-[#d99b43]/40 cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>{t.common.reset}</span>
            </button>
          </div>

          {trainingPanelOpen && (
            <>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'controls', label: t.hud.tabDummy },
                    { id: 'tutorials', label: t.hud.tabTutorials },
                    { id: 'abilities', label: t.hud.tabAbilities },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`training-tab-${tab.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setTrainingPanelView(tab.id);
                    }}
                    className={`py-1 text-[10px] font-display font-bold border cursor-pointer ${
                      trainingPanelView === tab.id
                        ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                        : 'bg-[#090c12] text-[#cbd5e1] border-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {trainingPanelView === 'controls' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {dummyModes.map((dm) => {
                      const active = hud.trainingDummyMode === dm.id;
                      return (
                        <button
                          key={dm.id}
                          type="button"
                          tabIndex={-1}
                          data-testid={`dummy-mode-${dm.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onChangeDummyMode(dm.id);
                          }}
                          className={`py-1.5 px-2 text-[10px] font-semibold border cursor-pointer ${
                            active
                              ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                              : 'bg-[#090c12] text-[#cbd5e1] border-white/10 hover:border-white/30'
                          }`}
                        >
                          {dm.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-white/10">
                    <div>
                      <div className="text-[10px] text-[#9aa4b4] uppercase">{t.hud.liveDps}</div>
                      <div className="font-mono-num font-bold text-[#f7e1b5]">{hud.trainingDps}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#9aa4b4] uppercase">{t.hud.lastHit}</div>
                      <div className="font-mono-num font-bold text-[#7dd3fc]">
                        {hud.trainingLastHitDamage}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {trainingPanelView === 'tutorials' && (
                <div className="space-y-2">
                  <div className="flex gap-1">
                    {TRAINING_LESSONS.filter((g) => g.id !== 'abilities').map((group) => (
                      <button
                        key={group.id}
                        type="button"
                        tabIndex={-1}
                        onClick={() => setActiveLessonTab(group.id)}
                        className={`flex-1 py-1 text-[10px] font-bold border cursor-pointer ${
                          activeLessonTab === group.id
                            ? 'bg-[#192233] border-[#38bdf8] text-[#7dd3fc]'
                            : 'bg-[#090c12] border-white/10 text-[#9aa4b4]'
                        }`}
                      >
                        {t.training.tabs[group.id]}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {(
                      TRAINING_LESSONS.find((g) => g.id === activeLessonTab)?.steps ??
                      TRAINING_LESSONS[0].steps
                    ).map((step) => {
                      const loc = t.training.steps[step.id];
                      return (
                        <div
                          key={step.id}
                          className="bg-[#090c12] border border-white/10 p-2 text-[10px]"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-[#f3f0ea]">
                            <span>{loc?.title ?? step.title}</span>
                            <span className="font-mono-num text-[#f7e1b5] bg-[#161c28] px-1.5 py-0.5 shrink-0">
                              {step.keyBadge}
                            </span>
                          </div>
                          <p className="text-[#9aa4b4] mt-0.5 leading-snug">
                            {loc?.description ?? step.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {trainingPanelView === 'abilities' && (
                <div className="space-y-1.5">
                  {getTrainingAbilityDetails(player.element).map((ab) => {
                    const loc = t.elementRoles[ab.id];
                    return (
                      <div
                        key={ab.slot}
                        className="bg-[#090c12] border border-white/10 p-2 text-[10px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between font-bold text-[#f3f0ea]">
                          <span>
                            [{ab.slot}] {loc?.name ?? ab.name}
                          </span>
                          <span className="font-mono-num text-[#fde68a]">{ab.damage} DMG</span>
                        </div>
                        <p className="text-[#9aa4b4] leading-snug">
                          {loc?.description ?? ab.description}
                        </p>
                        <div className="flex justify-between font-mono-num text-[#7dd3fc] pt-0.5">
                          <span>
                            {ab.energyCost} {t.common.energyShort}
                          </span>
                          <span>
                            {ab.cooldownSeconds}
                            {t.common.secondsShort} {t.common.cooldownShort}
                          </span>
                          <span>{ab.range}m</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* CONDITIONAL AI DEBUG OVERLAY */}
      {hud.aiDebug && (
        <div
          data-testid="ai-debug-overlay"
          className="fixed left-4 md:left-8 bottom-28 w-72 bg-[#070a10]/94 border border-[#38bdf8]/55 p-3 text-[11px] font-mono-num text-[#e2e8f0] flex flex-col gap-1"
        >
          <div className="font-display text-[10px] font-bold tracking-widest text-[#7dd3fc] uppercase border-b border-white/10 pb-1">
            {t.hud.aiDebugTitle}
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">{t.hud.aiPersonality}:</span>
            <span>{t.personalities[hud.aiDebug.personality].name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">{t.hud.aiTier}:</span>
            <span>{t.tiers[hud.aiDebug.difficulty].label}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">{t.hud.aiIntent}:</span>
            <span className="text-[#fde68a]">{hud.aiDebug.currentIntent}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">{t.hud.aiDistance}:</span>
            <span>
              {hud.aiDebug.distanceToPlayer.toFixed(1)}m ({hud.aiDebug.preferredRange})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">{t.hud.aiPattern}:</span>
            <span className="text-[#7dd3fc]">{hud.aiDebug.patternDetected}</span>
          </div>
        </div>
      )}

      {/* PRE-MATCH CINEMATIC INTRODUCTION OVERLAY */}
      {hud.introActive && (
        <div
          data-testid="prematch-intro-overlay"
          className="fixed inset-x-0 bottom-32 sm:bottom-36 flex flex-col items-center justify-center gap-3 z-20 pointer-events-auto px-4"
        >
          <div className="bg-[#080b11]/92 border border-[#d99b43]/55 px-5 sm:px-7 py-3.5 flex items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <ElementGlyph element={player.element} size={24} />
              <div>
                <div className="font-display text-xs sm:text-sm font-bold text-[#f3f0ea]">
                  {player.name}
                </div>
                <div className="text-[11px]" style={{ color: playerPalette.secondaryHex }}>
                  {playerElName}
                </div>
              </div>
            </div>

            <div className="font-display text-base sm:text-lg font-extrabold tracking-[0.2em] text-[#d99b43]">
              VS
            </div>

            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="font-display text-xs sm:text-sm font-bold text-[#f3f0ea]">
                  {hud.boss ? hud.boss.name : t.personalities[hud.aiPersonality].name}
                </div>
                <div className="text-[11px]" style={{ color: oppPalette.secondaryHex }}>
                  {hud.boss
                    ? `${oppElName} · ${hud.boss.epithet}`
                    : `${oppElName} · ${t.tiers[hud.aiDifficulty].label}`}
                </div>
              </div>
              <ElementGlyph element={opponent.element} size={24} />
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="skip-intro-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onSkipIntro();
            }}
            className="px-4 py-1.5 bg-[#0a0d14]/92 hover:bg-[#161c28] border border-[#d99b43]/45 text-xs font-display font-bold tracking-widest text-[#f7e1b5] cursor-pointer"
          >
            {t.hud.skipIntro} · {hud.introTimer.toFixed(1)}
            {t.common.secondsShort}
          </button>
        </div>
      )}

      {/* ONLINE PRE-FIGHT COUNTDOWN OVERLAY */}
      {hud.online && hud.online.phase === 'countdown' && (
        <div
          data-testid="online-countdown"
          className="fixed inset-x-0 top-1/3 -translate-y-1/2 flex flex-col items-center justify-center gap-2 pointer-events-none z-20"
        >
          <div className="bg-[#080b11]/92 border border-[#d99b43]/60 px-8 py-4 text-center">
            <div className="font-display text-xs tracking-[0.22em] text-[#d99b43] uppercase mb-1">
              {t.hud.onlineDuel}
            </div>
            <div className="font-mono-num text-5xl font-extrabold text-[#f7e1b5] hud-text-shadow">
              {Math.max(1, Math.ceil(hud.online.countdownSeconds))}
            </div>
          </div>
        </div>
      )}

      {/* ONLINE RECONNECTION BANNER */}
      {hud.online && (hud.online.phase === 'paused_reconnect' || hud.online.reconnectNotice) && (
        <div
          data-testid="online-reconnect-banner"
          className="fixed top-32 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#221316]/95 border border-[#fbbf24]/70 px-5 py-2.5 text-center"
        >
          <div className="font-display text-xs font-bold tracking-[0.14em] text-[#fde68a] uppercase">
            {hud.online.reconnectNotice || t.hud.opponentReconnecting}
          </div>
          {hud.online.reconnectGraceRemaining > 0 && (
            <div className="font-mono-num text-[11px] text-[#fca5a5] mt-0.5">
              {Math.ceil(hud.online.reconnectGraceRemaining)}
              {t.common.secondsShort}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-LEFT MINIMAL SIGNAL PING INDICATOR (ONLINE) */}
      {hud.online && (
        <div
          data-testid="online-net-badge"
          title={connLabel}
          className="fixed left-3 sm:left-6 md:left-8 bottom-3 sm:bottom-4 flex items-end gap-2 pointer-events-none z-10"
        >
          <svg
            width="18"
            height="14"
            viewBox="0 0 18 14"
            aria-hidden="true"
            className="shrink-0"
          >
            {[0, 1, 2, 3].map((idx) => {
              const barColor =
                hud.online!.connectionStatus === 'connected'
                  ? '#4ade80'
                  : hud.online!.connectionStatus === 'unstable' ||
                      hud.online!.connectionStatus === 'reconnecting'
                    ? '#fbbf24'
                    : '#f87171';
              const active =
                hud.online!.connectionStatus === 'connected' ||
                (hud.online!.connectionStatus === 'unstable' && idx < 3) ||
                (hud.online!.connectionStatus === 'reconnecting' && idx < 2) ||
                idx < 1;
              const h = 4 + idx * 3;
              return (
                <rect
                  key={idx}
                  x={idx * 4.5}
                  y={14 - h}
                  width="3"
                  height={h}
                  rx="0.5"
                  fill={active ? barColor : 'rgba(255,255,255,0.28)'}
                />
              );
            })}
          </svg>
          <span
            data-testid="online-hud-ping"
            className="font-mono-num text-[11px] sm:text-xs font-medium text-[#f8fafc] hud-text-shadow leading-none"
          >
            {hud.online.pingMs !== null ? `${hud.online.pingMs} ms` : '-- ms'}
          </span>
        </div>
      )}

      {/* DESKTOP BOTTOM ABILITY DOCK (4 Diamond-Framed Icons) */}
      {!hideBottomDockForTouch && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5 px-4"
          style={
            effectiveScale !== 1
              ? {
                  transform: `translate(-50%, 0) scale(${effectiveScale})`,
                  transformOrigin: 'bottom center',
                }
              : undefined
          }
        >
          {player.castingAbilityName && (
            <div
              data-testid="casting-progress-bar"
              className="w-64 bg-[#101824]/78 border px-3 py-1.5"
              style={{ borderColor: playerPalette.glowHex }}
            >
              <div className="flex items-center justify-between text-[10px] font-display font-semibold tracking-wider text-[#f8fafc] mb-1">
                <span>
                  {t.hud.castBanner}: {player.castingAbilityName.toUpperCase()}
                </span>
                <span className="font-mono-num">{Math.round(player.castingProgress * 100)}%</span>
              </div>
              <div className="h-1 bg-white/15 overflow-hidden">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${Math.min(100, Math.round(player.castingProgress * 100))}%`,
                    backgroundColor: playerPalette.glowHex,
                  }}
                />
              </div>
            </div>
          )}

          {!hud.pointerLocked && !hud.introActive && (
            <div className="pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestLock();
                }}
                className="px-3.5 py-1 rounded-full bg-[#101824]/65 border border-white/30 text-[11px] font-medium text-[#f8fafc] hover:bg-[#1a2738]/80 cursor-pointer transition-colors"
              >
                {t.hud.clickToLock}
              </button>
            </div>
          )}

          <div className="flex items-center justify-center gap-3 sm:gap-5 py-1.5">
            {/* Left Flank: Trap (T) & Decoy (G) Tactical Mini-Slots */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 pr-2 border-r border-white/25">
              {(() => {
                const trapCd = player.trapCooldown ?? 0;
                const trapOnCd = trapCd > 0.05;
                const decoyCd = player.decoyCooldown ?? 0;
                const decoyOnCd = decoyCd > 0.05;
                const items = [
                  {
                    key: 'T',
                    testId: 'hud-slot-trap',
                    title: t.settings.controls.actions.trap,
                    cd: trapCd,
                    onCd: trapOnCd,
                    cdPct: Math.min(100, (trapCd / 9.0) * 100),
                    icon: <Sparkles size={16} />,
                  },
                  {
                    key: 'G',
                    testId: 'hud-slot-decoy',
                    title: t.settings.controls.actions.decoy,
                    cd: decoyCd,
                    onCd: decoyOnCd,
                    cdPct: Math.min(100, (decoyCd / 12.0) * 100),
                    icon: <Eye size={16} />,
                  },
                ];
                return items.map((item) => (
                  <div
                    key={item.key}
                    data-testid={item.testId}
                    title={item.title}
                    className="flex flex-col items-center gap-1.5"
                    style={{ opacity: item.onCd ? 0.85 : 1 }}
                  >
                    <div className="relative w-10 h-10 flex items-center justify-center">
                      <div
                        className="absolute inset-1 rotate-45 overflow-hidden border"
                        style={{
                          backgroundColor: highContrast ? 'rgba(0,0,0,0.92)' : 'rgba(10,16,26,0.82)',
                          borderColor: item.onCd ? 'rgba(255,255,255,0.3)' : 'rgba(241,245,249,0.62)',
                        }}
                      >
                        {item.onCd && (
                          <div
                            className="absolute inset-x-0 bottom-0 bg-[#05080f]/82"
                            style={{ height: `${item.cdPct}%` }}
                          />
                        )}
                      </div>
                      <div
                        className="relative z-10 text-[#f1f5f9]"
                        style={{ opacity: item.onCd ? 0.25 : 0.95 }}
                      >
                        {item.icon}
                      </div>
                      {item.onCd && (
                        <span className="absolute inset-0 z-20 flex items-center justify-center font-mono-num text-[11px] font-bold text-white hud-text-shadow">
                          {Math.ceil(item.cd)}
                        </span>
                      )}
                    </div>
                    <span className="px-1.5 py-0.5 bg-[#0a101a]/80 border border-white/20 font-mono-num text-[10px] font-semibold text-[#f1f5f9] leading-none">
                      {item.key}
                    </span>
                  </div>
                ));
              })()}
            </div>

            {/* Center: Existing 4 Elemental Abilities (Q / E / R / F) */}
            <div className="flex items-center justify-center gap-4 sm:gap-6">
              {player.abilities.map((ab) => {
                const loc = t.elementRoles[ab.id];
                const onCooldown = ab.cooldownRemaining > 0.05;
                const lowEnergy = player.energy < ab.energyCost;
                const ready = !onCooldown && !lowEnergy;
                const cdPct =
                  ab.cooldownTotal > 0
                    ? Math.min(100, (ab.cooldownRemaining / ab.cooldownTotal) * 100)
                    : 0;

                return (
                  <div
                    key={ab.id}
                    title={`${loc?.name ?? ab.name} (${ab.energyCost} ${t.common.energyShort})`}
                    className="flex flex-col items-center gap-1.5"
                    style={{ opacity: lowEnergy && !onCooldown ? 0.56 : 1 }}
                  >
                    <div className="relative w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center">
                      <div
                        className="absolute inset-1.5 rotate-45 overflow-hidden border transition-colors"
                        style={{
                          backgroundColor: highContrast
                            ? 'rgba(0,0,0,0.92)'
                            : ready
                              ? 'rgba(10,16,26,0.82)'
                              : 'rgba(10,16,26,0.86)',
                          borderColor: ready
                            ? highContrast
                              ? '#ffffff'
                              : `${playerPalette.secondaryHex}dd`
                            : 'rgba(255,255,255,0.28)',
                          boxShadow: ready
                            ? `0 3px 14px rgba(0,0,0,0.45), inset 0 0 14px ${playerPalette.primaryHex}55`
                            : '0 2px 10px rgba(0,0,0,0.38)',
                        }}
                      >
                        {onCooldown && (
                          <div
                            className="absolute inset-x-0 bottom-0 bg-[#05080f]/82"
                            style={{ height: `${cdPct}%` }}
                          />
                        )}
                      </div>

                      <div
                        className="relative z-10 flex items-center justify-center"
                        style={{ opacity: onCooldown ? 0.28 : 1 }}
                      >
                        <AbilityIcon abilityId={ab.id} element={player.element} size={22} />
                      </div>

                      {onCooldown && (
                        <span className="absolute inset-0 z-20 flex items-center justify-center font-mono-num text-xs font-bold text-[#f8fafc] hud-text-shadow">
                          {ab.cooldownRemaining.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <span className="px-1.5 py-0.5 bg-[#0a101a]/80 border border-white/22 font-mono-num text-[10px] font-semibold tracking-wider text-[#f8fafc] leading-none">
                      {ab.slot}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Right Flank: Awakening (C) & Ultimate (X) Signature Slots */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 pl-2 border-l border-white/25">
              {(() => {
                const awkPct = Math.max(0, Math.min(100, Math.round(player.awakeningMeter ?? 0)));
                const awkActive = Boolean(player.awakenedActive);
                const awkReady = awkPct >= 100 && !awkActive;
                const ultPct = Math.max(0, Math.min(100, Math.round(player.ultimateMeter ?? 0)));
                const ultReady = ultPct >= 100;
                const ultPhase = player.ultimatePhase ?? 'none';

                return (
                  <>
                    {/* Awakening Slot (C) */}
                    <div
                      data-testid="hud-slot-awakening"
                      title={player.awakeningName ?? t.settings.controls.actions.awakening}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <div className="relative w-10 h-10 flex items-center justify-center">
                        <div
                          className="absolute inset-1 rotate-45 overflow-hidden border transition-colors"
                          style={{
                            backgroundColor: highContrast ? 'rgba(0,0,0,0.92)' : 'rgba(10,16,26,0.84)',
                            borderColor:
                              awkActive || awkReady
                                ? '#f6d186'
                                : 'rgba(246,209,134,0.45)',
                            boxShadow:
                              awkActive || awkReady
                                ? `0 0 14px ${playerPalette.glowHex}77`
                                : 'none',
                          }}
                        >
                          <div
                            className="absolute inset-x-0 bottom-0 transition-[height] duration-150"
                            style={{
                              height: `${
                                awkActive
                                  ? Math.max(
                                      0,
                                      Math.min(
                                        100,
                                        ((player.awakenedRemaining ?? 0) /
                                          Math.max(1, player.awakenedDuration ?? 10)) *
                                          100,
                                      ),
                                    )
                                  : awkPct
                              }%`,
                              background: awkActive
                                ? 'linear-gradient(0deg, #d97706 0%, #fde68a 100%)'
                                : `linear-gradient(0deg, ${playerPalette.primaryHex}bb 0%, #f6d186bb 100%)`,
                            }}
                          />
                        </div>
                        <div className="relative z-10 text-[#fef3c7]">
                          <Flame size={16} />
                        </div>
                        <span className="absolute -top-1.5 -right-2 z-20 font-mono-num text-[9px] font-bold px-1 bg-[#070b12]/92 border border-[#f6d186]/45 text-[#fde68a] leading-tight">
                          {awkActive
                            ? `${Math.ceil(player.awakenedRemaining ?? 0)}s`
                            : `${awkPct}%`}
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 bg-[#0a101a]/82 border border-[#f6d186]/35 font-mono-num text-[10px] font-semibold text-[#fde68a] leading-none">
                        C
                      </span>
                    </div>

                    {/* Ultimate Slot (X) */}
                    <div
                      data-testid="hud-slot-ultimate"
                      title={player.ultimateName ?? t.settings.controls.actions.ultimate}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <div className="relative w-12 h-12 flex items-center justify-center">
                        <div
                          className="absolute inset-1 rotate-45 overflow-hidden border-2 transition-colors"
                          style={{
                            backgroundColor: highContrast ? 'rgba(0,0,0,0.92)' : 'rgba(10,16,26,0.86)',
                            borderColor:
                              ultReady || ultPhase !== 'none'
                                ? playerPalette.secondaryHex
                                : 'rgba(255,255,255,0.45)',
                            boxShadow:
                              ultReady || ultPhase !== 'none'
                                ? `0 0 18px ${playerPalette.glowHex}99, inset 0 0 12px ${playerPalette.primaryHex}88`
                                : '0 2px 10px rgba(0,0,0,0.4)',
                          }}
                        >
                          <div
                            className="absolute inset-x-0 bottom-0 transition-[height] duration-150"
                            style={{
                              height: `${ultPct}%`,
                              background: `linear-gradient(0deg, ${playerPalette.primaryHex}dd 0%, ${playerPalette.secondaryHex}ee 100%)`,
                            }}
                          />
                        </div>
                        <div className="relative z-10 text-white">
                          <Crown size={19} />
                        </div>
                        <span className="absolute -top-1.5 -right-2 z-20 font-mono-num text-[9px] font-bold px-1 bg-[#070b12]/92 border border-white/35 text-white leading-tight">
                          {ultPct}%
                        </span>
                      </div>
                      <span
                        className="px-1.5 py-0.5 bg-[#0a101a]/82 border border-white/30 font-mono-num text-[10px] font-bold leading-none"
                        style={{ color: ultReady ? playerPalette.secondaryHex : '#f8fafc' }}
                      >
                        X
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2.5 text-[10px] sm:text-[11px] text-[#f1f5f9] tracking-wide text-center whitespace-nowrap">
            <span className="px-2.5 py-0.5 bg-[#0a101a]/72 border border-white/15">
              {t.hud.controlsLine}
            </span>
            {((hud.activeTerrainCount ?? 0) > 0 || (hud.activeTrapCount ?? 0) > 0) && (
              <span
                data-testid="hud-terrain-badge"
                className="hidden lg:inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#0a101a]/82 border border-white/25 text-[10px] font-mono-num text-[#fde68a]"
              >
                Z:{hud.activeTerrainCount ?? 0} · T:{hud.activeTrapCount ?? 0}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
