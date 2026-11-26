import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { SKILLS } from '../game/catalog';
import { PlayerState, SkillId } from '../game/types';
import { DraggableWindow } from './DraggableWindow';

interface SkillModalProps {
  player: PlayerState;
  onLinkSkill: (skillId: SkillId, slotIndex: number) => void;
  onClose: () => void;
  zIndex?: number;
  onFocus?: () => void;
}

export const SkillModal: React.FC<SkillModalProps> = ({
  player,
  onLinkSkill,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [selectedSkill, setSelectedSkill] = useState<SkillId | null>(
    () => player.learnedSkills[0] ?? null
  );

  useEffect(() => {
    if (selectedSkill && player.learnedSkills.includes(selectedSkill)) return;
    setSelectedSkill(player.learnedSkills[0] ?? null);
  }, [player.learnedSkills, selectedSkill]);

  // Listen for Shift + 1..4 to link the selected skill to Skill Slot 1..4
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedSkill || !e.shiftKey) return;
      let slotIndex = -1;
      if (e.code === 'Digit1' || e.key === '!') slotIndex = 0;
      else if (e.code === 'Digit2' || e.key === '@') slotIndex = 1;
      else if (e.code === 'Digit3' || e.key === '#') slotIndex = 2;
      else if (e.code === 'Digit4' || e.key === '$') slotIndex = 3;

      if (slotIndex >= 0) {
        e.preventDefault();
        e.stopPropagation();
        onLinkSkill(selectedSkill, slotIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onLinkSkill, selectedSkill]);

  return (
    <DraggableWindow
      title="Skills & Spells [X]"
      subtitle="Shift+1–4 links a skill · Press 1–4 to select, Right-Click to cast"
      onClose={onClose}
      widthClass="w-[min(94vw,440px)]"
      initialOffset={{ x: 0, y: -20 }}
      ariaLabel="Skill Menu"
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-4 space-y-4">
        {player.learnedSkills.length === 0 ? (
          <div className="p-5 rounded border border-[#262b38] bg-[#141720] text-center text-xs text-[#94a3b8] leading-relaxed">
            {player.playerClass === 'wizard'
              ? 'No spells learned yet. Visit Dervin the Mage in Town to buy Spell Books, then right-click them in your Inventory [V].'
              : 'No combat orbs learned yet. Visit the Blacksmith in Town to buy Skill Orbs (Twisting Slash, Death Stab, Rageful Blow), then right-click them in your Inventory [V].'}
          </div>
        ) : (
          <div className="space-y-2">
            {player.learnedSkills.map((skillId) => {
              const def = SKILLS[skillId];
              if (!def) return null;
              const isSelected = selectedSkill === skillId;
              const linkedSlots = player.skillSlots
                .map((s, idx) => (s === skillId ? idx + 1 : null))
                .filter((v): v is number => v !== null);

              return (
                <button
                  key={skillId}
                  type="button"
                  onClick={() => setSelectedSkill(skillId)}
                  className={`w-full text-left p-3 rounded border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#e5ba6a] bg-[#211c15]'
                      : 'border-[#282d3b] bg-[#141721] hover:border-[#565f77]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles
                        className="w-4 h-4 shrink-0"
                        style={{ color: def.color }}
                      />
                      <span className="text-sm font-bold text-[#f3ead8]">
                        {def.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono-num text-xs">
                      <span className="text-[#60a5fa]">{def.mpCost} MP</span>
                      <span className="text-[#94a3b8]">
                        {def.cooldown.toFixed(1)}s CD
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#b5ada0] mt-1">
                    {def.description}
                  </p>
                  {linkedSlots.length > 0 && (
                    <div className="text-[11px] font-mono-num text-[#e5ba6a] mt-1">
                      Linked to Slot {linkedSlots.join(', ')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Current Skill Bar Slots [1]-[4] */}
        <div className="pt-2.5 border-t border-[#262b38]">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#b5ada0] mb-2">
            Skill Hotbar Slots (Select a skill above, then Shift + 1..4 or click a slot)
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((slotIdx) => {
              const sid = player.skillSlots[slotIdx];
              const def = sid ? SKILLS[sid] : null;
              return (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => {
                    if (selectedSkill) onLinkSkill(selectedSkill, slotIdx);
                  }}
                  className="p-2 rounded border border-[#2e3444] bg-[#12151e] hover:border-[#c89d54] text-left cursor-pointer"
                >
                  <div className="text-[10px] font-mono-num text-[#94a3b8]">
                    Slot [{slotIdx + 1}]
                  </div>
                  <div
                    className="text-xs font-semibold truncate mt-0.5"
                    style={{ color: def ? def.color : '#64748b' }}
                  >
                    {def ? def.name : 'Empty'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </DraggableWindow>
  );
};
