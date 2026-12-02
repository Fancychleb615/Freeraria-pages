// Structure builders. Each works on any api { get, set, getWall, setWall, setLiquid },
// so they're used by world generation and by the in-game "build test cabin".
// chests / spawners are arrays the builders push [x, y] into ([x, y, kind] for special loot).
// Optional api.top(x) / api.fill(x) give the biome's surface and soil blocks (grass/dirt by default).
(function () {
  const T = Items.T, WL = Items.W;
  const solid = (id) => !!(Items.TILES[id] && Items.TILES[id].solid);

  // Level a patch of surface: clear above gy, fill under it, grass on top.
  function flatten(api, x0, x1, gy, clearH) {
    for (let x = x0; x <= x1; x++) {
      for (let y = Math.max(0, gy - (clearH || 14)); y < gy; y++) { api.set(x, y, T.AIR); api.setWall(x, y, WL.NONE); }
      for (let y = gy; y <= gy + 4; y++) if (!solid(api.get(x, y))) api.set(x, y, api.fill ? api.fill(x) : T.DIRT);
      api.set(x, gy, api.top ? api.top(x) : T.GRASS);
    }
  }
  // Carve an open rectangle (inclusive), optionally with a background wall.
  function carve(api, x0, y0, x1, y1, wall) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      api.set(x, y, T.AIR);
      if (wall !== undefined) api.setWall(x, y, wall);
    }
  }
  function box(api, x0, y0, x1, y1, tile, wall, holes) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const shell = x === x0 || x === x1 || y === y0 || y === y1;
      if (shell && holes && holes(x, y)) { api.set(x, y, T.AIR); continue; }
      api.set(x, y, shell ? tile : T.AIR);
      if (wall !== undefined) api.setWall(x, y, wall);
    }
  }
  function chest(api, x, y, chests, tile) { api.set(x, y, tile || T.CHEST); chests.push([x, y]); }

  // ---------------------------------------------------------------- surface
  // Cozy starter cabin, 10 wide. x0 = left wall column, gy = ground row.
  function buildCabin(api, x0, gy) {
    flatten(api, x0 - 1, x0 + 10, gy);
    for (let x = x0; x <= x0 + 9; x++) api.set(x, gy, T.STONE_BRICK);
    for (let x = x0; x <= x0 + 9; x++) for (let y = gy - 4; y <= gy - 1; y++) api.setWall(x, y, WL.PLANK);
    for (const sx of [x0, x0 + 9]) {
      api.set(sx, gy - 4, T.PLANK); api.set(sx, gy - 3, T.PLANK);
      api.set(sx, gy - 1, T.DOOR); api.set(sx, gy - 2, T.DOOR_PART);                                       // closed 1x2 door
    }
    for (let x = x0 - 1; x <= x0 + 10; x++) api.set(x, gy - 5, T.PLANK);
    for (let x = x0 + 1; x <= x0 + 8; x++) api.set(x, gy - 6, T.STONE_BRICK);
    for (let x = x0 + 2; x <= x0 + 7; x++) api.set(x, gy - 7, T.STONE_BRICK);
    for (let x = x0 + 3; x <= x0 + 6; x++) api.set(x, gy - 8, T.STONE_BRICK);
    api.set(x0 + 2, gy - 3, T.TORCH);
    api.set(x0 + 7, gy - 3, T.TORCH);
    api.set(x0 + 4, gy - 1, T.WORKBENCH);
    api.set(x0 + 5, gy - 3, T.PLATFORM); api.set(x0 + 6, gy - 3, T.PLATFORM);
  }

  // Ruined stone watchtower with a rope up the inside and a chest on the top floor.
  function buildWatchtower(api, rng, x0, gy, chests) {
    const h = 16 + Math.floor(rng() * 5), top = gy - h;
    flatten(api, x0 - 1, x0 + 7, gy, h + 4);
    const ruined = (x, y) => (y < top + 3 && rng() < 0.35) || rng() < 0.06;
    for (let y = top; y < gy; y++) for (let x = x0; x <= x0 + 6; x++) {
      const shell = x === x0 || x === x0 + 6;
      api.setWall(x, y, (rng() < 0.12 && y < top + 5) ? WL.NONE : WL.BRICK);
      api.set(x, y, shell && !(ruined(x, y)) ? T.STONE_BRICK : T.AIR);
    }
    for (let x = x0; x <= x0 + 6; x++) api.set(x, gy, T.STONE_BRICK);
    api.set(x0, gy - 1, T.AIR); api.set(x0, gy - 2, T.AIR);                    // doorway
    for (let f = gy - 6; f > top + 2; f -= 6) for (let x = x0 + 1; x <= x0 + 5; x++) api.set(x, f, x === x0 + 1 ? T.AIR : T.PLATFORM);
    for (let y = top + 2; y < gy; y++) api.set(x0 + 1, y, T.ROPE);
    const topFloor = gy - 6 * Math.floor((h - 3) / 6);
    for (let x = x0 + 2; x <= x0 + 5; x++) api.set(x, topFloor, T.STONE_BRICK);
    chest(api, x0 + 4, topFloor - 1, chests);
    api.set(x0 + 2, topFloor - 2, T.TORCH);
    for (let x = x0; x <= x0 + 6; x += 2) if (rng() < 0.7) api.set(x, top - 1, T.STONE_BRICK); // battlements
    api.set(x0 + 3, gy - 3, T.TORCH);
  }

  // Abandoned camp: lean-to shelter, campfire and a chest.
  function buildCamp(api, rng, x0, gy, chests) {
    flatten(api, x0 - 1, x0 + 12, gy);
    for (const bx of [x0, x0 + 6]) for (let y = gy - 4; y < gy; y++) api.set(bx, y, T.BEAM);
    for (let x = x0 - 1; x <= x0 + 7; x++) api.set(x, gy - 5, T.PLANK);
    for (let x = x0; x <= x0 + 6; x++) for (let y = gy - 4; y < gy; y++) if (x !== x0 && x !== x0 + 6) api.setWall(x, y, WL.WOOD);
    chest(api, x0 + 2, gy - 1, chests);
    api.set(x0 + 4, gy - 1, T.WORKBENCH);
    api.set(x0 + 9, gy - 1, T.CAMPFIRE);
    if (rng() < 0.7) api.set(x0 + 11, gy - 1, T.MUSHROOM);
  }

  // Small wooden shrine with an offering chest on a stone pedestal.
  function buildWoodShrine(api, rng, x0, gy, chests) {
    flatten(api, x0 - 1, x0 + 9, gy);
    for (const px of [x0 + 1, x0 + 7]) for (let y = gy - 5; y < gy; y++) api.set(px, y, T.PLANK);
    for (let x = x0; x <= x0 + 8; x++) api.set(x, gy - 6, T.PLATFORM);
    for (let x = x0 + 1; x <= x0 + 7; x++) api.set(x, gy - 7, T.PLANK);
    for (let x = x0 + 2; x <= x0 + 6; x++) api.set(x, gy - 8, T.PLANK);
    api.set(x0 + 4, gy - 9, T.PLANK);
    for (let x = x0 + 2; x <= x0 + 6; x++) for (let y = gy - 5; y < gy; y++) api.setWall(x, y, WL.PLANK);
    api.set(x0 + 4, gy - 1, T.STONE_BRICK);
    chest(api, x0 + 4, gy - 2, chests);
    api.set(x0 + 2, gy - 3, T.TORCH); api.set(x0 + 6, gy - 3, T.TORCH);
    api.set(x0, gy - 1, T.MUSHROOM); api.set(x0 + 8, gy - 1, T.MUSHROOM);
  }

  // Half-buried loot cache in a little stone-lined pit.
  function buildCache(api, rng, x0, gy, chests) {
    flatten(api, x0 - 1, x0 + 4, gy, 6);
    for (let x = x0; x <= x0 + 3; x++) for (let y = gy; y <= gy + 2; y++) {
      const edge = x === x0 || x === x0 + 3 || y === gy + 2;
      api.set(x, y, edge ? T.STONE_BRICK : T.AIR);
      api.setWall(x, y, WL.STONE);
    }
    chest(api, x0 + 1, gy + 1, chests);
    api.set(x0 + 2, gy + 1, T.TORCH);
  }

  // ---------------------------------------------------------------- underground
  function buildShrine(api, cx, cy) {
    const x0 = cx - 6, y0 = cy - 3;
    for (let x = x0; x <= x0 + 12; x++) for (let y = y0; y <= y0 + 6; y++) {
      const shell = x <= x0 || x >= x0 + 12 || y <= y0 || y >= y0 + 6;
      api.set(x, y, shell ? T.STONE_BRICK : T.AIR);
      api.setWall(x, y, WL.BRICK);
    }
    for (const [sx, dir] of [[x0, -1], [x0 + 12, 1]]) for (let i = 0; i <= 4; i++) for (const y of [y0 + 4, y0 + 5]) api.set(sx + dir * i, y, T.AIR);
    api.set(x0 + 2, y0 + 2, T.TORCH);
    api.set(x0 + 10, y0 + 2, T.TORCH);
    for (let x = x0 + 4; x <= x0 + 8; x++) api.set(x, y0 + 3, T.PLATFORM);
    api.set(x0 + 5, y0 + 2, T.GOLD_ORE);
    api.set(x0 + 6, y0 + 2, T.SILVER_ORE);
    api.set(x0 + 7, y0 + 2, T.GOLD_ORE);
    api.set(x0 + 3, y0 + 5, T.MUSHROOM);
    api.set(x0 + 9, y0 + 5, T.ANVIL);
  }

  // Mineshaft: timber-framed corridor with torches, chests, skeleton spawn points
  // and 1-2 rope shafts down to small side rooms. fy = floor row the corridor stands on.
  function buildMineshaft(api, rng, x0, fy, len, chests, spawners) {
    const ceil = fy - 3;
    for (let x = x0; x <= x0 + len; x++) {
      for (let y = fy - 2; y <= fy; y++) { api.set(x, y, T.AIR); api.setWall(x, y, WL.WOOD); }
      api.setWall(x, ceil, WL.WOOD);
      if (!solid(api.get(x, ceil))) api.set(x, ceil, T.STONE);
      api.set(x, fy + 1, T.PLANK);
    }
    for (let y = fy - 2; y <= fy; y++) { api.set(x0 - 1, y, T.STONE_BRICK); api.set(x0 + len + 1, y, T.STONE_BRICK); }
    for (let x = x0 + 2; x <= x0 + len - 1; x += 6) {
      for (let y = fy - 2; y <= fy; y++) api.set(x, y, T.BEAM);
      for (let bx = x - 1; bx <= x + 1; bx++) api.set(bx, ceil, T.PLANK);
    }
    for (let x = x0 + 5; x <= x0 + len - 1; x += 12) api.set(x, fy - 2, T.TORCH);
    for (let x = x0 + 8 + Math.floor(rng() * 6); x < x0 + len - 2; x += 16 + Math.floor(rng() * 10)) {
      if (api.get(x, fy) === T.AIR) chest(api, x, fy, chests);
    }
    for (let x = x0 + 6; x < x0 + len; x += 14) spawners.push([x, fy]);
    const branches = 1 + Math.floor(rng() * 2);
    for (let b = 0; b < branches; b++) {
      const bx = x0 + 6 + Math.floor(rng() * (len - 12));
      if (api.get(bx, fy) !== T.AIR) continue;
      const ry = fy + 8 + Math.floor(rng() * 5);
      for (let y = fy + 1; y < ry - 3; y++) { api.set(bx, y, T.ROPE); api.setWall(bx, y, WL.WOOD); }
      for (let x = bx - 3; x <= bx + 4; x++) {
        for (let y = ry - 3; y <= ry; y++) { api.set(x, y, T.AIR); api.setWall(x, y, WL.PLANK); }
        api.set(x, ry + 1, T.PLANK);
        api.set(x, ry - 4, x === bx ? T.AIR : T.PLANK);
      }
      api.set(bx, ry - 3, T.ROPE); api.set(bx, ry - 4, T.ROPE);
      api.set(bx - 3, ry - 2, T.TORCH);
      chest(api, bx + 4, ry, chests);
      spawners.push([bx + 1, ry]);
    }
  }

  // Buried cabin or treasure room. fy = floor row inside.
  function buildUnderCabin(api, rng, x0, fy, chests) {
    const treasure = rng() < 0.4;
    const wTile = treasure ? T.STONE_BRICK : T.PLANK, wall = treasure ? WL.BRICK : WL.PLANK;
    box(api, x0, fy - 6, x0 + 13, fy + 1, wTile, wall);
    for (const sx of [x0, x0 + 13]) { api.set(sx, fy, T.AIR); api.set(sx, fy - 1, T.AIR); api.set(sx, fy - 2, T.AIR); }
    for (const [sx, dir] of [[x0 - 1, -1], [x0 + 14, 1]]) for (let i = 0; i < 4; i++) for (let y = fy - 2; y <= fy; y++) api.set(sx + dir * i, y, T.AIR);
    if (!treasure) { api.set(x0 + 4, fy - 5, T.BEAM); api.set(x0 + 9, fy - 5, T.BEAM); }
    api.set(x0 + 2, fy - 3, T.TORCH); api.set(x0 + 11, fy - 3, T.TORCH);
    chest(api, x0 + 6, fy, chests);
    if (treasure) {
      chest(api, x0 + 8, fy, chests);
      for (const x of [x0 + 3, x0 + 10]) api.set(x, fy - 5, rng() < 0.5 ? T.GOLD_ORE : T.SILVER_ORE);
      for (let x = x0 + 4; x <= x0 + 9; x++) api.set(x, fy - 3, T.PLATFORM);
    } else {
      api.set(x0 + 3, fy, T.WORKBENCH);
      for (let x = x0 + 9; x <= x0 + 11; x++) api.set(x, fy - 2, T.PLATFORM);
      if (rng() < 0.5) api.set(x0 + 10, fy, T.FURNACE);
    }
  }

  // Moss & crystal cavern: an oval cave lined with moss, glowing crystals and mushrooms.
  function buildCavern(api, rng, cx, cy, rx, ry, chests) {
    const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 - rng() * 0.08;
    for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
      if (inside(x, y)) { api.set(x, y, T.AIR); api.setWall(x, y, WL.STONE); }
    }
    for (let y = cy - ry - 2; y <= cy + ry + 2; y++) for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
      if (!solid(api.get(x, y))) continue;
      const nearAir = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => api.get(x + dx, y + dy) === T.AIR);
      if (nearAir) api.set(x, y, T.MOSS);
    }
    let chestDone = false;
    for (let x = cx - rx; x <= cx + rx; x++) for (let y = cy - ry; y <= cy + ry; y++) {
      if (api.get(x, y) !== T.AIR) continue;
      const below = api.get(x, y + 1), above = api.get(x, y - 1);
      if (below === T.MOSS) {
        const r = rng();
        if (!chestDone && Math.abs(x - cx) < 3 && r < 0.5) { chest(api, x, y, chests); chestDone = true; }
        else if (r < 0.26) api.set(x, y, T.CRYSTAL);
        else if (r < 0.33) api.set(x, y, T.MUSHROOM);
      } else if (above === T.MOSS && rng() < 0.2) api.set(x, y, T.CRYSTAL);
    }
  }

  // Stone dungeon / vault: a row of brick rooms joined by doorways, with chains, chests and skeletons.
  function buildVault(api, rng, x0, fy, rooms, chests, spawners) {
    const RW = 11, RH = 7;
    const x1 = x0 + rooms * (RW + 1);
    for (let x = x0; x <= x1; x++) for (let y = fy - RH; y <= fy + 1; y++) {
      const shell = x === x0 || x === x1 || y === fy - RH || y === fy + 1 || (x - x0) % (RW + 1) === 0;
      api.set(x, y, shell ? T.STONE_BRICK : T.AIR);
      api.setWall(x, y, WL.BRICK);
    }
    for (let r = 0; r <= rooms; r++) {                       // doorways (and the two entrances)
      const dx = x0 + r * (RW + 1);
      for (let y = fy - 2; y <= fy; y++) api.set(dx, y, T.AIR);
    }
    for (const [sx, dir] of [[x0 - 1, -1], [x1 + 1, 1]]) for (let i = 0; i < 5; i++) for (let y = fy - 2; y <= fy; y++) api.set(sx + dir * i, y, T.AIR);
    for (let r = 0; r < rooms; r++) {
      const rx = x0 + r * (RW + 1) + 1;
      api.set(rx + 1, fy - RH + 2, T.TORCH); api.set(rx + RW - 2, fy - RH + 2, T.TORCH);
      for (let x = rx + 3; x <= rx + 7; x++) api.set(x, fy - 3, T.PLATFORM);
      const cxr = rx + 5;
      for (let y = fy - RH + 1; y < fy - 3; y++) api.set(cxr, y, T.CHAIN);   // chain from the ceiling down to the shelf
      chest(api, rx + (r % 2 ? 2 : RW - 3), fy, chests);
      if (rng() < 0.5) chest(api, cxr + 1, fy - 4, chests);
      spawners.push([rx + 5, fy]);
    }
  }

  // ---------------------------------------------------------------- underground archetypes (v1.9)
  // Every builder carves its own entrance tunnels (3 tiles tall, with solid footing) so it can be
  // walked into from either side, and never leaves anyone standing over a void.
  // api.biomeKey(x) gives "forest" | "desert" | "snow" | "jungle" for biome-matched materials.
  const STYLE = {
    forest: { plank: T.PLANK,           wall: WL.PLANK,           brick: T.STONE_BRICK,     bwall: WL.BRICK },
    desert: { plank: T.SANDSTONE_BRICK, wall: WL.SANDSTONE_BRICK, brick: T.SANDSTONE_BRICK, bwall: WL.SANDSTONE },
    snow:   { plank: T.BOREAL_PLANK,    wall: WL.BOREAL,          brick: T.STONE_BRICK,     bwall: WL.ICE },
    jungle: { plank: T.MAHOGANY_PLANK,  wall: WL.MAHOGANY,        brick: T.STONE_BRICK,     bwall: WL.MUD }
  };
  const styleAt = (api, x) => STYLE[api.biomeKey ? api.biomeKey(x) : "forest"] || STYLE.forest;
  const footing = (api, x, y, t) => { if (!solid(api.get(x, y))) api.set(x, y, t || T.STONE); };
  // a 3-tall side passage starting at column x going dir (-1 / 1) for len tiles; fy = the floor row you stand in
  function tunnel(api, x, fy, dir, len, wall) {
    for (let i = 0; i < len; i++) {
      const tx = x + dir * i;
      for (let y = fy - 2; y <= fy; y++) { api.set(tx, y, T.AIR); if (wall !== undefined) api.setWall(tx, y, wall); }
      footing(api, tx, fy + 1);
    }
  }
  // cobwebs in the corners of the open space around (x0..x1, y0..y1)
  function webCorners(api, rng, x0, y0, x1, y1, chance) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (api.get(x, y) !== T.AIR) continue;
      const walls = (solid(api.get(x - 1, y)) ? 1 : 0) + (solid(api.get(x + 1, y)) ? 1 : 0) + (solid(api.get(x, y - 1)) ? 1 : 0);
      if (walls >= 2 && rng() < chance) api.set(x, y, T.COBWEB);
    }
  }

  // Underground Cabin / Outpost: biome-matched planks and walls, furniture, torches and a loot chest.
  // Half of them have a second floor (platforms + a rope) with bookshelves and another chest.
  function buildOutpost(api, rng, x0, fy, chests) {
    const st = styleAt(api, x0 + 7), w = 13 + Math.floor(rng() * 4), tall = rng() < 0.5, h = tall ? 10 : 6;
    box(api, x0, fy - h, x0 + w, fy + 1, st.plank, st.wall);
    for (const sx of [x0, x0 + w]) for (let y = fy - 2; y <= fy; y++) api.set(sx, y, T.AIR);
    tunnel(api, x0 - 1, fy, -1, 4); tunnel(api, x0 + w + 1, fy, 1, 4);
    if (rng() < 0.6) { api.set(x0 + w, fy - 2, st.plank); api.set(x0 + w, fy, T.DOOR); api.set(x0 + w, fy - 1, T.DOOR_PART); }
    api.set(x0 + 2, fy, T.WORKBENCH);
    if (rng() < 0.7) api.set(x0 + 3, fy, rng() < 0.5 ? T.FURNACE : T.ANVIL);
    chest(api, x0 + w - 3, fy, chests);
    api.set(x0 + 1, fy - 3, T.TORCH); api.set(x0 + w - 1, fy - 3, T.TORCH);
    if (rng() < 0.5) api.set(x0 + w - 5, fy, T.CAMPFIRE);
    for (let x = x0 + 4; x < x0 + w - 1; x += 5) api.set(x, fy - h + 1, T.BEAM);
    if (tall) {
      const uy = fy - 5, rx = x0 + 6;
      for (let x = x0 + 1; x < x0 + w; x++) api.set(x, uy, x === rx ? T.ROPE : T.PLATFORM);
      for (let y = uy; y < fy; y++) api.set(rx, y, T.ROPE);
      for (const bx of [x0 + 1, x0 + 2]) { api.set(bx, uy - 1, T.BOOKSHELF); api.set(bx, uy - 2, T.BOOKSHELF); }
      api.set(x0 + w - 2, uy, st.plank);                                   // solid spot for the upstairs chest
      chest(api, x0 + w - 2, uy - 1, chests);
      api.set(x0 + w - 4, uy - 3, T.TORCH);
    }
  }

  // Sword Shrine / Sanctuary: a tall recessed brick-and-moss hall (big enough to fight in) with the sword
  // in the stone on a raised dais, braziers, hanging chains and vines. Pulling the sword wakes the Colossus.
  function buildSwordShrine(api, rng, cx, fy) {
    const x0 = cx - 15, x1 = cx + 15, y0 = fy - 12;
    for (let y = y0; y <= fy + 1; y++) for (let x = x0; x <= x1; x++) {
      const shell = x === x0 || x === x1 || y === y0 || y === fy + 1;
      api.set(x, y, shell ? (rng() < 0.35 ? T.MOSS : T.STONE_BRICK) : T.AIR);
      api.setWall(x, y, (x - cx + 30) % 6 === 0 ? WL.STONE : WL.BRICK);    // darker pillar stripes behind
    }
    for (let i = 1; i <= 3; i++) for (let j = 0; j <= 3 - i; j++) {        // rounded upper corners
      api.set(x0 + i, y0 + 1 + j, T.STONE_BRICK); api.set(x1 - i, y0 + 1 + j, T.STONE_BRICK);
    }
    for (const [sx, dir] of [[x0, -1], [x1, 1]]) {
      for (let y = fy - 2; y <= fy; y++) api.set(sx, y, T.AIR);
      tunnel(api, sx + dir, fy, dir, 5, WL.STONE);
    }
    for (let x = cx - 2; x <= cx + 2; x++) api.set(x, fy, T.STONE_BRICK);     // the dais
    for (let x = cx - 1; x <= cx + 1; x++) api.set(x, fy - 1, T.STONE_BRICK);
    api.set(cx, fy - 2, T.SWORD_PEDESTAL);
    for (const bx of [cx - 6, cx + 6]) api.set(bx, fy, T.BRAZIER);
    for (const tx of [x0 + 5, x1 - 5]) api.set(tx, fy - 6, T.TORCH);
    for (const chx of [cx - 10, cx + 10]) for (let y = y0 + 1; y <= y0 + 3; y++) api.set(chx, y, T.CHAIN);
    for (let x = x0 + 4; x <= x1 - 4; x++) {                               // vines under the mossy ceiling
      if (api.get(x, y0) === T.MOSS && api.get(x, y0 + 1) === T.AIR && rng() < 0.6) {
        const len = 1 + Math.floor(rng() * 3);
        for (let y = y0 + 1; y <= y0 + len; y++) if (api.get(x, y) === T.AIR) api.set(x, y, T.VINE);
      }
    }
  }

  // Underground Bunker: a row of ruined brick rooms with missing bricks, patchy back walls, rubble,
  // cobwebs, skeletons, loot, and trap rooms: a cracked floor over a spike pit.
  function buildBunker(api, rng, x0, fy, rooms, chests, spawners) {
    const RW = 10, RH = 6, x1 = x0 + rooms * RW;
    for (let x = x0; x <= x1; x++) for (let y = fy - RH; y <= fy + 1; y++) {
      const shell = x === x0 || x === x1 || y === fy - RH || y === fy + 1 || (x - x0) % RW === 0;
      const broken = shell && y !== fy + 1 && rng() < 0.12;               // ruined: bricks missing (bare rock behind)
      api.set(x, y, shell ? (broken ? T.STONE : T.STONE_BRICK) : T.AIR);
      api.setWall(x, y, rng() < 0.18 ? WL.STONE : WL.BRICK);
    }
    for (let r = 0; r <= rooms; r++) { const dx = x0 + r * RW; for (let y = fy - 2; y <= fy; y++) api.set(dx, y, T.AIR); }
    tunnel(api, x0 - 1, fy, -1, 4); tunnel(api, x1 + 1, fy, 1, 4);
    let chestsMade = 0;
    for (let r = 0; r < rooms; r++) {
      const rx = x0 + r * RW + 1;                                           // first inside column (9 wide)
      const trap = r > 0 && rng() < 0.55;
      if (trap) {
        // spike pit under cracked bricks: they give way and you drop onto spikes, then jump back out
        const px = rx + 3;
        for (let x = px - 1; x <= px + 4; x++) for (let y = fy + 1; y <= fy + 3; y++) api.set(x, y, T.STONE_BRICK);
        for (let x = px; x <= px + 3; x++) { api.set(x, fy + 1, T.CRUMBLE); api.set(x, fy + 2, T.SPIKES); api.setWall(x, fy + 1, WL.BRICK); api.setWall(x, fy + 2, WL.BRICK); }
      }
      if (!trap || rng() < 0.4) {
        if (rng() < 0.7 || chestsMade === 0) { chest(api, r % 2 ? rx + 1 : rx + 7, fy, chests); chestsMade++; }
        for (let x = rx + 3; x <= rx + 5; x++) api.set(x, fy - 3, T.PLATFORM);
        if (rng() < 0.5) chest(api, rx + 4, fy - 4, chests);
      }
      if (r % 2 === 0) api.set(rx + 4, fy - RH + 2, T.TORCH);
      for (let x = rx; x < rx + 9; x++) if (api.get(x, fy) === T.AIR && solid(api.get(x, fy + 1)) && rng() < 0.12) api.set(x, fy, T.PEBBLE);
      spawners.push([rx + 4, fy]);
    }
    webCorners(api, rng, x0 + 1, fy - RH + 1, x1 - 1, fy - 3, 0.5);
  }

  // Ruined underground bridge: a wide chasm crossed by a broken brick bridge (gaps, cracked bricks that
  // give way), half-collapsed support pillars, spikes on the chasm floor and a rope to climb back up.
  function buildRuinedBridge(api, rng, x0, fy, len, chests) {
    const x1 = x0 + len, mid = (x0 + x1) / 2, top = fy - 6;
    for (let x = x0; x <= x1; x++) {
      const bot = fy + 10 - Math.round(Math.abs(x - mid) / (len / 2) * 4) + Math.floor(rng() * 2);
      for (let y = top + Math.floor(rng() * 2); y <= bot; y++) { api.set(x, y, T.AIR); api.setWall(x, y, WL.STONE); }
      footing(api, x, bot + 1);
      if (x > x0 + 3 && x < x1 - 3 && rng() < 0.25) api.set(x, bot, T.SPIKES);
    }
    tunnel(api, x0 - 1, fy, -1, 5, WL.STONE); tunnel(api, x1 + 1, fy, 1, 5, WL.STONE);
    let gapPrev = true;
    for (let x = x0; x <= x1; x++) {
      const r = rng(), gap = !gapPrev && x > x0 + 4 && x < x1 - 4 && r < 0.1;
      api.set(x, fy + 1, gap ? T.AIR : (r < 0.3 ? T.CRUMBLE : T.STONE_BRICK));
      gapPrev = gap;
      if (gap) api.set(x, fy + 1 + 0, T.AIR);
    }
    for (let x = x0 + 4; x <= x1 - 4; x += 7) {                         // support pillars, some broken off
      const broken = rng() < 0.4;
      api.set(x, fy + 1, T.STONE_BRICK);
      for (let y = fy + 2; y < fy + 14; y++) {
        if (solid(api.get(x, y)) && y > fy + 3) break;
        if (broken && y > fy + 4) break;
        api.set(x, y, T.STONE_BRICK);
      }
    }
    const ropeX = x0 + 2;
    api.set(ropeX, fy + 1, T.PLATFORM);
    for (let y = fy + 2; y < fy + 14 && !solid(api.get(ropeX, y)); y++) api.set(ropeX, y, T.ROPE);
    const cx = Math.round(mid) + (rng() < 0.5 ? -2 : 2);
    api.set(cx, fy + 1, T.STONE_BRICK);
    chest(api, cx, fy, chests);
    for (let x = x0 + 3; x <= x1 - 3; x += 9) api.set(x, fy, T.TORCH);
    for (const chx of [x0 + 6, x1 - 6]) for (let y = top + 2; y <= top + 3; y++) if (api.get(chx, y) === T.AIR) api.set(chx, y, T.CHAIN);
    webCorners(api, rng, x0, top, x1, top + 3, 0.35);
  }

  // Grottos: themed oval pockets with their own palette, props and light.
  // theme: mushroom | crystal | sandstone | ice | jungle | hell
  const GROTTO = {
    mushroom:  { line: T.MUSHROOM_GRASS, wall: WL.MUD,       floorProp: [[T.GLOW_MUSHROOM, 0.35]], ceil: [] },
    crystal:   { line: T.MOSS,           wall: WL.STONE,     floorProp: [[T.CRYSTAL, 0.25], [T.MUSHROOM, 0.07]], ceil: [[T.CRYSTAL, 0.2]] },
    sandstone: { line: T.SANDSTONE,      wall: WL.SANDSTONE, floorProp: [[T.DRY_SHRUB, 0.12], [T.PEBBLE, 0.1]], ceil: [] },
    ice:       { line: T.ICE,            wall: WL.ICE,       floorProp: [[T.SNOW_SHRUB, 0.12]], ceil: [[T.ICICLE, 0.35]] },
    jungle:    { line: T.JUNGLE_GRASS,   wall: WL.MUD,       floorProp: [[T.JUNGLE_PLANT, 0.3], [T.GLOW_MUSHROOM, 0.08]], ceil: [[T.VINE, 0.4]] },
    hell:      { line: T.OBSIDIAN,       wall: WL.OBSIDIAN,  floorProp: [], ceil: [] }
  };
  function buildGrotto(api, rng, cx, cy, rx, ry, theme, chests) {
    const G = GROTTO[theme] || GROTTO.crystal;
    const wob = rng() * 10;
    const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 - 0.12 * Math.sin(x * 0.7 + wob) * Math.cos(y * 0.9 + wob);
    for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
      if (inside(x, y)) { api.set(x, y, T.AIR); api.setWall(x, y, G.wall); api.setLiquid(x, y, 0); }
    }
    // flat-ish floor so it's walkable: fill the bottom rows of the oval
    for (let x = cx - rx + 2; x <= cx + rx - 2; x++) for (let y = cy + ry - 2; y <= cy + ry + 1; y++) if (api.get(x, y) === T.AIR && y >= cy + ry - 2) api.set(x, y, G.line);
    // line every rock face around the pocket
    for (let y = cy - ry - 2; y <= cy + ry + 2; y++) for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
      if (!solid(api.get(x, y))) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => api.get(x + dx, y + dy) === T.AIR)) api.set(x, y, G.line);
    }
    // side openings so caves and tunnels can reach it
    tunnel(api, cx - rx - 1, cy + ry - 3, -1, 5, G.wall); tunnel(api, cx + rx + 1, cy + ry - 3, 1, 5, G.wall);
    if ((theme === "jungle" || theme === "mushroom" || theme === "ice") && rng() < 0.6) {   // a still pool of water
      const px = cx + Math.round((rng() - 0.5) * rx * 0.6), pw = 3 + Math.floor(rng() * 3), py = cy + ry - 3;
      for (let x = px - 1; x <= px + pw; x++) for (let y = py; y <= py + 2; y++) api.set(x, y, G.line);
      for (let x = px; x < px + pw; x++) { api.set(x, py, T.AIR); api.set(x, py + 1, T.AIR); api.setLiquid(x, py + 1, 24); api.setLiquid(x, py, 20); }
    }
    if (theme === "hell") {                       // a small lava pool in an obsidian basin, hellstone in the walls
      const px = cx + Math.round((rng() - 0.5) * rx * 0.6), pw = 3 + Math.floor(rng() * 2), py = cy + ry - 3;
      for (let x = px - 1; x <= px + pw; x++) for (let y = py; y <= py + 2; y++) api.set(x, y, T.OBSIDIAN);
      for (let x = px; x < px + pw; x++) { api.set(x, py, T.AIR); api.set(x, py + 1, T.AIR); api.setLiquid(x, py + 1, 8); api.setLiquid(x, py, 4); }
      for (let y = cy - ry - 2; y <= cy + ry + 2; y++) for (let x = cx - rx - 2; x <= cx + rx + 2; x++) if (api.get(x, y) === T.OBSIDIAN && rng() < 0.12) api.set(x, y, T.HELLSTONE);
    }
    let chestDone = false;
    for (let x = cx - rx; x <= cx + rx; x++) for (let y = cy - ry; y <= cy + ry; y++) {
      if (api.get(x, y) !== T.AIR) continue;
      const below = api.get(x, y + 1), above = api.get(x, y - 1);
      if (below === G.line) {
        if (!chestDone && Math.abs(x - cx) < 4 && rng() < 0.5) { chest(api, x, y, chests, undefined); if (theme === "crystal" || theme === "hell") chests[chests.length - 1].push("deep"); chestDone = true; continue; }
        // giant glowing mushrooms in mushroom grottos
        if (theme === "mushroom" && rng() < 0.08 && Math.abs(x - cx) > 3) {
          const hgt = 3 + Math.floor(rng() * 3);
          let ok = true;
          for (let k = 1; k <= hgt + 1; k++) if (api.get(x, y - k) !== T.AIR) ok = false;
          if (ok) {
            for (let k = 0; k < hgt; k++) api.set(x, y - k, T.MUSHROOM_STEM);
            for (let dx = -2; dx <= 2; dx++) if (api.get(x + dx, y - hgt) === T.AIR) api.set(x + dx, y - hgt, T.MUSHROOM_CAP);
            continue;
          }
        }
        const r = rng();
        let acc = 0;
        for (const [tile, p] of G.floorProp) { acc += p; if (r < acc) { api.set(x, y, tile); break; } }
      } else if (above === G.line && api.get(x, y + 1) === T.AIR) {
        const r = rng();
        let acc = 0;
        for (const [tile, p] of G.ceil) {
          acc += p;
          if (r < acc) {
            if (tile === T.VINE) { const len = 1 + Math.floor(rng() * 4); for (let k = 0; k < len && api.get(x, y + k) === T.AIR; k++) api.set(x, y + k, T.VINE); }
            else api.set(x, y, tile);
            break;
          }
        }
      }
    }
    if (!chestDone) {                                // always leave one chest, on the floor near the middle
      const fy = cy + ry - 3;
      api.set(cx, fy + 1, G.line); api.set(cx, fy, T.AIR); api.set(cx, fy - 1, T.AIR);
      chest(api, cx, fy, chests);
      if (theme === "crystal" || theme === "hell") chests[chests.length - 1].push("deep");
    }
    if (theme === "sandstone" || theme === "ice") for (const tx of [cx - Math.floor(rx / 2), cx + Math.floor(rx / 2)]) {
      for (let y = cy - 2; y <= cy + 2; y++) if (api.get(tx, y) === T.AIR && solid(api.get(tx, y + 1))) { api.set(tx, y, T.TORCH); break; }
    }
  }

  // Spider nest: a lumpy pocket thick with cobwebs, with a web-wrapped "cocoon" chest and old bones.
  function buildSpiderNest(api, rng, cx, cy, rx, ry, chests, spawners) {
    for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1 - rng() * 0.15) { api.set(x, y, T.AIR); api.setWall(x, y, WL.STONE); }
    }
    for (let x = cx - rx + 1; x <= cx + rx - 1; x++) for (let y = cy + ry - 1; y <= cy + ry + 1; y++) if (api.get(x, y) === T.AIR && y >= cy + ry - 1) api.set(x, y, T.STONE);
    tunnel(api, cx - rx - 1, cy + ry - 2, -1, 4, WL.STONE); tunnel(api, cx + rx + 1, cy + ry - 2, 1, 4, WL.STONE);
    const fy = cy + ry - 2;
    api.set(cx, fy + 1, T.STONE);
    chest(api, cx, fy, chests);
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (api.get(x, y) !== T.AIR) continue;
      const nearChest = Math.abs(x - cx) <= 1 && y >= fy - 2 && y <= fy && !(x === cx && y === fy);
      const edge = [[1, 0], [-1, 0], [0, -1], [0, 1]].some(([dx, dy]) => solid(api.get(x + dx, y + dy)));
      if (nearChest || (edge && rng() < 0.55) || rng() < 0.12) api.set(x, y, T.COBWEB);
      else if (solid(api.get(x, y + 1)) && rng() < 0.08) api.set(x, y, T.PEBBLE);
    }
    for (const gx of [cx - rx + 2, cx + rx - 2]) if (solid(api.get(gx, fy + 1)) || api.get(gx, fy + 1) === T.STONE) { api.set(gx, fy + 1, T.STONE); api.set(gx, fy, T.GLOW_MUSHROOM); }   // a faint eerie glow
    // keep a webbed but walkable path along the floor
    for (let x = cx - rx; x <= cx + rx; x++) if (api.get(x, fy - 1) === T.COBWEB && rng() < 0.7) api.set(x, fy - 1, T.AIR);
    spawners.push([cx - Math.floor(rx / 2), fy]);
  }

  // Flooded ruin: a collapsed brick hall half full of water; the treasure chests sit on the bottom, so
  // you swim down for them (mind your breath). A little silt lies in the corners, vines hang from the ceiling.
  function buildFloodedRuin(api, rng, x0, fy, chests) {
    const w = 15, h = 10, mudTop = fy - 4;
    for (let y = fy - h; y <= fy + 1; y++) for (let x = x0; x <= x0 + w; x++) {
      const shell = x === x0 || x === x0 + w || y === fy - h || y === fy + 1;
      const broken = shell && y === fy - h && rng() < 0.3;
      const silt = !shell && y === fy && (x <= x0 + 1 || x >= x0 + w - 1);
      api.set(x, y, shell ? (broken ? T.MUD : T.STONE_BRICK) : (silt ? T.MUD : T.AIR));
      api.setWall(x, y, y > mudTop ? WL.MUD : WL.BRICK);
      if (!shell && !silt && y > mudTop) api.setLiquid(x, y, 16 + 8);           // water (16 + level 8)
    }
    for (const [sx, dir] of [[x0, -1], [x0 + w, 1]]) { for (let y = mudTop - 2; y <= mudTop; y++) api.set(sx, y, T.AIR); tunnel(api, sx + dir, mudTop, dir, 4); }
    for (let x = x0 + 1; x < x0 + w; x += 4) for (let y = fy - h + 1; y <= mudTop; y++) if (rng() < 0.5 || y === fy - h + 1) api.set(x, y, T.AIR);
    chest(api, x0 + 7, fy, chests);
    if (rng() < 0.6) chest(api, x0 + 3, fy, chests);
    api.set(x0 + 2, mudTop - 2, T.TORCH);
    for (let x = x0 + 1; x < x0 + w; x++) if (api.get(x, fy - h + 1) === T.AIR && rng() < 0.4) {
      const len = 1 + Math.floor(rng() * 3);
      for (let y = fy - h + 1; y < fy - h + 1 + len && api.get(x, y) === T.AIR; y++) api.set(x, y, T.VINE);
    }
  }

  // Abandoned library: a two-storey stone-and-plank hall lined with bookshelves, a reading desk with a
  // candle, a gallery reached by a rope, dusty cobwebs and a chest of magic loot.
  function buildLibrary(api, rng, x0, fy, chests) {
    const w = 18, h = 10, uy = fy - 5;
    box(api, x0, fy - h, x0 + w, fy + 1, T.STONE_BRICK, WL.PLANK);
    for (const [sx, dir] of [[x0, -1], [x0 + w, 1]]) { for (let y = fy - 2; y <= fy; y++) api.set(sx, y, T.AIR); tunnel(api, sx + dir, fy, dir, 4); }
    api.set(x0, fy - 2, T.STONE_BRICK); api.set(x0, fy, T.DOOR); api.set(x0, fy - 1, T.DOOR_PART);
    for (let x = x0 + 1; x < x0 + w; x++) {                              // shelves along the back of the ground floor
      if (x === x0 + 8 || x === x0 + 9 || x === x0 + 13) continue;
      if ((x - x0) % 3 !== 0) { api.set(x, fy - 1, T.BOOKSHELF); api.set(x, fy - 2, T.BOOKSHELF); }
    }
    api.set(x0 + 8, fy, T.WORKBENCH); api.set(x0 + 9, fy, T.WORKBENCH); api.set(x0 + 8, fy - 1, T.TORCH);   // reading desk + candle
    const ropeX = x0 + 13;
    for (let x = x0 + 1; x < x0 + w; x++) api.set(x, uy, x === ropeX ? T.ROPE : T.PLATFORM);
    for (let y = uy; y < fy; y++) api.set(ropeX, y, T.ROPE);
    for (let x = x0 + 1; x < x0 + w; x++) if (x !== ropeX && x !== ropeX + 1 && x !== x0 + 4) { api.set(x, uy - 1, T.BOOKSHELF); if (rng() < 0.6) api.set(x, uy - 2, T.BOOKSHELF); }
    api.set(x0 + 4, uy, T.STONE_BRICK);
    chests.push([x0 + 4, uy - 1, "library"]); api.set(x0 + 4, uy - 1, T.CHEST);
    if (rng() < 0.5) { api.set(x0 + w - 2, fy, T.CHEST); chests.push([x0 + w - 2, fy, "library"]); }
    api.set(x0 + 2, uy - 3, T.TORCH); api.set(x0 + w - 2, uy - 3, T.TORCH);
    webCorners(api, rng, x0 + 1, fy - h + 1, x0 + w - 1, fy - h + 2, 0.6);
  }

  // ---------------------------------------------------------------- Hell Sanctum (final boss)
  // Two parts, one above the other. F = the arena's floor row.
  //  - The Sanctum: a small hellbrick room (20 wide) sitting on the arena's roof, with the 3-pedestal altar right
  //    beside a 4-wide shaft in its floor that is sealed with Abyss Seal runes. Its door leads out to the right.
  //  - The arena: a long corridor (L tiles, 20 tall inside) directly underneath. When the seal opens you drop
  //    straight into it. Three levels of one-way bridges, obsidian pillars, braziers, and some obstacles: cracked
  //    pillars that crumble when you stand on them, shallow lava troughs and spike strips (all easy to jump).
  //    The far end has a doorway out; the near end is where the Abyssal Wall rises.
  function buildSanctum(api, rng, x0, F, L) {
    const x1 = x0 + L, top = F - 21;                                // arena ceiling row (= the room's floor)
    for (let x = x0; x <= x1; x++) for (let y = top; y <= F + 3; y++) {
      const shell = y === top || y >= F || x === x0 || x === x1;
      api.set(x, y, shell ? T.HELLBRICK : T.AIR);
      api.setWall(x, y, (x - x0) % 14 === 7 ? WL.OBSIDIAN : WL.HELLBRICK);
      api.setLiquid(x, y, 0);
    }
    for (let y = F - 3; y <= F - 1; y++) api.set(x1, y, T.AIR);     // the way out, at the far end
    tunnel(api, x1 + 1, F - 1, 1, 5, WL.HELLBRICK);
    // bridges: three levels of one-way platforms with staggered gaps (clear of the drop zone under the shaft)
    const rx0 = x0 + 12, sx0 = rx0 + 3, sx1 = sx0 + 3;               // the room, and the shaft in its floor
    [[F - 6, 0], [F - 11, 6], [F - 16, 3]].forEach(([y, off]) => {
      for (let x = x0 + 22; x < x1 - 1; x++) if ((x - x0 + off) % 12 < 8) api.set(x, y, T.HELL_PLATFORM);
    });
    for (let x = x0 + 7; x < x1; x += 14) {                         // pillars: braziers, torches, chains
      if (x > x0 + 21) api.set(x, F - 1, T.BRAZIER);
      api.set(x, F - 9, T.TORCH); api.set(x, F - 14, T.TORCH);
      for (let y = top + 1; y <= top + 2; y++) if (x < sx0 - 1 || x > sx1 + 1) api.set(x, y, T.CHAIN);
    }
    // obstacles, from past the landing zone onward (never two in a row; each one is jumpable)
    let k = 0;
    for (let x = x0 + 30; x < x1 - 10; x += 11 + Math.floor(rng() * 6)) {
      if ((x - x0) % 14 === 7 || (x - x0) % 14 === 6 || (x - x0) % 14 === 8) x += 3;   // not on a pillar's brazier
      const kind = k++ % 3;
      if (kind === 0) {                                             // a cracked pillar (2 tall): it crumbles under you
        api.set(x, F - 1, T.CRUMBLE); api.set(x, F - 2, T.CRUMBLE);
      } else if (kind === 1) {                                      // a shallow lava trough, 3 wide and 1 deep
        for (let dx = 0; dx < 3; dx++) { api.set(x + dx, F, T.AIR); api.setLiquid(x + dx, F, 6); api.set(x + dx, F + 1, T.OBSIDIAN); }
        api.set(x - 1, F + 1, T.OBSIDIAN); api.set(x + 3, F + 1, T.OBSIDIAN);
      } else {                                                      // a strip of spikes, 2 wide
        api.set(x, F - 1, T.SPIKES); api.set(x + 1, F - 1, T.SPIKES);
      }
    }
    // the Sanctum room on the roof
    const rx1 = rx0 + 20, rtop = top - 9;
    for (let x = rx0; x <= rx1; x++) for (let y = rtop; y <= top; y++) {
      const shell = y === rtop || y === top || x === rx0 || x === rx1;
      api.set(x, y, shell ? T.HELLBRICK : T.AIR);
      api.setWall(x, y, (x - rx0) % 5 === 2 ? WL.OBSIDIAN : WL.HELLBRICK);
      api.setLiquid(x, y, 0);
    }
    for (let y = top - 3; y <= top - 1; y++) api.set(rx1, y, T.AIR);  // its door (an opening) to the right
    tunnel(api, rx1 + 1, top - 1, 1, 10, WL.HELLBRICK);
    for (let x = sx0; x <= sx1; x++) api.set(x, top, T.ABYSS_SEAL);  // the sealed shaft (its floor = the arena's roof)
    api.set(sx0 - 1, top - 1, T.BRAZIER); api.set(sx1 + 1, top - 1, T.BRAZIER);
    const altars = [[sx1 + 4, top - 1, "bones"], [sx1 + 7, top - 1, "iris"], [sx1 + 10, top - 1, "core"]];
    for (const [ax, ay, kk] of altars) api.set(ax, ay, { bones: T.ALTAR_EMPTY_B, iris: T.ALTAR_EMPTY_I, core: T.ALTAR_EMPTY_C }[kk]);
    api.set(rx0 + 2, top - 5, T.TORCH); api.set(rx1 - 2, top - 5, T.TORCH);
    return { x0, x1, top: top + 1, floor: F, pit: [x0 + 2, x0 + 9], shaft: [sx0, sx1], shaftY: top,
             room: { x0: rx0, x1: rx1, top: rtop + 1, floor: top - 1 }, altars };
  }

  // ---------------------------------------------------------------- underworld
  function buildBridge(api, rng, x0, x1, y) {
    for (let x = x0; x <= x1; x++) { api.set(x, y, T.HELLBRICK); api.set(x, y - 1, T.AIR); api.set(x, y - 2, T.AIR); api.setLiquid(x, y, 0); }
    for (let x = x0 + 4; x <= x1 - 3; x += 8) {
      for (let yy = y + 1; yy < y + 16; yy++) {
        const t = api.get(x, yy);
        if (solid(t) && t !== T.HELLBRICK) break;
        api.set(x, yy, T.HELLBRICK); api.setLiquid(x, yy, 0);
      }
      api.set(x, y - 1, T.BRAZIER);
    }
  }

  // Ruined hell-brick tower with chain ladders and a shadow chest at the top.
  function buildHellTower(api, rng, x0, gy, chests) {
    const h = 16 + Math.floor(rng() * 7), top = gy - h;
    for (let y = top; y < gy; y++) for (let x = x0; x <= x0 + 7; x++) {
      const shell = x === x0 || x === x0 + 7;
      const hole = shell && ((y < top + 3 && rng() < 0.4) || rng() < 0.05);
      api.set(x, y, shell && !hole ? T.HELLBRICK : T.AIR);
      api.setWall(x, y, rng() < 0.08 ? WL.NONE : WL.HELLBRICK);
      api.setLiquid(x, y, 0);
    }
    for (let x = x0 - 1; x <= x0 + 8; x++) { api.set(x, gy, T.HELLBRICK); api.setLiquid(x, gy, 0); }
    for (const sx of [x0, x0 + 7]) { api.set(sx, gy - 1, T.AIR); api.set(sx, gy - 2, T.AIR); }
    for (let f = gy - 6; f > top + 2; f -= 6) for (let x = x0 + 1; x <= x0 + 6; x++) api.set(x, f, x === x0 + 1 ? T.AIR : T.PLATFORM);
    for (let y = top + 2; y < gy; y++) api.set(x0 + 1, y, T.CHAIN);
    const topFloor = gy - 6 * Math.floor((h - 3) / 6);
    for (let x = x0 + 2; x <= x0 + 6; x++) api.set(x, topFloor, T.OBSIDIAN);
    chest(api, x0 + 4, topFloor - 1, chests, T.SHADOW_CHEST);
    api.set(x0 + 6, topFloor - 1, T.BRAZIER);
    api.set(x0 + 3, gy - 1, T.BRAZIER);
  }

  // Hell fortress: two floors of rooms, obsidian trim, shadow chests (and maybe a hellforge).
  function buildFortress(api, rng, x0, gy, chests, forge) {
    const Wd = 34, Hh = 13, top = gy - Hh;
    for (let y = top; y <= gy; y++) for (let x = x0; x <= x0 + Wd; x++) {
      const shell = x === x0 || x === x0 + Wd || y === top || y === gy;
      const mid = y === gy - 6 && (x - x0) % 9 !== 4;
      const inner = (x - x0) % 12 === 0 && y > top && y < gy;
      let t = shell || mid || inner ? T.HELLBRICK : T.AIR;
      if (y === top && (x - x0) % 3 === 0) t = T.OBSIDIAN;
      api.set(x, y, t); api.setWall(x, y, WL.HELLBRICK); api.setLiquid(x, y, 0);
    }
    for (let x = x0; x <= x0 + Wd; x += 2) if (rng() < 0.8) api.set(x, top - 1, T.HELLBRICK);   // battlements
    for (const x of [x0, x0 + 12, x0 + 24, x0 + Wd]) for (const fy of [gy - 1, gy - 7]) for (let y = fy - 2; y <= fy; y++) api.set(x, y, T.AIR);
    for (let x = x0 + 4; x < x0 + Wd; x += 9) for (let y = top + 1; y <= gy - 2; y++) api.set(x, y, T.CHAIN);
    api.set(x0 + 6, gy - 1, T.BRAZIER); api.set(x0 + 28, gy - 1, T.BRAZIER);
    api.set(x0 + 17, gy - 7, T.BRAZIER);
    chest(api, x0 + 9, gy - 1, chests, T.SHADOW_CHEST);
    chest(api, x0 + 20, gy - 7, chests, T.SHADOW_CHEST);
    if (forge) api.set(x0 + 15, gy - 1, T.HELLFORGE);
    else chest(api, x0 + 15, gy - 1, chests, T.SHADOW_CHEST);
  }

  // ---------------------------------------------------------------- desert
  // Sandstone-brick pyramid, half sunk into the sand. A corridor leads from one side to a
  // dark chamber, and a rope shaft drops into a buried treasure room. cx = middle, gy = ground row.
  // Footprint: cx-R-2 .. cx+R+2, gy-R+2 .. gy+8 (R = 20).
  function buildPyramid(api, rng, cx, gy, chests) {
    const R = 20, base = gy + 4;
    const inside = (x, y) => y <= base && y >= base - R && Math.abs(x - cx) <= R - (base - y);
    for (let x = cx - R - 2; x <= cx + R + 2; x++) {
      for (let y = gy - R - 2; y <= base + 3; y++) {
        if (inside(x, y)) { api.set(x, y, T.SANDSTONE_BRICK); api.setWall(x, y, WL.SANDSTONE_BRICK); }
        else if (y < gy) { api.set(x, y, T.AIR); api.setWall(x, y, WL.NONE); }
        else if (!solid(api.get(x, y))) api.set(x, y, T.SAND);
      }
    }
    const dir = rng() < 0.5 ? -1 : 1;
    // entrance corridor (3 tall) from the slope to the main chamber
    for (let d = 7; d <= R - 4; d++) for (let y = gy - 3; y <= gy - 1; y++) api.set(cx + dir * d, y, T.AIR);
    // main chamber
    for (let x = cx - 6; x <= cx + 6; x++) for (let y = gy - 6; y <= gy - 1; y++) api.set(x, y, T.AIR);
    for (const x of [cx - 4, cx + 4]) api.set(x, gy - 4, T.TORCH);
    chest(api, cx - dir * 5, gy - 1, chests, T.CHEST); chests[chests.length - 1].push("pyramid");
    // rope shaft down to the treasure room
    for (let y = gy; y <= gy + 2; y++) api.set(cx, y, T.ROPE);
    for (let x = cx - 4; x <= cx + 4; x++) for (let y = gy + 3; y <= gy + 6; y++) api.set(x, y, T.AIR);
    for (let x = cx - 5; x <= cx + 5; x++) { api.set(x, gy + 7, T.SANDSTONE_BRICK); }
    for (let y = gy + 2; y <= gy + 7; y++) { api.set(cx - 5, y, T.SANDSTONE_BRICK); api.set(cx + 5, y, T.SANDSTONE_BRICK); }
    for (let y = gy + 3; y <= gy + 5; y++) api.set(cx, y, T.ROPE);
    for (let x = cx - 5; x <= cx + 5; x++) for (let y = gy + 2; y <= gy + 7; y++) api.setWall(x, y, WL.SANDSTONE_BRICK);
    chest(api, cx - 3, gy + 6, chests, T.CHEST); chests[chests.length - 1].push("pyramid");
    chest(api, cx + 3, gy + 6, chests, T.CHEST); chests[chests.length - 1].push("pyramid");
    api.set(cx - 2, gy + 4, T.TORCH);
    // capstone
    api.set(cx, base - R - 1, T.SANDSTONE_BRICK);
  }

  // Ruined desert colonnade: broken pillars, a fallen lintel and a half-buried chest. 14 wide.
  function buildRuins(api, rng, x0, gy, chests) {
    flatten(api, x0 - 1, x0 + 14, gy, 10);
    for (let x = x0; x <= x0 + 13; x++) if (rng() < 0.75) api.set(x, gy, T.SANDSTONE_BRICK);
    const pillars = [x0, x0 + 4, x0 + 9, x0 + 13];
    let tallest = 0;
    for (const px of pillars) {
      const h = 2 + Math.floor(rng() * 6);
      tallest = Math.max(tallest, h);
      for (let y = gy - h; y < gy; y++) { api.set(px, y, T.SANDSTONE_BRICK); }
      if (h >= 5) for (let y = gy - h; y < gy; y++) if (rng() < 0.7) api.setWall(px + (px === x0 + 13 ? -1 : 1), y, WL.SANDSTONE_BRICK);
    }
    // a lintel still resting on the two middle pillars, if they're tall enough
    const lh = gy - Math.min(5, tallest);
    if (tallest >= 4) for (let x = x0 + 4; x <= x0 + 9; x++) if (rng() < 0.8) api.set(x, lh - 1, T.SANDSTONE_BRICK);
    for (let x = x0 + 5; x <= x0 + 8; x++) api.set(x, gy, T.SANDSTONE_BRICK);
    api.set(x0 + 6, gy, T.AIR);
    chest(api, x0 + 6, gy, chests);
    api.set(x0 + 6, gy + 1, T.SANDSTONE_BRICK);
  }

  window.Structures = {
    flatten, carve, buildCabin, buildWatchtower, buildCamp, buildWoodShrine, buildCache,
    buildShrine, buildMineshaft, buildUnderCabin, buildCavern, buildVault,
    buildBridge, buildHellTower, buildFortress, buildPyramid, buildRuins,
    buildSanctum, buildOutpost, buildSwordShrine, buildBunker, buildRuinedBridge, buildGrotto, buildSpiderNest, buildFloodedRuin, buildLibrary
  };
})();
