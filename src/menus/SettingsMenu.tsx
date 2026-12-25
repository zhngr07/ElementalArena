import { useEffect, useState } from 'react';
import {
  Accessibility,
  AlertTriangle,
  Gamepad2,
  Globe,
  Monitor,
  Sliders,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { DEFAULT_KEYBINDINGS, DEFAULT_SETTINGS } from '../core/Constants';
import type {
  CombatVfxQuality,
  GameSettings,
  GraphicsQuality,
  KeyActionId,
  ResolutionScale,
  TouchButtonId,
  TouchControlMode,
} from '../core/types';
import {
  findKeybindingConflicts,
  formatKeyCode,
  resolveKeyBindings,
} from '../controls/KeyboardInput';
import { useI18n } from '../i18n/i18n';
import { detectPlatform, isGamepadConnected } from '../platform/PlatformDetector';

type SettingsTabId =
  | 'general'
  | 'graphics'
  | 'audio'
  | 'controls'
  | 'mobile'
  | 'language'
  | 'accessibility';

interface SettingsMenuProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onBack: () => void;
  onOpenMobileEditor: () => void;
}

const KEY_ACTION_ORDER: KeyActionId[] = [
  'forward',
  'backward',
  'left',
  'right',
  'jump',
  'dodge',
  'sprint',
  'block',
  'heavyAttack',
  'abilityQ',
  'abilityE',
  'abilityR',
  'abilityF',
  'trap',
  'decoy',
  'awakening',
  'ultimate',
  'pause',
];

const TOUCH_BUTTON_ORDER: TouchButtonId[] = [
  'joystick',
  'Q',
  'E',
  'R',
  'F',
  'trap',
  'decoy',
  'awakening',
  'ultimate',
  'jump',
  'dodge',
  'block',
  'heavy',
  'light',
];

