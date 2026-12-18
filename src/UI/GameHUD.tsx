import { useEffect, useState } from 'react';
import { Pause, RotateCcw, Shield, Sparkles, Volume2, VolumeX, Wifi, WifiOff, Zap } from 'lucide-react';
import type { MatchHUDState, TrainingDummyMode } from '../core/types';
import { AI_PERSONALITIES } from '../ai/AIPersonality';
import { COMBAT_CONFIG } from '../combat/CombatConfig';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { TIER_METADATA } from '../store/ProgressionStore';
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
  onToggleMute: () => void;
  onPause: () => void;
  onRequestLock: () => void;
  onSkipIntro: () => void;
  onChangeDummyMode: (mode: TrainingDummyMode) => void;
  onResetTraining: () => void;
}

const DUMMY_MODE_LABELS: Array<{ id: TrainingDummyMode; label: string }> = [
  { id: 'stationary', label: 'Stationary' },
  { id: 'moving', label: 'Moving' },
  { id: 'defensive', label: 'Defensive' },
  { id: 'sparring', label: 'AI Sparring' },
];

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
  onToggleMute,
  onPause,
  onRequestLock,
  onSkipIntro,
  onChangeDummyMode,
  onResetTraining,
}: GameHUDProps) {
  const { player, opponent } = hud;
  const playerPalette = ELEMENT_DEFINITIONS[player.element];
  const oppPalette = ELEMENT_DEFINITIONS[opponent.element];
  const [trainingPanelView, setTrainingPanelView] = useState<'controls' | 'tutorials' | 'abilities'>('controls');
  const [activeLessonTab, setActiveLessonTab] = useState<TrainingTabId>('movement');
  const [trainingPanelOpen, setTrainingPanelOpen] = useState(!hideBottomDockForTouch);

  useEffect(() => {
    setTrainingPanelOpen(!hideBottomDockForTouch);
  }, [hideBottomDockForTouch]);

  // Trailing damage ghost bars for AAA fighting game feel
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

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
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
            <div>{ev.isBlocked ? `BLOCKED -${ev.amount}` : `-${ev.amount}`}</div>
          )}
        </div>
      ))}

      {/* TOP BAR: Player Vital Cluster | Round & Timer | Opponent Vital Cluster */}
      <div className="w-full px-5 md:px-8 pt-4 flex items-start justify-between gap-4">
        {/* Player Cluster */}
        <div className="w-full max-w-[355px] bg-[#0a0d14]/90 border border-[#d99b43]/35 p-3">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <ElementGlyph element={player.element} size={20} />
              <span className="font-display text-sm font-bold text-[#f3f0ea] truncate">
                {player.name}
              </span>
              <span className="text-xs font-medium" style={{ color: playerPalette.secondaryHex }}>
                {playerPalette.name}
              </span>
            </div>
            <span className="font-mono-num text-xs font-bold text-[#f3f0ea]">
              {player.hp} / {player.maxHp}
            </span>
          </div>

          {/* Health Bar with trailing damage ghost */}
          <div className="relative h-3.5 bg-[#161b26] border border-white/10 overflow-hidden mb-1.5">
            <div
              className="absolute inset-y-0 left-0 bg-[#f7e1b5]/70 transition-[width] duration-300"
              style={{ width: `${playerTrailPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-[width] duration-100"
              style={{
                width: `${playerHpPct}%`,
                backgroundColor: lowHp ? '#dc2626' : '#c2410c',
              }}
            />
          </div>

          {/* Energy Bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 h-2 bg-[#161b26] border border-white/10 overflow-hidden">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${playerEnergyPct}%`,
                  backgroundColor: playerPalette.glowHex,
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[#cbd5e1] w-16 text-right whitespace-nowrap shrink-0">
              {player.energy} / {player.maxEnergy}
            </span>
          </div>

          {(player.isBlocking ||
            player.isShielded ||
            player.isStunned ||
            player.isSlowed ||
            player.isImprisoned ||
            hud.playerCounterReady) && (
            <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-[11px] font-semibold tracking-wider">
              {hud.playerCounterReady && (
                <span className="px-1.5 py-0.5 bg-[#d99b43]/25 border border-[#fbbf24] text-[#fde68a]">
                  COUNTER READY
                </span>
              )}
              {player.isBlocking && (
                <span className="flex items-center gap-1 text-[#cbd5e1]">
                  <Shield size={12} /> GUARDING
                </span>
              )}
              {player.isShielded && (
                <span className="flex items-center gap-1 text-[#7dd3fc]">
                  <Sparkles size={12} /> WARD ACTIVE
                </span>
              )}
              {player.isSlowed && (
                <span className="text-[#38bdf8]">SLOWED</span>
              )}
              {player.isImprisoned && (
                <span className="text-[#67e8f9]">ICE PRISON</span>
              )}
              {player.isStunned && (
                <span className="flex items-center gap-1 text-[#fca5a5]">
                  <Zap size={12} /> STUNNED
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Center Round Indicator, Match Timer & Utility Controls */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div className="flex flex-col items-center bg-[#0a0d14]/92 border border-[#d99b43]/40 px-5 py-1.5">
            <span className="font-display text-[10px] tracking-[0.22em] text-[#d99b43] uppercase">
              {hud.mode === 'training'
                ? 'PRACTICE ARENA'
                : `${hud.modeLabel.toUpperCase()} · R${hud.currentRound}`}
            </span>
            <span className="font-mono-num text-xl md:text-2xl font-bold tracking-wider text-[#f7e1b5] hud-text-shadow leading-tight">
              {hud.mode === 'training' ? 'TRAINING' : formatTimer(hud.matchTimeRemaining)}
            </span>
            {(hud.modeProgressText || hud.modeObjective) && hud.mode !== 'training' && (
              <span className="text-[10px] text-[#cbd5e1] mt-0.5 tracking-wide">
                {hud.modeProgressText ?? hud.modeObjective}
              </span>
            )}
          </div>

          {hud.online && (
            <div
              data-testid="online-net-badge"
              className="flex items-center gap-1.5 px-2.5 py-0.5 bg-[#0a0d14]/92 border border-white/15 text-[11px] font-mono-num"
            >
              {hud.online.connectionStatus === 'connected' || hud.online.connectionStatus === 'unstable' ? (
                <Wifi
                  size={12}
                  style={{
                    color: hud.online.connectionStatus === 'connected' ? '#4ade80' : '#fbbf24',
                  }}
                />
              ) : (
                <WifiOff size={12} style={{ color: '#f87171' }} />
              )}
              <span
                style={{
                  color:
                    hud.online.connectionStatus === 'connected'
                      ? '#4ade80'
                      : hud.online.connectionStatus === 'unstable' ||
                          hud.online.connectionStatus === 'reconnecting'
                        ? '#fbbf24'
                        : '#fca5a5',
                }}
              >
                {hud.online.connectionStatus === 'connected'
                  ? 'LIVE'
                  : hud.online.connectionStatus.toUpperCase()}
              </span>
              <span className="text-[#64748b]">·</span>
              <span data-testid="online-hud-ping" className="text-[#f7e1b5]">
                {hud.online.pingMs !== null ? `${hud.online.pingMs} ms` : '-- ms'}
              </span>
              {typeof hud.online.jitterMs === 'number' && hud.online.pingMs !== null && (
                <span className="text-[#94a3b8] text-[10px]">
                  ±{hud.online.jitterMs}ms
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#0a0d14]/90 hover:bg-[#171d29] border border-white/15 text-[#cbd5e1] cursor-pointer"
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Match"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="px-3 h-9 flex items-center gap-1.5 bg-[#0a0d14]/90 hover:bg-[#171d29] border border-white/15 text-xs font-semibold text-[#f3f0ea] cursor-pointer"
            >
              <Pause size={14} />
              <span>Pause</span>
            </button>
          </div>
        </div>

        {/* Opponent Cluster */}
        <div className="w-full max-w-[355px] bg-[#0a0d14]/90 border border-white/15 p-3">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="font-mono-num text-xs font-bold text-[#f3f0ea] whitespace-nowrap shrink-0">
              {opponent.hp} / {opponent.maxHp}
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium" style={{ color: oppPalette.secondaryHex }}>
                {oppPalette.name}
              </span>
              <span className="font-display text-sm font-bold text-[#f3f0ea] truncate">
                {opponent.name}
              </span>
              <ElementGlyph element={opponent.element} size={20} />
            </div>
          </div>

          {/* Health Bar */}
          <div className="relative h-3.5 bg-[#161b26] border border-white/10 overflow-hidden mb-1.5">
            <div
              className="absolute inset-y-0 right-0 bg-[#f7e1b5]/70 transition-[width] duration-300"
              style={{ width: `${oppTrailPct}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 transition-[width] duration-100"
              style={{
                width: `${oppHpPct}%`,
                backgroundColor: oppPalette.primaryHex,
              }}
            />
          </div>

          {/* Opponent Energy Bar */}
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[11px] text-[#cbd5e1] w-16 whitespace-nowrap shrink-0">
              {opponent.energy} / {opponent.maxEnergy}
            </span>
            <div className="relative flex-1 h-2 bg-[#161b26] border border-white/10 overflow-hidden">
              <div
                className="h-full ml-auto transition-[width] duration-75"
                style={{
                  width: `${oppEnergyPct}%`,
                  backgroundColor: oppPalette.glowHex,
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between mt-1.5 text-[11px] text-[#9aa4b4]">
            <span>
              {opponent.isStunned
                ? 'STUNNED'
                : opponent.isImprisoned
                  ? 'ICE PRISON'
                  : opponent.isSlowed
                    ? 'SLOWED'
                    : opponent.isBlocking
                      ? 'GUARDING'
                      : opponent.isShielded
                        ? 'WARDED'
                        : 'COMBAT READY'}
            </span>
            <span className="font-mono-num text-[10px] uppercase tracking-wider">
              {opponent.actionState.replace('_', ' ')}
            </span>
          </div>
        </div>
      </div>

      {/* PROTOTYPE 0.5 FEEDBACK BANNER & ACTIVE ELEMENTAL INTERACTIONS */}
      {(hud.feedbackBanner || hud.activeInteractions.length > 0) && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-20">
          {hud.feedbackBanner && (
            <div
              data-testid="hud-feedback-banner"
              className="px-4 py-1.5 border font-display text-xs font-bold tracking-[0.18em] uppercase hud-text-shadow"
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
          className="fixed left-6 md:left-8 top-36 bg-[#0a0d14]/90 border border-[#d99b43]/40 px-4 py-2.5 flex flex-col gap-1.5"
        >
          <div className="flex items-baseline gap-2">
            {hud.comboCount > 0 && (
              <span
                className="font-mono-num text-2xl font-bold leading-none"
                style={{ color: playerPalette.secondaryHex }}
              >
                {hud.comboCount}x
              </span>
            )}
            <span className="font-display text-xs font-bold tracking-widest text-[#f7e1b5] uppercase">
              {finisherBanner
                ? `${finisherBanner}!`
                : hud.comboRouteLabel
                  ? hud.comboRouteLabel
                  : 'COMBO CHAIN'}
            </span>
          </div>
          {/* 3-Stage Chain Pips: Light -> Light -> Heavy Finish */}
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((stageNum) => {
              const filled = hud.comboStage >= stageNum || Boolean(finisherBanner);
              return (
                <div
                  key={stageNum}
                  className="h-1.5 w-7 transition-colors duration-100"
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
          className={`fixed right-4 md:right-8 top-32 md:top-36 bg-[#0a0d14]/92 border border-[#d99b43]/40 flex flex-col gap-2.5 pointer-events-auto ${
            trainingPanelOpen ? 'w-72 max-h-[58vh] overflow-y-auto p-3' : 'w-auto px-2.5 py-1.5'
          }`}
        >
          <div className={`flex items-center justify-between gap-2 ${trainingPanelOpen ? 'border-b border-white/10 pb-1.5' : ''}`}>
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
              {trainingPanelOpen ? 'Training Ground ▾' : 'Training ▸'}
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
              <span>RESET</span>
            </button>
          </div>

          {trainingPanelOpen && (
          <>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'controls', label: 'Dummy' },
                { id: 'tutorials', label: 'Tutorials' },
                { id: 'abilities', label: 'Abilities' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                tabIndex={-1}
                data-testid={`training-tab-${t.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setTrainingPanelView(t.id);
                }}
                className={`py-1 text-[10px] font-display font-bold border cursor-pointer ${
                  trainingPanelView === t.id
                    ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                    : 'bg-[#090c12] text-[#cbd5e1] border-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {trainingPanelView === 'controls' && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {DUMMY_MODE_LABELS.map((dm) => {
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
                  <div className="text-[10px] text-[#9aa4b4] uppercase">Live DPS</div>
                  <div className="font-mono-num font-bold text-[#f7e1b5]">{hud.trainingDps}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#9aa4b4] uppercase">Last Hit</div>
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
                    {group.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                {(
                  TRAINING_LESSONS.find((g) => g.id === activeLessonTab)?.steps ??
                  TRAINING_LESSONS[0].steps
                ).map((step) => (
                  <div key={step.id} className="bg-[#090c12] border border-white/10 p-2 text-[10px]">
                    <div className="flex items-center justify-between gap-2 font-bold text-[#f3f0ea]">
                      <span>{step.title}</span>
                      <span className="font-mono-num text-[#f7e1b5] bg-[#161c28] px-1.5 py-0.5">
                        {step.keyBadge}
                      </span>
                    </div>
                    <p className="text-[#9aa4b4] mt-0.5 leading-snug">{step.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {trainingPanelView === 'abilities' && (
            <div className="space-y-1.5">
              {getTrainingAbilityDetails(player.element).map((ab) => (
                <div key={ab.slot} className="bg-[#090c12] border border-white/10 p-2 text-[10px] space-y-0.5">
                  <div className="flex items-center justify-between font-bold text-[#f3f0ea]">
                    <span>
                      [{ab.slot}] {ab.name}
                    </span>
                    <span className="font-mono-num text-[#fde68a]">{ab.damage} DMG</span>
                  </div>
                  <p className="text-[#9aa4b4] leading-snug">{ab.description}</p>
                  <div className="flex justify-between font-mono-num text-[#7dd3fc] pt-0.5">
                    <span>{ab.energyCost} Energy</span>
                    <span>{ab.cooldownSeconds}s CD</span>
                    <span>{ab.range}m</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          </>
          )}
        </div>
      )}

      {/* CONDITIONAL AI DEBUG OVERLAY (ONLY VISIBLE WHEN ENABLED IN SETTINGS) */}
      {hud.aiDebug && (
        <div
          data-testid="ai-debug-overlay"
          className="fixed left-6 md:left-8 bottom-28 w-72 bg-[#070a10]/94 border border-[#38bdf8]/55 p-3 text-[11px] font-mono-num text-[#e2e8f0] flex flex-col gap-1"
        >
          <div className="font-display text-[10px] font-bold tracking-widest text-[#7dd3fc] uppercase border-b border-white/10 pb-1">
            AI Behavior Debug
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">Personality:</span>
            <span>{AI_PERSONALITIES[hud.aiDebug.personality].name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">Tier:</span>
            <span>{TIER_METADATA[hud.aiDebug.difficulty].label}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">Intent:</span>
            <span className="text-[#fde68a]">{hud.aiDebug.currentIntent}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">Distance / Pref:</span>
            <span>
              {hud.aiDebug.distanceToPlayer.toFixed(1)}m ({hud.aiDebug.preferredRange})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa4b4]">Pattern:</span>
            <span className="text-[#7dd3fc]">{hud.aiDebug.patternDetected}</span>
          </div>
          <div className="text-[10px] text-[#9aa4b4] pt-0.5">
            {hud.aiDebug.adaptationNote}
          </div>
        </div>
      )}

      {/* PRE-MATCH CINEMATIC INTRODUCTION OVERLAY */}
      {hud.introActive && (
        <div
          data-testid="prematch-intro-overlay"
          className="fixed inset-x-0 bottom-36 flex flex-col items-center justify-center gap-3 z-20 pointer-events-auto"
        >
          <div className="bg-[#080b11]/92 border border-[#d99b43]/55 px-7 py-4 flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <ElementGlyph element={player.element} size={26} />
              <div>
                <div className="font-display text-sm font-bold text-[#f3f0ea]">
                  {player.name}
                </div>
                <div className="text-[11px]" style={{ color: playerPalette.secondaryHex }}>
                  {playerPalette.name}
                </div>
              </div>
            </div>

            <div className="font-display text-lg font-extrabold tracking-[0.2em] text-[#d99b43]">
              VS
            </div>

            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <div className="font-display text-sm font-bold text-[#f3f0ea]">
                  {AI_PERSONALITIES[hud.aiPersonality].name}
                </div>
                <div className="text-[11px]" style={{ color: oppPalette.secondaryHex }}>
                  {oppPalette.name} · {TIER_METADATA[hud.aiDifficulty].label}
                </div>
              </div>
              <ElementGlyph element={opponent.element} size={26} />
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
            SKIP INTRO (SPACE) · {hud.introTimer.toFixed(1)}s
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
            <div className="font-display text-xs tracking-[0.26em] text-[#d99b43] uppercase mb-1">
              Synchronizing Duelists
            </div>
            <div className="font-mono-num text-5xl font-extrabold text-[#f7e1b5] hud-text-shadow">
              {Math.max(1, Math.ceil(hud.online.countdownSeconds))}
            </div>
          </div>
        </div>
      )}

      {/* ONLINE RECONNECTION / DISCONNECT GRACE BANNER */}
      {hud.online && (hud.online.phase === 'paused_reconnect' || hud.online.reconnectNotice) && (
        <div
          data-testid="online-reconnect-banner"
          className="fixed top-32 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#221316]/95 border border-[#fbbf24]/70 px-5 py-2.5 text-center"
        >
          <div className="font-display text-xs font-bold tracking-[0.16em] text-[#fde68a] uppercase">
            {hud.online.reconnectNotice || 'Waiting for Opponent Reconnection'}
          </div>
          {hud.online.reconnectGraceRemaining > 0 && (
            <div className="font-mono-num text-[11px] text-[#fca5a5] mt-0.5">
              Grace window: {Math.ceil(hud.online.reconnectGraceRemaining)}s remaining
            </div>
          )}
        </div>
      )}

      {/* BOTTOM ABILITY DOCK: Hidden when mobile Touch Controls overlay is active */}
      {!hideBottomDockForTouch && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-full max-w-2xl px-4">
          {player.castingAbilityName && (
            <div
              data-testid="casting-progress-bar"
              className="w-72 bg-[#0a0d14]/94 border px-3 py-1.5 mb-0.5"
              style={{ borderColor: playerPalette.glowHex }}
            >
              <div className="flex items-center justify-between text-[11px] font-display font-bold tracking-wider text-[#f7e1b5] mb-1">
                <span>CASTING {player.castingAbilityName.toUpperCase()}</span>
                <span className="font-mono-num">{Math.round(player.castingProgress * 100)}%</span>
              </div>
              <div className="h-1.5 bg-[#161b26] overflow-hidden">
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

          {!hud.pointerLocked && (
            <div className="pointer-events-auto mb-0.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestLock();
                }}
                className="px-3.5 py-1 bg-[#0a0d14]/92 border border-[#d99b43]/45 text-[11px] font-medium text-[#f7e1b5] hover:bg-[#171d29] cursor-pointer"
              >
                Click arena to lock camera mouse control · Tab to pause
              </button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-2.5 w-full">
            {player.abilities.map((ab) => {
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
                  className="relative bg-[#0a0d14]/92 border p-2.5 overflow-hidden"
                  style={{
                    borderColor: ready ? playerPalette.primaryHex : 'rgba(255,255,255,0.14)',
                    opacity: lowEnergy && !onCooldown ? 0.65 : 1,
                  }}
                >
                  {onCooldown && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-[#040609]/80 pointer-events-none"
                      style={{ height: `${cdPct}%` }}
                    />
                  )}

                  <div className="relative z-10 flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-xs font-bold px-1.5 py-0.5 bg-[#161c28] text-[#f7e1b5] border border-[#d99b43]/35">
                        {ab.slot}
                      </span>
                      <AbilityIcon abilityId={ab.id} element={player.element} size={18} />
                    </div>
                    <span className="font-mono-num text-[11px] text-[#9aa4b4]">
                      {ab.energyCost} EN
                    </span>
                  </div>

                  <div className="relative z-10 text-xs font-semibold text-[#f3f0ea] truncate">
                    {ab.name}
                  </div>

                  {onCooldown && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#06080d]/55">
                      <span className="font-mono-num text-base font-bold text-[#f7e1b5] hud-text-shadow">
                        {ab.cooldownRemaining.toFixed(1)}s
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-[#080b11]/86 border border-white/10 px-3.5 py-1 text-[11px] text-[#e2e8f0] tracking-wide text-center whitespace-nowrap">
            LMB Light Combo · Hold LMB / V Heavy · RMB / B Block · Shift Dodge · Q/E/R/F Abilities
          </div>
        </div>
      )}
    </div>
  );
}
