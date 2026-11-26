import { ITEMS, MAPS, MONSTERS, SKILLS, xpRequiredForLevel } from './catalog';
import {
  canPlaceInGrid,
  findFirstFreeCell,
  getItemFootprint,
  moveItemInGrid,
  PLAYER_GRID_COLS,
  PLAYER_GRID_ROWS,
} from './grid';
import {
  ActiveBuffs,
  CharacterAttributes,
  ComputedStats,
  EquipSlot,
  EquipmentUpgrades,
  GridInventoryItem,
  ItemDefinition,
  MapId,
  MonsterKind,
  PlayerClass,
  PlayerState,
  PotionHotkeys,
  SkillId,
} from './types';

let nextUidCounter = 1;
export function generateItemUid(): string {
  nextUidCounter += 1;
  return `itm_${nextUidCounter}_${Math.floor(Math.random() * 10000)}`;
}

export function sanitizeCharacterName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim();
  return (cleaned || 'Traveler').slice(0, 10);
}

export function createInitialEquipmentUpgrades(): EquipmentUpgrades {
  return {
    weapon: 0,
    helm: 0,
    armor: 0,
    pants: 0,
    gloves: 0,
    ring1: 0,
    ring2: 0,
    pendant: 0,
  };
}

export function createInitialPlayerState(
  name = 'Traveler',
  playerClass: PlayerClass = 'knight',
  colorVariant?: { torso: number; pants: number; hair: number }
): PlayerState {
  const isWizard = playerClass === 'wizard';
  const baseHp = isWizard ? 85 : 110;
  const baseMp = isWizard ? 70 : 40;

  return {
    name: sanitizeCharacterName(name),
    playerClass,
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    hp: baseHp,
    maxHp: baseHp,
    mp: baseMp,
    maxMp: baseMp,
    gold: 0,
    colorVariant: colorVariant ?? {
      torso: 0,
      pants: 0,
      hair: 0,
    },
    attributes: {
      str: 10,
      agi: 10,
      vit: 10,
      ene: 10,
      statPoints: 0,
    },
    equipment: {
      weapon: isWizard ? 'wizard_staff' : 'short_sword',
      helm: null,
      armor: null,
      pants: null,
      gloves: null,
      ring1: null,
      ring2: null,
      pendant: null,
    },
    equipmentUpgrades: createInitialEquipmentUpgrades(),
    inventory: [],
    learnedSkills: isWizard ? [] : ['heavy_strike'],
    skillSlots: isWizard
      ? [null, null, null, null]
      : ['heavy_strike', null, null, null],
    selectedSkillSlot: 0,
    potionHotkeys: {
      q: null,
      e: null,
      r: null,
      g: null,
    },
    kills: 0,
  };
}

export function createInitialBuffs(): ActiveBuffs {
  return {
    atkBonus: 0,
    atkRemaining: 0,
    defBonus: 0,
    defRemaining: 0,
  };
}

export interface EffectiveItemStats {
  minDmg: number;
  maxDmg: number;
  attackRate: number;
  defense: number;
  defenseRate: number;
  meleeDefense: number;
  rangedDefense: number;
  reflectPercent: number;
  bonusAtk: number;
  bonusMaxHp: number;
  bonusMaxMp: number;
  bonusManaRegen: number;
}

export function isUpgradeableGear(def: ItemDefinition): boolean {
  return (
    def.category === 'weapon' ||
    def.category === 'helm' ||
    def.category === 'armor' ||
    def.category === 'pants' ||
    def.category === 'gloves'
  );
}

export function getItemEffectiveStats(
  itemId: string,
  upgradeLevel = 0
): EffectiveItemStats {
  const def = ITEMS[itemId];
  if (!def) {
    return {
      minDmg: 0,
      maxDmg: 0,
      attackRate: 0,
      defense: 0,
      defenseRate: 0,
      meleeDefense: 0,
      rangedDefense: 0,
      reflectPercent: 0,
      bonusAtk: 0,
      bonusMaxHp: 0,
      bonusMaxMp: 0,
      bonusManaRegen: 0,
    };
  }

  const lvl = Math.max(0, Math.min(10, Math.floor(upgradeLevel)));
  const isWeapon = def.category === 'weapon';
  const isArmorPiece =
    def.category === 'helm' ||
    def.category === 'armor' ||
    def.category === 'pants' ||
    def.category === 'gloves';

  return {
    minDmg: (def.minDmg ?? 0) + (isWeapon ? lvl * 2 : 0),
    maxDmg: (def.maxDmg ?? 0) + (isWeapon ? lvl * 3 : 0),
    attackRate: (def.attackRate ?? 0) + (isWeapon ? lvl * 4 : 0),
    defense: (def.defense ?? 0) + (isArmorPiece ? lvl * 2 : 0),
    defenseRate: (def.defenseRate ?? 0) + (isArmorPiece ? lvl * 4 : 0),
    meleeDefense:
      (def.meleeDefense ?? 0) +
      (isArmorPiece && def.meleeDefense ? Math.floor(lvl / 2) : 0),
    rangedDefense:
      (def.rangedDefense ?? 0) +
      (isArmorPiece && def.rangedDefense ? Math.floor(lvl / 2) : 0),
    reflectPercent:
      (def.reflectPercent ?? 0) +
      (isArmorPiece && def.reflectPercent ? lvl : 0),
    bonusAtk:
      (def.bonusAtk ?? 0) +
      ((isArmorPiece || isWeapon) && def.bonusAtk ? lvl : 0),
    bonusMaxHp:
      (def.bonusMaxHp ?? 0) +
      (isArmorPiece && def.bonusMaxHp ? lvl * 4 : 0),
    bonusMaxMp:
      (def.bonusMaxMp ?? 0) +
      ((isArmorPiece || isWeapon) && def.bonusMaxMp ? lvl * 3 : 0),
    bonusManaRegen: def.bonusManaRegen ?? 0,
  };
}

