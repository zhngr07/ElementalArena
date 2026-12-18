import type {
  CombatVfxQuality,
  GameSettings,
  GraphicsQuality,
  ResolutionScale,
  TouchControlMode,
} from '../core/types';
import { DEFAULT_SETTINGS } from '../core/Constants';
import { detectPlatform } from '../platform/PlatformDetector';

interface SettingsMenuProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onBack: () => void;
}

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'ultra', label: 'Ultra' },
];

const VFX_QUALITY_OPTIONS: Array<{ value: CombatVfxQuality; label: string }> = [
  { value: 'standard', label: 'Standard' },
  { value: 'high', label: 'High' },
  { value: 'ultra', label: 'Ultra' },
];

const RESOLUTION_OPTIONS: Array<{ value: ResolutionScale; label: string }> = [
  { value: 0.75, label: '75% (Performance)' },
  { value: 1.0, label: '100% (Native)' },
  { value: 1.25, label: '125% (Supersampled)' },
  { value: 1.5, label: '150% (Ultra Sharp)' },
];

export function SettingsMenu({ settings, onChange, onBack }: SettingsMenuProps) {
  const platform = detectPlatform();
  const touch = settings.touchControls ?? DEFAULT_SETTINGS.touchControls!;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 md:p-6 bg-[#080b11]/88">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0d1119] border border-[#d99b43]/35 p-6 md:p-7 flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <h1 className="font-display text-2xl font-bold tracking-wider text-[#f3f0ea]">
            SETTINGS
          </h1>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 text-sm font-medium text-[#d4d9e3] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* Graphics & VFX */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
              Graphics Quality
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {QUALITY_OPTIONS.map((opt) => {
                const active = settings.graphicsQuality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...settings, graphicsQuality: opt.value })}
                    className={`py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                        : 'bg-[#121722] text-[#cbd5e1] border-white/10 hover:border-white/30'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
              Combat VFX Quality
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {VFX_QUALITY_OPTIONS.map((opt) => {
                const active = settings.combatVfxQuality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...settings, combatVfxQuality: opt.value })}
                    className={`py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                        : 'bg-[#121722] text-[#cbd5e1] border-white/10 hover:border-white/30'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Resolution Scale */}
        <div className="space-y-1.5">
          <label htmlFor="resolution-select" className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
            Render Resolution Scale
          </label>
          <select
            id="resolution-select"
            value={settings.resolutionScale}
            onChange={(e) =>
              onChange({ ...settings, resolutionScale: Number(e.target.value) as ResolutionScale })
            }
            className="w-full bg-[#121722] border border-white/15 px-3 py-2 text-sm text-[#f3f0ea] focus:outline-none focus:border-[#d99b43]"
          >
            {RESOLUTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Camera & Particles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="sens-slider" className="font-medium text-[#cbd5e1]">
                Camera Sensitivity
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {settings.mouseSensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              id="sens-slider"
              type="range"
              min={0.3}
              max={2.4}
              step={0.05}
              value={settings.mouseSensitivity}
              onChange={(e) =>
                onChange({ ...settings, mouseSensitivity: Number(e.target.value) })
              }
              className="ea-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="shake-slider" className="font-medium text-[#cbd5e1]">
                Camera Shake
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {Math.round(settings.cameraShakeIntensity * 100)}%
              </span>
            </div>
            <input
              id="shake-slider"
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={settings.cameraShakeIntensity}
              onChange={(e) =>
                onChange({ ...settings, cameraShakeIntensity: Number(e.target.value) })
              }
              className="ea-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="density-slider" className="font-medium text-[#cbd5e1]">
                Particle Density
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {Math.round(settings.particleDensity * 100)}%
              </span>
            </div>
            <input
              id="density-slider"
              type="range"
              min={0.3}
              max={1.5}
              step={0.1}
              value={settings.particleDensity}
              onChange={(e) =>
                onChange({ ...settings, particleDensity: Number(e.target.value) })
              }
              className="ea-slider w-full"
            />
          </div>
        </div>

        {/* 4 Independent Audio Volume Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-white/10">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="master-slider" className="font-medium text-[#cbd5e1]">
                Master Volume
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              id="master-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onChange({ ...settings, masterVolume: Number(e.target.value) })}
              className="ea-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="sfx-slider" className="font-medium text-[#cbd5e1]">
                Sound Effects Volume
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
            <input
              id="sfx-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => onChange({ ...settings, soundVolume: Number(e.target.value) })}
              className="ea-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="music-slider" className="font-medium text-[#cbd5e1]">
                Music Volume
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              id="music-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onChange({ ...settings, musicVolume: Number(e.target.value) })}
              className="ea-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="env-slider" className="font-medium text-[#cbd5e1]">
                Environment Audio Volume
              </label>
              <span className="font-mono-num text-[#f7e1b5]">
                {Math.round(settings.environmentVolume * 100)}%
              </span>
            </div>
            <input
              id="env-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.environmentVolume}
              onChange={(e) => onChange({ ...settings, environmentVolume: Number(e.target.value) })}
              className="ea-slider w-full"
            />
          </div>
        </div>

        {/* Combat HUD & Debug Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-white/10">
          <button
            type="button"
            data-testid="toggle-damage-numbers"
            onClick={() =>
              onChange({ ...settings, showDamageNumbers: !settings.showDamageNumbers })
            }
            className={`px-3 py-2 text-xs font-medium border flex items-center justify-between cursor-pointer ${
              settings.showDamageNumbers
                ? 'bg-[#192233] border-[#d99b43] text-[#f7e1b5]'
                : 'bg-[#090c12] border-white/10 text-[#9aa4b4]'
            }`}
          >
            <span>Damage Numbers</span>
            <span className="font-mono-num font-bold">
              {settings.showDamageNumbers ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            data-testid="toggle-screen-effects"
            onClick={() =>
              onChange({ ...settings, screenEffectsEnabled: !settings.screenEffectsEnabled })
            }
            className={`px-3 py-2 text-xs font-medium border flex items-center justify-between cursor-pointer ${
              settings.screenEffectsEnabled
                ? 'bg-[#192233] border-[#d99b43] text-[#f7e1b5]'
                : 'bg-[#090c12] border-white/10 text-[#9aa4b4]'
            }`}
          >
            <span>Screen Effects</span>
            <span className="font-mono-num font-bold">
              {settings.screenEffectsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            data-testid="toggle-ai-debug"
            onClick={() => onChange({ ...settings, aiDebugMode: !settings.aiDebugMode })}
            className={`px-3 py-2 text-xs font-medium border flex items-center justify-between cursor-pointer ${
              settings.aiDebugMode
                ? 'bg-[#1e293b] border-[#38bdf8] text-[#7dd3fc]'
                : 'bg-[#090c12] border-white/10 text-[#9aa4b4]'
            }`}
          >
            <span>AI Debug Mode</span>
            <span className="font-mono-num font-bold">
              {settings.aiDebugMode ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Cross-Platform Touch Controls & Device Optimization */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                Touch Controls ({platform.platform.toUpperCase()})
              </span>
              <span className="text-[11px] text-[#9aa4b4]">
                Recommended preset: {platform.recommendedQuality.toUpperCase()} · {Math.round(platform.recommendedResolutionScale * 100)}% scale
              </span>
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
              className="px-2.5 py-1 text-[11px] font-medium bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-[#7dd3fc] cursor-pointer"
            >
              Use Recommended
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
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
                className={`py-1.5 text-xs font-medium border capitalize cursor-pointer ${
                  touch.mode === mode
                    ? 'bg-[#38bdf8] text-[#0b0d12] border-[#7dd3fc]'
                    : 'bg-[#121722] text-[#cbd5e1] border-white/10 hover:border-white/30'
                }`}
              >
                {mode === 'auto' ? 'Auto Detect' : mode === 'always' ? 'Always On' : 'Off'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#cbd5e1]">Button Size</span>
                <span className="font-mono-num text-[#f7e1b5]">{Math.round(touch.buttonScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={touch.buttonScale}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    touchControls: { ...touch, buttonScale: Number(e.target.value) },
                  })
                }
                className="ea-slider w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#cbd5e1]">Button Opacity</span>
                <span className="font-mono-num text-[#f7e1b5]">{Math.round(touch.buttonOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.0}
                step={0.05}
                value={touch.buttonOpacity}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    touchControls: { ...touch, buttonOpacity: Number(e.target.value) },
                  })
                }
                className="ea-slider w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#cbd5e1]">Touch Look Sens</span>
                <span className="font-mono-num text-[#f7e1b5]">{touch.cameraSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={touch.cameraSensitivity}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    touchControls: { ...touch, cameraSensitivity: Number(e.target.value) },
                  })
                }
                className="ea-slider w-full"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="px-4 py-2 text-xs font-medium text-[#9aa4b4] hover:text-[#f3f0ea] bg-[#121722] border border-white/10 cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-2.5 font-display text-sm font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer"
          >
            APPLY &amp; CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
