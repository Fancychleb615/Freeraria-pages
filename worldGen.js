// Deterministic world generation: same seed => same world on every machine.
// Integer hashing only (Math.imul), so every browser builds identical worlds.
// Two layers: tiles (foreground) and walls (background).
(function () {
  const W = 400, H = 180;
  const T = Items.T, WL = Items.W;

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

  // ---- Structures (work on any {get,set,getWall,setWall} api, so they can be
  //      used by world generation and by the in-game "build test cabin") ----

  // Cozy starter cabin, 10 wide. x0 = left wall column, gy = ground row.
  function buildCabin(api, x0, gy) {
    // flatten the site and clear trees
    for (let x = x0 - 1; x <= x0 + 10; x++) {
      for (let y = Math.max(0, gy - 14); y < gy; y++) { api.set(x, y, T.AIR); api.setWall(x, y, WL.NONE); }
      for (let y = gy; y <= gy + 4; y++) if (!Items.TILES[api.get(x, y)] || !Items.TILES[api.get(x, y)].solid) api.set(x, y, T.DIRT);
      api.set(x, gy, T.GRASS);
    }
    for (let x = x0; x <= x0 + 9; x++) api.set(x, gy, T.STONE_BRICK);       // foundation
    // back wall
    for (let x = x0; x <= x0 + 9; x++) for (let y = gy - 4; y <= gy - 1; y++) api.setWall(x, y, WL.PLANK);
    // side walls with a door on each side
    for (const sx of [x0, x0 + 9]) {
      api.set(sx, gy - 4, T.PLANK); api.set(sx, gy - 3, T.PLANK);
      api.set(sx, gy - 1, T.DOOR_BOTTOM); api.set(sx, gy - 2, T.DOOR_TOP);
    }
    // ceiling + pitched roof
    for (let x = x0 - 1; x <= x0 + 10; x++) api.set(x, gy - 5, T.PLANK);
    for (let x = x0 + 1; x <= x0 + 8; x++) api.set(x, gy - 6, T.STONE_BRICK);
    for (let x = x0 + 2; x <= x0 + 7; x++) api.set(x, gy - 7, T.STONE_BRICK);
    for (let x = x0 + 3; x <= x0 + 6; x++) api.set(x, gy - 8, T.STONE_BRICK);
    // inside: torches, a workbench and a shelf
    api.set(x0 + 2, gy - 3, T.TORCH);
    api.set(x0 + 7, gy - 3, T.TORCH);
    api.set(x0 + 4, gy - 1, T.WORKBENCH);
    api.set(x0 + 5, gy - 3, T.PLATFORM); api.set(x0 + 6, gy - 3, T.PLATFORM);
  }

  // Underground stone-brick shrine with torches and a small reward.
  function buildShrine(api, cx, cy) {
    const x0 = cx - 6, y0 = cy - 3;
    for (let x = x0 - 1; x <= x0 + 13; x++) for (let y = y0 - 1; y <= y0 + 7; y++) {
      const shell = x <= x0 || x >= x0 + 12 || y <= y0 || y >= y0 + 6;
      const outside = x < x0 || x > x0 + 12 || y < y0 || y > y0 + 6;
      if (outside) continue;
      api.set(x, y, shell ? T.STONE_BRICK : T.AIR);
      api.setWall(x, y, WL.BRICK);
    }
    // doorways and short tunnels on both sides
    for (const [sx, dir] of [[x0, -1], [x0 + 12, 1]]) {
      for (let i = 0; i <= 4; i++) for (const y of [y0 + 4, y0 + 5]) api.set(sx + dir * i, y, T.AIR);
    }
    api.set(x0 + 2, y0 + 2, T.TORCH);
    api.set(x0 + 10, y0 + 2, T.TORCH);
    for (let x = x0 + 4; x <= x0 + 8; x++) api.set(x, y0 + 3, T.PLATFORM);
    api.set(x0 + 5, y0 + 2, T.GOLD_ORE);
    api.set(x0 + 6, y0 + 2, T.IRON_ORE);
    api.set(x0 + 7, y0 + 2, T.GOLD_ORE);
    api.set(x0 + 3, y0 + 5, T.MUSHROOM);
    api.set(x0 + 9, y0 + 5, T.ANVIL);
  }

  // ---- Generation ----
  function generate(seed) {
    seed = seed | 0;
    const tiles = new Uint8Array(W * H);
    const walls = new Uint8Array(W * H);
    const surface = new Int16Array(W);
    const rng = mulberry32(seed ^ 0x9e3779b9);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const api = {
      get: (x, y) => inb(x, y) ? tiles[idx(x, y)] : T.STONE,
      set: (x, y, v) => { if (inb(x, y)) tiles[idx(x, y)] = v; },
      getWall: (x, y) => inb(x, y) ? walls[idx(x, y)] : 0,
      setWall: (x, y, v) => { if (inb(x, y)) walls[idx(x, y)] = v; }
    };
    const spawnX = Math.floor(W / 2);

    // 1) rolling surface
    for (let x = 0; x < W; x++) surface[x] = Math.round(46 + fbm1(x * 0.022, seed, 5) * 26);
    // keep the spawn area gentle
    for (let x = spawnX - 4; x <= spawnX + 4; x++) surface[x] = surface[spawnX];

    // 2) grass / dirt (6-12 deep) / stone + natural background walls
    const dirtDepth = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      const s = surface[x];
      dirtDepth[x] = 6 + Math.floor(noise1(x * 0.11, seed + 555) * 7);
      for (let y = s; y < H; y++) {
        const deep = y > s + dirtDepth[x];
        tiles[idx(x, y)] = y === s ? T.GRASS : (deep ? T.STONE : T.DIRT);
        if (y >= s + 2) walls[idx(x, y)] = deep ? WL.STONE : WL.DIRT;
      }
    }

    // 3) caves (walls stay behind them, like natural cave walls)
    for (let x = 0; x < W; x++) {
      for (let y = surface[x] + 10; y < H - 2; y++) {
        if (tiles[idx(x, y)] !== T.STONE) continue;
        const n = fbm2(x * 0.06, y * 0.09, seed + 4242, 3);
        const depth = Math.min((y - surface[x]) / 60, 1);
        if (n > 0.69 - depth * 0.06) tiles[idx(x, y)] = T.AIR;
      }
    }

    // 4) ore veins: iron everywhere in stone, gold deeper
    function vein(tile, count, minDepth, rMin, rMax) {
      for (let i = 0; i < count; i++) {
        let x = Math.floor(rng() * W);
        let y = surface[Math.min(W - 1, Math.max(0, x))] + minDepth + Math.floor(rng() * (H - surface[x] - minDepth - 2));
        const steps = 2 + Math.floor(rng() * 5);
        for (let s = 0; s < steps; s++) {
          const r = rMin + rng() * (rMax - rMin);
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            if (dx * dx + dy * dy > r * r) continue;
            const t = api.get(x + dx, y + dy);
            if (t === T.STONE || (tile === T.IRON_ORE && t === T.DIRT && rng() < 0.4)) api.set(x + dx, y + dy, tile);
          }
          x += Math.round(rng() * 2 - 1); y += Math.round(rng() * 2 - 1);
        }
      }
    }
    vein(T.IRON_ORE, 320, 8, 0.8, 1.8);
    vein(T.GOLD_ORE, 120, 38, 0.7, 1.5);

    // 5) trees on flat grass (not right at spawn)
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

    // 6) mushrooms on grass and on cave floors
    for (let x = 1; x < W - 1; x++) {
      const s = surface[x];
      if (api.get(x, s - 1) === T.AIR && rng() < 0.05) api.set(x, s - 1, T.MUSHROOM);
      for (let y = s + 12; y < H - 1; y++) {
        if (tiles[idx(x, y)] === T.AIR && tiles[idx(x, y + 1)] === T.STONE && rng() < 0.012) tiles[idx(x, y)] = T.MUSHROOM;
      }
    }

    // 7) structures: a starter cabin next to spawn, more cabins, underground shrines
    const cabins = [spawnX + 9];
    for (let tries = 0; cabins.length < 4 && tries < 40; tries++) {
      const x = 20 + Math.floor(rng() * (W - 50));
      if (cabins.every((c) => Math.abs(c - x) > 40)) cabins.push(x);
    }
    const flatGround = (x0) => {
      let g = 0; for (let x = x0; x <= x0 + 9; x++) g = Math.max(g, surface[x]);
      return g;
    };
    for (const x0 of cabins) {
      const gy = flatGround(x0);
      buildCabin(api, x0, gy);
      for (let x = x0 - 1; x <= x0 + 10; x++) surface[x] = gy;
    }
    for (let i = 0; i < 4; i++) {
      const cx = 30 + Math.floor(rng() * (W - 60));
      if (Math.abs(cx - spawnX) < 10) continue;
      const cy = surface[cx] + 40 + Math.floor(rng() * 55);
      if (cy < H - 12) buildShrine(api, cx, cy);
    }

    return { W, H, seed, tiles, walls, surface, spawnX };
  }

  window.WorldGen = { W, H, T, generate, buildCabin, buildShrine, mulberry32 };
})();