export function getItemSellPrice(itemId: string, upgradeLevel = 0): number {
  const def = ITEMS[itemId];
  if (!def) return 0;
  const lvl = Math.max(0, Math.floor(upgradeLevel));
  return def.sellPrice + Math.round(def.sellPrice * 0.2 * lvl);
}

function getEquippedEntries(
  player: PlayerState
): { slot: EquipSlot; def: ItemDefinition; upgradeLevel: number }[] {
  const slots: EquipSlot[] = [
    'weapon',
    'helm',
    'armor',
    'pants',
    'gloves',
    'ring1',
    'ring2',
    'pendant',
  ];
  const entries: { slot: EquipSlot; def: ItemDefinition; upgradeLevel: number }[] =
    [];
  for (const slot of slots) {
    const id = player.equipment[slot];
    if (id && ITEMS[id]) {
      entries.push({
        slot,
        def: ITEMS[id],
        upgradeLevel: player.equipmentUpgrades?.[slot] ?? 0,
      });
    }
  }
  return entries;
}

export function computePlayerStats(
  player: PlayerState,
  buffs: ActiveBuffs
): ComputedStats {
  const weaponId =
    ITEMS[player.equipment.weapon]?.id ??
    (player.playerClass === 'wizard' ? 'wizard_staff' : 'short_sword');
  const weapon = ITEMS[weaponId];
  const weaponUpgrade = player.equipmentUpgrades?.weapon ?? 0;
  const weaponEff = getItemEffectiveStats(weaponId, weaponUpgrade);
  const equipped = getEquippedEntries(player);

  const strExtra = Math.max(0, player.attributes.str - 10);
  const agiExtra = Math.max(0, player.attributes.agi - 10);
  const vitExtra = Math.max(0, player.attributes.vit - 10);
  const eneExtra = Math.max(0, player.attributes.ene - 10);

  const attrMinAtk =
    player.playerClass === 'knight'
      ? Math.floor(strExtra * 0.65)
      : Math.floor(eneExtra * 0.65 + strExtra * 0.2);
  const attrMaxAtk =
    player.playerClass === 'knight'
      ? Math.floor(strExtra * 0.9)
      : Math.floor(eneExtra * 0.9 + strExtra * 0.25);

  let gearBonusAtk = 0;
  let gearAttackRate = 0;
  let gearDefense = 0;
  let gearDefenseRate = 0;
  let meleeDefense = 0;
  let rangedDefense = 0;
  let reflectPercent = 0;
  let gearBonusHp = 0;
  let gearBonusMp = 0;
  let gearManaRegen = 0;

  for (const { def, upgradeLevel } of equipped) {
    const eff = getItemEffectiveStats(def.id, upgradeLevel);
    gearBonusAtk += eff.bonusAtk;
    gearAttackRate += eff.attackRate;
    gearDefense += eff.defense;
    gearDefenseRate += eff.defenseRate;
    meleeDefense += eff.meleeDefense;
    rangedDefense += eff.rangedDefense;
    reflectPercent += eff.reflectPercent;
    gearBonusHp += eff.bonusMaxHp;
    gearBonusMp += eff.bonusMaxMp;
    gearManaRegen += eff.bonusManaRegen;
  }

  const agiDef = Math.floor(agiExtra * 0.45);
  const agiAtkSpeed = Math.min(0.45, agiExtra * 0.012);

  const minAtk =
    (weaponEff.minDmg || 8) + attrMinAtk + gearBonusAtk + buffs.atkBonus;
  const maxAtk =
    (weaponEff.maxDmg || 11) + attrMaxAtk + gearBonusAtk + buffs.atkBonus;

  const attackRate =
    gearAttackRate +
    Math.floor(agiExtra * 1.4) +
    Math.floor(player.level * 1.5) +
    buffs.atkBonus;
  const defense = gearDefense + agiDef + buffs.defBonus;
  const defenseRate =
    gearDefenseRate +
    Math.floor(agiExtra * 1.6) +
    Math.floor(player.level * 1.2) +
    buffs.defBonus;
  const maxHp = player.maxHp + vitExtra * 8 + gearBonusHp;
  const maxMp = player.maxMp + eneExtra * 6 + gearBonusMp;
  const manaRegenPerSec = 1.2 + eneExtra * 0.14 + gearManaRegen;

  return {
    minAtk,
    maxAtk,
    attackRate,
    defense,
    defenseRate,
    meleeDefense,
    rangedDefense,
    reflectPercent: Math.min(60, reflectPercent),
    maxHp,
    maxMp,
    manaRegenPerSec,
    attackSpeed: (weapon.attackSpeed ?? 1.0) + agiAtkSpeed,
    withering: Boolean(weapon.withering),
    isRangedStaff: Boolean(weapon.isRangedStaff),
  };
}

export function rollWeaponDamage(
  player: PlayerState,
  buffs: ActiveBuffs,
  rng: () => number = Math.random,
  isHeavySkill = false
): { damage: number; witheringTriggered: boolean; witherExtraDamage: number } {
  const stats = computePlayerStats(player, buffs);
  const baseRoll =
    stats.minAtk + Math.floor(rng() * (stats.maxAtk - stats.minAtk + 1));
  const multiplier = isHeavySkill ? 1.65 : 1.0;
  let damage = Math.max(1, Math.round(baseRoll * multiplier));
  let witherExtraDamage = 0;

  if (stats.withering) {
    witherExtraDamage = Math.round(5 + player.level * 1.5);
    damage += witherExtraDamage;
  }

  return {
    damage,
    witheringTriggered: stats.withering,
    witherExtraDamage,
  };
}

