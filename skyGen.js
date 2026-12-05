// Sky islands for world generation (v1.23, world gen 3): floating islands of grass, dirt and cloud high above the
// surface, with starstone ore and a small sunplate shrine holding a sky chest. Runs last in worldGen.js with its
// own random stream, so everything generated before it is exactly the same as in gen 2.
//
// c = { W, H, seed, tiles, walls, surface, chests, mark, scaleN, spawnX, mulberry32, fbm1 }
// returns { islands: [{ x0, x1, top, bottom }], skyUnder: Int16Array }  (skyUnder[x] = lowest island row in column x, 0 = none)
(function () {
  const T = Items.T, WL = Items.W;

  function islands(c) {
    const { W, tiles, walls, surface } = c;
    const rng = c.mulberry32((c.seed ^ 0x5c1e57a) >>> 0);
    const idx = (x, y) => y * W + x;
    const set = (x, y, t) => { if (x > 1 && x < W - 2 && y > 1) tiles[idx(x, y)] = t; };
    const out = [], skyUnder = new Int16Array(W);
    const want = c.scaleN(2.3);
    for (let tries = 0; out.length < want && tries < 400; tries++) {
      const rw = 22 + Math.floor(rng() * 20);                 // island width
      const cx = 30 + Math.floor(rng() * (W - 60));
      const x0 = cx - (rw >> 1), x1 = x0 + rw - 1;
      if (x0 < 12 || x1 > W - 13) continue;
      if (Math.abs(cx - c.spawnX) < 35) continue;
      if (out.some((o) => x0 < o.x1 + 40 && x1 > o.x0 - 40)) continue;
      let ground = 999;
      for (let x = x0 - 4; x <= x1 + 4; x++) ground = Math.min(ground, surface[x]);
      const depthMax = 7 + Math.floor(rng() * 4);
      const top = Math.min(10 + Math.floor(rng() * 10), ground - 30 - depthMax);   // at least ~30 tiles of open air below
      if (top < 7) continue;

      // body: a lens shape, flat-ish top with a soft bump, deep in the middle
      const bump = rng() * 1.5, ph = rng() * 6;
      let bottom = top;
      const cols = [];
      for (let x = x0; x <= x1; x++) {
        const t = (x - cx) / (rw / 2);
        const edge = Math.max(0, 1 - t * t);
        const ty = top + Math.round((1 - Math.sqrt(edge)) * 2.2 - Math.sin(t * 2 + ph) * bump * edge);
        const by = top + Math.max(1, Math.round(Math.pow(edge, 0.7) * depthMax + c.fbm1(x * 0.3, c.seed + 9001, 2) * 2 - 1));
        cols.push([x, ty, Math.max(ty + 1, by)]);
      }
      for (const [x, ty, by] of cols) {
        for (let y = ty; y <= by; y++) {
          set(x, y, y === ty ? T.GRASS : (y > ty + 3 && rng() < 0.55 ? T.STONE : T.DIRT));
          if (y > ty) walls[idx(x, y)] = WL.DIRT;
        }
        bottom = Math.max(bottom, by);
      }
      // cloud puffs on both ends and hanging under the island
      const puffs = 4 + Math.floor(rng() * 4);
      for (let i = 0; i < puffs; i++) {
        const end = i % 3;
        const px = end === 0 ? x0 + Math.floor(rng() * 4) - 2 : end === 1 ? x1 - Math.floor(rng() * 4) + 2 : x0 + 4 + Math.floor(rng() * (rw - 8));
        const col = cols[Math.max(0, Math.min(cols.length - 1, px - x0))];
        const py = end === 2 ? col[2] + 1 : col[1] + 1 + Math.floor(rng() * 2);
        const rx = 2.5 + rng() * 3, ry = 1.4 + rng() * 1.3;
        for (let y = Math.floor(py - ry); y <= Math.ceil(py + ry); y++) for (let x = Math.floor(px - rx); x <= Math.ceil(px + rx); x++) {
          if (((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 > 1 || x < 2 || x > W - 3 || y < 2) continue;
          if (tiles[idx(x, y)] === T.AIR) tiles[idx(x, y)] = T.CLOUD;
          bottom = Math.max(bottom, y);
        }
      }
      // starstone: a few small veins in the island's rock
      for (let v = 0; v < 2 + Math.floor(rng() * 3); v++) {
        let vx = x0 + 3 + Math.floor(rng() * (rw - 6)), vy = top + 2 + Math.floor(rng() * Math.max(1, depthMax - 2));
        for (let n = 0; n < 4 + Math.floor(rng() * 4); n++) {
          const t = tiles[idx(vx, vy)];
          if (t === T.DIRT || t === T.STONE) tiles[idx(vx, vy)] = T.STARSTONE_ORE;
          vx += Math.floor(rng() * 3) - 1; vy += Math.floor(rng() * 3) - 1;
        }
      }
      // grass decoration
      for (const [x, ty] of cols) if (rng() < 0.3 && tiles[idx(x, ty - 1)] === T.AIR) tiles[idx(x, ty - 1)] = rng() < 0.7 ? T.TALL_GRASS : T.FLOWER;

      // the sunplate shrine with its sky chest (on every island wide enough to fit one)
      if (rw >= 24) {
        const hx = cx - 4 + Math.floor(rng() * 3) - 1;
        let fy = 0;
        for (let x = hx; x <= hx + 8; x++) fy = Math.max(fy, cols[x - x0][1]);
        // level the ground under it, then build
        for (let x = hx - 1; x <= hx + 9; x++) {
          for (let y = top - 8; y < fy; y++) { tiles[idx(x, y)] = T.AIR; walls[idx(x, y)] = 0; }
          for (let y = fy; y <= fy + 1; y++) { tiles[idx(x, y)] = T.SUNPLATE; }
        }
        for (let x = hx; x <= hx + 8; x++) for (let y = fy - 5; y < fy; y++) walls[idx(x, y)] = WL.SUNPLATE;
        for (let y = fy - 5; y <= fy - 3; y++) { tiles[idx(hx, y)] = T.SUNPLATE; tiles[idx(hx + 8, y)] = T.SUNPLATE; }   // doorways below
        for (let x = hx - 1; x <= hx + 9; x++) tiles[idx(x, fy - 6)] = T.SUNPLATE;                                      // roof
        for (let x = hx + 1; x <= hx + 7; x++) tiles[idx(x, fy - 7)] = x === hx + 4 ? T.STARSTONE_ORE : T.SUNPLATE;
        tiles[idx(hx + 2, fy - 3)] = T.TORCH; tiles[idx(hx + 6, fy - 3)] = T.TORCH;
        const chx = hx + 4;
        tiles[idx(chx, fy - 1)] = T.CHEST; c.chests.push([chx, fy - 1, "sky"]);
      }
      for (const [x, , by] of cols) skyUnder[x] = Math.max(skyUnder[x], by);
      for (let x = x0 - 8; x <= x1 + 8; x++) {   // clouds can hang past the ends
        for (let y = bottom; y >= top; y--) if (tiles[idx(x, y)] === T.CLOUD) { skyUnder[x] = Math.max(skyUnder[x], y); break; }
      }
      c.mark("Sky island", x0 - 6, x1 + 6, top - 8, bottom + 1);
      out.push({ x0, x1, top, bottom });
    }
    return { islands: out, skyUnder };
  }

  window.SkyGen = { islands };
})();
