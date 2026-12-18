import React, { useRef, useState } from 'react';
import type { AbilitySlot, AbilityStateSnapshot, ElementId, TouchControlSettings } from '../core/types';
import type { TouchInput } from '../controls/TouchInput';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';

interface TouchControlsOverlayProps {
  touch: TouchInput;
  element: ElementId;
  abilities: AbilityStateSnapshot[];
  settings: TouchControlSettings;
  disabled?: boolean;
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = ({
  touch,
  element,
  abilities,
  settings,
  disabled = false,
}) => {
  const accent = ELEMENT_DEFINITIONS[element].primaryHex;
  const scale = Math.max(0.75, Math.min(1.35, settings.buttonScale));
  const opacity = Math.max(0.35, Math.min(1.0, settings.buttonOpacity));
  const sens = Math.max(0.5, Math.min(2.0, settings.cameraSensitivity));

  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [blocking, setBlocking] = useState(false);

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
    e.currentTarget.setPointerCapture(e.pointerId);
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
    e.currentTarget.setPointerCapture(e.pointerId);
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

  const btnStyle = (size: number, borderColor = 'rgba(255,255,255,0.22)'): React.CSSProperties => ({
    width: `${Math.round(size * scale)}px`,
    height: `${Math.round(size * scale)}px`,
    borderColor,
    opacity,
  });

  const abilityBySlot = (slot: AbilitySlot) => abilities.find((a) => a.slot === slot);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
      style={{ touchAction: 'none' }}
      data-testid="touch-controls-overlay"
      data-touch-control="true"
    >
      {/* Invisible right-side touch camera drag surface */}
      <div
        className="absolute right-0 top-14 bottom-0 w-1/2 pointer-events-auto"
        style={{ touchAction: 'none' }}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        ref={joyRef}
        data-touch-control="true"
        data-testid="touch-joystick"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="pointer-events-auto absolute left-5 bottom-5 rounded-full border-2 border-white/25 bg-black/35 flex items-center justify-center"
        style={{
          width: `${Math.round(112 * scale)}px`,
          height: `${Math.round(112 * scale)}px`,
          opacity,
          touchAction: 'none',
        }}
      >
        <div
          className="rounded-full border border-white/40"
          style={{
            width: `${Math.round(46 * scale)}px`,
            height: `${Math.round(46 * scale)}px`,
            backgroundColor: `${accent}66`,
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Combat & Elemental Ability Cluster */}
      <div
        data-touch-control="true"
        className="pointer-events-auto absolute right-4 bottom-4 flex flex-col items-end gap-2.5"
        style={{ touchAction: 'none' }}
      >
        {/* 4 Ability Buttons */}
        <div className="flex items-center gap-2">
          {(['Q', 'E', 'R', 'F'] as AbilitySlot[]).map((slot) => {
            const ab = abilityBySlot(slot);
            const onCd = (ab?.cooldownRemaining ?? 0) > 0.05;
            return (
              <button
                key={slot}
                type="button"
                data-touch-control="true"
                disabled={disabled}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  touch.triggerAbility(slot);
                }}
                style={btnStyle(46, onCd ? 'rgba(255,255,255,0.14)' : `${accent}b0`)}
                className="relative rounded-full border-2 bg-zinc-950/75 text-white flex flex-col items-center justify-center active:scale-95 transition-transform"
              >
                <span className="text-xs font-black tracking-wider">{slot}</span>
                {onCd && (
                  <span className="text-[10px] font-bold text-amber-300 leading-none">
                    {ab!.cooldownRemaining.toFixed(1)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Core Actions Row */}
        <div className="flex items-end gap-2">
          <button
            type="button"
            data-touch-control="true"
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touch.triggerJump();
            }}
            style={btnStyle(46)}
            className="rounded-full border-2 bg-zinc-900/75 text-white text-[10px] font-bold tracking-wider active:scale-95"
          >
            JMP
          </button>

          <button
            type="button"
            data-touch-control="true"
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touch.triggerDodge();
            }}
            style={btnStyle(50, 'rgba(56,189,248,0.6)')}
            className="rounded-full border-2 bg-zinc-900/75 text-sky-200 text-[10px] font-bold tracking-wider active:scale-95"
          >
            DASH
          </button>

          <button
            type="button"
            data-touch-control="true"
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setBlocking(true);
              touch.setBlockHeld(true);
            }}
            onPointerUp={() => {
              setBlocking(false);
              touch.setBlockHeld(false);
            }}
            onPointerCancel={() => {
              setBlocking(false);
              touch.setBlockHeld(false);
            }}
            style={btnStyle(50, blocking ? '#38bdf8' : 'rgba(255,255,255,0.28)')}
            className={`rounded-full border-2 text-[10px] font-bold tracking-wider active:scale-95 ${
              blocking ? 'bg-sky-600/70 text-white' : 'bg-zinc-900/75 text-zinc-200'
            }`}
          >
            BLK
          </button>

          <button
            type="button"
            data-touch-control="true"
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touch.triggerHeavyAttack();
            }}
            style={btnStyle(50, 'rgba(251,191,36,0.65)')}
            className="rounded-full border-2 bg-amber-950/75 text-amber-200 text-[10px] font-bold tracking-wider active:scale-95"
          >
            HVY
          </button>

          <button
            type="button"
            data-touch-control="true"
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touch.triggerLightAttack();
            }}
            style={btnStyle(62, `${accent}dd`)}
            className="rounded-full border-2 bg-zinc-950/80 text-white text-xs font-black tracking-wider active:scale-95"
          >
            ATK
          </button>
        </div>
      </div>
    </div>
  );
};
