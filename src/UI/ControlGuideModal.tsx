import { Lock } from 'lucide-react';
import {
  MULTIPLAYER_ARENAS,
  MULTIPLAYER_ARENA_ORDER,
  type MultiplayerArenaId,
} from '../../shared/ArenaConfigs';
import type {
  AIDifficultyTier,
  AIPersonalityId,
  ElementId,
  GameMode,
  ProgressionState,
} from '../core/types';
import { AI_PERSONALITIES, AI_PERSONALITY_ORDER } from '../ai/AIPersonality';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import { MATCH_MODE_CONFIGS, SELECTABLE_PLAY_MODES } from '../modes/MatchModes';
import { TIER_METADATA, TIER_ORDER, isTierUnlocked } from '../store/ProgressionStore';
import { ElementGlyph } from './ElementGlyph';

interface ControlGuideModalProps {
  element: ElementId;
  mode: GameMode;
  personality: AIPersonalityId;
  difficulty: AIDifficultyTier;
  progression: ProgressionState;
  selectedArenaId?: MultiplayerArenaId;
  onChangeArena?: (arenaId: MultiplayerArenaId) => void;
  onChangeMode: (mode: GameMode) => void;
  onChangePersonality: (personality: AIPersonalityId) => void;
  onChangeDifficulty: (tier: AIDifficultyTier) => void;
  onEnterArena: () => void;
  onBack: () => void;
}

const CONTROL_BINDINGS: Array<[string, string]> = [
  ['W A S D', 'Move / Sprint'],
  ['LMB / Hold LMB', 'Light Combo / Heavy'],
  ['Right Click', 'Block / Perfect Guard'],
  ['Shift', 'Dodge / Perfect Evade'],
  ['Q / E / R / F', 'Elemental Abilities'],
  ['Space / Tab', 'Jump / Pause Match'],
];

