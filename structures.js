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
    buildBridge, buildHellTower, buildFortress, buildPyramid, buildRuins
  };
})();
