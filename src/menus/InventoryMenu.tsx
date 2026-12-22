import { useMemo, useState } from 'react';
import { ArrowDownUp, Check, Eye, Package } from 'lucide-react';
import type { CosmeticItem, EconomyState, ElementId } from '../core/types';
import { RARITY_CONFIG } from '../store/StoreCatalog';
import { filterAndSortOwnedItems, isItemEquipped } from '../store/EconomyStore';
import { useI18n } from '../i18n/i18n';

interface InventoryMenuProps {
  economy: EconomyState;
  onEquipItem: (itemId: string) => void;
  onUnequipItem: (itemId: string) => void;
  onPreviewItem: (item: CosmeticItem) => void;
  onOpenStore: () => void;
  onBack: () => void;
}

export function InventoryMenu({
  economy,
  onEquipItem,
  onUnequipItem,
  onPreviewItem,
  onOpenStore,
  onBack,
}: InventoryMenuProps) {
  const { t } = useI18n();
  const [elementFilter, setElementFilter] = useState<ElementId | 'all'>('all');
  const [raritySort, setRaritySort] = useState<'desc' | 'asc'>('desc');

  const items = useMemo(
    () => filterAndSortOwnedItems(economy, elementFilter, raritySort),
    [economy, elementFilter, raritySort],
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-stretch justify-start p-3 sm:p-4 md:p-8 pointer-events-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        background:
          'linear-gradient(90deg, rgba(8,11,17,0.95) 0%, rgba(8,11,17,0.89) 56%, rgba(8,11,17,0.16) 100%)',
      }}
    >
      <div className="w-full max-w-3xl bg-[#0d1119]/95 border border-[#d99b43]/40 p-4 sm:p-5 md:p-7 flex flex-col gap-3 sm:gap-4 max-h-full overflow-y-auto ea-scroll pointer-events-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h1 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-wider text-[#f3f0ea] flex items-center gap-2.5">
              <Package size={22} className="text-[#d99b43]" />
              <span>{t.store.inventoryTitle}</span>
            </h1>
            <p className="text-xs text-[#9aa4b4] mt-0.5">{t.store.inventorySubtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenStore}
              className="px-3.5 py-1.5 text-xs font-display font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
            >
              {t.store.visitStore}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-1.5 text-xs font-medium text-[#d4d9e3] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap"
            >
              {t.common.back}
            </button>
          </div>
        </div>

        {/* Filter by Element & Sort by Rarity */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[#9aa4b4] mr-1">{t.store.elementFilter}</span>
            {(['all', 'fire', 'water', 'earth', 'air'] as const).map((el) => (
              <button
                key={el}
                type="button"
                data-testid={`inv-filter-${el}`}
                onClick={() => setElementFilter(el)}
                className={`px-2.5 py-1 border uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                  elementFilter === el
                    ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]/70 font-bold'
                    : 'bg-[#0b0e15] text-[#cbd5e1] border-white/12'
                }`}
              >
                {el === 'all' ? t.common.all : t.elements[el].name}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="inv-sort-rarity"
            onClick={() => setRaritySort((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="px-3 py-1 flex items-center gap-1.5 bg-[#161c28] hover:bg-[#1f2838] border border-white/15 text-xs text-[#f3f0ea] cursor-pointer whitespace-nowrap"
          >
            <ArrowDownUp size={13} />
            <span>{raritySort === 'desc' ? t.store.raritySortHigh : t.store.raritySortLow}</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 bg-[#0b0e15] border border-white/10 p-6 gap-3">
            <p className="text-sm text-[#cbd5e1]">{t.store.emptyInventory}</p>
            <button
              type="button"
              onClick={onOpenStore}
              className="px-5 py-2 font-display text-xs font-bold tracking-wider text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer whitespace-nowrap"
            >
              {t.store.visitStore}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 overflow-y-auto pr-1 ea-scroll">
            {items.map((item) => {
              const rarity = RARITY_CONFIG[item.rarity];
              const equipped = isItemEquipped(economy, item.id);
              return (
                <div
                  key={item.id}
                  data-testid={`inv-item-${item.id}`}
                  className="bg-[#0b0e15] border p-3.5 flex flex-col justify-between gap-3"
                  style={{ borderColor: equipped ? '#22c55e' : `${rarity.borderHex}80` }}
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-semibold uppercase tracking-wider" style={{ color: rarity.colorHex }}>
                        {t.store.rarities[item.rarity]} · {t.store.categories[item.category]}
                      </span>
                      <span className="text-[#9aa4b4] uppercase">
                        {item.element === 'all' ? t.common.all : t.elements[item.element].name}
                      </span>
                    </div>
                    <div className="font-display text-sm font-bold text-[#f3f0ea]">{item.name}</div>
                    <p className="text-xs text-[#9aa4b4] mt-1">{item.description}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <button
                      type="button"
                      onClick={() => onPreviewItem(item)}
                      className="px-2.5 py-1.5 flex items-center gap-1 text-[11px] text-[#cbd5e1] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer whitespace-nowrap"
                    >
                      <Eye size={12} />
                      <span>{t.common.preview}</span>
                    </button>
                    {equipped ? (
                      <button
                        type="button"
                        data-testid={`unequip-${item.id}`}
                        onClick={() => onUnequipItem(item.id)}
                        className="flex-1 py-1.5 text-[11px] font-display font-bold tracking-wider bg-[#17261f] hover:bg-[#233a2f] text-[#86efac] border border-[#22c55e]/50 cursor-pointer whitespace-nowrap flex items-center justify-center gap-1"
                      >
                        <Check size={12} />
                        <span>{t.common.unequip}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`equip-${item.id}`}
                        onClick={() => onEquipItem(item.id)}
                        className="flex-1 py-1.5 text-[11px] font-display font-bold tracking-wider bg-[#d99b43] hover:bg-[#eab35e] text-[#0b0d12] cursor-pointer whitespace-nowrap"
                      >
                        {t.common.equip}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

