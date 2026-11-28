// Item, tile, wall and recipe data. Everything else reads from here.
(function () {
  // ---- Foreground tiles (ids 0-7 are unchanged from the first build) ----
  const T = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAVES: 5, DOOR_BOTTOM: 6, DOOR_TOP: 7,
    IRON_ORE: 8, GOLD_ORE: 9, PLANK: 10, STONE_BRICK: 11, PLATFORM: 12, ROPE: 13,
    TORCH: 14, MUSHROOM: 15, WORKBENCH: 16, FURNACE: 17, ANVIL: 18,
    CHEST: 19, CHEST_OPEN: 20, BEAM: 21
  };

  // solid: blocks movement · opaque: blocks light and hides the wall behind it
  // hard: hits needed at power 1 · minTier: pickaxe tier needed · ground: needs a block under it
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
    [T.ROPE]:        { name: "Rope",         rope: 1,             hard: 0.5, drop: "rope",       tex: "rope",       color: "#c8a46a" },
    [T.TORCH]:       { name: "Torch",        light: 1.0,          hard: 0.5, drop: "torch",      tex: "torch",      color: "#ffb347" },
    [T.MUSHROOM]:    { name: "Mushroom",                          hard: 0.5, drop: "mushroom",   tex: "mushroom",   color: "#d8443a", ground: 1 },
    [T.WORKBENCH]:   { name: "Workbench",                         hard: 2,   drop: "workbench",  tex: "workbench",  color: "#a8743f", ground: 1, station: "workbench" },
    [T.FURNACE]:     { name: "Furnace",      light: 0.6,          hard: 3,   drop: "furnace",    tex: "furnace",    color: "#8d8d96", ground: 1, station: "furnace" },
    [T.ANVIL]:       { name: "Anvil",                             hard: 3,   drop: "anvil",      tex: "anvil",      color: "#555b66", ground: 1, station: "anvil" },
    [T.CHEST]:       { name: "Chest",                             hard: 2,   drop: null,         tex: "chest",      color: "#a8743f", ground: 1, chest: 1 },
    [T.CHEST_OPEN]:  { name: "Open Chest",                        hard: 2,   drop: "plank",      tex: "chestOpen",  color: "#a8743f", ground: 1 },
    [T.BEAM]:        { name: "Timber Beam",                       hard: 2,   drop: "wood",       tex: "beam",       color: "#8a5a2b" }
  };

  // ---- Background walls ----
  const W = { NONE: 0, DIRT: 1, STONE: 2, WOOD: 3, PLANK: 4, BRICK: 5 };
  const WALLS = {
    [W.DIRT]:  { name: "Dirt Wall",        hard: 1.5, drop: "dirtWall",  tex: "dirtWall",  color: "#4a3020" },
    [W.STONE]: { name: "Stone Wall",       hard: 2.5, drop: "stoneWall", tex: "stoneWall", color: "#44444a" },
    [W.WOOD]:  { name: "Log Wall",         hard: 1.5, drop: "woodWall",  tex: "woodWall",  color: "#54391f" },
    [W.PLANK]: { name: "Plank Wall",       hard: 1.5, drop: "plankWall", tex: "plankWall", color: "#5e4124" },
    [W.BRICK]: { name: "Stone Brick Wall", hard: 2.5, drop: "brickWall", tex: "brickWall", color: "#4a4a50" }
  };

  // ---- Items ----
  // kind: pickaxe | hammer | sword | tile | wall | material | armor | potion | throw | light | accessory
  const ITEMS = {
    woodPick:   { name: "Wooden Pickaxe", icon: "woodPick",   kind: "pickaxe", power: 1,   tier: 1, speed: 0.30 },
    ironPick:   { name: "Iron Pickaxe",   icon: "ironPick",   kind: "pickaxe", power: 2,   tier: 2, speed: 0.22 },
    goldPick:   { name: "Gold Pickaxe",   icon: "goldPick",   kind: "pickaxe", power: 3.5, tier: 3, speed: 0.16 },
    woodHammer: { name: "Wooden Hammer",  icon: "woodHammer", kind: "hammer",  power: 1,   speed: 0.32 },
    ironHammer: { name: "Iron Hammer",    icon: "ironHammer", kind: "hammer",  power: 2.5, speed: 0.24 },
    woodSword:  { name: "Wooden Sword",   icon: "woodSword",  kind: "sword",   dmg: 8,  speed: 0.28 },
    ironSword:  { name: "Iron Sword",     icon: "ironSword",  kind: "sword",   dmg: 14, speed: 0.24 },
    goldSword:  { name: "Gold Sword",     icon: "goldSword",  kind: "sword",   dmg: 19, speed: 0.21 },

    grass:      { name: "Grass Block",  icon: "grass",      kind: "tile", tile: T.GRASS },
    dirt:       { name: "Dirt Block",   icon: "dirt",       kind: "tile", tile: T.DIRT },
    stone:      { name: "Stone Block",  icon: "stone",      kind: "tile", tile: T.STONE },
    plank:      { name: "Wood Plank",   icon: "plank",      kind: "tile", tile: T.PLANK },
    stoneBrick: { name: "Stone Brick",  icon: "stoneBrick", kind: "tile", tile: T.STONE_BRICK },
    platform:   { name: "Wood Platform",icon: "platform",   kind: "tile", tile: T.PLATFORM },
    rope:       { name: "Rope",         icon: "rope",       kind: "tile", tile: T.ROPE },
    torch:      { name: "Torch",        icon: "torch",      kind: "tile", tile: T.TORCH, light: 0.9 },
    mushroom:   { name: "Mushroom",     icon: "mushroom",   kind: "tile", tile: T.MUSHROOM },
    workbench:  { name: "Workbench",    icon: "workbench",  kind: "tile", tile: T.WORKBENCH },
    furnace:    { name: "Furnace",      icon: "furnace",    kind: "tile", tile: T.FURNACE },
    anvil:      { name: "Anvil",        icon: "anvil",      kind: "tile", tile: T.ANVIL },
    door:       { name: "Wooden Door",  icon: "door",       kind: "tile", tile: T.DOOR_BOTTOM },
    ironOre:    { name: "Iron Ore",     icon: "ironOre",    kind: "tile", tile: T.IRON_ORE },
    goldOre:    { name: "Gold Ore",     icon: "goldOre",    kind: "tile", tile: T.GOLD_ORE },

    dirtWall:   { name: "Dirt Wall",        icon: "dirtWall",  kind: "wall", wall: W.DIRT },
    stoneWall:  { name: "Stone Wall",       icon: "stoneWall", kind: "wall", wall: W.STONE },
    woodWall:   { name: "Log Wall",         icon: "woodWall",  kind: "wall", wall: W.WOOD },
    plankWall:  { name: "Plank Wall",       icon: "plankWall", kind: "wall", wall: W.PLANK },
    brickWall:  { name: "Stone Brick Wall", icon: "brickWall", kind: "wall", wall: W.BRICK },

    wood:       { name: "Wood",     icon: "wood",    kind: "material" },
    ironBar:    { name: "Iron Bar", icon: "ironBar", kind: "material" },
    goldBar:    { name: "Gold Bar", icon: "goldBar", kind: "material" },

    ironHelmet: { name: "Iron Helmet",     icon: "ironHelmet", kind: "armor", slot: "head",  def: 2, tier: 1 },
    ironChest:  { name: "Iron Chestplate", icon: "ironChest",  kind: "armor", slot: "chest", def: 3, tier: 1 },
    ironLegs:   { name: "Iron Leggings",   icon: "ironLegs",   kind: "armor", slot: "legs",  def: 2, tier: 1 },
    goldHelmet: { name: "Gold Helmet",     icon: "goldHelmet", kind: "armor", slot: "head",  def: 3, tier: 2 },
    goldChest:  { name: "Gold Chestplate", icon: "goldChest",  kind: "armor", slot: "chest", def: 5, tier: 2 },
    goldLegs:   { name: "Gold Leggings",   icon: "goldLegs",   kind: "armor", slot: "legs",  def: 3, tier: 2 },

    healPotion: { name: "Healing Potion", icon: "healPotion", kind: "potion", heal: 60, cooldown: 20 },
    meat:       { name: "Raw Meat",       icon: "meat",       kind: "food", heal: 20, cooldown: 6 },
    feather:    { name: "Feather",  icon: "feather", kind: "material" },
    wool:       { name: "Wool",     icon: "wool",    kind: "material" },
    gel:        { name: "Gel",      icon: "gel",     kind: "material" },
    lens:       { name: "Lens",     icon: "lens",    kind: "material" },
    bone:       { name: "Bone",     icon: "bone",    kind: "material" },
    bomb:       { name: "Bomb",           icon: "bomb",       kind: "throw", proj: "bomb",      cooldown: 0.6 },
    knife:      { name: "Throwing Knife", icon: "knife",      kind: "throw", proj: "knife",     cooldown: 0.28 },
    glowstick:  { name: "Glowstick",      icon: "glowstick",  kind: "throw", proj: "glowstick", cooldown: 0.4 },
    lantern:    { name: "Lantern",        icon: "lantern",    kind: "light", light: 1.35 },
    cloudCharm: { name: "Cloud Charm",    icon: "cloudCharm", kind: "accessory", effect: "doubleJump" },
    swiftBoots: { name: "Swift Boots",    icon: "swiftBoots", kind: "accessory", effect: "speed" },
    springBoots:{ name: "Spring Boots",   icon: "springBoots",kind: "accessory", effect: "jump" },
    regenBand:  { name: "Regen Band",     icon: "regenBand",  kind: "accessory", effect: "regen" },
    minerCharm: { name: "Miner's Charm",  icon: "minerCharm", kind: "accessory", effect: "miner" },
    shieldCharm:{ name: "Guardian Shield",icon: "shieldCharm",kind: "accessory", effect: "shield" }
  };
  for (const [id, it] of Object.entries(ITEMS)) {
    it.id = id;
    it.max = ["pickaxe", "hammer", "sword", "armor", "accessory", "light"].includes(it.kind) ? 1 : 999;
  }

  function describe(it) {
    const lines = [it.name];
    if (it.kind === "pickaxe") lines.push("Mines blocks · power " + it.power + " · tier " + it.tier);
    if (it.kind === "hammer") lines.push("Breaks background walls · power " + it.power);
    if (it.kind === "sword") lines.push(it.dmg + " damage (PvP)");
    if (it.kind === "tile") lines.push("Placeable block");
    if (it.kind === "wall") lines.push("Placeable background wall");
    if (it.kind === "material") lines.push("Crafting material");
    if (it.kind === "armor") lines.push(it.def + " defense · equip in the " + it.slot + " slot");
    if (it.kind === "potion") lines.push("Heals " + it.heal + " HP · " + it.cooldown + "s cooldown · H to quick-heal");
    if (it.proj === "bomb") lines.push("Throw: explodes after 2s, breaks blocks");
    if (it.proj === "knife") lines.push("Throw: 11 damage (PvP)");
    if (it.proj === "glowstick") lines.push("Throw: lights the area for 60s");
    if (it.kind === "light") lines.push("Lights your surroundings while held");
    if (it.effect === "doubleJump") lines.push("Accessory: jump again in mid-air");
    if (it.effect === "speed") lines.push("Accessory: +35% run speed");
    if (it.effect === "jump") lines.push("Accessory: jump about 50% higher");
    if (it.effect === "regen") lines.push("Accessory: regenerate 1.5 HP per second");
    if (it.effect === "miner") lines.push("Accessory: mine/swing 25% faster, +1.5 tiles reach, small light");
    if (it.effect === "shield") lines.push("Accessory: +4 defense, much less knockback");
    if (it.kind === "food") lines.push("Eat: heals " + it.heal + " HP · " + it.cooldown + "s cooldown");
    if (it.light && it.kind === "tile") lines.push("Lights your surroundings while held");
    return lines;
  }

  // ---- Recipes ---- station: null = by hand
  const R = (out, n, ing, station) => ({ out, n, ing, station: station || null });
  const RECIPES = [
    R("torch", 4, [["wood", 1]]),
    R("torch", 8, [["wood", 1], ["gel", 1]]),
    R("plank", 2, [["wood", 1]]),
    R("workbench", 1, [["wood", 10]]),
    R("platform", 2, [["wood", 1]], "workbench"),
    R("door", 1, [["wood", 6]], "workbench"),
    R("rope", 5, [["wood", 1]], "workbench"),
    R("woodWall", 4, [["wood", 1]], "workbench"),
    R("plankWall", 4, [["plank", 1]], "workbench"),
    R("dirtWall", 4, [["dirt", 1]], "workbench"),
    R("stoneWall", 4, [["stone", 1]], "workbench"),
    R("stoneBrick", 1, [["stone", 2]], "workbench"),
    R("brickWall", 4, [["stoneBrick", 1]], "workbench"),
    R("woodPick", 1, [["wood", 10]], "workbench"),
    R("woodSword", 1, [["wood", 7]], "workbench"),
    R("woodHammer", 1, [["wood", 8]], "workbench"),
    R("healPotion", 1, [["mushroom", 2]], "workbench"),
    R("glowstick", 4, [["mushroom", 1], ["torch", 1]], "workbench"),
    R("furnace", 1, [["stone", 20], ["wood", 4], ["torch", 3]], "workbench"),
    R("ironBar", 1, [["ironOre", 3]], "furnace"),
    R("goldBar", 1, [["goldOre", 4]], "furnace"),
    R("anvil", 1, [["ironBar", 5]], "workbench"),
    R("ironPick", 1, [["ironBar", 10], ["wood", 3]], "anvil"),
    R("ironSword", 1, [["ironBar", 8]], "anvil"),
    R("ironHammer", 1, [["ironBar", 8], ["wood", 3]], "anvil"),
    R("ironHelmet", 1, [["ironBar", 10]], "anvil"),
    R("ironChest", 1, [["ironBar", 15]], "anvil"),
    R("ironLegs", 1, [["ironBar", 12]], "anvil"),
    R("lantern", 1, [["ironBar", 2], ["torch", 1]], "anvil"),
    R("bomb", 3, [["ironBar", 1], ["torch", 2]], "anvil"),
    R("knife", 12, [["ironBar", 1]], "anvil"),
    R("swiftBoots", 1, [["ironBar", 10], ["mushroom", 3]], "anvil"),
    R("goldPick", 1, [["goldBar", 12], ["wood", 3]], "anvil"),
    R("goldSword", 1, [["goldBar", 10]], "anvil"),
    R("goldHelmet", 1, [["goldBar", 12]], "anvil"),
    R("goldChest", 1, [["goldBar", 18]], "anvil"),
    R("goldLegs", 1, [["goldBar", 14]], "anvil"),
    R("cloudCharm", 1, [["goldBar", 6], ["feather", 8]], "anvil"),
    R("springBoots", 1, [["ironBar", 4], ["wool", 6], ["gel", 10]], "anvil"),
    R("regenBand", 1, [["goldBar", 3], ["mushroom", 6], ["meat", 3]], "anvil"),
    R("minerCharm", 1, [["ironBar", 6], ["lens", 2], ["torch", 5]], "anvil"),
    R("shieldCharm", 1, [["ironBar", 10], ["bone", 8]], "anvil")
  ];

  // Chest loot: rolled from the world seed + chest position, so everyone gets the same chest.
  const ACCESSORIES = ["swiftBoots", "cloudCharm", "springBoots", "regenBand", "minerCharm", "shieldCharm"];
  function chestLoot(rng) {
    const out = [["torch", 5 + Math.floor(rng() * 8)]];
    const pool = [["ironBar", 3, 8], ["goldBar", 2, 6], ["healPotion", 1, 3], ["bomb", 2, 5], ["knife", 10, 20],
                  ["glowstick", 4, 8], ["rope", 10, 20], ["meat", 2, 4], ["ironOre", 6, 14], ["goldOre", 5, 10]];
    const picks = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < picks; i++) {
      const [id, a, b] = pool[Math.floor(rng() * pool.length)];
      out.push([id, a + Math.floor(rng() * (b - a + 1))]);
    }
    if (rng() < 0.45) out.push([ACCESSORIES[Math.floor(rng() * ACCESSORIES.length)], 1]);
    if (rng() < 0.15) out.push([rng() < 0.5 ? "ironPick" : "ironSword", 1]);
    return out;
  }

  const START_INVENTORY = [["woodPick", 1], ["woodSword", 1], ["woodHammer", 1], ["torch", 15]];

  window.Items = { T, TILES, W, WALLS, ITEMS, RECIPES, START_INVENTORY, ACCESSORIES, chestLoot, describe };
})();
