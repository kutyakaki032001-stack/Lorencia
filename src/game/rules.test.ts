import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEMS,
  LOCKED_NEXT_MAP,
  MONSTERS,
  SHOP_LAYOUTS,
  SKILLS,
} from './catalog';
import {
  canPlaceInGrid,
  PLAYER_GRID_COLS,
  PLAYER_GRID_ROWS,
  SHOP_GRID_COLS,
  SHOP_GRID_ROWS,
} from './grid';
import {
  addItemToGridInventory,
  allocateStatPoint,
  applyJewelUpgradeOnBagItem,
  applyJewelUpgradeOnEquippedSlot,
  assignCustomPotionHotkey,
  buyShopItem,
  calculateIncomingDamage,
  calculateMonsterHitDamage,
  canEquipItem,
  canTeleportToMap,
  computePlayerStats,
  createInitialBuffs,
  createInitialPlayerState,
  equipItemToSlot,
  getItemEffectiveStats,
  grantExperience,
  learnSpellBook,
  linkSkillToSlot,
  movePlayerGridItem,
  openBoxOfLuck,
  rollMonsterLoot,
  rollWeaponDamage,
  selectSkillSlot,
  sellInventoryItem,
  unequipSlotToGrid,
  usePotionById,
} from './rules';

test('Knight and Wizard start with class-specific weapons, 10/10/10/10 stats, no armor, 0 gold', () => {
  const knight = createInitialPlayerState('Arthur', 'knight');
  assert.equal(knight.name, 'Arthur');
  assert.equal(knight.playerClass, 'knight');
  assert.equal(knight.gold, 0);
  assert.equal(knight.equipment.weapon, 'short_sword');
  assert.equal(knight.equipment.armor, null);
  assert.equal(knight.selectedSkillSlot, 0);
  assert.deepEqual(knight.attributes, {
    str: 10,
    agi: 10,
    vit: 10,
    ene: 10,
    statPoints: 0,
  });
  assert.deepEqual(knight.learnedSkills, ['heavy_strike']);
  assert.equal(SKILLS.heavy_strike.allowedClass, 'knight');

  const wizard = createInitialPlayerState('VeryLongWizardName', 'wizard');
  assert.equal(wizard.name.length, 10);
  assert.equal(wizard.playerClass, 'wizard');
  assert.equal(wizard.equipment.weapon, 'wizard_staff');
  assert.equal(ITEMS.wizard_staff.minDmg, ITEMS.short_sword.minDmg);
  assert.equal(ITEMS.wizard_staff.maxDmg, ITEMS.short_sword.maxDmg);
  assert.equal(ITEMS.wizard_staff.isRangedStaff, true);
});

test('Knight cannot equip Wizard gear and Wizard cannot equip Knight gear', () => {
  const knightCheck = canEquipItem('knight', ITEMS.magical_robes);
  assert.equal(knightCheck.ok, false);

  const wizardCheck = canEquipItem('wizard', ITEMS.steel_plate_armor);
  assert.equal(wizardCheck.ok, false);

  const ringCheck = canEquipItem('wizard', ITEMS.ring_of_magic);
  assert.equal(ringCheck.ok, true);
});

test('Gear enforces STR/AGI/ENE stat requirements on equip', () => {
  let knight = { ...createInitialPlayerState('Arthur', 'knight'), gold: 1000 };
  knight = buyShopItem(knight, 'leather_armor').nextPlayer;
  const armorUid = knight.inventory[0].uid;

  // At 10 STR, Leather Armor (requires 18 STR) must fail
  const lowStrCheck = canEquipItem(knight, ITEMS.leather_armor);
  assert.equal(lowStrCheck.ok, false);
  const equipFail = equipItemToSlot(knight, armorUid, 'armor');
  assert.equal(equipFail.ok, false);

  // With 18 STR, equip succeeds
  knight = {
    ...knight,
    attributes: { ...knight.attributes, str: 18 },
  };
  const equipOk = equipItemToSlot(knight, armorUid, 'armor');
  assert.equal(equipOk.ok, true);
  assert.equal(equipOk.nextPlayer.equipment.armor, 'leather_armor');
});

