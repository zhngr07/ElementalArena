import { useState } from 'react';
import { Check, Coins, Crown, Flame, Lock, Sparkles } from 'lucide-react';
import type { EconomyState } from '../core/types';
import {
  BATTLE_PASS_TIERS,
  CURRENCY_SHORT,
  MAX_BATTLE_PASS_LEVEL,
  PREMIUM_PASS_PRICE_ELM,
} from '../store/StoreCatalog';
import { getBattlePassLevelProgress } from '../store/EconomyStore';

interface BattlePassMenuProps {
  economy: EconomyState;
  onUnlockPremium: () => { ok: boolean; error?: string };
  onClaimReward: (level: number, track: 'free' | 'premium') => { ok: boolean; error?: string };
  onClaimChallenge: (challengeId: string) => { ok: boolean };
  onSimulateChallenge: (challengeId: string) => void;
  onOpenTopUp: () => void;
  onBack: () => void;
}

const LEVEL_RANGES = [
  { label: 'Lv 1 – 10', start: 1, end: 10 },
  { label: 'Lv 11 – 20', start: 11, end: 20 },
  { label: 'Lv 21 – 30', start: 21, end: 30 },
  { label: 'Lv 31 – 40', start: 31, end: 40 },
  { label: 'Lv 41 – 50', start: 41, end: 50 },
];

