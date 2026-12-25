import {
  Award,
  Calendar,
  Coins,
  Compass,
  Crown,
  Globe,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Skull,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import type { EconomyState, ElementId, GameScreen } from '../core/types';
import { useI18n } from '../i18n/i18n';
import { detectPlatform } from '../platform/PlatformDetector';
import { CURRENCY_SHORT } from '../store/StoreCatalog';
import { getBattlePassLevel, getCosmeticById } from '../store/EconomyStore';
import { ElementGlyph } from '../UI/ElementGlyph';

interface MainMenuProps {
  selectedElement: ElementId;
  economy: EconomyState;
  onPlay: () => void;
  onOnline: () => void;
  onTraining: () => void;
  onElements: () => void;
  onStore: () => void;
  onInventory: () => void;
  onBattlePass: () => void;
  onOpenTopUp: () => void;
  onSettings: () => void;
  onExit: () => void;
  onNavigate?: (screen: GameScreen) => void;
}

export function MainMenu({
  selectedElement,
  economy,
  onPlay,
  onOnline,
  onTraining,
  onElements,
  onStore,
  onInventory,
  onBattlePass,
  onOpenTopUp,
  onSettings,
  onExit,
  onNavigate,
}: MainMenuProps) {
  const { t, lang: language, setLanguage } = useI18n();
  const elMeta = ELEMENT_DEFINITIONS[selectedElement];
  const elLoc = t.elements[selectedElement];
  const bpLevel = getBattlePassLevel(economy.battlePassXp);
  const profileItem = getCosmeticById(economy.equipped.profileId);
  const titleLabel = profileItem?.appearance.profileTitle || elLoc.title;
  const frameHex = profileItem?.appearance.profileFrameHex || '#d99b43';
  const platform = detectPlatform();

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto overflow-x-hidden bg-gradient-to-r from-[#0d1624]/56 via-[#0d1624]/24 to-transparent ea-fade-in"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top Row: Minimal Brand Lockup & Currency / Language */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-lg min-w-0">
          <svg
            viewBox="0 0 460 104"
            className="w-full max-w-[220px] lg:max-w-[380px] h-auto mb-0.5 lg:mb-1 drop-shadow-[0_2px_10px_rgba(10,18,30,0.45)]"
            role="img"
            aria-label="Elemental Arena"
          >
            <defs>
              <linearGradient id="eaIvory" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#dce3ec" />
              </linearGradient>
              <linearGradient id="eaBrass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f3dfb0" />
                <stop offset="100%" stopColor="#c7a059" />
              </linearGradient>
            </defs>
            <path
              d="M28 16L48 52L28 88L8 52Z"
              fill="rgba(16, 24, 36, 0.42)"
              stroke="url(#eaBrass)"
              strokeWidth="1.6"
            />
            <circle cx="28" cy="52" r="5.5" fill={elMeta.glowHex} />
            <text
              x="68"
              y="47"
              fill="url(#eaIvory)"
              fontFamily="Cinzel, Georgia, serif"
              fontSize="34"
              fontWeight="700"
              letterSpacing="5"
            >
              ELEMENTAL
            </text>
            <text
              x="70"
              y="81"
              fill="url(#eaBrass)"
              fontFamily="Cinzel, Georgia, serif"
              fontSize="26"
              fontWeight="600"
              letterSpacing="12"
            >
              ARENA
            </text>
          </svg>

          <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs text-[#f1f5f9] hud-text-shadow pl-0.5">
            <ElementGlyph element={selectedElement} size={15} />
            <span>
              {t.menu.activeStance}: {elLoc.name}
            </span>
            <span className="opacity-50" aria-hidden="true">·</span>
            <span style={{ color: frameHex }}>{titleLabel}</span>
            <span className="opacity-50" aria-hidden="true">·</span>
            <span className="font-mono-num text-[#f8fafc]">
              {t.menu.passShort} {bpLevel}
            </span>
          </div>
        </div>

        {/* Top-Right Status Cluster: Quick Language Switch + Compact ELM Balance */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="quick-lang-toggle"
            onClick={() => setLanguage(language === 'ru' ? 'en' : 'ru')}
            className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-mono-num font-semibold bg-[#101824]/60 hover:bg-[#1a2738]/78 border border-white/24 text-[#f8fafc] cursor-pointer transition-colors"
            title={t.settings.tabs.language}
          >
            <Globe size={13} className="text-[#e2d4b7]" />
            <span>{language.toUpperCase()}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 bg-[#101824]/60 border border-white/24 px-2.5 sm:px-3.5 py-1.5 sm:py-2">
            <Coins size={15} className="text-[#e7cf98] shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="hidden sm:block text-[9px] uppercase tracking-[0.14em] text-[#cbd5e1]">
                {t.menu.elementsBalance}
              </span>
              <span
                data-testid="elm-balance"
                className="font-mono-num text-xs sm:text-sm font-semibold text-white whitespace-nowrap"
              >
                {economy.elmBalance.toLocaleString()} {CURRENCY_SHORT}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenTopUp}
              className="px-2 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-display font-semibold tracking-wider text-[#111927] bg-[#f1f5f9]/92 hover:bg-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {t.menu.addElm}
            </button>
          </div>
        </div>
      </div>

      {/* Minimalist Navigation Grid (2 cols on compact landscape phones, calm vertical stack on desktop) */}
      <nav
        aria-label="Main Menu"
        className="grid grid-cols-2 lg:flex lg:flex-col gap-1.5 lg:gap-1.5 w-full max-w-[600px] lg:max-w-[395px] my-auto py-1.5 lg:py-3"
      >
        <button
          type="button"
          data-start="true"
          onClick={onPlay}
          className="col-span-1 lg:w-full flex items-center justify-between gap-2 px-3.5 lg:px-5 py-2.5 lg:py-3.5 text-left font-display text-sm lg:text-base font-bold tracking-[0.14em] text-[#111927] bg-[#f4f6f9]/92 hover:bg-white border border-white/80 border-l-[3px] transition-colors active:scale-[0.99] cursor-pointer min-h-[42px] lg:min-h-[48px]"
          style={{ borderLeftColor: '#c7a059' }}
        >
          <span className="whitespace-nowrap">{t.menu.play}</span>
          <span className="hidden lg:inline text-[11px] font-sans font-medium tracking-normal text-[#475569] whitespace-nowrap shrink-0">
            {t.menu.playSub}
          </span>
        </button>

        <button
          type="button"
          data-testid="nav-online"
          onClick={onOnline}
          className="col-span-1 lg:w-full flex items-center justify-between gap-2 px-3.5 lg:px-5 py-2.5 text-left font-display text-xs lg:text-sm font-semibold tracking-[0.12em] text-[#f0f7ff] bg-[#102033]/66 hover:bg-[#17304d]/80 border border-[#7dd3fc]/38 hover:border-[#7dd3fc]/72 transition-colors cursor-pointer min-h-[42px] lg:min-h-[44px]"
        >
          <span className="whitespace-nowrap">{t.menu.online}</span>
          <span className="hidden lg:inline text-[11px] font-sans text-[#bae6fd] whitespace-nowrap shrink-0">
            {t.menu.onlineSub}
          </span>
        </button>

        <div className="hidden lg:block h-px bg-white/18 my-0.5" />

        {onNavigate && (
          <div className="col-span-2 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="nav-hub"
              onClick={() => onNavigate('hub')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-2 font-display text-[11px] font-bold tracking-wider text-[#f7e1b5] bg-[#101824]/68 hover:bg-[#1a2738]/85 border border-[#d99b43]/40 cursor-pointer"
            >
              <Compass size={13} className="text-[#d99b43] shrink-0" />
              <span className="truncate">{t.menu.hub}</span>
            </button>
            <button
              type="button"
              data-testid="nav-ranked"
              onClick={() => onNavigate('ranked')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-2 font-display text-[11px] font-bold tracking-wider text-[#e0f2fe] bg-[#101824]/68 hover:bg-[#1a2738]/85 border border-[#38bdf8]/35 cursor-pointer"
            >
              <Shield size={13} className="text-[#38bdf8] shrink-0" />
              <span className="truncate">{t.menu.ranked}</span>
            </button>
            <button
              type="button"
              data-testid="nav-tournaments"
              onClick={() => onNavigate('tournaments')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2 lg:px-2.5 py-2 font-display text-[10px] lg:text-[11px] font-bold tracking-wide lg:tracking-wider text-[#f5ecd6] bg-[#101824]/68 hover:bg-[#1a2738]/85 border border-white/18 cursor-pointer"
            >
              <Trophy size={13} className="text-[#d99b43] shrink-0" />
              <span className="truncate">{t.menu.tournaments}</span>
            </button>
            <button
              type="button"
              data-testid="nav-boss-mode"
              onClick={() => onNavigate('boss_mode')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-2 font-display text-[11px] font-bold tracking-wider text-[#fecaca] bg-[#1a1114]/72 hover:bg-[#2a171c]/88 border border-[#ef4444]/40 cursor-pointer"
            >
              <Skull size={13} className="text-[#ef4444] shrink-0" />
              <span className="truncate">{t.menu.bossMode}</span>
            </button>
            <button
              type="button"
              data-testid="nav-clans"
              onClick={() => onNavigate('clans')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-1.5 font-display text-[10px] font-bold tracking-wider text-[#e2e8f0] bg-[#101824]/56 hover:bg-[#1a2738]/75 border border-white/15 cursor-pointer"
            >
              <Users size={12} className="text-[#a78bfa] shrink-0" />
              <span className="truncate">{t.menu.clans}</span>
            </button>
            <button
              type="button"
              data-testid="nav-season"
              onClick={() => onNavigate('season')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-1.5 font-display text-[10px] font-bold tracking-wider text-[#dcfce7] bg-[#101824]/56 hover:bg-[#1a2738]/75 border border-white/15 cursor-pointer"
            >
              <Calendar size={12} className="text-[#4ade80] shrink-0" />
              <span className="truncate">{t.menu.season}</span>
            </button>
            <button
              type="button"
              data-testid="nav-profile"
              onClick={() => onNavigate('profile')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-1.5 font-display text-[10px] font-bold tracking-wider text-[#e2e8f0] bg-[#101824]/56 hover:bg-[#1a2738]/75 border border-white/15 cursor-pointer"
            >
              <User size={12} className="text-[#cbd5e1] shrink-0" />
              <span className="truncate">{t.menu.profile}</span>
            </button>
            <button
              type="button"
              data-testid="nav-leaderboards"
              onClick={() => onNavigate('leaderboards')}
              className="flex items-center justify-center lg:justify-start gap-1.5 px-2.5 py-1.5 font-display text-[10px] font-bold tracking-wider text-[#f7e1b5] bg-[#101824]/56 hover:bg-[#1a2738]/75 border border-white/15 cursor-pointer"
            >
              <Award size={12} className="text-[#d99b43] shrink-0" />
              <span className="truncate">{t.menu.leaderboards}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onTraining}
          className="flex items-center justify-between gap-2 px-3.5 lg:px-5 py-2 lg:py-2.5 text-left font-display text-xs lg:text-[13px] font-medium tracking-[0.11em] text-[#f8fafc] bg-[#101824]/56 hover:bg-[#1a2738]/72 border border-white/18 hover:border-white/42 transition-colors cursor-pointer min-h-[40px] lg:min-h-[42px]"
        >
          <span className="whitespace-nowrap">{t.menu.training}</span>
          <span className="hidden lg:inline text-[11px] font-sans text-[#cbd5e1] whitespace-nowrap shrink-0">
            {t.menu.trainingSub}
          </span>
        </button>

        <button
          type="button"
          onClick={onElements}
          className="flex items-center justify-between gap-2 px-3.5 lg:px-5 py-2 lg:py-2.5 text-left font-display text-xs lg:text-[13px] font-medium tracking-[0.11em] text-[#f8fafc] bg-[#101824]/56 hover:bg-[#1a2738]/72 border border-white/18 hover:border-white/42 transition-colors cursor-pointer min-h-[40px] lg:min-h-[42px]"
        >
          <span className="whitespace-nowrap">{t.menu.elements}</span>
          <span className="text-[11px] font-sans font-medium whitespace-nowrap shrink-0" style={{ color: elMeta.secondaryHex }}>
            {elLoc.name}
          </span>
        </button>

        <button
          type="button"
          data-testid="nav-store"
          onClick={onStore}
          className="flex items-center justify-center lg:justify-between gap-2 px-3 lg:px-5 py-2 lg:py-2.5 font-display text-xs font-medium tracking-[0.11em] text-[#f5ecd6] bg-[#101824]/56 hover:bg-[#1a2738]/72 border border-white/18 hover:border-[#d7ba80]/55 cursor-pointer min-h-[38px] lg:min-h-[40px] transition-colors"
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <ShoppingBag size={13} className="opacity-85 shrink-0" />
            <span>{t.menu.store}</span>
          </span>
        </button>

        <button
          type="button"
          data-testid="nav-inventory"
          onClick={onInventory}
          className="flex items-center justify-center lg:justify-between gap-2 px-3 lg:px-5 py-2 lg:py-2.5 font-display text-xs font-medium tracking-[0.11em] text-[#f8fafc] bg-[#101824]/56 hover:bg-[#1a2738]/72 border border-white/18 hover:border-white/42 cursor-pointer min-h-[38px] lg:min-h-[40px] transition-colors"
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Package size={13} className="opacity-85 shrink-0" />
            <span>{t.menu.inventory}</span>
          </span>
        </button>

        <button
          type="button"
          data-testid="nav-battlepass"
          onClick={onBattlePass}
          className="flex items-center justify-between gap-2 px-3.5 lg:px-5 py-2 lg:py-2.5 text-left font-display text-xs lg:text-[13px] font-medium tracking-[0.11em] text-[#f8fafc] bg-[#101824]/56 hover:bg-[#1a2738]/72 border border-white/18 hover:border-[#d7ba80]/55 transition-colors cursor-pointer min-h-[38px] lg:min-h-[40px]"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <Crown size={13} className="text-[#e7cf98] shrink-0" />
            <span className="whitespace-nowrap truncate">{t.menu.battlePass}</span>
          </span>
          <span className="font-mono-num text-[11px] text-[#e7cf98] whitespace-nowrap shrink-0">
            {t.common.levelShort}{bpLevel}/50
          </span>
        </button>

        <button
          type="button"
          data-testid="nav-settings"
          onClick={onSettings}
          className="flex items-center justify-between gap-2 px-3.5 lg:px-5 py-2 lg:py-2.5 text-left font-display text-xs lg:text-[13px] font-medium tracking-[0.11em] text-[#f8fafc] bg-[#101824]/56 hover:bg-[#1a2738]/72 border border-white/18 hover:border-white/42 transition-colors cursor-pointer min-h-[38px] lg:min-h-[40px]"
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <Settings size={13} className="opacity-85 shrink-0" />
            <span>{t.menu.settings}</span>
          </span>
          <span className="hidden lg:inline text-[11px] font-sans text-[#cbd5e1] whitespace-nowrap shrink-0">
            {t.menu.settingsSub}
          </span>
        </button>

        <button
          type="button"
          onClick={onExit}
          className="col-span-2 lg:w-full flex items-center justify-center lg:justify-between px-4 lg:px-5 py-1.5 lg:py-2 text-left font-display text-xs font-medium tracking-[0.12em] text-[#e2e8f0]/85 bg-[#101824]/42 hover:bg-[#2a191e]/68 hover:text-[#fecaca] border border-white/14 hover:border-red-300/40 transition-colors cursor-pointer min-h-[34px] lg:min-h-[36px]"
        >
          <span>{t.menu.exit}</span>
        </button>
      </nav>

      {/* Bottom Safe-Margin Control Hint Line */}
      <div className="text-[11px] text-[#f1f5f9]/85 hud-text-shadow tracking-wide truncate">
        {platform.isMobile || platform.hasTouch ? t.menu.controlHintTouch : t.menu.controlHintDesktop}
      </div>
    </div>
  );
}
