import React, { useState } from 'react';
import {
  Backpack,
  Eye,
  Map as MapIcon,
  Pause,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ITEMS, SKILLS } from '../game/catalog';
import { countItemInInventory } from '../game/rules';
import {
  FloatingDamageLabel,
  HeldCursorItem,
  HudSnapshot,
  NpcBubbleState,
} from '../game/types';
import { ItemGridIcon } from './ItemGridIcon';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  floatingDamages: FloatingDamageLabel[];
  npcBubble: NpcBubbleState;
  openWindows: string[];
  heldItem: HeldCursorItem | null;
  onClearHeld: () => void;
  onOpenCharacter: () => void;
  onOpenInventory: () => void;
  onOpenSkills: () => void;
  onOpenMap: () => void;
  onToggleCameraMode: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onInteract: () => void;
  onUsePotionSlot: (slot: 'q' | 'e' | 'r' | 'g') => void;
  onAssignCustomPotion: (itemId: string, slot: 'r' | 'g') => void;
  onSelectSkillSlot: (slotIndex: number) => void;
  onCastSkillSlot: (slotIndex: number) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  floatingDamages,
  npcBubble,
  openWindows,
  heldItem,
  onClearHeld,
  onOpenCharacter,
  onOpenInventory,
  onOpenSkills,
  onOpenMap,
  onToggleCameraMode,
  onToggleMute,
  onPause,
  onInteract,
  onUsePotionSlot,
  onAssignCustomPotion,
  onSelectSkillSlot,
  onCastSkillSlot,
}) => {
  const {
    player,
    stats,
    buffs,
    skillCooldowns,
    prompt,
    targetMonster,
    bannerMessage,
    minimap,
  } = hud;
  const [dragOverSlot, setDragOverSlot] = useState<'r' | 'g' | null>(null);

  const hpPct = Math.max(0, Math.min(100, (player.hp / stats.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (player.mp / stats.maxMp) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / player.xpToNext) * 100));

  const weaponName = ITEMS[player.equipment.weapon]?.name ?? 'Weapon';
  const weaponPlus = player.equipmentUpgrades?.weapon ?? 0;

  const potionSlots: {
    slot: 'q' | 'e' | 'r' | 'g';
    keyLabel: string;
    title: string;
    droppable: boolean;
  }[] = [
    { slot: 'q', keyLabel: 'Q', title: 'Health Potion [Q]', droppable: false },
    { slot: 'e', keyLabel: 'E', title: 'Mana Potion [E]', droppable: false },
    { slot: 'r', keyLabel: 'R', title: 'Quick Potion [R]', droppable: true },
    {
      slot: 'g',
      keyLabel: 'G',
      title: 'Custom Potion [G] — Click with potion to bind',
      droppable: true,
    },
  ];

  const handleDropOnPotionSlot = (
    e: React.DragEvent,
    slot: 'r' | 'g'
  ) => {
    e.preventDefault();
    setDragOverSlot(null);
    const raw = e.dataTransfer.getData('application/json');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { itemId?: string };
      if (parsed.itemId && ITEMS[parsed.itemId]?.category === 'potion') {
        onAssignCustomPotion(parsed.itemId, slot);
      }
    } catch {
      // ignore invalid drop payload
    }
  };

  const navBtnClass = (isActive: boolean) =>
    `flex items-center gap-1.5 px-2.5 py-2 rounded border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
      isActive
        ? 'border-[#facc15] text-[#fef08a]'
        : 'border-[#a8844a]/50 text-[#ece6d9] hover:border-[#e5ba6a]'
    }`;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Critical Low-HP Peripheral Vignette */}
      {hpPct <= 28 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(185, 28, 28, 0.55)',
          }}
        />
      )}

      {/* Barmaid Floating Speech Bubble */}
      {npcBubble.visible && (
        <div
          className="fixed -translate-x-1/2 -translate-y-full px-3.5 py-2 rounded border border-[#c89d54]/60 text-xs md:text-sm text-[#f7f1e3] shadow-lg max-w-[260px] text-center"
          style={{
            left: `${npcBubble.x}px`,
            top: `${npcBubble.y - 10}px`,
            backgroundColor: 'rgba(15, 19, 30, 0.92)',
          }}
        >
          <div className="text-[10px] uppercase tracking-wider text-[#60a5fa] font-semibold mb-0.5">
            Barmaid
          </div>
          <div>{npcBubble.text}</div>
        </div>
      )}

      {/* Floating Damage Numbers */}
      {floatingDamages.map((d) => (
        <div
          key={d.id}
          className="fixed -translate-x-1/2 -translate-y-1/2 font-mono-num font-bold text-base md:text-lg pointer-events-none"
          style={{
            left: `${d.x}px`,
            top: `${d.y}px`,
            color: d.color,
            opacity: d.opacity,
            textShadow: '0 2px 4px rgba(0,0,0,0.95)',
          }}
        >
          {d.text}
        </div>
      ))}

      {/* Top-Left Zone & Character Summary */}
      <div
        className="fixed top-4 left-4 px-4 py-2.5 rounded border border-[#a8844a]/45"
        style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
      >
        <div className="font-display text-sm md:text-base font-bold text-[#f3ead8] tracking-wide">
          {hud.currentMap === 'town'
            ? minimap.playerZ > 27
              ? 'Lorencia Forest'
              : 'The Town of Lorencia'
            : 'The Boneyard Dungeon'}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#b8b0a0] mt-0.5 font-mono-num">
          <span className="text-[#f3ead8] font-semibold">{player.name}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#e5ba6a] font-semibold">
            Lv {player.level}{' '}
            {player.playerClass === 'knight' ? 'Knight' : 'Wizard'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#facc15] font-semibold">
            {player.gold} Gold
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {weaponName}
            {weaponPlus > 0 ? ` +${weaponPlus}` : ''} ({stats.minAtk}-
            {stats.maxAtk} ATK)
          </span>
          <span aria-hidden="true">·</span>
          <span>{stats.defense} DEF</span>
        </div>
      </div>

      {/* Top-Right Menu & Utility Controls */}
      <div className="fixed top-4 right-4 flex items-center gap-1.5 md:gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenCharacter();
          }}
          aria-label="Open Character Stats"
          className={navBtnClass(openWindows.includes('character'))}
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          <User className="w-3.5 h-3.5 text-[#e5ba6a]" />
          <span>Char [C]</span>
          {player.attributes.statPoints > 0 && (
            <span className="text-[#facc15] font-mono-num font-bold">
              +{player.attributes.statPoints}
            </span>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenInventory();
          }}
          aria-label="Open Inventory"
          className={navBtnClass(openWindows.includes('inventory'))}
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          <Backpack className="w-3.5 h-3.5 text-[#e5ba6a]" />
          <span>Inv [V]</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSkills();
          }}
          aria-label="Open Skills Menu"
          className={navBtnClass(openWindows.includes('skills'))}
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#e5ba6a]" />
          <span>Skills [X]</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMap();
          }}
          aria-label="Open World Map"
          className={navBtnClass(openWindows.includes('map'))}
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          <MapIcon className="w-3.5 h-3.5 text-[#e5ba6a]" />
          <span>Map [M]</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCameraMode();
          }}
          aria-label="Toggle Camera View"
          className={navBtnClass(hud.options.cameraMode === 'iso')}
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          <Eye className="w-3.5 h-3.5 text-[#e5ba6a]" />
          <span>{hud.options.cameraMode === 'iso' ? 'Iso [K]' : 'FPS [K]'}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={hud.muted ? 'Unmute Sound' : 'Mute Sound'}
          className="p-2 rounded border border-[#a8844a]/50 text-[#ece6d9] hover:border-[#e5ba6a] cursor-pointer shrink-0"
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          {hud.muted ? (
            <VolumeX className="w-4 h-4 text-[#94a3b8]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#e5ba6a]" />
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          aria-label="Pause Game"
          className="p-2 rounded border border-[#a8844a]/50 text-[#ece6d9] hover:border-[#e5ba6a] cursor-pointer shrink-0"
          style={{ backgroundColor: 'rgba(11, 13, 19, 0.88)' }}
        >
          <Pause className="w-4 h-4 text-[#e5ba6a]" />
        </button>
      </div>

      {/* Minimap (Top-Right under menu bar) */}
      <Minimap minimap={minimap} />

      {/* Top-Center Target Enemy Health Bar */}
      {targetMonster && (
        <div
          className="fixed top-16 left-1/2 -translate-x-1/2 w-72 px-3.5 py-2 rounded border border-[#7f1d1d]/80"
          style={{ backgroundColor: 'rgba(14, 11, 13, 0.9)' }}
        >
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-[#fca5a5]">
              {targetMonster.name}
              {targetMonster.withered ? ' · Withering' : ''}
              {targetMonster.chilled ? ' · Chilled' : ''}
              {targetMonster.poisoned ? ' · Poisoned' : ''}
            </span>
            <span className="font-mono-num text-[#e2e8f0]">
              {targetMonster.hp}/{targetMonster.maxHp}
            </span>
          </div>
          <div className="w-full h-2 bg-[#1c1917] rounded overflow-hidden">
            <div
              className="h-full bg-[#dc2626] transition-all duration-100"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, (targetMonster.hp / targetMonster.maxHp) * 100)
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Event / Loot / Level-Up Banner */}
      {bannerMessage && (
        <div
          className="fixed top-28 left-1/2 -translate-x-1/2 px-5 py-2 rounded border border-[#c89d54]/70 text-sm font-medium text-[#fef3c7] shadow-lg"
          style={{ backgroundColor: 'rgba(15, 16, 22, 0.92)' }}
        >
          {bannerMessage}
        </div>
      )}

      {/* Center Reticle (First-Person only) */}
      {hud.options.cameraMode === 'fps' && (
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <circle
            cx="10"
            cy="10"
            r="2"
            fill="rgba(245, 224, 175, 0.9)"
            stroke="rgba(0, 0, 0, 0.85)"
            strokeWidth="1"
          />
          <line
            x1="10"
            y1="2"
            x2="10"
            y2="6"
            stroke="rgba(245, 224, 175, 0.6)"
            strokeWidth="1.2"
          />
          <line
            x1="10"
            y1="14"
            x2="10"
            y2="18"
            stroke="rgba(245, 224, 175, 0.6)"
            strokeWidth="1.2"
          />
          <line
            x1="2"
            y1="10"
            x2="6"
            y2="10"
            stroke="rgba(245, 224, 175, 0.6)"
            strokeWidth="1.2"
          />
          <line
            x1="14"
            y1="10"
            x2="18"
            y2="10"
            stroke="rgba(245, 224, 175, 0.6)"
            strokeWidth="1.2"
          />
        </svg>
      </div>
      )}

      {/* Contextual Interact Prompt */}
      {prompt && (
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onInteract();
          }}
          className="pointer-events-auto fixed left-1/2 top-[56%] -translate-x-1/2 px-4 py-2 rounded border border-[#c89d54]/70 text-center shadow-lg cursor-pointer"
          style={{ backgroundColor: 'rgba(13, 15, 22, 0.92)' }}
        >
          <div className="text-sm font-semibold text-[#f8e7c2]">
            {prompt.label}
          </div>
          {prompt.sublabel && (
            <div className="text-xs text-[#b2aba0]">{prompt.sublabel}</div>
          )}
        </button>
      )}

      {/* Bottom-Center Mu-Online Action Bar */}
      <div
        className="fixed bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 px-3.5 py-2.5 rounded border border-[#a8844a]/55 pointer-events-auto"
        style={{ backgroundColor: 'rgba(10, 12, 18, 0.92)' }}
      >
        {/* Active Buffs Strip */}
        {(buffs.atkRemaining > 0 || buffs.defRemaining > 0 || hud.isSitting) && (
          <div className="flex items-center gap-3 text-[11px] text-[#e5ba6a] font-mono-num">
            {hud.isSitting && <span>Resting · Regenerating HP &amp; MP</span>}
            {buffs.atkRemaining > 0 && (
              <span>
                +{buffs.atkBonus} ATK ({Math.ceil(buffs.atkRemaining)}s)
              </span>
            )}
            {buffs.defRemaining > 0 && (
              <span>
                +{buffs.defBonus} DEF ({Math.ceil(buffs.defRemaining)}s)
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          {/* LEFT: 4 Potion Hotkey Slots [Q] [E] [R] [G] */}
          <div
            className="flex items-center gap-1.5"
            aria-label="Potion Hotkey Slots"
          >
            {potionSlots.map(({ slot, keyLabel, title, droppable }) => {
              const boundItemId = player.potionHotkeys[slot];
              const count = boundItemId
                ? countItemInInventory(player.inventory, boundItemId)
                : 0;
              const isDropHighlight =
                dragOverSlot === slot ||
                (droppable &&
                  heldItem !== null &&
                  ITEMS[heldItem.itemId]?.category === 'potion');

              return (
                <button
                  key={slot}
                  type="button"
                  tabIndex={-1}
                  title={title}
                  aria-label={title}
                  data-potion-slot={slot}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (
                      droppable &&
                      (slot === 'r' || slot === 'g') &&
                      heldItem &&
                      ITEMS[heldItem.itemId]?.category === 'potion'
                    ) {
                      onAssignCustomPotion(heldItem.itemId, slot);
                      onClearHeld();
                      return;
                    }
                    onUsePotionSlot(slot);
                  }}
                  onDragOver={(e) => {
                    if (!droppable || (slot !== 'r' && slot !== 'g')) return;
                    e.preventDefault();
                    setDragOverSlot(slot);
                  }}
                  onDragLeave={() => {
                    if (dragOverSlot === slot) setDragOverSlot(null);
                  }}
                  onDrop={(e) => {
                    if (slot === 'r' || slot === 'g') {
                      handleDropOnPotionSlot(e, slot);
                    }
                  }}
                  className={`relative w-12 h-12 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                    isDropHighlight
                      ? 'border-[#facc15] bg-[#2a2312]'
                      : 'border-[#3a4052] bg-[#141722] hover:border-[#c89d54]'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[10px] font-mono-num font-bold text-[#e5ba6a]">
                    {keyLabel}
                  </span>
                  {boundItemId ? (
                    <>
                      <div className="w-8 h-8">
                        <ItemGridIcon
                          itemId={boundItemId}
                          alt={ITEMS[boundItemId]?.name ?? boundItemId}
                        />
                      </div>
                      <span className="absolute bottom-0 right-1 text-[10px] font-mono-num font-bold text-[#f3ead8] drop-shadow">
                        {count}
                      </span>
                    </>
                  ) : (
                    <span className="text-[9px] text-[#64748b] uppercase font-mono-num mt-2">
                      {slot === 'g' ? 'Set' : 'Empty'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* CENTER: Health Bar stacked directly on top of Mana Bar */}
          <div
            className="w-44 md:w-56 flex flex-col gap-1.5"
            aria-label="Vitality Bars"
          >
            {/* Health Bar (Top) */}
            <div>
              <div className="flex justify-between text-[11px] leading-none mb-0.5 font-mono-num">
                <span className="font-semibold text-[#f87171]">HP</span>
                <span className="text-[#f3ead8]">
                  {Math.round(player.hp)}/{stats.maxHp}
                </span>
              </div>
              <div className="h-3 bg-[#1e1215] rounded overflow-hidden border border-[#7f1d1d]/70">
                <div
                  className="h-full bg-[#dc2626] transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Mana Bar (Bottom) */}
            <div>
              <div className="flex justify-between text-[11px] leading-none mb-0.5 font-mono-num">
                <span className="font-semibold text-[#60a5fa]">MP</span>
                <span className="text-[#f3ead8]">
                  {Math.round(player.mp)}/{stats.maxMp}
                </span>
              </div>
              <div className="h-3 bg-[#0f172a] rounded overflow-hidden border border-[#1e3a8a]/70">
                <div
                  className="h-full bg-[#2563eb] transition-all duration-100"
                  style={{ width: `${mpPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* RIGHT: 4 Skill Slots [1] [2] [3] [4] — Press 1..4 to select, RMB to cast */}
          <div
            className="flex items-center gap-1.5"
            aria-label="Skill Hotkey Slots"
          >
            {[0, 1, 2, 3].map((slotIdx) => {
              const sid = player.skillSlots[slotIdx];
              const def = sid ? SKILLS[sid] : null;
              const cd = skillCooldowns[slotIdx] ?? 0;
              const isSelected = player.selectedSkillSlot === slotIdx;

              return (
                <button
                  key={slotIdx}
                  type="button"
                  tabIndex={-1}
                  title={
                    def
                      ? `${def.name} (${def.mpCost} MP) · Press ${slotIdx + 1} to select, Right-Click to cast`
                      : `Empty Skill Slot [${slotIdx + 1}] — Bind in Skills [X]`
                  }
                  aria-label={`Skill Slot ${slotIdx + 1}${isSelected ? ' (Selected)' : ''}`}
                  aria-pressed={isSelected}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectSkillSlot(slotIdx);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onSelectSkillSlot(slotIdx);
                    onCastSkillSlot(slotIdx);
                  }}
                  className={`relative w-12 h-12 rounded border flex flex-col items-center justify-center cursor-pointer overflow-hidden px-1 transition-colors ${
                    isSelected
                      ? 'border-[#facc15] bg-[#2a2212]'
                      : 'border-[#3a4052] bg-[#141722] hover:border-[#c89d54]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-1 text-[10px] font-mono-num font-bold ${
                      isSelected ? 'text-[#facc15]' : 'text-[#94a3b8]'
                    }`}
                  >
                    {slotIdx + 1}
                  </span>
                  {isSelected && def && (
                    <span className="absolute top-0.5 right-1 text-[8px] font-mono-num font-bold text-[#facc15]">
                      RMB
                    </span>
                  )}
                  {def ? (
                    <>
                      <Sparkles
                        className="w-4 h-4 mt-1.5"
                        style={{ color: def.color }}
                      />
                      <span className="text-[9px] font-semibold text-[#ece6d9] truncate max-w-full leading-tight">
                        {def.name.split(' ')[0]}
                      </span>
                    </>
                  ) : (
                    <span className="text-[9px] text-[#475569] font-mono-num mt-1">
                      --
                    </span>
                  )}
                  {cd > 0 && (
                    <div className="absolute inset-0 bg-[#080a10]/80 flex items-center justify-center text-xs font-mono-num font-bold text-[#fbbf24]">
                      {cd.toFixed(1)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Thin Gold XP Bar */}
        <div className="w-full flex items-center gap-2 text-[10px] font-mono-num text-[#b8b0a0]">
          <span>XP</span>
          <div className="flex-1 h-1.5 bg-[#1c1917] rounded overflow-hidden">
            <div
              className="h-full bg-[#d6a856] transition-all duration-150"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <span>
            {player.xp}/{player.xpToNext}
          </span>
        </div>
      </div>
    </div>
  );
};