export function rollSpellDamage(
  player: PlayerState,
  buffs: ActiveBuffs,
  skillId: SkillId,
  rng: () => number = Math.random
): number {
  const stats = computePlayerStats(player, buffs);
  const baseRoll =
    stats.minAtk + Math.floor(rng() * (stats.maxAtk - stats.minAtk + 1));
  const eneScale = Math.floor(Math.max(0, player.attributes.ene - 10) * 0.55);

  switch (skillId) {
    case 'frostbite':
      return Math.max(8, Math.round(baseRoll * 1.25 + eneScale + 4));
    case 'flames':
      return Math.max(12, Math.round(baseRoll * 1.75 + eneScale + 8));
    case 'energy_beam':
      return Math.max(14, Math.round(baseRoll * 1.9 + eneScale + 10));
    case 'poison':
      return Math.max(7, Math.round(baseRoll * 1.05 + eneScale + 3));
    case 'twisting_slash':
      return Math.max(9, Math.round(baseRoll * 1.45));
    case 'death_stab':
      return Math.max(14, Math.round(baseRoll * 2.15));
    case 'rageful_blow':
      return Math.max(13, Math.round(baseRoll * 1.95));
    case 'heavy_strike':
    default:
      return Math.max(10, Math.round(baseRoll * 1.65));
  }
}

export function calculateIncomingDamage(
  rawMonsterDmg: number,
  statsOrDef: ComputedStats | number,
  attackCategory: 'melee' | 'ranged' = 'melee'
): { damageTaken: number; reflectedDamage: number } {
  const totalDef =
    typeof statsOrDef === 'number'
      ? statsOrDef
      : statsOrDef.defense +
        (attackCategory === 'melee'
          ? statsOrDef.meleeDefense
          : statsOrDef.rangedDefense);

  const reflectPct =
    typeof statsOrDef === 'number' ? 0 : statsOrDef.reflectPercent;

  const mitigated = rawMonsterDmg - Math.floor(totalDef * 0.65);
  const damageTaken = Math.max(1, mitigated);
  const reflectedDamage =
    reflectPct > 0
      ? Math.max(1, Math.round((rawMonsterDmg * reflectPct) / 100))
      : 0;

  return { damageTaken, reflectedDamage };
}

export function calculateMonsterHitDamage(
  rawPlayerDmg: number,
  monsterDefense: number
): number {
  return Math.max(1, rawPlayerDmg - Math.floor(monsterDefense * 0.5));
}

export function rollMonsterLoot(
  kind: MonsterKind,
  rng: () => number = Math.random
): { gold: number; itemId: string | null } {
  const def = MONSTERS[kind];

  // Very rare jewel or Box of Luck drop across all monsters
  const specialRoll = rng();
  if (def.jewelDropChance > 0 && specialRoll < def.jewelDropChance) {
    const jewelId = rng() < 0.6 ? 'jewel_of_bless' : 'jewel_of_soul';
    return { gold: 0, itemId: jewelId };
  }
  if (
    def.boxOfLuckChance > 0 &&
    specialRoll < def.jewelDropChance + def.boxOfLuckChance
  ) {
    return { gold: 0, itemId: 'box_of_luck' };
  }

  const dropItemRoll = rng();
  if (dropItemRoll < def.dropChance && def.dropTable.length > 0) {
    const totalWeight = def.dropTable.reduce((acc, entry) => acc + entry.weight, 0);
    let pick = rng() * totalWeight;
    for (const entry of def.dropTable) {
      pick -= entry.weight;
      if (pick <= 0) {
        return { gold: 0, itemId: entry.itemId };
      }
    }
    return { gold: 0, itemId: def.dropTable[0].itemId };
  }

  const gold =
    def.goldMin + Math.floor(rng() * (def.goldMax - def.goldMin + 1));
  return { gold, itemId: null };
}

export function openBoxOfLuck(
  player: PlayerState,
  uid: string,
  rng: () => number = Math.random
): {
  ok: boolean;
  nextPlayer: PlayerState;
  message: string;
  rewardGold?: number;
  rewardItemId?: string;
} {
  const entry = player.inventory.find((e) => e.uid === uid);
  if (!entry || entry.itemId !== 'box_of_luck') {
    return { ok: false, nextPlayer: player, message: 'Box of Luck not found.' };
  }

  // Remove the 1x1 box first so a 1x1 unique ring/pendant always fits in its place
  const remainingInventory = player.inventory.filter((e) => e.uid !== uid);
  const rewardRoll = rng();

  if (rewardRoll >= 0.72) {
    const uniqueId = rng() < 0.5 ? 'ring_of_luck' : 'pendant_of_lightning';
    const added = addItemToGridInventory(remainingInventory, uniqueId, 1);
    if (added.ok) {
      const def = ITEMS[uniqueId];
      return {
        ok: true,
        nextPlayer: {
          ...player,
          inventory: added.inventory,
        },
        rewardItemId: uniqueId,
        message: `Box of Luck revealed ${def?.name ?? uniqueId}!`,
      };
    }
  }

  const goldFound = 120 + Math.floor(rng() * 181);
  return {
    ok: true,
    nextPlayer: {
      ...player,
      gold: player.gold + goldFound,
      inventory: remainingInventory,
    },
    rewardGold: goldFound,
    message: `Box of Luck granted ${goldFound} Gold!`,
  };
}

