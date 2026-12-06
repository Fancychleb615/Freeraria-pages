// Deterministic world generation: same seed (and size) => same world on every machine.
// Integer hashing only (Math.imul), so every browser builds identical worlds.
// Layers: tiles (foreground), walls (background) and liquid (0 empty, 1-8 lava, 17-24 water = 16 + level).
//
// Overworld biomes (biomes.js) run left to right; spawn is always in the Forest.
// Depth layout (scaled to the world height, numbers for H = 300):
//   surface ~30-95 · biome soil/rock · stone with caves and ores · ash/obsidian band ~226-245
//   · the Underworld: open hellish cavern with ash floor, lava lakes, towers, fortresses.
(function () {
  const CFG = window.WORLD_CONFIG || {};
  const clampInt = (v, a, b, d) => { v = Math.round(+v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const DEFAULT_W = clampInt(CFG.WIDTH, 1000, 4000, 2400), DEFAULT_H = clampInt(CFG.HEIGHT, 260, 400, 300);
  const T = Items.T, WL = Items.W;
  const S = Structures, B = Biomes;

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
  // Which loot table a chest uses, from what built it or where it is.
  function chestKind(world, x, y, tile) {
    if (tile === T.SHADOW_CHEST) return "shadow";
    const tag = world.chestTags && world.chestTags[y * world.W + x];
    if (tag) return tag;
    if (y < world.surface[Math.max(0, Math.min(world.W - 1, x))] + 14) return "surface";
    return y > Math.round(170 * world.H / 300) ? "deep" : "under";
  }

  // ---- Generation ----
  // gen: world generation version. 1 = before v1.22 (kept for old saves, so their terrain doesn't change),
  // 2 = the caves update (crystal caverns, mushroom caves, gems, geodes, nests, gas vents, minecart lines).
  // 3 = sky islands (v1.23), added last with their own random stream, so gen 3 = gen 2 + islands.
  const LATEST_GEN = 4;                // 4 = gen 3 + oceans at both ends (v1.25)
  function generate(seed, Wreq, Hreq, genReq) {
    seed = seed | 0;
    const gen = genReq === 1 || genReq === 2 || genReq === 3 ? genReq : LATEST_GEN;
    const W = clampInt(Wreq || DEFAULT_W, 1000, 4000, DEFAULT_W), H = clampInt(Hreq || DEFAULT_H, 260, 400, DEFAULT_H);
    const k = H / 300;                          // depth scale
    const tiles = new Uint8Array(W * H);
    const walls = new Uint8Array(W * H);
    const liquid = new Uint8Array(W * H);
    const surface = new Int16Array(W);
    const rng = mulberry32(seed ^ 0x9e3779b9);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const spawnX = Math.floor(W / 2);
    const scaleN = (n) => Math.max(1, Math.round(n * W / 1000));

    // biomes
    const biome = B.zones(seed, W);
    const biomeW = B.smoothWeights(biome, W, 45);      // backgrounds blend over ~90 tiles
    const terrW = B.smoothWeights(biome, W, 22);       // terrain height blends over ~44 tiles
    const tw = (x, b) => terrW[x * B.COUNT + b];
    const bAt = (x, y) => B.LIST[biome[B.jitterX(x, y, seed, W)]];
    const topOf = (x) => B.LIST[biome[x]].top;
    const soilOf = (x) => B.LIST[biome[x]].soil;

    const api = {
      get: (x, y) => inb(x, y) ? tiles[idx(x, y)] : T.STONE,
      set: (x, y, v) => { if (!inb(x, y)) return; tiles[idx(x, y)] = v; if (Items.TILES[v] && Items.TILES[v].solid) liquid[idx(x, y)] = 0; },
      getWall: (x, y) => inb(x, y) ? walls[idx(x, y)] : 0,
      setWall: (x, y, v) => { if (inb(x, y)) walls[idx(x, y)] = v; },
      setLiquid: (x, y, v) => { if (inb(x, y)) liquid[idx(x, y)] = v; },
      top: (x) => topOf(Math.max(0, Math.min(W - 1, x))),
      biomeKey: (x) => B.LIST[biome[Math.max(0, Math.min(W - 1, x))]].key,
      fill: (x) => soilOf(Math.max(0, Math.min(W - 1, x)))
    };

    // 1) rolling surface, shaped by biome: snowy mountains, flat dunes, rough jungle hills
    for (let x = 0; x < W; x++) {
      let h = 52 + fbm1(x * 0.018, seed, 5) * 34;
      h -= tw(x, B.SNOW) * (fbm1(x * 0.026, seed + 808, 4) * 30 + 2);
      h = lerp(h, 64 + Math.sin(x * 0.07) * 2 + fbm1(x * 0.045, seed + 707, 3) * 7, tw(x, B.DESERT) * 0.75);
      h += tw(x, B.JUNGLE) * (fbm1(x * 0.08, seed + 909, 3) - 0.5) * 14;
      surface[x] = Math.max(26, Math.min(98, Math.round(h)));
    }
    for (let x = spawnX - 4; x <= spawnX + 4; x++) surface[x] = surface[spawnX];

    // 2) layer boundaries for the deep world
    const ashTop = new Int16Array(W), hellCeil = new Int16Array(W), hellFloor = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      ashTop[x] = Math.round(224 * k) + Math.floor(fbm1(x * 0.05, seed + 31, 3) * 10);
      hellCeil[x] = Math.round(240 * k) + Math.floor(fbm1(x * 0.03, seed + 77, 4) * 12);
      hellFloor[x] = Math.min(H - 6, Math.round(276 * k) + Math.floor(fbm1(x * 0.025, seed + 91, 4) * 14));
    }

    // 3) blocks + natural background walls. Each biome has its own soil and rock
    //    down to ~55-65 tiles under the surface; below that it's stone everywhere.
    for (let x = 0; x < W; x++) {
      const s = surface[x];
      const dirtDepth = 6 + Math.floor(noise1(x * 0.11, seed + 555) * 7);
      const deepEnd = s + 55 + Math.floor(noise1(x * 0.05, seed + 333) * 12);
      for (let y = s; y < H; y++) {
        const i = idx(x, y);
        let t, wl = 0;
        if (y < ashTop[x]) {
          const bio = y <= s + 2 ? B.LIST[biome[x]] : bAt(x, y);
          if (y === s) t = bio.top;
          else if (y <= s + dirtDepth + (bio.id === B.DESERT ? 4 : 0)) { t = bio.soil; wl = bio.wallSoil; }
          else if (y < deepEnd && bio.id !== B.FOREST) {
            const n = fbm2(x * 0.07, y * 0.09, seed + 2468, 3);
            if (bio.id === B.DESERT) t = n > 0.66 ? T.STONE : T.SANDSTONE;
            else if (bio.id === B.SNOW) t = n > 0.56 ? T.ICE : (n < 0.3 ? T.SNOW : T.STONE);
            else t = n > 0.55 ? T.MUD : T.STONE;
            wl = bio.wallDeep;
          } else { t = T.STONE; wl = WL.STONE; }
          if (y < s + 2) wl = 0;
        }
        else if (y < hellCeil[x]) t = fbm2(x * 0.08, y * 0.12, seed + 1234, 2) > 0.6 ? T.OBSIDIAN : T.ASH;
        else if (y < hellFloor[x]) t = T.AIR;
        else t = T.ASH;
        tiles[i] = t;
        walls[i] = wl;
      }
    }

    // 4) caves: wider caverns deeper down; a few openings through the ash ceiling
    const CAVE_ROCK = new Set([T.STONE, T.ASH, T.SANDSTONE, T.ICE, T.MUD, T.SNOW]);
    for (let x = 0; x < W; x++) {
      for (let y = surface[x] + 10; y < hellCeil[x]; y++) {
        const i = idx(x, y), t = tiles[i];
        if (!CAVE_ROCK.has(t)) continue;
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

    // 5) open cave entrances: sloped tunnels from the surface down into the caves
    const caveMouths = [];
    for (let tries = 0; caveMouths.length < scaleN(6) && tries < 400; tries++) {
      const x = 20 + Math.floor(rng() * (W - 40));
      if (Math.abs(x - spawnX) < 45 || caveMouths.some((m) => Math.abs(m - x) < 60)) continue;
      caveMouths.push(x);
      let y = surface[x] - 1, dir = rng() < 0.5 ? -1 : 1, fx = x;
      const len = 30 + Math.floor(rng() * 40);
      for (let s = 0; s < len; s++) {
        const r = s < 4 ? 2.6 : 1.8 + rng() * 1.6;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const tx = Math.round(fx) + dx, ty = Math.round(y) + dy;
          if (!inb(tx, ty) || ty >= ashTop[tx] - 2) continue;
          const t = tiles[idx(tx, ty)];
          if (t !== T.AIR && t !== T.ASH && t !== T.OBSIDIAN) tiles[idx(tx, ty)] = T.AIR;
          if (ty > surface[tx] && !walls[idx(tx, ty)]) walls[idx(tx, ty)] = B.LIST[biome[tx]].wallSoil;   // no black holes near the top
        }
        fx += dir * (0.6 + rng() * 0.7);
        y += 0.55 + rng() * 0.5;
        if (rng() < 0.08) dir = -dir;
        if (fx < 5 || fx > W - 6) break;
        // stop once we've broken into an existing cave
        if (s > 18 && tiles[idx(Math.round(fx), Math.round(y) + 3)] === T.AIR && tiles[idx(Math.round(fx), Math.round(y) + 4)] === T.AIR) break;
      }
    }

    // 6) ore veins at their depths (relative to the surface; never into the ash band)
    const ORE_ROCK = new Set([T.STONE, T.SANDSTONE, T.ICE, T.MUD]);
    function vein(tile, count, minD, maxD, rMin, rMax) {
      for (let i = 0; i < count; i++) {
        let x = Math.floor(rng() * W);
        let y = surface[x] + Math.round(minD * k) + Math.floor(rng() * (maxD - minD) * k);
        if (y >= ashTop[x] - 1) continue;
        const steps = 2 + Math.floor(rng() * 5);
        for (let s = 0; s < steps; s++) {
          const r = rMin + rng() * (rMax - rMin);
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dy * dy > r * r) continue;
            const t = api.get(x + dx, y + dy);
            const ok = ORE_ROCK.has(t) || ((tile === T.COPPER_ORE || tile === T.IRON_ORE) && (t === T.DIRT || t === T.SAND || t === T.SNOW) && rng() < 0.4);
            if (ok) api.set(x + dx, y + dy, tile);
          }
          x += Math.round(rng() * 2 - 1); y += Math.round(rng() * 2 - 1);
        }
      }
    }
    vein(T.COPPER_ORE, scaleN(480), 3, 90, 0.8, 1.9);
    vein(T.IRON_ORE, scaleN(440), 8, 170, 0.8, 1.8);
    vein(T.SILVER_ORE, scaleN(280), 40, 190, 0.7, 1.6);
    vein(T.GOLD_ORE, scaleN(200), 70, 175, 0.7, 1.5);
    vein(T.MYTHRIL_ORE, scaleN(145), 115, 175, 0.6, 1.4);

    // 7) mushrooms on cave floors (surface ones come with the other ground props below)
    for (let x = 1; x < W - 1; x++) {
      for (let y = surface[x] + 12; y < ashTop[x] - 1; y++) {
        if (tiles[idx(x, y)] === T.AIR && tiles[idx(x, y + 1)] === T.STONE && rng() < 0.012) tiles[idx(x, y)] = T.MUSHROOM;
      }
    }

    // 8) lava lakes on the Underworld floor
    const lakes = [];
    for (let tries = 0; lakes.length < scaleN(11) && tries < scaleN(60); tries++) {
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
    for (let i = 0; i < scaleN(320); i++) {
      let x = Math.floor(rng() * W);
      let y = rng() < 0.5 ? hellFloor[x] + 1 + Math.floor(rng() * (H - hellFloor[x] - 3)) : hellCeil[x] - 1 - Math.floor(rng() * 8);
      for (let s = 0; s < 4; s++) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (api.get(x + dx, y + dy) === T.ASH && rng() < 0.7) api.set(x + dx, y + dy, T.HELLSTONE);
        x += Math.round(rng() * 2 - 1); y += Math.round(rng() * 2 - 1);
      }
    }

    // ---- structures ----
    // Spacing (in tiles) kept between structures, and how many of each per 1000 columns of world.
    // Fewer and further apart than before, so they don't end up right next to each other.
    const GAP = { surface: 70, desert: 45, under: 26, hell: 34 };
    const chests = [], spawners = [], structures = [];
    const used = [];                         // [x0, x1, y0, y1] rects already built (plus the spawn area)
    const built = [];                        // only real buildings: no trees grow on them
    const free = (x0, x1, y0, y1, pad) => x0 > 4 && x1 < W - 5 && !used.some((r) => x0 < r[1] + pad && x1 > r[0] - pad && y0 < r[3] + pad && y1 > r[2] - pad);
    const mark = (name, x0, x1, y0, y1) => { used.push([x0, x1, y0, y1]); built.push([x0, x1, y0, y1]); structures.push({ name, x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2) }); };
    const groundAt = (x0, x1) => { let g = 0; for (let x = x0; x <= x1; x++) g = Math.max(g, surface[x]); return g; };
    const nearMouth = (x0, x1) => caveMouths.some((m) => m > x0 - 12 && m < x1 + 12);
    const caveCtx = { W, H, k, seed, tiles, walls, liquid, surface, ashTop, rng, fbm2, scaleN, free, mark, used, chests, spawnX, inb };
    if (gen >= 4) {                          // keep buildings out of the ocean strips (they're carved out later)
      const ow = OceanGen.width(W) + 12;
      used.push([0, ow, 0, 150], [W - 1 - ow, W - 1, 0, 150]);
    }

    // ONE starter house next to spawn
    {
      const x0 = spawnX + 9, gy = groundAt(x0, x0 + 9);
      S.buildCabin(api, x0, gy);
      for (let x = x0 - 1; x <= x0 + 10; x++) surface[x] = gy;
      mark("Starter house", x0 - 1, x0 + 10, gy - 9, gy);
      used.push([spawnX - 40, spawnX + 40, 0, 120]);       // keep spawn clear of other surface builds
    }

    // desert pyramids (one per big desert strip) and ruins
    const deserts = [];
    for (let x = 0; x < W; x++) {
      if (biome[x] !== B.DESERT) continue;
      let e = x; while (e + 1 < W && biome[e + 1] === B.DESERT) e++;
      deserts.push([x, e]); x = e;
    }
    for (const [d0, d1] of deserts) {
      if (d1 - d0 >= 70) {
        for (let tries = 0; tries < 40; tries++) {
          const cx = d0 + 30 + Math.floor(rng() * (d1 - d0 - 60));
          if (nearMouth(cx - 23, cx + 23)) continue;
          const gy = groundAt(cx - 22, cx + 22);
          if (!free(cx - 22, cx + 22, gy - 20, gy + 8, GAP.desert)) continue;
          S.buildPyramid(api, rng, cx, gy, chests);
          for (let x = cx - 22; x <= cx + 22; x++) surface[x] = gy;
          for (let x = cx - 20; x <= cx + 20; x++) surface[x] = gy + 4 - (20 - Math.abs(x - cx));
          mark("Pyramid", cx - 22, cx + 22, gy - 20, gy + 8);
          break;
        }
      }
      let ruins = 0;
      for (let tries = 0; ruins < Math.max(1, Math.round((d1 - d0) / 220)) && tries < 80; tries++) {
        const x0 = d0 + 5 + Math.floor(rng() * Math.max(1, d1 - d0 - 25));
        if (x0 + 15 > d1 || nearMouth(x0, x0 + 14)) continue;
        const gy = groundAt(x0 - 1, x0 + 14);
        if (!free(x0 - 1, x0 + 14, gy - 10, gy + 2, GAP.desert)) continue;
        S.buildRuins(api, rng, x0, gy, chests);
        for (let x = x0 - 1; x <= x0 + 14; x++) surface[x] = gy;
        mark("Desert ruins", x0 - 1, x0 + 14, gy - 10, gy + 2);
        ruins++;
      }
    }

    // surface structures, spaced well apart
    const SURFACE = [["Watchtower", 2, 8, S.buildWatchtower], ["Camp", 2, 13, S.buildCamp],
                     ["Wooden shrine", 1.5, 10, S.buildWoodShrine], ["Loot cache", 2.5, 5, S.buildCache]];
    for (const [name, count, width, fn] of SURFACE) {
      let made = 0;
      for (let tries = 0; made < scaleN(count) && tries < 300 * W / 1000; tries++) {
        const x0 = 10 + Math.floor(rng() * (W - 30));
        if (nearMouth(x0, x0 + width)) continue;
        const gy = groundAt(x0 - 1, x0 + width);
        if (!free(x0 - 1, x0 + width, gy - 24, gy + 3, GAP.surface)) continue;
        fn(api, rng, x0, gy, chests);
        for (let x = x0 - 1; x <= x0 + width; x++) surface[x] = gy;
        mark(name, x0 - 1, x0 + width, gy - 22, gy + 3);
        made++;
      }
    }

    // caves update: crystal caverns, mushroom caves and monster nests claim their space first
    const caveZones = gen >= 2 ? CaveGen.zones(caveCtx) : [];
    const nests = gen >= 2 ? CaveGen.nests(caveCtx) : [];

    // underground structures
    const deepY = (x0, x1, minD, maxD) => {
      let g = groundAt(x0, x1), lim = 999;
      for (let x = x0; x <= x1; x++) lim = Math.min(lim, ashTop[x]);
      const y = g + Math.round(minD * k) + Math.floor(rng() * (maxD - minD) * k);
      return y < lim - 6 ? y : null;
    };
    // grotto theme from the biome above it and how deep it is (hell-themed just above the Underworld)
    const grottoTheme = (cx, cy) => {
      if (cy > ashTop[Math.max(0, Math.min(W - 1, cx))] - 24) return "hell";
      const key = B.LIST[biome[cx]].key, deep = cy > Math.round(170 * k), r = rng();
      if (key === "desert") return "sandstone";
      if (key === "snow") return r < 0.75 ? "ice" : "crystal";
      if (key === "jungle") return r < 0.65 ? "jungle" : "mushroom";
      return deep ? (r < 0.6 ? "crystal" : "mushroom") : (r < 0.65 ? "mushroom" : "crystal");
    };
    const GROTTO_NAME = { mushroom: "Mushroom grotto", crystal: "Crystal grotto", sandstone: "Sandstone grotto", ice: "Ice grotto", jungle: "Jungle grotto", hell: "Ember grotto" };
    // [name, per 1000 columns, plan(x0) -> [x0, x1, y0, y1, build, name?] | null]
    // About the same total as before (~16 per 1000 columns), all still kept GAP.under apart.
    const UNDER = [
      ["Sword shrine", 1.2, (x0) => { const fy = deepY(x0, x0 + 30, 50, 150); return fy && [x0 - 6, x0 + 36, fy - 12, fy + 1, () => S.buildSwordShrine(api, rng, x0 + 15, fy)]; }],
      ["Mineshaft", 3.5, (x0) => { const len = 40 + Math.floor(rng() * 30); const fy = deepY(x0, x0 + len, 30, 120); return fy && [x0 - 1, x0 + len + 1, fy - 3, fy + 14, () => S.buildMineshaft(api, rng, x0, fy, len, chests, spawners)]; }],
      ["Ruined bridge", 1.2, (x0) => { const len = 26 + Math.floor(rng() * 12); const fy = deepY(x0, x0 + len, 40, 140); return fy && [x0 - 6, x0 + len + 6, fy - 7, fy + 12, () => S.buildRuinedBridge(api, rng, x0, fy, len, chests)]; }],
      ["Bunker", 1.5, (x0) => { const rooms = 2 + Math.floor(rng() * 2); const fy = deepY(x0, x0 + rooms * 10, 60, 150); return fy && [x0 - 5, x0 + rooms * 10 + 5, fy - 6, fy + 4, () => S.buildBunker(api, rng, x0, fy, rooms, chests, spawners)]; }],
      ["Outpost", 2.5, (x0) => { const fy = deepY(x0, x0 + 17, 30, 140); return fy && [x0 - 5, x0 + 22, fy - 11, fy + 1, () => S.buildOutpost(api, rng, x0, fy, chests)]; }],
      ["Grotto", 3, (x0) => {
        const rx = 11 + Math.floor(rng() * 6), ry = 6 + Math.floor(rng() * 3), cy = deepY(x0, x0 + rx * 2, 35, 150);
        if (!cy) return null;
        const theme = grottoTheme(x0 + rx, cy);
        return [x0 - 6, x0 + rx * 2 + 6, cy - ry - 2, cy + ry + 2, () => S.buildGrotto(api, rng, x0 + rx, cy, rx, ry, theme, chests), GROTTO_NAME[theme]];
      }],
      ["Abandoned library", 0.8, (x0) => { const fy = deepY(x0, x0 + 18, 45, 140); return fy && [x0 - 5, x0 + 23, fy - 10, fy + 1, () => S.buildLibrary(api, rng, x0, fy, chests)]; }],
      ["Spider nest", 1, (x0) => { const rx = 8 + Math.floor(rng() * 4), ry = 4 + Math.floor(rng() * 2); const cy = deepY(x0, x0 + rx * 2, 40, 150); return cy && [x0 - 5, x0 + rx * 2 + 5, cy - ry - 1, cy + ry + 2, () => S.buildSpiderNest(api, rng, x0 + rx, cy, rx, ry, chests, spawners)]; }],
      ["Flooded ruin", 1, (x0) => { const fy = deepY(x0, x0 + 15, 40, 140); return fy && [x0 - 5, x0 + 20, fy - 10, fy + 1, () => S.buildFloodedRuin(api, rng, x0, fy, chests)]; }]
    ];
    for (const [name, count, plan] of UNDER) {
      let made = 0;
      for (let tries = 0; made < scaleN(count) && tries < 150 * W / 1000; tries++) {
        const x0 = 15 + Math.floor(rng() * (W - 100));
        const p = plan(x0);
        if (!p || !free(p[0], p[1], p[2], p[3], GAP.under)) continue;
        p[4]();
        mark(p[5] || name, p[0], p[1], p[2], p[3]);
        made++;
      }
    }

    // still water pools on cave floors: a bounded dip gets filled 1-3 rows deep (skips structures)
    let pools = 0;
    for (let tries = 0; pools < scaleN(14) && tries < scaleN(400); tries++) {
      const x = 20 + Math.floor(rng() * (W - 40));
      let y = surface[x] + 18 + Math.floor(rng() * Math.max(1, ashTop[x] - surface[x] - 50));
      while (y < ashTop[x] - 20 && !(tiles[idx(x, y)] === T.AIR && Items.TILES[tiles[idx(x, y + 1)]] && Items.TILES[tiles[idx(x, y + 1)]].solid)) y++;
      if (y >= ashTop[x] - 20 || used.some((r) => x >= r[0] - 2 && x <= r[1] + 2 && y >= r[2] - 2 && y <= r[3] + 2)) continue;
      const fill = [];
      const solidAt = (xx, yy) => !!(Items.TILES[tiles[idx(xx, yy)]] && Items.TILES[tiles[idx(xx, yy)]].solid);
      let ok = true;
      for (let row = 0; row < 3 && ok; row++) {
        const yy = y - row;
        let a = x, b = x;
        while (a > x - 22 && !solidAt(a - 1, yy)) a--;
        while (b < x + 22 && !solidAt(b + 1, yy)) b++;
        if (!solidAt(a - 1, yy) || !solidAt(b + 1, yy)) { if (row === 0) ok = false; break; }   // not a closed dip
        let floor = true;
        for (let xx = a; xx <= b; xx++) if (!solidAt(xx, yy + 1) && !fill.some((f) => f[0] === xx && f[1] === yy + 1)) { floor = false; break; }
        if (!floor) break;
        for (let xx = a; xx <= b; xx++) if (tiles[idx(xx, yy)] === T.AIR) fill.push([xx, yy]);
      }
      if (!ok || fill.length < 3) continue;
      for (const [xx, yy] of fill) liquid[idx(xx, yy)] = 24;
      pools++;
    }

    // caves update: gems, geodes and gas vents in the rock, then the minecart lines
    if (gen >= 2) { CaveGen.minerals(caveCtx); CaveGen.rails(caveCtx); }

    // Underworld: bridges over lava, towers and fortresses on the ash floor
    for (const l of lakes) {
      if (l.x1 - l.x0 < 18) continue;
      S.buildBridge(api, rng, l.x0 - 3, l.x1 + 3, l.y - 3);
      // bridges sit over lakes (which towers and fortresses avoid anyway), so they don't push other builds away
      built.push([l.x0 - 3, l.x1 + 3, l.y - 5, l.y + l.depth]);
      structures.push({ name: "Hell bridge", x: Math.round((l.x0 + l.x1) / 2), y: l.y - 4 });
    }
    const onLake = (x0, x1) => lakes.some((l) => x0 < l.x1 + 3 && x1 > l.x0 - 3);
    const floorAt = (x0, x1) => { let f = 0; for (let x = x0; x <= x1; x++) f = Math.max(f, hellFloor[x]); return f; };
    const levelHell = (x0, x1, gy) => {
      for (let x = x0; x <= x1; x++) {
        for (let y = gy - 26; y < gy; y++) if (y > hellCeil[x] - 2) { tiles[idx(x, y)] = T.AIR; liquid[idx(x, y)] = 0; }
        for (let y = gy; y < gy + 3; y++) if (tiles[idx(x, y)] === T.AIR) tiles[idx(x, y)] = T.ASH;
      }
    };
    // Hell Sanctum: one per world, on the Underworld floor away from the edges (the fortresses avoid it)
    let sanctum = null;
    for (let tries = 0; !sanctum && tries < 300; tries++) {
      const L = 130, x0 = Math.floor(W * 0.12 + rng() * (W * 0.76 - L));
      let F = 9999, Fmax = 0;
      for (let x = x0; x <= x0 + L; x++) { F = Math.min(F, hellFloor[x]); Fmax = Math.max(Fmax, hellFloor[x]); }
      // headroom: the room on top (10 rows above the arena) must stay below the Lava Rock barrier (laid last)
      if (F - 32 <= Math.max(...Array.from({ length: L + 1 }, (_, i) => ashTop[x0 + i])) + 7) continue;
      if (!free(x0 - 6, x0 + L + 6, F - 32, F + 4, GAP.hell)) continue;
      sanctum = S.buildSanctum(api, rng, x0, F, L);
      // fill in any lava lake right next to it (with ash) so nothing can flood the arena
      for (let x = Math.max(1, x0 - 12); x <= Math.min(W - 2, x0 + L + 12); x++) for (let y = F - 34; y <= Math.min(H - 2, F + 16); y++) {
        if ((x >= x0 && x <= x0 + L && y <= F + 3 && y >= F - 32) || !liquid[idx(x, y)] || liquid[idx(x, y)] & 16) continue;
        if (x >= x0 && x <= x0 + L && y >= F && y <= F + 1) continue; // (the arena's lava troughs stay)
        liquid[idx(x, y)] = 0; tiles[idx(x, y)] = T.ASH;
      }
      for (let x = x0; x <= x0 + L; x++) for (let y = F + 1; y < Fmax + 3; y++) if (tiles[idx(x, y)] === T.AIR) tiles[idx(x, y)] = T.ASH;   // solid ground under it
      mark("Hell Sanctum", x0 - 6, x0 + L + 6, F - 32, F + 4);
    }
    let forts = 0;
    for (let tries = 0; forts < scaleN(2) && tries < 200 * W / 1000; tries++) {
      const x0 = 20 + Math.floor(rng() * (W - 60));
      if (onLake(x0 - 2, x0 + 36)) continue;
      const gy = floorAt(x0, x0 + 34);
      if (!free(x0 - 2, x0 + 36, gy - 15, gy, GAP.hell)) continue;
      levelHell(x0 - 2, x0 + 36, gy);
      S.buildFortress(api, rng, x0, gy, chests, forts === 0);
      mark("Hell fortress", x0 - 2, x0 + 36, gy - 15, gy);
      forts++;
    }
    let towers = 0;
    for (let tries = 0; towers < scaleN(4) && tries < 200 * W / 1000; tries++) {
      const x0 = 10 + Math.floor(rng() * (W - 30));
      if (onLake(x0 - 1, x0 + 9)) continue;
      const gy = floorAt(x0 - 1, x0 + 8);
      if (!free(x0 - 1, x0 + 9, gy - 24, gy, GAP.hell)) continue;
      levelHell(x0 - 1, x0 + 8, gy);
      S.buildHellTower(api, rng, x0, gy, chests);
      mark("Hell tower", x0 - 1, x0 + 9, gy - 24, gy);
      towers++;
    }

    // 12) trees: each biome has its own kind. Needs flat natural ground and open sky.
    const isTop = (x) => B.NATURAL_TOP.has(tiles[idx(x, surface[x])]);
    const lastTree = new Int32Array(B.COUNT).fill(-99);
    for (let x = 3; x < W - 3; x++) {
      const s = surface[x], bio = B.LIST[biome[x]];
      if (tiles[idx(x, s)] !== bio.top) continue;
      if (Math.abs(surface[x - 1] - s) > 1 || Math.abs(surface[x + 1] - s) > 1 || x - lastTree[bio.id] < bio.gap) continue;
      if (Math.abs(x - spawnX) < 4 || built.some((r) => x >= r[0] - 1 && x <= r[1] + 1 && s >= r[2] - 2 && s <= r[3] + 1)) continue;
      if (rng() >= bio.treeChance) continue;
      const height = bio.tree[0] + Math.floor(rng() * (bio.tree[1] - bio.tree[0] + 1));
      if (s - height - 4 < 2) continue;
      let clear = true;
      for (let i = 1; i <= height + 1 && clear; i++) if (tiles[idx(x, s - i)] !== T.AIR || walls[idx(x, s - i)]) clear = false;
      if (!clear) continue;
      for (let i = 1; i <= height; i++) tiles[idx(x, s - i)] = bio.trunk;
      if (bio.crown) tiles[idx(x, s - height)] = bio.crown;
      lastTree[bio.id] = x;
    }

    // 13) ground props: grass tufts, flowers, pebbles, shrubs, mushrooms, fallen logs
    for (let x = 1; x < W - 2; x++) {
      const s = surface[x], bio = B.LIST[biome[x]];
      if (!isTop(x) || tiles[idx(x, s - 1)] !== T.AIR || walls[idx(x, s - 1)]) continue;
      const r = rng();
      let t = 0;
      if (bio.id === B.FOREST) {
        if (r < 0.015 && surface[x + 1] === s && isTop(x + 1) && tiles[idx(x + 1, s - 1)] === T.AIR && !walls[idx(x + 1, s - 1)]) {
          tiles[idx(x, s - 1)] = T.LOG; tiles[idx(x + 1, s - 1)] = T.LOG_R; x++; continue;
        }
        t = r < 0.36 ? T.TALL_GRASS : r < 0.48 ? T.FLOWER : r < 0.53 ? T.PEBBLE : r < 0.565 ? T.MUSHROOM : 0;
      } else if (bio.id === B.DESERT) t = r < 0.08 ? T.DRY_SHRUB : r < 0.13 ? T.PEBBLE : 0;
      else if (bio.id === B.SNOW) t = r < 0.12 ? T.SNOW_SHRUB : r < 0.16 ? T.PEBBLE : 0;
      else t = r < 0.45 ? T.JUNGLE_PLANT : r < 0.56 ? T.FLOWER : r < 0.59 ? T.MUSHROOM : 0;
      if (t) tiles[idx(x, s - 1)] = t;
    }
    // jungle vines hanging from cave ceilings and overhangs near the surface
    for (let x = 1; x < W - 1; x++) {
      if (biome[x] !== B.JUNGLE) continue;
      for (let y = surface[x] + 1; y < surface[x] + 60 && y < H - 8; y++) {
        const above = tiles[idx(x, y - 1)];
        if (tiles[idx(x, y)] !== T.AIR || (above !== T.MUD && above !== T.JUNGLE_GRASS) || rng() > 0.3) continue;
        const len = 2 + Math.floor(rng() * 5);
        for (let i = 0; i < len && tiles[idx(x, y + i)] === T.AIR && !liquid[idx(x, y + i)]; i++) tiles[idx(x, y + i)] = T.VINE;
      }
    }

    // never leave lava floating in mid-air or inside blocks
    // Lava Rock barrier: a sealed crust (5-8 tiles) between the deep caves and the ash band / Underworld, laid down
    // last so no cave, structure or pool cuts through it. Only a tier 6 (Eyeforged) pickaxe can break it.
    for (let x = 0; x < W; x++) {
      const top = ashTop[x] - 2 - Math.floor(fbm1(x * 0.09, seed + 4711, 2) * 3);
      const thick = 5 + Math.floor(fbm1(x * 0.06, seed + 4712, 3) * 4);
      for (let y = top; y < top + thick && y < hellCeil[x] - 1; y++) { const i = idx(x, y); tiles[i] = T.LAVA_ROCK; walls[i] = WL.OBSIDIAN; liquid[i] = 0; }
    }
    for (let i = 0; i < W * H; i++) if (liquid[i] && Items.TILES[tiles[i]] && Items.TILES[tiles[i]].solid) liquid[i] = 0;

    // oceans at both ends (gen 4)
    const oceans = gen >= 4 ? OceanGen.carve({ W, H, seed, tiles, walls, liquid, surface, ashTop, chests, structures, fbm1 }) : [];

    // sky islands (gen 3)
    const sky = gen >= 3 ? SkyGen.islands({ W, H, seed, tiles, walls, surface, chests, mark, scaleN, spawnX, mulberry32, fbm1 }) : null;

    // chests with their own loot table (pyramid treasure)
    const chestTags = {};
    for (const c of chests) if (c[2]) chestTags[c[1] * W + c[0]] = c[2];

    let hellTop = 0; for (let x = 0; x < W; x++) hellTop += hellCeil[x];
    hellTop = Math.round(hellTop / W) - 6;
    let hellCeilMin = H; for (let x = 0; x < W; x++) hellCeilMin = Math.min(hellCeilMin, hellCeil[x]);
    return { W, H, seed, gen, caveZones, nests, skyIslands: sky ? sky.islands : [], skyUnder: sky ? sky.skyUnder : null, oceans, tiles, walls, liquid, surface, spawnX, chests, chestTags, spawners, structures, lakes, caveMouths, sanctum,
             hellTop, hellCeilMin, ashTop, hellCeil, hellFloor, biome, biomeW };
  }

  window.WorldGen = { W: DEFAULT_W, H: DEFAULT_H, T, LATEST_GEN, generate, chestRng, chestKind, mulberry32, hash2, buildCabin: S.buildCabin };
})();
