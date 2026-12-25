import { useState } from 'react';
import { ArrowLeft, Award, ShieldAlert, Skull, Swords, Users } from 'lucide-react';
import { BOSS_ORDER, BOSS_REGISTRY, type BossId } from '../../shared/bosses';
import type { PersistentPlayerProfile } from '../../shared/competitive';
import { MULTIPLAYER_ARENAS } from '../../shared/ArenaConfigs';
import { ElementGlyph } from '../UI/ElementGlyph';

interface BossModePanelProps {
  profile: PersistentPlayerProfile | null;
  onLaunchBoss: (bossId: BossId) => void;
  onBack: () => void;
}

export function BossModePanel({ profile, onLaunchBoss, onBack }: BossModePanelProps) {
  const [selectedId, setSelectedId] = useState<BossId>(BOSS_ORDER[0]);
  const boss = BOSS_REGISTRY[selectedId];
  const record = profile?.bossRecords?.[selectedId];

  return (
    <div
      className="fixed inset-0 z-20 bg-[#080c14]/94 overflow-y-auto ea-scroll p-4 sm:p-6"
      data-testid="boss-mode-panel"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 bg-[#101824] hover:bg-[#1b293b] border border-white/15 text-[#f3f0ea] text-xs font-display font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f7e1b5] uppercase flex items-center gap-2">
                <Skull size={18} className="text-[#ef4444]" />
                <span>PvE Boss Mode</span>
              </h1>
              <p className="text-xs text-[#9aa4b4]">
                Three-phase elemental guardians with telegraphed attacks and server-verified rewards
              </p>
            </div>
          </div>
          <div className="px-3 py-1.5 bg-[#0d1119] border border-[#38bdf8]/40 text-[11px] font-display uppercase text-[#7dd3fc] flex items-center gap-1.5">
            <Users size={13} />
            <span>Solo Live · 4P Coop Ready</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Boss Registry Selector */}
          <div className="space-y-2.5">
            {BOSS_ORDER.map((id) => {
              const b = BOSS_REGISTRY[id];
              const active = id === selectedId;
              const rec = profile?.bossRecords?.[id];
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`boss-select-${id}`}
                  onClick={() => setSelectedId(id)}
                  className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#192233] border-[#d99b43]'
                      : 'bg-[#0d1119] border-white/12 hover:bg-[#121a28]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#f8fafc]">
                      {b.name}
                    </span>
                    <span className="text-[10px] font-display uppercase text-[#f59e0b]">
                      {b.difficultyLabel}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9aa4b4] mt-0.5">{b.epithet}</div>
                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-1.5">
                      <ElementGlyph element={b.primaryElement} size={16} />
                      <ElementGlyph element={b.secondaryElement} size={16} />
                    </div>
                    <span className="font-mono-num text-[11px] text-[#cbd5e1]">
                      {b.maxHp} HP {rec?.kills ? `· ${rec.kills} KO` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Boss Dossier */}
          <div className="lg:col-span-2 bg-[#0d1119] border border-white/12 p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="text-[10px] font-display uppercase tracking-widest text-[#ef4444]">
                  {boss.difficultyLabel} Guardian · Lv.{boss.recommendedLevel}+
                </div>
                <h2 className="font-display text-2xl font-bold text-[#f8fafc] mt-0.5">
                  {boss.name}
                </h2>
                <div className="text-xs text-[#d99b43]">{boss.epithet}</div>
              </div>
              <div className="text-right text-xs">
                <div className="text-[#9aa4b4]">Arena</div>
                <div className="font-display font-bold text-[#f3f0ea]">
                  {MULTIPLAYER_ARENAS[boss.arenaId]?.name ?? boss.arenaId}
                </div>
                <div className="font-mono-num text-[11px] text-[#cbd5e1]">
                  {boss.maxHp} Max HP
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#cbd5e1]">{boss.lore}</p>

            {/* Phases */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {boss.phases.map((ph) => (
                <div
                  key={ph.phase}
                  className="bg-[#090c12] border p-2.5"
                  style={{ borderColor: `${ph.auraHex}66` }}
                >
                  <div
                    className="text-[10px] font-display font-bold uppercase"
                    style={{ color: ph.auraHex }}
                  >
                    {ph.label}
                  </div>
                  <div className="text-[10px] text-[#9aa4b4] mt-0.5 font-mono-num">
                    Starts ≤ {ph.hpThresholdPct}% HP · {ph.damageMultiplier.toFixed(2)}× DMG
                  </div>
                </div>
              ))}
            </div>

            {/* Attack Patterns */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-display font-bold uppercase tracking-widest text-[#9aa4b4] flex items-center gap-1.5">
                <ShieldAlert size={13} className="text-[#f59e0b]" />
                <span>Telegraphed Attack Patterns</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {boss.patterns.map((p) => (
                  <div key={p.id} className="bg-[#090c12] border border-white/10 p-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#f3f0ea]">
                      <span>{p.name}</span>
                      <span className="text-[10px] text-[#9aa4b4]">Phase {p.minPhase}+</span>
                    </div>
                    <p className="text-[10px] text-[#9aa4b4] mt-0.5">{p.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Rewards & Record */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5 text-[#f7e1b5]">
                  <Award size={14} className="text-[#d99b43]" />
                  <span>
                    +{boss.rewards.xp} XP · Title: {boss.rewards.titleLabel}
                  </span>
                </div>
                {record && record.kills > 0 && (
                  <span className="text-[#4ade80] font-mono-num">
                    Best: {record.bestTimeSec ?? '-'}s · {record.kills} clears
                  </span>
                )}
              </div>
              <button
                type="button"
                data-testid="boss-launch-btn"
                onClick={() => onLaunchBoss(selectedId)}
                className="px-6 py-3 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-[#f8fafc] font-display text-xs font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer"
              >
                <Swords size={15} />
                <span>Challenge Boss</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
