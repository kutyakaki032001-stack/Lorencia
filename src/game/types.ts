export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type MapId = 'town' | 'boneyard';

export type PlayerClass = 'knight' | 'wizard';

export type AllowedClass = PlayerClass | 'both';

export type ItemRarity = 'common' | 'rare' | 'jewel';

export type ItemCategory =
  | 'weapon'
  | 'helm'
  | 'armor'
  | 'pants'
  | 'gloves'
  | 'ring'
  | 'pendant'
  | 'potion'
  | 'spellbook'
  | 'jewel'
  | 'luckbox';

export type EquipSlot =
  | 'weapon'
  | 'helm'
  | 'armor'
  | 'pants'
  | 'gloves'
  | 'ring1'
  | 'ring2'
  | 'pendant';

export type PotionEffect = 'heal_hp' | 'heal_mp' | 'buff_atk' | 'buff_def';

export type SkillId =
  | 'heavy_strike'
  | 'twisting_slash'
  | 'death_stab'
  | 'rageful_blow'
  | 'frostbite'
  | 'flames'
  | 'energy_beam'
  | 'poison';

export interface SkillDefinition {
  id: SkillId;
  name: string;
  allowedClass: PlayerClass;
  mpCost: number;
  cooldown: number;
  description: string;
  color: string;
}

export interface StatRequirements {
  str?: number;
  agi?: number;
  vit?: number;
  ene?: number;
}

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  allowedClass: AllowedClass;
  rarity?: ItemRarity;
  price: number;
  sellPrice: number;
  gridW: number;
  gridH: number;
  description: string;
  requirements?: StatRequirements;
  minDmg?: number;
  maxDmg?: number;
  attackRate?: number;
  defense?: number;
  defenseRate?: number;
  meleeDefense?: number; // Chainmail extra vs melee/swords
  rangedDefense?: number; // Crystal extra vs arrows
  reflectPercent?: number; // Steel Plate damage reflection
  bonusAtk?: number; // Bone armor / rings / pendants
  bonusMaxHp?: number;
  bonusMaxMp?: number;
  bonusManaRegen?: number;
  attackSpeed?: number;
  withering?: boolean;
  isRangedStaff?: boolean; // Wizard's Staff shoots magic orb
  isSinglePieceRobe?: boolean; // Magical Robes = single armor item
  healAmount?: number;
  buffDuration?: number;
  buffAmount?: number;
  potionEffect?: PotionEffect;
  teachesSkillId?: SkillId;
  jewelMaxLevel?: 6 | 10; // 6 = Bless, 10 = Soul
  visualKey?: string;
}

export interface GridInventoryItem {
  uid: string;
  itemId: string;
  quantity: number;
  gx: number;
  gy: number;
  upgradeLevel?: number; // +0 .. +10
}

export interface EquipmentState {
  weapon: string; // always equipped starter or upgraded weapon
  helm: string | null;
  armor: string | null;
  pants: string | null;
  gloves: string | null;
  ring1: string | null;
  ring2: string | null;
  pendant: string | null;
}

export type EquipmentUpgrades = Record<EquipSlot, number>;

export interface CharacterAttributes {
  str: number;
  agi: number;
  vit: number;
  ene: number;
  statPoints: number;
}

export interface ActiveBuffs {
  atkBonus: number;
  atkRemaining: number;
  defBonus: number;
  defRemaining: number;
}

export interface PotionHotkeys {
  q: string | null; // Auto Health Potion
  e: string | null; // Auto Mana Potion
  r: string | null; // Extra slot
  g: string | null; // Custom Potion (click/drop)
}

export interface PlayerState {
  name: string;
  playerClass: PlayerClass;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  colorVariant: {
    torso: number;
    pants: number;
    hair: number;
  };
  attributes: CharacterAttributes;
  equipment: EquipmentState;
  equipmentUpgrades: EquipmentUpgrades;
  inventory: GridInventoryItem[];
  learnedSkills: SkillId[];
  skillSlots: (SkillId | null)[]; // 4 slots [0..3]
  selectedSkillSlot: number; // 0..3 selected by pressing 1..4, cast via right-click
  potionHotkeys: PotionHotkeys;
  kills: number;
}

export interface ComputedStats {
  minAtk: number;
  maxAtk: number;
  attackRate: number;
  defense: number;
  defenseRate: number;
  meleeDefense: number;
  rangedDefense: number;
  reflectPercent: number;
  maxHp: number;
  maxMp: number;
  manaRegenPerSec: number;
  attackSpeed: number;
  withering: boolean;
  isRangedStaff: boolean;
}

export type CameraMode = 'fps' | 'iso';

export interface GameOptions {
  mouseSensitivity: number; // 0.3 .. 2.5
  fov: number; // 55 .. 95
  cameraMode: CameraMode;
}

export type MonsterKind =
  | 'spider'
  | 'zombie'
  | 'giant_spider'
  | 'skeleton_warrior'
  | 'skeleton_archer'
  | 'ghost';

export interface MonsterDefinition {
  kind: MonsterKind;
  name: string;
  maxHp: number;
  minDmg: number;
  maxDmg: number;
  defense: number;
  xpReward: number;
  goldMin: number;
  goldMax: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  windupDuration: number;
  isRanged: boolean;
  isFlanker?: boolean;
  dropTable: { itemId: string; weight: number }[];
  dropChance: number;
  jewelDropChance: number;
  boxOfLuckChance: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  requiredLevel: number;
  description: string;
  dangerLabel: string;
  unlocked: boolean;
}

export interface TargetHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  withered: boolean;
  chilled: boolean;
  poisoned: boolean;
  kind: MonsterKind;
}

export interface FloatingDamageLabel {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  opacity: number;
}

export interface NpcBubbleState {
  visible: boolean;
  text: string;
  x: number;
  y: number;
}

export interface ActivePrompt {
  type: 'barmaid' | 'blacksmith' | 'dervin' | 'chair' | 'portal' | 'loot';
  label: string;
  sublabel?: string;
  targetId?: string;
}

export interface MinimapEntity {
  id: string;
  x: number;
  z: number;
  kind:
    | 'npc'
    | 'portal'
    | 'spider'
    | 'zombie'
    | 'giant_spider'
    | 'skeleton_warrior'
    | 'skeleton_archer'
    | 'ghost';
  label?: string;
}

export interface MinimapFloorRect {
  x1: number;
  x2: number;
  z1: number;
  z2: number;
}

export interface MinimapSnapshot {
  mapId: MapId;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  entities: MinimapEntity[];
  floorRects?: MinimapFloorRect[];
}

export interface HudSnapshot {
  phase: GamePhase;
  currentMap: MapId;
  player: PlayerState;
  stats: ComputedStats;
  buffs: ActiveBuffs;
  skillCooldowns: number[];
  isSitting: boolean;
  pointerLocked: boolean;
  muted: boolean;
  prompt: ActivePrompt | null;
  targetMonster: TargetHudInfo | null;
  bannerMessage: string | null;
  options: GameOptions;
  minimap: MinimapSnapshot;
}

export interface ShopPlacement {
  itemId: string;
  gx: number;
  gy: number;
}

export type VendorId = 'barmaid' | 'blacksmith' | 'dervin';

export interface HeldCursorItem {
  source: 'grid' | 'equip';
  uid?: string;
  equipSlot?: EquipSlot;
  itemId: string;
  upgradeLevel: number;
  quantity: number;
}
