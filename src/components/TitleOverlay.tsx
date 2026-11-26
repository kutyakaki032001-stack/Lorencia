import React, { useEffect, useRef, useState } from 'react';
import { Sliders, Sword, UserPlus, Wand2, X, Trash2, Check } from 'lucide-react';
import { GameOptions, PlayerClass } from '../game/types';
import * as THREE from 'three';
import { createPlayerAvatarModel } from '../game/models';

interface CharacterSlotData {
  id: number;
  name: string;
  playerClass: PlayerClass;
  level: number;
  colorVariant: {
    torso: number;
    pants: number;
    hair: number;
  };
  createdAt: number;
}

const STORAGE_KEY = 'lorencia_character_slots_v5';

function loadSavedSlots(): CharacterSlotData[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 5) {
        return parsed;
      }
    }
  } catch (e) {
    // ignore
  }
  // Default 5 slots (first slot pre-initialized with Traveler Knight)
  return [
    {
      id: 0,
      name: 'Traveler',
      playerClass: 'knight',
      level: 1,
      colorVariant: { torso: 0, pants: 0, hair: 0 },
      createdAt: Date.now(),
    },
    ...Array.from({ length: 4 }, (_, i) => ({
      id: i + 1,
      name: '',
      playerClass: 'knight' as PlayerClass,
      level: 1,
      colorVariant: { torso: 0, pants: 0, hair: 0 },
      createdAt: 0,
    })),
  ];
}

