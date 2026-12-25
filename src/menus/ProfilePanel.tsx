import { Award, History, ShieldCheck, Skull, Sparkles, User } from 'lucide-react';
import {
  ACHIEVEMENT_CATALOG,
  getAccountLevelFromXp,
  getPlacementProgress,
  getRankForMmr,
  getRankProgressPct,
  type MatchHistoryRecord,
  type PersistentPlayerProfile,
} from '../../shared/competitive';
import {
  COLOR_VARIATIONS,
  HUB_EMOTES,
  PLAYER_TITLES,
  PROFILE_FRAMES,
  VICTORY_POSES,
  getFrameHex,
  getTitleLabel,
  isOptionUnlocked,
} from '../../shared/cosmetics';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER } from '../elements/ElementDefinitions';
import { useI18n } from '../i18n/i18n';
import { ElementGlyph } from '../UI/ElementGlyph';

interface ProfilePanelProps {
  profile: PersistentPlayerProfile | null;
  accountId: string | null;
  displayName: string;
  schoolAffiliation: string;
  connected: boolean;
  matchHistory?: MatchHistoryRecord[];
  onUpdateCosmetics?: (patch: {
    selectedTitleId?: string;
    selectedFrameId?: string;
    selectedPoseId?: string;
    selectedEmoteId?: string;
    selectedColorVariantId?: string;
  }) => void;
}

