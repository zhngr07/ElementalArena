import React, { useRef, useState } from 'react';
import { DEFAULT_TOUCH_BUTTON_POSITIONS } from '../core/Constants';
import type { ElementId, TouchButtonId, TouchButtonPosition, TouchControlSettings } from '../core/types';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { useI18n } from '../i18n/i18n';

interface MobileControlEditorProps {
  element: ElementId;
  initialSettings: TouchControlSettings;
  onSave: (next: TouchControlSettings) => void;
  onCancel: () => void;
}

const ALL_CONTROL_IDS: TouchButtonId[] = [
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

export const MobileControlEditor: React.FC<MobileControlEditorProps> = ({
  element,
  initialSettings,
  onSave,
  onCancel,
}) => {
  const { t } = useI18n();
  const accent = ELEMENT_DEFINITIONS[element].primaryHex;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<TouchButtonId | null>(null);

  const [scale, setScale] = useState(initialSettings.buttonScale);
  const [opacity, setOpacity] = useState(initialSettings.buttonOpacity);
  const [cameraSens, setCameraSens] = useState(initialSettings.cameraSensitivity);
  const [hidden, setHidden] = useState<TouchButtonId[]>(initialSettings.hiddenButtons ?? []);
  const [positions, setPositions] = useState<Record<TouchButtonId, TouchButtonPosition>>(() => {
    const merged = { ...DEFAULT_TOUCH_BUTTON_POSITIONS };
    if (initialSettings.buttonPositions) {
      for (const id of ALL_CONTROL_IDS) {
        const p = initialSettings.buttonPositions[id];
        if (p) merged[id] = { xPct: p.xPct, yPct: p.yPct };
      }
    }
    return merged;
  });
  const [selectedId, setSelectedId] = useState<TouchButtonId | null>(null);

  const getLabel = (id: TouchButtonId): string => {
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

  const getSize = (id: TouchButtonId): number => {
    if (id === 'joystick') return Math.round(108 * scale);
    if (id === 'light') return Math.round(62 * scale);
    if (id === 'ultimate') return Math.round(54 * scale);
    if (id === 'heavy' || id === 'block' || id === 'dodge' || id === 'awakening') return Math.round(50 * scale);
    return Math.round(44 * scale);
  };

  const updatePointerPos = (id: TouchButtonId, clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const xPct = Math.max(6, Math.min(94, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(22, Math.min(93, ((clientY - rect.top) / rect.height) * 100));
    setPositions((prev) => ({
      ...prev,
      [id]: { xPct: Math.round(xPct * 10) / 10, yPct: Math.round(yPct * 10) / 10 },
    }));
  };

  const handleToggleHidden = (id: TouchButtonId) => {
    setHidden((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleReset = () => {
    setPositions({ ...DEFAULT_TOUCH_BUTTON_POSITIONS });
    setHidden([]);
    setScale(1.0);
    setOpacity(0.85);
    setCameraSens(1.0);
    setSelectedId(null);
  };

  const handleSave = () => {
    onSave({
      ...initialSettings,
      buttonScale: scale,
      buttonOpacity: opacity,
      cameraSensitivity: cameraSens,
      hiddenButtons: hidden,
      buttonPositions: positions,
    });
  };

  return (
    <div
      ref={stageRef}
      data-testid="mobile-control-editor"
      className="fixed inset-0 z-50 bg-zinc-950/92 select-none overflow-hidden"
      style={{
        touchAction: 'none',
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        e.preventDefault();
        updatePointerPos(draggingRef.current, e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        draggingRef.current = null;
      }}
      onPointerCancel={() => {
        draggingRef.current = null;
      }}
    >
      {/* Subtle alignment grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Toolbar */}
      <div className="relative z-20 mx-auto max-w-5xl px-3 pt-2.5 sm:px-5 sm:pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-zinc-900/95 px-3 py-2 sm:px-4">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black tracking-wide text-amber-100 uppercase truncate">
              {t.settings.mobile.editorTitle}
            </h2>
            <p className="text-[11px] text-zinc-400 truncate">{t.settings.mobile.editorHint}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              data-testid="editor-reset-btn"
              className="rounded-lg border border-zinc-600 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              {t.settings.mobile.editorReset}
            </button>
            <button
              type="button"
              onClick={onCancel}
              data-testid="editor-cancel-btn"
              className="rounded-lg border border-zinc-600 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              {t.settings.mobile.editorCancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              data-testid="editor-save-btn"
              className="rounded-lg border border-amber-400/70 bg-amber-600 px-3 py-1.5 text-[11px] font-black text-zinc-950 hover:bg-amber-500 cursor-pointer"
            >
              {t.settings.mobile.editorSave}
            </button>
          </div>
        </div>

        {/* Compact Slider Row */}
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2 text-[11px] text-zinc-200">
          <label className="flex items-center gap-2">
            <span className="shrink-0 w-20 text-zinc-400">{t.settings.mobile.buttonSize}</span>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="flex-1 accent-amber-400"
            />
            <span className="w-9 text-right font-mono text-amber-200">{Math.round(scale * 100)}%</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="shrink-0 w-20 text-zinc-400">{t.settings.mobile.buttonOpacity}</span>
            <input
              type="range"
              min={0.35}
              max={1.0}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="flex-1 accent-amber-400"
            />
            <span className="w-9 text-right font-mono text-amber-200">{Math.round(opacity * 100)}%</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="shrink-0 w-20 text-zinc-400">{t.settings.mobile.cameraSens}</span>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={cameraSens}
              onChange={(e) => setCameraSens(Number(e.target.value))}
              className="flex-1 accent-amber-400"
            />
            <span className="w-9 text-right font-mono text-amber-200">{cameraSens.toFixed(2)}x</span>
          </label>
        </div>
      </div>

      {/* Draggable Buttons */}
      {ALL_CONTROL_IDS.map((id) => {
        const pos = positions[id];
        const size = getSize(id);
        const isHidden = hidden.includes(id);
        const isSelected = selectedId === id;
        const borderColor = isSelected ? '#f59e0b' : id === 'joystick' ? 'rgba(255,255,255,0.45)' : `${accent}cc`;

        return (
          <div
            key={id}
            data-testid={`editor-item-${id}`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSelectedId(id);
              draggingRef.current = id;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            style={{
              position: 'absolute',
              left: `${pos.xPct}%`,
              top: `${pos.yPct}%`,
              width: `${size}px`,
              height: `${size}px`,
              transform: 'translate(-50%, -50%)',
              opacity: isHidden ? 0.25 : opacity,
              borderColor,
              touchAction: 'none',
            }}
            className="z-10 flex cursor-grab active:cursor-grabbing flex-col items-center justify-center rounded-full border-2 border-dashed bg-zinc-950/85 text-white shadow-lg"
          >
            <span className="text-[10px] font-black tracking-wide leading-none text-center px-1">
              {getLabel(id)}
            </span>
            {isHidden && <span className="text-[8px] font-bold text-red-300 mt-0.5">{t.common.off}</span>}
          </div>
        );
      })}

      {/* Quick toggle visibility for currently selected button */}
      {selectedId && (
        <div className="fixed bottom-3 left-1/2 z-30 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-zinc-900/95 px-3.5 py-2 text-xs text-zinc-100">
          <span className="font-bold text-amber-200">{getLabel(selectedId)}</span>
          <span className="font-mono text-[10px] text-zinc-400">
            {Math.round(positions[selectedId].xPct)}%, {Math.round(positions[selectedId].yPct)}%
          </span>
          <button
            type="button"
            onClick={() => handleToggleHidden(selectedId)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
              hidden.includes(selectedId)
                ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                : 'border-red-400/50 bg-red-950/60 text-red-200'
            }`}
          >
            {hidden.includes(selectedId) ? t.common.on : t.common.off}
          </button>
        </div>
      )}
    </div>
  );
};
