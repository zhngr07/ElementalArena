import React, { useRef, useState } from 'react';
import { ArrowUp, Crown, Eye, Flame, Footprints, Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { DEFAULT_TOUCH_BUTTON_POSITIONS } from '../core/Constants';
import type {
  AbilitySlot,
  AbilityStateSnapshot,
  ElementId,
  FighterSnapshot,
  TouchButtonId,
  TouchControlSettings,
} from '../core/types';
import type { TouchInput } from '../controls/TouchInput';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { useI18n } from '../i18n/i18n';
import { AbilityIcon } from './AbilityIcon';

interface TouchControlsOverlayProps {
  touch: TouchInput;
  element: ElementId;
  abilities: AbilityStateSnapshot[];
  player?: FighterSnapshot;
  settings: TouchControlSettings;
  disabled?: boolean;
  highContrast?: boolean;
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = ({
  touch,
  element,
  abilities,
  player,
  settings,
  disabled = false,
  highContrast = false,
}) => {
  const { t } = useI18n();
  const accent = ELEMENT_DEFINITIONS[element].primaryHex;
  const scale = Math.max(0.75, Math.min(1.35, settings.buttonScale));
  const opacity = Math.max(0.35, Math.min(1.0, settings.buttonOpacity));
  const sens = Math.max(0.5, Math.min(2.0, settings.cameraSensitivity));
  const hiddenSet = new Set<TouchButtonId>(settings.hiddenButtons ?? []);
  const customPositions = settings.buttonPositions ?? {};
  const hasCustomLayout = Object.keys(customPositions).length > 0;

  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const blockPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [blocking, setBlocking] = useState(false);

  const pulse = (ms = 10) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore unsupported devices
    }
  };

  const joyRadius = 46 * scale;

  const updateJoystick = (clientX: number, clientY: number) => {
    const rect = joyRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(joyRadius, dist);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    setKnobOffset({ x: nx * clamped, y: ny * clamped });
    touch.setMoveVector((nx * clamped) / joyRadius, (ny * clamped) / joyRadius);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic pointer events
    }
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    touch.setMoveVector(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    e.preventDefault();
    const dx = (e.clientX - lastLookPos.current.x) * sens * 1.4;
    const dy = (e.clientY - lastLookPos.current.y) * sens * 1.1;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    touch.addCameraDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const getCustomPosStyle = (id: TouchButtonId): React.CSSProperties => {
    const pos = customPositions[id] ?? DEFAULT_TOUCH_BUTTON_POSITIONS[id];
    return {
      position: 'fixed',
      left: `${pos.xPct}%`,
      top: `${pos.yPct}%`,
      transform: 'translate(-50%, -50%)',
    };
  };

  const btnBaseBorder = highContrast ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.38)';
  const btnStyle = (size: number, borderColor = btnBaseBorder): React.CSSProperties => ({
    width: `${Math.round(size * scale)}px`,
    height: `${Math.round(size * scale)}px`,
    borderColor,
    opacity,
    touchAction: 'none',
  });

  const abilityBySlot = (slot: AbilitySlot) => abilities.find((a) => a.slot === slot);

  const renderAbilityBtn = (slot: AbilitySlot, positioned: boolean) => {
    if (hiddenSet.has(slot)) return null;
    const ab = abilityBySlot(slot);
    const onCd = (ab?.cooldownRemaining ?? 0) > 0.05;
    const cdPct =
      ab && ab.cooldownTotal > 0 ? Math.min(100, (ab.cooldownRemaining / ab.cooldownTotal) * 100) : 0;
    const sizePx = Math.round(44 * scale);
    const framePx = Math.round(32 * scale);

    return (
      <button
        key={slot}
        type="button"
        aria-label={ab?.name ?? slot}
        data-touch-control="true"
        data-touch-id={slot}
        disabled={disabled}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          pulse(12);
          touch.triggerAbility(slot);
        }}
        style={{
          width: `${sizePx}px`,
          height: `${sizePx}px`,
          opacity,
          touchAction: 'none',
          ...(positioned ? getCustomPosStyle(slot) : {}),
        }}
        className="pointer-events-auto relative flex items-center justify-center active:scale-95 transition-transform"
      >
        <div
          className="absolute rotate-45 overflow-hidden border"
          style={{
            width: `${framePx}px`,
            height: `${framePx}px`,
            backgroundColor: highContrast
              ? 'rgba(0,0,0,0.9)'
              : onCd
                ? 'rgba(13,20,30,0.76)'
                : 'rgba(16,24,36,0.74)',
            borderColor: onCd
              ? 'rgba(255,255,255,0.26)'
              : highContrast
                ? '#fde68a'
                : `${accent}dd`,
          }}
        >
          {onCd && (
            <div
              className="absolute inset-x-0 bottom-0 bg-[#070b12]/78"
              style={{ height: `${cdPct}%` }}
            />
          )}
        </div>
        {ab ? (
          <div className="relative z-10 flex items-center justify-center" style={{ opacity: onCd ? 0.35 : 1 }}>
            <AbilityIcon abilityId={ab.id} element={element} size={Math.round(18 * scale)} />
          </div>
        ) : (
          <span className="relative z-10 text-xs font-semibold text-white hud-text-shadow">{slot}</span>
        )}
        {onCd ? (
          <span className="absolute inset-0 z-20 flex items-center justify-center font-mono-num text-[11px] font-bold text-white hud-text-shadow">
            {ab!.cooldownRemaining.toFixed(1)}
          </span>
        ) : (
          <span className="absolute -bottom-1.5 z-20 font-mono-num text-[9px] font-semibold text-[#f8fafc] hud-text-shadow leading-none">
            {slot}
          </span>
        )}
      </button>
    );
  };

  const renderEvolutionBtn = (
    id: 'trap' | 'decoy' | 'awakening' | 'ultimate',
    positioned: boolean,
  ) => {
    if (hiddenSet.has(id)) return null;
    const isTrap = id === 'trap';
    const isDecoy = id === 'decoy';
    const isAwk = id === 'awakening';
    const isUlt = id === 'ultimate';
    const cd = isTrap ? (player?.trapCooldown ?? 0) : isDecoy ? (player?.decoyCooldown ?? 0) : 0;
    const onCd = cd > 0.05;
    const meter = isAwk
      ? Math.max(0, Math.min(100, Math.round(player?.awakeningMeter ?? 0)))
      : isUlt
        ? Math.max(0, Math.min(100, Math.round(player?.ultimateMeter ?? 0)))
        : 100;
    const ready = isTrap || isDecoy ? !onCd : meter >= 100 || (isAwk && Boolean(player?.awakenedActive));
    const label = isTrap
      ? t.touch.trap
      : isDecoy
        ? t.touch.decoy
        : isAwk
          ? t.touch.awakening
          : t.touch.ultimate;
    const icon = isTrap ? (
      <Sparkles size={Math.round(15 * scale)} />
    ) : isDecoy ? (
      <Eye size={Math.round(15 * scale)} />
    ) : isAwk ? (
      <Flame size={Math.round(15 * scale)} />
    ) : (
      <Crown size={Math.round(16 * scale)} />
    );

    const handlePress = (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      pulse(isUlt || isAwk ? 18 : 11);
      if (isTrap) touch.triggerTrap();
      else if (isDecoy) touch.triggerDecoy();
      else if (isAwk) touch.triggerAwakening();
      else touch.triggerUltimate();
    };

    return (
      <button
        key={id}
        type="button"
        aria-label={label}
        data-touch-control="true"
        data-touch-id={id}
        disabled={disabled}
        onPointerDown={handlePress}
        style={{
          ...btnStyle(isUlt ? 42 : 38, ready ? (isAwk ? '#f6d186' : `${accent}ee`) : btnBaseBorder),
          opacity: ready ? opacity : opacity * 0.72,
          ...(positioned ? getCustomPosStyle(id) : {}),
        }}
        className="pointer-events-auto relative rounded-full border flex items-center justify-center bg-[#101824]/72 text-[#f8fafc] active:scale-95 transition-transform"
      >
        <div className="relative z-10 flex items-center justify-center">{icon}</div>
        <span className="absolute -bottom-1.5 z-20 font-mono-num text-[8px] font-bold text-[#f8fafc] hud-text-shadow leading-none">
          {onCd ? `${Math.ceil(cd)}` : isAwk || isUlt ? `${meter}%` : label}
        </span>
      </button>
    );
  };

  const glassCircleCls = highContrast
    ? 'bg-black/88 text-white'
    : 'bg-[#101926]/66 text-[#f8fafc] hover:bg-[#1a283b]/80';

  const renderActionBtn = (id: 'jump' | 'dodge' | 'block' | 'heavy' | 'light', positioned: boolean) => {
    if (hiddenSet.has(id)) return null;
    if (id === 'jump') {
      return (
        <button
          key="jump"
          type="button"
          aria-label={t.touch.jump}
          data-touch-control="true"
          data-touch-id="jump"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            touch.triggerJump();
          }}
          style={{
            ...btnStyle(44),
            ...(positioned ? getCustomPosStyle('jump') : {}),
          }}
          className={`pointer-events-auto rounded-full border flex items-center justify-center active:scale-95 transition-transform ${glassCircleCls}`}
        >
          <ArrowUp size={Math.round(18 * scale)} strokeWidth={2} />
        </button>
      );
    }
    if (id === 'dodge') {
      return (
        <button
          key="dodge"
          type="button"
          aria-label={t.touch.dash}
          data-touch-control="true"
          data-touch-id="dodge"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            touch.triggerDodge();
          }}
          style={{
            ...btnStyle(48, highContrast ? '#e2e8f0' : 'rgba(255,255,255,0.42)'),
            ...(positioned ? getCustomPosStyle('dodge') : {}),
          }}
          className={`pointer-events-auto rounded-full border flex items-center justify-center active:scale-95 transition-transform ${glassCircleCls}`}
        >
          <Footprints size={Math.round(20 * scale)} strokeWidth={1.85} />
        </button>
      );
    }
    if (id === 'block') {
      return (
        <button
          key="block"
          type="button"
          aria-label={t.touch.block}
          data-touch-control="true"
          data-touch-id="block"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            blockPointerId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            pulse(10);
            setBlocking(true);
            touch.setBlockHeld(true);
          }}
          onPointerUp={(e) => {
            if (blockPointerId.current !== null && blockPointerId.current !== e.pointerId) return;
            blockPointerId.current = null;
            setBlocking(false);
            touch.setBlockHeld(false);
          }}
          onPointerCancel={(e) => {
            if (blockPointerId.current !== null && blockPointerId.current !== e.pointerId) return;
            blockPointerId.current = null;
            setBlocking(false);
            touch.setBlockHeld(false);
          }}
          style={{
            ...btnStyle(48, blocking ? '#7dd3fc' : btnBaseBorder),
            ...(positioned ? getCustomPosStyle('block') : {}),
          }}
          className={`pointer-events-auto rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
            blocking
              ? 'bg-[#38bdf8]/45 text-white'
              : glassCircleCls
          }`}
        >
          <Shield size={Math.round(20 * scale)} strokeWidth={1.9} />
        </button>
      );
    }
    if (id === 'heavy') {
      return (
        <button
          key="heavy"
          type="button"
          aria-label={t.touch.heavy}
          data-touch-control="true"
          data-touch-id="heavy"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            touch.triggerHeavyAttack();
          }}
          style={{
            ...btnStyle(48, highContrast ? '#fcd34d' : 'rgba(245,205,130,0.62)'),
            ...(positioned ? getCustomPosStyle('heavy') : {}),
          }}
          className={`pointer-events-auto rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
            highContrast ? 'bg-black/90 text-[#fde68a]' : 'bg-[#1f1c18]/52 text-[#f6e4bc]'
          }`}
        >
          <Zap size={Math.round(20 * scale)} strokeWidth={1.9} />
        </button>
      );
    }
    return (
      <button
        key="light"
        type="button"
        aria-label={t.touch.attack}
        data-touch-control="true"
        data-touch-id="light"
        disabled={disabled}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          pulse(10);
          touch.triggerLightAttack();
        }}
        style={{
          ...btnStyle(60, highContrast ? '#ffffff' : 'rgba(255,255,255,0.58)'),
          ...(positioned ? getCustomPosStyle('light') : {}),
        }}
        className={`pointer-events-auto rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
          highContrast ? 'bg-black/92 text-white' : 'bg-[#15202e]/52 text-white'
        }`}
      >
        <Sword size={Math.round(26 * scale)} strokeWidth={1.85} />
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
      style={{
        touchAction: 'none',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
      data-testid="touch-controls-overlay"
      data-touch-control="true"
    >
      {/* Right-side invisible touch camera drag surface */}
      <div
        className="absolute right-0 top-14 bottom-0 w-1/2 pointer-events-auto"
        style={{ touchAction: 'none' }}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Left Virtual Movement Joystick (Minimal Frosted Glass Ring) */}
      {!hiddenSet.has('joystick') && (
        <div
          ref={joyRef}
          data-touch-control="true"
          data-touch-id="joystick"
          data-testid="touch-joystick"
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className={`pointer-events-auto rounded-full border flex items-center justify-center ${
            hasCustomLayout ? '' : 'absolute'
          } ${highContrast ? 'border-white/85 bg-black/68' : 'border-white/36 bg-white/10'}`}
          style={{
            width: `${Math.round(112 * scale)}px`,
            height: `${Math.round(112 * scale)}px`,
            opacity,
            touchAction: 'none',
            ...(hasCustomLayout
              ? getCustomPosStyle('joystick')
              : {
                  left: 'max(1.25rem, env(safe-area-inset-left))',
                  bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
                }),
          }}
        >
          {/* Subtle inner guide ring */}
          <div className="absolute inset-3 rounded-full border border-white/16 pointer-events-none" />
          <div
            className="rounded-full border transition-transform duration-75"
            style={{
              width: `${Math.round(44 * scale)}px`,
              height: `${Math.round(44 * scale)}px`,
              backgroundColor: highContrast ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.22)',
              borderColor: highContrast ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.52)',
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      )}

      {/* Custom Positioned Buttons OR Safe-Area Anchored Cluster */}
      {hasCustomLayout ? (
        <>
          {(['trap', 'decoy', 'awakening', 'ultimate'] as const).map((id) =>
            renderEvolutionBtn(id, true),
          )}
          {(['Q', 'E', 'R', 'F'] as AbilitySlot[]).map((slot) => renderAbilityBtn(slot, true))}
          {(['jump', 'dodge', 'block', 'heavy', 'light'] as const).map((id) => renderActionBtn(id, true))}
        </>
      ) : (
        <div
          data-touch-control="true"
          className="pointer-events-auto absolute flex flex-col items-end gap-2"
          style={{
            touchAction: 'none',
            right: 'max(1rem, env(safe-area-inset-right))',
            bottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="flex items-center gap-2 mb-0.5">
            {(['trap', 'decoy', 'awakening', 'ultimate'] as const).map((id) =>
              renderEvolutionBtn(id, false),
            )}
          </div>
          <div className="flex items-center gap-2.5 mb-0.5">
            {(['Q', 'E', 'R', 'F'] as AbilitySlot[]).map((slot) => renderAbilityBtn(slot, false))}
          </div>
          <div className="flex items-end gap-2">
            {(['jump', 'dodge', 'block', 'heavy', 'light'] as const).map((id) => renderActionBtn(id, false))}
          </div>
        </div>
      )}
    </div>
  );
};
