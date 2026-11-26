import React, { useState } from 'react';
import { Coins } from 'lucide-react';
import { ITEMS } from '../game/catalog';
import { PLAYER_GRID_COLS, PLAYER_GRID_ROWS } from '../game/grid';
import {
  EquipSlot,
  GridInventoryItem,
  HeldCursorItem,
  PlayerState,
} from '../game/types';
import { DraggableWindow } from './DraggableWindow';
import { ItemGridIcon } from './ItemGridIcon';

export interface HoveredTooltipPayload {
  itemId: string;
  upgradeLevel: number;
  x: number;
  y: number;
  hint?: string;
}

interface InventoryModalProps {
  player: PlayerState;
  heldItem: HeldCursorItem | null;
  onPickUpFromGrid: (entry: GridInventoryItem) => void;
  onPickUpFromEquip: (
    slot: EquipSlot,
    itemId: string,
    upgradeLevel: number
  ) => void;
  onClearHeld: () => void;
  onEquip: (uid: string, slot?: EquipSlot) => { ok: boolean; reason?: string };
  onUnequip: (
    slot: EquipSlot,
    gx?: number,
    gy?: number
  ) => { ok: boolean; reason?: string };
  onMoveGridItem: (uid: string, gx: number, gy: number) => boolean;
  onUsePotion: (itemId: string) => void;
  onLearnBook: (uid: string) => { ok: boolean; message: string };
  onOpenLuckBox: (uid: string) => { ok: boolean; message: string };
  onApplyJewelToBag: (
    jewelUid: string,
    targetUid: string
  ) => { ok: boolean; message: string };
  onApplyJewelToEquip: (
    jewelUid: string,
    slot: EquipSlot
  ) => { ok: boolean; message: string };
  onHoverItem: (payload: HoveredTooltipPayload | null) => void;
  onClose: () => void;
  zIndex?: number;
  onFocus?: () => void;
}

const CELL_PX = 35;

const UPGRADABLE_CATS = new Set([
  'weapon',
  'helm',
  'armor',
  'pants',
  'gloves',
  'ring',
  'pendant',
]);