test('weakest enemy (Skeleton Warrior) takes at least 3 hits with starter Short Sword or Wizard Staff', () => {
  const buffs = createInitialBuffs();
  const skeleton = MONSTERS.skeleton_warrior;

  for (const cls of ['knight', 'wizard'] as const) {
    const player = createInitialPlayerState('Hero', cls);
    const maxHit = calculateMonsterHitDamage(
      rollWeaponDamage(player, buffs, () => 0.999).damage,
      skeleton.defense
    );
    assert.ok(
      Math.ceil(skeleton.maxHp / maxHit) >= 3,
      `${cls} should take >=3 hits against Skeleton Warrior`
    );
  }
});

test('all 8x15 shop layouts fit cleanly inside 8x15 without overlapping', () => {
  for (const [vendor, placements] of Object.entries(SHOP_LAYOUTS)) {
    const placed: {
      uid: string;
      itemId: string;
      quantity: number;
      gx: number;
      gy: number;
    }[] = [];
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const def = ITEMS[p.itemId];
      assert.ok(def, `Missing item ${p.itemId} in ${vendor}`);
      const ok = canPlaceInGrid(
        placed,
        SHOP_GRID_COLS,
        SHOP_GRID_ROWS,
        p.gx,
        p.gy,
        def.gridW,
        def.gridH
      );
      assert.equal(ok, true, `Overlap or OOB in ${vendor} for ${p.itemId}`);
      placed.push({
        uid: `s_${i}`,
        itemId: p.itemId,
        quantity: 1,
        gx: p.gx,
        gy: p.gy,
      });
    }
  }
});

test('Knight armor traits: Leather DEF, Chainmail melee-only DEF, Steel Plate reflect', () => {
  const buffs = createInitialBuffs();
  let knight = {
    ...createInitialPlayerState('K', 'knight'),
    gold: 1000,
    attributes: { str: 50, agi: 30, vit: 15, ene: 15, statPoints: 0 },
  };

  // Equip Chainmail Armor
  knight = buyShopItem(knight, 'chainmail_armor').nextPlayer;
  knight = equipItemToSlot(knight, knight.inventory[0].uid, 'armor').nextPlayer;
  const chainStats = computePlayerStats(knight, buffs);
  const vsMelee = calculateIncomingDamage(20, chainStats, 'melee');
  const vsArrow = calculateIncomingDamage(20, chainStats, 'ranged');
  assert.ok(
    vsMelee.damageTaken < vsArrow.damageTaken,
    'Chainmail must defend better vs melee than arrows'
  );

  // Equip Steel Plate Armor
  knight = buyShopItem(knight, 'steel_plate_armor').nextPlayer;
  const plateEntry = knight.inventory.find((i) => i.itemId === 'steel_plate_armor')!;
  knight = equipItemToSlot(knight, plateEntry.uid, 'armor').nextPlayer;
  const plateStats = computePlayerStats(knight, buffs);
  const plateHit = calculateIncomingDamage(20, plateStats, 'melee');
  assert.ok(plateHit.reflectedDamage > 0, 'Steel plate reflects damage');
});

test('Wizard armor traits: Magical Robes +MP, Bone +ATK, Crystal +MP & arrow DEF', () => {
  const buffs = createInitialBuffs();
  let wiz = {
    ...createInitialPlayerState('Merlin', 'wizard'),
    gold: 1000,
    attributes: { str: 10, agi: 24, vit: 12, ene: 50, statPoints: 0 },
  };
  const baseStats = computePlayerStats(wiz, buffs);

  // Magical Robes
  wiz = buyShopItem(wiz, 'magical_robes').nextPlayer;
  wiz = equipItemToSlot(wiz, wiz.inventory[0].uid, 'armor').nextPlayer;
  assert.ok(computePlayerStats(wiz, buffs).maxMp > baseStats.maxMp);

  // Bone Armor adds damage
  wiz = buyShopItem(wiz, 'bone_armor').nextPlayer;
  const boneUid = wiz.inventory.find((i) => i.itemId === 'bone_armor')!.uid;
  wiz = equipItemToSlot(wiz, boneUid, 'armor').nextPlayer;
  assert.ok(computePlayerStats(wiz, buffs).maxAtk > baseStats.maxAtk);

  // Crystal Armor adds arrow defense
  wiz = buyShopItem(wiz, 'crystal_armor').nextPlayer;
  const crysUid = wiz.inventory.find((i) => i.itemId === 'crystal_armor')!.uid;
  wiz = equipItemToSlot(wiz, crysUid, 'armor').nextPlayer;
  const crysStats = computePlayerStats(wiz, buffs);
  const vsArrow = calculateIncomingDamage(20, crysStats, 'ranged');
  const vsMelee = calculateIncomingDamage(20, crysStats, 'melee');
  assert.ok(vsArrow.damageTaken < vsMelee.damageTaken);
});

