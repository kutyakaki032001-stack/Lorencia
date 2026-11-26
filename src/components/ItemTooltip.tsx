import React from 'react';
import { ITEMS, SKILLS } from '../game/catalog';
import {
  checkItemRequirements,
  getItemEffectiveStats,
  getJewelUpgradeChance,
} from '../game/rules';
import { PlayerState } from '../game/types';

interface ItemTooltipProps {
  itemId: string;
  upgradeLevel?: number;
  x: number;
  y: number;
  player: PlayerState;
  hint?: string;
}

export const ItemTooltip: React.FC<ItemTooltipProps> = ({
  itemId,
  upgradeLevel = 0,
  x,
  y,
  player,
  hint,
}) => {
  const def = ITEMS[itemId];
  if (!def) return null;

  const eff = getItemEffectiveStats(itemId, upgradeLevel);
  const reqCheck = checkItemRequirements(player.attributes, def);
  const classAllowed =
    def.allowedClass === 'both' || def.allowedClass === player.playerClass;

  const titleColor =
    def.rarity === 'jewel'
      ? '#f472b6'
      : def.rarity === 'rare'
        ? '#2dd4bf'
        : upgradeLevel >= 7
          ? '#facc15'
          : upgradeLevel >= 1
            ? '#93c5fd'
            : '#f3ead8';

  const tooltipW = 244;
  const tooltipH = 260;
  const left =
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth - tooltipW - 10, x + 16)
      : x + 16;
  const top =
    typeof window !== 'undefined'
      ? Math.max(10, Math.min(window.innerHeight - tooltipH - 10, y + 12))
      : y + 12;

  const req = def.requirements;

  return (
    <div
      className="fixed z-50 pointer-events-none rounded border border-[#c89d54]/75 px-3 py-2.5 shadow-2xl text-xs"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width: `${tooltipW}px`,
        backgroundColor: 'rgba(10, 12, 19, 0.97)',
      }}
      role="tooltip"
    >
      <div className="font-bold text-sm leading-snug" style={{ color: titleColor }}>
        {def.name}
        {upgradeLevel > 0 ? ` +${upgradeLevel}` : ''}
      </div>

      <div className="flex items-center justify-between text-[10px] mt-0.5 mb-1.5">
        <span className={classAllowed ? 'text-[#93c5fd]' : 'text-[#f87171] font-semibold'}>
          {def.allowedClass === 'both'
            ? 'Knight & Wizard'
            : def.allowedClass === 'knight'
              ? 'Knight Only'
              : 'Wizard Only'}
        </span>
        {def.category === 'luckbox' && (
          <span className="text-[#facc15] font-semibold uppercase tracking-wider">
            Treasure Box
          </span>
        )}
        {def.rarity === 'rare' && def.category !== 'luckbox' && (
          <span className="text-[#2dd4bf] font-semibold uppercase tracking-wider">
            Rare Drop
          </span>
        )}
        {def.rarity === 'jewel' && (
          <span className="text-[#f472b6] font-semibold uppercase tracking-wider">
            Jewel
          </span>
        )}
      </div>

      {/* Combat / Bonus Stats */}
      <div className="space-y-0.5 font-mono-num text-[11px] text-[#dbeafe] border-t border-[#262b3b] pt-1.5">
        {def.minDmg !== undefined && (
          <div>
            Damage: {eff.minDmg}–{eff.maxDmg}
            {upgradeLevel > 0 && (
              <span className="text-[#facc15]"> (+{upgradeLevel * 2}/+{upgradeLevel * 3})</span>
            )}
          </div>
        )}
        {eff.attackRate > 0 && (
          <div>Attack Rate: +{eff.attackRate}</div>
        )}
        {def.defense !== undefined && (
          <div>
            Defense: +{eff.defense}
            {upgradeLevel > 0 && (
              <span className="text-[#facc15]"> (+{upgradeLevel * 2})</span>
            )}
          </div>
        )}
        {eff.defenseRate > 0 && (
          <div>Defense Rate: +{eff.defenseRate}</div>
        )}
        {eff.meleeDefense > 0 && (
          <div className="text-[#93c5fd]">vs Melee/Swords: +{eff.meleeDefense} DEF</div>
        )}
        {eff.rangedDefense > 0 && (
          <div className="text-[#38bdf8]">vs Arrows: +{eff.rangedDefense} DEF</div>
        )}
        {eff.reflectPercent > 0 && (
          <div className="text-[#fde68a]">Reflect Damage: {eff.reflectPercent}%</div>
        )}
        {eff.bonusAtk > 0 && (
          <div className="text-[#fbbf24]">Bonus Attack: +{eff.bonusAtk}</div>
        )}
        {eff.bonusMaxHp > 0 && (
          <div className="text-[#fca5a5]">Max HP: +{eff.bonusMaxHp}</div>
        )}
        {eff.bonusMaxMp > 0 && (
          <div className="text-[#93c5fd]">Max MP: +{eff.bonusMaxMp}</div>
        )}
        {eff.bonusManaRegen > 0 && (
          <div className="text-[#60a5fa]">Mana Regen: +{eff.bonusManaRegen.toFixed(1)}/s</div>
        )}
        {def.withering && (
          <div className="text-[#c084fc]">Effect: Withering Shadow DoT</div>
        )}
        {def.isRangedStaff && (
          <div className="text-[#60a5fa]">Effect: Fires Ranged Magic Orb</div>
        )}
        {def.teachesSkillId && SKILLS[def.teachesSkillId] && (
          <div className="text-[#fde047]">
            Teaches: {SKILLS[def.teachesSkillId].name} ({SKILLS[def.teachesSkillId].mpCost} MP)
          </div>
        )}
        {def.jewelMaxLevel && (
          <div className="text-[#f472b6]">
            Max Upgrade: +{def.jewelMaxLevel} ({Math.round(getJewelUpgradeChance(0) * 100)}% base)
          </div>
        )}
      </div>

      {/* Stat Requirements */}
      {req && (
        <div className="mt-1.5 pt-1.5 border-t border-[#262b3b] flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono-num text-[11px]">
          {req.str !== undefined && (
            <span
              className={
                player.attributes.str >= req.str
                  ? 'text-[#cbd5e1]'
                  : 'text-[#f87171] font-bold'
              }
            >
              Req STR: {req.str}
            </span>
          )}
          {req.agi !== undefined && (
            <span
              className={
                player.attributes.agi >= req.agi
                  ? 'text-[#cbd5e1]'
                  : 'text-[#f87171] font-bold'
              }
            >
              Req AGI: {req.agi}
            </span>
          )}
          {req.vit !== undefined && (
            <span
              className={
                player.attributes.vit >= req.vit
                  ? 'text-[#cbd5e1]'
                  : 'text-[#f87171] font-bold'
              }
            >
              Req VIT: {req.vit}
            </span>
          )}
          {req.ene !== undefined && (
            <span
              className={
                player.attributes.ene >= req.ene
                  ? 'text-[#cbd5e1]'
                  : 'text-[#f87171] font-bold'
              }
            >
              Req ENE: {req.ene}
            </span>
          )}
        </div>
      )}

      {!reqCheck.ok && (
        <div className="mt-1 text-[10px] text-[#f87171] font-semibold">
          {reqCheck.reason}
        </div>
      )}

      <p className="text-[11px] text-[#94a3b8] mt-1.5 leading-snug">
        {def.description}
      </p>

      {hint && (
        <div className="text-[10px] text-[#e5ba6a] mt-1.5 pt-1 border-t border-[#222736]">
          {hint}
        </div>
      )}
    </div>
  );
};
