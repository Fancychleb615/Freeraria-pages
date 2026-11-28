// Item, tile and wall data. Recipes and chest loot live in crafting.js,
// accessory effects and armor set bonuses in accessories.js.
(function () {
  // ---- Foreground tiles (ids 0-21 are unchanged from earlier builds) ----
  const T = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAVES: 5, DOOR_BOTTOM: 6, DOOR_TOP: 7,
    IRON_ORE: 8, GOLD_ORE: 9, PLANK: 10, STONE_BRICK: 11, PLATFORM: 12, ROPE: 13,
    TORCH: 14, MUSHROOM: 15, WORKBENCH: 16, FURNACE: 17, ANVIL: 18,
    CHEST: 19, CHEST_OPEN: 20, BEAM: 21,
    COPPER_ORE: 22, SILVER_ORE: 23, MYTHRIL_ORE: 24, ASH: 25, OBSIDIAN: 26, HELLSTONE: 27,
    HELLBRICK: 28, CHAIN: 29, SHADOW_CHEST: 30, SHADOW_CHEST_OPEN: 31, BRAZIER: 32,
    MOSS: 33, CRYSTAL: 34, CAMPFIRE: 35, HELLFORGE: 36
  };

  // solid: blocks movement · opaque: blocks light and hides the wall behind it
  // hard: hits needed at power 1 · minTier: pickaxe tier needed · ground: needs a block under it
  // climb: can be climbed with W/S (rope, chain) · chest: 1 normal, 2 shadow chest
  const TILES = {
    [T.GRASS]:       { name: "Grass",        solid: 1, opaque: 1, hard: 2,   drop: "grass",      tex: "grass",      color: "#4caf3c" },
    [T.DIRT]:        { name: "Dirt",         solid: 1, opaque: 1, hard: 2,   drop: "dirt",       tex: "dirt",       color: "#8a5a32" },
    [T.STONE]:       { name: "Stone",        solid: 1, opaque: 1, hard: 4,   drop: "stone",      tex: "stone",      color: "#7d7d86" },
    [T.WOOD]:        { name: "Tree",                              hard: 3,   drop: "wood",       tex: "wood",       color: "#9c6a3a", tree: 1, ground: 1 },
    [T.LEAVES]:      { name: "Tree top",                          hard: 1,   drop: "wood",       tex: "wood",       color: "#2f8a2a", tree: 1 },
    [T.DOOR_BOTTOM]: { name: "Door",                              hard: 2,   drop: "door",                          color: "#a8743f", door: 1, ground: 1 },
    [T.DOOR_TOP]:    { name: "Door",                              hard: 2,   drop: null,                            color: "#a8743f", door: 1 },
    [T.IRON_ORE]:    { name: "Iron Ore",     solid: 1, opaque: 1, hard: 4,   drop: "ironOre",    tex: "ironOre",    color: "#c9a27e", minTier: 1 },
    [T.GOLD_ORE]:    { name: "Gold Ore",     solid: 1, opaque: 1, hard: 5,   drop: "goldOre",    tex: "goldOre",    color: "#f0c84a", minTier: 2 },
    [T.PLANK]:       { name: "Wood Plank",   solid: 1, opaque: 1, hard: 2,   drop: "plank",      tex: "plank",      color: "#b07a44" },
    [T.STONE_BRICK]: { name: "Stone Brick",  solid: 1, opaque: 1, hard: 4,   drop: "stoneBrick", tex: "stoneBrick", color: "#8d8d96" },
    [T.PLATFORM]:    { name: "Platform",     platform: 1,         hard: 1,   drop: "platform",   tex: "platform",   color: "#b07a44" },
    [T.ROPE]:        { name: "Rope",         climb: 1,            hard: 0.5, drop: "rope",       tex: "rope",       color: "#c8a46a" },
    [T.TORCH]:       { name: "Torch",        light: 1.0,          hard: 0.5, drop: "torch",      tex: "torch",      color: "#ffb347" },
    [T.MUSHROOM]:    { name: "Mushroom",                          hard: 0.5, drop: "mushroom",   tex: "mushroom",   color: "#d8443a", ground: 1 },
    [T.WORKBENCH]:   { name: "Workbench",                         hard: 2,   drop: "workbench",  tex: "workbench",  color: "#a8743f", ground: 1, station: "workbench" },
    [T.FURNACE]:     { name: "Furnace",      light: 0.6,          hard: 3,   drop: "furnace",    tex: "furnace",    color: "#8d8d96", ground: 1, station: "furnace" },
    [T.ANVIL]:       { name: "Anvil",                             hard: 3,   drop: "anvil",      tex: "anvil",      color: "#555b66", ground: 1, station: "anvil" },
    [T.CHEST]:       { name: "Chest",                             hard: 2,   drop: null,         tex: "chest",      color: "#a8743f", ground: 1, chest: 1 },
    [T.CHEST_OPEN]:  { name: "Open Chest",                        hard: 2,   drop: "plank",      tex: "chestOpen",  color: "#a8743f", ground: 1 },
    [T.BEAM]:        { name: "Timber Beam",                       hard: 2,   drop: "wood",       tex: "beam",       color: "#8a5a2b" },

    [T.COPPER_ORE]:  { name: "Copper Ore",   solid: 1, opaque: 1, hard: 3,   drop: "copperOre",  tex: "copperOre",  color: "#d9733a", minTier: 1 },
    [T.SILVER_ORE]:  { name: "Silver Ore",   solid: 1, opaque: 1, hard: 4.5, drop: "silverOre",  tex: "silverOre",  color: "#d8dde6", minTier: 2 },
    [T.MYTHRIL_ORE]: { name: "Mythril Ore",  solid: 1, opaque: 1, hard: 7,   drop: "mythrilOre", tex: "mythrilOre", color: "#3fd0b0", minTier: 3 },
    [T.ASH]:         { name: "Ash",          solid: 1, opaque: 1, hard: 2,   drop: "ash",        tex: "ash",        color: "#5a5052" },
    [T.OBSIDIAN]:    { name: "Obsidian",     solid: 1, opaque: 1, hard: 8,   drop: "obsidian",   tex: "obsidian",   color: "#3a2a52", minTier: 3 },
    [T.HELLSTONE]:   { name: "Hellstone",    solid: 1, opaque: 1, hard: 8,   drop: "hellstone",  tex: "hellstone",  color: "#e0482a", minTier: 3, light: 0.45 },
    [T.HELLBRICK]:   { name: "Hell Brick",   solid: 1, opaque: 1, hard: 5,   drop: "hellbrick",  tex: "hellbrick",  color: "#6a2a2a", minTier: 2 },
    [T.CHAIN]:       { name: "Chain",        climb: 1,            hard: 0.5, drop: "chain",      tex: "chain",      color: "#8a909b" },
    [T.SHADOW_CHEST]:{ name: "Shadow Chest",                      hard: 3,   drop: null,         tex: "shadowChest",     color: "#3a2a52", ground: 1, chest: 2 },
    [T.SHADOW_CHEST_OPEN]: { name: "Open Shadow Chest",           hard: 3,   drop: "hellbrick",  tex: "shadowChestOpen", color: "#3a2a52", ground: 1 },
    [T.BRAZIER]:     { name: "Brazier",      light: 1.15,         hard: 2,   drop: "brazier",    tex: "brazier",    color: "#ff8a1e", ground: 1 },
    [T.MOSS]:        { name: "Mossy Stone",  solid: 1, opaque: 1, hard: 4,   drop: "stone",      tex: "moss",       color: "#4f8a3a" },
    [T.CRYSTAL]:     { name: "Crystal",      light: 0.7,          hard: 1,   drop: "crystalShard", tex: "crystal",  color: "#c87aff" },
    [T.CAMPFIRE]:    { name: "Campfire",     light: 1.1,          hard: 1.5, drop: "campfire",   tex: "campfire",   color: "#ff8a1e", ground: 1 },
    [T.HELLFORGE]:   { name: "Hellforge",    light: 0.9,          hard: 4,   drop: "hellforge",  tex: "hellforge",  color: "#6a2a2a", ground: 1, station: "hellforge" }
  };

  // ---- Background walls ----
  const W = { NONE: 0, DIRT: 1, STONE: 2, WOOD: 3, PLANK: 4, BRICK: 5, OBSIDIAN: 6, HELLBRICK: 7 };
  const WALLS = {
    [W.DIRT]:      { name: "Dirt Wall",        hard: 1.5, drop: "dirtWall",      tex: "dirtWall",      color: "#4a3020" },
    [W.STONE]:     { name: "Stone Wall",       hard: 2.5, drop: "stoneWall",     tex: "stoneWall",     color: "#44444a" },
    [W.WOOD]:      { name: "Log Wall",         hard: 1.5, drop: "woodWall",      tex: "woodWall",      color: "#54391f" },
    [W.PLANK]:     { name: "Plank Wall",       hard: 1.5, drop: "plankWall",     tex: "plankWall",     color: "#5e4124" },
    [W.BRICK]:     { name: "Stone Brick Wall", hard: 2.5, drop: "brickWall",     tex: "brickWall",     color: "#4a4a50" },
    [W.OBSIDIAN]:  { name: "Obsidian Wall",    hard: 4,   drop: "obsidianWall",  tex: "obsidianWall",  color: "#231833" },
    [W.HELLBRICK]: { name: "Hell Brick Wall",  hard: 3.5, drop: "hellbrickWall", tex: "hellbrickWall", color: "#3a1616" }
  };

  // ---- Items ----
  // kind: pickaxe | hammer | sword | spear | bow | staff | boomerang | ammo | tile | wall |
  //       material | armor | potion | food | throw | light | accessory
  // mat (armor / tools): copper | iron | silver | gold | mythril | molten
  const ITEMS = {
    // pickaxes: power = damage per hit, tier = which ores it can mine
    woodPick:    { name: "Wooden Pickaxe",  icon: "woodPick",    kind: "pickaxe", power: 1,   tier: 1, speed: 0.30 },
    copperPick:  { name: "Copper Pickaxe",  icon: "copperPick",  kind: "pickaxe", power: 1.4, tier: 1, speed: 0.27, mat: "copper" },
    ironPick:    { name: "Iron Pickaxe",    icon: "ironPick",    kind: "pickaxe", power: 2,   tier: 2, speed: 0.22, mat: "iron" },
    silverPick:  { name: "Silver Pickaxe",  icon: "silverPick",  kind: "pickaxe", power: 2.6, tier: 2, speed: 0.20, mat: "silver" },
    goldPick:    { name: "Gold Pickaxe",    icon: "goldPick",    kind: "pickaxe", power: 3.5, tier: 3, speed: 0.16, mat: "gold" },
    mythrilPick: { name: "Mythril Pickaxe", icon: "mythrilPick", kind: "pickaxe", power: 5,   tier: 4, speed: 0.14, mat: "mythril" },
    moltenPick:  { name: "Molten Pickaxe",  icon: "moltenPick",  kind: "pickaxe", power: 7,   tier: 5, speed: 0.12, mat: "molten" },
    woodHammer:  { name: "Wooden Hammer",   icon: "woodHammer",  kind: "hammer",  power: 1,   speed: 0.32 },
    ironHammer:  { name: "Iron Hammer",     icon: "ironHammer",  kind: "hammer",  power: 2.5, speed: 0.24 },
    goldHammer:  { name: "Gold Hammer",     icon: "goldHammer",  kind: "hammer",  power: 4,   speed: 0.2 },

    // melee
    woodSword:    { name: "Wooden Sword",         icon: "woodSword",    kind: "sword", dmg: 8,  speed: 0.28 },
    copperSword:  { name: "Copper Sword",         icon: "copperSword",  kind: "sword", dmg: 11, speed: 0.26 },
    ironSword:    { name: "Iron Sword",           icon: "ironSword",    kind: "sword", dmg: 14, speed: 0.24 },
    silverSword:  { name: "Silver Sword",         icon: "silverSword",  kind: "sword", dmg: 17, speed: 0.23 },
    goldSword:    { name: "Gold Sword",           icon: "goldSword",    kind: "sword", dmg: 19, speed: 0.21 },
    mythrilSword: { name: "Mythril Broadsword",   icon: "mythrilSword", kind: "sword", dmg: 28, speed: 0.22, size: 1.3 },
    fierySword:   { name: "Fiery Greatsword",     icon: "fierySword",   kind: "sword", dmg: 40, speed: 0.30, size: 1.55, fire: 1 },
    ironSpear:    { name: "Iron Spear",           icon: "ironSpear",    kind: "spear", dmg: 13, speed: 0.34, reach: 54 },
    mythrilSpear: { name: "Mythril Halberd",      icon: "mythrilSpear", kind: "spear", dmg: 27, speed: 0.30, reach: 66 },

    // ranged / magic
    woodBow:      { name: "Wooden Bow",           icon: "woodBow",      kind: "bow", dmg: 4,  speed: 0.55, vel: 430 },
    silverBow:    { name: "Silver Bow",           icon: "silverBow",    kind: "bow", dmg: 9,  speed: 0.45, vel: 520 },
    hellBow:      { name: "Hell Bow",             icon: "hellBow",      kind: "bow", dmg: 16, speed: 0.36, vel: 600, fire: 1 },
    woodArrow:    { name: "Wooden Arrow",         icon: "woodArrow",    kind: "ammo", proj: "arrow", dmg: 5 },
    flamingArrow: { name: "Flaming Arrow",        icon: "flamingArrow", kind: "ammo", proj: "fireArrow", dmg: 8 },
    sparkWand:    { name: "Spark Wand",           icon: "sparkWand",    kind: "staff", dmg: 11, mana: 5,  speed: 0.22, proj: "spark" },
    mythrilStaff: { name: "Mythril Staff",        icon: "mythrilStaff", kind: "staff", dmg: 25, mana: 9,  speed: 0.32, proj: "mythrilBolt" },
    infernoStaff: { name: "Inferno Staff",        icon: "infernoStaff", kind: "staff", dmg: 34, mana: 14, speed: 0.5,  proj: "infernoBolt" },
    woodBoomerang:{ name: "Wooden Boomerang",     icon: "woodBoomerang",kind: "boomerang", dmg: 10, vel: 360, range: 0.45 },
    mythrilChakram:{ name: "Mythril Chakram",     icon: "mythrilChakram", kind: "boomerang", dmg: 24, vel: 470, range: 0.5 },
    flamarang:    { name: "Flamarang",            icon: "flamarang",    kind: "boomerang", dmg: 32, vel: 520, range: 0.55, fire: 1 },

    // blocks
    grass:      { name: "Grass Block",  icon: "grass",      kind: "tile", tile: T.GRASS },
    dirt:       { name: "Dirt Block",   icon: "dirt",       kind: "tile", tile: T.DIRT },
    stone:      { name: "Stone Block",  icon: "stone",      kind: "tile", tile: T.STONE },
    plank:      { name: "Wood Plank",   icon: "plank",      kind: "tile", tile: T.PLANK },
    stoneBrick: { name: "Stone Brick",  icon: "stoneBrick", kind: "tile", tile: T.STONE_BRICK },
    platform:   { name: "Wood Platform",icon: "platform",   kind: "tile", tile: T.PLATFORM },
    rope:       { name: "Rope",         icon: "rope",       kind: "tile", tile: T.ROPE },
    chain:      { name: "Chain",        icon: "chain",      kind: "tile", tile: T.CHAIN },
    torch:      { name: "Torch",        icon: "torch",      kind: "tile", tile: T.TORCH, light: 0.9 },
    campfire:   { name: "Campfire",     icon: "campfire",   kind: "tile", tile: T.CAMPFIRE },
    mushroom:   { name: "Mushroom",     icon: "mushroom",   kind: "tile", tile: T.MUSHROOM },
    workbench:  { name: "Workbench",    icon: "workbench",  kind: "tile", tile: T.WORKBENCH },
    furnace:    { name: "Furnace",      icon: "furnace",    kind: "tile", tile: T.FURNACE },
    anvil:      { name: "Anvil",        icon: "anvil",      kind: "tile", tile: T.ANVIL },
    hellforge:  { name: "Hellforge",    icon: "hellforge",  kind: "tile", tile: T.HELLFORGE },
    door:       { name: "Wooden Door",  icon: "door",       kind: "tile", tile: T.DOOR_BOTTOM },
    copperOre:  { name: "Copper Ore",   icon: "copperOre",  kind: "tile", tile: T.COPPER_ORE },
    ironOre:    { name: "Iron Ore",     icon: "ironOre",    kind: "tile", tile: T.IRON_ORE },
    silverOre:  { name: "Silver Ore",   icon: "silverOre",  kind: "tile", tile: T.SILVER_ORE },
    goldOre:    { name: "Gold Ore",     icon: "goldOre",    kind: "tile", tile: T.GOLD_ORE },
    mythrilOre: { name: "Mythril Ore",  icon: "mythrilOre", kind: "tile", tile: T.MYTHRIL_ORE },
    ash:        { name: "Ash Block",    icon: "ash",        kind: "tile", tile: T.ASH },
    obsidian:   { name: "Obsidian",     icon: "obsidian",   kind: "tile", tile: T.OBSIDIAN },
    hellstone:  { name: "Hellstone",    icon: "hellstone",  kind: "tile", tile: T.HELLSTONE },
    hellbrick:  { name: "Hell Brick",   icon: "hellbrick",  kind: "tile", tile: T.HELLBRICK },
    brazier:    { name: "Brazier",      icon: "brazier",    kind: "tile", tile: T.BRAZIER },

    // walls
    dirtWall:      { name: "Dirt Wall",        icon: "dirtWall",      kind: "wall", wall: W.DIRT },
    stoneWall:     { name: "Stone Wall",       icon: "stoneWall",     kind: "wall", wall: W.STONE },
    woodWall:      { name: "Log Wall",         icon: "woodWall",      kind: "wall", wall: W.WOOD },
    plankWall:     { name: "Plank Wall",       icon: "plankWall",     kind: "wall", wall: W.PLANK },
    brickWall:     { name: "Stone Brick Wall", icon: "brickWall",     kind: "wall", wall: W.BRICK },
    obsidianWall:  { name: "Obsidian Wall",    icon: "obsidianWall",  kind: "wall", wall: W.OBSIDIAN },
    hellbrickWall: { name: "Hell Brick Wall",  icon: "hellbrickWall", kind: "wall", wall: W.HELLBRICK },

    // materials
    wood:         { name: "Wood",           icon: "wood",         kind: "material" },
    copperBar:    { name: "Copper Bar",     icon: "copperBar",    kind: "material" },
    ironBar:      { name: "Iron Bar",       icon: "ironBar",      kind: "material" },
    silverBar:    { name: "Silver Bar",     icon: "silverBar",    kind: "material" },
    goldBar:      { name: "Gold Bar",       icon: "goldBar",      kind: "material" },
    mythrilBar:   { name: "Mythril Bar",    icon: "mythrilBar",   kind: "material" },
    hellstoneBar: { name: "Hellstone Bar",  icon: "hellstoneBar", kind: "material" },
    crystalShard: { name: "Crystal Shard",  icon: "crystalShard", kind: "material" },
    feather:      { name: "Feather",        icon: "feather",      kind: "material" },
    wool:         { name: "Wool",           icon: "wool",         kind: "material" },
    gel:          { name: "Gel",            icon: "gel",          kind: "material" },
    lens:         { name: "Lens",           icon: "lens",         kind: "material" },
    bone:         { name: "Bone",           icon: "bone",         kind: "material" },
    demonHorn:    { name: "Demon Horn",     icon: "demonHorn",    kind: "material" },
    batWing:      { name: "Hellbat Wing",   icon: "batWing",      kind: "material" },
    magmaGel:     { name: "Magma Gel",      icon: "magmaGel",     kind: "material" },
    serpentScale: { name: "Serpent Scale",  icon: "serpentScale", kind: "material" },

    // consumables and misc
    healPotion: { name: "Healing Potion", icon: "healPotion", kind: "potion", heal: 60, cooldown: 20 },
    manaPotion: { name: "Mana Potion",    icon: "manaPotion", kind: "potion", mana: 100, cooldown: 8 },
    meat:       { name: "Raw Meat",       icon: "meat",       kind: "food", heal: 20, cooldown: 6 },
    bomb:       { name: "Bomb",           icon: "bomb",       kind: "throw", proj: "bomb",      cooldown: 0.6 },
    knife:      { name: "Throwing Knife", icon: "knife",      kind: "throw", proj: "knife",     cooldown: 0.28 },
    glowstick:  { name: "Glowstick",      icon: "glowstick",  kind: "throw", proj: "glowstick", cooldown: 0.4 },
    lantern:    { name: "Lantern",        icon: "lantern",    kind: "light", light: 1.35 }
  };

  // armor: [mat, display name, def head/chest/legs]
  const ARMOR_SETS = [
    ["copper", "Copper", [1, 2, 1]], ["iron", "Iron", [2, 3, 2]], ["silver", "Silver", [2, 4, 3]],
    ["gold", "Gold", [3, 5, 3]], ["mythril", "Mythril", [4, 7, 5]], ["molten", "Molten", [6, 9, 7]]
  ];
  for (const [mat, label, defs] of ARMOR_SETS) {
    ITEMS[mat + "Helmet"] = { name: label + " Helmet",     icon: mat + "Helmet", kind: "armor", slot: "head",  def: defs[0], mat };
    ITEMS[mat + "Chest"]  = { name: label + " Chestplate", icon: mat + "Chest",  kind: "armor", slot: "chest", def: defs[1], mat };
    ITEMS[mat + "Legs"]   = { name: label + " Leggings",   icon: mat + "Legs",   kind: "armor", slot: "legs",  def: defs[2], mat };
  }

  // accessories come from accessories.js (loaded before this file)
  for (const [id, a] of Object.entries(Accessories.LIST)) ITEMS[id] = { name: a.name, icon: id, kind: "accessory", effect: a.effect };

  const SINGLE = ["pickaxe", "hammer", "sword", "spear", "bow", "staff", "boomerang", "armor", "accessory", "light"];
  for (const [id, it] of Object.entries(ITEMS)) {
    it.id = id;
    it.max = SINGLE.includes(it.kind) ? 1 : 999;
  }

  function describe(it) {
    const lines = [it.name];
    const k = it.kind;
    if (k === "pickaxe") lines.push("Mines blocks · power " + it.power + " · tier " + it.tier);
    if (k === "hammer") lines.push("Breaks background walls · power " + it.power);
    if (k === "sword") lines.push(it.dmg + " melee damage" + (it.fire ? " · fiery" : ""));
    if (k === "spear") lines.push(it.dmg + " damage · long thrust (" + Math.round(it.reach / 16 * 10) / 10 + " tiles)");
    if (k === "bow") lines.push("+" + it.dmg + " arrow damage · uses arrows" + (it.fire ? " · turns arrows into fire arrows" : ""));
    if (k === "ammo") lines.push(it.dmg + " damage arrow · fire it with a bow");
    if (k === "staff") lines.push(it.dmg + " magic damage · " + it.mana + " mana per cast");
    if (k === "boomerang") lines.push(it.dmg + " damage · thrown, comes back to you");
    if (k === "tile") lines.push(it.tile === T.CHAIN ? "Hangs from blocks or walls · climb with W/S" : "Placeable block");
    if (k === "wall") lines.push("Placeable background wall");
    if (k === "material") lines.push("Crafting material");
    if (k === "armor") {
      lines.push(it.def + " defense · " + it.slot + " slot");
      const set = Accessories.SETS[it.mat];
      if (set) lines.push("Full set: " + set.text);
    }
    if (k === "potion") lines.push(it.heal ? "Heals " + it.heal + " HP · " + it.cooldown + "s cooldown · H to quick-heal" : "Restores " + it.mana + " mana · M to quick-use");
    if (it.proj === "bomb") lines.push("Throw: explodes after 2s, breaks blocks");
    if (it.proj === "knife") lines.push("Throw: 11 damage");
    if (it.proj === "glowstick") lines.push("Throw: lights the area for 60s");
    if (k === "light") lines.push("Lights your surroundings while held");
    if (k === "accessory") lines.push("Accessory: " + Accessories.LIST[it.id].text);
    if (k === "food") lines.push("Eat: heals " + it.heal + " HP · " + it.cooldown + "s cooldown");
    if (it.light && k === "tile") lines.push("Lights your surroundings while held");
    return lines;
  }

  const START_INVENTORY = [["woodPick", 1], ["woodSword", 1], ["woodHammer", 1], ["torch", 15]];

  window.Items = { T, TILES, W, WALLS, ITEMS, START_INVENTORY, ARMOR_SETS, describe };
})();