export function ControlGuideModal({
  element,
  mode,
  personality,
  difficulty,
  progression,
  selectedArenaId = 'elemental_temple',
  onChangeArena,
  onChangeMode,
  onChangePersonality,
  onChangeDifficulty,
  onEnterArena,
  onBack,
}: ControlGuideModalProps) {
  const elMeta = ELEMENT_DEFINITIONS[element];
  const modeMeta = MATCH_MODE_CONFIGS[mode];
  const personalityMeta = AI_PERSONALITIES[personality];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-[#070a10]/88">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#0d1119] border border-[#d99b43]/40 p-5 md:p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <ElementGlyph element={element} size={30} />
            <div>
              <h1 className="font-display text-xl md:text-2xl font-bold tracking-wider text-[#f3f0ea]">
                COMBAT BRIEFING — {modeMeta.label.toUpperCase()}
              </h1>
              <p className="text-xs text-[#9aa4b4]">
                Discipline: {elMeta.name} ({elMeta.title}) · {modeMeta.description}
              </p>
            </div>
          </div>
        </div>

        {/* Match Mode Selector */}
        <div className="space-y-2">
          <div className="text-xs font-display font-bold tracking-widest text-[#d99b43] uppercase">
            1. Select Match Mode
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {SELECTABLE_PLAY_MODES.map((m) => {
              const cfg = MATCH_MODE_CONFIGS[m];
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`mode-select-${m}`}
                  onClick={() => onChangeMode(m)}
                  className={`p-2.5 text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                      : 'bg-[#090c12] text-[#cbd5e1] border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="font-display text-[11px] font-bold tracking-normal leading-tight">
                    {cfg.label}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 truncate ${
                      active ? 'text-[#1c1406]' : 'text-[#9aa4b4]'
                    }`}
                  >
                    {cfg.shortTag}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Arena Biome Selector (5 Arenas) */}
        {onChangeArena && (
          <div className="space-y-2">
            <div className="text-xs font-display font-bold tracking-widest text-[#d99b43] uppercase">
              2. Select Arena Biome
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {MULTIPLAYER_ARENA_ORDER.map((id) => {
                const arena = MULTIPLAYER_ARENAS[id];
                const active = selectedArenaId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`arena-select-${id}`}
                    onClick={() => onChangeArena(id)}
                    className={`p-2.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#192233] border-[#d99b43] text-[#f3f0ea]'
                        : 'bg-[#090c12] border-white/10 text-[#cbd5e1] hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 shrink-0 border border-white/30"
                        style={{ backgroundColor: arena.palette.sunGlowHex }}
                      />
                      <span className="font-display text-[11px] font-bold truncate">
                        {arena.name}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#9aa4b4] mt-0.5 truncate">
                      {arena.biomeTag}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* AI Personality & Difficulty Tier */}
        {mode !== 'training' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-display font-bold tracking-widest text-[#d99b43] uppercase">
                3. Opponent AI Personality
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {AI_PERSONALITY_ORDER.map((pid) => {
                  const p = AI_PERSONALITIES[pid];
                  const active = personality === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-testid={`ai-personality-${pid}`}
                      onClick={() => onChangePersonality(pid)}
                      className={`p-2.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#192233] border-[#d99b43] text-[#f3f0ea]'
                          : 'bg-[#090c12] border-white/10 text-[#cbd5e1] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold">{p.name}</span>
                        <span className="text-[10px] text-[#d99b43]">{p.title}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#9aa4b4] bg-[#090c12] border border-white/10 px-3 py-2">
                {personalityMeta.description}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-display font-bold tracking-widest text-[#d99b43] uppercase">
                4. Opponent Progression Tier
              </div>
              <div className="flex flex-col gap-1.5">
                {TIER_ORDER.map((tierId) => {
                  const meta = TIER_METADATA[tierId];
                  const unlocked = isTierUnlocked(progression, tierId);
                  const active = difficulty === tierId;
                  return (
                    <button
                      key={tierId}
                      type="button"
                      disabled={!unlocked}
                      data-testid={`ai-tier-${tierId}`}
                      onClick={() => unlocked && onChangeDifficulty(tierId)}
                      className={`px-3 py-2 text-left border flex items-center justify-between gap-3 transition-colors ${
                        !unlocked
                          ? 'bg-[#07090d] border-white/5 text-[#64748b] cursor-not-allowed'
                          : active
                            ? 'bg-[#192233] border-[#d99b43] text-[#f3f0ea] cursor-pointer'
                            : 'bg-[#090c12] border-white/10 text-[#cbd5e1] hover:border-white/25 cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="font-display text-xs font-bold flex items-center gap-1.5">
                          {!unlocked && <Lock size={12} />}
                          <span>{meta.label}</span>
                        </div>
                        <div className="text-[11px] text-[#9aa4b4]">
                          {unlocked ? meta.subtitle : `Locked: ${meta.unlockHint}`}
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] text-[#f7e1b5]">
                        {progression.winsByTier[tierId] > 0 ? `${progression.winsByTier[tierId]}W` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Controls Reference */}
        <div className="space-y-2">
          <div className="text-xs font-display font-bold tracking-widest text-[#9aa4b4] uppercase">
            Combat Controls · Perfect Block / Dodge timing grants Counterstrike
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {CONTROL_BINDINGS.map(([keyLabel, action]) => (
              <div
                key={keyLabel}
                className="flex items-center justify-between gap-2 bg-[#090c12] border border-white/10 px-3 py-2"
              >
                <span className="font-mono-num text-[11px] font-bold text-[#f7e1b5] bg-[#192131] px-2 py-0.5 border border-[#d99b43]/35 whitespace-nowrap">
                  {keyLabel}
                </span>
                <span className="text-[11px] text-[#cbd5e1] text-right">{action}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 text-sm font-medium text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onEnterArena}
            className="px-7 py-3 font-display text-sm font-bold tracking-[0.14em] text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] border border-[#f7e1b5]/70 cursor-pointer"
          >
            ENTER ARENA
          </button>
        </div>
      </div>
    </div>
  );
}
