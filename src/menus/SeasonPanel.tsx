import { useEffect } from 'react';
import { ArrowLeft, Award, Calendar, Check, ShieldCheck, Sparkles } from 'lucide-react';
import type { OnlineClient, OnlineSessionState } from '../multiplayer/OnlineClient';
import {
  SEASON_CONFIG,
  SEASONAL_CHALLENGES,
  SEASON_REWARDS,
} from '../../shared/competitive';

interface SeasonPanelProps {
  onlineClient: OnlineClient;
  onlineState: OnlineSessionState;
  onConnect: () => void;
  onBack: () => void;
}

export function SeasonPanel({
  onlineClient,
  onlineState,
  onConnect,
  onBack,
}: SeasonPanelProps) {
  const connected =
    onlineState.connectionStatus === 'connected' ||
    onlineState.connectionStatus === 'unstable';

  useEffect(() => {
    if (connected) {
      onlineClient.requestSeasonState();
    }
  }, [connected, onlineClient]);

  const season = onlineState.seasonState?.season ?? SEASON_CONFIG;
  const seasonXp = onlineState.seasonState?.seasonXp ?? onlineState.profile?.seasonXp ?? 0;
  const progress = onlineState.seasonState?.progress ?? {};
  const claimed = new Set(
    onlineState.seasonState?.claimedRewardIds ??
      onlineState.profile?.claimedSeasonRewardIds ??
      [],
  );

  const maxTierXp = SEASON_REWARDS[SEASON_REWARDS.length - 1]?.requiredSeasonXp ?? 800;
  const overallPct = Math.min(100, Math.round((seasonXp / Math.max(1, maxTierXp)) * 100));
  const endsDate = new Date(season.endDate).toLocaleDateString();

  return (
    <div
      className="fixed inset-0 z-20 bg-[#080c14]/94 overflow-y-auto ea-scroll p-4 sm:p-6"
      data-testid="season-panel"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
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
                <Calendar size={18} className="text-[#4ade80]" />
                <span>{season.label}</span>
              </h1>
              <p className="text-xs text-[#9aa4b4]">
                Season {season.seasonNumber} · Ends {endsDate} · Purely cosmetic rewards
              </p>
            </div>
          </div>
          <div className="px-3 py-1.5 bg-[#0d1119] border border-[#4ade80]/35 text-[11px] text-[#bbf7d0] flex items-center gap-1.5">
            <ShieldCheck size={14} />
            <span>No Pay-to-Win · No Purchases</span>
          </div>
        </div>

        {/* Season XP Track */}
        <div className="bg-[#0d1119] border border-[#d99b43]/35 p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <div className="text-[10px] font-display uppercase tracking-widest text-[#d99b43]">
                Season Progress
              </div>
              <div className="font-display text-xl font-bold text-[#f8fafc] mt-0.5">
                {seasonXp} / {maxTierXp} Season XP
              </div>
            </div>
            <span className="font-mono-num text-sm font-bold text-[#f7e1b5]">{overallPct}%</span>
          </div>
          <div className="h-3 bg-[#161c28] border border-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#d99b43] to-[#4ade80] transition-all"
              style={{ width: `${overallPct}%` }}
            />
          </div>
          <p className="text-xs text-[#9aa4b4]">{season.description}</p>
        </div>

        {/* Seasonal Cosmetic Rewards */}
        <div className="space-y-2.5">
          <h2 className="font-display text-xs font-bold uppercase tracking-widest text-[#f7e1b5] flex items-center gap-1.5">
            <Sparkles size={14} className="text-[#d99b43]" />
            <span>Seasonal Cosmetic Rewards</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SEASON_REWARDS.map((r) => {
              const isClaimed = claimed.has(r.id);
              const canClaim = !isClaimed && seasonXp >= r.requiredSeasonXp;
              return (
                <div
                  key={r.id}
                  className={`p-4 border flex flex-col justify-between gap-3 ${
                    isClaimed
                      ? 'bg-[#10201a] border-[#4ade80]/55'
                      : canClaim
                        ? 'bg-[#192233] border-[#d99b43]'
                        : 'bg-[#0d1119] border-white/10'
                  }`}
                >
                  <div>
                    <div className="text-[10px] font-display uppercase text-[#9aa4b4]">
                      Tier {r.tier} · {r.requiredSeasonXp} XP
                    </div>
                    <div className="font-display text-sm font-bold text-[#f8fafc] mt-1">
                      {r.label}
                    </div>
                    <div className="text-[11px] text-[#7dd3fc] mt-0.5 capitalize">
                      {r.rewardKind.replace('_', ' ')}
                    </div>
                  </div>

                  {isClaimed ? (
                    <div className="py-1.5 px-2 bg-[#14532d]/60 border border-[#4ade80]/40 text-[#bbf7d0] text-[11px] font-display font-bold uppercase flex items-center justify-center gap-1">
                      <Check size={12} />
                      <span>Claimed</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={connected && !canClaim}
                      onClick={() => {
                        if (!connected) onConnect();
                        else onlineClient.claimSeasonReward(r.id);
                      }}
                      className="w-full py-1.5 bg-[#d99b43] hover:bg-[#e8ae58] disabled:bg-[#161c28] disabled:text-[#64748b] text-[#0b0d12] text-[11px] font-display font-bold uppercase cursor-pointer"
                    >
                      {!connected ? 'Connect to Claim' : canClaim ? 'Claim Reward' : 'Locked'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Seasonal Challenges */}
        <div className="space-y-2.5">
          <h2 className="font-display text-xs font-bold uppercase tracking-widest text-[#cbd5e1] flex items-center gap-1.5">
            <Award size={14} className="text-[#38bdf8]" />
            <span>Seasonal Challenges</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SEASONAL_CHALLENGES.map((ch) => {
              const cur = Math.min(ch.target, progress[ch.id] ?? 0);
              const pct = Math.round((cur / Math.max(1, ch.target)) * 100);
              const done = cur >= ch.target;
              return (
                <div
                  key={ch.id}
                  className={`p-3.5 border ${
                    done ? 'bg-[#10201a] border-[#4ade80]/50' : 'bg-[#0d1119] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-xs font-bold text-[#f8fafc]">
                        {ch.title}
                      </div>
                      <div className="text-[11px] text-[#9aa4b4] mt-0.5">{ch.description}</div>
                    </div>
                    <span className="font-mono-num text-[11px] text-[#d99b43] shrink-0">
                      +{ch.seasonXpReward} XP
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1">
                    <div className="h-1.5 bg-[#161c28] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: done ? '#4ade80' : '#38bdf8',
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono-num text-[#9aa4b4]">
                      <span>
                        {cur} / {ch.target}
                      </span>
                      <span>{done ? 'COMPLETE' : `${pct}%`}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Season History */}
        {(onlineState.profile?.seasonHistory?.length ?? 0) > 0 && (
          <div className="bg-[#0d1119] border border-white/12 p-4 space-y-2">
            <div className="text-xs font-display font-bold uppercase tracking-widest text-[#cbd5e1]">
              Past Season History
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onlineState.profile!.seasonHistory!.map((h) => (
                <div
                  key={h.seasonNumber}
                  className="bg-[#090c12] border border-white/10 p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-display font-bold text-[#f7e1b5]">
                      Season {h.seasonNumber} · {h.tierLabel}
                    </div>
                    <div className="text-[11px] text-[#9aa4b4]">
                      {h.wins}W / {h.losses}L · Peak {h.peakMmr} MMR
                    </div>
                  </div>
                  <span className="font-mono-num text-[#cbd5e1]">{h.finalMmr} MMR</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