export function grantExperience(
  player: PlayerState,
  xpAmount: number
): { nextPlayer: PlayerState; leveledUp: boolean; levelsGained: number } {
  let level = player.level;
  let xp = player.xp + xpAmount;
  let xpToNext = player.xpToNext;
  let maxHp = player.maxHp;
  let maxMp = player.maxMp;
  let statPoints = player.attributes.statPoints;
  let levelsGained = 0;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    levelsGained += 1;
    xpToNext = xpRequiredForLevel(level);
    maxHp += 14;
    maxMp += 6;
    statPoints += 7; // 7 attribute points per level
  }

  let nextPlayer: PlayerState = {
    ...player,
    level,
    xp,
    xpToNext,
    maxHp,
    maxMp,
    attributes: {
      ...player.attributes,
      statPoints,
    },
  };

  if (levelsGained > 0) {
    const statsAfter = computePlayerStats(nextPlayer, createInitialBuffs());
    nextPlayer = {
      ...nextPlayer,
      hp: statsAfter.maxHp,
      mp: statsAfter.maxMp,
    };
  }

  return {
    nextPlayer,
    leveledUp: levelsGained > 0,
    levelsGained,
  };
}

export function allocateStatPoint(
  player: PlayerState,
  stat: keyof Pick<CharacterAttributes, 'str' | 'agi' | 'vit' | 'ene'>
): { ok: boolean; nextPlayer: PlayerState } {
  if (player.attributes.statPoints <= 0) {
    return { ok: false, nextPlayer: player };
  }

  const prevStats = computePlayerStats(player, createInitialBuffs());
  const nextAttrs: CharacterAttributes = {
    ...player.attributes,
    [stat]: player.attributes[stat] + 1,
    statPoints: player.attributes.statPoints - 1,
  };
  let nextPlayer: PlayerState = {
    ...player,
    attributes: nextAttrs,
  };
  const nextStats = computePlayerStats(nextPlayer, createInitialBuffs());
  const hpGain = Math.max(0, nextStats.maxHp - prevStats.maxHp);
  const mpGain = Math.max(0, nextStats.maxMp - prevStats.maxMp);

  nextPlayer = {
    ...nextPlayer,
    hp: Math.min(nextStats.maxHp, nextPlayer.hp + hpGain),
    mp: Math.min(nextStats.maxMp, nextPlayer.mp + mpGain),
  };

  return { ok: true, nextPlayer };
}

function autoBindPotionHotkeys(
  hotkeys: PotionHotkeys,
  itemId: string
): PotionHotkeys {
  const next = { ...hotkeys };
  if (itemId === 'health_potion') {
    next.q = 'health_potion';
  } else if (itemId === 'mana_potion') {
    next.e = 'mana_potion';
  }
  return next;
}

export function addItemToGridInventory(
  inventory: GridInventoryItem[],
  itemId: string,
  quantity = 1,
  upgradeLevel = 0
): { ok: boolean; inventory: GridInventoryItem[]; reason?: string } {
  const def = ITEMS[itemId];
  if (!def) {
    return { ok: false, inventory, reason: 'Unknown item.' };
  }

  // Potions stack inside existing potion slot up to 20 per cell
  if (def.category === 'potion') {
    const existing = inventory.find(
      (entry) => entry.itemId === itemId && entry.quantity < 20
    );
    if (existing) {
      const updated = inventory.map((entry) =>
        entry.uid === existing.uid
          ? { ...entry, quantity: entry.quantity + quantity }
          : entry
      );
      return { ok: true, inventory: updated };
    }
  }

  const next = [...inventory];
  const stacks = def.category === 'potion' ? 1 : quantity;
  for (let i = 0; i < stacks; i++) {
    const fp = getItemFootprint(itemId);
    const cell = findFirstFreeCell(
      next,
      PLAYER_GRID_COLS,
      PLAYER_GRID_ROWS,
      fp.w,
      fp.h
    );
    if (!cell) {
      return {
        ok: false,
        inventory,
        reason: 'Inventory grid is full (8x8).',
      };
    }
    next.push({
      uid: generateItemUid(),
      itemId,
      quantity: def.category === 'potion' ? quantity : 1,
      gx: cell.gx,
      gy: cell.gy,
      ...(upgradeLevel > 0 && def.category !== 'potion' ? { upgradeLevel } : {}),
    });
  }

  return { ok: true, inventory: next };
}

export function grantLootItemToPlayer(
  player: PlayerState,
  itemId: string,
  quantity = 1
): { ok: boolean; nextPlayer: PlayerState; reason?: string } {
  const added = addItemToGridInventory(player.inventory, itemId, quantity);
  if (!added.ok) {
    return { ok: false, nextPlayer: player, reason: added.reason };
  }
  return {
    ok: true,
    nextPlayer: {
      ...player,
      inventory: added.inventory,
      potionHotkeys: autoBindPotionHotkeys(player.potionHotkeys, itemId),
    },
  };
}

export function buyShopItem(
  player: PlayerState,
  itemId: string
): { ok: boolean; reason?: string; nextPlayer: PlayerState } {
  const item = ITEMS[itemId];
  if (!item) {
    return { ok: false, reason: 'Item not found.', nextPlayer: player };
  }
  if (player.gold < item.price) {
    return { ok: false, reason: 'Not enough Gold.', nextPlayer: player };
  }

  const added = addItemToGridInventory(player.inventory, itemId, 1);
  if (!added.ok) {
    return { ok: false, reason: added.reason ?? 'Bag is full.', nextPlayer: player };
  }

  return {
    ok: true,
    nextPlayer: {
      ...player,
      gold: player.gold - item.price,
      inventory: added.inventory,
      potionHotkeys: autoBindPotionHotkeys(player.potionHotkeys, itemId),
    },
  };
}

