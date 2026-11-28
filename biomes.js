// Overworld biomes: Forest / Plains (spawn), Desert, Snow / Tundra and Jungle.
// zones() splits the world into biome strips from the seed (same on every machine):
//   one side of spawn:   Forest · Desert · Forest · Snow · Forest...
//   the other side:      Forest · Jungle · Forest · small Desert · Forest...
// Biome borders get a ragged, noisy edge underground (jitterX) and smooth weights for
// blending terrain height and parallax backgrounds (smoothWeights).
(function () {
  const T = Items.T, WL = Items.W;
  const FOREST = 0, DESERT = 1, SNOW = 2, JUNGLE = 3;

  // top: surface block · soil: the few blocks under it · deep: the biome's underground block
  // trunk / crown: tree tiles · tree: [min, max] trunk height · gap: min tiles between trees
  // mobs: what spawns on the surface there (see mobs.js)
  const LIST = [
    { id: FOREST, key: "forest", name: "Forest",
      top: T.GRASS, soil: T.DIRT, deep: T.STONE, wallSoil: WL.DIRT, wallDeep: WL.STONE,
      trunk: T.WOOD, crown: T.LEAVES, tree: [6, 12], treeChance: 0.3, gap: 5,
      map: "#4caf3c", ground: "#2f9e3a",
      mobs: { passive: ["bunny", "bunny", "bird", "sheep"], day: [], night: ["slime", "slime", "eye"] } },
    { id: DESERT, key: "desert", name: "Desert",
      top: T.SAND, soil: T.SAND, deep: T.SANDSTONE, wallSoil: WL.SANDSTONE, wallDeep: WL.SANDSTONE,
      trunk: T.CACTUS, crown: 0, tree: [3, 6], treeChance: 0.13, gap: 6,
      map: "#e2c47a", ground: "#d8b46a",
      mobs: { passive: [], day: ["scorpion", "scorpion", "vulture", "antlion"], night: ["mummy", "mummy", "scorpion", "vulture"] } },
    { id: SNOW, key: "snow", name: "Snow",
      top: T.SNOW, soil: T.SNOW, deep: T.ICE, wallSoil: WL.SNOW, wallDeep: WL.ICE,
      trunk: T.BOREAL, crown: T.PINE_TOP, tree: [9, 16], treeChance: 0.36, gap: 4,
      map: "#eef4fb", ground: "#dfe8f2",
      mobs: { passive: ["arcticFox", "penguin", "penguin"], day: ["iceSlime"], night: ["iceSlime", "wolf", "wolf"] } },
    { id: JUNGLE, key: "jungle", name: "Jungle",
      top: T.JUNGLE_GRASS, soil: T.MUD, deep: T.MUD, wallSoil: WL.MUD, wallDeep: WL.MUD,
      trunk: T.MAHOGANY, crown: T.JUNGLE_TOP, tree: [11, 19], treeChance: 0.55, gap: 5,
      map: "#2f7a2a", ground: "#1f5a2a",
      mobs: { passive: ["frog", "frog", "parrot"], day: ["jungleSlime", "hornet"], night: ["jungleSlime", "hornet", "hornet"] } }
  ];
  const COUNT = LIST.length;
  const NATURAL_TOP = new Set([T.GRASS, T.SAND, T.SNOW, T.JUNGLE_GRASS]);

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash1(x, seed) {
    let h = Math.imul((x | 0) ^ seed, 0x27d4eb2d);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
  }
  function noise1(x, seed) {
    const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    return hash1(i, seed) + (hash1(i + 1, seed) - hash1(i, seed)) * s;
  }

  // Per-column biome ids. Spawn (the middle) is always Forest.
  function zones(seed, W) {
    const id = new Uint8Array(W);            // 0 = Forest everywhere to start with
    const spawn = Math.floor(W / 2), k = W / 2400;
    const r = mulberry32((seed ^ 0xb10e5) | 0);
    const side = r() < 0.5 ? -1 : 1;
    const paint = (dir, from, width, b) => {
      for (let d = from; d < from + width; d++) { const x = spawn + dir * d; if (x >= 0 && x < W) id[x] = b; }
      return from + width;
    };
    const core = Math.round((115 + r() * 35) * k);              // half-width of the spawn forest
    let d = paint(side, core, Math.round((220 + r() * 80) * k), DESERT);
    d += Math.round((70 + r() * 60) * k);
    paint(side, d, Math.round((290 + r() * 90) * k), SNOW);
    d = core + Math.round(r() * 40 * k);
    d = paint(-side, d, Math.round((320 + r() * 100) * k), JUNGLE);
    d += Math.round((60 + r() * 50) * k);
    paint(-side, d, Math.round((150 + r() * 60) * k), DESERT);
    return id;
  }

  // Smooth 0..1 weight of every biome per column (box blur of radius r): out[x * COUNT + b]
  function smoothWeights(id, W, r) {
    const pre = new Float32Array((W + 1) * COUNT);
    for (let x = 0; x < W; x++) for (let b = 0; b < COUNT; b++) pre[(x + 1) * COUNT + b] = pre[x * COUNT + b] + (id[x] === b ? 1 : 0);
    const out = new Float32Array(W * COUNT);
    for (let x = 0; x < W; x++) {
      const a = Math.max(0, x - r), z = Math.min(W, x + r + 1), n = z - a;
      for (let b = 0; b < COUNT; b++) out[x * COUNT + b] = (pre[z * COUNT + b] - pre[a * COUNT + b]) / n;
    }
    return out;
  }

  // Column used to look up the biome of a block deeper down, so borders are ragged.
  function jitterX(x, y, seed, W) {
    const j = Math.floor((noise1(y * 0.13, seed + 4711) - 0.5) * 18 + (noise1(y * 0.6, seed + 99) - 0.5) * 5);
    return Math.max(0, Math.min(W - 1, x + j));
  }

  function at(world, tx) {
    if (!world || !world.biome) return LIST[FOREST];
    return LIST[world.biome[Math.max(0, Math.min(world.W - 1, tx | 0))]];
  }

  window.Biomes = { LIST, COUNT, FOREST, DESERT, SNOW, JUNGLE, NATURAL_TOP, zones, smoothWeights, jitterX, at };
})();