test('Level up grants 7 stat points and Character Menu allocation works', () => {
  let player = createInitialPlayerState('K', 'knight');
  const xpRes = grantExperience(player, 200);
  assert.equal(xpRes.leveledUp, true);
  assert.equal(xpRes.nextPlayer.attributes.statPoints, 7 * xpRes.levelsGained);

  player = xpRes.nextPlayer;
  const alloc = allocateStatPoint(player, 'str');
  assert.equal(alloc.ok, true);
  assert.equal(alloc.nextPlayer.attributes.str, 11);
  assert.equal(
    alloc.nextPlayer.attributes.statPoints,
    player.attributes.statPoints - 1
  );
});

test('Spell books & Knight Skill Orbs teach skills, Shift+1..4 links, and 1..4 selects active skill', () => {
  let wiz = {
    ...createInitialPlayerState('M', 'wizard'),
    gold: 500,
    attributes: { str: 10, agi: 10, vit: 10, ene: 20, statPoints: 0 },
  };
  wiz = buyShopItem(wiz, 'book_frostbite').nextPlayer;
  const bookUid = wiz.inventory[0].uid;
  const learnRes = learnSpellBook(wiz, bookUid);
  assert.equal(learnRes.ok, true);
  wiz = learnRes.nextPlayer;
  assert.ok(wiz.learnedSkills.includes('frostbite'));

  const linkRes = linkSkillToSlot(wiz, 'frostbite', 1);
  assert.equal(linkRes.ok, true);
  wiz = linkRes.nextPlayer;
  assert.equal(wiz.skillSlots[1], 'frostbite');

  const selRes = selectSkillSlot(wiz, 1);
  assert.equal(selRes.ok, true);
  assert.equal(selRes.nextPlayer.selectedSkillSlot, 1);

  // Knight Skill Orbs from Blacksmith
  let knight = {
    ...createInitialPlayerState('K', 'knight'),
    gold: 500,
    attributes: { str: 20, agi: 12, vit: 10, ene: 10, statPoints: 0 },
  };
  knight = buyShopItem(knight, 'orb_twisting_slash').nextPlayer;
  const orbUid = knight.inventory[0].uid;
  const kLearn = learnSpellBook(knight, orbUid);
  assert.equal(kLearn.ok, true);
  assert.ok(kLearn.nextPlayer.learnedSkills.includes('twisting_slash'));
});