export function checkItemRequirements(
  attributes: CharacterAttributes,
  item: ItemDefinition
): { ok: boolean; missing: string[]; reason?: string } {
  const req = item.requirements;
  if (!req) return { ok: true, missing: [] };
  const missing: string[] = [];
  if (req.str && attributes.str < req.str) missing.push(`${req.str} STR`);
  if (req.agi && attributes.agi < req.agi) missing.push(`${req.agi} AGI`);
  if (req.vit && attributes.vit < req.vit) missing.push(`${req.vit} VIT`);
  if (req.ene && attributes.ene < req.ene) missing.push(`${req.ene} ENE`);
  if (missing.length > 0) {
    return {
      ok: false,
      missing,
      reason: `Requires ${missing.join(', ')} to use ${item.name}.`,
    };
  }
  return { ok: true, missing: [] };
}

export function canEquipItem(
  playerOrClass: PlayerState | PlayerClass,
  item: ItemDefinition
): { ok: boolean; reason?: string } {
  const playerClass =
    typeof playerOrClass === 'string' ? playerOrClass : playerOrClass.playerClass;

  const equippableCategories = [
    'weapon',
    'helm',
    'armor',
    'pants',
    'gloves',
    'ring',
    'pendant',
  ];
  if (!equippableCategories.includes(item.category)) {
    return { ok: false, reason: 'Item cannot be equipped.' };
  }
  if (item.allowedClass !== 'both' && item.allowedClass !== playerClass) {
    const className = playerClass === 'knight' ? 'Knights' : 'Wizards';
    return {
      ok: false,
      reason: `${className} cannot use ${item.name}.`,
    };
  }
  if (typeof playerOrClass !== 'string') {
    const reqCheck = checkItemRequirements(playerOrClass.attributes, item);
    if (!reqCheck.ok) {
      return { ok: false, reason: reqCheck.reason };
    }
  }
  return { ok: true };
}

export function getValidEquipSlots(item: ItemDefinition): EquipSlot[] {
  switch (item.category) {
    case 'weapon':
      return ['weapon'];
    case 'helm':
      return ['helm'];
    case 'armor':
      return ['armor'];
    case 'pants':
      return ['pants'];
    case 'gloves':
      return ['gloves'];
    case 'ring':
      return ['ring1', 'ring2'];
    case 'pendant':
      return ['pendant'];
    default:
      return [];
  }
}

export function equipItemToSlot(
  player: PlayerState,
  uid: string,
  preferredSlot?: EquipSlot
): { ok: boolean; nextPlayer: PlayerState; reason?: string } {
  const entry = player.inventory.find((e) => e.uid === uid);
  if (!entry) {
    return { ok: false, nextPlayer: player, reason: 'Item not found in bag.' };
  }
  const def = ITEMS[entry.itemId];
  if (!def) {
    return { ok: false, nextPlayer: player, reason: 'Invalid item.' };
  }

  const equipCheck = canEquipItem(player, def);
  if (!equipCheck.ok) {
    return { ok: false, nextPlayer: player, reason: equipCheck.reason };
  }

  const validSlots = getValidEquipSlots(def);
  let targetSlot: EquipSlot | undefined = preferredSlot;
  if (targetSlot && !validSlots.includes(targetSlot)) {
    return {
      ok: false,
      nextPlayer: player,
      reason: `${def.name} cannot be placed in that slot.`,
    };
  }
  if (!targetSlot) {
    if (def.category === 'ring') {
      targetSlot = !player.equipment.ring1
        ? 'ring1'
        : !player.equipment.ring2
          ? 'ring2'
          : 'ring1';
    } else {
      targetSlot = validSlots[0];
    }
  }
  if (!targetSlot) {
    return { ok: false, nextPlayer: player, reason: 'No valid equipment slot.' };
  }

  // Remove new item from grid first
  let nextInventory = player.inventory.filter((e) => e.uid !== uid);
  const prevItemId = player.equipment[targetSlot];
  const prevUpgrade = player.equipmentUpgrades?.[targetSlot] ?? 0;

  // If swapping an existing equipped item back into the grid, try original cell first, then first free cell
  if (prevItemId) {
    const prevFp = getItemFootprint(prevItemId);
    if (
      canPlaceInGrid(
        nextInventory,
        PLAYER_GRID_COLS,
        PLAYER_GRID_ROWS,
        entry.gx,
        entry.gy,
        prevFp.w,
        prevFp.h
      )
    ) {
      nextInventory.push({
        uid: generateItemUid(),
        itemId: prevItemId,
        quantity: 1,
        gx: entry.gx,
        gy: entry.gy,
        ...(prevUpgrade > 0 ? { upgradeLevel: prevUpgrade } : {}),
      });
    } else {
      const added = addItemToGridInventory(
        nextInventory,
        prevItemId,
        1,
        prevUpgrade
      );
      if (!added.ok) {
        return {
          ok: false,
          nextPlayer: player,
          reason: 'Not enough grid space to swap equipped gear.',
        };
      }
      nextInventory = added.inventory;
    }
  }

  const nextEquipment = {
    ...player.equipment,
    [targetSlot]: def.id,
  };
  const nextUpgrades: EquipmentUpgrades = {
    ...(player.equipmentUpgrades ?? createInitialEquipmentUpgrades()),
    [targetSlot]: entry.upgradeLevel ?? 0,
  };

  let nextPlayer: PlayerState = {
    ...player,
    equipment: nextEquipment,
    equipmentUpgrades: nextUpgrades,
    inventory: nextInventory,
  };

  const statsAfter = computePlayerStats(nextPlayer, createInitialBuffs());
  nextPlayer = {
    ...nextPlayer,
    hp: Math.min(nextPlayer.hp, statsAfter.maxHp),
    mp: Math.min(nextPlayer.mp, statsAfter.maxMp),
  };

  return { ok: true, nextPlayer };
}