export function ProfilePanel({
  profile,
  accountId,
  displayName,
  schoolAffiliation,
  connected,
  matchHistory = [],
  onUpdateCosmetics,
}: ProfilePanelProps) {
  const { t } = useI18n();
  const mmr = profile?.mmr ?? 1000;
  const rank = getRankForMmr(mmr);
  const rankPct = getRankProgressPct(mmr);
  const levelInfo = getAccountLevelFromXp(profile?.accountXp ?? 0);
  const placement = getPlacementProgress(
    profile ?? { rankedWins: 0, rankedLosses: 0, rankedDraws: 0 },
  );
  const wins = (profile?.rankedWins ?? 0) + (profile?.casualWins ?? 0);
  const losses = (profile?.rankedLosses ?? 0) + (profile?.casualLosses ?? 0);
  const draws = (profile?.rankedDraws ?? 0) + (profile?.casualDraws ?? 0);
  const totalGames = wins + losses + draws;
  const winRate = wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0;
  const unlockedIds = new Set(profile?.unlockedAchievements ?? []);
  const frameHex = getFrameHex(profile?.selectedFrameId);
  const activeTitle = profile?.selectedTitleId ? getTitleLabel(profile.selectedTitleId) : '';
  const totalBossKills = Object.values(profile?.bossRecords ?? {}).reduce(
    (sum, rec) => sum + (rec?.kills ?? 0),
    0,
  );
  const bossIdsDefeated = Object.entries(profile?.bossRecords ?? {})
    .filter(([, rec]) => rec && rec.kills > 0)
    .map(([id]) => id);
  const claimedSeasonRewards = profile?.claimedSeasonRewardIds ?? [];

  const unlockedCheck = (opt: Parameters<typeof isOptionUnlocked>[0]) =>
    isOptionUnlocked(
      opt,
      profile?.unlockedAchievements ?? [],
      claimedSeasonRewards,
    );

  return (
    <div
      className="bg-[#0d1119] border border-white/10 p-4 sm:p-5 flex flex-col gap-5"
      data-testid="profile-panel"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 bg-[#161c28] border-2 flex items-center justify-center text-[#d99b43]"
            style={{ borderColor: frameHex }}
          >
            <User size={22} />
          </div>
          <div>
            <div className="font-display text-lg font-bold text-[#f3f0ea] flex items-center gap-2 flex-wrap">
              {profile?.clanTag && (
                <span className="text-[#38bdf8] text-sm">[{profile.clanTag}]</span>
              )}
              <span>{profile?.displayName ?? displayName}</span>
            </div>
            {activeTitle && (
              <div className="text-[11px] font-display uppercase tracking-widest text-[#d99b43]">
                {activeTitle}
              </div>
            )}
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
          <div className="text-[10px] text-[#9aa4b4] mt-0.5 flex items-center justify-end gap-2">
            <span>Placements: {placement.completed}/{placement.required}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-[#fca5a5]">
              <Skull size={10} /> {totalBossKills} Boss KOs
            </span>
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

      {/* Cosmetic Loadout Customization (non-P2W) */}
      {onUpdateCosmetics && (
        <div className="space-y-3 bg-[#090c12] border border-white/10 p-4">
          <div className="text-xs font-display font-bold tracking-widest text-[#d99b43] uppercase flex items-center gap-1.5">
            <Sparkles size={14} />
            <span>Identity & Cosmetic Loadout</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[10px] uppercase text-[#9aa4b4]">Title</span>
              <select
                value={profile?.selectedTitleId ?? PLAYER_TITLES[0].id}
                onChange={(e) => onUpdateCosmetics({ selectedTitleId: e.target.value })}
                disabled={!connected}
                className="w-full bg-[#0d1119] border border-white/15 px-2 py-1.5 text-xs text-[#f3f0ea]"
              >
                {PLAYER_TITLES.map((opt) => (
                  <option key={opt.id} value={opt.id} disabled={!unlockedCheck(opt)}>
                    {opt.label}{!unlockedCheck(opt) ? ' (Locked)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase text-[#9aa4b4]">Profile Frame</span>
              <select
                value={profile?.selectedFrameId ?? PROFILE_FRAMES[0].id}
                onChange={(e) => onUpdateCosmetics({ selectedFrameId: e.target.value })}
                disabled={!connected}
                className="w-full bg-[#0d1119] border border-white/15 px-2 py-1.5 text-xs text-[#f3f0ea]"
              >
                {PROFILE_FRAMES.map((opt) => (
                  <option key={opt.id} value={opt.id} disabled={!unlockedCheck(opt)}>
                    {opt.label}{!unlockedCheck(opt) ? ' (Locked)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase text-[#9aa4b4]">Color Variant</span>
              <select
                value={profile?.selectedColorVariantId ?? COLOR_VARIATIONS[0].id}
                onChange={(e) => onUpdateCosmetics({ selectedColorVariantId: e.target.value })}
                disabled={!connected}
                className="w-full bg-[#0d1119] border border-white/15 px-2 py-1.5 text-xs text-[#f3f0ea]"
              >
                {COLOR_VARIATIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} disabled={!unlockedCheck(opt)}>
                    {opt.label}{!unlockedCheck(opt) ? ' (Locked)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase text-[#9aa4b4]">Victory Pose</span>
              <select
                value={profile?.selectedPoseId ?? VICTORY_POSES[0].id}
                onChange={(e) => onUpdateCosmetics({ selectedPoseId: e.target.value })}
                disabled={!connected}
                className="w-full bg-[#0d1119] border border-white/15 px-2 py-1.5 text-xs text-[#f3f0ea]"
              >
                {VICTORY_POSES.map((opt) => (
                  <option key={opt.id} value={opt.id} disabled={!unlockedCheck(opt)}>
                    {opt.label}{!unlockedCheck(opt) ? ' (Locked)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase text-[#9aa4b4]">Hub Emote</span>
              <select
                value={profile?.selectedEmoteId ?? HUB_EMOTES[0].id}
                onChange={(e) => onUpdateCosmetics({ selectedEmoteId: e.target.value })}
                disabled={!connected}
                className="w-full bg-[#0d1119] border border-white/15 px-2 py-1.5 text-xs text-[#f3f0ea]"
              >
                {HUB_EMOTES.map((opt) => (
                  <option key={opt.id} value={opt.id} disabled={!unlockedCheck(opt)}>
                    {opt.label}{!unlockedCheck(opt) ? ' (Locked)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!connected && (
            <div className="text-[10px] text-[#9aa4b4]">
              Connect to the multiplayer server to save cosmetic loadout changes.
            </div>
          )}
        </div>
      )}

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

      {/* Recent Server Match History */}
      {matchHistory.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-display font-bold tracking-widest text-[#cbd5e1] uppercase flex items-center gap-1.5">
            <History size={14} className="text-[#38bdf8]" />
            <span>Recent Matches</span>
          </div>
          <div className="divide-y divide-white/5 border border-white/10 bg-[#090c12]">
            {matchHistory.slice(0, 10).map((m) => {
              const myAcc = accountId ?? profile?.accountId;
              const me = m.participants.find((p) => p.accountId === myAcc) ?? m.participants[0];
              const opp = m.participants.find((p) => p.accountId !== me?.accountId) ?? m.participants[1];
              const outcome =
                m.winnerAccountId === null
                  ? 'draw'
                  : m.winnerAccountId === me?.accountId
                    ? 'win'
                    : 'loss';
              const mmrDelta = me?.mmrDelta ?? 0;
              return (
                <div
                  key={m.matchId}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display text-[10px] font-bold uppercase px-1.5 py-0.5 border ${
                        outcome === 'win'
                          ? 'border-[#4ade80]/60 text-[#4ade80]'
                          : outcome === 'loss'
                            ? 'border-[#f87171]/60 text-[#f87171]'
                            : 'border-white/20 text-[#cbd5e1]'
                      }`}
                    >
                      {outcome}
                    </span>
                    <span className="text-[#f3f0ea] font-semibold">vs {opp?.displayName ?? 'Rival'}</span>
                    <span className="text-[10px] text-[#9aa4b4] uppercase">{m.queueMode}</span>
                  </div>
                  <div className="font-mono-num text-[11px] flex items-center gap-3">
                    <span className={mmrDelta >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                      {mmrDelta >= 0 ? `+${mmrDelta}` : mmrDelta} MMR
                    </span>
                    <span className="text-[#9aa4b4]">{m.durationSeconds}s</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

