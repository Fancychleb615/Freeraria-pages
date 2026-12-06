// Chunked tile rendering. The world is cut into 16x16-tile chunks; each chunk's walls,
// dark cave backdrop and solid blocks are drawn once into an offscreen canvas and reused
// every frame until a tile inside (or next to) it changes. Animated or oversized things
// (lava, swaying grass/flowers/vines, doors, logs, tree canopies) are drawn per frame by main.js.
// Only chunks on screen are built, and old ones are dropped, so huge worlds stay cheap.
(function () {
  const CH = 16;                 // tiles per chunk side
  const MAX_CHUNKS = 220;        // cache size (each chunk is a 256x256 canvas)

  // opts: { TS, images }
  function create(world, opts) {
    const TS = opts.TS, images = opts.images;
    const { TILES, WALLS, T } = Items;
    const cache = new Map();
    const cw = Math.ceil(world.W / CH), chh = Math.ceil(world.H / CH);
    let frame = 0, builds = 0;

    const def = (id) => TILES[id] || {};
    // drawn per frame instead (see main.js): air, doors, ground props, vines
    const skip = new Uint8Array(256);
    skip[T.AIR] = 1;
    for (const [id, t] of Object.entries(TILES)) if (t.deco || t.door || t.rail) skip[id] = 1;   // (minecart track: caves.js draws it)
    const opaque = new Uint8Array(256);
    for (const [id, t] of Object.entries(TILES)) if (t.opaque) opaque[id] = 1;

    function build(cx, cy, entry) {
      const c = entry.c, g = entry.g;
      g.clearRect(0, 0, c.width, c.height);
      const { W, H, tiles, walls, surface, hellCeil } = world;
      const x0 = cx * CH, y0 = cy * CH;
      const x1 = Math.min(W, x0 + CH), y1 = Math.min(H, y0 + CH);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * W + x, t = tiles[i];
        const px = (x - x0) * TS, py = (y - y0) * TS;
        // background: wall, or a dark backdrop underground (the Underworld cavern stays
        // transparent so its backdrop shows through; the sky above ground too)
        if (!opaque[t]) {
          const w = walls[i];
          if (w && WALLS[w].clear && y > surface[x] && y < hellCeil[x]) { g.fillStyle = "#120e0b"; g.fillRect(px, py, TS, TS); }   // glass underground: cave dark behind
          if (w) {
            const wd = WALLS[w];
            let wk = wd.tex;
            if (wd.auto) wk += "_" + ((y > 0 && walls[i - W] === w ? 1 : 0) | (x < W - 1 && walls[i + 1] === w ? 2 : 0) | (y < H - 1 && walls[i + W] === w ? 4 : 0) | (x > 0 && walls[i - 1] === w ? 8 : 0)) + "_" + ((x & 1) | ((y & 1) << 1));
            g.drawImage(images[wk] || images[wd.tex], px, py, TS, TS);
          }
          else if (y > surface[x] && y < hellCeil[x]) { g.fillStyle = "#120e0b"; g.fillRect(px, py, TS, TS); }
        }
        if (skip[t]) continue;
        const d = def(t);
        let tex = d.tex;
        if (d.texTop && (y === 0 || tiles[i - W] !== t)) tex = d.texTop;
        if (d.auto) tex += "_" + ((y > 0 && tiles[i - W] === t ? 1 : 0) | (x < W - 1 && tiles[i + 1] === t ? 2 : 0) | (y < H - 1 && tiles[i + W] === t ? 4 : 0) | (x > 0 && tiles[i - 1] === t ? 8 : 0)) + "_" + ((x & 1) | ((y & 1) << 1));
        if (t === T.PLATFORM) {                       // a rope or chain tied through the platform
          const up = y > 0 ? tiles[i - W] : 0, dn = y < H - 1 ? tiles[i + W] : 0;
          const rope = (up === T.ROPE ? 1 : 0) | (dn === T.ROPE ? 2 : 0), chain = (up === T.CHAIN ? 1 : 0) | (dn === T.CHAIN ? 2 : 0);
          if (rope) tex = "platformRope" + rope; else if (chain) tex = "platformChain" + chain;
        }
        if (tex && images[tex]) g.drawImage(images[tex], px, py, TS, TS);
        if (opaque[t]) {
          // thin shadow on edges that face open space, so blocks pop against walls
          g.fillStyle = "rgba(0,0,0,0.38)";
          if (y > 0 && !opaque[tiles[i - W]]) g.fillRect(px, py, TS, 1);
          if (y < H - 1 && !opaque[tiles[i + W]]) g.fillRect(px, py + TS - 1, TS, 1);
          if (x > 0 && !opaque[tiles[i - 1]]) g.fillRect(px, py, 1, TS);
          if (x < W - 1 && !opaque[tiles[i + 1]]) g.fillRect(px + TS - 1, py, 1, TS);
        }
      }
      entry.dirty = false;
      builds++;
    }

    function get(cx, cy) {
      const key = cy * cw + cx;
      let e = cache.get(key);
      if (!e) {
        if (cache.size >= MAX_CHUNKS) {                  // drop the least recently drawn chunk
          let oldKey = -1, oldUse = Infinity;
          for (const [k, v] of cache) if (v.used < oldUse) { oldUse = v.used; oldKey = k; }
          const old = cache.get(oldKey); cache.delete(oldKey);
          e = old; e.dirty = true;                        // reuse its canvas
        } else {
          const c = document.createElement("canvas");
          c.width = CH * TS; c.height = CH * TS;
          e = { c, g: c.getContext("2d"), dirty: true, used: 0 };
          e.g.imageSmoothingEnabled = false;
        }
        cache.set(key, e);
      }
      e.used = frame;
      if (e.dirty) build(cx, cy, e);
      return e;
    }

    return {
      // draw the chunks covering tiles vx0..vx1, vy0..vy1 (ctx is in world pixels)
      draw(ctx, vx0, vy0, vx1, vy1) {
        frame++;
        const cx0 = Math.max(0, Math.floor(vx0 / CH)), cx1 = Math.min(cw - 1, Math.floor(vx1 / CH));
        const cy0 = Math.max(0, Math.floor(vy0 / CH)), cy1 = Math.min(chh - 1, Math.floor(vy1 / CH));
        for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
          const e = get(cx, cy);
          ctx.drawImage(e.c, cx * CH * TS, cy * CH * TS);
        }
      },
      // a tile or wall changed: rebuild its chunk (and neighbours whose edge shadows depend on it)
      mark(x, y) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const cx = Math.floor((x + dx) / CH), cy = Math.floor((y + dy) / CH);
          const e = cache.get(cy * cw + cx);
          if (e) e.dirty = true;
        }
      },
      clear() { cache.clear(); },
      stats: () => ({ cached: cache.size, builds })
    };
  }

  window.Chunks = { create, SIZE: CH };
})();