export function unequipSlotToGrid(
  player: PlayerState,
  slot: EquipSlot,
  targetX?: number,
  targetY?: number
): { ok: boolean; nextPlayer: PlayerState; reason?: string } {
  if (slot === 'weapon') {
    return {
      ok: false,
      nextPlayer: player,
      reason: 'Equip another weapon to swap your active weapon.',
    };
  }
  const itemId = player.equipment[slot];
  if (!itemId) {
    return { ok: false, nextPlayer: player, reason: 'Slot is empty.' };
  }

  const upgradeLevel = player.equipmentUpgrades?.[slot] ?? 0;
  const fp = getItemFootprint(itemId);
  let nextInventory = [...player.inventory];

  if (targetX !== undefined && targetY !== undefined) {
    if (
      !canPlaceInGrid(
        nextInventory,
        PLAYER_GRID_COLS,
        PLAYER_GRID_ROWS,
        targetX,
        targetY,
        fp.w,
        fp.h
      )
    ) {
      return {
        ok: false,
        nextPlayer: player,
        reason: 'Target grid cells are blocked.',
      };
    }
    nextInventory.push({
      uid: generateItemUid(),
      itemId,
      quantity: 1,
      gx: targetX,
      gy: targetY,
      ...(upgradeLevel > 0 ? { upgradeLevel } : {}),
    });
  } else {
    const added = addItemToGridInventory(
      nextInventory,
      itemId,
      1,
      upgradeLevel
    );
    if (!added.ok) {
      return { ok: false, nextPlayer: player, reason: added.reason };
    }
    nextInventory = added.inventory;
  }

  let nextPlayer: PlayerState = {
    ...player,
    equipment: {
      ...player.equipment,
      [slot]: null,
    },
    equipmentUpgrades: {
      ...(player.equipmentUpgrades ?? createInitialEquipmentUpgrades()),
      [slot]: 0,
    },
    inventory: nextInventory,
  };

  const statsAfter = computePlayerStats(nextPlayer, createInitialBuffs());
  nextPlayer = {
    ...nextPlayer,
    hp: Math.min(nextPlayer.hp, statsAfter.maxHp),
    mp: Math.min(nextPlayer.mp, statsAfter.maxMp),
  };

  return { ok: true, nextPlayer };
}

export function movePlayerGridItem(
  player: PlayerState,
  uid: string,
  targetX: number,
  targetY: number
): { ok: boolean; nextPlayer: PlayerState } {
  const res = moveItemInGrid(
    player.inventory,
    PLAYER_GRID_COLS,
    PLAYER_GRID_ROWS,
    uid,
    targetX,
    targetY
  );
  if (!res.ok) return { ok: false, nextPlayer: player };
  return {
    ok: true,
    nextPlayer: {
      ...player,
      inventory: res.items,
    },
  };
}

export function sellInventoryItem(
  player: PlayerState,
  uid: string
): { ok: boolean; nextPlayer: PlayerState; goldEarned: number } {
  const entry = player.inventory.find((e) => e.uid === uid);
  if (!entry) {
    return { ok: false, nextPlayer: player, goldEarned: 0 };
  }
  const def = ITEMS[entry.itemId];
  if (!def) {
    return { ok: false, nextPlayer: player, goldEarned: 0 };
  }

  const goldEarned = getItemSellPrice(entry.itemId, entry.upgradeLevel ?? 0);
  const nextInventory =
    entry.quantity > 1
      ? player.inventory.map((e) =>
          e.uid === uid ? { ...e, quantity: e.quantity - 1 } : e
        )
      : player.inventory.filter((e) => e.uid !== uid);

  return {
    ok: true,
    goldEarned,
    nextPlayer: {
      ...player,
      gold: player.gold + goldEarned,
      inventory: nextInventory,
    },
  };
}

export function learnSpellBook(
  player: PlayerState,
  uid: string
): { ok: boolean; nextPlayer: PlayerState; message: string } {
  const entry = player.inventory.find((e) => e.uid === uid);
  if (!entry) {
    return { ok: false, nextPlayer: player, message: 'Skill item not found.' };
  }
  const def = ITEMS[entry.itemId];
  if (!def || def.category !== 'spellbook' || !def.teachesSkillId) {
    return {
      ok: false,
      nextPlayer: player,
      message: 'Not a skill scroll or orb.',
    };
  }
  if (def.allowedClass !== 'both' && def.allowedClass !== player.playerClass) {
    return {
      ok: false,
      nextPlayer: player,
      message:
        def.allowedClass === 'knight'
          ? 'Only Knights can absorb Skill Orbs.'
          : 'Only Wizards can study arcane scrolls.',
    };
  }
  const reqCheck = checkItemRequirements(player.attributes, def);
  if (!reqCheck.ok) {
    return {
      ok: false,
      nextPlayer: player,
      message: reqCheck.reason ?? 'Attribute requirements not met.',
    };
  }
  const skillId = def.teachesSkillId;
  if (player.learnedSkills.includes(skillId)) {
    return {
      ok: false,
      nextPlayer: player,
      message: `Already learned ${SKILLS[skillId]?.name ?? skillId}.`,
    };
  }

  const nextInventory =
    entry.quantity > 1
      ? player.inventory.map((e) =>
          e.uid === uid ? { ...e, quantity: e.quantity - 1 } : e
        )
      : player.inventory.filter((e) => e.uid !== uid);

  return {
    ok: true,
    nextPlayer: {
      ...player,
      learnedSkills: [...player.learnedSkills, skillId],
      inventory: nextInventory,
    },
    message: `Learned ${SKILLS[skillId]?.name ?? skillId}! Open Skills [X] to link it.`,
  };
}