export function BattlePassMenu({
  economy,
  onUnlockPremium,
  onClaimReward,
  onClaimChallenge,
  onSimulateChallenge,
  onOpenTopUp,
  onBack,
}: BattlePassMenuProps) {
  const { level, currentXpInLevel, xpNeeded } = getBattlePassLevelProgress(economy.battlePassXp);
  const initialRange = Math.min(LEVEL_RANGES.length - 1, Math.floor((level - 1) / 10));
  const [rangeIndex, setRangeIndex] = useState(initialRange);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const activeRange = LEVEL_RANGES[rangeIndex];
  const visibleTiers = BATTLE_PASS_TIERS.filter(
    (t) => t.level >= activeRange.start && t.level <= activeRange.end,
  );
  const xpPct = Math.min(100, Math.round((currentXpInLevel / xpNeeded) * 100));

  const handleUnlockPremium = () => {
    const res = onUnlockPremium();
    setStatusMsg(res.ok ? 'Premium Battle Pass unlocked!' : res.error || 'Could not unlock Premium Pass.');
  };

  const handleClaim = (lvl: number, track: 'free' | 'premium') => {
    const res = onClaimReward(lvl, track);
    setStatusMsg(res.ok ? `Claimed Level ${lvl} ${track} reward!` : res.error || 'Cannot claim yet.');
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-stretch justify-center p-4 md:p-8"
      style={{
        background: 'rgba(7, 9, 14, 0.92)',
      }}
    >
      <div className="w-full max-w-6xl bg-[#0d1119] border border-[#d99b43]/40 p-5 md:p-7 flex flex-col gap-5 max-h-full overflow-y-auto">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-xl md:text-2xl font-bold tracking-wider text-[#f3f0ea] flex items-center gap-2.5">
              <Crown size={22} className="text-[#fbbf24]" />
              <span>SEASON 1 BATTLE PASS — CONVERGENCE</span>
            </h1>
            <p className="text-xs text-[#9aa4b4] mt-0.5">
              50 cosmetic reward levels earned through Duel, Training, Elemental Interactions, and Daily Challenges.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-[#090c12] border border-[#d99b43]/45 px-3 py-1.5">
              <Coins size={15} className="text-[#fbbf24]" />
              <span data-testid="bp-elm-balance" className="font-mono-num text-sm font-bold text-[#fde68a]">
                {economy.elmBalance.toLocaleString()} {CURRENCY_SHORT}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenTopUp}
              className="px-3 py-1.5 text-xs font-display font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap shrink-0"
            >
              + GET ELM
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-1.5 text-xs font-medium text-[#d4d9e3] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
            >
              Back
            </button>
          </div>
        </div>

        {/* Progression & Premium Unlock Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-[#090c12] border border-[#d99b43]/35 p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="px-3 py-1 bg-[#1b2232] border border-[#d99b43]/60 font-mono-num text-lg font-bold text-[#fde68a]">
                  LV. {level} / {MAX_BATTLE_PASS_LEVEL}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#f3f0ea]">Season Progression</div>
                  <div className="font-mono-num text-[11px] text-[#9aa4b4]">
                    {currentXpInLevel} / {xpNeeded} XP to Level {Math.min(MAX_BATTLE_PASS_LEVEL, level + 1)}
                  </div>
                </div>
              </div>
              {statusMsg && (
                <div className="text-xs font-semibold text-[#fde68a] bg-[#171d29] border border-[#d99b43]/40 px-3 py-1">
                  {statusMsg}
                </div>
              )}
            </div>

            <div className="h-2.5 bg-[#161b26] border border-white/10 overflow-hidden">
              <div
                className="h-full bg-[#d99b43] transition-[width] duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          <div className="bg-[#090c12] border border-[#fbbf24]/45 p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#fde68a] flex items-center gap-1.5">
                <Sparkles size={15} className="text-[#fbbf24]" />
                <span>PREMIUM TRACK</span>
              </span>
              <span className="font-mono-num text-xs font-bold text-[#fbbf24]">
                {economy.premiumPassUnlocked ? 'ACTIVE' : `${PREMIUM_PASS_PRICE_ELM} ${CURRENCY_SHORT}`}
              </span>
            </div>
            <p className="text-xs text-[#9aa4b4]">
              Unlocks exclusive armor sets, weapon VFX skins, auras, and bonus ELM across all 50 levels.
            </p>
            {economy.premiumPassUnlocked ? (
              <div className="py-2 text-center text-xs font-display font-bold tracking-wider text-[#86efac] bg-[#17261f] border border-[#22c55e]/45">
                PREMIUM PASS UNLOCKED
              </div>
            ) : (
              <button
                type="button"
                data-testid="unlock-premium-bp-btn"
                onClick={handleUnlockPremium}
                className="w-full py-2 font-display text-xs font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
              >
                UNLOCK PREMIUM ({PREMIUM_PASS_PRICE_ELM} ELM)
              </button>
            )}
          </div>
        </div>

        {/* Main Content Grid: 50-Level Reward Track + Daily Challenges Sidebar */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 flex-1 min-h-0">
          {/* Reward Tiers (2 cols) */}
          <div className="xl:col-span-2 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {LEVEL_RANGES.map((rng, idx) => (
                  <button
                    key={rng.label}
                    type="button"
                    onClick={() => setRangeIndex(idx)}
                    className={`px-3 py-1.5 text-xs font-mono-num font-semibold border cursor-pointer whitespace-nowrap ${
                      idx === rangeIndex
                        ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]/70'
                        : 'bg-[#090c12] text-[#cbd5e1] border-white/12 hover:border-[#d99b43]/50'
                    }`}
                  >
                    {rng.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#9aa4b4]">
                Showing {activeRange.label} of {MAX_BATTLE_PASS_LEVEL}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1">
              {visibleTiers.map((tier) => {
                const unlocked = level >= tier.level;
                const freeClaimed = economy.claimedFreeLevels.includes(tier.level);
                const premClaimed = economy.claimedPremiumLevels.includes(tier.level);

                return (
                  <div
                    key={tier.level}
                    data-testid={`bp-tier-${tier.level}`}
                    className="bg-[#090c12] border p-3 flex flex-col gap-2.5"
                    style={{
                      borderColor: unlocked ? 'rgba(217, 155, 67, 0.5)' : 'rgba(255, 255, 255, 0.1)',
                    }}
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                      <span className="font-mono-num text-xs font-bold text-[#fde68a]">
                        LEVEL {tier.level}
                      </span>
                      <span className="text-[11px] text-[#9aa4b4]">
                        {unlocked ? 'Reached' : `${tier.xpRequired} XP`}
                      </span>
                    </div>

                    {/* Free Track Row */}
                    <div className="flex items-center justify-between gap-2 bg-[#0e131d] border border-white/10 px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-[#94a3b8]">Free Track</div>
                        <div className="text-xs font-semibold text-[#f3f0ea] truncate">
                          {tier.freeReward.label}
                        </div>
                      </div>
                      {freeClaimed ? (
                        <span className="text-[11px] font-semibold text-[#86efac] flex items-center gap-1 shrink-0">
                          <Check size={12} /> Claimed
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          data-testid={`claim-free-${tier.level}`}
                          onClick={() => handleClaim(tier.level, 'free')}
                          className="px-2.5 py-1 text-[11px] font-display font-bold text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          CLAIM
                        </button>
                      ) : (
                        <Lock size={13} className="text-[#64748b] shrink-0" />
                      )}
                    </div>

                    {/* Premium Track Row */}
                    <div className="flex items-center justify-between gap-2 bg-[#131824] border border-[#fbbf24]/25 px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-[#fbbf24]">Premium Track</div>
                        <div className="text-xs font-semibold text-[#fde68a] truncate">
                          {tier.premiumReward.label}
                        </div>
                      </div>
                      {premClaimed ? (
                        <span className="text-[11px] font-semibold text-[#86efac] flex items-center gap-1 shrink-0">
                          <Check size={12} /> Claimed
                        </span>
                      ) : unlocked && economy.premiumPassUnlocked ? (
                        <button
                          type="button"
                          data-testid={`claim-prem-${tier.level}`}
                          onClick={() => handleClaim(tier.level, 'premium')}
                          className="px-2.5 py-1 text-[11px] font-display font-bold text-[#0b0d12] bg-[#fbbf24] hover:bg-[#fcd34d] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          CLAIM
                        </button>
                      ) : (
                        <Lock size={13} className="text-[#94a3b8] shrink-0" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Challenges Sidebar */}
          <div className="bg-[#090c12] border border-white/12 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Flame size={16} className="text-[#fb923c]" />
                <h2 className="font-display text-sm font-bold tracking-wider text-[#f3f0ea]">
                  DAILY CHALLENGES
                </h2>
              </div>
              <span className="text-[11px] text-[#9aa4b4]">XP + ELM</span>
            </div>

            <div className="flex flex-col gap-2.5 overflow-y-auto">
              {economy.challenges.map((ch) => {
                const complete = ch.progress >= ch.target;
                const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));

                return (
                  <div
                    key={ch.id}
                    data-testid={`challenge-${ch.id}`}
                    className="bg-[#0e131d] border border-white/10 p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-[#f3f0ea]">{ch.title}</span>
                      <span className="font-mono-num text-[11px] text-[#fde68a]">
                        +{ch.rewardXp} XP · +{ch.rewardElm} ELM
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9aa4b4]">{ch.description}</p>

                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[#161b26] overflow-hidden">
                        <div
                          className="h-full bg-[#38bdf8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-[#cbd5e1] shrink-0">
                        {ch.progress} / {ch.target}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {!complete && !ch.claimed && (
                        <button
                          type="button"
                          data-testid={`sim-challenge-${ch.id}`}
                          onClick={() => onSimulateChallenge(ch.id)}
                          className="px-2.5 py-1 text-[11px] text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap"
                        >
                          Simulate Progress
                        </button>
                      )}
                      {ch.claimed ? (
                        <span className="text-[11px] font-semibold text-[#86efac] flex items-center gap-1">
                          <Check size={12} /> Reward Claimed
                        </span>
                      ) : complete ? (
                        <button
                          type="button"
                          data-testid={`claim-challenge-${ch.id}`}
                          onClick={() => {
                            const res = onClaimChallenge(ch.id);
                            if (res.ok) {
                              setStatusMsg(`Completed "${ch.title}" (+${ch.rewardXp} XP, +${ch.rewardElm} ELM)!`);
                            }
                          }}
                          className="px-3 py-1 text-[11px] font-display font-bold text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
                        >
                          CLAIM REWARD
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
