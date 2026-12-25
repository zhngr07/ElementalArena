import { useMemo, useState } from 'react';
import { Check, Coins, Eye, Heart, RotateCcw, RotateCw, Search, ShoppingBag } from 'lucide-react';
import type { CosmeticCategory, CosmeticItem, EconomyState, ElementId, RarityTier } from '../core/types';
import {
  CATEGORY_ORDER,
  CURRENCY_PACKAGES,
  CURRENCY_SHORT,
  RARITY_CONFIG,
  STORE_CATALOG,
} from '../store/StoreCatalog';
import { isItemEquipped, isItemOwned } from '../store/EconomyStore';
import { useI18n } from '../i18n/i18n';

interface StoreMenuProps {
  economy: EconomyState;
  initialShowTopUp?: boolean;
  onPurchaseItem: (itemId: string) => { ok: boolean; error?: string };
  onEquipItem: (itemId: string) => void;
  onPreviewItem: (item: CosmeticItem) => void;
  onPurchaseCurrency: (packageId: string) => void;
  onToggleFavorite?: (itemId: string) => void;
  onRotatePreview?: (deltaYaw: number) => void;
  onResetPreview?: () => void;
  onBack: () => void;
}

export function StoreMenu({
  economy,
  initialShowTopUp = false,
  onPurchaseItem,
  onEquipItem,
  onPreviewItem,
  onPurchaseCurrency,
  onToggleFavorite,
  onRotatePreview,
  onResetPreview,
  onBack,
}: StoreMenuProps) {
  const { lang, t } = useI18n();
  const [activeCategory, setActiveCategory] = useState<CosmeticCategory | 'favorites'>('character_skins');
  const [rarityFilter, setRarityFilter] = useState<RarityTier | 'all'>('all');
  const [elementFilter, setElementFilter] = useState<ElementId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmItem, setConfirmItem] = useState<CosmeticItem | null>(null);
  const [showTopUpModal, setShowTopUpModal] = useState(initialShowTopUp);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const favorites = economy.favoriteItemIds ?? [];

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STORE_CATALOG.filter((item) => {
      if (activeCategory === 'favorites') {
        if (!favorites.includes(item.id)) return false;
      } else if (item.category !== activeCategory) {
        return false;
      }
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      if (elementFilter !== 'all' && item.element !== elementFilter && item.element !== 'all') return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeCategory, rarityFilter, elementFilter, searchQuery, favorites]);

  const handleConfirmPurchase = () => {
    if (!confirmItem) return;
    const res = onPurchaseItem(confirmItem.id);
    if (res.ok) {
      setStatusMessage(
        lang === 'ru' ? `Разблокировано: ${confirmItem.name}!` : `Unlocked ${confirmItem.name}!`,
      );
      setConfirmItem(null);
    } else {
      setStatusMessage(
        res.error || (lang === 'ru' ? t.store.insufficientElm : 'Purchase could not be completed.'),
      );
      setConfirmItem(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-stretch justify-start p-3 sm:p-4 md:p-8 pointer-events-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(90deg, rgba(8,11,17,0.95) 0%, rgba(8,11,17,0.89) 58%, rgba(8,11,17,0.16) 100%)',
      }}
    >
      <div className="w-full max-w-4xl bg-[#0d1119]/95 border border-[#d99b43]/40 p-4 sm:p-5 md:p-7 flex flex-col gap-3 sm:gap-4 max-h-full overflow-y-auto ea-scroll pointer-events-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h1 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-wider text-[#f3f0ea] flex items-center gap-2.5">
              <ShoppingBag size={22} className="text-[#d99b43]" />
              <span>{t.store.storeTitle}</span>
            </h1>
            <p className="text-xs text-[#9aa4b4] mt-0.5">{t.store.storeSubtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-[#090c12] border border-[#d99b43]/45 px-2.5 sm:px-3 py-1.5">
              <Coins size={15} className="text-[#fbbf24]" />
              <span data-testid="store-elm-balance" className="font-mono-num text-xs sm:text-sm font-bold text-[#fde68a]">
                {economy.elmBalance.toLocaleString()} {CURRENCY_SHORT}
              </span>
            </div>
            <button
              type="button"
              data-testid="open-topup-btn"
              onClick={() => setShowTopUpModal(true)}
              className="px-2.5 sm:px-3 py-1.5 text-xs font-display font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.menu.getElm}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 text-xs font-medium text-[#d4d9e3] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.common.back}
            </button>
          </div>
        </div>

        {/* 8 Categories */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_ORDER.map((cat) => {
            const active = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                data-testid={`store-cat-${cat}`}
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]/70'
                    : 'bg-[#0b0e15] text-[#cbd5e1] border-white/12 hover:border-[#d99b43]/50'
                }`}
              >
                {t.store.categories[cat]}
              </button>
            );
          })}
          <button
            type="button"
            data-testid="store-cat-favorites"
            onClick={() => setActiveCategory('favorites')}
            className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold border cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              activeCategory === 'favorites'
                ? 'bg-[#be123c] text-white border-[#fda4af]/70'
                : 'bg-[#0b0e15] text-[#fda4af] border-white/12 hover:border-[#fb7185]/50'
            }`}
          >
            <Heart size={12} fill={activeCategory === 'favorites' ? 'currentColor' : 'none'} />
            <span>{lang === 'ru' ? 'Избранное' : 'Favorites'} ({favorites.length})</span>
          </button>
        </div>

        {/* Search + Element + Rarity Filters + 3D Preview Rotate */}
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-[180px]">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b]" />
              <input
                type="text"
                data-testid="store-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'ru' ? 'Поиск предметов...' : 'Search cosmetics...'}
                className="w-full bg-[#090c12] border border-white/15 pl-8 pr-3 py-1.5 text-xs text-[#f3f0ea] placeholder:text-[#64748b] outline-none focus:border-[#d99b43]/70"
              />
            </label>

            <div className="flex items-center gap-1">
              {(['all', 'fire', 'water', 'earth', 'air'] as const).map((el) => (
                <button
                  key={el}
                  type="button"
                  onClick={() => setElementFilter(el)}
                  className={`px-2 py-1 border text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                    elementFilter === el
                      ? 'bg-[#1a2232] text-[#f7e1b5] border-[#d99b43]'
                      : 'bg-[#0b0e15] text-[#9aa4b4] border-white/10 hover:text-[#f3f0ea]'
                  }`}
                >
                  {el === 'all' ? t.common.all : t.elements[el].name}
                </button>
              ))}
            </div>

            {onRotatePreview && (
              <div className="hidden md:flex items-center gap-1 ml-auto">
                <span className="text-[10px] uppercase tracking-wider text-[#9aa4b4] mr-1">
                  {lang === 'ru' ? '3D:' : '3D:'}
                </span>
                <button
                  type="button"
                  data-testid="store-rotate-left"
                  onClick={() => onRotatePreview(-0.55)}
                  className="p-1.5 bg-[#0b0e15] hover:bg-[#1a2232] border border-white/15 text-[#cbd5e1] cursor-pointer"
                  title={lang === 'ru' ? 'Повернуть влево' : 'Rotate Left'}
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  data-testid="store-rotate-right"
                  onClick={() => onRotatePreview(0.55)}
                  className="p-1.5 bg-[#0b0e15] hover:bg-[#1a2232] border border-white/15 text-[#cbd5e1] cursor-pointer"
                  title={lang === 'ru' ? 'Повернуть вправо' : 'Rotate Right'}
                >
                  <RotateCw size={13} />
                </button>
                {onResetPreview && (
                  <button
                    type="button"
                    onClick={onResetPreview}
                    className="px-2 py-1 bg-[#0b0e15] hover:bg-[#1a2232] border border-white/15 text-[10px] text-[#cbd5e1] cursor-pointer"
                  >
                    {lang === 'ru' ? 'Сброс' : 'Reset'}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#9aa4b4] mr-1">{lang === 'ru' ? 'Редкость:' : 'Rarity:'}</span>
              {(['all', 'common', 'rare', 'epic', 'legendary', 'mythic'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  data-testid={`store-rarity-${tier}`}
                  onClick={() => setRarityFilter(tier)}
                  className={`px-2.5 py-1 border text-[11px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                    rarityFilter === tier
                      ? 'bg-[#1a2232] text-[#f7e1b5] border-[#d99b43]'
                      : 'bg-[#0b0e15] text-[#9aa4b4] border-white/10 hover:text-[#f3f0ea]'
                  }`}
                >
                  {tier === 'all' ? t.common.all : t.store.rarities[tier]}
                </button>
              ))}
            </div>

            {statusMessage && (
              <div className="text-xs font-semibold text-[#fde68a] bg-[#171d29] border border-[#d99b43]/40 px-3 py-1">
                {statusMessage}
              </div>
            )}
          </div>
        </div>

        {/* Item Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1 overflow-y-auto pr-1 ea-scroll">
          {visibleItems.length === 0 && (
            <div className="col-span-full py-12 text-center text-xs text-[#9aa4b4] border border-dashed border-white/10">
              {activeCategory === 'favorites'
                ? lang === 'ru'
                  ? 'Вы ещё не добавили предметы в избранное.'
                  : 'No favorite cosmetics saved yet. Click the heart on any item.'
                : lang === 'ru'
                  ? 'Предметы по выбранным фильтрам не найдены.'
                  : 'No items match the current filters.'}
            </div>
          )}
          {visibleItems.map((item) => {
            const rarityMeta = RARITY_CONFIG[item.rarity];
            const owned = isItemOwned(economy, item.id);
            const equipped = isItemEquipped(economy, item.id);
            const isFav = favorites.includes(item.id);

            return (
              <div
                key={item.id}
                data-testid={`store-item-${item.id}`}
                className="bg-[#0b0e15] border p-3.5 flex flex-col justify-between gap-3"
                style={{ borderColor: `${rarityMeta.borderHex}90` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className="font-semibold uppercase tracking-wider" style={{ color: rarityMeta.colorHex }}>
                      {t.store.rarities[item.rarity]}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#9aa4b4] uppercase">
                        {item.element === 'all' ? t.common.all : t.elements[item.element].name}
                      </span>
                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.id)}
                          aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
                          className={`cursor-pointer transition-colors ${isFav ? 'text-[#fb7185]' : 'text-[#475569] hover:text-[#fda4af]'}`}
                        >
                          <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="font-display text-sm font-bold text-[#f3f0ea]">{item.name}</div>
                  <p className="text-xs text-[#9aa4b4] leading-relaxed mt-1">{item.description}</p>
                </div>

                {/* Color Swatch + Actions */}
                <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {[
                        item.appearance.armorHex,
                        item.appearance.glowHex,
                        item.appearance.auraHex,
                        item.appearance.abilityTintHex,
                        item.appearance.arenaFlameHex,
                      ]
                        .filter(Boolean)
                        .slice(0, 3)
                        .map((hex, i) => (
                          <span
                            key={`${item.id}-sw-${i}`}
                            className="w-3.5 h-3.5 border border-white/25 inline-block"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                    </div>

                    <span className="font-mono-num text-xs font-bold text-[#fde68a]">
                      {owned ? t.common.owned : `${item.priceElm.toLocaleString()} ${CURRENCY_SHORT}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewItem(item)}
                      className="px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-medium text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap"
                    >
                      <Eye size={12} />
                      <span>{t.common.preview}</span>
                    </button>

                    {owned ? (
                      <button
                        type="button"
                        onClick={() => onEquipItem(item.id)}
                        disabled={equipped}
                        className={`flex-1 py-1.5 text-[11px] font-display font-bold tracking-wider border cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
                          equipped
                            ? 'bg-[#17261f] text-[#86efac] border-[#22c55e]/45 cursor-default'
                            : 'bg-[#1a2232] hover:bg-[#243046] text-[#f7e1b5] border-[#d99b43]/50'
                        }`}
                      >
                        {equipped && <Check size={12} />}
                        <span>{equipped ? t.common.equipped : t.common.equip}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`buy-item-${item.id}`}
                        onClick={() => setConfirmItem(item)}
                        className="flex-1 py-1.5 text-[11px] font-display font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
                      >
                        {t.common.buy}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#06090f]/85 pointer-events-auto">
          <div className="w-full max-w-md bg-[#0d1119] border border-[#d99b43]/50 p-6 flex flex-col gap-4">
            <h2 className="font-display text-lg font-bold text-[#f3f0ea]">{t.store.confirmPurchase}</h2>
            <div className="bg-[#090c12] border border-white/10 p-3.5">
              <div className="text-xs uppercase tracking-wider" style={{ color: RARITY_CONFIG[confirmItem.rarity].colorHex }}>
                {t.store.rarities[confirmItem.rarity]} · {t.store.categories[confirmItem.category]}
              </div>
              <div className="font-display text-base font-bold text-[#f3f0ea] mt-0.5">
                {confirmItem.name}
              </div>
              <p className="text-xs text-[#9aa4b4] mt-1">{confirmItem.description}</p>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#9aa4b4]">{lang === 'ru' ? 'Цена:' : 'Price:'}</span>
              <span className="font-mono-num font-bold text-[#fde68a]">
                {confirmItem.priceElm.toLocaleString()} {CURRENCY_SHORT}
              </span>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="px-4 py-2 text-xs font-medium text-[#cbd5e1] bg-[#161c28] border border-white/15 cursor-pointer whitespace-nowrap"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                data-testid="confirm-purchase-btn"
                onClick={handleConfirmPurchase}
                className="px-5 py-2 text-xs font-display font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
              >
                {t.common.buy}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simulated ELM Top-Up Modal */}
      {showTopUpModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#06090f]/88 pointer-events-auto">
          <div className="w-full max-w-2xl max-h-full overflow-y-auto ea-scroll bg-[#0d1119] border border-[#d99b43]/55 p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#f3f0ea]">
                  {t.store.topUpTitle}
                </h2>
                <p className="text-xs text-[#9aa4b4] mt-0.5">{t.store.topUpSubtitle}</p>
                <p className="text-xs text-[#fbbf24] mt-1">{t.store.simulatedNotice}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTopUpModal(false)}
                className="px-3 py-1.5 text-xs text-[#cbd5e1] bg-[#161c28] border border-white/15 cursor-pointer whitespace-nowrap"
              >
                {t.common.close}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CURRENCY_PACKAGES.map((pkg) => (
                <div
                  key={pkg.id}
                  data-testid={`topup-pkg-${pkg.id}`}
                  className="bg-[#090c12] border border-[#d99b43]/35 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-[#f3f0ea]">{pkg.label}</span>
                      {pkg.tag && (
                        <span className="text-[11px] font-semibold text-[#fbbf24] uppercase">
                          {pkg.tag}
                        </span>
                      )}
                    </div>
                    <div className="font-mono-num text-xl font-bold text-[#fde68a] mt-1">
                      +{(pkg.elmAmount + pkg.bonusElm).toLocaleString()} {CURRENCY_SHORT}
                    </div>
                    {pkg.bonusElm > 0 && (
                      <div className="text-[11px] text-[#86efac]">
                        {lang === 'ru'
                          ? `Включает бонус +${pkg.bonusElm.toLocaleString()} ELM`
                          : `Includes +${pkg.bonusElm.toLocaleString()} Bonus ELM`}
                      </div>
                    )}
                    <div className="text-[11px] text-[#9aa4b4] mt-1">{pkg.simulatedPriceLabel}</div>
                  </div>
                  <button
                    type="button"
                    data-testid={`claim-pkg-${pkg.id}`}
                    onClick={() => {
                      onPurchaseCurrency(pkg.id);
                      setStatusMessage(
                        lang === 'ru'
                          ? `Начислено +${(pkg.elmAmount + pkg.bonusElm).toLocaleString()} ELM (симуляция).`
                          : `Added +${(pkg.elmAmount + pkg.bonusElm).toLocaleString()} ELM (Simulated).`,
                      );
                      setShowTopUpModal(false);
                    }}
                    className="w-full py-2 font-display text-xs font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'ru' ? 'ПОПОЛНИТЬ (СИМУЛЯЦИЯ)' : 'SIMULATE TOP-UP'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

