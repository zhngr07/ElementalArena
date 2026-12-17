import { Coins, Crown, Package, ShoppingBag } from 'lucide-react';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';
import type { EconomyState, ElementId } from '../core/types';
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
}: MainMenuProps) {
  const elMeta = ELEMENT_DEFINITIONS[selectedElement];
  const bpLevel = getBattlePassLevel(economy.battlePassXp);
  const profileItem = getCosmeticById(economy.equipped.profileId);
  const titleLabel = profileItem?.appearance.profileTitle || elMeta.title;
  const frameHex = profileItem?.appearance.profileFrameHex || '#d99b43';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 bg-gradient-to-r from-[#07090e]/92 via-[#090c13]/65 to-transparent overflow-y-auto">
      {/* Top Row: Brand Lockup & Currency / Profile Status */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <svg
            viewBox="0 0 460 106"
            className="w-full max-w-[390px] h-auto mb-2"
            role="img"
            aria-label="Elemental Arena"
          >
            <defs>
              <linearGradient id="eaGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fde6b4" />
                <stop offset="55%" stopColor="#d99b43" />
                <stop offset="100%" stopColor="#8c581d" />
              </linearGradient>
            </defs>
            <path
              d="M28 14L48 53L28 92L8 53Z"
              fill="rgba(217, 155, 67, 0.16)"
              stroke="url(#eaGold)"
              strokeWidth="2"
            />
            <circle cx="28" cy="53" r="7" fill={elMeta.glowHex} />
            <text
              x="68"
              y="48"
              fill="url(#eaGold)"
              fontFamily="Cinzel, Georgia, serif"
              fontSize="35"
              fontWeight="800"
              letterSpacing="4"
            >
              ELEMENTAL
            </text>
            <text
              x="70"
              y="84"
              fill="#f3f0ea"
              fontFamily="Cinzel, Georgia, serif"
              fontSize="29"
              fontWeight="700"
              letterSpacing="10"
            >
              ARENA
            </text>
          </svg>

          <div className="flex flex-wrap items-center gap-2.5 text-xs md:text-sm text-[#b9c0cc] pl-1">
            <ElementGlyph element={selectedElement} size={18} />
            <span>Active Stance: {elMeta.name}</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: frameHex }}>{titleLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-[#f7e1b5]">Pass Lv.{bpLevel}</span>
          </div>
        </div>

        {/* Top-Right ELM Currency Wallet */}
        <div
          className="flex items-center gap-3 bg-[#0c1018]/95 border px-4 py-2.5"
          style={{ borderColor: `${frameHex}66` }}
        >
          <Coins size={18} className="text-[#fbbf24] shrink-0" />
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] uppercase tracking-widest text-[#9aa4b4]">
              Elements Balance
            </span>
            <span
              data-testid="elm-balance"
              className="font-mono-num text-base font-bold text-[#fde68a]"
            >
              {economy.elmBalance.toLocaleString()} {CURRENCY_SHORT}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenTopUp}
            className="ml-2 px-3 py-1.5 text-xs font-display font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap shrink-0"
          >
            + ADD ELM
          </button>
        </div>
      </div>

      {/* Main Navigation Stack */}
      <nav aria-label="Main Menu" className="flex flex-col gap-2 w-full max-w-[310px] my-auto py-3">
        <button
          type="button"
          data-start="true"
          onClick={onPlay}
          className="group flex items-center justify-between px-5 py-3.5 text-left font-display text-lg font-bold tracking-[0.14em] text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] border border-[#f7e1b5]/70 transition-transform duration-150 active:scale-[0.99] cursor-pointer whitespace-nowrap"
        >
          <span>PLAY</span>
          <span className="text-xs font-sans font-semibold tracking-normal opacity-80">1v1 Duel</span>
        </button>

        <button
          type="button"
          data-testid="nav-online"
          onClick={onOnline}
          className="flex items-center justify-between px-5 py-2.5 text-left font-display text-sm font-bold tracking-[0.12em] text-[#7dd3fc] bg-[#101a29]/95 hover:bg-[#17263c] border border-[#38bdf8]/45 hover:border-[#38bdf8]/80 transition-colors duration-150 cursor-pointer whitespace-nowrap"
        >
          <span>ONLINE</span>
          <span className="text-xs font-sans text-[#bae6fd]">Live 1v1 PvP</span>
        </button>

        <button
          type="button"
          onClick={onTraining}
          className="flex items-center justify-between px-5 py-2.5 text-left font-display text-sm font-semibold tracking-[0.12em] text-[#f3f0ea] bg-[#0e131d]/92 hover:bg-[#192131] border border-[#d99b43]/30 hover:border-[#d99b43]/70 transition-colors duration-150 cursor-pointer whitespace-nowrap"
        >
          <span>TRAINING</span>
          <span className="text-xs font-sans text-[#94a3b8]">Practice</span>
        </button>

        <button
          type="button"
          onClick={onElements}
          className="flex items-center justify-between px-5 py-2.5 text-left font-display text-sm font-semibold tracking-[0.12em] text-[#f3f0ea] bg-[#0e131d]/92 hover:bg-[#192131] border border-[#d99b43]/30 hover:border-[#d99b43]/70 transition-colors duration-150 cursor-pointer whitespace-nowrap"
        >
          <span>ELEMENTS</span>
          <span className="text-xs font-sans" style={{ color: elMeta.secondaryHex }}>
            {elMeta.name}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="nav-store"
            onClick={onStore}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 font-display text-xs font-bold tracking-[0.12em] text-[#fde68a] bg-[#131926]/95 hover:bg-[#1d2638] border border-[#d99b43]/45 cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag size={14} />
            <span>STORE</span>
          </button>
          <button
            type="button"
            data-testid="nav-inventory"
            onClick={onInventory}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 font-display text-xs font-bold tracking-[0.12em] text-[#f3f0ea] bg-[#0e131d]/92 hover:bg-[#192131] border border-white/15 hover:border-[#d99b43]/60 cursor-pointer whitespace-nowrap"
          >
            <Package size={14} />
            <span>INVENTORY</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="nav-battlepass"
          onClick={onBattlePass}
          className="flex items-center justify-between px-5 py-2.5 text-left font-display text-sm font-semibold tracking-[0.12em] text-[#f3f0ea] bg-[#0e131d]/92 hover:bg-[#192131] border border-[#d99b43]/35 hover:border-[#d99b43]/70 transition-colors duration-150 cursor-pointer whitespace-nowrap"
        >
          <span className="flex items-center gap-2">
            <Crown size={15} className="text-[#fbbf24]" />
            <span>BATTLE PASS</span>
          </span>
          <span className="font-mono-num text-xs text-[#fde68a]">Lv.{bpLevel}/50</span>
        </button>

        <button
          type="button"
          onClick={onSettings}
          className="flex items-center justify-between px-5 py-2.5 text-left font-display text-sm font-semibold tracking-[0.12em] text-[#f3f0ea] bg-[#0e131d]/92 hover:bg-[#192131] border border-white/15 hover:border-[#d99b43]/60 transition-colors duration-150 cursor-pointer whitespace-nowrap"
        >
          <span>SETTINGS</span>
          <span className="text-xs font-sans text-[#94a3b8]">Video &amp; Audio</span>
        </button>

        <button
          type="button"
          onClick={onExit}
          className="flex items-center justify-between px-5 py-2 text-left font-display text-xs font-semibold tracking-[0.12em] text-[#9aa4b4] bg-[#0c1018]/85 hover:bg-[#1a1416] hover:text-[#fca5a5] border border-white/10 hover:border-red-400/40 transition-colors duration-150 cursor-pointer whitespace-nowrap mt-0.5"
        >
          <span>EXIT</span>
        </button>
      </nav>

      {/* Bottom Safe-Margin Control Hint Line */}
      <div className="text-xs text-[#9aa4b4] tracking-wide">
        WASD Move · Mouse Camera · LMB Strike · RMB Block · Shift Dodge · Q E R F Abilities · Enter to Start
      </div>
    </div>
  );
}