export function linkSkillToSlot(
  player: PlayerState,
  skillId: SkillId,
  slotIndex: number
): { ok: boolean; nextPlayer: PlayerState; message?: string } {
  if (slotIndex < 0 || slotIndex > 3) {
    return { ok: false, nextPlayer: player, message: 'Invalid skill slot.' };
  }
  if (!player.learnedSkills.includes(skillId)) {
    return {
      ok: false,
      nextPlayer: player,
      message: 'You have not learned that skill yet.',
    };
  }
  const nextSlots = [...player.skillSlots];
  nextSlots[slotIndex] = skillId;
  return {
    ok: true,
    nextPlayer: {
      ...player,
      skillSlots: nextSlots,
    },
    message: `${SKILLS[skillId].name} linked to Slot ${slotIndex + 1}`,
  };
}

export function selectSkillSlot(
  player: PlayerState,
  slotIndex: number
): { ok: boolean; nextPlayer: PlayerState } {
  if (slotIndex < 0 || slotIndex > 3) {
    return { ok: false, nextPlayer: player };
  }
  if (player.selectedSkillSlot === slotIndex) {
    return { ok: true, nextPlayer: player };
  }
  return {
    ok: true,
    nextPlayer: {
      ...player,
      selectedSkillSlot: slotIndex,
    },
  };
}

export function getJewelUpgradeChance(currentLevel: number): number {
  return Math.max(0.5, Number((0.95 - currentLevel * 0.05).toFixed(2)));
}

export function canApplyJewelToItem(
  jewelItemId: string,
  targetItemId: string,
  currentLevel: number
): { ok: boolean; reason?: string; maxLevel?: number } {
  const jewelDef = ITEMS[jewelItemId];
  const targetDef = ITEMS[targetItemId];
  if (!jewelDef || jewelDef.category !== 'jewel' || !jewelDef.jewelMaxLevel) {
    return { ok: false, reason: 'Invalid Jewel.' };
  }
  if (!targetDef || !isUpgradeableGear(targetDef)) {
    return {
      ok: false,
      reason: 'Jewels can only upgrade weapons and armor.',
    };
  }
  if (currentLevel >= jewelDef.jewelMaxLevel) {
    return {
      ok: false,
      reason: `${jewelDef.name} cannot upgrade past +${jewelDef.jewelMaxLevel}.`,
      maxLevel: jewelDef.jewelMaxLevel,
    };
  }
  return { ok: true, maxLevel: jewelDef.jewelMaxLevel };
}

function resolveJewelUpgradeOutcome(
  currentLevel: number,
  rng: () => number
): { success: boolean; nextLevel: number } {
  const chance = getJewelUpgradeChance(currentLevel);
  if (rng() < chance) {
    return { success: true, nextLevel: currentLevel + 1 };
  }
  // Failure rule: before +5 resets to +0, at/after +5 drops to +4
  return { success: false, nextLevel: currentLevel < 5 ? 0 : 4 };
}

export function applyJewelUpgradeOnBagItem(
  player: PlayerState,
  jewelUid: string,
  targetUid: string,
  rng: () => number = Math.random
): {
  ok: boolean;
  upgraded?: boolean;
  nextLevel?: number;
  nextPlayer: PlayerState;
  message: string;
} {
  if (jewelUid === targetUid) {
    return {
      ok: false,
      nextPlayer: player,
      message: 'Select a weapon or armor piece to upgrade.',
    };
  }
  const jewelEntry = player.inventory.find((e) => e.uid === jewelUid);
  const targetEntry = player.inventory.find((e) => e.uid === targetUid);
  if (!jewelEntry || !targetEntry) {
    return {
      ok: false,
      nextPlayer: player,
      message: 'Jewel or target item missing.',
    };
  }
  const currentLevel = targetEntry.upgradeLevel ?? 0;
  const check = canApplyJewelToItem(
    jewelEntry.itemId,
    targetEntry.itemId,
    currentLevel
  );
  if (!check.ok) {
    return {
      ok: false,
      nextPlayer: player,
      message: check.reason ?? 'Cannot apply jewel.',
    };
  }

  const targetDef = ITEMS[targetEntry.itemId];
  const outcome = resolveJewelUpgradeOutcome(currentLevel, rng);
  const nextInventory = player.inventory
    .filter((e) => e.uid !== jewelUid)
    .map((e) =>
      e.uid === targetUid
        ? {
            ...e,
            upgradeLevel: outcome.nextLevel > 0 ? outcome.nextLevel : undefined,
          }
        : e
    );

  const message = outcome.success
    ? `${targetDef.name} upgraded to +${outcome.nextLevel}!`
    : `${targetDef.name} upgrade failed! Reset to +${outcome.nextLevel}.`;

  return {
    ok: true,
    upgraded: outcome.success,
    nextLevel: outcome.nextLevel,
    nextPlayer: {
      ...player,
      inventory: nextInventory,
    },
    message,
  };
}

