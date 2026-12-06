// Item, tile and wall data. Recipes and chest loot live in crafting.js,
// accessory effects and armor set bonuses in accessories.js.
(function () {
  // ---- Foreground tiles (ids 0-21 are unchanged from earlier builds) ----
  const T = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAVES: 5, DOOR: 6, DOOR_PART: 7,
    IRON_ORE: 8, GOLD_ORE: 9, PLANK: 10, STONE_BRICK: 11, PLATFORM: 12, ROPE: 13,
    TORCH: 14, MUSHROOM: 15, WORKBENCH: 16, FURNACE: 17, ANVIL: 18,
    CHEST: 19, CHEST_OPEN: 20, BEAM: 21,
    COPPER_ORE: 22, SILVER_ORE: 23, MYTHRIL_ORE: 24, ASH: 25, OBSIDIAN: 26, HELLSTONE: 27,
    HELLBRICK: 28, CHAIN: 29, SHADOW_CHEST: 30, SHADOW_CHEST_OPEN: 31, BRAZIER: 32,
    MOSS: 33, CRYSTAL: 34, CAMPFIRE: 35, HELLFORGE: 36,
    // biomes (v1.4)
    SAND: 37, SANDSTONE: 38, SNOW: 39, ICE: 40, JUNGLE_GRASS: 41, MUD: 42,
    BOREAL: 43, PINE_TOP: 44, MAHOGANY: 45, JUNGLE_TOP: 46, CACTUS: 47,
    TALL_GRASS: 48, FLOWER: 49, PEBBLE: 50, LOG: 51, LOG_R: 52, DRY_SHRUB: 53, SNOW_SHRUB: 54,
    JUNGLE_PLANT: 55, VINE: 56, BOREAL_PLANK: 57, MAHOGANY_PLANK: 58, CACTUS_BLOCK: 59, SANDSTONE_BRICK: 60,
    // doors are 1x2: a bottom tile that holds the state (closed / open left / open right) + 1 part above it
    DOOR_OL: 61, DOOR_OR: 62, DOOR_PART_O: 63,
    STORAGE_CHEST: 64,
    // underground structures (v1.9)
    SPIKES: 65, COBWEB: 66, CRUMBLE: 67, GLOW_MUSHROOM: 68, MUSHROOM_GRASS: 69, MUSHROOM_CAP: 70, MUSHROOM_STEM: 71,
    BOOKSHELF: 72, SWORD_PEDESTAL: 73, PEDESTAL: 74, ICICLE: 75,
    // the crust sealing off the Underworld (v1.16)
    LAVA_ROCK: 76,
    // Hell Sanctum (v1.19): the abyss seal, the 3-pedestal altar (empty / filled) and bridge platforms
    ABYSS_SEAL: 77, ALTAR_EMPTY_B: 78, ALTAR_EMPTY_I: 79, ALTAR_EMPTY_C: 80, ALTAR_B: 81, ALTAR_I: 82, ALTAR_C: 83, HELL_PLATFORM: 84,
    // the caves update (v1.22): minecart track, gem ores, geodes, crystal caverns, mushroom caves, cave hazards
    RAIL: 85, AMETHYST_ORE: 86, SAPPHIRE_ORE: 87, EMERALD_ORE: 88, RUBY_ORE: 89, DIAMOND_ORE: 90,
    GEODE: 91, CRYSTAL_BLOCK: 92, GAS_VENT: 93, MONSTER_NEST: 94, CRYSTAL_BLUE: 95,
    CLOUD: 96, SUNPLATE: 97, STARSTONE_ORE: 98,
    // builder's blocks (v1.25)
    GLASS: 99, WINDOW: 100, RED_BRICK: 101, SHINGLES: 102, POLISHED_STONE: 103, FENCE: 104, HANGING_LANTERN: 105,
    CURTAIN_RED: 106, CURTAIN_GREEN: 107
  };

  // solid: blocks movement · opaque: blocks light and hides the wall behind it
  // hard: hits needed at power 1 · minTier: pickaxe tier needed · ground: needs a block under it
  // climb: can be climbed with W/S (rope, chain) · chest: 1 normal, 2 shadow chest
  // tree: part of a tree (felled together) · crown: tree top with a big canopy drawn over it
  // deco: tiny surface prop, breaks in one hit and is replaced when you build over it
  // hang: hangs from the block above (vines) · slippery: ice · texTop: texture when nothing of the same kind is above
  const TILES = {
    [T.GRASS]:       { name: "Grass",        solid: 1, opaque: 1, hard: 2,   drop: "grass",      tex: "grass",      color: "#4caf3c" },
    [T.DIRT]:        { name: "Dirt",         solid: 1, opaque: 1, hard: 2,   drop: "dirt",       tex: "dirt",       color: "#8a5a32" },
    [T.STONE]:       { name: "Stone",        solid: 1, opaque: 1, hard: 4,   drop: "stone",      tex: "stone",      color: "#7d7d86" },
    [T.WOOD]:        { name: "Tree",                              hard: 3,   drop: "wood",       tex: "wood",       color: "#9c6a3a", tree: 1, ground: 1 },
    [T.LEAVES]:      { name: "Tree top",                          hard: 1,   drop: "wood",       tex: "wood",       color: "#2f8a2a", tree: 1 },
    [T.DOOR]:        { name: "Door (closed)", solid: 1,           hard: 2,   drop: "door",                          color: "#a8743f", door: "base", ground: 1 },
    [T.DOOR_PART]:   { name: "Door (closed)", solid: 1,           hard: 2,   drop: null,                            color: "#a8743f", door: "part" },
    [T.IRON_ORE]:    { name: "Iron Ore",     solid: 1, opaque: 1, hard: 4,   drop: "ironOre",    tex: "ironOre",    color: "#c9a27e", minTier: 2 },
    [T.GOLD_ORE]:    { name: "Gold Ore",     solid: 1, opaque: 1, hard: 5,   drop: "goldOre",    tex: "goldOre",    color: "#f0c84a", minTier: 3 },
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
    [T.SILVER_ORE]:  { name: "Silver Ore",   solid: 1, opaque: 1, hard: 4.5, drop: "silverOre",  tex: "silverOre",  color: "#d8dde6", minTier: 3 },
    [T.MYTHRIL_ORE]: { name: "Mythril Ore",  solid: 1, opaque: 1, hard: 7,   drop: "mythrilOre", tex: "mythrilOre", color: "#3fd0b0", minTier: 4 },
    [T.ASH]:         { name: "Ash",          solid: 1, opaque: 1, hard: 2,   drop: "ash",        tex: "ash",        color: "#5a5052" },
    [T.OBSIDIAN]:    { name: "Obsidian",     solid: 1, opaque: 1, hard: 8,   drop: "obsidian",   tex: "obsidian",   color: "#3a2a52", minTier: 5 },
    [T.HELLSTONE]:   { name: "Hellstone",    solid: 1, opaque: 1, hard: 8,   drop: "hellstone",  tex: "hellstone",  color: "#e0482a", minTier: 6, light: 0.45 },
    [T.HELLBRICK]:   { name: "Hell Brick",   solid: 1, opaque: 1, hard: 5,   drop: "hellbrick",  tex: "hellbrick",  color: "#6a2a2a", minTier: 6 },
    [T.CHAIN]:       { name: "Chain",        climb: 1,            hard: 0.5, drop: "chain",      tex: "chain",      color: "#8a909b" },
    [T.SHADOW_CHEST]:{ name: "Shadow Chest",                      hard: 3,   drop: null,         tex: "shadowChest",     color: "#3a2a52", ground: 1, chest: 2 },
    [T.SHADOW_CHEST_OPEN]: { name: "Open Shadow Chest",           hard: 3,   drop: "hellbrick",  tex: "shadowChestOpen", color: "#3a2a52", ground: 1 },
    [T.BRAZIER]:     { name: "Brazier",      light: 1.15,         hard: 2,   drop: "brazier",    tex: "brazier",    color: "#ff8a1e", ground: 1 },
    [T.MOSS]:        { name: "Mossy Stone",  solid: 1, opaque: 1, hard: 4,   drop: "stone",      tex: "moss",       color: "#4f8a3a" },
    [T.CRYSTAL]:     { name: "Crystal",      light: 0.7,          hard: 1,   drop: "crystalShard", tex: "crystal",  color: "#c87aff" },
    [T.CAMPFIRE]:    { name: "Campfire",     light: 1.1,          hard: 1.5, drop: "campfire",   tex: "campfire",   color: "#ff8a1e", ground: 1 },
    [T.HELLFORGE]:   { name: "Hellforge",    light: 0.9,          hard: 4,   drop: "hellforge",  tex: "hellforge",  color: "#6a2a2a", ground: 1, station: "hellforge" },

    // ---- biomes ----
    [T.SAND]:        { name: "Sand",         solid: 1, opaque: 1, hard: 1.5, drop: "sand",       tex: "sand",       color: "#e2c47a" },
    [T.SANDSTONE]:   { name: "Sandstone",    solid: 1, opaque: 1, hard: 3.5, drop: "sandstone",  tex: "sandstone",  color: "#c89a58" },
    [T.SNOW]:        { name: "Snow",         solid: 1, opaque: 1, hard: 1.5, drop: "snow",       tex: "snow",       color: "#eef4fb" },
    [T.ICE]:         { name: "Ice",          solid: 1, opaque: 1, hard: 2.5, drop: "ice",        tex: "ice",        color: "#9fd4f0", slippery: 1 },
    [T.JUNGLE_GRASS]:{ name: "Jungle Grass", solid: 1, opaque: 1, hard: 2,   drop: "mud",        tex: "jungleGrass",color: "#3a9a3a" },
    [T.MUD]:         { name: "Mud",          solid: 1, opaque: 1, hard: 2,   drop: "mud",        tex: "mud",        color: "#5a3a2a" },
    [T.BOREAL]:      { name: "Boreal Tree",                       hard: 3,   drop: "borealWood", tex: "boreal",     color: "#7a6a5a", tree: 1, ground: 1 },
    [T.PINE_TOP]:    { name: "Pine top",                          hard: 1,   drop: "borealWood", tex: "boreal",     color: "#2e6a4a", tree: 1, crown: "pine" },
    [T.MAHOGANY]:    { name: "Mahogany Tree",                     hard: 3.5, drop: "mahoganyWood", tex: "mahogany", color: "#7a3a2a", tree: 1, ground: 1 },
    [T.JUNGLE_TOP]:  { name: "Jungle canopy",                     hard: 1,   drop: "mahoganyWood", tex: "mahogany", color: "#2a7a2a", tree: 1, crown: "jungle" },
    [T.CACTUS]:      { name: "Cactus",                            hard: 2,   drop: "cactus",     tex: "cactus",     color: "#4a9a3a", tree: 1, ground: 1, texTop: "cactusTop" },
    [T.TALL_GRASS]:  { name: "Tall grass",                        hard: 0.1, drop: null,         tex: "tallGrass",  color: "#5cbf4a", ground: 1, deco: 1, sway: 1 },
    [T.FLOWER]:      { name: "Wildflower",                        hard: 0.1, drop: null,         tex: "flowerRed",  color: "#e8584a", ground: 1, deco: 1, sway: 1 },
    [T.PEBBLE]:      { name: "Pebbles",                           hard: 0.1, drop: "stone",      tex: "pebble",     color: "#8d8d96", ground: 1, deco: 1 },
    [T.LOG]:         { name: "Fallen log",                        hard: 1,   drop: "wood",       tex: null,         color: "#8a5a2b", ground: 1, deco: 1 },
    [T.LOG_R]:       { name: "Fallen log",                        hard: 1,   drop: "wood",       tex: null,         color: "#8a5a2b", ground: 1, deco: 1 },
    [T.DRY_SHRUB]:   { name: "Dry shrub",                         hard: 0.1, drop: null,         tex: "dryShrub",   color: "#a88a4a", ground: 1, deco: 1, sway: 1 },
    [T.SNOW_SHRUB]:  { name: "Frosty shrub",                      hard: 0.1, drop: null,         tex: "snowShrub",  color: "#7aa0a0", ground: 1, deco: 1, sway: 1 },
    [T.JUNGLE_PLANT]:{ name: "Jungle fern",                       hard: 0.1, drop: null,         tex: "junglePlant",color: "#2f8a2a", ground: 1, deco: 1, sway: 1 },
    [T.VINE]:        { name: "Vine",                              hard: 0.1, drop: "vine",       tex: "vine",       color: "#3a8a2a", hang: 1, deco: 1, sway: 1 },
    [T.BOREAL_PLANK]:  { name: "Boreal Plank",   solid: 1, opaque: 1, hard: 2, drop: "borealPlank",   tex: "borealPlank",   color: "#a08a70" },
    [T.MAHOGANY_PLANK]:{ name: "Mahogany Plank", solid: 1, opaque: 1, hard: 2, drop: "mahoganyPlank", tex: "mahoganyPlank", color: "#8a3a2a" },
    [T.CACTUS_BLOCK]:  { name: "Cactus Block",   solid: 1, opaque: 1, hard: 2, drop: "cactusBlock",   tex: "cactusBlock",   color: "#4a9a3a" },
    [T.SANDSTONE_BRICK]:{ name: "Sandstone Brick", solid: 1, opaque: 1, hard: 4, drop: "sandstoneBrick", tex: "sandstoneBrick", color: "#c8a060" },
    [T.DOOR_OL]:     { name: "Door (open)",                       hard: 2,   drop: "door",                          color: "#a8743f", door: "base", ground: 1, open: -1 },
    [T.DOOR_OR]:     { name: "Door (open)",                       hard: 2,   drop: "door",                          color: "#a8743f", door: "base", ground: 1, open: 1 },
    [T.DOOR_PART_O]: { name: "Door (open)",                       hard: 2,   drop: null,                            color: "#a8743f", door: "part" },
    // craftable storage chest (right-click to open; contents live in storage.js)
    [T.STORAGE_CHEST]:{ name: "Wooden Chest",                     hard: 2,   drop: "storageChest", tex: "storageChest", color: "#8a6a3a", ground: 1, storage: 1 },
    // ---- underground structures (v1.9) ----
    // spikes: hurt on touch · web: slows you down · crumble: breaks a moment after you stand on it
    // pedestal: 1 = the sword in the stone (right-click pulls it out and wakes the Bone Colossus)
    [T.SPIKES]:        { name: "Spikes",           hard: 1.5,  drop: "spikes",       tex: "spikes",        color: "#9aa0ab", ground: 1, spikes: 1 },
    [T.COBWEB]:        { name: "Cobweb",           hard: 0.15, drop: null,           tex: "cobweb",        color: "#d8dce4", web: 1 },
    [T.CRUMBLE]:       { name: "Cracked Brick",    solid: 1, opaque: 1, hard: 1, drop: null, tex: "crumbleBrick", color: "#76767f", crumble: 1 },
    [T.GLOW_MUSHROOM]: { name: "Glowing Mushroom", hard: 0.1,  drop: "glowMushroom", tex: "glowMushroom",  color: "#4ac8ff", ground: 1, light: 0.55 },
    [T.MUSHROOM_GRASS]:{ name: "Mushroom Grass",   solid: 1, opaque: 1, hard: 2, drop: "mud", tex: "mushroomGrass", color: "#3a5aa8", light: 0.12 },
    [T.MUSHROOM_CAP]:  { name: "Mushroom Cap",     solid: 1, hard: 1.5, drop: "glowMushroom", tex: "mushroomCap", color: "#3a7ad8", light: 0.35 },
    [T.MUSHROOM_STEM]: { name: "Mushroom Stem",    hard: 1.5,  drop: null,           tex: "mushroomStem",  color: "#c8d0e0" },
    [T.BOOKSHELF]:     { name: "Bookshelf",        hard: 2,    drop: "bookshelf",    tex: "bookshelf",     color: "#6a4a2a" },
    [T.SWORD_PEDESTAL]:{ name: "Sword in the Stone", hard: 4,  drop: null,           tex: "swordPedestal", color: "#a8a8b8", ground: 1, pedestal: 1, light: 0.45 },
    [T.PEDESTAL]:      { name: "Stone Pedestal",   hard: 4,    drop: "stoneBrick",   tex: "pedestal",      color: "#8d8d96", ground: 1 },
    // Lava Rock: the barrier above the Underworld. Needs a tier 6 (Eyeforged) pickaxe; bombs can't crack it.
    [T.LAVA_ROCK]:     { name: "Lava Rock",        solid: 1, opaque: 1, hard: 10, drop: "lavaRock", tex: "lavaRock", color: "#5a2418", minTier: 6, barrier: 1, light: 0.15 },
    // ---- Hell Sanctum: none of these can be mined or bombed (unbreakable) ----
    [T.ABYSS_SEAL]:    { name: "Abyss Seal",       solid: 1, opaque: 1, hard: 99, drop: null, tex: "abyssSeal", color: "#6a1418", unbreakable: 1, minTier: 99, light: 0.35 },
    [T.ALTAR_EMPTY_B]: { name: "Altar of Bones",   hard: 99, drop: null, tex: "altarEmptyB", color: "#4a2a2a", ground: 1, unbreakable: 1, altar: "bones" },
    [T.ALTAR_EMPTY_I]: { name: "Altar of the Iris", hard: 99, drop: null, tex: "altarEmptyI", color: "#4a2a2a", ground: 1, unbreakable: 1, altar: "iris" },
    [T.ALTAR_EMPTY_C]: { name: "Altar of the Core", hard: 99, drop: null, tex: "altarEmptyC", color: "#4a2a2a", ground: 1, unbreakable: 1, altar: "core" },
    [T.ALTAR_B]:       { name: "Altar of Bones",   hard: 99, drop: null, tex: "altarB", color: "#5affd8", ground: 1, unbreakable: 1, altarFull: "bones", light: 0.8 },
    [T.ALTAR_I]:       { name: "Altar of the Iris", hard: 99, drop: null, tex: "altarI", color: "#a84aff", ground: 1, unbreakable: 1, altarFull: "iris", light: 0.8 },
    [T.ALTAR_C]:       { name: "Altar of the Core", hard: 99, drop: null, tex: "altarC", color: "#ff7a1e", ground: 1, unbreakable: 1, altarFull: "core", light: 0.9 },
    [T.HELL_PLATFORM]: { name: "Hellbrick Bridge", platform: 1, hard: 2, drop: "hellPlatform", tex: "hellPlatform", color: "#6a2a2a" },
    [T.ICICLE]:        { name: "Icicle",           hard: 0.3,  drop: "ice",          tex: "icicle",        color: "#bfefff", hang: 1, light: 0.3 },
    // ---- caves update (v1.22) ----
    // rail: minecart track (right-click it to ride; drawn per frame so slopes join up, see caves.js)
    [T.RAIL]:          { name: "Minecart Track",   hard: 0.6,  drop: "minecartTrack", tex: null,           color: "#8a8f99", rail: 1 },
    // gem ores drop the gem itself; they glint a little in the dark
    [T.AMETHYST_ORE]:  { name: "Amethyst Ore",     solid: 1, opaque: 1, hard: 3.5, drop: "amethyst", tex: "amethystOre", color: "#b46aff", minTier: 1, light: 0.08, gem: 1 },
    [T.SAPPHIRE_ORE]:  { name: "Sapphire Ore",     solid: 1, opaque: 1, hard: 4.5, drop: "sapphire", tex: "sapphireOre", color: "#3a7aff", minTier: 2, light: 0.08, gem: 1 },
    [T.EMERALD_ORE]:   { name: "Emerald Ore",      solid: 1, opaque: 1, hard: 5,   drop: "emerald",  tex: "emeraldOre",  color: "#2ad870", minTier: 3, light: 0.08, gem: 1 },
    [T.RUBY_ORE]:      { name: "Ruby Ore",         solid: 1, opaque: 1, hard: 6,   drop: "ruby",     tex: "rubyOre",     color: "#ff3a4a", minTier: 4, light: 0.08, gem: 1 },
    [T.DIAMOND_ORE]:   { name: "Diamond Ore",      solid: 1, opaque: 1, hard: 7,   drop: "diamond",  tex: "diamondOre",  color: "#d8f8ff", minTier: 4, light: 0.1, gem: 1 },
    // a geode nodule in the rock: mine it to get a Geode, then use the Geode to crack it open
    [T.GEODE]:         { name: "Geode",            solid: 1, opaque: 1, hard: 4,   drop: "geode",    tex: "geodeTile",   color: "#8a7aa0", minTier: 2 },
    [T.CRYSTAL_BLOCK]: { name: "Crystal Block",    solid: 1, opaque: 1, hard: 3,   drop: "crystalBlock", tex: "crystalBlock", color: "#9a6ae0", light: 0.22 },
    // gas vent: puffs out a cloud of toxic gas every few seconds (caves.js)
    [T.GAS_VENT]:      { name: "Gas Vent",         solid: 1, opaque: 1, hard: 4,   drop: "stone",    tex: "gasVent",     color: "#6a8a3a", gasVent: 1 },
    // monster nest: keeps spawning cave monsters while players are near; break it for loot
    [T.MONSTER_NEST]:  { name: "Monster Nest",     hard: 8,    drop: null,           tex: "monsterNest",   color: "#7a2a4a", ground: 1, nest: 1, light: 0.3 },
    [T.CRYSTAL_BLUE]:  { name: "Blue Crystal",     light: 0.7, hard: 1, drop: "crystalShard", tex: "crystalBlue", color: "#6ac8ff" },
    // ---- sky update (v1.23) ----
    // clouds are solid but let light through, and landing on one never hurts
    [T.CLOUD]:         { name: "Cloud",            solid: 1, hard: 0.6, drop: "cloud",        tex: "cloud",        color: "#eef4ff", soft: 1 },
    [T.SUNPLATE]:      { name: "Sunplate Block",   solid: 1, opaque: 1, hard: 3, drop: "sunplate", tex: "sunplate",   color: "#e8c25a" },
    [T.STARSTONE_ORE]: { name: "Starstone Ore",    solid: 1, opaque: 1, hard: 5, drop: "starstoneOre", tex: "starstoneOre", color: "#8a9aff", minTier: 3, light: 0.18 },
    // ---- builder's blocks (v1.25) ----
    // glass and windows are solid but see-through: light (and sunshine) comes in, the wall behind shows
    // auto: joins up with the same block next to it (one big pane, frame only around the outside)
    [T.GLASS]:         { name: "Glass",            solid: 1, hard: 1,   drop: "glass",          tex: "glass",          color: "#bfe4ff", auto: 1 },
    [T.WINDOW]:        { name: "Wooden Window",    solid: 1, hard: 1.5, drop: "woodWindow",     tex: "woodWindow",     color: "#a8c8e0", auto: 1 },
    [T.RED_BRICK]:     { name: "Red Brick",        solid: 1, opaque: 1, hard: 4, drop: "redBrick", tex: "redBrick",     color: "#a8442e" },
    [T.SHINGLES]:      { name: "Roof Shingles",    solid: 1, opaque: 1, hard: 2.5, drop: "shingles", tex: "shingles",   color: "#6a3a44" },
    [T.POLISHED_STONE]:{ name: "Polished Stone",   solid: 1, opaque: 1, hard: 4, drop: "polishedStone", tex: "polishedStone", color: "#a4a6b0" },
    // fences: decoration you can walk through; lanterns hang from a block or platform above
    [T.FENCE]:         { name: "Wooden Fence",     hard: 1,    drop: "woodFence",      tex: "woodFence",      color: "#b07a44" },
    [T.HANGING_LANTERN]:{ name: "Hanging Lantern", hard: 0.8,  drop: "hangingLantern", tex: "hangingLantern", color: "#ffd04a", light: 1.0, hangs: 1 },
    // curtains (v1.27): cloth you walk through; the top one gets a curtain rod
    [T.CURTAIN_RED]:   { name: "Red Curtain",      hard: 0.5,  drop: "redCurtain",     tex: "curtainRed",     texTop: "curtainRedTop",   color: "#a8283a" },
    [T.CURTAIN_GREEN]: { name: "Green Curtain",    hard: 0.5,  drop: "greenCurtain",   tex: "curtainGreen",   texTop: "curtainGreenTop", color: "#2a9a3a" }
  };
  // tree tops: oak keeps its old id (LEAVES), the others have their own
  TILES[T.LEAVES].crown = "oak";

  // ---- Background walls ----
  const W = { NONE: 0, DIRT: 1, STONE: 2, WOOD: 3, PLANK: 4, BRICK: 5, OBSIDIAN: 6, HELLBRICK: 7,
              SANDSTONE: 8, SNOW: 9, ICE: 10, MUD: 11, BOREAL: 12, MAHOGANY: 13, SANDSTONE_BRICK: 14,
              MUSHROOM: 15, CRYSTAL: 16, SUNPLATE: 17, GLASS: 18, RED_BRICK: 19, POLISHED_STONE: 20, SEA_GLASS: 21, FRAMED_GLASS: 22 };
  const WALLS = {
    [W.DIRT]:      { name: "Dirt Wall",        hard: 1.5, drop: "dirtWall",      tex: "dirtWall",      color: "#4a3020" },
    [W.STONE]:     { name: "Stone Wall",       hard: 2.5, drop: "stoneWall",     tex: "stoneWall",     color: "#44444a" },
    [W.WOOD]:      { name: "Log Wall",         hard: 1.5, drop: "woodWall",      tex: "woodWall",      color: "#54391f" },
    [W.PLANK]:     { name: "Plank Wall",       hard: 1.5, drop: "plankWall",     tex: "plankWall",     color: "#5e4124" },
    [W.BRICK]:     { name: "Stone Brick Wall", hard: 2.5, drop: "brickWall",     tex: "brickWall",     color: "#4a4a50" },
    [W.OBSIDIAN]:  { name: "Obsidian Wall",    hard: 4,   drop: "obsidianWall",  tex: "obsidianWall",  color: "#231833" },
    [W.HELLBRICK]: { name: "Hell Brick Wall",  hard: 3.5, drop: "hellbrickWall", tex: "hellbrickWall", color: "#3a1616" },
    [W.SANDSTONE]: { name: "Sandstone Wall",   hard: 2,   drop: "sandstoneWall", tex: "sandstoneWall", color: "#6e5232" },
    [W.SNOW]:      { name: "Snow Wall",        hard: 1.5, drop: "snowWall",      tex: "snowWall",      color: "#7a8494" },
    [W.ICE]:       { name: "Ice Wall",         hard: 2,   drop: "iceWall",       tex: "iceWall",       color: "#4a6e86" },
    [W.MUD]:       { name: "Mud Wall",         hard: 1.5, drop: "mudWall",       tex: "mudWall",       color: "#352218" },
    [W.BOREAL]:    { name: "Boreal Wall",      hard: 1.5, drop: "borealWall",    tex: "borealWall",    color: "#5a4c3e" },
    [W.MAHOGANY]:  { name: "Mahogany Wall",    hard: 1.5, drop: "mahoganyWall",  tex: "mahoganyWall",  color: "#4e2018" },
    [W.SANDSTONE_BRICK]: { name: "Sandstone Brick Wall", hard: 2.5, drop: "sandstoneBrickWall", tex: "sandstoneBrickWall", color: "#6e5634" },
    [W.MUSHROOM]:  { name: "Mushroom Wall",    hard: 1.5, drop: "mushroomWall",  tex: "mushroomWall",  color: "#1e2a52" },
    [W.CRYSTAL]:   { name: "Crystal Wall",     hard: 2.5, drop: "crystalWall",   tex: "crystalWall",   color: "#3a2a5a" },
    [W.SUNPLATE]:  { name: "Sunplate Wall",    hard: 2,   drop: "sunplateWall",  tex: "sunplateWall",  color: "#6a5428" },
    // clear: sunlight shines through it and you can see the sky (or the dark cave) behind it
    // auto: joins with the same wall next to it; outside corners are rounded off, so shapes like octagons, diamonds
    // and arches come out of plain squares
    [W.GLASS]:     { name: "Glass Wall",       hard: 1,   drop: "glassWall",     tex: "glassWall",     color: "#8ab0cc", clear: 1, auto: 1, round: 1 },
    [W.SEA_GLASS]: { name: "Sea Glass Wall",   hard: 1,   drop: "seaGlassWall",  tex: "seaGlassWall",  color: "#3fa7a0", clear: 1, auto: 1, round: 1 },
    [W.FRAMED_GLASS]: { name: "Framed Glass Wall", hard: 1, drop: "framedGlassWall", tex: "framedGlassWall", color: "#7a9ab0", clear: 1, auto: 1 },
    [W.RED_BRICK]: { name: "Red Brick Wall",   hard: 2.5, drop: "redBrickWall",  tex: "redBrickWall",  color: "#5a2418" },
    [W.POLISHED_STONE]: { name: "Polished Stone Wall", hard: 2.5, drop: "polishedStoneWall", tex: "polishedStoneWall", color: "#55565e" }
  };

  // ---- Items ----
  // kind: pickaxe | hammer | sword | spear | bow | staff | boomerang | ammo | tile | wall |
  //       material | armor | potion | food | throw | light | accessory
  // mat (armor / tools): copper | iron | silver | gold | mythril | molten
  const ITEMS = {
    // pickaxes: power = damage per hit, tier = which ores it can mine:
    // 1 copper · 2 iron · 3 silver, gold · 4 mythril · 5 obsidian · 6 Lava Rock, hellstone (Eye King tier) · 7 everything
    woodPick:    { name: "Wooden Pickaxe",  icon: "woodPick",    kind: "pickaxe", power: 1,   tier: 1, speed: 0.30 },
    copperPick:  { name: "Copper Pickaxe",  icon: "copperPick",  kind: "pickaxe", power: 1.4, tier: 2, speed: 0.27, mat: "copper" },
    ironPick:    { name: "Iron Pickaxe",    icon: "ironPick",    kind: "pickaxe", power: 2,   tier: 3, speed: 0.22, mat: "iron" },
    silverPick:  { name: "Silver Pickaxe",  icon: "silverPick",  kind: "pickaxe", power: 2.6, tier: 3, speed: 0.20, mat: "silver" },
    goldPick:    { name: "Gold Pickaxe",    icon: "goldPick",    kind: "pickaxe", power: 3.5, tier: 4, speed: 0.16, mat: "gold" },
    mythrilPick: { name: "Mythril Pickaxe", icon: "mythrilPick", kind: "pickaxe", power: 5,   tier: 5, speed: 0.14, mat: "mythril" },
    eyeforgedPick:{ name: "Eyeforged Pickaxe", icon: "eyeforgedPick", kind: "pickaxe", power: 6, tier: 6, speed: 0.13, mat: "eyeforged" },
    moltenPick:  { name: "Molten Pickaxe",  icon: "moltenPick",  kind: "pickaxe", power: 7,   tier: 7, speed: 0.12, mat: "molten", fire: 1 },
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

    // biome gear
    cactusPick:   { name: "Cactus Pickaxe",       icon: "cactusPick",   kind: "pickaxe", power: 1.3, tier: 1, speed: 0.27, mat: "cactus" },
    cactusSword:  { name: "Cactus Sword",         icon: "cactusSword",  kind: "sword", dmg: 10, speed: 0.27 },
    mandibleBlade:{ name: "Mandible Blade",       icon: "mandibleBlade",kind: "sword", dmg: 16, speed: 0.24, size: 1.1 },
    iceBlade:     { name: "Ice Blade",            icon: "iceBlade",     kind: "sword", dmg: 21, speed: 0.22, size: 1.15 },
    jungleSpear:  { name: "Jungle Spear",         icon: "jungleSpear",  kind: "spear", dmg: 18, speed: 0.32, reach: 60 },

    // special chest loot: giant swords (long slender blades: slow, long sweeping reach, heavy knockback)
    // size sets the reach: 38 px x size (the long sprite is scaled to match). glow = slash trail colour.
    greatblade:   { name: "Greatblade",           icon: "greatblade",   kind: "sword", dmg: 27, speed: 0.5,  size: 2.2, kb: 2.0, giant: 1, glow: "#e8f4ff" },
    titanClaymore:{ name: "Titan Claymore",       icon: "titanClaymore",kind: "sword", dmg: 44, speed: 0.55, size: 2.4, kb: 2.4, giant: 1, glow: "#fff1a6" },
    doombringer:  { name: "Doombringer",          icon: "doombringer",  kind: "sword", dmg: 64, speed: 0.6,  size: 2.6, kb: 2.8, giant: 1, fire: 1, glow: "#ffb04a" },
    // the unique reward of a Sword Shrine: pulled from the stone (wakes the Bone Colossus)
    ancientBlade: { name: "Ancient Blade",        icon: "ancientBlade", kind: "sword", dmg: 26, speed: 0.27, size: 1.15, kb: 1.1, beam: 0.5, ancient: 1, glow: "#aaffe8" },
    // Eye King boss loot: fires homing mini-eyes
    // boss-tier gear: Bonewarden (Bone Colossus) and Eyeforged (Eye King)
    // the Abyssal Wall's prize: a fast hellfire repeater (turns arrows into flaming bolts)
    abyssalRepeater:{ name: "Abyssal Repeater",   icon: "abyssalRepeater", kind: "bow", dmg: 22, speed: 0.2, vel: 720, fire: 1 },
    eyeforgedSword:{ name: "Eyeforged Blade",     icon: "eyeforgedSword", kind: "sword", dmg: 34, speed: 0.22, size: 1.3 },
    boneBow:      { name: "Bonewarden Bow",       icon: "boneBow",      kind: "bow", dmg: 12, speed: 0.4, vel: 560 },
    eyeStaff:     { name: "Eye Staff",            icon: "eyeStaff",     kind: "staff", dmg: 24, mana: 7, speed: 0.3, proj: "miniEye" },
    grapplingHook:{ name: "Grappling Hook",       icon: "grapplingHook",kind: "hook", range: 340, vel: 980, pull: 440 },
    // ---- caves update (v1.22): gem staffs (magic bolts in the gem's colour) and gem hooks (longer, faster) ----
    amethystStaff:{ name: "Amethyst Staff",       icon: "amethystStaff", kind: "staff", dmg: 13, mana: 5, speed: 0.26, proj: "amethystBolt" },
    sapphireStaff:{ name: "Sapphire Staff",       icon: "sapphireStaff", kind: "staff", dmg: 16, mana: 6, speed: 0.25, proj: "sapphireBolt" },
    emeraldStaff: { name: "Emerald Staff",        icon: "emeraldStaff",  kind: "staff", dmg: 19, mana: 6, speed: 0.24, proj: "emeraldBolt" },
    rubyStaff:    { name: "Ruby Staff",           icon: "rubyStaff",     kind: "staff", dmg: 23, mana: 7, speed: 0.23, proj: "rubyBolt" },
    diamondStaff: { name: "Diamond Staff",        icon: "diamondStaff",  kind: "staff", dmg: 27, mana: 8, speed: 0.22, proj: "diamondBolt" },
    amethystHook: { name: "Amethyst Hook",        icon: "amethystHook",  kind: "hook", range: 380, vel: 1060, pull: 470, gem: "#b46aff" },
    sapphireHook: { name: "Sapphire Hook",        icon: "sapphireHook",  kind: "hook", range: 410, vel: 1120, pull: 500, gem: "#3a7aff" },
    emeraldHook:  { name: "Emerald Hook",         icon: "emeraldHook",   kind: "hook", range: 440, vel: 1180, pull: 530, gem: "#2ad870" },
    rubyHook:     { name: "Ruby Hook",            icon: "rubyHook",      kind: "hook", range: 470, vel: 1240, pull: 560, gem: "#ff3a4a" },
    diamondHook:  { name: "Diamond Hook",         icon: "diamondHook",   kind: "hook", range: 520, vel: 1320, pull: 610, gem: "#d8f8ff" },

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
    door:       { name: "Wooden Door",  icon: "door",       kind: "tile", tile: T.DOOR },
    storageChest:{ name: "Wooden Chest", icon: "storageChest", kind: "tile", tile: T.STORAGE_CHEST },
    spikes:     { name: "Spikes",       icon: "spikes",     kind: "tile", tile: T.SPIKES },
    glowMushroom:{ name: "Glowing Mushroom", icon: "glowMushroom", kind: "tile", tile: T.GLOW_MUSHROOM },
    bookshelf:  { name: "Bookshelf",    icon: "bookshelf",  kind: "tile", tile: T.BOOKSHELF },
    // buckets: left-click a full liquid tile to scoop it, left-click an empty spot to pour
    // dropped by the Bone Colossus; use it at night to summon the Eye King
    // points the way to the nearest unmarked Sword Shrine and pins it on everyone's map
    ancientCompass:{ name: "Ancient Compass",  icon: "ancientCompass", kind: "locator" },
    // money: dropped by enemies and bosses, paid by shopkeepers for your items, spent in their shops
    coin:          { name: "Gold Coin",         icon: "coin",           kind: "material" },
    // the 3 ritual artifacts for the Hell Sanctum altar (each a boss drop / chest find AND craftable)
    relicOfBones:  { name: "Relic of Bones",    icon: "relicOfBones",   kind: "material", ritual: "bones" },
    cursedVoidIris:{ name: "Cursed Void Iris",  icon: "cursedVoidIris", kind: "material", ritual: "iris" },
    moltenAbyssCore:{ name: "Molten Abyss Core", icon: "moltenAbyssCore", kind: "material", ritual: "core" },
    abyssalCompass:{ name: "Abyssal Compass",   icon: "abyssalCompass", kind: "locator", target: "sanctum" },
    hellPlatform:  { name: "Hellbrick Bridge",  icon: "hellPlatform",   kind: "tile", tile: T.HELL_PLATFORM },
    minecartTrack: { name: "Minecart Track",    icon: "minecartTrack",  kind: "tile", tile: T.RAIL },
    crystalBlock:  { name: "Crystal Block",     icon: "crystalBlock",   kind: "tile", tile: T.CRYSTAL_BLOCK },
    // ---- sky update (v1.23) ----
    cloud:         { name: "Cloud",             icon: "cloud",          kind: "tile", tile: T.CLOUD },
    sunplate:      { name: "Sunplate Block",    icon: "sunplate",       kind: "tile", tile: T.SUNPLATE },
    starstoneOre:  { name: "Starstone Ore",     icon: "starstoneOre",   kind: "tile", tile: T.STARSTONE_ORE },
    sunplateWall:  { name: "Sunplate Wall",     icon: "sunplateWall",   kind: "wall", wall: W.SUNPLATE },
    // builder's blocks (v1.25)
    glass:         { name: "Glass",             icon: "glass",          kind: "tile", tile: T.GLASS },
    woodWindow:    { name: "Wooden Window",     icon: "woodWindow",     kind: "tile", tile: T.WINDOW },
    redBrick:      { name: "Red Brick",         icon: "redBrick",       kind: "tile", tile: T.RED_BRICK },
    shingles:      { name: "Roof Shingles",     icon: "shingles",       kind: "tile", tile: T.SHINGLES },
    polishedStone: { name: "Polished Stone",    icon: "polishedStone",  kind: "tile", tile: T.POLISHED_STONE },
    woodFence:     { name: "Wooden Fence",      icon: "woodFence",      kind: "tile", tile: T.FENCE },
    hangingLantern:{ name: "Hanging Lantern",   icon: "hangingLantern", kind: "tile", tile: T.HANGING_LANTERN },
    glassWall:     { name: "Glass Wall",        icon: "glassWall",      kind: "wall", wall: W.GLASS },
    seaGlassWall:  { name: "Sea Glass Wall",    icon: "seaGlassWall",   kind: "wall", wall: W.SEA_GLASS },
    framedGlassWall:{ name: "Framed Glass Wall", icon: "framedGlassWall", kind: "wall", wall: W.FRAMED_GLASS },
    redCurtain:    { name: "Red Curtain",       icon: "curtainRed",     kind: "tile", tile: T.CURTAIN_RED },
    greenCurtain:  { name: "Green Curtain",     icon: "curtainGreen",   kind: "tile", tile: T.CURTAIN_GREEN },
    redBrickWall:  { name: "Red Brick Wall",    icon: "redBrickWall",   kind: "wall", wall: W.RED_BRICK },
    polishedStoneWall:{ name: "Polished Stone Wall", icon: "polishedStoneWall", kind: "wall", wall: W.POLISHED_STONE },
    starstoneBar:  { name: "Starstone Bar",     icon: "starstoneBar",   kind: "material" },
    // mage: mana weapons (the Starweave set and the Arcane Band make them stronger)
    starfallStaff: { name: "Starfall Staff",    icon: "starfallStaff",  kind: "staff", dmg: 30, mana: 11, speed: 0.4, proj: "fallingStar", star: 1 },
    stormTome:     { name: "Storm Tome",        icon: "stormTome",      kind: "staff", dmg: 24, mana: 8,  speed: 0.24, proj: "stormBolt" },
    // summoner: minion staves (use one to call a minion; you can have 1 at a time, more with summoner gear)
    slimeStaff:    { name: "Slime Staff",       icon: "slimeStaff",     kind: "minionStaff", minion: "slime", dmg: 9,  mana: 10 },
    hawkStaff:     { name: "Sky Hawk Staff",    icon: "hawkStaff",      kind: "minionStaff", minion: "hawk",  dmg: 15, mana: 10 },
    skullStaff:    { name: "Bone Skull Staff",  icon: "skullStaff",     kind: "minionStaff", minion: "skull", dmg: 21, mana: 10 },
    impStaff:      { name: "Imp Staff",         icon: "impStaff",       kind: "minionStaff", minion: "imp",   dmg: 28, mana: 10 },
    // v1.24 The Puppeteer: its summon item, its drops and Threadbound armor
    marionetteStaff:{ name: "Marionette Staff", icon: "marionetteStaff", kind: "minionStaff", minion: "puppet", dmg: 42, mana: 10 },
    cursedMarionette:{ name: "Cursed Marionette", icon: "cursedMarionette", kind: "summon", boss: "puppeteer" },
    soulThread:    { name: "Soul Thread",       icon: "soulThread",     kind: "material" },
    geode:         { name: "Geode",             icon: "geode",          kind: "geode" },
    eyeArtifact:{ name: "Cursed Eye Artifact", icon: "eyeArtifact", kind: "summon", boss: "giantEye" },
    // summons the Bone Colossus again: only inside a Sword Shrine whose sword has been pulled
    ancientSkull:{ name: "Ancient Skull",      icon: "ancientSkull", kind: "summon", boss: "boneColossus" },
    bucket:     { name: "Empty Bucket", icon: "bucket",      kind: "bucket" },
    waterBucket:{ name: "Water Bucket", icon: "waterBucket", kind: "bucket", liquid: "water" },
    lavaBucket: { name: "Lava Bucket",  icon: "lavaBucket",  kind: "bucket", liquid: "lava" },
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
    sand:       { name: "Sand Block",   icon: "sand",       kind: "tile", tile: T.SAND },
    sandstone:  { name: "Sandstone",    icon: "sandstone",  kind: "tile", tile: T.SANDSTONE },
    snow:       { name: "Snow Block",   icon: "snow",       kind: "tile", tile: T.SNOW },
    ice:        { name: "Ice Block",    icon: "ice",        kind: "tile", tile: T.ICE },
    mud:        { name: "Mud Block",    icon: "mud",        kind: "tile", tile: T.MUD },
    borealPlank:   { name: "Boreal Plank",    icon: "borealPlank",    kind: "tile", tile: T.BOREAL_PLANK },
    mahoganyPlank: { name: "Mahogany Plank",  icon: "mahoganyPlank",  kind: "tile", tile: T.MAHOGANY_PLANK },
    cactusBlock:   { name: "Cactus Block",    icon: "cactusBlock",    kind: "tile", tile: T.CACTUS_BLOCK },
    sandstoneBrick:{ name: "Sandstone Brick", icon: "sandstoneBrick", kind: "tile", tile: T.SANDSTONE_BRICK },

    // walls
    dirtWall:      { name: "Dirt Wall",        icon: "dirtWall",      kind: "wall", wall: W.DIRT },
    stoneWall:     { name: "Stone Wall",       icon: "stoneWall",     kind: "wall", wall: W.STONE },
    woodWall:      { name: "Log Wall",         icon: "woodWall",      kind: "wall", wall: W.WOOD },
    plankWall:     { name: "Plank Wall",       icon: "plankWall",     kind: "wall", wall: W.PLANK },
    brickWall:     { name: "Stone Brick Wall", icon: "brickWall",     kind: "wall", wall: W.BRICK },
    obsidianWall:  { name: "Obsidian Wall",    icon: "obsidianWall",  kind: "wall", wall: W.OBSIDIAN },
    hellbrickWall: { name: "Hell Brick Wall",  icon: "hellbrickWall", kind: "wall", wall: W.HELLBRICK },
    sandstoneWall: { name: "Sandstone Wall",   icon: "sandstoneWall", kind: "wall", wall: W.SANDSTONE },
    snowWall:      { name: "Snow Wall",        icon: "snowWall",      kind: "wall", wall: W.SNOW },
    iceWall:       { name: "Ice Wall",         icon: "iceWall",       kind: "wall", wall: W.ICE },
    mudWall:       { name: "Mud Wall",         icon: "mudWall",       kind: "wall", wall: W.MUD },
    borealWall:    { name: "Boreal Wall",      icon: "borealWall",    kind: "wall", wall: W.BOREAL },
    mahoganyWall:  { name: "Mahogany Wall",    icon: "mahoganyWall",  kind: "wall", wall: W.MAHOGANY },
    sandstoneBrickWall: { name: "Sandstone Brick Wall", icon: "sandstoneBrickWall", kind: "wall", wall: W.SANDSTONE_BRICK },
    mushroomWall:  { name: "Mushroom Wall",    icon: "mushroomWall",  kind: "wall", wall: W.MUSHROOM },
    crystalWall:   { name: "Crystal Wall",     icon: "crystalWall",   kind: "wall", wall: W.CRYSTAL },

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
    ancientBone:  { name: "Ancient Bone",   icon: "ancientBone",  kind: "material" },      // Bone Colossus drop
    cursedFragment:{ name: "Cursed Eye Fragment", icon: "cursedFragment", kind: "material" },   // Eye King drop
    lavaRock:     { name: "Lava Rock",      icon: "lavaRock",     kind: "tile", tile: T.LAVA_ROCK },
    demonHorn:    { name: "Demon Horn",     icon: "demonHorn",    kind: "material" },
    batWing:      { name: "Hellbat Wing",   icon: "batWing",      kind: "material" },
    magmaGel:     { name: "Magma Gel",      icon: "magmaGel",     kind: "material" },
    serpentScale: { name: "Serpent Scale",  icon: "serpentScale", kind: "material" },
    borealWood:   { name: "Boreal Wood",    icon: "borealWood",   kind: "material" },
    mahoganyWood: { name: "Rich Mahogany",  icon: "mahoganyWood", kind: "material" },
    cactus:       { name: "Cactus",         icon: "cactusItem",   kind: "material" },
    stinger:      { name: "Stinger",        icon: "stinger",      kind: "material" },
    antlionMandible: { name: "Antlion Mandible", icon: "antlionMandible", kind: "material" },
    ancientCloth: { name: "Ancient Cloth",  icon: "ancientCloth", kind: "material" },
    fur:          { name: "Fur",            icon: "fur",          kind: "material" },
    frostCore:    { name: "Frost Core",     icon: "frostCore",    kind: "material" },
    vine:         { name: "Vine",           icon: "vineItem",     kind: "material" },
    // gems (from gem ores, geodes and crystal cavern monsters)
    amethyst:     { name: "Amethyst",       icon: "amethyst",     kind: "material", gemOf: "#b46aff" },
    sapphire:     { name: "Sapphire",       icon: "sapphire",     kind: "material", gemOf: "#3a7aff" },
    emerald:      { name: "Emerald",        icon: "emerald",      kind: "material", gemOf: "#2ad870" },
    ruby:         { name: "Ruby",           icon: "ruby",         kind: "material", gemOf: "#ff3a4a" },
    diamond:      { name: "Diamond",        icon: "diamond",      kind: "material", gemOf: "#d8f8ff" },
    sporeSac:     { name: "Spore Sac",      icon: "sporeSac",     kind: "material" },

    // consumables and misc
    healPotion: { name: "Healing Potion", icon: "healPotion", kind: "potion", heal: 60, cooldown: 20 },
    manaPotion: { name: "Mana Potion",    icon: "manaPotion", kind: "potion", mana: 100, cooldown: 8 },
    meat:       { name: "Raw Meat",       icon: "meat",       kind: "food", heal: 20, cooldown: 6 },
    mushroomStew:{ name: "Mushroom Stew", icon: "mushroomStew", kind: "food", heal: 45, cooldown: 12 },
    sporeBomb:  { name: "Spore Bomb",     icon: "sporeBomb",  kind: "throw", proj: "sporeBomb", cooldown: 0.7, dmg: 28 },
    bomb:       { name: "Bomb",           icon: "bomb",       kind: "throw", proj: "bomb",      cooldown: 0.6 },
    knife:      { name: "Throwing Knife", icon: "knife",      kind: "throw", proj: "knife",     cooldown: 0.28 },
    glowstick:  { name: "Glowstick",      icon: "glowstick",  kind: "throw", proj: "glowstick", cooldown: 0.4 },
    lantern:    { name: "Lantern",        icon: "lantern",    kind: "light", light: 1.35 }
  };

  // armor: [mat, display name, def head/chest/legs]
  // progression: ore sets -> Bonewarden (Bone Colossus) -> Eyeforged (Eye King) -> Molten (Underworld)
  const ARMOR_SETS = [
    ["cactus", "Cactus", [1, 2, 1]], ["copper", "Copper", [1, 2, 1]], ["iron", "Iron", [2, 3, 2]], ["silver", "Silver", [2, 4, 3]],
    ["gold", "Gold", [3, 5, 3]], ["mythril", "Mythril", [4, 6, 5]], ["bonewarden", "Bonewarden", [5, 7, 5]],
    ["eyeforged", "Eyeforged", [5, 8, 6]], ["molten", "Molten", [6, 10, 8]],
    // v1.23 class sets: Starweave (mage) and Plumeweave (summoner), both from the sky islands
    ["starweave", "Starweave", [2, 4, 3]], ["plumeweave", "Plumeweave", [2, 4, 2]],
    // v1.24 summoner endgame set from the Puppeteer's Soul Thread
    ["threadbound", "Threadbound", [5, 8, 6]]
  ];
  for (const [mat, label, defs] of ARMOR_SETS) {
    ITEMS[mat + "Helmet"] = { name: label + " Helmet",     icon: mat + "Helmet", kind: "armor", slot: "head",  def: defs[0], mat };
    ITEMS[mat + "Chest"]  = { name: label + " Chestplate", icon: mat + "Chest",  kind: "armor", slot: "chest", def: defs[1], mat };
    ITEMS[mat + "Legs"]   = { name: label + " Leggings",   icon: mat + "Legs",   kind: "armor", slot: "legs",  def: defs[2], mat };
  }

  // accessories come from accessories.js (loaded before this file)
  for (const [id, a] of Object.entries(Accessories.LIST)) ITEMS[id] = { name: a.name, icon: id, kind: "accessory", effect: a.effect };

  const SINGLE = ["pickaxe", "hammer", "sword", "spear", "bow", "staff", "boomerang", "armor", "accessory", "light", "hook", "bucket", "minionStaff"];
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
    if (it.ancient) lines.push("Ancient: unique blade sealed in a Sword Shrine's stone", "Every swing fires a short spectral beam (half damage)", "Glows with a pale ancient light");
    else if (it.giant) lines.push("Giant sword: slow, long sweeping reach (" + (38 * it.size / 16).toFixed(1) + " tiles), heavy knockback");
    if (it.fire || it.mat === "molten") lines.push("Glows with warm firelight in the dark");
    if (k === "locator" && it.target === "sanctum") lines.push("Use it to pin the Hell Sanctum on the map (M)", "Marks it for your whole room · used up");
    else if (k === "locator") lines.push("Use it to pin the nearest Sword Shrine on the map (M)", "Marks it for your whole room · used up");
    if (it.icon === "coin") lines.push("Money: spend it at the shopkeepers (they move into houses you build)");
    if (it.ritual) lines.push("Ritual artifact: place it on its pedestal at the Hell Sanctum altar", "All three together open the Sealed Abyss");
    if (k === "summon" && it.boss === "giantEye") lines.push("Use it at night to summon the Eye King", "Only opens in the dark: does nothing by day", "Dropped by the Bone Colossus, or craft it at an anvil");
    if (k === "summon" && it.boss === "boneColossus") lines.push("Use it inside a Sword Shrine (sword already pulled)", "to wake the Bone Colossus again");
    if (k === "summon" && it.boss === "puppeteer") lines.push("Use it to summon The Puppeteer", "Only answers once the Abyssal Wall has fallen", "Cut its strings to stun it · it makes shadow copies of you");
    if (it.id === "soulThread") lines.push("Boss material from The Puppeteer: Threadbound armor");
    if (it.id === "marionetteStaff") lines.push("The Puppeteer's own trick: a marionette that dashes through enemies");
    if (it.icon === "ancientBone") lines.push("Boss material: Bonewarden armor and bow");
    if (it.icon === "cursedFragment") lines.push("Boss material: Eyeforged pickaxe (breaks Lava Rock), blade and armor");
    if (it.proj === "miniEye") lines.push("Fires mini-eyes that home in on enemies");
    if (k === "hook" && it.gem) lines.push("Gem hook: reaches " + Math.round(it.range / 16) + " tiles, fires and reels in faster");
    if (it.tile === T.RAIL) lines.push("Right-click a track to ride a minecart · A/D speed up, Space jumps, S gets out");
    if (k === "geode") lines.push("Use it to crack it open: gems, crystal shards and sometimes coins");
    if (it.gemOf) lines.push("Gem: craft gem staffs and gem hooks at an anvil, or sell it");
    if (it.proj === "sporeBomb") lines.push("Throw: bursts into a cloud of spores that hurts everything inside");
    if (it.id === "sporeSac") lines.push("From mushroom cave monsters · makes Spore Bombs");
    if (k === "bucket") lines.push(it.liquid ? "Left-click an empty spot to pour out the " + it.liquid : "Left-click a full tile of water or lava to scoop it up");
    if (k === "hook") lines.push("Press F to fire it at the cursor (just keep it in your inventory)", "Latches onto blocks and reels you in · Space or F lets go");
    if (k === "spear") lines.push(it.dmg + " damage · long thrust (" + Math.round(it.reach / 16 * 10) / 10 + " tiles)");
    if (k === "bow") lines.push("+" + it.dmg + " arrow damage · uses arrows" + (it.fire ? " · turns arrows into fire arrows" : ""));
    if (k === "ammo") lines.push(it.dmg + " damage arrow · fire it with a bow");
    if (k === "staff") lines.push(it.dmg + " magic damage · " + it.mana + " mana per cast");
    if (it.star) lines.push("Calls stars down from the sky onto the cursor (they fall through blocks)");
    if (it.proj === "stormBolt") lines.push("Fast lightning bolts that pierce up to 4 enemies");
    if (k === "minionStaff") lines.push("Summons a " + it.name.replace(" Staff", "") + " minion · " + it.dmg + " summon damage · " + it.mana + " mana",
                                         "Minions follow you and fight on their own", "Minion slots: 1, more with summoner gear (oldest minion leaves when full)");
    if (it.id === "starstoneBar") lines.push("Sky material: Starweave and Plumeweave armor, Storm Tome, Sky Hawk Staff");
    if (it.tile === T.CLOUD) lines.push("Soft: landing on a cloud never hurts");
    if (k === "boomerang") lines.push(it.dmg + " damage · thrown, comes back to you");
    if (k === "tile") lines.push(it.tile === T.CHAIN ? "Hangs from blocks or walls · climb with W/S" : it.tile === T.DOOR ? "Door, 2 tall · opens by itself when you walk up to it" : it.tile === T.STORAGE_CHEST ? "Storage for 20 stacks · right-click to open · shared with your room" : "Placeable block");
    if (it.tile === T.GLASS || it.tile === T.WINDOW) lines.push("See-through: light and sunshine come in, the wall behind shows");
    if (it.tile === T.FENCE) lines.push("Decoration: you can walk through it");
    if (it.tile === T.HANGING_LANTERN) lines.push("Hangs under a block or platform · bright light");
    if (it.wall === W.GLASS || it.wall === W.SEA_GLASS || it.wall === W.FRAMED_GLASS) lines.push("See-through wall: sunlight shines in", "Joins up with the same glass next to it: outside corners round off, so you can shape windows (crosses, diamonds, arches...)");
    if (it.wall === W.FRAMED_GLASS) lines.push("Wooden bars between the panes");
    if (it.tile === T.WINDOW || it.tile === T.GLASS) lines.push("Joins up with the same block next to it");
    if (it.tile === T.CURTAIN_RED || it.tile === T.CURTAIN_GREEN) lines.push("Cloth you walk through · stack them to hang a long curtain");
    if (k === "wall") lines.push("Placeable background wall");
    if (k === "material") lines.push("Crafting material");
    if (it.tile === T.ICE) lines.push("Slippery!");
    if (k === "armor") {
      lines.push(it.def + " defense · " + it.slot + " slot");
      const set = Accessories.SETS[it.mat];
      if (set) lines.push("Full set: " + set.text);
    }
    if (k === "potion") lines.push(it.heal ? "Heals " + it.heal + " HP · " + it.cooldown + "s cooldown · H to quick-heal" : "Restores " + it.mana + " mana · N to quick-use");
    if (["wood", "borealWood", "mahoganyWood"].includes(it.id)) lines.push("Counts as Wood in every recipe");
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