export function SettingsMenu({
  settings,
  onChange,
  onBack,
  onOpenMobileEditor,
}: SettingsMenuProps) {
  const { t, lang: language, setLanguage } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const [listeningAction, setListeningAction] = useState<KeyActionId | null>(null);
  const [gamepadConnected, setGamepadConnected] = useState(() => isGamepadConnected());

  const platform = detectPlatform();
  const touch = settings.touchControls ?? DEFAULT_SETTINGS.touchControls!;
  const bindings = resolveKeyBindings(settings.keybindings);
  const conflicts = findKeybindingConflicts(bindings);
  const conflictCodes = new Set(conflicts.map((c) => c.code));
  const hudScale = settings.hudScale ?? 1.0;

  useEffect(() => {
    const syncPad = () => setGamepadConnected(isGamepadConnected());
    window.addEventListener('gamepadconnected', syncPad);
    window.addEventListener('gamepaddisconnected', syncPad);
    return () => {
      window.removeEventListener('gamepadconnected', syncPad);
      window.removeEventListener('gamepaddisconnected', syncPad);
    };
  }, []);

  useEffect(() => {
    if (!listeningAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      onChange({
        ...settings,
        keybindings: {
          ...bindings,
          [listeningAction]: e.code,
        },
      });
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listeningAction, bindings, onChange, settings]);

  const tabs: Array<{ id: SettingsTabId; label: string; icon: typeof Sliders }> = [
    { id: 'general', label: t.settings.tabs.general, icon: Sliders },
    { id: 'graphics', label: t.settings.tabs.graphics, icon: Monitor },
    { id: 'audio', label: t.settings.tabs.audio, icon: Volume2 },
    { id: 'controls', label: t.settings.tabs.controls, icon: Gamepad2 },
    { id: 'mobile', label: t.settings.tabs.mobile, icon: Smartphone },
    { id: 'language', label: t.settings.tabs.language, icon: Globe },
    { id: 'accessibility', label: t.settings.tabs.accessibility, icon: Accessibility },
  ];

  const isMuted = settings.masterVolume <= 0.001;
  const toggleTouchButton = (id: TouchButtonId) => {
    const hidden = touch.hiddenButtons ?? [];
    const nextHidden = hidden.includes(id)
      ? hidden.filter((item) => item !== id)
      : [...hidden, id];
    onChange({
      ...settings,
      touchControls: {
        ...touch,
        hiddenButtons: nextHidden,
      },
    });
  };

  const getTouchButtonLabel = (id: TouchButtonId): string => {
    switch (id) {
      case 'joystick':
        return t.touch.joystick;
      case 'jump':
        return t.touch.jump;
      case 'dodge':
        return t.touch.dash;
      case 'block':
        return t.touch.block;
      case 'heavy':
        return t.touch.heavy;
      case 'light':
        return t.touch.attack;
      case 'trap':
        return t.touch.trap;
      case 'decoy':
        return t.touch.decoy;
      case 'awakening':
        return t.touch.awakening;
      case 'ultimate':
        return t.touch.ultimate;
      default:
        return id;
    }
  };

  const renderToggle = (
    label: string,
    hint: string | undefined,
    value: boolean,
    onToggle: () => void,
    testId?: string,
  ) => (
    <button
      type="button"
      data-testid={testId}
      onClick={onToggle}
      className={`w-full text-left px-3.5 py-2.5 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
        value
          ? 'bg-[#192233] border-[#d99b43]/80 text-[#f7e1b5]'
          : 'bg-[#0b0f17] border-white/12 text-[#cbd5e1] hover:border-white/30'
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs sm:text-sm font-semibold truncate">{label}</div>
        {hint && <div className="text-[11px] text-[#94a3b8] leading-snug mt-0.5">{hint}</div>}
      </div>
      <span
        className={`shrink-0 px-2.5 py-1 text-[11px] font-mono-num font-bold border ${
          value
            ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
            : 'bg-[#141923] text-[#9aa4b4] border-white/15'
        }`}
      >
        {value ? t.common.on : t.common.off}
      </span>
    </button>
  );

  const renderSlider = (
    id: string,
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    displayValue: string,
    onSlide: (val: number) => void,
  ) => (
    <div className="space-y-1.5 bg-[#0b0f17] border border-white/10 px-3.5 py-2.5">
      <div className="flex justify-between text-xs gap-2">
        <label htmlFor={id} className="font-medium text-[#cbd5e1] truncate">
          {label}
        </label>
        <span className="font-mono-num text-[#f7e1b5] shrink-0">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onSlide(Number(e.target.value))}
        className="ea-slider w-full"
      />
    </div>
  );

  const qualityCards: Array<{ value: GraphicsQuality; title: string; desc: string }> = [
    { value: 'low', title: t.settings.graphics.low, desc: t.settings.graphics.lowDesc },
    { value: 'medium', title: t.settings.graphics.medium, desc: t.settings.graphics.mediumDesc },
    { value: 'high', title: t.settings.graphics.high, desc: t.settings.graphics.highDesc },
    { value: 'ultra', title: t.settings.graphics.ultra, desc: t.settings.graphics.ultraDesc },
  ];

  const platformLabel = t.platformNames[platform.platform] ?? platform.platform.toUpperCase();

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 bg-[#07090e]/92 ea-fade-in"
      style={{
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
      }}
      data-testid="settings-menu"
    >
      <div className="w-full max-w-4xl h-full max-h-[92vh] bg-[#0c1018] border border-[#d99b43]/40 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6 py-3 shrink-0 bg-[#090d14]">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-wider text-[#f3f0ea] truncate">
              {t.settings.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            data-testid="settings-done-btn"
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#d4d9e3] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer shrink-0"
          >
            {t.common.done}
          </button>
        </div>

        {/* Body: Sidebar Tabs (desktop) / Horizontal Scroll Tabs (mobile) + Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <nav
            aria-label={t.settings.title}
            className="flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto ea-scroll border-b md:border-b-0 md:border-r border-white/10 bg-[#090c13] p-2 shrink-0 md:w-52"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`settings-tab-${tab.id}`}
                  onClick={() => {
                    setListeningAction(null);
                    setActiveTab(tab.id);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                      : 'bg-transparent text-[#cbd5e1] border-transparent hover:bg-white/5 hover:border-white/15'
                  }`}
                >
                  <Icon size={15} className="shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Pane */}
          <div className="flex-1 min-w-0 overflow-y-auto ea-scroll p-4 sm:p-5 space-y-4">
            {activeTab === 'general' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0f1623] border border-[#38bdf8]/35 px-4 py-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">
                      {t.settings.general.deviceDetected}
                    </div>
                    <div className="text-sm font-bold text-[#7dd3fc]">{platformLabel}</div>
                    <div className="text-[11px] text-[#cbd5e1] mt-0.5">
                      {t.settings.general.recommendedPreset}:{' '}
                      <span className="font-mono-num text-[#fde68a]">
                        {platform.recommendedQuality.toUpperCase()} ·{' '}
                        {Math.round(platform.recommendedResolutionScale * 100)}%
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...settings,
                        graphicsQuality: platform.recommendedQuality,
                        resolutionScale: platform.recommendedResolutionScale,
                      })
                    }
                    className="px-3 py-2 text-xs font-bold bg-[#162235] hover:bg-[#1f314d] border border-[#38bdf8]/50 text-[#bae6fd] cursor-pointer"
                  >
                    {t.common.useRecommended}
                  </button>
                </div>

                {renderSlider(
                  'hud-scale-slider',
                  t.settings.general.hudScale,
                  hudScale,
                  0.75,
                  1.25,
                  0.05,
                  `${Math.round(hudScale * 100)}%`,
                  (val) => onChange({ ...settings, hudScale: val }),
                )}

                {renderToggle(
                  t.settings.general.adaptiveResolution,
                  t.settings.general.adaptiveResolutionHint,
                  settings.adaptiveResolution ?? true,
                  () =>
                    onChange({
                      ...settings,
                      adaptiveResolution: !(settings.adaptiveResolution ?? true),
                    }),
                  'toggle-adaptive-res',
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {renderToggle(
                    t.settings.general.damageNumbers,
                    undefined,
                    settings.showDamageNumbers,
                    () => onChange({ ...settings, showDamageNumbers: !settings.showDamageNumbers }),
                    'toggle-damage-numbers',
                  )}
                  {renderToggle(
                    t.settings.general.screenEffects,
                    undefined,
                    settings.screenEffectsEnabled,
                    () =>
                      onChange({ ...settings, screenEffectsEnabled: !settings.screenEffectsEnabled }),
                    'toggle-screen-effects',
                  )}
                  {renderToggle(
                    t.settings.general.aiDebugMode,
                    undefined,
                    settings.aiDebugMode,
                    () => onChange({ ...settings, aiDebugMode: !settings.aiDebugMode }),
                    'toggle-ai-debug',
                  )}
                </div>
              </div>
            )}

            {activeTab === 'graphics' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                    {t.settings.graphics.qualityLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {qualityCards.map((card) => {
                      const active = settings.graphicsQuality === card.value;
                      const isRec = platform.recommendedQuality === card.value;
                      return (
                        <button
                          key={card.value}
                          type="button"
                          data-testid={`graphics-preset-${card.value}`}
                          onClick={() => onChange({ ...settings, graphicsQuality: card.value })}
                          className={`text-left p-3 border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2a2010] border-[#d99b43] text-[#fde68a]'
                              : 'bg-[#0b0f17] border-white/12 text-[#cbd5e1] hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold">{card.title}</span>
                            {isRec && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#0f2940] text-[#7dd3fc] border border-[#38bdf8]/40">
                                {t.common.recommended}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#94a3b8] mt-1 leading-snug">{card.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                      {t.settings.graphics.vfxQuality}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: 'standard', label: t.settings.graphics.vfxStandard },
                          { value: 'high', label: t.settings.graphics.vfxHigh },
                          { value: 'ultra', label: t.settings.graphics.vfxUltra },
                        ] as Array<{ value: CombatVfxQuality; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onChange({ ...settings, combatVfxQuality: opt.value })}
                          className={`py-2 text-xs font-semibold border cursor-pointer ${
                            settings.combatVfxQuality === opt.value
                              ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                              : 'bg-[#0b0f17] text-[#cbd5e1] border-white/12 hover:border-white/30'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="resolution-select"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
                    >
                      {t.settings.graphics.resolutionScale}
                    </label>
                    <select
                      id="resolution-select"
                      value={settings.resolutionScale}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          resolutionScale: Number(e.target.value) as ResolutionScale,
                        })
                      }
                      className="w-full bg-[#0b0f17] border border-white/15 px-3 py-2 text-xs sm:text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d99b43]"
                    >
                      <option value={0.75}>{t.settings.graphics.res75}</option>
                      <option value={1.0}>{t.settings.graphics.res100}</option>
                      <option value={1.25}>{t.settings.graphics.res125}</option>
                      <option value={1.5}>{t.settings.graphics.res150}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderSlider(
                    'density-slider',
                    t.settings.graphics.particleDensity,
                    settings.particleDensity,
                    0.3,
                    1.5,
                    0.1,
                    `${Math.round(settings.particleDensity * 100)}%`,
                    (val) => onChange({ ...settings, particleDensity: val }),
                  )}
                  {renderSlider(
                    'shake-slider',
                    t.settings.graphics.cameraShake,
                    settings.cameraShakeIntensity,
                    0,
                    2,
                    0.1,
                    `${Math.round(settings.cameraShakeIntensity * 100)}%`,
                    (val) => onChange({ ...settings, cameraShakeIntensity: val }),
                  )}
                </div>
              </div>
            )}

            {activeTab === 'audio' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-[#0b0f17] border border-white/12 px-4 py-3">
                  <span className="text-xs sm:text-sm font-semibold text-[#f3f0ea]">
                    {t.settings.audio.quickMute}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...settings,
                        masterVolume: isMuted ? 1.0 : 0.0,
                      })
                    }
                    className={`px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                      isMuted
                        ? 'bg-red-950/70 border-red-400/60 text-red-200'
                        : 'bg-[#192233] border-[#d99b43]/70 text-[#fde68a]'
                    }`}
                  >
                    {isMuted ? t.settings.audio.muted : t.settings.audio.unmuted}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderSlider(
                    'master-slider',
                    t.settings.audio.masterVolume,
                    settings.masterVolume,
                    0,
                    1,
                    0.05,
                    `${Math.round(settings.masterVolume * 100)}%`,
                    (val) => onChange({ ...settings, masterVolume: val }),
                  )}
                  {renderSlider(
                    'sfx-slider',
                    t.settings.audio.sfxVolume,
                    settings.soundVolume,
                    0,
                    1,
                    0.05,
                    `${Math.round(settings.soundVolume * 100)}%`,
                    (val) => onChange({ ...settings, soundVolume: val }),
                  )}
                  {renderSlider(
                    'music-slider',
                    t.settings.audio.musicVolume,
                    settings.musicVolume,
                    0,
                    1,
                    0.05,
                    `${Math.round(settings.musicVolume * 100)}%`,
                    (val) => onChange({ ...settings, musicVolume: val }),
                  )}
                  {renderSlider(
                    'env-slider',
                    t.settings.audio.envVolume,
                    settings.environmentVolume,
                    0,
                    1,
                    0.05,
                    `${Math.round(settings.environmentVolume * 100)}%`,
                    (val) => onChange({ ...settings, environmentVolume: val }),
                  )}
                  {renderSlider(
                    'ui-slider',
                    t.settings.audio.uiVolume,
                    settings.uiVolume ?? 0.8,
                    0,
                    1,
                    0.05,
                    `${Math.round((settings.uiVolume ?? 0.8) * 100)}%`,
                    (val) => onChange({ ...settings, uiVolume: val }),
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b0f17] border border-white/12 px-3.5 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-[#f1f5f9]">{t.settings.audio.haptics}</div>
                    <div className="text-[11px] text-[#9aa4b4]">{t.settings.audio.hapticsDesc}</div>
                  </div>
                  <button
                    type="button"
                    data-testid="haptics-toggle"
                    onClick={() =>
                      onChange({
                        ...settings,
                        hapticsEnabled: !(settings.hapticsEnabled ?? true),
                      })
                    }
                    className={`px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                      (settings.hapticsEnabled ?? true)
                        ? 'bg-[#192233] border-[#d99b43]/70 text-[#fde68a]'
                        : 'bg-[#0d1119] border-white/20 text-[#9aa4b4]'
                    }`}
                  >
                    {(settings.hapticsEnabled ?? true) ? t.common.on : t.common.off}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'controls' && (
              <div className="space-y-4">
                {/* Gamepad status + sensitivity */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b0f17] border border-white/12 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <Gamepad2
                      size={16}
                      className={gamepadConnected ? 'text-emerald-400' : 'text-[#64748b]'}
                    />
                    <span className={gamepadConnected ? 'text-emerald-300 font-semibold' : 'text-[#94a3b8]'}>
                      {gamepadConnected
                        ? t.settings.controls.gamepadDetected
                        : t.settings.controls.gamepadNotDetected}
                    </span>
                  </div>
                </div>

                {renderSlider(
                  'sens-slider',
                  t.settings.controls.mouseSensitivity,
                  settings.mouseSensitivity,
                  0.3,
                  2.4,
                  0.05,
                  `${settings.mouseSensitivity.toFixed(2)}x`,
                  (val) => onChange({ ...settings, mouseSensitivity: val }),
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {renderToggle(
                    t.settings.controls.invertCameraX,
                    undefined,
                    Boolean(settings.invertCameraX),
                    () => onChange({ ...settings, invertCameraX: !settings.invertCameraX }),
                    'toggle-invert-x',
                  )}
                  {renderToggle(
                    t.settings.controls.invertCameraY,
                    undefined,
                    Boolean(settings.invertCameraY),
                    () => onChange({ ...settings, invertCameraY: !settings.invertCameraY }),
                    'toggle-invert-y',
                  )}
                </div>

                {/* Keybindings remapper */}
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#f3f0ea]">
                        {t.settings.controls.keybindingsTitle}
                      </div>
                      <div className="text-[11px] text-[#94a3b8]">
                        {t.settings.controls.keybindingsHint}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setListeningAction(null);
                        onChange({ ...settings, keybindings: { ...DEFAULT_KEYBINDINGS } });
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#cbd5e1] cursor-pointer"
                    >
                      {t.settings.controls.resetBindings}
                    </button>
                  </div>

                  {conflicts.length > 0 && (
                    <div
                      data-testid="keybind-conflict-warning"
                      className="flex items-center gap-2 px-3 py-2 bg-red-950/60 border border-red-400/60 text-xs text-red-200"
                    >
                      <AlertTriangle size={15} className="shrink-0 text-red-300" />
                      <span>
                        {t.settings.controls.conflictWarning}:{' '}
                        <strong>
                          {conflicts.map((c) => formatKeyCode(c.code)).join(', ')}
                        </strong>
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {KEY_ACTION_ORDER.map((action) => {
                      const code = bindings[action];
                      const isListening = listeningAction === action;
                      const isConflict = conflictCodes.has(code);
                      return (
                        <button
                          key={action}
                          type="button"
                          data-testid={`keybind-${action}`}
                          onClick={() => setListeningAction(isListening ? null : action)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 border text-xs cursor-pointer transition-colors ${
                            isListening
                              ? 'bg-[#2a2010] border-[#fbbf24] text-[#fde68a]'
                              : isConflict
                                ? 'bg-red-950/40 border-red-400/70 text-red-100'
                                : 'bg-[#0b0f17] border-white/10 text-[#cbd5e1] hover:border-white/30'
                          }`}
                        >
                          <span className="truncate">{t.settings.controls.actions[action]}</span>
                          <span
                            className={`font-mono-num text-[11px] font-bold px-2 py-0.5 border shrink-0 ${
                              isListening
                                ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                                : isConflict
                                  ? 'bg-red-900/70 text-red-100 border-red-400/70'
                                  : 'bg-[#161c28] text-[#f7e1b5] border-white/15'
                            }`}
                          >
                            {isListening ? t.settings.controls.pressKeyPrompt : formatKeyCode(code)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'mobile' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'always', 'off'] as TouchControlMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      data-testid={`touch-mode-${mode}`}
                      onClick={() =>
                        onChange({
                          ...settings,
                          touchControls: { ...touch, mode },
                        })
                      }
                      className={`py-2.5 text-xs font-bold border cursor-pointer ${
                        touch.mode === mode
                          ? 'bg-[#38bdf8] text-[#0b0d12] border-[#7dd3fc]'
                          : 'bg-[#0b0f17] text-[#cbd5e1] border-white/12 hover:border-white/30'
                      }`}
                    >
                      {mode === 'auto'
                        ? t.settings.mobile.modeAuto
                        : mode === 'always'
                          ? t.settings.mobile.modeAlways
                          : t.settings.mobile.modeOff}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="open-mobile-editor-btn"
                    onClick={onOpenMobileEditor}
                    className="flex-1 min-w-[200px] py-2.5 px-4 font-display text-xs font-bold tracking-wider bg-[#d99b43] hover:bg-[#eab35e] text-[#0b0d12] border border-[#f7e1b5] cursor-pointer"
                  >
                    {t.settings.mobile.openEditor}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...settings,
                        touchControls: {
                          ...touch,
                          buttonScale: 1.0,
                          buttonOpacity: 0.85,
                          cameraSensitivity: 1.0,
                          hiddenButtons: [],
                          buttonPositions: {},
                        },
                      })
                    }
                    className="py-2.5 px-4 text-xs font-semibold bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#cbd5e1] cursor-pointer"
                  >
                    {t.settings.mobile.resetLayout}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {renderSlider(
                    'touch-size',
                    t.settings.mobile.buttonSize,
                    touch.buttonScale,
                    0.75,
                    1.35,
                    0.05,
                    `${Math.round(touch.buttonScale * 100)}%`,
                    (val) =>
                      onChange({
                        ...settings,
                        touchControls: { ...touch, buttonScale: val },
                      }),
                  )}
                  {renderSlider(
                    'touch-opacity',
                    t.settings.mobile.buttonOpacity,
                    touch.buttonOpacity,
                    0.35,
                    1.0,
                    0.05,
                    `${Math.round(touch.buttonOpacity * 100)}%`,
                    (val) =>
                      onChange({
                        ...settings,
                        touchControls: { ...touch, buttonOpacity: val },
                      }),
                  )}
                  {renderSlider(
                    'touch-sens',
                    t.settings.mobile.cameraSens,
                    touch.cameraSensitivity,
                    0.5,
                    2.0,
                    0.05,
                    `${touch.cameraSensitivity.toFixed(2)}x`,
                    (val) =>
                      onChange({
                        ...settings,
                        touchControls: { ...touch, cameraSensitivity: val },
                      }),
                  )}
                </div>

                <div className="space-y-2 pt-1">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                    {t.settings.mobile.visibleButtons}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {TOUCH_BUTTON_ORDER.map((id) => {
                      const visible = !(touch.hiddenButtons ?? []).includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleTouchButton(id)}
                          className={`py-2 px-2 text-xs font-bold border cursor-pointer ${
                            visible
                              ? 'bg-[#192233] border-[#38bdf8]/70 text-[#bae6fd]'
                              : 'bg-[#090c12] border-white/10 text-[#64748b] line-through'
                          }`}
                        >
                          {getTouchButtonLabel(id)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[11px] text-[#94a3b8]">{t.settings.mobile.safeAreaNote}</p>
              </div>
            )}

            {activeTab === 'language' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#f3f0ea]">
                    {t.settings.language.heading}
                  </h2>
                  <p className="text-xs text-[#94a3b8] mt-0.5">{t.settings.language.subtitle}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="lang-btn-ru"
                    onClick={() => {
                      setLanguage('ru');
                      onChange({ ...settings, language: 'ru' });
                    }}
                    className={`text-left p-4 border transition-colors cursor-pointer ${
                      language === 'ru'
                        ? 'bg-[#2a2010] border-[#d99b43] text-[#fde68a]'
                        : 'bg-[#0b0f17] border-white/12 text-[#cbd5e1] hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold">{t.settings.language.ruLabel}</span>
                      <span className="font-mono-num text-xs px-2 py-0.5 bg-white/10">RU</span>
                    </div>
                    <p className="text-xs text-[#94a3b8] mt-1">{t.settings.language.ruDesc}</p>
                  </button>

                  <button
                    type="button"
                    data-testid="lang-btn-en"
                    onClick={() => {
                      setLanguage('en');
                      onChange({ ...settings, language: 'en' });
                    }}
                    className={`text-left p-4 border transition-colors cursor-pointer ${
                      language === 'en'
                        ? 'bg-[#2a2010] border-[#d99b43] text-[#fde68a]'
                        : 'bg-[#0b0f17] border-white/12 text-[#cbd5e1] hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold">{t.settings.language.enLabel}</span>
                      <span className="font-mono-num text-xs px-2 py-0.5 bg-white/10">EN</span>
                    </div>
                    <p className="text-xs text-[#94a3b8] mt-1">{t.settings.language.enDesc}</p>
                  </button>
                </div>

                <p className="text-[11px] text-[#7dd3fc]">{t.settings.language.instantNote}</p>
              </div>
            )}

            {activeTab === 'accessibility' && (
              <div className="space-y-2.5">
                {renderToggle(
                  t.settings.accessibility.reducedMotion,
                  t.settings.accessibility.reducedMotionHint,
                  Boolean(settings.reducedMotion),
                  () => onChange({ ...settings, reducedMotion: !settings.reducedMotion }),
                  'toggle-reduced-motion',
                )}
                {renderToggle(
                  t.settings.accessibility.highContrastHud,
                  t.settings.accessibility.highContrastHudHint,
                  Boolean(settings.highContrastHud),
                  () => onChange({ ...settings, highContrastHud: !settings.highContrastHud }),
                  'toggle-high-contrast',
                )}
                {renderToggle(
                  t.settings.accessibility.largerText,
                  t.settings.accessibility.largerTextHint,
                  Boolean(settings.largerText),
                  () => onChange({ ...settings, largerText: !settings.largerText }),
                  'toggle-larger-text',
                )}
                {renderToggle(
                  t.settings.accessibility.screenFlashes,
                  t.settings.accessibility.screenFlashesHint,
                  settings.screenEffectsEnabled,
                  () =>
                    onChange({
                      ...settings,
                      screenEffectsEnabled: !settings.screenEffectsEnabled,
                    }),
                  'toggle-accessibility-flashes',
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 sm:px-6 py-3 shrink-0 bg-[#090d14]">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS, language })}
            className="px-3.5 py-2 text-xs font-medium text-[#9aa4b4] hover:text-[#f3f0ea] bg-[#121722] border border-white/10 cursor-pointer"
          >
            {t.common.resetDefaults}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 font-display text-xs sm:text-sm font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer"
          >
            {t.common.applyClose}
          </button>
        </div>
      </div>
    </div>
  );
}
