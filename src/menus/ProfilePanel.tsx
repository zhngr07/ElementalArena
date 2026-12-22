import { Award, ShieldCheck, User } from 'lucide-react';
import {
  ACHIEVEMENT_CATALOG,
  getAccountLevelFromXp,
  getRankForMmr,
  getRankProgressPct,
  type PersistentPlayerProfile,
} from '../../shared/competitive';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER } from '../elements/ElementDefinitions';
import { useI18n } from '../i18n/i18n';
import { ElementGlyph } from '../UI/ElementGlyph';

interface ProfilePanelProps {
  profile: PersistentPlayerProfile | null;
  accountId: string | null;
  displayName: string;
  schoolAffiliation: string;
  connected: boolean;
}

export function ProfilePanel({
  profile,
  accountId,
  displayName,
  schoolAffiliation,
  connected,
}: ProfilePanelProps) {
  const { t } = useI18n();
  const mmr = profile?.mmr ?? 1000;
  const rank = getRankForMmr(mmr);
  const rankPct = getRankProgressPct(mmr);
  const levelInfo = getAccountLevelFromXp(profile?.accountXp ?? 0);
  const wins = (profile?.rankedWins ?? 0) + (profile?.casualWins ?? 0);
  const losses = (profile?.rankedLosses ?? 0) + (profile?.casualLosses ?? 0);
  const draws = (profile?.rankedDraws ?? 0) + (profile?.casualDraws ?? 0);
  const totalGames = wins + losses + draws;
  const winRate = wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0;
  const unlockedIds = new Set(profile?.unlockedAchievements ?? []);

  return (
    <div
      className="bg-[#0d1119] border border-white/10 p-4 sm:p-5 flex flex-col gap-5"
      data-testid="profile-panel"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-[#161c28] border border-[#d99b43]/50 flex items-center justify-center text-[#d99b43]">
            <User size={22} />
          </div>
          <div>
            <div className="font-display text-lg font-bold text-[#f3f0ea]">
              {profile?.displayName ?? displayName}
            </div>
            <div className="text-[11px] text-[#9aa4b4] flex items-center gap-2 flex-wrap">
              <span>
                {t.online.accountId}:{' '}
                <span className="font-mono-num text-[#cbd5e1]">{accountId ?? 'Local'}</span>
              </span>
              {(profile?.schoolAffiliation || schoolAffiliation) && (
                <span className="text-[#7dd3fc]">
                  · {profile?.schoolAffiliation || schoolAffiliation}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-display uppercase tracking-widest text-[#9aa4b4]">
            {connected ? t.online.profileServerSynced : t.online.profileOfflinePreview}
          </div>
          <div className="font-display text-base font-bold" style={{ color: rank.colorHex }}>
            {t.rankTiers[rank.label] ?? rank.label}
          </div>
          <div className="font-mono-num text-xs text-[#f7e1b5]">
            {mmr} MMR · {t.online.peakMmr}: {profile?.peakMmr ?? mmr}
          </div>
        </div>
      </div>

      {/* Rank & Account Level Progress */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#090c12] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display text-[#d99b43] font-bold">{t.online.rankProgress}</span>
            <span className="font-mono-num text-[#cbd5e1]">{rankPct}%</span>
          </div>
          <div className="h-2 bg-[#161b26] overflow-hidden">
            <div
              className="h-full transition-all"
              style={{ width: `${rankPct}%`, backgroundColor: rank.colorHex }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#9aa4b4]">
            <span>
              {totalGames} {t.online.matchesCount}
            </span>
            <span>
              {wins}W / {losses}L ({winRate}%)
            </span>
          </div>
        </div>

        <div className="bg-[#090c12] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display text-[#7dd3fc] font-bold">
              {t.online.accountLevel} {levelInfo.level}
            </span>
            <span className="font-mono-num text-[#cbd5e1]">
              {levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP
            </span>
          </div>
          <div className="h-2 bg-[#161b26] overflow-hidden">
            <div
              className="h-full bg-[#38bdf8] transition-all"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((levelInfo.xpIntoLevel / Math.max(1, levelInfo.xpForNextLevel)) * 100),
                )}%`,
              }}
            />
          </div>
          <div className="text-[11px] text-[#9aa4b4] flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-[#4ade80]" />
            <span>{t.online.noPayToWin}</span>
          </div>
        </div>
      </div>

      {/* Element Mastery Breakdown */}
      <div className="space-y-2">
        <div className="text-xs font-display font-bold tracking-widest text-[#cbd5e1] uppercase">
          {t.online.elementStats}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {ELEMENT_ORDER.map((el) => {
            const stat = profile?.elementStats?.[el] ?? { matches: 0, wins: 0, damageDealt: 0 };
            const meta = ELEMENT_DEFINITIONS[el];
            return (
              <div key={el} className="bg-[#090c12] border border-white/10 p-3 space-y-1">
                <div className="flex items-center gap-2">
                  <ElementGlyph element={el} size={18} />
                  <span
                    className="font-display text-xs font-bold"
                    style={{ color: meta.secondaryHex }}
                  >
                    {t.elements[el].name}
                  </span>
                </div>
                <div className="text-[11px] text-[#cbd5e1] font-mono-num">
                  {stat.wins}W / {stat.matches}M
                </div>
                <div className="text-[10px] text-[#9aa4b4] font-mono-num">
                  {Math.round(stat.damageDealt)} {t.online.dmgDealtShort}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievements */}
      <div className="space-y-2">
        <div className="text-xs font-display font-bold tracking-widest text-[#cbd5e1] uppercase flex items-center gap-1.5">
          <Award size={14} className="text-[#d99b43]" />
          <span>
            {t.online.achievements} ({unlockedIds.size} / {ACHIEVEMENT_CATALOG.length})
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {ACHIEVEMENT_CATALOG.map((ach) => {
            const unlocked = unlockedIds.has(ach.id);
            const loc = t.achievements[ach.id];
            return (
              <div
                key={ach.id}
                className={`p-2.5 border ${
                  unlocked
                    ? 'bg-[#192233] border-[#d99b43]/55 text-[#f3f0ea]'
                    : 'bg-[#090c12] border-white/10 text-[#64748b]'
                }`}
              >
                <div className="font-display text-[11px] font-bold flex items-center justify-between gap-2">
                  <span>{loc?.title ?? ach.title}</span>
                  {unlocked && (
                    <span className="text-[10px] text-[#4ade80]">{t.common.unlocked}</span>
                  )}
                </div>
                <div className="text-[10px] mt-0.5 text-[#9aa4b4]">
                  {loc?.description ?? ach.description}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
