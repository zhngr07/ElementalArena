import { Sparkles } from 'lucide-react';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER } from '../elements/ElementDefinitions';
import { ElementManager } from '../elements/ElementManager';
import { ABILITY_DEFINITIONS } from '../abilities/AbilityRegistry';
import type { AbilityId, ElementId } from '../core/types';
import { useI18n } from '../i18n/i18n';
import { ElementGlyph } from '../UI/ElementGlyph';

interface ElementsMenuProps {
  selectedElement: ElementId;
  onSelectElement: (el: ElementId) => void;
  onPreviewAbility: (el: ElementId, abilityId: AbilityId) => void;
  onBack: () => void;
  onConfirmPlay: () => void;
}

export function ElementsMenu({
  selectedElement,
  onSelectElement,
  onPreviewAbility,
  onBack,
  onConfirmPlay,
}: ElementsMenuProps) {
  const { t } = useI18n();
  const active = ELEMENT_DEFINITIONS[selectedElement];
  const activeLoc = t.elements[selectedElement];
  const interactions = ElementManager.getInteractionPreviewText(selectedElement);

  return (
    <div
      className="fixed inset-0 z-30 flex items-stretch justify-start p-3 sm:p-5 pointer-events-none ea-fade-in"
      style={{
        background: `linear-gradient(90deg, rgba(8,11,17,0.94) 0%, rgba(8,11,17,0.82) 48%, rgba(8,11,17,0.06) 100%)`,
      }}
    >
      <div
        className="w-full max-w-2xl bg-[#0d1119]/96 border p-4 md:p-5 flex flex-col gap-3 max-h-full overflow-y-auto ea-scroll pointer-events-auto shadow-2xl"
        style={{ borderColor: `${active.primaryHex}66` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#f3f0ea]">
              {t.elementsScreen.title}
            </h1>
            <p className="text-xs text-[#9aa4b4] mt-0.5">{t.elementsScreen.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-1.5 text-xs font-medium text-[#d4d9e3] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.common.backToMenu}
          </button>
        </div>

        {/* 4 Element Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {ELEMENT_ORDER.map((id) => {
            const meta = ELEMENT_DEFINITIONS[id];
            const loc = t.elements[id];
            const isSelected = id === selectedElement;
            return (
              <button
                key={id}
                type="button"
                data-testid={`element-tab-${id}`}
                onClick={() => onSelectElement(id)}
                className="p-3 text-left border transition-colors cursor-pointer flex flex-col gap-1.5"
                style={{
                  backgroundColor: isSelected ? '#171d29' : '#0b0e15',
                  borderColor: isSelected ? meta.glowHex : 'rgba(255,255,255,0.12)',
                }}
              >
                <div className="flex items-center justify-between">
                  <ElementGlyph element={id} size={22} />
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: meta.secondaryHex }}
                  >
                    {isSelected ? t.common.active : t.common.select}
                  </span>
                </div>
                <div className="font-display text-sm sm:text-base font-bold text-[#f3f0ea]">
                  {loc.name}
                </div>
                <div className="text-[11px] text-[#9aa4b4] truncate">{loc.title}</div>
              </button>
            );
          })}
        </div>

        {/* Element Profile & Interactions */}
        <div
          className="bg-[#0b0e15] border p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
          style={{ borderColor: `${active.primaryHex}40` }}
        >
          <div className="flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <ElementGlyph element={active.id} size={28} />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f3f0ea]">{activeLoc.name}</h2>
                  <p className="text-[11px] text-[#b9c0cc]">{activeLoc.discipline}</p>
                </div>
              </div>
              <p className="text-xs text-[#cbd5e1] leading-relaxed mt-2.5">{activeLoc.summary}</p>
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="text-[10px] font-display tracking-widest text-[#d99b43] uppercase mb-1.5">
                {t.elementsScreen.combosTitle}
              </div>
              <ul className="space-y-1 text-[11px] text-[#cbd5e1]">
                {interactions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-2 flex flex-col justify-center">
            {(
              [
                [t.elementsScreen.stats.offense, active.stats.offense],
                [t.elementsScreen.stats.defense, active.stats.defense],
                [t.elementsScreen.stats.mobility, active.stats.mobility],
                [t.elementsScreen.stats.control, active.stats.control],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-xs text-[#b9c0cc]">
                  <span>{label}</span>
                  <span className="font-mono-num">{val}</span>
                </div>
                <div className="h-1.5 bg-white/10 overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-200"
                    style={{ width: `${val}%`, backgroundColor: active.primaryHex }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Abilities with 3D Live Preview Trigger */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {active.kit.map((item) => {
            const def = ABILITY_DEFINITIONS[item.id];
            const loc = t.elementRoles[item.id];
            return (
              <div
                key={item.id}
                className="bg-[#0b0e15] border border-white/12 p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 text-xs font-mono-num font-bold bg-[#1a2232] text-[#f7e1b5] border border-[#d99b43]/40 shrink-0">
                        {def.slot}
                      </span>
                      <span className="font-display text-sm font-bold text-[#f3f0ea] truncate">
                        {loc?.name ?? def.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid={`preview-ability-${def.id}`}
                      onClick={() => onPreviewAbility(active.id, def.id)}
                      className="px-2.5 py-1 flex items-center gap-1 text-[11px] font-semibold text-[#fde68a] bg-[#182030] hover:bg-[#232f46] border border-[#d99b43]/40 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles size={12} />
                      <span>{t.common.preview}</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#9aa4b4] leading-relaxed">
                    {loc?.description ?? def.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#cbd5e1] font-mono-num border-t border-white/5 pt-2">
                  <span>DMG {def.damage}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.common.energyShort} {def.energyCost}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.common.cooldownShort} {def.cooldown.toFixed(1)}
                    {t.common.secondsShort}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 text-xs font-medium text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap"
          >
            {t.common.back}
          </button>
          <button
            type="button"
            onClick={onConfirmPlay}
            className="px-6 py-2.5 font-display text-xs font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] border border-[#f7e1b5]/60 cursor-pointer whitespace-nowrap"
          >
            {t.elementsScreen.enterArenaWith}: {activeLoc.name.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
}