interface TitleOverlayProps {
  initialName: string;
  initialClass: PlayerClass;
  options: GameOptions;
  onUpdateOptions: (next: Partial<GameOptions>) => void;
  onStartGame: (name: string, playerClass: PlayerClass, colorVariant: { torso: number; pants: number; hair: number }) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  initialName,
  initialClass,
  options,
  onUpdateOptions,
  onStartGame,
}) => {
  const [subPanel, setSubPanel] = useState<'none' | 'selector' | 'options'>(
    'none'
  );
  const [slots, setSlots] = useState<CharacterSlotData[]>(loadSavedSlots);
  const [activeSlotId, setActiveSlotId] = useState<number>(0);
  const [creatingSlotId, setCreatingSlotId] = useState<number | null>(null);

  // Creation form state
  const [newName, setNewName] = useState('Hero');
  const [newClass, setNewClass] = useState<PlayerClass>('knight');
  const [newTorsoColor, setNewTorsoColor] = useState(0);
  const [newPantsColor, setNewPantsColor] = useState(0);
  const [newHairColor, setNewHairColor] = useState(0);

  const selectedSlot = slots.find((s) => s.id === activeSlotId) || slots[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
    } catch (e) {
      // ignore
    }
  }, [slots]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (subPanel !== 'none') {
        if (e.code === 'Escape') {
          setSubPanel('none');
          setCreatingSlotId(null);
        }
        return;
      }
      if (e.code === 'Enter') {
        e.preventDefault();
        const hero = selectedSlot.name ? selectedSlot : { name: initialName, playerClass: initialClass, colorVariant: { torso: 0, pants: 0, hair: 0 } };
        onStartGame(hero.name || 'Traveler', hero.playerClass, hero.colorVariant);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initialClass, initialName, onStartGame, selectedSlot, subPanel]);

  const handleSaveNewCharacter = (slotId: number) => {
    const trimmed = newName.trim().slice(0, 10) || 'Hero';
    const updated = slots.map((s) => {
      if (s.id === slotId) {
        return {
          id: slotId,
          name: trimmed,
          playerClass: newClass,
          level: 1,
          colorVariant: {
            torso: newTorsoColor,
            pants: newPantsColor,
            hair: newHairColor,
          },
          createdAt: Date.now(),
        };
      }
      return s;
    });
    setSlots(updated);
    setActiveSlotId(slotId);
    setCreatingSlotId(null);
  };

  const handleDeleteSlot = (slotId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = slots.map((s) => {
      if (s.id === slotId) {
        return {
          id: slotId,
          name: '',
          playerClass: 'knight' as PlayerClass,
          level: 1,
          colorVariant: { torso: 0, pants: 0, hair: 0 },
          createdAt: 0,
        };
      }
      return s;
    });
    setSlots(updated);
    if (activeSlotId === slotId) {
      const firstValid = updated.find((s) => s.name);
      if (firstValid) setActiveSlotId(firstValid.id);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 pointer-events-none">
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,9,15,0.88) 0%, rgba(7,9,15,0.5) 45%, rgba(7,9,15,0.14) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-start justify-between gap-8 mt-6 md:mt-12">
        <div className="max-w-xl pointer-events-auto">
          <div className="flex items-center gap-4 mb-5">
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 shrink-0"
              aria-hidden="true"
            >
              <path
                d="M32 4 L54 14 V32 C54 46 43 56 32 60 C21 56 10 46 10 32 V14 Z"
                fill="#151924"
                stroke="#c89d54"
                strokeWidth="2.5"
              />
              <path
                d="M32 10 L35 36 L32 42 L29 36 Z"
                fill="#e2e8f0"
                stroke="#475569"
                strokeWidth="1"
              />
              <rect
                x="23"
                y="36"
                width="18"
                height="3.5"
                rx="1"
                fill="#c89d54"
              />
              <rect x="30" y="39.5" width="4" height="9" fill="#7c4a26" />
              <circle cx="32" cy="50" r="3" fill="#c89d54" />
            </svg>
            <div>
              <div className="text-xs tracking-[0.22em] text-[#c89d54] uppercase font-semibold">
                First-Person Medieval ARPG
              </div>
              <h1 className="font-display text-4xl md:text-5xl font-bold tracking-wide text-[#f5efe2] leading-tight">
                Lorencia Crypts
              </h1>
            </div>
          </div>

          <p className="text-base text-[#c5c0b5] leading-relaxed max-w-md mb-6">
            Begin beneath the moonlit ramparts of Lorencia as a Knight or
            Wizard. Trade with the Barmaid, Blacksmith, and Dervin the Mage,
            delve into the Boneyard Dungeon, and grow stronger each level.
          </p>

          <div className="text-xs font-mono-num text-[#d6c9b2] mb-6">
            Active Hero:{' '}
            <span className="text-[#f5efe2] font-semibold">
              {selectedSlot.name ? selectedSlot.name : 'Traveler'}
            </span>{' '}
            ·{' '}
            <span className="text-[#e5ba6a] font-semibold capitalize">
              {selectedSlot.name ? selectedSlot.playerClass : 'Knight'}
            </span>{' '}
            (Lv {selectedSlot.level})
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                const hero = selectedSlot.name ? selectedSlot : { name: 'Traveler', playerClass: 'knight' as PlayerClass, colorVariant: { torso: 0, pants: 0, hair: 0 } };
                onStartGame(hero.name, hero.playerClass, hero.colorVariant);
              }}
              className="px-7 py-3 text-base font-semibold tracking-wide text-[#110e0a] bg-[#d6a856] hover:bg-[#e5ba6a] active:scale-[0.99] transition-transform rounded border border-[#f5d592] shadow-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Enter Town
            </button>

            <button
              type="button"
              onClick={() =>
                setSubPanel(subPanel === 'selector' ? 'none' : 'selector')
              }
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded border cursor-pointer whitespace-nowrap shrink-0 ${
                subPanel === 'selector'
                  ? 'bg-[#252a3a] text-[#f5efe2] border-[#e5ba6a]'
                  : 'bg-[#131620] text-[#ece6d9] border-[#a8844a]/60 hover:border-[#e5ba6a]'
              }`}
            >
              <UserPlus className="w-4 h-4 text-[#e5ba6a]" />
              <span>Character Selection</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSubPanel(subPanel === 'options' ? 'none' : 'options')
              }
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded border cursor-pointer whitespace-nowrap shrink-0 ${
                subPanel === 'options'
                  ? 'bg-[#252a3a] text-[#f5efe2] border-[#e5ba6a]'
                  : 'bg-[#131620] text-[#ece6d9] border-[#a8844a]/60 hover:border-[#e5ba6a]'
              }`}
            >
              <Sliders className="w-4 h-4 text-[#e5ba6a]" />
              <span>Options</span>
            </button>
          </div>
        </div>

        {/* Character Selection Modal (5 Slots) */}
        {subPanel === 'selector' && (
          <div
            role="dialog"
            aria-label="Character Selection"
            className="pointer-events-auto w-full max-w-2xl rounded border border-[#c89d54]/70 shadow-2xl overflow-hidden bg-[#0d0f17]/96 backdrop-blur-md"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#c89d54]/30 bg-[#171a26]">
              <h2 className="font-display text-lg font-bold text-[#f3ead8]">
                Character Selection ({slots.filter(s => s.name).length}/5 Slots)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSubPanel('none');
                  setCreatingSlotId(null);
                }}
                aria-label="Close Character Selection"
                className="p-1.5 rounded border border-[#a8844a]/40 text-[#ece6d9] hover:border-[#e5ba6a] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {creatingSlotId !== null ? (
                <div className="space-y-4 bg-[#131622] p-5 rounded border border-[#a8844a]/50">
                  <h3 className="text-sm font-bold text-[#e5ba6a]">
                    Create Hero in Slot #{creatingSlotId + 1}
                  </h3>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#b5ada0] mb-1.5">
                      Character Name (Max 10 Letters)
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={newName}
                      onChange={(e) => setNewName(e.target.value.slice(0, 10))}
                      placeholder="Hero"
                      className="w-full px-3.5 py-2.5 rounded border border-[#3a4052] bg-[#0c0e14] text-sm font-medium text-[#f5efe2] focus:outline-none focus:border-[#e5ba6a]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#b5ada0] mb-1.5">
                      Class
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setNewClass('knight')}
                        className={`p-3 rounded border text-xs font-bold cursor-pointer flex items-center gap-2 ${
                          newClass === 'knight'
                            ? 'border-[#e5ba6a] bg-[#221c14] text-[#fef08a]'
                            : 'border-[#2c3140] bg-[#141720] text-[#b5ada0]'
                        }`}
                      >
                        <Sword className="w-4 h-4 text-[#f59e0b]" />
                        <span>Knight</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewClass('wizard')}
                        className={`p-3 rounded border text-xs font-bold cursor-pointer flex items-center gap-2 ${
                          newClass === 'wizard'
                            ? 'border-[#60a5fa] bg-[#131d31] text-[#93c5fd]'
                            : 'border-[#2c3140] bg-[#141720] text-[#b5ada0]'
                        }`}
                      >
                        <Wand2 className="w-4 h-4 text-[#60a5fa]" />
                        <span>Wizard</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <div className="text-[11px] font-semibold text-[#b5ada0] mb-1">Torso Color</div>
                      <div className="flex gap-2">
                        {[0, 1, 2].map((idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setNewTorsoColor(idx)}
                            className={`w-7 h-7 rounded-full border cursor-pointer ${
                              newTorsoColor === idx ? 'border-white scale-110' : 'border-transparent'
                            }`}
                            style={{
                              backgroundColor:
                                newClass === 'knight'
                                  ? ['#4b2a24', '#2563eb', '#dc2626'][idx]
                                  : ['#1e2c52', '#7e22ce', '#065f46'][idx],
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[#b5ada0] mb-1">Pants Color</div>
                      <div className="flex gap-2">
                        {[0, 1, 2].map((idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setNewPantsColor(idx)}
                            className={`w-7 h-7 rounded-full border cursor-pointer ${
                              newPantsColor === idx ? 'border-white scale-110' : 'border-transparent'
                            }`}
                            style={{
                              backgroundColor: ['#111827', '#312e81', '#57534e'][idx],
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[#b5ada0] mb-1">Hair Color</div>
                      <div className="flex gap-2">
                        {[0, 1, 2].map((idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setNewHairColor(idx)}
                            className={`w-7 h-7 rounded-full border cursor-pointer ${
                              newHairColor === idx ? 'border-white scale-110' : 'border-transparent'
                            }`}
                            style={{
                              backgroundColor:
                                newClass === 'knight'
                                  ? ['#3b2618', '#d97706', '#52525b'][idx]
                                  : ['#cbd5e1', '#f59e0b', '#9333ea'][idx],
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setCreatingSlotId(null)}
                      className="px-4 py-2 text-xs font-semibold rounded border border-[#3a4052] bg-[#1a1d2a] text-[#b5ada0] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveNewCharacter(creatingSlotId)}
                      className="px-5 py-2 text-xs font-semibold rounded border border-[#f5d592] bg-[#c89d54] text-[#110e0a] hover:bg-[#dcb167] cursor-pointer"
                    >
                      Save Hero
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {slots.map((slot) => {
                    const isSelected = activeSlotId === slot.id;
                    return (
                      <div
                        key={slot.id}
                        onClick={() => {
                          if (slot.name) setActiveSlotId(slot.id);
                        }}
                        className={`relative flex flex-col items-center justify-between p-3.5 rounded border transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#e5ba6a] bg-[#221c14] shadow-lg shadow-[#c89d54]/20'
                            : slot.name
                            ? 'border-[#2c3140] bg-[#141720] hover:border-[#646c80]'
                            : 'border-dashed border-[#2c3140] bg-[#10131b]/60 hover:border-[#a8844a]'
                        }`}
                        style={{ minHeight: '210px' }}
                      >
                        <div className="text-[11px] font-mono-num text-[#8d877c] uppercase">
                          Slot #{slot.id + 1}
                        </div>

                        {slot.name ? (
                          <>
                            <div className="my-2 flex flex-col items-center">
                              <div className="w-16 h-16 rounded-full bg-[#0c0e14] border border-[#3a4052] flex items-center justify-center overflow-hidden">
                                <SlotAvatarCanvas
                                  playerClass={slot.playerClass}
                                  colorVariant={slot.colorVariant}
                                />
                              </div>
                              <div className="text-sm font-bold text-[#f3ead8] mt-2 text-center truncate max-w-[110px]">
                                {slot.name}
                              </div>
                              <div className="text-[11px] text-[#e5ba6a] capitalize">
                                {slot.playerClass} · Lv {slot.level}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 w-full pt-2 border-t border-[#262b38]">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveSlotId(slot.id);
                                  onStartGame(slot.name, slot.playerClass, slot.colorVariant);
                                }}
                                className="flex-1 py-1 text-[11px] font-semibold rounded bg-[#c89d54] text-[#110e0a] hover:bg-[#dcb167] cursor-pointer text-center"
                              >
                                Play
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteSlot(slot.id, e)}
                                aria-label="Delete character"
                                className="p-1 rounded border border-[#ef4444]/40 text-[#ef4444] hover:bg-[#ef4444]/20 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center my-auto">
                            <button
                              type="button"
                              onClick={() => {
                                setCreatingSlotId(slot.id);
                                setNewName(`Hero${slot.id + 1}`);
                              }}
                              className="px-3 py-2 text-xs font-semibold rounded border border-[#a8844a]/60 bg-[#1a1d2a] text-[#f3ead8] hover:border-[#e5ba6a] cursor-pointer whitespace-nowrap"
                            >
                              + Create Hero
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-[#262b38] flex justify-between items-center">
                <div className="text-xs text-[#8d877c]">
                  Select a slot to load your hero or create a new one.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSubPanel('none');
                    setCreatingSlotId(null);
                  }}
                  className="px-5 py-2 text-xs font-semibold rounded border border-[#a8844a]/60 bg-[#1a1d2a] text-[#f3ead8] hover:border-[#e5ba6a] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Options Panel */}
        {subPanel === 'options' && (
          <div
            role="dialog"
            aria-label="Options"
            className="pointer-events-auto w-full max-w-md rounded border border-[#c89d54]/70 shadow-2xl overflow-hidden bg-[#0d0f17]/96 backdrop-blur-md"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89d54]/30 bg-[#171a26]">
              <h2 className="font-display text-lg font-bold text-[#f3ead8]">
                Options
              </h2>
              <button
                type="button"
                onClick={() => setSubPanel('none')}
                aria-label="Close Options"
                className="p-1.5 rounded border border-[#a8844a]/40 text-[#ece6d9] hover:border-[#e5ba6a] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[#ece6d9] mb-2">
                  <span>Mouse Sensitivity</span>
                  <span className="font-mono-num text-[#e5ba6a]">
                    {options.mouseSensitivity.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Mouse Sensitivity"
                  min={0.3}
                  max={2.5}
                  step={0.05}
                  value={options.mouseSensitivity}
                  onChange={(e) =>
                    onUpdateOptions({
                      mouseSensitivity: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-[#d6a856] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[#ece6d9] mb-2">
                  <span>Field of View (FOV)</span>
                  <span className="font-mono-num text-[#e5ba6a]">
                    {Math.round(options.fov)}°
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Field of View"
                  min={55}
                  max={95}
                  step={1}
                  value={options.fov}
                  onChange={(e) =>
                    onUpdateOptions({ fov: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-[#d6a856] cursor-pointer"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-[#ece6d9] mb-2">
                  Camera View
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateOptions({ cameraMode: 'fps' })}
                    className={`py-2 px-3 rounded border text-xs font-semibold cursor-pointer ${
                      options.cameraMode === 'fps'
                        ? 'border-[#e5ba6a] bg-[#262014] text-[#fef08a]'
                        : 'border-[#2c3140] bg-[#141720] text-[#b5ada0] hover:border-[#646c80]'
                    }`}
                  >
                    First-Person (FPS)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateOptions({ cameraMode: 'iso' })}
                    className={`py-2 px-3 rounded border text-xs font-semibold cursor-pointer ${
                      options.cameraMode === 'iso'
                        ? 'border-[#e5ba6a] bg-[#262014] text-[#fef08a]'
                        : 'border-[#2c3140] bg-[#141720] text-[#b5ada0] hover:border-[#646c80]'
                    }`}
                  >
                    Isometric (Mu View)
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#262b38] flex justify-end">
                <button
                  type="button"
                  onClick={() => setSubPanel('none')}
                  className="px-5 py-2 text-xs font-semibold rounded border border-[#a8844a]/60 bg-[#1a1d2a] text-[#f3ead8] hover:border-[#e5ba6a] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="relative z-10 text-xs md:text-sm text-[#a8a298] tracking-wide">
        <span>WASD Move</span>
        <span className="mx-2 text-[#6b655c]">·</span>
        <span>Click Attack</span>
        <span className="mx-2 text-[#6b655c]">·</span>
        <span>F Interact</span>
        <span className="mx-2 text-[#6b655c]">·</span>
        <span>C Stats</span>
        <span className="mx-2 text-[#6b655c]">·</span>
        <span>V Inventory</span>
        <span className="mx-2 text-[#6b655c]">·</span>
        <span>X Skills</span>
        <span className="mx-2 text-[#6b655c]">·</span>
        <span>M Map</span>
      </div>
    </div>
  );
};

// Mini 3D Avatar Preview component for Character Selector slot cards
function SlotAvatarCanvas({
  playerClass,
  colorVariant,
}: {
  playerClass: PlayerClass;
  colorVariant: { torso: number; pants: number; hair: number };
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0, 1.4, 3.1);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(64, 64);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 1.4);
    const dir = new THREE.DirectionalLight(0xffffff, 2.0);
    dir.position.set(2, 4, 3);
    scene.add(ambient, dir);

    const rig = createPlayerAvatarModel(
      playerClass,
      {
        weapon: playerClass === 'wizard' ? 'wizard_staff' : 'short_sword',
        helm: null,
        armor: null,
        pants: null,
        gloves: null,
        ring1: null,
        ring2: null,
        pendant: null,
      },
      {
        weapon: 0,
        helm: 0,
        armor: 0,
        pants: 0,
        gloves: 0,
        ring1: 0,
        ring2: 0,
        pendant: 0,
      },
      colorVariant
    );
    scene.add(rig.group);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      rig.group.rotation.y += 0.02;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      renderer.dispose();
      if (el.contains(renderer.domElement)) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [playerClass, colorVariant]);

  return <div ref={mountRef} className="w-16 h-16 flex items-center justify-center" />;
}