function getItemBorderStyle(
  itemId: string,
  upgradeLevel: number,
  isSelected: boolean
): string {
  if (isSelected) return 'border-[#facc15] bg-[#262013]/90';
  const def = ITEMS[itemId];
  if (def?.rarity === 'jewel') {
    return 'border-[#f472b6]/80 bg-[#231320]/90 hover:border-[#fbcfe8]';
  }
  if (def?.category === 'luckbox') {
    return 'border-[#facc15]/85 bg-[#241c0d]/90 hover:border-[#fef08a]';
  }
  if (def?.rarity === 'rare') {
    return 'border-[#2dd4bf]/80 bg-[#102325]/90 hover:border-[#99f6e4]';
  }
  if (upgradeLevel >= 7) {
    return 'border-[#facc15]/85 bg-[#231d11]/90 hover:border-[#fef08a]';
  }
  if (upgradeLevel >= 1) {
    return 'border-[#60a5fa]/80 bg-[#141c2c]/90 hover:border-[#bfdbfe]';
  }
  return 'border-[#5a4e3c]/80 bg-[#161a26]/90 hover:border-[#e5ba6a]';
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  player,
  heldItem,
  onPickUpFromGrid,
  onPickUpFromEquip,
  onClearHeld,
  onEquip,
  onUnequip,
  onMoveGridItem,
  onUsePotion,
  onLearnBook,
  onOpenLuckBox,
  onApplyJewelToBag,
  onApplyJewelToEquip,
  onHoverItem,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  const equipSlotMeta: { slot: EquipSlot; label: string }[] = [
    { slot: 'helm', label: 'Helm' },
    { slot: 'armor', label: 'Armor' },
    { slot: 'pants', label: 'Pants' },
    { slot: 'gloves', label: 'Gloves' },
    { slot: 'weapon', label: 'Weapon' },
    { slot: 'ring1', label: 'Ring 1' },
    { slot: 'ring2', label: 'Ring 2' },
    { slot: 'pendant', label: 'Pendant' },
  ];

  const isHoldingJewel = Boolean(
    heldItem && ITEMS[heldItem.itemId]?.category === 'jewel'
  );

  const handleEquipSlotClick = (slot: EquipSlot) => {
    const itemId = player.equipment[slot];
    const upgradeLevel = player.equipmentUpgrades?.[slot] ?? 0;

    if (heldItem) {
      if (isHoldingJewel && heldItem.uid) {
        if (!itemId) {
          setFeedback({ text: 'No item equipped in this slot.', isError: true });
          return;
        }
        const res = onApplyJewelToEquip(heldItem.uid, slot);
        setFeedback({ text: res.message, isError: !res.ok });
        onClearHeld();
        return;
      }

      if (heldItem.source === 'grid' && heldItem.uid) {
        const res = onEquip(heldItem.uid, slot);
        if (res.ok) {
          setFeedback(null);
          onClearHeld();
        } else if (res.reason) {
          setFeedback({ text: res.reason, isError: true });
        }
        return;
      }

      if (heldItem.source === 'equip') {
        onClearHeld();
        return;
      }
    }

    if (!itemId) return;
    if (slot === 'weapon') {
      setFeedback({
        text: 'Pick up another weapon from the bag and click here to swap.',
      });
      return;
    }
    onHoverItem(null);
    onPickUpFromEquip(slot, itemId, upgradeLevel);
  };

  const handleEmptyCellClick = (gx: number, gy: number) => {
    if (!heldItem) return;
    if (heldItem.source === 'grid' && heldItem.uid) {
      const moved = onMoveGridItem(heldItem.uid, gx, gy);
      if (moved) {
        setFeedback(null);
        onClearHeld();
      } else {
        setFeedback({ text: 'Item does not fit there.', isError: true });
      }
    } else if (heldItem.source === 'equip' && heldItem.equipSlot) {
      const res = onUnequip(heldItem.equipSlot, gx, gy);
      if (res.ok) {
        setFeedback(null);
        onClearHeld();
      } else if (res.reason) {
        setFeedback({ text: res.reason, isError: true });
      }
    }
  };

  const handleGridItemClick = (
    e: React.MouseEvent,
    entry: GridInventoryItem
  ) => {
    e.stopPropagation();
    const targetDef = ITEMS[entry.itemId];
    if (!targetDef) return;

    if (!heldItem) {
      onHoverItem(null);
      onPickUpFromGrid(entry);
      return;
    }

    // Clicking the same item puts it back down
    if (heldItem.source === 'grid' && heldItem.uid === entry.uid) {
      onClearHeld();
      return;
    }

    // Applying a held Jewel onto an upgradable item
    if (isHoldingJewel && heldItem.uid) {
      if (!UPGRADABLE_CATS.has(targetDef.category)) {
        setFeedback({
          text: 'Jewels only upgrade weapons, armor, or jewelry.',
          isError: true,
        });
        return;
      }
      const res = onApplyJewelToBag(heldItem.uid, entry.uid);
      setFeedback({ text: res.message, isError: !res.ok });
      onClearHeld();
      return;
    }

    setFeedback({ text: 'Click an empty cell to place item.', isError: true });
  };

  const handleGridItemRightClick = (
    e: React.MouseEvent,
    entry: GridInventoryItem
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (heldItem) {
      onClearHeld();
      return;
    }
    const def = ITEMS[entry.itemId];
    if (!def) return;

    if (def.category === 'potion') {
      onUsePotion(def.id);
      setFeedback({ text: `Used ${def.name}.` });
    } else if (def.category === 'spellbook') {
      const res = onLearnBook(entry.uid);
      setFeedback({ text: res.message, isError: !res.ok });
    } else if (def.category === 'luckbox') {
      const res = onOpenLuckBox(entry.uid);
      setFeedback({ text: res.message, isError: !res.ok });
    } else if (UPGRADABLE_CATS.has(def.category)) {
      const res = onEquip(entry.uid);
      if (!res.ok && res.reason) {
        setFeedback({ text: res.reason, isError: true });
      } else {
        setFeedback(null);
      }
    } else if (def.category === 'jewel') {
      onPickUpFromGrid(entry);
      setFeedback({ text: `Click any gear item to apply ${def.name}.` });
    }
  };

  return (
    <DraggableWindow
      title="Inventory [V]"
      subtitle="Click to pick up · Click to place · Right-click to use/equip"
      onClose={() => {
        onHoverItem(null);
        onClose();
      }}
      widthClass="w-[min(94vw,320px)]"
      initialOffset={{ x: 245, y: -25 }}
      ariaLabel="Player Inventory"
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-3 space-y-2.5">
        {feedback && (
          <div
            className={`px-2.5 py-1 rounded border text-[11px] leading-snug ${
              feedback.isError
                ? 'border-[#dc2626]/60 bg-[#2a1215] text-[#fca5a5]'
                : 'border-[#c89d54]/55 bg-[#191d29] text-[#fde68a]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Top Mu-Online Equipment Slots */}
        <div className="p-2 rounded border border-[#2b3040] bg-[#12151f]">
          <div className="grid grid-cols-4 gap-1.5">
            {equipSlotMeta.map(({ slot, label }) => {
              const itemId = player.equipment[slot];
              const def = itemId ? ITEMS[itemId] : null;
              const upgradeLevel = player.equipmentUpgrades?.[slot] ?? 0;
              const hoverId = `eq_${slot}`;
              const isHeldSource =
                heldItem?.source === 'equip' && heldItem.equipSlot === slot;

              const hint = def
                ? isHoldingJewel
                  ? 'Click to upgrade equipped item'
                  : slot === 'weapon'
                    ? 'Click while holding another weapon to swap'
                    : 'Click to pick up'
                : undefined;

              return (
                <div key={slot} className="flex flex-col items-center gap-0.5">
                  <button
                    type="button"
                    onMouseEnter={(e) => {
                      setHoveredKey(hoverId);
                      if (itemId) {
                        onHoverItem({
                          itemId,
                          upgradeLevel,
                          x: e.clientX,
                          y: e.clientY,
                          hint,
                        });
                      }
                    }}
                    onMouseMove={(e) => {
                      if (itemId) {
                        onHoverItem({
                          itemId,
                          upgradeLevel,
                          x: e.clientX,
                          y: e.clientY,
                          hint,
                        });
                      }
                    }}
                    onMouseLeave={() => {
                      setHoveredKey(null);
                      onHoverItem(null);
                    }}
                    onClick={() => handleEquipSlotClick(slot)}
                    aria-label={def ? `${label}: ${def.name}` : `Empty ${label} Slot`}
                    className={`relative w-12 h-11 rounded border flex items-center justify-center p-1 cursor-pointer transition-colors ${
                      def
                        ? getItemBorderStyle(itemId!, upgradeLevel, false)
                        : heldItem && heldItem.source === 'grid'
                          ? 'border-[#c89d54]/55 bg-[#141723] hover:border-[#facc15]'
                          : 'border-[#2b3142] bg-[#0e1018]'
                    } ${isHeldSource ? 'opacity-35' : ''}`}
                  >
                    {itemId ? (
                      <>
                        <ItemGridIcon
                          itemId={itemId}
                          alt={def?.name ?? label}
                          isHovered={hoveredKey === hoverId}
                        />
                        {upgradeLevel > 0 && (
                          <span className="absolute top-0 right-0.5 text-[9px] font-mono-num font-bold text-[#facc15] drop-shadow">
                            +{upgradeLevel}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-[9px] text-[#4b5563]">
                        {label}
                      </span>
                    )}
                  </button>
                  <span className="text-[9px] text-[#94a3b8] leading-none">
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 8x8 Mu-Online Grid Inventory (Compact, No Side Panel) */}
        <div className="flex justify-center">
          <div
            className="relative rounded border border-[#3a4052] bg-[#0b0d14] select-none"
            style={{
              width: `${PLAYER_GRID_COLS * CELL_PX}px`,
              height: `${PLAYER_GRID_ROWS * CELL_PX}px`,
            }}
            aria-label="8 by 8 Inventory Grid"
          >
            {/* Background 8x8 Cells */}
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${PLAYER_GRID_COLS}, ${CELL_PX}px)`,
                gridTemplateRows: `repeat(${PLAYER_GRID_ROWS}, ${CELL_PX}px)`,
              }}
            >
              {Array.from({
                length: PLAYER_GRID_COLS * PLAYER_GRID_ROWS,
              }).map((_, idx) => {
                const gx = idx % PLAYER_GRID_COLS;
                const gy = Math.floor(idx / PLAYER_GRID_COLS);
                return (
                  <button
                    key={`${gx}_${gy}`}
                    type="button"
                    tabIndex={-1}
                    aria-label={`Bag cell ${gx + 1}, ${gy + 1}`}
                    onClick={() => handleEmptyCellClick(gx, gy)}
                    className={`border border-[#1f2432]/80 ${
                      heldItem
                        ? 'hover:bg-[#c89d54]/20 cursor-pointer'
                        : 'cursor-default'
                    }`}
                    style={{ width: `${CELL_PX}px`, height: `${CELL_PX}px` }}
                  />
                );
              })}
            </div>

            {/* Placed Items */}
            {player.inventory.map((entry) => {
              const def = ITEMS[entry.itemId];
              if (!def) return null;
              const upgradeLevel = entry.upgradeLevel ?? 0;
              const isHovered = hoveredKey === entry.uid;
              const isHeldSource =
                heldItem?.source === 'grid' && heldItem.uid === entry.uid;

              const hint = isHoldingJewel
                ? UPGRADABLE_CATS.has(def.category)
                  ? 'Click to apply Jewel upgrade'
                  : undefined
                : def.category === 'jewel'
                  ? 'Click to pick up · Click onto gear to upgrade'
                  : def.category === 'potion'
                    ? 'Click to pick up · Right-click to drink'
                    : def.category === 'spellbook'
                      ? 'Right-click to learn skill'
                      : def.category === 'luckbox'
                        ? 'Right-click to open Box of Luck'
                        : 'Click to pick up · Right-click to equip';

              return (
                <button
                  key={entry.uid}
                  type="button"
                  onMouseEnter={(e) => {
                    setHoveredKey(entry.uid);
                    onHoverItem({
                      itemId: entry.itemId,
                      upgradeLevel,
                      x: e.clientX,
                      y: e.clientY,
                      hint,
                    });
                  }}
                  onMouseMove={(e) => {
                    onHoverItem({
                      itemId: entry.itemId,
                      upgradeLevel,
                      x: e.clientX,
                      y: e.clientY,
                      hint,
                    });
                  }}
                  onMouseLeave={() => {
                    setHoveredKey(null);
                    onHoverItem(null);
                  }}
                  onClick={(e) => handleGridItemClick(e, entry)}
                  onContextMenu={(e) => handleGridItemRightClick(e, entry)}
                  aria-label={`${def.name}${upgradeLevel > 0 ? ` +${upgradeLevel}` : ''}`}
                  className={`absolute p-1 rounded border cursor-pointer flex items-center justify-center transition-colors ${getItemBorderStyle(
                    entry.itemId,
                    upgradeLevel,
                    false
                  )} ${isHeldSource ? 'opacity-35' : ''}`}
                  style={{
                    left: `${entry.gx * CELL_PX + 1}px`,
                    top: `${entry.gy * CELL_PX + 1}px`,
                    width: `${def.gridW * CELL_PX - 2}px`,
                    height: `${def.gridH * CELL_PX - 2}px`,
                  }}
                >
                  <ItemGridIcon
                    itemId={entry.itemId}
                    alt={def.name}
                    isHovered={isHovered}
                  />
                  {upgradeLevel > 0 && (
                    <span className="absolute top-0 right-1 text-[9px] font-mono-num font-bold text-[#facc15] drop-shadow">
                      +{upgradeLevel}
                    </span>
                  )}
                  {entry.quantity > 1 && (
                    <span className="absolute bottom-0 right-1 text-[10px] font-mono-num font-bold text-[#facc15] drop-shadow">
                      {entry.quantity}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Mu-Online Gold Indicator */}
        <div
          className="flex items-center justify-between px-3 py-1.5 rounded border border-[#a8844a]/45 bg-[#161822]"
          aria-label="Inventory Gold Indicator"
        >
          <span className="text-[11px] uppercase tracking-wider text-[#b5ada0]">
            Gold
          </span>
          <div className="flex items-center gap-1.5 font-mono-num text-sm font-bold text-[#facc15]">
            <Coins className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{player.gold}</span>
          </div>
        </div>
      </div>
    </DraggableWindow>
  );
};
