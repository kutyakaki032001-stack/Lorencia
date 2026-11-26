import React, { useState } from 'react';
import { Coins } from 'lucide-react';
import { ITEMS, SHOP_LAYOUTS } from '../game/catalog';
import { SHOP_GRID_COLS, SHOP_GRID_ROWS } from '../game/grid';
import { checkItemRequirements, getItemSellPrice } from '../game/rules';
import { HeldCursorItem, PlayerState, VendorId } from '../game/types';
import { DraggableWindow } from './DraggableWindow';
import { HoveredTooltipPayload } from './InventoryModal';
import { ItemGridIcon } from './ItemGridIcon';

interface ShopModalProps {
  vendor: VendorId;
  player: PlayerState;
  heldItem: HeldCursorItem | null;
  onClearHeld: () => void;
  onBuy: (itemId: string) => { ok: boolean; reason?: string };
  onSell: (uid: string) => void;
  onHoverItem: (payload: HoveredTooltipPayload | null) => void;
  onClose: () => void;
  zIndex?: number;
  onFocus?: () => void;
}

const SHOP_CELL_PX = 24;

const VENDOR_META: Record<VendorId, { title: string; subtitle: string }> = {
  barmaid: {
    title: 'Tavern Barmaid — Apothecary',
    subtitle: '"Welcome, traveler, stay a while and rest."',
  },
  blacksmith: {
    title: 'Blacksmith Forge — Arms & Armor',
    subtitle: '"Steel holds the line when bone blades strike."',
  },
  dervin: {
    title: 'Dervin, the Mage — Arcane Goods',
    subtitle: '"Wisdom outlasts raw iron. Study well, traveler."',
  },
};