test('Jewel of Bless (+6 cap) & Jewel of Soul (+10 cap) upgrade stats, handle failure drops, and persist on equip/unequip', () => {
  let knight = {
    ...createInitialPlayerState('K', 'knight'),
    gold: 500,
    attributes: { str: 30, agi: 20, vit: 15, ene: 10, statPoints: 0 },
  };

  // Add a leather armor + 7 Bless jewels + 6 Soul jewels
  let inv = addItemToGridInventory(knight.inventory, 'leather_armor', 1).inventory;
  const armorUid = inv[0].uid;
  inv = addItemToGridInventory(inv, 'jewel_of_bless', 7).inventory;
  inv = addItemToGridInventory(inv, 'jewel_of_soul', 6).inventory;
  knight = { ...knight, inventory: inv };

  // Upgrade Leather Armor +0 -> +6 using Bless (guaranteed success rng=0.01)
  for (let i = 0; i < 6; i++) {
    const blessUid = knight.inventory.find((e) => e.itemId === 'jewel_of_bless')!.uid;
    const up = applyJewelUpgradeOnBagItem(knight, blessUid, armorUid, () => 0.01);
    assert.equal(up.ok, true);
    assert.equal(up.upgraded, true);
    assert.equal(up.nextLevel, i + 1);
    knight = up.nextPlayer;
  }

  // 7th Bless must be rejected past +6
  const extraBless = knight.inventory.find((e) => e.itemId === 'jewel_of_bless')!.uid;
  const capCheck = applyJewelUpgradeOnBagItem(knight, extraBless, armorUid, () => 0.01);
  assert.equal(capCheck.ok, false);

  // Equip the +6 Leather Armor and verify upgrade level & defense boost persist
  knight = equipItemToSlot(knight, armorUid, 'armor').nextPlayer;
  assert.equal(knight.equipmentUpgrades.armor, 6);
  const effPlus6 = getItemEffectiveStats('leather_armor', 6);
  assert.equal(effPlus6.defense, (ITEMS.leather_armor.defense ?? 0) + 12);

  // Unequip back to grid -> +6 persists on bag item
  knight = unequipSlotToGrid(knight, 'armor').nextPlayer;
  const unequippedArmor = knight.inventory.find((e) => e.itemId === 'leather_armor')!;
  assert.equal(unequippedArmor.upgradeLevel, 6);

  // Re-equip and fail upgrade at +6 using Soul -> drops to +4 (since >= +5)
  knight = equipItemToSlot(knight, unequippedArmor.uid, 'armor').nextPlayer;
  const soul1 = knight.inventory.find((e) => e.itemId === 'jewel_of_soul')!.uid;
  const failHigh = applyJewelUpgradeOnEquippedSlot(knight, soul1, 'armor', () => 0.99);
  assert.equal(failHigh.ok, true);
  assert.equal(failHigh.upgraded, false);
  assert.equal(failHigh.nextLevel, 4);
  knight = failHigh.nextPlayer;
  assert.equal(knight.equipmentUpgrades.armor, 4);

  // Fail upgrade at +4 (< 5) -> resets to +0
  const soul2 = knight.inventory.find((e) => e.itemId === 'jewel_of_soul')!.uid;
  const failLow = applyJewelUpgradeOnEquippedSlot(knight, soul2, 'armor', () => 0.99);
  assert.equal(failLow.ok, true);
  assert.equal(failLow.upgraded, false);
  assert.equal(failLow.nextLevel, 0);
  assert.equal(failLow.nextPlayer.equipmentUpgrades.armor, 0);
});

test('Potions auto-bind Q/E and custom potions manually assign to G; 8x8 grid move/unequip/sell works', () => {
  let player = { ...createInitialPlayerState('K', 'knight'), gold: 500 };
  const buffs = createInitialBuffs();

  player = buyShopItem(player, 'health_potion').nextPlayer;
  player = buyShopItem(player, 'mana_potion').nextPlayer;
  player = buyShopItem(player, 'fury_potion').nextPlayer;

  assert.equal(player.potionHotkeys.q, 'health_potion');
  assert.equal(player.potionHotkeys.e, 'mana_potion');
  assert.equal(player.potionHotkeys.g, null);

  const assignG = assignCustomPotionHotkey(player, 'fury_potion', 'g');
  assert.equal(assignG.ok, true);
  player = assignG.nextPlayer;
  assert.equal(player.potionHotkeys.g, 'fury_potion');

  // Move fury potion inside 8x8 grid
  const furyEntry = player.inventory.find((i) => i.itemId === 'fury_potion')!;
  const moved = movePlayerGridItem(
    player,
    furyEntry.uid,
    PLAYER_GRID_COLS - 1,
    PLAYER_GRID_ROWS - 1
  );
  assert.equal(moved.ok, true);
  player = moved.nextPlayer;

  // Equip ring then unequip back to grid
  player = buyShopItem(player, 'ring_of_iron').nextPlayer;
  const ringEntry = player.inventory.find((i) => i.itemId === 'ring_of_iron')!;
  player = equipItemToSlot(player, ringEntry.uid, 'ring1').nextPlayer;
  assert.equal(player.equipment.ring1, 'ring_of_iron');
  const uneq = unequipSlotToGrid(player, 'ring1');
  assert.equal(uneq.ok, true);
  player = uneq.nextPlayer;
  assert.equal(player.equipment.ring1, null);

  // Use health potion
  player = { ...player, hp: 50 };
  const useHp = usePotionById(player, buffs, 'health_potion');
  assert.equal(useHp.ok, true);
  assert.equal(useHp.nextPlayer.hp, 50 + (ITEMS.health_potion.healAmount ?? 0));

  // Sell item
  const sellTarget = useHp.nextPlayer.inventory[0];
  const sellRes = sellInventoryItem(useHp.nextPlayer, sellTarget.uid);
  assert.equal(sellRes.ok, true);
  assert.ok(sellRes.goldEarned > 0);
});

