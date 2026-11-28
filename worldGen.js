// Deterministic world generation: same seed => same world on every machine.
// Integer hashing only (Math.imul), so every browser builds identical worlds.
// Layers: tiles (foreground), walls (background) and liquid (lava, 0-8 per tile).
//
// Depth layout (H = 300):
//   surface ~60-90 · dirt · stone with caves and ores · ash/obsidian band ~226-245
//   · the Underworld: open hellish cavern with ash floor, lava lakes, towers, fortresses.
(function () {
  const W = 1000, H = 300;
  const T = Items.T, WL = Items.W;
  const S = Structures;

  // ---- PRNG + noise ----
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(x, y, seed) {
    let h = seed | 0;
    h = Math.imul(h ^ Math.imul(x | 0, 0x27d4eb2d), 0x165667b1);
    h = Math.imul(h ^ Math.imul(y | 0, 0x85ebca6b), 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12; h = Math.imul(h, 0x297a2d39);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  function noise1(x, seed) {
    const i = Math.floor(x), f = x - i;
    return lerp(hash2(i, 0, seed), hash2(i + 1, 0, seed), smooth(f));
  }
  function noise2(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = smooth(x - ix), fy = smooth(y - iy);
    return lerp(lerp(hash2(ix, iy, seed), hash2(ix + 1, iy, seed), fx),
                lerp(hash2(ix, iy + 1, seed), hash2(ix + 1, iy + 1, seed), fx), fy);
  }
  function fbm1(x, seed, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let o = 0; o < oct; o++) { s += noise1(x * f, seed + o * 1013) * a; n += a; a *= 0.5; f *= 2; }
    return s / n;
  }
  function fbm2(x, y, seed, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let o = 0; o < oct; o++) { s += noise2(x * f, y * f, seed + o * 7919) * a; n += a; a *= 0.5; f *= 2; }
    return s / n;
  }

  // Deterministic random stream for a chest at (x, y): same loot for every player.
  function chestRng(seed, x, y) { return mulberry32(Math.floor(hash2(x, y, seed ^ 0x51ed27) * 4294967296)); }
  // Which loot table a chest uses, from where it is.
  function chestKind(world, x, y, tile) {
    if (tile === T.SHADOW_CHEST) return "shadow";
    if (y < world.surface[Math.max(0, Math.min(world.W - 1, x))] + 14) return "surface";
    return y > 170 ? "deep" : "under";
  }

  // ---- Generation ----
  function generate(seed) {
    seed = seed | 0;
    const tiles = new Uint8Array(W * H);
    const walls = new Uint8Array(W * H);
    const liquid = new Uint8Array(W * H);
    const surface = new Int16Array(W);
    const rng = mulberry32(seed ^ 0x9e3779b9);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const api = {
      get: (x, y) => inb(x, y) ? tiles[idx(x, y)] : T.STONE,
      set: (x, y, v) => { if (!inb(x, y)) return; tiles[idx(x, y)] = v; if (Items.TILES[v] && Items.TILES[v].solid) liquid[idx(x, y)] = 0; },
      getWall: (x, y) => inb(x, y) ? walls[idx(x, y)] : 0,
      setWall: (x, y, v) => { if (inb(x, y)) walls[idx(x, y)] = v; },
      setLiquid: (x, y, v) => { if (inb(x, y)) liquid[idx(x, y)] = v; }
    };
    const spawnX = Math.floor(W / 2);

    // 1) rolling surface
    for (let x = 0; x < W; x++) surface[x] = Math.round(52 + fbm1(x * 0.018, seed, 5) * 34);
    for (let x = spawnX - 4; x <= spawnX + 4; x++) surface[x] = surface[spawnX];

    // 2) layer boundaries for the deep world
    const ashTop = new Int16Array(W), hellCeil = new Int16Array(W), hellFloor = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      ashTop[x] = 224 + Math.floor(fbm1(x * 0.05, seed + 31, 3) * 10);
      hellCeil[x] = 240 + Math.floor(fbm1(x * 0.03, seed + 77, 4) * 12);
      hellFloor[x] = 276 + Math.floor(fbm1(x * 0.025, seed + 91, 4) * 14);
    }

    // 3) grass / dirt / stone / ash / hell air / ash floor + natural background walls
    for (let x = 0; x < W; x++) {
      const s = surface[x];
      const dirtDepth = 6 + Math.floor(noise1(x * 0.11, seed + 555) * 7);
      for (let y = s; y < H; y++) {
        const i = idx(x, y);
        let t;
        if (y === s) t = T.GRASS;
        else if (y <= s + dirtDepth) t = T.DIRT;
        else if (y < ashTop[x]) t = T.STONE;
        else if (y < hellCeil[x]) t = fbm2(x * 0.08, y * 0.12, seed + 1234, 2) > 0.6 ? T.OBSIDIAN : T.ASH;
        else if (y < hellFloor[x]) t = T.AIR;
        else t = T.ASH;
        tiles[i] = t;
        if (y >= s + 2 && y < ashTop[x]) walls[i] = y > s + dirtDepth ? WL.STONE : WL.DIRT;
      }
    }

    // 4) caves: wider caverns deeper down; a few openings through the ash ceiling
    for (let x = 0; x < W; x++) {
      for (let y = surface[x] + 10; y < hellCeil[x]; y++) {
        const i = idx(x, y), t = tiles[i];
        if (t !== T.STONE && t !== T.ASH) continue;
        const depth = Math.min((y - surface[x]) / 90, 1);
        const n = fbm2(x * 0.055, y * 0.085, seed + 4242, 3);
        const limit = t === T.ASH ? 0.74 : 0.69 - depth * 0.07;
        if (n > limit) tiles[i] = T.AIR;
      }
    }
    // floating ash islands and pillars in the Underworld
    for (let x = 0; x < W; x++) for (let y = hellCeil[x]; y < hellFloor[x]; y++) {
      const n = fbm2(x * 0.045, y * 0.11, seed + 666, 3);
      if (n > 0.71 && y > hellCeil[x] + 4 && y < hellFloor[x] - 5) tiles[idx(x, y)] = T.ASH;
    }

    // 5) ore veins at their depths (relative to the surface; never into the ash band)
    function vein(tile, count, minD, maxD, rMin, rMax, into) {
      for (let i = 0; i < count; i++) {
        let x = Math.floor(rng() * W);
        let y = surface[x] + minD + Math.floor(rng() * (maxD - minD));
        if (!into && y >= ashTop[x] - 1) continue;
        const steps = 2 + Math.floor(rng() * 5);
        for (let s = 0; s < steps; s++) {
          const r = rMin + rng() * (rMax - rMin);
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dy * dy > r * r) continue;
            const t = api.get(x + dx, y + dy);
            const ok = into ? t === into : (t === T.STONE || ((tile === T.COPPER_ORE || tile === T.IRON_ORE) && t === T.DIRT && rng() < 0.4));
            if (ok) api.set(x + dx, y + dy, tile);
          }
          x += Math.round(rng() * 2 - 1); y += Math.round(rng() * 2 - 1);
        }
      }
    }
    vein(T.COPPER_ORE, 560, 3, 90, 0.8, 1.9);
    vein(T.IRON_ORE, 520, 8, 170, 0.8, 1.8);
    vein(T.SILVER_ORE, 330, 40, 190, 0.7, 1.6);
    vein(T.GOLD_ORE, 240, 70, 175, 0.7, 1.5);
    vein(T.MYTHRIL_ORE, 170, 115, 175, 0.6, 1.4);

    // 6) trees on flat grass (not right at spawn)
    let lastTree = -10;
    for (let x = 3; x < W - 3; x++) {
      const s = surface[x];
      if (surface[x - 1] !== s || surface[x + 1] !== s || x - lastTree < 5) continue;
      if (Math.abs(x - spawnX) < 4) continue;
      if (rng() < 0.28) {
        const height = 4 + Math.floor(rng() * 4);
        for (let i = 1; i < height; i++) tiles[idx(x, s - i)] = T.WOOD;
        tiles[idx(x, s - height)] = T.LEAVES;
        lastTree = x;
      }
    }

    // 7) mushrooms on grass and on cave floors
    for (let x = 1; x < W - 1; x++) {
      const s = surface[x];
      if (api.get(x, s - 1) === T.AIR && rng() < 0.05) api.set(x, s - 1, T.MUSHROOM);
      for (let y = s + 12; y < ashTop[x] - 1; y++) {
        if (tiles[idx(x, y)] === T.AIR && tiles[idx(x, y + 1)] === T.STONE && rng() < 0.012) tiles[idx(x, y)] = T.MUSHROOM;
      }
    }

    // 8) lava lakes on the Underworld floor
    const lakes = [];
    for (let tries = 0; lakes.length < 11 && tries < 60; tries++) {
      const w = 22 + Math.floor(rng() * 40);
      const lx = 20 + Math.floor(rng() * (W - w - 40));
      if (lakes.some((l) => lx < l.x1 + 12 && lx + w > l.x0 - 12)) continue;
      let ls = 0; for (let x = lx; x < lx + w; x++) ls = Math.max(ls, hellFloor[x]);
      const depth = 5 + Math.floor(rng() * 6);
      for (let x = lx; x < lx + w; x++) {
        for (let y = hellFloor[x]; y < ls; y++) tiles[idx(x, y)] = T.AIR;
        hellFloor[x] = ls;
        const u = (x - lx + 0.5) / w * 2 - 1;
        const d = Math.floor(depth * Math.sqrt(Math.max(0, 1 - u * u)));
        for (let y = ls; y < ls + d && y < H - 2; y++) { tiles[idx(x, y)] = T.AIR; liquid[idx(x, y)] = 8; }
      }
      lakes.push({ x0: lx, x1: lx + w - 1, y: ls, depth });
    }

    // 9) hellstone near lava and in the ash, obsidian crust around lakes
    for (const l of lakes) {
      for (let x = l.x0 - 2; x <= l.x1 + 2; x++) for (let y = l.y - 1; y <= l.y + l.depth + 2; y++) {
        if (api.get(x, y) === T.ASH && rng() < 0.35) api.set(x, y, rng() < 0.4 ? T.OBSIDIAN : T.HELLSTONE);
      }
    }
    for (let i = 0; i < 320; i++) {
      let x = Math.floor(rng() * W);
      let y = rng() < 0.5 ? hellFloor[x] + 1 + Math.floor(rng() * (H - hellFloor[x] - 3)) : hellCeil[x] - 1 - Math.floor(rng() * 8);
      for (let s = 0; s < 4; s++) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (api.get(x + dx, y + dy) === T.ASH && rng() < 0.7) api.set(x + dx, y + dy, T.HELLSTONE);
        x += Math.round(rng() * 2 - 1); y += Math.round(rng() * 2 - 1);
      }
    }

    // ---- structures ----
    const chests = [], spawners = [], structures = [];
    const used = [];                         // [x0, x1, y0, y1] rects already built
    const free = (x0, x1, y0, y1, pad) => x0 > 4 && x1 < W - 5 && !used.some((r) => x0 < r[1] + pad && x1 > r[0] - pad && y0 < r[3] + pad && y1 > r[2] - pad);
    const mark = (name, x0, x1, y0, y1) => { used.push([x0, x1, y0, y1]); structures.push({ name, x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2) }); };
    const groundAt = (x0, x1) => { let g = 0; for (let x = x0; x <= x1; x++) g = Math.max(g, surface[x]); return g; };

    // ONE starter house next to spawn
    {
      const x0 = spawnX + 9, gy = groundAt(x0, x0 + 9);
      S.buildCabin(api, x0, gy);
      for (let x = x0 - 1; x <= x0 + 10; x++) surface[x] = gy;
      mark("Starter house", x0 - 1, x0 + 10, gy - 9, gy);
      used.push([spawnX - 40, spawnX + 40, 0, 120]);       // keep spawn clear of other surface builds
    }

    // surface structures, spaced well apart
    const SURFACE = [["Watchtower", 3, 8, S.buildWatchtower], ["Camp", 3, 13, S.buildCamp],
                     ["Wooden shrine", 2, 10, S.buildWoodShrine], ["Loot cache", 5, 5, S.buildCache]];
    for (const [name, count, width, fn] of SURFACE) {
      let made = 0;
      for (let tries = 0; made < count && tries < 200; tries++) {
        const x0 = 10 + Math.floor(rng() * (W - 30));
        const gy = groundAt(x0 - 1, x0 + width);
        if (!free(x0 - 1, x0 + width, gy - 24, gy + 3, 32)) continue;
        fn(api, rng, x0, gy, chests);
        for (let x = x0 - 1; x <= x0 + width; x++) surface[x] = gy;
        mark(name, x0 - 1, x0 + width, gy - 22, gy + 3);
        made++;
      }
    }

    // underground structures
    const deepY = (x0, x1, minD, maxD) => {
      let g = groundAt(x0, x1), lim = 999;
      for (let x = x0; x <= x1; x++) lim = Math.min(lim, ashTop[x]);
      const y = g + minD + Math.floor(rng() * (maxD - minD));
      return y < lim - 6 ? y : null;
    };
    const UNDER = [
      ["Mineshaft", 6, (x0) => { const len = 40 + Math.floor(rng() * 30); const fy = deepY(x0, x0 + len, 30, 120); return fy && [x0 - 1, x0 + len + 1, fy - 3, fy + 14, () => S.buildMineshaft(api, rng, x0, fy, len, chests, spawners)]; }],
      ["Buried cabin", 6, (x0) => { const fy = deepY(x0, x0 + 13, 30, 140); return fy && [x0 - 4, x0 + 17, fy - 6, fy + 1, () => S.buildUnderCabin(api, rng, x0, fy, chests)]; }],
      ["Crystal cavern", 4, (x0) => { const rx = 14 + Math.floor(rng() * 8), ry = 7 + Math.floor(rng() * 4); const cy = deepY(x0, x0 + rx * 2, 70, 140); return cy && [x0 - 1, x0 + rx * 2 + 1, cy - ry - 2, cy + ry + 2, () => S.buildCavern(api, rng, x0 + rx, cy, rx, ry, chests)]; }],
      ["Stone vault", 3, (x0) => { const rooms = 2 + Math.floor(rng() * 2); const fy = deepY(x0, x0 + rooms * 12, 90, 150); return fy && [x0 - 6, x0 + rooms * 12 + 6, fy - 7, fy + 1, () => S.buildVault(api, rng, x0, fy, rooms, chests, spawners)]; }],
      ["Shrine", 4, (x0) => { const cy = deepY(x0, x0 + 12, 45, 130); return cy && [x0 - 5, x0 + 17, cy - 3, cy + 3, () => S.buildShrine(api, x0 + 6, cy)]; }]
    ];
    for (const [name, count, plan] of UNDER) {
      let made = 0;
      for (let tries = 0; made < count && tries < 80; tries++) {
        const x0 = 15 + Math.floor(rng() * (W - 100));
        const p = plan(x0);
        if (!p || !free(p[0], p[1], p[2], p[3], 6)) continue;
        p[4]();
        mark(name, p[0], p[1], p[2], p[3]);
        made++;
      }
    }

    // Underworld: bridges over lava, towers and fortresses on the ash floor
    for (const l of lakes) {
      if (l.x1 - l.x0 < 18) continue;
      S.buildBridge(api, rng, l.x0 - 3, l.x1 + 3, l.y - 3);
      mark("Hell bridge", l.x0 - 3, l.x1 + 3, l.y - 5, l.y + l.depth);
    }
    const onLake = (x0, x1) => lakes.some((l) => x0 < l.x1 + 3 && x1 > l.x0 - 3);
    const floorAt = (x0, x1) => { let f = 0; for (let x = x0; x <= x1; x++) f = Math.max(f, hellFloor[x]); return f; };
    const levelHell = (x0, x1, gy) => {
      for (let x = x0; x <= x1; x++) {
        for (let y = gy - 26; y < gy; y++) if (y > hellCeil[x] - 2) { tiles[idx(x, y)] = T.AIR; liquid[idx(x, y)] = 0; }
        for (let y = gy; y < gy + 3; y++) if (tiles[idx(x, y)] === T.AIR) tiles[idx(x, y)] = T.ASH;
      }
    };
    let forts = 0;
    for (let tries = 0; forts < 2 && tries < 200; tries++) {
      const x0 = 20 + Math.floor(rng() * (W - 60));
      if (onLake(x0 - 2, x0 + 36)) continue;
      const gy = floorAt(x0, x0 + 34);
      if (!free(x0 - 2, x0 + 36, gy - 15, gy, 10)) continue;
      levelHell(x0 - 2, x0 + 36, gy);
      S.buildFortress(api, rng, x0, gy, chests, forts === 0);
      mark("Hell fortress", x0 - 2, x0 + 36, gy - 15, gy);
      forts++;
    }
    let towers = 0;
    for (let tries = 0; towers < 6 && tries < 200; tries++) {
      const x0 = 10 + Math.floor(rng() * (W - 30));
      if (onLake(x0 - 1, x0 + 9)) continue;
      const gy = floorAt(x0 - 1, x0 + 8);
      if (!free(x0 - 1, x0 + 9, gy - 24, gy, 10)) continue;
      levelHell(x0 - 1, x0 + 8, gy);
      S.buildHellTower(api, rng, x0, gy, chests);
      mark("Hell tower", x0 - 1, x0 + 9, gy - 24, gy);
      towers++;
    }

    // never leave lava floating in mid-air or inside blocks
    for (let i = 0; i < W * H; i++) if (liquid[i] && Items.TILES[tiles[i]] && Items.TILES[tiles[i]].solid) liquid[i] = 0;

    let hellTop = 0; for (let x = 0; x < W; x++) hellTop += hellCeil[x];
    hellTop = Math.round(hellTop / W) - 6;
    return { W, H, seed, tiles, walls, liquid, surface, spawnX, chests, spawners, structures, lakes, hellTop, ashTop, hellCeil, hellFloor };
  }

  window.WorldGen = { W, H, T, generate, chestRng, chestKind, mulberry32, buildCabin: S.buildCabin };
})();