export function applyJewelUpgradeOnEquippedSlot(
  player: PlayerState,
  jewelUid: string,
  slot: EquipSlot,
  rng: () => number = Math.random
): {
  ok: boolean;
  upgraded?: boolean;
  nextLevel?: number;
  nextPlayer: PlayerState;
  message: string;
} {
  const jewelEntry = player.inventory.find((e) => e.uid === jewelUid);
  const targetItemId = player.equipment[slot];
  if (!jewelEntry || !targetItemId) {
    return {
      ok: false,
      nextPlayer: player,
      message: 'Jewel or equipped item missing.',
    };
  }
  const currentLevel = player.equipmentUpgrades?.[slot] ?? 0;
  const check = canApplyJewelToItem(
    jewelEntry.itemId,
    targetItemId,
    currentLevel
  );
  if (!check.ok) {
    return {
      ok: false,
      nextPlayer: player,
      message: check.reason ?? 'Cannot apply jewel.',
    };
  }

  const targetDef = ITEMS[targetItemId];
  const outcome = resolveJewelUpgradeOutcome(currentLevel, rng);
  const nextInventory = player.inventory.filter((e) => e.uid !== jewelUid);
  const nextUpgrades: EquipmentUpgrades = {
    ...(player.equipmentUpgrades ?? createInitialEquipmentUpgrades()),
    [slot]: outcome.nextLevel,
  };

  let nextPlayer: PlayerState = {
    ...player,
    equipmentUpgrades: nextUpgrades,
    inventory: nextInventory,
  };

  const statsAfter = computePlayerStats(nextPlayer, createInitialBuffs());
  nextPlayer = {
    ...nextPlayer,
    hp: Math.min(nextPlayer.hp, statsAfter.maxHp),
    mp: Math.min(nextPlayer.mp, statsAfter.maxMp),
  };

  const message = outcome.success
    ? `${targetDef.name} upgraded to +${outcome.nextLevel}!`
    : `${targetDef.name} upgrade failed! Reset to +${outcome.nextLevel}.`;

  return {
    ok: true,
    upgraded: outcome.success,
    nextLevel: outcome.nextLevel,
    nextPlayer,
    message,
  };
}

export function assignCustomPotionHotkey(
  player: PlayerState,
  itemId: string,
  slot: 'r' | 'g' = 'g'
): { ok: boolean; nextPlayer: PlayerState; message?: string } {
  const def = ITEMS[itemId];
  if (!def || def.category !== 'potion') {
    return {
      ok: false,
      nextPlayer: player,
      message: 'Only potions can be placed in potion hotkeys.',
    };
  }
  return {
    ok: true,
    nextPlayer: {
      ...player,
      potionHotkeys: {
        ...player.potionHotkeys,
        [slot]: itemId,
      },
    },
    message: `${def.name} assigned to [${slot.toUpperCase()}]`,
  };
}

export function usePotionById(
  player: PlayerState,
  buffs: ActiveBuffs,
  itemId: string
): {
  ok: boolean;
  nextPlayer: PlayerState;
  nextBuffs: ActiveBuffs;
  message?: string;
} {
  const entry = player.inventory.find((e) => e.itemId === itemId);
  const def = ITEMS[itemId];
  if (!entry || entry.quantity <= 0 || !def || def.category !== 'potion') {
    return {
      ok: false,
      nextPlayer: player,
      nextBuffs: buffs,
      message: def ? `No ${def.name} remaining.` : undefined,
    };
  }

  const stats = computePlayerStats(player, buffs);
  let hp = player.hp;
  let mp = player.mp;
  const nextBuffs = { ...buffs };
  let message = '';

  if (def.potionEffect === 'heal_hp') {
    if (hp >= stats.maxHp) {
      return {
        ok: false,
        nextPlayer: player,
        nextBuffs: buffs,
        message: 'Health is already full.',
      };
    }
    hp = Math.min(stats.maxHp, hp + (def.healAmount ?? 45));
    message = `+${Math.round(hp - player.hp)} HP`;
  } else if (def.potionEffect === 'heal_mp') {
    if (mp >= stats.maxMp) {
      return {
        ok: false,
        nextPlayer: player,
        nextBuffs: buffs,
        message: 'Mana is already full.',
      };
    }
    mp = Math.min(stats.maxMp, mp + (def.healAmount ?? 35));
    message = `+${Math.round(mp - player.mp)} MP`;
  } else if (def.potionEffect === 'buff_atk') {
    nextBuffs.atkBonus = def.buffAmount ?? 7;
    nextBuffs.atkRemaining = def.buffDuration ?? 45;
    message = `+${nextBuffs.atkBonus} ATK for ${nextBuffs.atkRemaining}s`;
  } else if (def.potionEffect === 'buff_def') {
    nextBuffs.defBonus = def.buffAmount ?? 8;
    nextBuffs.defRemaining = def.buffDuration ?? 45;
    message = `+${nextBuffs.defBonus} DEF for ${nextBuffs.defRemaining}s`;
  }

  const nextInventory =
    entry.quantity > 1
      ? player.inventory.map((e) =>
          e.uid === entry.uid ? { ...e, quantity: e.quantity - 1 } : e
        )
      : player.inventory.filter((e) => e.uid !== entry.uid);

  return {
    ok: true,
    nextPlayer: {
      ...player,
      hp,
      mp,
      inventory: nextInventory,
    },
    nextBuffs,
    message,
  };
}

export function canTeleportToMap(playerLevel: number, mapId: string): boolean {
  const map = MAPS.find((m) => m.id === (mapId as MapId));
  if (!map) return false;
  return map.unlocked && playerLevel >= map.requiredLevel;
}

export function countItemInInventory(
  inventory: GridInventoryItem[],
  itemId: string
): number {
  return inventory
    .filter((e) => e.itemId === itemId)
    .reduce((sum, e) => sum + e.quantity, 0);
}