export const ShopModal: React.FC<ShopModalProps> = ({
  vendor,
  player,
  heldItem,
  onClearHeld,
  onBuy,
  onSell,
  onHoverItem,
  onClose,
  zIndex,
  onFocus,
}) => {
  const placements = SHOP_LAYOUTS[vendor];
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const meta = VENDOR_META[vendor];
  const selectedPlacement = selectedKey
    ? placements.find((p, idx) => `${vendor}_${idx}_${p.itemId}` === selectedKey) ?? null
    : null;
  const selectedDef = selectedPlacement ? ITEMS[selectedPlacement.itemId] : null;

  const handleBuy = (itemId: string) => {
    const res = onBuy(itemId);
    const name = ITEMS[itemId]?.name ?? 'item';
    if (res.ok) {
      setFeedback(`Purchased ${name}.`);
    } else {
      setFeedback(res.reason ?? 'Cannot purchase.');
    }
  };

  const handleSellHeld = () => {
    if (!heldItem || heldItem.source !== 'grid' || !heldItem.uid) return;
    const def = ITEMS[heldItem.itemId];
    const price = getItemSellPrice(heldItem.itemId, heldItem.upgradeLevel);
    onSell(heldItem.uid);
    onClearHeld();
    setFeedback(
      def ? `Sold ${def.name} for ${price} Gold.` : 'Sold item.'
    );
  };

  const selectedReq = selectedDef
    ? checkItemRequirements(player.attributes, selectedDef)
    : null;

  return (
    <DraggableWindow
      title={meta.title}
      subtitle={meta.subtitle}
      onClose={() => {
        onHoverItem(null);
        onClose();
      }}
      widthClass="w-[min(95vw,560px)]"
      initialOffset={{ x: -160, y: -25 }}
      headerExtra={
        <div className="flex items-center gap-1.5 font-mono-num text-xs font-bold text-[#facc15]">
          <Coins className="w-3.5 h-3.5" />
          <span>{player.gold}</span>
        </div>
      }
      ariaLabel={meta.title}
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-3.5 space-y-2.5">
        {feedback && (
          <div className="px-2.5 py-1 rounded border border-[#c89d54]/50 bg-[#181b26] text-[11px] text-[#fde68a]">
            {feedback}
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3.5 items-start">
          {/* Uniform 8x15 Shop Grid across all vendors */}
          <div className="shrink-0 mx-auto md:mx-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8] mb-1">
              {heldItem?.source === 'grid'
                ? 'Click Grid to Sell Held Item'
                : 'Merchant Stock (8×15 Grid)'}
            </div>
            <div
              className="relative rounded border border-[#3a4052] bg-[#0b0d14] select-none"
              style={{
                width: `${SHOP_GRID_COLS * SHOP_CELL_PX}px`,
                height: `${SHOP_GRID_ROWS * SHOP_CELL_PX}px`,
              }}
              aria-label="8 by 15 Shop Grid"
            >
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${SHOP_GRID_COLS}, ${SHOP_CELL_PX}px)`,
                  gridTemplateRows: `repeat(${SHOP_GRID_ROWS}, ${SHOP_CELL_PX}px)`,
                }}
              >
                {Array.from({ length: SHOP_GRID_COLS * SHOP_GRID_ROWS }).map(
                  (_, idx) => (
                    <div
                      key={idx}
                      className="border border-[#1d2230]/80"
                      style={{
                        width: `${SHOP_CELL_PX}px`,
                        height: `${SHOP_CELL_PX}px`,
                      }}
                    />
                  )
                )}
              </div>

              {placements.map((p, idx) => {
                const def = ITEMS[p.itemId];
                if (!def) return null;
                const key = `${vendor}_${idx}_${p.itemId}`;
                const isSelected = selectedKey === key;
                const isHovered = hoveredKey === key;
                const affordable = player.gold >= def.price;

                return (
                  <button
                    key={key}
                    type="button"
                    onMouseEnter={(e) => {
                      setHoveredKey(key);
                      setSelectedKey(key);
                      onHoverItem({
                        itemId: p.itemId,
                        upgradeLevel: 0,
                        x: e.clientX,
                        y: e.clientY,
                        hint: `${def.price} Gold · Double-click to buy`,
                      });
                    }}
                    onMouseMove={(e) => {
                      onHoverItem({
                        itemId: p.itemId,
                        upgradeLevel: 0,
                        x: e.clientX,
                        y: e.clientY,
                        hint: `${def.price} Gold · Double-click to buy`,
                      });
                    }}
                    onMouseLeave={() => {
                      setHoveredKey(null);
                      onHoverItem(null);
                    }}
                    onClick={() => setSelectedKey(key)}
                    onDoubleClick={() => handleBuy(p.itemId)}
                    aria-label={`${def.name} (${def.price} Gold)`}
                    className={`absolute p-0.5 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-[#facc15] bg-[#282012]/90'
                        : affordable
                          ? 'border-[#5a4e3c]/80 bg-[#161a26]/90 hover:border-[#e5ba6a]'
                          : 'border-[#33272a] bg-[#161218]/90 opacity-80 hover:border-[#94a3b8]'
                    }`}
                    style={{
                      left: `${p.gx * SHOP_CELL_PX + 1}px`,
                      top: `${p.gy * SHOP_CELL_PX + 1}px`,
                      width: `${def.gridW * SHOP_CELL_PX - 2}px`,
                      height: `${def.gridH * SHOP_CELL_PX - 2}px`,
                    }}
                  >
                    <ItemGridIcon
                      itemId={p.itemId}
                      alt={def.name}
                      isHovered={isHovered}
                    />
                  </button>
                );
              })}

              {/* One-click Sell drop overlay when holding a bag item */}
              {heldItem?.source === 'grid' && (
                <button
                  type="button"
                  onClick={handleSellHeld}
                  aria-label="Drop held item here to sell"
                  className="absolute inset-0 z-10 rounded border-2 border-dashed border-[#facc15] bg-[#2a2110]/70 flex items-center justify-center text-xs font-bold text-[#fef08a] cursor-pointer"
                >
                  Click to Sell (+
                  {getItemSellPrice(heldItem.itemId, heldItem.upgradeLevel)}{' '}
                  Gold)
                </button>
              )}
            </div>
          </div>

          {/* Right Pane: Selected Item Buy + Sell Bag Items */}
          <div className="flex-1 w-full flex flex-col gap-2.5 min-w-0">
            {selectedDef ? (
              <div className="p-3 rounded border border-[#2c3242] bg-[#141722] space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-12 h-12 rounded border border-[#3a4052] bg-[#0b0d14] p-1 shrink-0">
                    <ItemGridIcon
                      itemId={selectedDef.id}
                      alt={selectedDef.name}
                      isHovered
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#f3ead8] truncate">
                      {selectedDef.name}
                    </h3>
                    <div className="flex items-center gap-2 text-xs font-mono-num mt-0.5">
                      <span className="text-[#facc15] font-bold">
                        {selectedDef.price} Gold
                      </span>
                      <span className="text-[#94a3b8]">·</span>
                      <span className="text-[#93c5fd]">
                        {selectedDef.allowedClass === 'both'
                          ? 'All Classes'
                          : selectedDef.allowedClass === 'knight'
                            ? 'Knight'
                            : 'Wizard'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Stat Tags */}
                <div className="text-[11px] font-mono-num text-[#bfdbfe] space-y-0.5">
                  {selectedDef.minDmg !== undefined && (
                    <div>
                      Damage: {selectedDef.minDmg}–{selectedDef.maxDmg}
                      {selectedDef.attackRate
                        ? ` · Atk Rate +${selectedDef.attackRate}`
                        : ''}
                      {selectedDef.withering ? ' · Withering DoT' : ''}
                    </div>
                  )}
                  {selectedDef.defense !== undefined && (
                    <div>
                      Defense: +{selectedDef.defense}
                      {selectedDef.defenseRate
                        ? ` · Def Rate +${selectedDef.defenseRate}`
                        : ''}
                    </div>
                  )}
                  {selectedDef.meleeDefense !== undefined && (
                    <div>vs Swords/Melee: +{selectedDef.meleeDefense} DEF</div>
                  )}
                  {selectedDef.rangedDefense !== undefined && (
                    <div>vs Arrows: +{selectedDef.rangedDefense} DEF</div>
                  )}
                  {selectedDef.reflectPercent !== undefined && (
                    <div>Reflects {selectedDef.reflectPercent}% Damage</div>
                  )}
                  {selectedDef.bonusAtk !== undefined && (
                    <div>Bonus Damage: +{selectedDef.bonusAtk}</div>
                  )}
                  {selectedDef.bonusMaxMp !== undefined && (
                    <div>Max MP: +{selectedDef.bonusMaxMp}</div>
                  )}
                  {selectedDef.bonusMaxHp !== undefined && (
                    <div>Max HP: +{selectedDef.bonusMaxHp}</div>
                  )}
                  {selectedReq && !selectedReq.ok && (
                    <div className="text-[#f87171] font-semibold">
                      {selectedReq.reason}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-[#b5ada0] leading-snug">
                  {selectedDef.description}
                </p>

                <button
                  type="button"
                  disabled={player.gold < selectedDef.price}
                  onClick={() => handleBuy(selectedDef.id)}
                  className={`w-full py-1.5 text-xs font-semibold rounded border ${
                    player.gold >= selectedDef.price
                      ? 'bg-[#c89d54] text-[#110e0a] border-[#f5d592] hover:bg-[#dcb167] cursor-pointer'
                      : 'bg-[#1c1f29] text-[#646978] border-[#2b3040] cursor-not-allowed'
                  }`}
                >
                  {player.gold >= selectedDef.price
                    ? `Buy ${selectedDef.name} (${selectedDef.price} Gold)`
                    : `Need ${selectedDef.price} Gold`}
                </button>
              </div>
            ) : (
              <div className="p-3 rounded border border-[#2c3242] bg-[#141722] text-xs text-[#94a3b8]">
                Hover or click any item in the merchant&apos;s stock to inspect its stats and purchase it. Double-click to buy immediately.
              </div>
            )}

            {/* Sell from Bag */}
            <div className="p-2.5 rounded border border-[#282d3b] bg-[#12151e]">
              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-[#b5ada0] mb-1.5">
                Sell from Bag ({player.inventory.length})
              </h4>
              {player.inventory.length === 0 ? (
                <div className="text-xs text-[#64748b]">
                  No items in your bag to sell.
                </div>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                  {player.inventory.map((entry) => {
                    const def = ITEMS[entry.itemId];
                    if (!def) return null;
                    const upg = entry.upgradeLevel ?? 0;
                    const sellGold = getItemSellPrice(entry.itemId, upg);
                    return (
                      <div
                        key={entry.uid}
                        onMouseEnter={(e) =>
                          onHoverItem({
                            itemId: entry.itemId,
                            upgradeLevel: upg,
                            x: e.clientX,
                            y: e.clientY,
                            hint: `Sell value: ${sellGold} Gold`,
                          })
                        }
                        onMouseLeave={() => onHoverItem(null)}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[#252a38] bg-[#161924]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 shrink-0">
                            <ItemGridIcon itemId={def.id} alt={def.name} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#ece6d9] truncate">
                              {def.name}
                              {upg > 0 ? ` +${upg}` : ''}
                              {entry.quantity > 1 ? ` ×${entry.quantity}` : ''}
                            </div>
                            <div className="text-[10px] font-mono-num text-[#facc15]">
                              +{sellGold} Gold
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSell(entry.uid);
                            setFeedback(
                              `Sold ${def.name} for ${sellGold} Gold.`
                            );
                          }}
                          className="px-2 py-0.5 text-[11px] font-semibold rounded border border-[#a8844a]/50 text-[#f3ead8] hover:bg-[#c89d54]/20 cursor-pointer shrink-0"
                        >
                          Sell
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DraggableWindow>
  );
};
