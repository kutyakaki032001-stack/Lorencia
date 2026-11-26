import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { HoveredTooltipPayload, InventoryModal } from './components/InventoryModal';
import { ItemGridIcon } from './components/ItemGridIcon';
import { ItemTooltip } from './components/ItemTooltip';
import { MapModal } from './components/MapModal';
import { PauseModal } from './components/PauseModal';
import { ShopModal } from './components/ShopModal';
import { SkillModal } from './components/SkillModal';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { ITEMS } from './game/catalog';
import { GameEngine } from './game/engine';
import {
  computePlayerStats,
  createInitialBuffs,
  createInitialPlayerState,
} from './game/rules';
import {
  CharacterAttributes,
  EquipSlot,
  FloatingDamageLabel,
  GameOptions,
  GridInventoryItem,
  HeldCursorItem,
  HudSnapshot,
  MapId,
  NpcBubbleState,
  PlayerClass,
  SkillId,
  VendorId,
} from './game/types';

type WindowId = 'map' | 'inventory' | 'character' | 'skills' | VendorId;

const VENDOR_IDS: VendorId[] = ['barmaid', 'blacksmith', 'dervin'];

const INITIAL_HUD: HudSnapshot = (() => {
  const player = createInitialPlayerState('Traveler', 'knight');
  const buffs = createInitialBuffs();
  return {
    phase: 'title',
    currentMap: 'town',
    player,
    stats: computePlayerStats(player, buffs),
    buffs,
    skillCooldowns: [0, 0, 0, 0],
    isSitting: false,
    pointerLocked: false,
    muted: false,
    prompt: null,
    targetMonster: null,
    bannerMessage: null,
    options: {
      mouseSensitivity: 1.0,
      fov: 68,
      cameraMode: 'fps',
    },
    minimap: {
      mapId: 'town',
      playerX: 0,
      playerZ: 12,
      playerYaw: 0,
      entities: [],
    },
  };
})();

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [floatingDamages, setFloatingDamages] = useState<
    FloatingDamageLabel[]
  >([]);
  const [npcBubble, setNpcBubble] = useState<NpcBubbleState>({
    visible: false,
    text: '',
    x: 0,
    y: 0,
  });
  const [openWindows, setOpenWindows] = useState<WindowId[]>([]);
  const [heldItem, setHeldItem] = useState<HeldCursorItem | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [hoveredTooltip, setHoveredTooltip] =
    useState<HoveredTooltipPayload | null>(null);

  const openWindowsRef = useRef<WindowId[]>([]);
  const heldItemRef = useRef<HeldCursorItem | null>(null);
  const phaseRef = useRef(hud.phase);
  openWindowsRef.current = openWindows;
  heldItemRef.current = heldItem;
  phaseRef.current = hud.phase;

  // Keep engine modal lock synchronized whenever any window is open
  useEffect(() => {
    engineRef.current?.setModalOpen(openWindows.length > 0);
    if (openWindows.length === 0) {
      setHeldItem(null);
      setHoveredTooltip(null);
    }
  }, [openWindows.length]);

  // Track cursor coordinates while holding an item with one-click pickup
  useEffect(() => {
    if (!heldItem) return;
    const onMove = (e: MouseEvent) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    const onGlobalContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      setHeldItem(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('contextmenu', onGlobalContextMenu);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('contextmenu', onGlobalContextMenu);
    };
  }, [heldItem]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, {
      onHudUpdate: (next) => {
        document.body.dataset.state = next.phase;
        setHud(next);
      },
      onFloatingDamages: (items) => setFloatingDamages(items),
      onNpcBubble: (bubble) => setNpcBubble(bubble),
      onOpenShop: (vendor) => {
        setOpenWindows((prev) => {
          const withoutVendors = prev.filter(
            (w) => !VENDOR_IDS.includes(w as VendorId)
          );
          return [...withoutVendors, vendor];
        });
      },
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const clsParam = params.get('class') === 'wizard' ? 'wizard' : 'knight';
      const nameParam = params.get('name') ?? 'Traveler';
      document.body.dataset.state = 'playing';
      engine.startNewGame(nameParam, clsParam);
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleWindow = useCallback((win: WindowId) => {
    setOpenWindows((prev) => {
      if (prev.includes(win)) {
        return prev.filter((w) => w !== win);
      }
      if (VENDOR_IDS.includes(win as VendorId)) {
        const withoutVendors = prev.filter(
          (w) => !VENDOR_IDS.includes(w as VendorId)
        );
        return [...withoutVendors, win];
      }
      return [...prev, win];
    });
  }, []);

  const closeWindow = useCallback((win: WindowId) => {
    setHoveredTooltip(null);
    setOpenWindows((prev) => prev.filter((w) => w !== win));
  }, []);

  const bringToFront = useCallback((win: WindowId) => {
    setOpenWindows((prev) => {
      if (prev[prev.length - 1] === win) return prev;
      return [...prev.filter((w) => w !== win), win];
    });
  }, []);

  // Global keyboard shortcuts: Map (M), Inventory (V), Character (C), Skills (X), Pause (P / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const phase = phaseRef.current;
      if (phase === 'title' || phase === 'gameover') return;
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        if (phase === 'paused') return;
        toggleWindow('map');
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        if (phase === 'paused') return;
        toggleWindow('inventory');
      } else if (e.code === 'KeyC') {
        e.preventDefault();
        if (phase === 'paused') return;
        toggleWindow('character');
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        if (phase === 'paused') return;
        toggleWindow('skills');
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        if (heldItemRef.current) {
          setHeldItem(null);
          return;
        }
        if (openWindowsRef.current.length > 0) {
          setHoveredTooltip(null);
          setOpenWindows((prev) => prev.slice(0, -1));
          return;
        }
        if (phase === 'playing') {
          engineRef.current?.setPhase('paused');
        } else if (phase === 'paused') {
          engineRef.current?.setPhase('playing');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleWindow]);

  const handleStartGame = useCallback(
    (
      name: string,
      playerClass: PlayerClass,
      colorVariant?: { torso: number; pants: number; hair: number }
    ) => {
      soundEngine.unlock();
      document.body.dataset.state = 'playing';
      setOpenWindows([]);
      setHeldItem(null);
      setHoveredTooltip(null);
      engineRef.current?.setModalOpen(false);
      engineRef.current?.startNewGame(name, playerClass, colorVariant);
    },
    []
  );

  const handleUpdateOptions = useCallback((next: Partial<GameOptions>) => {
    engineRef.current?.updateOptions(next);
  }, []);

  const handleTeleport = useCallback((mapId: MapId) => {
    engineRef.current?.teleportTo(mapId);
  }, []);

  const handleBuy = useCallback((itemId: string) => {
    return (
      engineRef.current?.buyItem(itemId) ?? { ok: false, reason: 'Unavailable' }
    );
  }, []);

  const handleSell = useCallback((uid: string) => {
    engineRef.current?.sellItem(uid);
  }, []);

  const handleEquip = useCallback((uid: string, slot?: EquipSlot) => {
    return (
      engineRef.current?.equipItem(uid, slot) ?? {
        ok: false,
        reason: 'Unavailable',
      }
    );
  }, []);

  const handleUnequip = useCallback(
    (slot: EquipSlot, gx?: number, gy?: number) => {
      return (
        engineRef.current?.unequipItem(slot, gx, gy) ?? {
          ok: false,
          reason: 'Unavailable',
        }
      );
    },
    []
  );

  const handleMoveGridItem = useCallback(
    (uid: string, gx: number, gy: number) => {
      return engineRef.current?.moveGridItem(uid, gx, gy) ?? false;
    },
    []
  );

  const handleLearnBook = useCallback((uid: string) => {
    return (
      engineRef.current?.learnBook(uid) ?? {
        ok: false,
        message: 'Unavailable',
      }
    );
  }, []);

  const handleOpenLuckBox = useCallback((uid: string) => {
    return (
      engineRef.current?.openLuckBox(uid) ?? {
        ok: false,
        message: 'Unavailable',
      }
    );
  }, []);

  const handleApplyJewelToBag = useCallback(
    (jewelUid: string, targetUid: string) => {
      return (
        engineRef.current?.applyJewelToGridItem(jewelUid, targetUid) ?? {
          ok: false,
          message: 'Unavailable',
        }
      );
    },
    []
  );

  const handleApplyJewelToEquip = useCallback(
    (jewelUid: string, slot: EquipSlot) => {
      return (
        engineRef.current?.applyJewelToEquipSlot(jewelUid, slot) ?? {
          ok: false,
          message: 'Unavailable',
        }
      );
    },
    []
  );

  const handleAllocateStat = useCallback(
    (stat: keyof Pick<CharacterAttributes, 'str' | 'agi' | 'vit' | 'ene'>) => {
      engineRef.current?.allocateStat(stat);
    },
    []
  );

  const handleLinkSkill = useCallback((skillId: SkillId, slotIndex: number) => {
    engineRef.current?.linkSkill(skillId, slotIndex);
  }, []);

  const handleSelectSkillSlot = useCallback((slotIndex: number) => {
    engineRef.current?.selectSkillSlot(slotIndex);
  }, []);

  const handleUsePotion = useCallback((itemId: string) => {
    engineRef.current?.useQuickPotion(itemId);
  }, []);

  const handleUsePotionSlot = useCallback((slot: 'q' | 'e' | 'r' | 'g') => {
    engineRef.current?.usePotionSlot(slot);
  }, []);

  const handleAssignCustomPotion = useCallback(
    (itemId: string, slot: 'r' | 'g') => {
      engineRef.current?.assignCustomPotion(itemId, slot);
    },
    []
  );

  const handleCastSkillSlot = useCallback((slotIndex: number) => {
    engineRef.current?.castSkillSlot(slotIndex);
  }, []);

  const handlePickUpFromGrid = useCallback((entry: GridInventoryItem) => {
    setHoveredTooltip(null);
    setHeldItem({
      source: 'grid',
      uid: entry.uid,
      itemId: entry.itemId,
      upgradeLevel: entry.upgradeLevel ?? 0,
      quantity: entry.quantity,
    });
  }, []);

  const handlePickUpFromEquip = useCallback(
    (slot: EquipSlot, itemId: string, upgradeLevel: number) => {
      setHoveredTooltip(null);
      setHeldItem({
        source: 'equip',
        equipSlot: slot,
        itemId,
        upgradeLevel,
        quantity: 1,
      });
    },
    []
  );

  const activeVendor = openWindows.find((w) =>
    VENDOR_IDS.includes(w as VendorId)
  ) as VendorId | undefined;

  const getZIndex = (win: WindowId) => {
    const idx = openWindows.indexOf(win);
    return idx >= 0 ? 30 + idx : 30;
  };

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#08090d]"
      onMouseMove={(e) => {
        if (heldItem) setCursorPos({ x: e.clientX, y: e.clientY });
      }}
    >
      {/* Dedicated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {hud.phase === 'title' && (
        <TitleOverlay
          initialName={hud.player.name}
          initialClass={hud.player.playerClass}
          options={hud.options}
          onUpdateOptions={handleUpdateOptions}
          onStartGame={handleStartGame}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          floatingDamages={floatingDamages}
          npcBubble={npcBubble}
          openWindows={openWindows}
          heldItem={heldItem}
          onClearHeld={() => setHeldItem(null)}
          onOpenCharacter={() => toggleWindow('character')}
          onOpenInventory={() => toggleWindow('inventory')}
          onOpenSkills={() => toggleWindow('skills')}
          onOpenMap={() => toggleWindow('map')}
          onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.setPhase('paused')}
          onInteract={() => engineRef.current?.interactFromHud()}
          onUsePotionSlot={handleUsePotionSlot}
          onAssignCustomPotion={handleAssignCustomPotion}
          onSelectSkillSlot={handleSelectSkillSlot}
          onCastSkillSlot={handleCastSkillSlot}
        />
      )}

      {/* Shop Modal (Barmaid, Blacksmith, or Dervin the Mage) */}
      {hud.phase === 'playing' && activeVendor && (
        <ShopModal
          vendor={activeVendor}
          player={hud.player}
          heldItem={heldItem}
          onClearHeld={() => setHeldItem(null)}
          onBuy={handleBuy}
          onSell={handleSell}
          onHoverItem={setHoveredTooltip}
          onClose={() => closeWindow(activeVendor)}
          zIndex={getZIndex(activeVendor)}
          onFocus={() => bringToFront(activeVendor)}
        />
      )}

      {/* Compact Mu Online 8x8 Grid Inventory Modal [V] */}
      {hud.phase === 'playing' && openWindows.includes('inventory') && (
        <InventoryModal
          player={hud.player}
          heldItem={heldItem}
          onPickUpFromGrid={handlePickUpFromGrid}
          onPickUpFromEquip={handlePickUpFromEquip}
          onClearHeld={() => setHeldItem(null)}
          onEquip={handleEquip}
          onUnequip={handleUnequip}
          onMoveGridItem={handleMoveGridItem}
          onUsePotion={handleUsePotion}
          onLearnBook={handleLearnBook}
          onOpenLuckBox={handleOpenLuckBox}
          onApplyJewelToBag={handleApplyJewelToBag}
          onApplyJewelToEquip={handleApplyJewelToEquip}
          onHoverItem={setHoveredTooltip}
          onClose={() => closeWindow('inventory')}
          zIndex={getZIndex('inventory')}
          onFocus={() => bringToFront('inventory')}
        />
      )}

      {/* Compact Character Stats Menu [C] */}
      {hud.phase === 'playing' && openWindows.includes('character') && (
        <CharacterModal
          player={hud.player}
          stats={hud.stats}
          onAllocate={handleAllocateStat}
          onClose={() => closeWindow('character')}
          zIndex={getZIndex('character')}
          onFocus={() => bringToFront('character')}
        />
      )}

      {/* Skill & Spell Menu [X] */}
      {hud.phase === 'playing' && openWindows.includes('skills') && (
        <SkillModal
          player={hud.player}
          onLinkSkill={handleLinkSkill}
          onClose={() => closeWindow('skills')}
          zIndex={getZIndex('skills')}
          onFocus={() => bringToFront('skills')}
        />
      )}

      {/* World Map Teleport Modal [M] */}
      {hud.phase === 'playing' && openWindows.includes('map') && (
        <MapModal
          currentMap={hud.currentMap}
          playerLevel={hud.player.level}
          onTeleport={handleTeleport}
          onClose={() => closeWindow('map')}
          zIndex={getZIndex('map')}
          onFocus={() => bringToFront('map')}
        />
      )}

      {/* Floating Held 3D Item Following Cursor */}
      {hud.phase === 'playing' && heldItem && ITEMS[heldItem.itemId] && (
        <div
          className="fixed pointer-events-none z-[70] flex items-center justify-center rounded border border-[#facc15] bg-[#1a1d2a]/85 p-1 shadow-2xl"
          style={{
            left: `${cursorPos.x + 8}px`,
            top: `${cursorPos.y + 8}px`,
            width: `${ITEMS[heldItem.itemId].gridW * 34}px`,
            height: `${ITEMS[heldItem.itemId].gridH * 34}px`,
          }}
        >
          <ItemGridIcon
            itemId={heldItem.itemId}
            alt={ITEMS[heldItem.itemId].name}
            isDragging
          />
          {heldItem.upgradeLevel > 0 && (
            <span className="absolute top-0 right-1 text-[10px] font-mono-num font-bold text-[#facc15]">
              +{heldItem.upgradeLevel}
            </span>
          )}
        </div>
      )}

      {/* Hover Tooltip with Full Stats, Effects & Requirements */}
      {hud.phase === 'playing' && hoveredTooltip && !heldItem && (
        <ItemTooltip
          itemId={hoveredTooltip.itemId}
          upgradeLevel={hoveredTooltip.upgradeLevel}
          x={hoveredTooltip.x}
          y={hoveredTooltip.y}
          player={hud.player}
          hint={hoveredTooltip.hint}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          player={hud.player}
          options={hud.options}
          onUpdateOptions={handleUpdateOptions}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={() => {
            setOpenWindows([]);
            setHeldItem(null);
            engineRef.current?.resetGame();
          }}
          onTitle={() => {
            setOpenWindows([]);
            setHeldItem(null);
            engineRef.current?.setModalOpen(false);
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {/* Game Over / Defeat Modal */}
      {hud.phase === 'gameover' && (
        <GameOverModal
          player={hud.player}
          onReviveInTown={() => engineRef.current?.respawnInTown()}
          onRestart={() => {
            setOpenWindows([]);
            setHeldItem(null);
            engineRef.current?.resetGame();
          }}
        />
      )}
    </main>
  );
}
