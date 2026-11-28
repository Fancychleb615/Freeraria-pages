// Tile lighting: sunlight falls down open columns (no block and no wall),
// torches/lanterns/glowsticks add light, then light spreads and fades.
// The result is drawn as a soft dark overlay over the world.
(function () {
  const MARGIN = 12;
  const AIR_FADE = 0.085;    // light lost per tile through open space (~12 tile torch radius)
  const SOLID_FADE = 0.28;   // light lost per tile through blocks

  let opaque = null, emit = null;
  function tables() {
    if (opaque) return;
    opaque = new Uint8Array(256); emit = new Float32Array(256);
    for (const [id, t] of Object.entries(Items.TILES)) {
      if (t.opaque) opaque[id] = 1;
      if (t.light) emit[id] = t.light;
    }
  }

  const overlay = document.createElement("canvas");
  const og = overlay.getContext("2d");

  // x0..y1: visible tile rect. sources: [{x, y, s}] in tile units.
  // sun: strength of daylight (1 at noon, lower at night = moonlight).
  function compute(world, x0, y0, x1, y1, sources, sunLevel) {
    if (sunLevel === undefined) sunLevel = 1;
    tables();
    const { W, H, tiles, walls, liquid } = world;
    const hellTop = world.hellTop || H;
    const rx0 = Math.max(0, x0 - MARGIN), ry0 = Math.max(0, y0 - MARGIN);
    const rx1 = Math.min(W - 1, x1 + MARGIN), ry1 = Math.min(H - 1, y1 + MARGIN);
    const w = rx1 - rx0 + 1, h = ry1 - ry0 + 1;
    if (w <= 0 || h <= 0) return null;
    const L = new Float32Array(w * h), fade = new Float32Array(w * h);

    for (let x = rx0; x <= rx1; x++) {
      let sun = true;
      for (let y = 0; y <= ry1; y++) {
        const k = y * W + x, t = tiles[k];
        if (y >= ry0) {
          const i = (y - ry0) * w + (x - rx0);
          fade[i] = opaque[t] ? SOLID_FADE : AIR_FADE;
          if (sun && !opaque[t] && !walls[k]) L[i] = sunLevel;
          if (emit[t] > L[i]) L[i] = emit[t];
          if (liquid && liquid[k]) { const e = 0.55 + liquid[k] * 0.05; if (e > L[i]) L[i] = e; }
          if (y >= hellTop && !opaque[t] && L[i] < 0.16) L[i] = 0.16;   // faint red glow of the Underworld
        }
        if (opaque[t] || walls[k]) sun = false;
      }
    }
    for (const s of sources) {
      const sx = Math.floor(s.x) - rx0, sy = Math.floor(s.y) - ry0;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const i = sy * w + sx;
      if (s.s > L[i]) L[i] = s.s;
    }

    // spread: sweeps in all four directions, twice
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) {
        const r = y * w;
        for (let x = 1; x < w; x++) { const v = L[r + x - 1] - fade[r + x]; if (v > L[r + x]) L[r + x] = v; }
        for (let x = w - 2; x >= 0; x--) { const v = L[r + x + 1] - fade[r + x]; if (v > L[r + x]) L[r + x] = v; }
      }
      for (let x = 0; x < w; x++) {
        for (let y = 1; y < h; y++) { const i = y * w + x, v = L[i - w] - fade[i]; if (v > L[i]) L[i] = v; }
        for (let y = h - 2; y >= 0; y--) { const i = y * w + x, v = L[i + w] - fade[i]; if (v > L[i]) L[i] = v; }
      }
    }
    return { rx0, ry0, w, h, L };
  }

  function lightAt(res, tx, ty) {
    if (!res) return 1;
    const x = tx - res.rx0, y = ty - res.ry0;
    if (x < 0 || y < 0 || x >= res.w || y >= res.h) return 0;
    return Math.min(1, res.L[y * res.w + x]);
  }

  // Draws the darkness overlay in world space (ctx already transformed).
  function draw(ctx, res, TS) {
    if (!res) return;
    if (overlay.width !== res.w || overlay.height !== res.h) { overlay.width = res.w; overlay.height = res.h; }
    const img = og.createImageData(res.w, res.h);
    const d = img.data;
    for (let i = 0; i < res.L.length; i++) {
      const l = Math.min(1, res.L[i]);
      d[i * 4 + 3] = Math.round(255 * (1 - l) * (1 - l * 0.15));
    }
    og.putImageData(img, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true; // soft light edges
    ctx.drawImage(overlay, res.rx0 * TS, res.ry0 * TS, res.w * TS, res.h * TS);
    ctx.restore();
  }

  window.Lighting = { compute, draw, lightAt };
})();
