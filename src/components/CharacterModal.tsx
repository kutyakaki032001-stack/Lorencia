import React from 'react';
import { Plus } from 'lucide-react';
import { CharacterAttributes, ComputedStats, PlayerState } from '../game/types';
import { DraggableWindow } from './DraggableWindow';

interface CharacterModalProps {
  player: PlayerState;
  stats: ComputedStats;
  onAllocate: (
    stat: keyof Pick<CharacterAttributes, 'str' | 'agi' | 'vit' | 'ene'>
  ) => void;
  onClose: () => void;
  zIndex?: number;
  onFocus?: () => void;
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  player,
  stats,
  onAllocate,
  onClose,
  zIndex,
  onFocus,
}) => {
  const { attributes } = player;

  const statRows: {
    key: keyof Pick<CharacterAttributes, 'str' | 'agi' | 'vit' | 'ene'>;
    label: string;
    value: number;
    hint: string;
  }[] = [
    {
      key: 'str',
      label: 'Strength',
      value: attributes.str,
      hint:
        player.playerClass === 'knight'
          ? 'Weapon DMG & Heavy Gear Req'
          : 'Light Physical Req',
    },
    {
      key: 'agi',
      label: 'Agility',
      value: attributes.agi,
      hint: 'DEF, Atk/Def Rate & Speed',
    },
    {
      key: 'vit',
      label: 'Vitality',
      value: attributes.vit,
      hint: '+8 Max HP per point',
    },
    {
      key: 'ene',
      label: 'Energy',
      value: attributes.ene,
      hint:
        player.playerClass === 'wizard'
          ? 'Spell DMG, Max MP & Regen'
          : 'Max MP & Orb Skills',
    },
  ];

  return (
    <DraggableWindow
      title={`${player.name} — Character [C]`}
      subtitle={`${player.playerClass === 'knight' ? 'Dark Knight' : 'Soul Wizard'} · Lv ${player.level}`}
      onClose={onClose}
      widthClass="w-[min(92vw,308px)]"
      initialOffset={{ x: -310, y: -25 }}
      ariaLabel="Character Menu"
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-3 space-y-2.5">
        {/* Compact Level & Stat Points Banner */}
        <div className="grid grid-cols-3 gap-2 p-2 rounded border border-[#2c3242] bg-[#161924] font-mono-num text-center">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#94a3b8]">
              Level
            </div>
            <div className="text-sm font-bold text-[#f3ead8]">{player.level}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#94a3b8]">
              Points
            </div>
            <div className="text-sm font-bold text-[#facc15]">
              {attributes.statPoints}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#94a3b8]">
              XP
            </div>
            <div className="text-[11px] font-semibold text-[#cbd5e1] mt-0.5">
              {player.xp}/{player.xpToNext}
            </div>
          </div>
        </div>

        {/* STR / AGI / VIT / ENE Compact Rows */}
        <div className="space-y-1.5">
          {statRows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[#282d3b] bg-[#141721]"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f3ead8] leading-tight">
                  {row.label}
                </div>
                <div className="text-[10px] text-[#94a3b8] truncate">
                  {row.hint}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num text-sm font-bold text-[#e5ba6a] w-7 text-right">
                  {row.value}
                </span>
                <button
                  type="button"
                  disabled={attributes.statPoints <= 0}
                  onClick={() => onAllocate(row.key)}
                  aria-label={`Increase ${row.label}`}
                  className={`p-1 rounded border ${
                    attributes.statPoints > 0
                      ? 'bg-[#c89d54] text-[#110e0a] border-[#f5d592] hover:bg-[#dcb167] cursor-pointer'
                      : 'bg-[#1a1d28] text-[#475569] border-[#2a2f3d] cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Compact Combat Stats Summary */}
        <div className="p-2.5 rounded border border-[#282d3b] bg-[#12151e] grid grid-cols-2 gap-y-1 gap-x-3 text-[11px] font-mono-num">
          <div className="flex justify-between text-[#cbd5e1]">
            <span>ATK</span>
            <span className="text-[#fbbf24]">
              {stats.minAtk}–{stats.maxAtk}
            </span>
          </div>
          <div className="flex justify-between text-[#cbd5e1]">
            <span>Atk Rate</span>
            <span className="text-[#fde68a]">{stats.attackRate}</span>
          </div>
          <div className="flex justify-between text-[#cbd5e1]">
            <span>DEF</span>
            <span className="text-[#93c5fd]">{stats.defense}</span>
          </div>
          <div className="flex justify-between text-[#cbd5e1]">
            <span>Def Rate</span>
            <span className="text-[#bfdbfe]">{stats.defenseRate}</span>
          </div>
          <div className="flex justify-between text-[#cbd5e1]">
            <span>HP</span>
            <span className="text-[#f87171]">
              {Math.round(player.hp)}/{stats.maxHp}
            </span>
          </div>
          <div className="flex justify-between text-[#cbd5e1]">
            <span>MP</span>
            <span className="text-[#60a5fa]">
              {Math.round(player.mp)}/{stats.maxMp}
            </span>
          </div>
          {stats.meleeDefense > 0 && (
            <div className="flex justify-between text-[#93c5fd] col-span-2">
              <span>vs Melee Bonus DEF</span>
              <span>+{stats.meleeDefense}</span>
            </div>
          )}
          {stats.rangedDefense > 0 && (
            <div className="flex justify-between text-[#38bdf8] col-span-2">
              <span>vs Arrow Bonus DEF</span>
              <span>+{stats.rangedDefense}</span>
            </div>
          )}
          {stats.reflectPercent > 0 && (
            <div className="flex justify-between text-[#e2e8f0] col-span-2">
              <span>Reflect Damage</span>
              <span>{stats.reflectPercent}%</span>
            </div>
          )}
        </div>
      </div>
    </DraggableWindow>
  );
};