test('Map locks, Ghost rares & very rare Jewel drops', () => {
  assert.equal(canTeleportToMap(1, 'town'), true);
  assert.equal(canTeleportToMap(1, 'boneyard'), true);
  assert.equal(canTeleportToMap(1, LOCKED_NEXT_MAP.id), false);

  // Jewel drop when rng=0.005 (below jewelDropChance)
  const jewelDrop = rollMonsterLoot('skeleton_warrior', () => 0.005);
  assert.ok(
    jewelDrop.itemId === 'jewel_of_bless' || jewelDrop.itemId === 'jewel_of_soul'
  );

  // Gold drop when rng=0.9
  const goldDrop = rollMonsterLoot('skeleton_warrior', () => 0.9);
  assert.equal(goldDrop.itemId, null);
  assert.ok(goldDrop.gold >= MONSTERS.skeleton_warrior.goldMin);

  // Ghost table contains exclusive unpurchasable rares
  const ghostItemIds = MONSTERS.ghost.dropTable.map((d) => d.itemId);
  assert.ok(ghostItemIds.includes('phantom_blade'));
  assert.ok(ghostItemIds.includes('wraithguard_armor'));
  assert.ok(ghostItemIds.includes('archlich_staff'));
  assert.ok(ghostItemIds.includes('crypt_shroud'));
});

test('Barmaid shop has no duplicate items, Spiders drop only Gold/Potions/specials, and Box of Luck works', () => {
  // 1. Barmaid unique itemIds
  const barmaidIds = SHOP_LAYOUTS.barmaid.map((p) => p.itemId);
  assert.equal(new Set(barmaidIds).size, barmaidIds.length);

  // 2. Spider drop table contains only potions (no armor/weapons)
  const spiderDrops = MONSTERS.spider.dropTable.map((d) => ITEMS[d.itemId]?.category);
  assert.ok(spiderDrops.every((cat) => cat === 'potion'));

  // 3. Box of Luck drop roll
  const boxRoll = rollMonsterLoot('spider', () => 0.02);
  assert.equal(boxRoll.itemId, 'box_of_luck');

  // 4. Open Box of Luck -> Gold payout & unique ring/pendant payout
  let player = createInitialPlayerState('Hero', 'knight');
  player = {
    ...player,
    inventory: addItemToGridInventory(player.inventory, 'box_of_luck', 2).inventory,
  };
  const box1 = player.inventory[0].uid;
  const goldRes = openBoxOfLuck(player, box1, () => 0.25);
  assert.equal(goldRes.ok, true);
  assert.ok((goldRes.rewardGold ?? 0) >= 120);
  assert.equal(goldRes.nextPlayer.gold, goldRes.rewardGold);

  const box2 = goldRes.nextPlayer.inventory[0].uid;
  const itemRes = openBoxOfLuck(goldRes.nextPlayer, box2, () => 0.85);
  assert.equal(itemRes.ok, true);
  assert.ok(
    itemRes.rewardItemId === 'ring_of_luck' ||
      itemRes.rewardItemId === 'pendant_of_lightning'
  );
  assert.equal(itemRes.nextPlayer.inventory.length, 1);
  assert.equal(itemRes.nextPlayer.inventory[0].itemId, itemRes.rewardItemId);
});
