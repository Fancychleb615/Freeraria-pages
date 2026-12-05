// Friendly NPCs: three shopkeepers who move into valid player-built houses.
// Housing check, shop stock and item values live here; the NPCs themselves are mobs (mobs.js runs them on the
// room's host and syncs their positions like any mob), and main.js does the moving-in and the shop UI hookup.
//
// A valid house (checked by flood-filling the open space inside it):
//   - enclosed: solid blocks or doors all around, 30-360 tiles of open space inside
//   - a background wall behind every tile inside (player-placed, or a built wall type like planks / bricks)
//   - at least one door, a light source (torch, lantern, campfire...) and a piece of furniture
//     (workbench, bookshelf, anvil, furnace or wooden chest)
//   - somewhere to stand: a spot with floor under it and room for the NPC
(function () {
  const T = Items.T, WL = Items.W;
  const TS = 16;

  // which NPCs exist, how they look, what they sell. needs: a boss that must be beaten first (world flag).
  // shop entries: [itemId, how many you get, price in coins, needs (optional)]
  const TYPES = {
    merchant: {
      mob: "npcMerchant", name: "Pip", title: "Supply Merchant",
      look: { skin: "#f1c79b", eyes: "#2a1a10", hair: "#8a5a2b", hairStyle: 0, shirt: "#3a8a4a", pants: "#5a4a2a", shoes: "#3a2414" },
      shop: [["torch", 10, 5], ["rope", 20, 6], ["platform", 20, 6], ["woodArrow", 25, 8], ["bomb", 3, 18], ["glowstick", 5, 8],
             ["healPotion", 1, 15], ["manaPotion", 1, 12], ["bucket", 1, 25], ["lantern", 1, 40]]
    },
    explorer: {
      mob: "npcExplorer", name: "Wren", title: "Explorer",
      look: { skin: "#c8956a", eyes: "#1a3a2a", hair: "#d8b040", hairStyle: 3, shirt: "#c86a2a", pants: "#3a4a6a", shoes: "#2a1a10" },
      shop: [["grapplingHook", 1, 150], ["ancientCompass", 1, 60], ["chain", 20, 20], ["minerCharm", 1, 150], ["swiftBoots", 1, 200],
             ["springBoots", 1, 200], ["cloudCharm", 1, 350], ["spelunkerCharm", 1, 400], ["abyssalCompass", 1, 500, "giantEye"]]
    },
    armorer: {
      mob: "npcArmorer", name: "Bruna", title: "Armorer", needs: "boneColossus",
      look: { skin: "#8a5a3a", eyes: "#1a1a2a", hair: "#2a2a2a", hairStyle: 2, shirt: "#6a6a74", pants: "#3a3a44", shoes: "#1a1a1a" },
      shop: [["ironBar", 5, 35], ["silverBar", 5, 50], ["goldBar", 5, 70], ["mythrilBar", 3, 90], ["knife", 20, 12], ["flamingArrow", 25, 20],
             ["shieldCharm", 1, 250], ["regenBand", 1, 250]]
    },
    // v1.22: not a resident. Turns up deep in the caves now and then (caves.js) and leaves after a few minutes.
    prospector: {
      mob: "npcProspector", name: "Dusty", title: "Wandering Prospector", wanderer: 1,
      look: { skin: "#d8a47a", eyes: "#2a2a1a", hair: "#bdbdbd", hairStyle: 1, shirt: "#8a6a3a", pants: "#4a3a2a", shoes: "#2a1a10" },
      shop: [["geode", 1, 22], ["minecartTrack", 30, 25], ["bomb", 4, 22], ["glowstick", 8, 10], ["rope", 30, 8], ["healPotion", 1, 15],
             ["amethyst", 1, 14], ["sapphire", 1, 20], ["emerald", 1, 26], ["sporeBomb", 3, 30], ["amethystHook", 1, 220], ["spelunkerCharm", 1, 380]]
    }
  };
  const ORDER = ["merchant", "explorer", "armorer"];
  const byMob = {};
  for (const [k, t] of Object.entries(TYPES)) { t.key = k; byMob[t.mob] = t; }

  // walls that only appear naturally (a cave wall doesn't make a house unless a player put it there)
  const NATURAL_WALLS = new Set([WL.DIRT, WL.STONE, WL.SANDSTONE, WL.SNOW, WL.ICE, WL.MUD]);
  const FURNITURE = new Set([T.WORKBENCH, T.BOOKSHELF, T.ANVIL, T.FURNACE, T.STORAGE_CHEST]);
  const MIN_AREA = 30, MAX_AREA = 360;

  // api: { W, H, getTile(x,y), getWall(x,y), playerWall(x,y) -> bool }
  // Returns { ok, reason, spot: [x, y] (tile the NPC stands in), key (smallest tile index in the room) }
  function checkHouse(api, sx, sy) {
    const def = (id) => Items.TILES[id] || {};
    const blocks = (x, y) => { const d = def(api.getTile(x, y)); return d.solid || d.door || d.platform; };
    if (blocks(sx, sy)) return { ok: false, reason: "not an open space" };
    const seen = new Set(), queue = [sx, sy];
    seen.add(sy * api.W + sx);
    let door = false, light = false, furniture = false, walls = true;
    for (let q = 0; q < queue.length; q += 2) {
      const x = queue[q], y = queue[q + 1];
      if (seen.size > MAX_AREA || x <= 1 || y <= 1 || x >= api.W - 2 || y >= api.H - 2) return { ok: false, reason: "not enclosed (or too big)" };
      const t = api.getTile(x, y), d = def(t);
      if (d.light) light = true;
      if (FURNITURE.has(t)) furniture = true;
      const w = api.getWall(x, y);
      if (!w || (NATURAL_WALLS.has(w) && !api.playerWall(x, y))) walls = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = ny * api.W + nx;
        if (seen.has(k)) continue;
        if (blocks(nx, ny)) { if (def(api.getTile(nx, ny)).door) door = true; continue; }
        seen.add(k); queue.push(nx, ny);
      }
    }
    const area = seen.size;
    if (area < MIN_AREA) return { ok: false, reason: "too small" };
    if (!walls) return { ok: false, reason: "needs background walls" };
    if (!door) return { ok: false, reason: "needs a door" };
    if (!light) return { ok: false, reason: "needs a light source" };
    if (!furniture) return { ok: false, reason: "needs furniture (workbench, bookshelf, anvil, furnace or chest)" };
    // a place to stand: floor under it, two open tiles above; closest to the middle of the room
    let spot = null, best = Infinity, cx = 0, key = Infinity;
    for (const k of seen) { cx += k % api.W; if (k < key) key = k; }
    cx /= area;
    for (const k of seen) {
      const x = k % api.W, y = (k / api.W) | 0;
      if (!def(api.getTile(x, y + 1)).solid && !def(api.getTile(x, y + 1)).platform) continue;
      if (!seen.has((y - 1) * api.W + x)) continue;
      const d = Math.abs(x - cx);
      if (d < best) { best = d; spot = [x, y]; }
    }
    if (!spot) return { ok: false, reason: "no floor to stand on" };
    return { ok: true, spot, key, area };
  }

  // ---- coin values: what a shopkeeper pays you for one of an item (0 = they won't buy it)
  const VALUE = {
    coin: 0, gel: 1, lens: 3, bone: 1, feather: 1, wool: 1, meat: 1, mushroom: 1, crystalShard: 3,
    copperOre: 1, ironOre: 1, silverOre: 2, goldOre: 3, mythrilOre: 4, hellstone: 5, obsidian: 1,
    copperBar: 3, ironBar: 4, silverBar: 6, goldBar: 9, mythrilBar: 16, hellstoneBar: 24,
    batWing: 3, demonHorn: 8, serpentScale: 10, magmaGel: 3, antlionMandible: 3, ancientCloth: 4, fur: 2, frostCore: 6, stinger: 2,
    ancientBone: 5, cursedFragment: 8, healPotion: 4, manaPotion: 3, torch: 0, arrow: 0,
    amethyst: 4, sapphire: 6, emerald: 8, ruby: 11, diamond: 16, geode: 6, sporeSac: 2, glowMushroom: 1, mushroomStew: 3, sporeBomb: 3
  };
  function value(id) {
    const it = Items.ITEMS[id];
    if (!it) return 0;
    if (VALUE[id] !== undefined) return VALUE[id];
    if (it.ritual || it.kind === "summon" || it.kind === "tile" || it.kind === "wall" || it.kind === "ammo" || it.kind === "locator") return 0;
    if (it.kind === "sword" || it.kind === "spear" || it.kind === "bow" || it.kind === "staff" || it.kind === "boomerang") return Math.round((it.dmg || 5) * 2);
    if (it.kind === "pickaxe" || it.kind === "hammer") return Math.round((it.power || 1) * 10);
    if (it.kind === "armor") return (it.def || 1) * 8;
    if (it.kind === "accessory") return 40;
    if (it.kind === "material") return 1;
    return 0;
  }

  window.NPCs = { TYPES, ORDER, byMob, checkHouse, value, FURNITURE };
})();
