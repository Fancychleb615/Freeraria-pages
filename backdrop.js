// Sky and parallax backgrounds, drawn behind the world in this order:
//   1. sky gradient (day blue -> sunset orange/purple -> starry navy night, tinted per biome)
//   2. stars, moon (with phases) and sun, then clouds and the snow biome's aurora
//   3. biome parallax layers (far -> near), tinted for dusk/night, cross-faded between biomes
//   4. the Underworld backdrop (only where the Hell cavern is on screen)
// Because the parallax layers are drawn after the stars and moon, the sky can never show
// through mountains, hills or trees. Background-plains.png is the Forest's main layer: its
// painted sky is made transparent at load so the live sky shows behind its mountains.
(function () {
  const TS = 16;
  const BIOME_KEYS = ["forest", "desert", "snow", "jungle"];

  // ---------------------------------------------------------------- helpers
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return { c, g };
  }
  const hx = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c) => "rgb(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + ")";
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
  function hash(i, s) {
    let h = Math.imul(i ^ Math.imul(s, 0x9e3779b1), 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // tileable 1-D wave with period 256: sum of sines with whole-number frequencies
  function wave(x, parts) {
    let v = 0;
    for (const [amp, freq, phase] of parts) v += amp * Math.sin((x / 256) * Math.PI * 2 * freq + phase);
    return v;
  }
  // Draw a silhouette layer: for each column, fill from the ridge height down. fn(x, y, ridge) -> color
  function ridgeLayer(w, h, ridge, fn) {
    const { c, g } = canvas(w, h);
    for (let x = 0; x < w; x++) {
      const r = Math.round(ridge(x));
      for (let y = Math.max(0, r); y < h; y++) {
        const col = fn(x, y, r);
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
    }
    return c;
  }
  // a tinted copy (same alpha) used to cross-fade a layer into dusk or night
  function tinted(src, color) {
    const { c, g } = canvas(src.width, src.height);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = color; g.fillRect(0, 0, src.width, src.height);
    return c;
  }
  function variants(img) {
    return { day: img, dusk: tinted(img, "rgba(170,70,80,0.38)"), night: tinted(img, "rgba(8,12,42,0.74)") };
  }
  // Make the painted sky of a background picture transparent (blue-ish pixels, from the top down).
  function keySky(img) {
    try {
      const { c, g } = canvas(img.width, img.height);
      g.drawImage(img, 0, 0);
      const data = g.getImageData(0, 0, img.width, img.height), d = data.data;
      for (let x = 0; x < img.width; x++) {
        for (let y = 0; y < img.height; y++) {
          const i = (y * img.width + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2];
          const sky = b > r + 28 && b > gr + 8;
          const cloud = r > 200 && gr > 200 && b > 200 && y < img.height * 0.72;
          const dither = r + gr + b < 150 && y < img.height * 0.6;     // dark dots in a dithered night-blue sky
          if (sky || cloud || dither) d[i + 3] = 0;
          else if (y > img.height * 0.6) break;     // reached the landscape in this column
        }
      }
      g.putImageData(data, 0, 0);
      return c;
    } catch (e) { return img; }    // file:// pages can't read pixels; keep the picture as it is
  }

  // ---------------------------------------------------------------- generated art (256 wide, tileable)
  function forestFar() {
    const ridge = (x) => 70 + wave(x, [[18, 2, 0.4], [9, 5, 1.7], [4, 11, 0.2]]);
    return ridgeLayer(256, 160, ridge, (x, y, r) => {
      if (y - r < 3 && wave(x, [[1, 7, 0.9]]) > 0.2 && r < 62) return "#e8eef8";      // snowy peaks
      return y - r < 2 ? "#7a90c0" : (hash(x * 7 + y, 3) > 0.92 ? "#5a6ea0" : "#64789f");
    });
  }
  function desertFar() {        // flat-topped mesas
    const ridge = (x) => {
      const m = Math.sin((x / 256) * Math.PI * 2 * 3 + 0.6) + 0.45 * Math.sin((x / 256) * Math.PI * 2 * 7);
      return m > 0.45 ? 64 + wave(x, [[3, 13, 0.1]]) : 112 + wave(x, [[6, 4, 2]]);
    };
    return ridgeLayer(256, 180, ridge, (x, y, r) => {
      if (y - r < 2) return "#d88a5a";
      return (y + Math.floor(hash(x >> 3, 5) * 3)) % 9 === 0 ? "#a85a3a" : (x % 23 < 3 && y - r < 40 ? "#9a5236" : "#b86a44");
    });
  }
  function desertMid() {        // dunes
    const ridge = (x) => 92 + wave(x, [[14, 2, 1.1], [7, 3, 0.2], [2, 9, 1.3]]);
    return ridgeLayer(256, 150, ridge, (x, y, r) => {
      const slope = wave(x + 1, [[14, 2, 1.1], [7, 3, 0.2], [2, 9, 1.3]]) - wave(x, [[14, 2, 1.1], [7, 3, 0.2], [2, 9, 1.3]]);
      if (y - r < 2) return "#f6dca0";
      return slope > 0 ? "#d8aa62" : "#e8c27a";
    });
  }
  function desertNear() {       // closer dunes with cactus silhouettes
    const ridge = (x) => 118 + wave(x, [[9, 3, 2.3], [4, 5, 0.7]]);
    const cacti = [30, 104, 171, 230];
    const { c, g } = canvas(256, 150);
    g.drawImage(ridgeLayer(256, 150, ridge, (x, y, r) => (y - r < 2 ? "#e0b46a" : "#c8964e")), 0, 0);
    g.fillStyle = "#6a7a3a";
    for (const cx of cacti) {
      const base = Math.round(ridge(cx)) + 2, h = 18 + Math.floor(hash(cx, 9) * 12);
      g.fillRect(cx - 2, base - h, 4, h);
      g.fillRect(cx - 7, base - h + 8, 5, 3); g.fillRect(cx - 7, base - h + 2, 3, 7);
      g.fillRect(cx + 2, base - h + 11, 5, 3); g.fillRect(cx + 5, base - h + 5, 3, 7);
    }
    return c;
  }
  function snowFar() {          // jagged snowy peaks
    const ridge = (x) => 52 + wave(x, [[22, 2, 0.1], [12, 5, 2.2], [6, 9, 1.1], [3, 17, 0.4]]);
    return ridgeLayer(256, 200, ridge, (x, y, r) => {
      const depth = y - r;
      const slope = wave(x + 1, [[22, 2, 0.1], [12, 5, 2.2], [6, 9, 1.1], [3, 17, 0.4]]) - wave(x, [[22, 2, 0.1], [12, 5, 2.2], [6, 9, 1.1], [3, 17, 0.4]]);
      if (depth < 22 + hash(x, 4) * 8) return slope > 0 ? "#c8d6ec" : "#f4f8ff";
      return slope > 0 ? "#6a7ea8" : "#8094bc";
    });
  }
  function snowMid() {          // rolling hills covered with pine silhouettes
    const ridge = (x) => 100 + wave(x, [[10, 2, 1.7], [5, 5, 0.3]]);
    const { c, g } = canvas(256, 160);
    g.drawImage(ridgeLayer(256, 160, ridge, (x, y, r) => (y - r < 3 ? "#f0f6ff" : "#c8d8ea")), 0, 0);
    for (let i = 0; i < 26; i++) {
      const px = Math.floor(hash(i, 21) * 256), base = Math.round(ridge(px)) + 3, h = 14 + Math.floor(hash(i, 22) * 14);
      for (let yy = 0; yy < h; yy++) {
        const half = Math.floor((yy / h) * 6) + ((yy % 5) === 0 ? 1 : 0);
        g.fillStyle = yy % 5 === 0 ? "#e8f0fa" : "#2e5a4a";
        g.fillRect(px - half, base - h + yy, half * 2 + 1, 1);
      }
    }
    return c;
  }
  function snowNear() {
    const ridge = (x) => 128 + wave(x, [[6, 3, 0.9], [3, 7, 2]]);
    return ridgeLayer(256, 150, ridge, (x, y, r) => (y - r < 2 ? "#ffffff" : (hash(x, y) > 0.93 ? "#d0deee" : "#e2ecf8")));
  }
  function jungleFar() {        // misty canopy domes with waterfalls
    const ridge = (x) => 74 + wave(x, [[10, 3, 0.5], [6, 7, 1.9], [3, 13, 0.3]]);
    const falls = [];
    const { c, g } = canvas(256, 200);
    g.drawImage(ridgeLayer(256, 200, ridge, (x, y, r) => {
      if (y - r < 2) return "#6aa880";
      return hash((x >> 2) * 31 + (y >> 2), 7) > 0.8 ? "#4a8a66" : "#3e7a5a";
    }), 0, 0);
    for (const fx of [58, 141, 207]) {
      const top = Math.round(ridge(fx)) + 6;
      falls.push([fx, top, 200]);
      g.fillStyle = "#cfe8f0"; g.fillRect(fx, top, 3, 200 - top);
      g.fillStyle = "#e8f8ff"; g.fillRect(fx, top, 1, 200 - top);
    }
    c.falls = falls;
    return c;
  }
  function jungleMid() {
    const ridge = (x) => 96 + wave(x, [[9, 4, 1.2], [5, 9, 0.4], [2, 19, 2.1]]);
    return ridgeLayer(256, 170, ridge, (x, y, r) => {
      if (y - r < 2) return "#4aa040";
      const bump = hash((x >> 3) + (y >> 3) * 37, 11);
      return bump > 0.75 ? "#2f7a2e" : "#266a28";
    });
  }
  function jungleNear() {       // big dark leaves at the bottom
    const { c, g } = canvas(256, 150);
    const ridge = (x) => 122 + wave(x, [[7, 5, 0.3], [4, 11, 1.4]]);
    g.drawImage(ridgeLayer(256, 150, ridge, (x, y, r) => (y - r < 2 ? "#2a7a2a" : "#1a4f1e")), 0, 0);
    for (let i = 0; i < 14; i++) {
      const lx = Math.floor(hash(i, 31) * 256), ly = Math.round(ridge(lx)) - 4, len = 14 + Math.floor(hash(i, 32) * 12), dir = hash(i, 33) < 0.5 ? -1 : 1;
      for (let t = 0; t < len; t++) {
        const xx = lx + dir * t, yy = ly - Math.round(Math.sin((t / len) * Math.PI) * 9), w = Math.round(Math.sin((t / len) * Math.PI) * 3) + 1;
        g.fillStyle = "#1f5a22"; g.fillRect(((xx % 256) + 256) % 256, yy - w, 1, w * 2);
        g.fillStyle = "#3a8a34"; g.fillRect(((xx % 256) + 256) % 256, yy - w, 1, 1);
      }
    }
    return c;
  }
  function clouds() {
    const { c, g } = canvas(512, 96);
    const puffs = [[40, 30, 26], [150, 55, 34], [260, 22, 22], [350, 62, 30], [450, 34, 28]];
    for (const [cx, cy, w] of puffs) {
      for (let x = -w; x <= w; x++) {
        const top = Math.round(Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) * (w * 0.35) + Math.sin(x * 0.45) * 2);
        for (let y = -top; y <= 4; y++) {
          g.fillStyle = y > 1 ? "#c8d4e8" : (y < -top + 2 ? "#ffffff" : "#eef3fb");
          g.fillRect(cx + x, cy + y, 1, 1);
        }
      }
    }
    return c;
  }
  // Underworld: far basalt pillars with lavafalls, ceiling stalactites, near rocks
  function hellFar() {
    const { c, g } = canvas(256, 220);
    const falls = [];
    const pillars = [[18, 12], [64, 18], [101, 10], [150, 22], [196, 14], [236, 11]];
    for (const [px, w] of pillars) {
      for (let y = 0; y < 220; y++) {
        const half = w / 2 + Math.sin(y * 0.09 + px) * 2 + (y > 180 ? (y - 180) * 0.35 : 0);
        for (let x = Math.round(px - half); x <= Math.round(px + half); x++) {
          const edge = x <= px - half + 1.5 ? "#3a1a1e" : (x >= px + half - 1.5 ? "#140608" : null);
          g.fillStyle = edge || (hash(x * 13 + (y >> 2), 41) > 0.88 ? "#2c1014" : "#22090c");
          g.fillRect(((x % 256) + 256) % 256, y, 1, 1);
        }
      }
    }
    for (const fx of [40, 127, 219]) {
      falls.push([fx, 0, 205]);
      g.fillStyle = "#ff7a1e"; g.fillRect(fx, 0, 3, 205);
      g.fillStyle = "#ffd04a"; g.fillRect(fx + 1, 0, 1, 205);
      g.fillStyle = "#ff9a2e";
      for (let x = -6; x <= 8; x++) g.fillRect(fx + x, 203 + Math.abs(x) % 3, 1, 4);
    }
    // glowing magma floor far away
    for (let x = 0; x < 256; x++) for (let y = 206; y < 220; y++) {
      g.fillStyle = y < 208 ? "#ffb040" : (hash(x + y * 7, 43) > 0.8 ? "#ff8a2a" : "#e2501a");
      g.fillRect(x, y, 1, 1);
    }
    c.falls = falls;
    return c;
  }
  function hellCeiling() {
    const { c, g } = canvas(256, 70);
    for (let x = 0; x < 256; x++) {
      const len = 6 + Math.abs(wave(x, [[10, 5, 0.2], [7, 13, 1.1], [4, 29, 0.7]])) * 2.2;
      for (let y = 0; y < len; y++) {
        g.fillStyle = y > len - 2 ? "#5a1a10" : (x % 7 === 0 ? "#2a0c0c" : "#1a0606");
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
  function hellNear() {
    const ridge = (x) => 150 + wave(x, [[14, 3, 0.4], [8, 7, 2.1], [4, 17, 1.3]]);
    return ridgeLayer(256, 200, ridge, (x, y, r) => {
      if (y - r < 2) return "#ff6a1e";
      if (y - r < 4) return "#8a2a10";
      return hash(x * 5 + (y >> 2), 47) > 0.9 ? "#2e0c08" : "#1e0605";
    });
  }
  // pixel moon, 16x16, for phase 0..7 (0 new, 4 full)
  function moon(phase) {
    const { c, g } = canvas(16, 16);
    const p = phase / 8, r = 7;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 8, dy = y + 0.5 - 8;
      if (dx * dx + dy * dy > r * r) continue;
      const w = Math.sqrt(r * r - dy * dy), u = dx / w;
      const lit = p <= 0.5 ? u > Math.cos(p * Math.PI * 2) : -u > Math.cos((1 - p) * Math.PI * 2);
      const crater = [[-2, -2, 1.6], [2.5, 1, 1.3], [-1, 3, 1]].some(([cx, cy, cr]) => Math.hypot(dx - cx, dy - cy) < cr);
      g.fillStyle = lit ? (crater ? "#c8c8d8" : (dx + dy < -4 ? "#ffffff" : "#ecebf6")) : "rgba(40,46,74,0.55)";
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }
  function sun() {
    const { c, g } = canvas(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d > 7) continue;
      g.fillStyle = d < 4.5 ? "#fffbe0" : (d < 6 ? "#fff3a0" : "#ffd860");
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // ---------------------------------------------------------------- setup
  const SKY = {      // [top, bottom] daytime sky per biome
    forest: [hx("#3d7fe0"), hx("#a6d4ff")],
    desert: [hx("#4a8ae8"), hx("#ffe2a8")],
    snow:   [hx("#5a9ae8"), hx("#dcf2ff")],
    jungle: [hx("#3a88c8"), hx("#bfe8cf")]
  };
  const DUSK = [hx("#2c2a70"), hx("#ff9a52")], NIGHT = [hx("#03051a"), hx("#18204a")];
  let art = null;

  function init(images) {
    const mk = (img) => variants(img);
    const custom = (key) => images[key] ? keySky(images[key]) : null;
    art = {
      biomes: {
        // [image, horizontal parallax, lift (layer px, raises far layers)]
        forest: [[mk(forestFar()), 0.07, 52], [mk(keySky(images.background)), 0.2, 0]],
        desert: [[mk(desertFar()), 0.07, 40], [mk(custom("bgDesert") || desertMid()), 0.14, 16], [mk(desertNear()), 0.24, 0]],
        snow:   [[mk(snowFar()), 0.07, 46], [mk(custom("bgSnow") || snowMid()), 0.15, 14], [mk(snowNear()), 0.25, 0]],
        jungle: [[mk(jungleFar()), 0.07, 40], [mk(custom("bgJungle") || jungleMid()), 0.15, 14], [mk(jungleNear()), 0.26, 0]]
      },
      clouds: variants(clouds()),
      hellFar: images.bgHell ? images.bgHell : hellFar(), hellCeil: hellCeiling(), hellNear: hellNear(),
      moons: [0, 1, 2, 3, 4, 5, 6, 7].map(moon), sun: sun()
    };
    art.jungleFalls = art.biomes.jungle[0][0].day.falls || [];
  }

  // Tile an image horizontally across the screen. bottom = screen y of its lower edge.
  // fillBelow: carry on below the image in the colour of its bottom edge (so there's no line where it ends)
  function strip(ctx, img, s, par, camX, bottom, alpha, fillBelow) {
    if (alpha <= 0.004) return;
    const w = img.width * s, h = img.height * s;
    const off = -(((camX * par) % w) + w) % w;
    ctx.globalAlpha = Math.min(1, alpha);
    for (let x = off; x < ctx.canvas.width; x += w) ctx.drawImage(img, Math.floor(x), Math.round(bottom - h), w, h);
    if (fillBelow) { ctx.fillStyle = bottomColor(img); ctx.fillRect(0, Math.round(bottom), ctx.canvas.width, ctx.canvas.height); }
    ctx.globalAlpha = 1;
  }
  // the average colour of an image's bottom two rows (worked out once)
  function bottomColor(img) {
    if (img._bottomCol) return img._bottomCol;
    let col = "#000";
    try {
      const c = document.createElement("canvas"); c.width = img.width; c.height = 2;
      const g = c.getContext("2d"); g.drawImage(img, 0, 2 - img.height);
      const d = g.getImageData(0, 0, img.width, 2).data;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      if (n) col = "rgb(" + Math.round(r / n) + "," + Math.round(gg / n) + "," + Math.round(b / n) + ")";
    } catch (e) { /* tainted image: plain black */ }
    return (img._bottomCol = col);
  }

  // st: { world, cam, zoom, hours, day (0..1 daylight), time, days }
  function draw(ctx, st) {
    if (!art) return;
    const cv = ctx.canvas, W = cv.width, H = cv.height, z = st.zoom, world = st.world;
    const s = Math.max(1, Math.ceil(H / 256));                      // pixel size of background art
    const camX = st.cam.x * z;
    const viewMid = st.cam.y + H / z / 2;
    const tx = Math.max(0, Math.min(world.W - 1, Math.floor((st.cam.x + W / z / 2) / TS)));
    const bw = [0, 1, 2, 3].map((b) => world.biomeW ? world.biomeW[tx * 4 + b] : (b === 0 ? 1 : 0));
    const night = 1 - st.day, dusk = st.day > 0 && st.day < 1 ? Math.sin(st.day * Math.PI) : 0;

    // ---------------- 1-3: sky + parallax, only if any sky can be on screen
    let maxSurf = 0; for (let x = Math.max(0, tx - 120); x <= Math.min(world.W - 1, tx + 120); x += 4) maxSurf = Math.max(maxSurf, world.surface[x]);
    const skyOnScreen = ((maxSurf + 3) * TS - st.cam.y) * z > 0;
    if (skyOnScreen) {
      let top = [0, 0, 0], bot = [0, 0, 0];
      BIOME_KEYS.forEach((k, b) => { for (let i = 0; i < 3; i++) { top[i] += SKY[k][0][i] * bw[b]; bot[i] += SKY[k][1][i] * bw[b]; } });
      top = mixC(mixC(top, NIGHT[0], night), DUSK[0], dusk * 0.85);
      bot = mixC(mixC(bot, NIGHT[1], night), DUSK[1], dusk * 0.85);
      const horizon = (world.horizon + 2) * TS;
      const bottom = Math.round(H / 2 + (horizon - viewMid) * z * 0.5 + 256 * s * 0.08);
      const gr = ctx.createLinearGradient(0, Math.min(0, bottom - 256 * s), 0, bottom);
      gr.addColorStop(0, css(top)); gr.addColorStop(1, css(bot));
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);

      // stars: twinkling pixels, only at night
      if (night > 0.02) {
        const sz = Math.max(1, Math.round(s * 0.5));
        for (let i = 0; i < 150; i++) {
          const h1 = hash(i, 1), h2 = hash(i, 2), h3 = hash(i, 3);
          const x = ((h1 * W * 1.6 - camX * 0.02) % W + W) % W;
          const y = h2 * Math.max(60, bottom - 60 * s);
          const a = night * (0.45 + 0.55 * Math.abs(Math.sin(st.time * (0.6 + h3 * 2.4) + i)));
          ctx.fillStyle = "rgba(255,255,255," + a.toFixed(3) + ")";
          if (h3 > 0.9) { ctx.fillRect(x - sz, y, sz * 3, sz); ctx.fillRect(x, y - sz, sz, sz * 3); }
          else ctx.fillRect(x, y, sz, sz);
        }
      }
      // sun and moon on their arcs (moon phase changes every night)
      const h24 = st.hours;
      const arc = (start, len) => { const t = ((h24 - start + 24) % 24) / len; return t >= 0 && t <= 1 ? t : null; };
      const disc = (img, t, scale, glow) => {
        const dx = W * (0.1 + 0.8 * t), dy = Math.max(30, bottom - 256 * s * 0.55) * (1.15 - Math.sin(t * Math.PI) * 0.85);
        const size = img.width * scale;
        if (glow) {
          const g2 = ctx.createRadialGradient(dx, dy, 0, dx, dy, size * 1.6);
          g2.addColorStop(0, glow); g2.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g2; ctx.fillRect(dx - size * 1.6, dy - size * 1.6, size * 3.2, size * 3.2);
        }
        ctx.drawImage(img, Math.round(dx - size / 2), Math.round(dy - size / 2), size, size);
      };
      const tSun = arc(5, 15), tMoon = arc(19, 11);
      if (tSun !== null) disc(art.sun, tSun, Math.max(2, Math.round(s * 0.9)), "rgba(255,240,170,0.35)");
      if (tMoon !== null) disc(art.moons[((st.days | 0) + 4) % 8], tMoon, Math.max(2, Math.round(s * 0.8)), "rgba(200,210,255," + (0.22 * night).toFixed(3) + ")");

      // aurora over the snow biome at night
      const aur = bw[2] * night;
      if (aur > 0.03) {
        const step = 3 * s;
        for (let x = 0; x < W; x += step) {
          for (let band = 0; band < 2; band++) {
            const y = bottom * 0.18 + band * 26 * s + Math.sin((x + camX * 0.03) * 0.004 + st.time * 0.3 + band * 2) * 22 * s;
            const a = aur * (0.18 + 0.12 * Math.sin(x * 0.01 + st.time * 0.8 + band));
            ctx.fillStyle = band ? "rgba(130,150,255," + (a * 0.8).toFixed(3) + ")" : "rgba(90,255,170," + a.toFixed(3) + ")";
            ctx.fillRect(x, y, step, 20 * s);
          }
        }
      }
      // clouds drift slowly (fewer over the desert)
      const cloudA = 0.85 * (1 - 0.65 * bw[1]);
      const cy = Math.max(10, bottom - 256 * s * 0.62);
      const drift = st.time * 6 * s;
      strip(ctx, art.clouds.day, s, 0.035, camX + drift / 0.035, cy + art.clouds.day.height * s, cloudA);
      if (dusk > 0.02) strip(ctx, art.clouds.dusk, s, 0.035, camX + drift / 0.035, cy + art.clouds.day.height * s, cloudA * dusk);
      if (night > 0.02) strip(ctx, art.clouds.night, s, 0.035, camX + drift / 0.035, cy + art.clouds.day.height * s, cloudA * night);

      // ground colour below the layers (the nearest layer covers it with its own bottom colour)
      let gcol = [0, 0, 0];
      BIOME_KEYS.forEach((k, b) => { const c = hx(Biomes.LIST[b].ground); for (let i = 0; i < 3; i++) gcol[i] += c[i] * bw[b]; });
      gcol = mixC(gcol, [10, 14, 34], night * 0.7);
      ctx.fillStyle = css(gcol); ctx.fillRect(0, bottom - 2, W, H);
      // parallax layers, far to near, each biome faded in by its weight
      const order = [0, 1, 2, 3].filter((b) => bw[b] > 0.01).sort((a, b) => bw[b] - bw[a]);
      for (let depth = 0; depth < 3; depth++) {
        order.forEach((b, n) => {
          const layers = art.biomes[BIOME_KEYS[b]];
          // biomes with 2 layers use them for depth 0 and 2
          const L = layers.length === 3 ? layers[depth] : (depth === 0 ? layers[0] : depth === 2 ? layers[1] : null);
          if (!L) return;
          const [v, par, lift] = L;
          const a = n === 0 ? 1 : bw[b] / (bw[b] + bw[order[0]]) * 2;
          const yb = bottom - lift * s * 0.5;
          const near = depth === 2;
          if (night < 0.99) strip(ctx, v.day, s, par, camX, yb, Math.min(1, a), near);
          if (dusk > 0.02) strip(ctx, v.dusk, s, par, camX, yb, Math.min(1, a) * dusk, near);
          if (night > 0.01) strip(ctx, v.night, s, par, camX, yb, Math.min(1, a) * night, near);
          if (b === 3 && depth === 0) {                 // jungle waterfalls shimmer
            const img = v.day, w = img.width * s, off = -(((camX * par) % w) + w) % w;
            ctx.fillStyle = "rgba(255,255,255," + (0.5 * Math.min(1, a) * (1 - night * 0.7)).toFixed(3) + ")";
            for (let x0 = off; x0 < W; x0 += w) for (const [fx, ft, fb] of art.jungleFalls) {
              for (let yy = ft + ((st.time * 30) % 6); yy < fb; yy += 6) ctx.fillRect(Math.floor(x0 + fx * s), Math.round(yb - img.height * s + yy * s), s, s * 2);
            }
          }
        });
      }
    } else {
      ctx.fillStyle = "#120e0b"; ctx.fillRect(0, 0, W, H);
    }

    // ---------------- 4: the Underworld backdrop (world-anchored, fades in as you go down)
    const hellLine = Math.round((world.hellCeilMin * TS - st.cam.y) * z) - 2 * z;
    if (hellLine < H) {
      const y0 = Math.max(0, hellLine);
      const worldBottom = (world.H * TS - st.cam.y) * z;
      const gr = ctx.createLinearGradient(0, hellLine, 0, worldBottom);
      gr.addColorStop(0, "#1c0504"); gr.addColorStop(0.45, "#5a1206"); gr.addColorStop(0.8, "#c2380e"); gr.addColorStop(1, "#ff8a2a");
      ctx.fillStyle = gr; ctx.fillRect(0, y0, W, H - y0);
      const fade = smooth((viewMid / TS - (world.hellTop - 55)) / 45);
      if (fade > 0.01) {
        ctx.save();
        ctx.beginPath(); ctx.rect(0, y0, W, H - y0); ctx.clip();
        let floorAvg = 0; for (let x = 0; x < world.W; x += 16) floorAvg += world.hellFloor[x]; floorAvg /= Math.ceil(world.W / 16);
        const floorY = H / 2 + (floorAvg * TS - viewMid) * z * 0.6;
        strip(ctx, art.hellFar, s, 0.06, camX, floorY + 10 * s, fade);
        // flowing lavafalls on the far layer
        if (art.hellFar.falls) {
          const img = art.hellFar, w = img.width * s, off = -(((camX * 0.06) % w) + w) % w;
          ctx.fillStyle = "rgba(255,240,170," + (0.7 * fade).toFixed(3) + ")";
          for (let x0 = off; x0 < W; x0 += w) for (const [fx, ft, fb] of img.falls) {
            for (let yy = ft + ((st.time * 40) % 7); yy < fb; yy += 7) ctx.fillRect(Math.floor(x0 + (fx + 1) * s), Math.round(floorY + 10 * s - img.height * s + yy * s), s, s * 2);
          }
        }
        strip(ctx, art.hellCeil, s, 0.1, camX, hellLine + art.hellCeil.height * s, fade);
        strip(ctx, art.hellNear, s, 0.18, camX, floorY + 40 * s, fade);
        // rising embers
        for (let i = 0; i < 80; i++) {
          const h1 = hash(i, 51), h2 = hash(i, 52), h3 = hash(i, 53);
          const range = H - y0 + 40;
          const ey = H + 20 - ((st.time * (18 + h2 * 40) * s * 0.4 + h3 * range) % range);
          const ex = ((h1 * W * 1.3 - camX * 0.15 + Math.sin(st.time * 0.9 + i) * 10 * s) % W + W) % W;
          ctx.fillStyle = i % 3 ? "rgba(255,176,64," + (0.8 * fade).toFixed(3) + ")" : "rgba(255,106,30," + (0.9 * fade).toFixed(3) + ")";
          const es = Math.max(1, Math.round(s * (h3 > 0.8 ? 0.8 : 0.5)));
          ctx.fillRect(Math.round(ex), Math.round(ey), es, es);
        }
        ctx.restore();
      }
    }
  }

  window.Backdrop = { init, draw };
})();
