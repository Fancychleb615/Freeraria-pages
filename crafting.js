// Recipes and chest loot.
// station: null = by hand · "workbench" | "furnace" | "anvil" | "hellforge" = stand near one (5 tiles)
// "wood" in a recipe accepts any wood type (Wood, Boreal Wood, Rich Mahogany), see GROUPS.
(function () {
  const R = (out, n, ing, station) => ({ out, n, ing, station: station || null });
  const RECIPES = [
    // ---- by hand ----
    R("torch", 4, [["wood", 1]]),
    R("torch", 8, [["wood", 1], ["gel", 1]]),
    R("plank", 2, [["wood", 1]]),
    R("workbench", 1, [["wood", 10]]),
    R("campfire", 1, [["wood", 10], ["torch", 5]]),

    // ---- workbench ----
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
    R("woodBow", 1, [["wood", 10]], "workbench"),
    R("woodArrow", 10, [["wood", 1], ["stone", 1]], "workbench"),
    R("flamingArrow", 10, [["woodArrow", 10], ["torch", 1]], "workbench"),
    R("woodBoomerang", 1, [["wood", 12]], "workbench"),
    R("sparkWand", 1, [["wood", 10], ["lens", 2], ["crystalShard", 3]], "workbench"),
    R("healPotion", 1, [["mushroom", 2]], "workbench"),
    R("manaPotion", 1, [["crystalShard", 1], ["gel", 2]], "workbench"),
    R("glowstick", 4, [["mushroom", 1], ["torch", 1]], "workbench"),
    R("furnace", 1, [["stone", 20], ["wood", 4], ["torch", 3]], "workbench"),
    R("storageChest", 1, [["wood", 8], ["ironBar", 2]], "workbench"),
    R("bookshelf", 1, [["wood", 10]], "workbench"),
    R("ancientCompass", 1, [["stone", 20], ["copperBar", 3], ["torch", 5]], "workbench"),
    // biome blocks and walls
    R("borealPlank", 2, [["borealWood", 1]], "workbench"),
    R("mahoganyPlank", 2, [["mahoganyWood", 1]], "workbench"),
    R("cactusBlock", 1, [["cactus", 1]], "workbench"),
    R("sandstoneBrick", 1, [["sandstone", 2]], "workbench"),
    R("borealWall", 4, [["borealPlank", 1]], "workbench"),
    R("mahoganyWall", 4, [["mahoganyPlank", 1]], "workbench"),
    R("sandstoneWall", 4, [["sandstone", 1]], "workbench"),
    R("sandstoneBrickWall", 4, [["sandstoneBrick", 1]], "workbench"),
    R("snowWall", 4, [["snow", 1]], "workbench"),
    R("iceWall", 4, [["ice", 1]], "workbench"),
    R("mudWall", 4, [["mud", 1]], "workbench"),
    // cactus gear
    R("cactusPick", 1, [["cactus", 15]], "workbench"),
    R("cactusSword", 1, [["cactus", 10]], "workbench"),
    R("cactusHelmet", 1, [["cactus", 15]], "workbench"),
    R("cactusChest", 1, [["cactus", 25]], "workbench"),
    R("cactusLegs", 1, [["cactus", 20]], "workbench"),

    // ---- furnace: smelting ----
    R("copperBar", 1, [["copperOre", 4]], "furnace"),
    R("ironBar", 1, [["ironOre", 4]], "furnace"),
    R("silverBar", 1, [["silverOre", 5]], "furnace"),
    R("goldBar", 1, [["goldOre", 5]], "furnace"),
    R("mythrilBar", 1, [["mythrilOre", 6]], "furnace"),
    R("hellbrick", 2, [["ash", 2], ["obsidian", 1]], "furnace"),
    R("obsidianWall", 4, [["obsidian", 1]], "furnace"),
    R("hellbrickWall", 4, [["hellbrick", 1]], "furnace"),
    R("obsidianSkull", 1, [["obsidian", 20]], "furnace"),

    // ---- anvil ----
    R("anvil", 1, [["ironBar", 5]], "workbench"),
    R("copperPick", 1, [["copperBar", 12], ["wood", 3]], "workbench"),
    R("copperSword", 1, [["copperBar", 9]], "workbench"),
    R("copperHelmet", 1, [["copperBar", 10]], "workbench"),
    R("copperChest", 1, [["copperBar", 16]], "workbench"),
    R("copperLegs", 1, [["copperBar", 12]], "workbench"),
    R("ironPick", 1, [["ironBar", 14], ["wood", 3]], "anvil"),
    R("ironSword", 1, [["ironBar", 11]], "anvil"),
    R("ironSpear", 1, [["ironBar", 12], ["wood", 4]], "anvil"),
    R("ironHammer", 1, [["ironBar", 10], ["wood", 3]], "anvil"),
    R("ironHelmet", 1, [["ironBar", 14]], "anvil"),
    R("ironChest", 1, [["ironBar", 20]], "anvil"),
    R("ironLegs", 1, [["ironBar", 16]], "anvil"),
    R("chain", 10, [["ironBar", 1]], "anvil"),
    R("grapplingHook", 1, [["ironBar", 3], ["chain", 20]], "anvil"),
    R("spikes", 4, [["ironBar", 1], ["stone", 4]], "anvil"),
    R("bucket", 1, [["ironBar", 3]], "anvil"),
    R("lantern", 1, [["ironBar", 2], ["torch", 1]], "anvil"),
    R("bomb", 3, [["ironBar", 1], ["torch", 2]], "anvil"),
    R("knife", 12, [["ironBar", 1]], "anvil"),
    R("silverPick", 1, [["silverBar", 14], ["wood", 3]], "anvil"),
    R("silverSword", 1, [["silverBar", 12]], "anvil"),
    R("silverBow", 1, [["silverBar", 10]], "anvil"),
    R("silverHelmet", 1, [["silverBar", 14]], "anvil"),
    R("silverChest", 1, [["silverBar", 20]], "anvil"),
    R("silverLegs", 1, [["silverBar", 16]], "anvil"),
    R("goldPick", 1, [["goldBar", 16], ["wood", 3]], "anvil"),
    R("goldSword", 1, [["goldBar", 14]], "anvil"),
    R("goldHammer", 1, [["goldBar", 14], ["wood", 3]], "anvil"),
    R("goldHelmet", 1, [["goldBar", 16]], "anvil"),
    R("goldChest", 1, [["goldBar", 24]], "anvil"),
    R("goldLegs", 1, [["goldBar", 18]], "anvil"),
    R("mythrilPick", 1, [["mythrilBar", 18]], "anvil"),
    R("mythrilSword", 1, [["mythrilBar", 16]], "anvil"),
    R("mythrilSpear", 1, [["mythrilBar", 16], ["wood", 4]], "anvil"),
    R("mythrilChakram", 1, [["mythrilBar", 14]], "anvil"),
    R("mythrilStaff", 1, [["mythrilBar", 14], ["crystalShard", 8]], "anvil"),
    R("mythrilHelmet", 1, [["mythrilBar", 18]], "anvil"),
    R("mythrilChest", 1, [["mythrilBar", 26]], "anvil"),
    R("mythrilLegs", 1, [["mythrilBar", 20]], "anvil"),
    R("hellforge", 1, [["furnace", 1], ["obsidian", 15], ["hellstone", 10]], "anvil"),
    // ---- boss summons (refight the bosses any time) ----
    R("ancientSkull", 1, [["bone", 20], ["stone", 30], ["goldBar", 4]], "anvil"),
    R("eyeArtifact", 1, [["lens", 8], ["silverBar", 6], ["crystalShard", 3]], "anvil"),
    // ---- Bone Colossus tier: Bonewarden (Ancient Bones) ----
    R("bonewardenHelmet", 1, [["ancientBone", 10], ["mythrilBar", 6]], "anvil"),
    R("bonewardenChest", 1, [["ancientBone", 16], ["mythrilBar", 10]], "anvil"),
    R("bonewardenLegs", 1, [["ancientBone", 12], ["mythrilBar", 8]], "anvil"),
    R("boneBow", 1, [["ancientBone", 8], ["silverBar", 6]], "anvil"),
    // ---- Eye King tier: Eyeforged (Cursed Eye Fragments). The pickaxe breaks the Lava Rock into the Underworld ----
    R("eyeforgedPick", 1, [["cursedFragment", 15], ["mythrilBar", 6]], "anvil"),
    R("eyeforgedSword", 1, [["cursedFragment", 12], ["mythrilBar", 6]], "anvil"),
    R("eyeforgedHelmet", 1, [["cursedFragment", 10], ["mythrilBar", 4]], "anvil"),
    R("eyeforgedChest", 1, [["cursedFragment", 16], ["mythrilBar", 6]], "anvil"),
    R("eyeforgedLegs", 1, [["cursedFragment", 12], ["mythrilBar", 5]], "anvil"),
    R("swiftBoots", 1, [["ironBar", 10], ["mushroom", 3]], "anvil"),
    R("cloudCharm", 1, [["goldBar", 6], ["feather", 8]], "anvil"),
    R("springBoots", 1, [["ironBar", 4], ["wool", 6], ["gel", 10]], "anvil"),
    R("regenBand", 1, [["goldBar", 3], ["mushroom", 6], ["meat", 3]], "anvil"),
    R("minerCharm", 1, [["ironBar", 6], ["lens", 2], ["torch", 5]], "anvil"),
    R("shieldCharm", 1, [["ironBar", 10], ["bone", 8]], "anvil"),
    R("mandibleBlade", 1, [["antlionMandible", 4], ["ancientCloth", 2], ["copperBar", 6]], "anvil"),
    R("iceBlade", 1, [["frostCore", 2], ["fur", 4], ["silverBar", 8], ["ice", 10]], "anvil"),
    R("jungleSpear", 1, [["stinger", 6], ["vine", 6], ["mahoganyWood", 10], ["ironBar", 4]], "anvil"),

    // ---- hellforge ----
    R("hellstoneBar", 1, [["hellstone", 3], ["obsidian", 1]], "hellforge"),
    R("moltenPick", 1, [["hellstoneBar", 22]], "hellforge"),
    R("fierySword", 1, [["hellstoneBar", 20], ["serpentScale", 3]], "hellforge"),
    R("hellBow", 1, [["hellstoneBar", 15], ["batWing", 4]], "hellforge"),
    R("flamarang", 1, [["hellstoneBar", 14], ["demonHorn", 2]], "hellforge"),
    R("moltenHelmet", 1, [["hellstoneBar", 20]], "hellforge"),
    R("moltenChest", 1, [["hellstoneBar", 30]], "hellforge"),
    R("moltenLegs", 1, [["hellstoneBar", 25]], "hellforge"),
    R("lavaCharm", 1, [["obsidianSkull", 1], ["hellstoneBar", 8], ["magmaGel", 6]], "hellforge"),
    R("brazier", 1, [["hellbrick", 4], ["torch", 3]], "hellforge"),
    // ---- Hell Sanctum: ritual artifacts (also boss drops / rare chest finds) and the locator ----
    R("relicOfBones", 1, [["ancientBone", 20], ["hellstoneBar", 8]], "hellforge"),
    R("cursedVoidIris", 1, [["cursedFragment", 20], ["hellstoneBar", 8]], "hellforge"),
    R("moltenAbyssCore", 1, [["hellstoneBar", 40], ["obsidian", 30], ["magmaGel", 20], ["demonHorn", 6], ["serpentScale", 6]], "hellforge"),
    R("abyssalCompass", 1, [["hellstoneBar", 6], ["obsidian", 10], ["magmaGel", 3]], "hellforge"),
    R("hellPlatform", 2, [["hellbrick", 1]], "hellforge"),
    // ---- caves update (v1.22) ----
    R("minecartTrack", 20, [["ironBar", 1], ["wood", 2]], "anvil"),
    R("crystalBlock", 2, [["crystalShard", 1], ["stone", 2]], "workbench"),
    R("crystalWall", 4, [["crystalBlock", 1]], "workbench"),
    R("mushroomWall", 4, [["glowMushroom", 1], ["mud", 1]], "workbench"),
    R("sporeBomb", 3, [["sporeSac", 3], ["gel", 2]], "workbench"),
    R("mushroomStew", 1, [["glowMushroom", 3], ["mushroom", 2]], "workbench"),
    R("amethystStaff", 1, [["amethyst", 8], ["copperBar", 6]], "anvil"),
    R("sapphireStaff", 1, [["sapphire", 8], ["ironBar", 6]], "anvil"),
    R("emeraldStaff", 1, [["emerald", 8], ["silverBar", 6]], "anvil"),
    R("rubyStaff", 1, [["ruby", 8], ["goldBar", 6]], "anvil"),
    R("diamondStaff", 1, [["diamond", 8], ["mythrilBar", 4], ["crystalShard", 6]], "anvil"),
    R("amethystHook", 1, [["amethyst", 10], ["chain", 20], ["copperBar", 3]], "anvil"),
    R("sapphireHook", 1, [["sapphire", 10], ["chain", 20], ["ironBar", 3]], "anvil"),
    R("emeraldHook", 1, [["emerald", 10], ["chain", 20], ["silverBar", 3]], "anvil"),
    R("rubyHook", 1, [["ruby", 10], ["chain", 20], ["goldBar", 3]], "anvil"),
    R("diamondHook", 1, [["diamond", 10], ["chain", 20], ["mythrilBar", 3]], "anvil"),
    // ---- sky update (v1.23): sky materials, the flying carpet, mage and summoner gear ----
    R("starstoneBar", 1, [["starstoneOre", 3]], "furnace"),
    R("sunplateWall", 4, [["sunplate", 1]], "workbench"),
    // ---- builder's blocks (v1.25) ----
    R("glass", 1, [["sand", 2]], "furnace"),
    R("woodWindow", 2, [["glass", 2], ["plank", 1]], "workbench"),
    R("redBrick", 2, [["dirt", 2], ["stone", 1]], "furnace"),
    R("shingles", 4, [["plank", 2], ["stone", 2]], "workbench"),
    R("polishedStone", 1, [["stone", 2]], "furnace"),
    R("woodFence", 4, [["plank", 2]], "workbench"),
    R("hangingLantern", 1, [["ironBar", 1], ["torch", 1]], "anvil"),
    R("glassWall", 4, [["glass", 1]], "workbench"),
    R("redBrickWall", 4, [["redBrick", 1]], "workbench"),
    R("polishedStoneWall", 4, [["polishedStone", 1]], "workbench"),
    R("seaGlassWall", 8, [["glass", 2], ["copperBar", 1]], "workbench"),
    R("framedGlassWall", 4, [["glass", 1], ["plank", 1]], "workbench"),
    R("redCurtain", 2, [["wool", 3], ["mushroom", 1]], "workbench"),
    R("greenCurtain", 2, [["wool", 3], ["vine", 1]], "workbench"),
    R("flyingCarpet", 1, [["wool", 20], ["feather", 10], ["goldBar", 5]], "anvil"),
    R("starweaveHelmet", 1, [["starstoneBar", 8], ["crystalShard", 6]], "anvil"),
    R("starweaveChest", 1, [["starstoneBar", 12], ["crystalShard", 10]], "anvil"),
    R("starweaveLegs", 1, [["starstoneBar", 10], ["crystalShard", 8]], "anvil"),
    R("plumeweaveHelmet", 1, [["starstoneBar", 6], ["feather", 10]], "anvil"),
    R("plumeweaveChest", 1, [["starstoneBar", 10], ["feather", 14]], "anvil"),
    R("plumeweaveLegs", 1, [["starstoneBar", 8], ["feather", 12]], "anvil"),
    R("stormTome", 1, [["starstoneBar", 10], ["feather", 6], ["crystalShard", 8]], "anvil"),
    R("starfallStaff", 1, [["starstoneBar", 14], ["goldBar", 6]], "anvil"),
    R("arcaneBand", 1, [["starstoneBar", 6], ["manaPotion", 3], ["crystalShard", 5]], "anvil"),
    R("summonerEmblem", 1, [["starstoneBar", 6], ["feather", 8], ["gel", 15]], "anvil"),
    R("slimeStaff", 1, [["gel", 35], ["ironBar", 5]], "anvil"),
    R("hawkStaff", 1, [["starstoneBar", 8], ["feather", 14]], "anvil"),
    R("skullStaff", 1, [["ancientBone", 10], ["goldBar", 8]], "anvil"),
    R("impStaff", 1, [["hellstoneBar", 12], ["demonHorn", 4]], "hellforge"),
    // ---- v1.24 The Puppeteer (after the Abyssal Wall) ----
    R("cursedMarionette", 1, [["hellstoneBar", 8], ["cursedFragment", 6], ["ancientBone", 6], ["wool", 10]], "hellforge"),
    R("threadboundHelmet", 1, [["soulThread", 8], ["hellstoneBar", 4]], "hellforge"),
    R("threadboundChest", 1, [["soulThread", 12], ["hellstoneBar", 6]], "hellforge"),
    R("threadboundLegs", 1, [["soulThread", 10], ["hellstoneBar", 5]], "hellforge")
  ];

  const ACCESSORIES = ["swiftBoots", "cloudCharm", "springBoots", "regenBand", "minerCharm", "shieldCharm"];

  // ingredient groups: a recipe asking for "wood" takes any of these (first ones used first)
  const GROUPS = { wood: ["wood", "borealWood", "mahoganyWood"] };
  const ingredientIds = (id) => GROUPS[id] || [id];

  // pools: [item, min, max]
  const POOLS = {
    surface: [["copperBar", 3, 8], ["ironBar", 2, 5], ["healPotion", 1, 2], ["woodArrow", 20, 40], ["rope", 10, 20],
              ["glowstick", 4, 8], ["meat", 2, 4], ["copperOre", 8, 16], ["plank", 20, 40], ["platform", 10, 20], ["campfire", 1, 1]],
    under:   [["ironBar", 3, 8], ["silverBar", 2, 6], ["goldBar", 2, 5], ["healPotion", 1, 3], ["bomb", 2, 5], ["knife", 10, 20],
              ["glowstick", 4, 8], ["rope", 10, 20], ["chain", 10, 25], ["silverOre", 6, 14], ["goldOre", 5, 10],
              ["stoneBrick", 20, 40], ["woodArrow", 25, 50], ["manaPotion", 1, 2], ["crystalShard", 2, 5]],
    deep:    [["goldBar", 4, 8], ["mythrilOre", 6, 12], ["mythrilBar", 2, 5], ["healPotion", 2, 4], ["manaPotion", 1, 3],
              ["bomb", 4, 8], ["chain", 15, 30], ["flamingArrow", 25, 50], ["crystalShard", 3, 8], ["obsidian", 5, 10]],
    shadow:  [["hellstoneBar", 5, 10], ["obsidian", 10, 20], ["healPotion", 2, 4], ["manaPotion", 2, 3], ["flamingArrow", 40, 80],
              ["bomb", 5, 10], ["mythrilBar", 4, 8], ["hellbrick", 20, 40], ["brazier", 1, 2]],
    library: [["manaPotion", 2, 4], ["healPotion", 1, 3], ["glowstick", 6, 12], ["crystalShard", 3, 6], ["silverBar", 3, 6],
              ["goldBar", 2, 4], ["bookshelf", 1, 2], ["glowMushroom", 3, 6]],
    pyramid: [["goldBar", 4, 9], ["silverBar", 4, 8], ["healPotion", 2, 3], ["manaPotion", 1, 2], ["antlionMandible", 2, 4],
              ["ancientCloth", 2, 4], ["sandstoneBrick", 20, 40], ["flamingArrow", 20, 40], ["bomb", 3, 6]],
    // caves update: crystal caverns, mushroom caves and the supply chests at the start of minecart lines
    crystal: [["amethyst", 2, 5], ["sapphire", 2, 4], ["emerald", 1, 3], ["ruby", 1, 2], ["geode", 2, 4], ["crystalShard", 4, 10],
              ["manaPotion", 1, 3], ["crystalBlock", 15, 30]],
    mushroom:[["glowMushroom", 4, 10], ["sporeBomb", 3, 6], ["mushroomStew", 1, 3], ["healPotion", 1, 3], ["sporeSac", 2, 5],
              ["mushroom", 4, 8], ["glowstick", 4, 8]],
    mine:    [["minecartTrack", 30, 60], ["ironBar", 3, 8], ["bomb", 3, 6], ["torch", 10, 20], ["geode", 1, 3], ["rope", 15, 30],
              ["amethyst", 1, 3], ["healPotion", 1, 2]],
    // sky update: the sunplate shrines on sky islands
    sky:     [["starstoneBar", 3, 7], ["feather", 4, 10], ["cloud", 20, 40], ["sunplate", 15, 30], ["manaPotion", 2, 4],
              ["healPotion", 1, 3], ["crystalShard", 3, 6]]
  };
  // rare extras by chest type: at most one is added per chest (checked in order)
  const RARES = {
    library: [["sparkWand", 0.35], ["spelunkerCharm", 0.12]],
    surface: [["grapplingHook", 0.07], ["greatblade", 0.03], ["woodBoomerang", 0.2], ["woodBow", 0.2]],
    under:   [["grapplingHook", 0.1], ["greatblade", 0.06], ["spelunkerCharm", 0.06], ["ironSpear", 0.1], ["silverBow", 0.08], ["ironPick", 0.08], ["sparkWand", 0.08]],
    deep:    [["titanClaymore", 0.06], ["spelunkerCharm", 0.08], ["grapplingHook", 0.08], ["mythrilChakram", 0.08], ["mythrilSpear", 0.06], ["sparkWand", 0.1], ["goldPick", 0.06]],
    shadow:  [["doombringer", 0.12], ["infernoStaff", 0.22], ["hellBow", 0.15], ["flamarang", 0.12], ["fierySword", 0.08], ["obsidianSkull", 0.25], ["lavaCharm", 0.1]],
    pyramid: [["titanClaymore", 0.12], ["mandibleBlade", 0.3], ["cloudCharm", 0.2], ["swiftBoots", 0.2], ["goldPick", 0.12]],
    crystal: [["diamondStaff", 0.08], ["rubyHook", 0.12], ["emeraldStaff", 0.15], ["spelunkerCharm", 0.12]],
    mushroom:[["spelunkerCharm", 0.1], ["grapplingHook", 0.12], ["sapphireStaff", 0.12]],
    mine:    [["amethystHook", 0.12], ["minerCharm", 0.12], ["spelunkerCharm", 0.08]],
    sky:     [["starfallStaff", 0.3], ["hawkStaff", 0.3], ["arcaneBand", 0.25], ["summonerEmblem", 0.25], ["flyingCarpet", 0.5]]
  };
  // plus one roll on the biome's own special loot (the Underworld's shadow chests use the table above)
  const BIOME_RARES = {
    forest: [["grapplingHook", 0.1], ["greatblade", 0.04], ["cloudCharm", 0.06]],
    desert: [["cloudCharm", 0.12], ["greatblade", 0.05], ["grapplingHook", 0.06]],
    snow:   [["iceBlade", 0.07], ["spelunkerCharm", 0.08], ["grapplingHook", 0.07]],
    jungle: [["jungleSpear", 0.07], ["grapplingHook", 0.1], ["spelunkerCharm", 0.06]]
  };

  // Loot is rolled from the world seed + chest position, so everyone gets the same chest.
  // biome: "forest" | "desert" | "snow" | "jungle" (where the chest is)
  function chestLoot(rng, kind, biome) {
    kind = POOLS[kind] ? kind : "under";
    const out = [["torch", 5 + Math.floor(rng() * 8)]];
    const pool = POOLS[kind];
    const picks = 2 + Math.floor(rng() * 2) + (kind === "shadow" || kind === "pyramid" || kind === "sky" ? 1 : 0);
    for (let i = 0; i < picks; i++) {
      const [id, a, b] = pool[Math.floor(rng() * pool.length)];
      out.push([id, a + Math.floor(rng() * (b - a + 1))]);
    }
    const accChance = { surface: 0.25, under: 0.45, deep: 0.55, shadow: 0.3, pyramid: 0.5, library: 0.35, crystal: 0.3, mushroom: 0.35, mine: 0.25, sky: 0.3 }[kind];
    if (rng() < accChance) out.push([ACCESSORIES[Math.floor(rng() * ACCESSORIES.length)], 1]);
    for (const [id, chance] of RARES[kind]) if (rng() < chance) { out.push([id, 1]); break; }
    if (kind === "shadow" && rng() < 0.05) out.push(["moltenAbyssCore", 1]);   // ~1 in 20 Underworld chests
    const extra = kind === "shadow" ? null : BIOME_RARES[biome];
    if (extra) for (const [id, chance] of extra) if (rng() < chance) { if (!out.some((o) => o[0] === id)) out.push([id, 1]); break; }
    return out;
  }

  window.Crafting = { RECIPES, ACCESSORIES, POOLS, RARES, BIOME_RARES, GROUPS, ingredientIds, chestLoot };
})();
