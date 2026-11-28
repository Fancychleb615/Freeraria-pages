// Pixel-art sprites drawn in code (16x16 canvases).
// Each one can be replaced by dropping a PNG with the matching name into ./assets/
// (see OVERRIDES below and the README).
(function () {
  const OUTLINE = "#1b1822";

  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w || 16; c.height = h || 16;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return { c, g };
  }

  // Shape-based sprite: fn(x, y) returns a color for pixel centers, or null.
  // A dark outline is added around the shape afterwards.
  function shape(fn, outline, w, h) {
    w = w || 16; h = h || 16;
    const { c, g } = canvas(w, h);
    const filled = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const col = fn(x + 0.5, y + 0.5, x, y);
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); filled[y * w + x] = 1; }
    }
    if (outline !== false) {
      g.fillStyle = outline || OUTLINE;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (filled[y * w + x]) continue;
        const n = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < h && filled[yy * w + xx];
        if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // distance from point to segment
  function seg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return { d: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t, side: (px - ax) * dy - (py - ay) * dx };
  }

  const PAL = {
    wood: { m: "#c08a52", l: "#e2b27c", d: "#7c5230" },
    iron: { m: "#b4bac4", l: "#eef1f6", d: "#666d79" },
    gold: { m: "#f0bf2e", l: "#fff1a6", d: "#a57510" },
    copper: { m: "#d9733a", l: "#f6b07a", d: "#8a3e1a" },
    silver: { m: "#d8dde6", l: "#ffffff", d: "#8a93a3" },
    mythril: { m: "#3fd0b0", l: "#b6fff0", d: "#187a66" },
    molten: { m: "#e0482a", l: "#ffb04a", d: "#7a1a10" }
  };
  const HANDLE = { m: "#8a5a2b", d: "#563517" };

  function handle(x, y, x1, y1) {
    const s = seg(x, y, 1.2, 14.8, x1, y1);
    if (s.d <= 0.85) return s.side > 0 ? HANDLE.d : HANDLE.m;
    return null;
  }

  // Tools: handle bottom-left, head top-right (same pose as wood picaxe.png)
  function pickaxe(p) {
    return shape((x, y) => {
      const ox = 2.5, oy = 13.5, R = 11.6;
      const ang = Math.atan2(y - oy, x - ox) * 180 / Math.PI; // -90 = up, 0 = right
      const r = Math.hypot(x - ox, y - oy);
      if (ang > -88 && ang < -2) {
        const k = 1 - Math.pow((ang + 45) / 43, 2);
        const half = 0.55 + 1.15 * k;
        if (Math.abs(r - R) <= half) return r > R + half * 0.3 ? p.l : (r < R - half * 0.3 ? p.d : p.m);
      }
      return handle(x, y, 9.8, 6.2);
    });
  }

  function hammer(p) {
    return shape((x, y) => {
      const cx = 10.6, cy = 5.4;
      const u = ((x - cx) + (y - cy)) / Math.SQRT2;   // along the head
      const v = ((x - cx) - (y - cy)) / Math.SQRT2;   // along the handle
      if (Math.abs(u) <= 4.3 && Math.abs(v) <= 2.2) return v < -0.9 ? p.d : (v > 1.0 ? p.l : p.m);
      return handle(x, y, 9.5, 6.5);
    });
  }

  function sword(p) {
    return shape((x, y) => {
      const b = seg(x, y, 5.0, 11.0, 14.2, 1.8);
      if (b.d <= 1.25 - b.t * 0.55) return b.side > 0.3 ? p.d : (b.side < -0.3 ? p.l : p.m);
      if (seg(x, y, 2.6, 8.8, 7.2, 13.4).d <= 0.75) return p === PAL.wood ? "#6b4423" : p.d;
      if (seg(x, y, 1.0, 15.0, 4.0, 12.0).d <= 0.7) return HANDLE.d;
      return null;
    });
  }

  function knife() {
    const p = PAL.iron;
    return shape((x, y) => {
      const b = seg(x, y, 7.0, 9.0, 13.6, 2.4);
      if (b.d <= 1.0 - b.t * 0.5) return b.side > 0.2 ? p.d : p.l;
      if (seg(x, y, 5.6, 7.6, 8.4, 10.4).d <= 0.6) return "#444a55";
      if (seg(x, y, 2.5, 13.5, 6.5, 9.5).d <= 0.75) return "#7a2f2f";
      return null;
    });
  }

  function glowstick() {
    return shape((x, y) => {
      const s = seg(x, y, 4, 12, 12, 4);
      if (s.d <= 1.4) {
        if (s.t < 0.12 || s.t > 0.88) return "#5c6470";
        return s.side > 0.4 ? "#3fbf4a" : (s.side < -0.4 ? "#c8ffb0" : "#7bff6a");
      }
      return null;
    }, "#1d3a20");
  }

  function helmet(p) {
    return shape((x, y) => {
      const inDome = ((x - 8) ** 2) / 36 + ((y - 9) ** 2) / 36 <= 1 && y <= 10;
      const rim = y > 10 && y <= 12.5 && x >= 2 && x <= 14;
      if (!inDome && !rim) return null;
      if (y > 8.5 && y < 10.5 && x > 4 && x < 12) return "#20222a"; // visor slit
      if (rim) return p.d;
      return (x + y < 13) ? p.l : p.m;
    });
  }

  function chestplate(p) {
    return shape((x, y) => {
      const body = x >= 4 && x <= 12 && y >= 4 && y <= 14;
      const shoulders = x >= 1.5 && x <= 14.5 && y >= 3 && y <= 6.5;
      if (!body && !shoulders) return null;
      if (((x - 8) ** 2) / 6 + ((y - 3) ** 2) / 4 <= 1) return null; // neck
      if (shoulders && (x < 4 || x > 12)) return p.d;
      if (Math.abs(x - 8) < 0.7) return p.l;
      return y > 11 ? p.d : p.m;
    });
  }

  function leggings(p) {
    return shape((x, y) => {
      if (y >= 2 && y <= 4.5 && x >= 3 && x <= 13) return p.d; // belt
      if (y > 4.5 && y <= 14.5 && ((x >= 3 && x <= 7.3) || (x >= 8.7 && x <= 13))) {
        return (x < 4.5 || (x > 8.7 && x < 10)) ? p.l : p.m;
      }
      return null;
    });
  }

  function bar(p) {
    return shape((x, y) => {
      const ingot = (ox, oy) => {
        if (y >= oy && y <= oy + 2 && x >= ox + 1 && x <= ox + 9) return p.l;     // top face
        if (y > oy + 2 && y <= oy + 5 && x >= ox && x <= ox + 10) return x > ox + 9 ? p.d : p.m;
        return null;
      };
      return ingot(4, 3) || ingot(1, 8) || ingot(6, 8);
    });
  }

  function potion() {
    return shape((x, y) => {
      if (y >= 1 && y <= 2.5 && x >= 6 && x <= 10) return "#8a5a2b";          // cork
      if (y > 2.5 && y <= 6 && x >= 6.5 && x <= 9.5) return "#cfe8f0";        // neck glass
      const r = Math.hypot(x - 8, y - 10.5);
      if (r <= 4.7) {
        if (Math.hypot(x - 6.3, y - 8.8) < 1.2) return "#ffffff";
        return y < 8.5 ? "#cfe8f0" : (r > 3.6 ? "#a3202a" : "#e23a44");
      }
      return null;
    });
  }

  function bomb() {
    return shape((x, y) => {
      if (Math.hypot(x - 13, y - 1.8) < 1.3) return Math.hypot(x - 13, y - 1.8) < 0.7 ? "#fff6a0" : "#ff9d2e"; // spark
      if (seg(x, y, 10.5, 5.5, 12.5, 2.5).d < 0.6) return "#8a5a2b";          // fuse
      const r = Math.hypot(x - 7.5, y - 10);
      if (r <= 5.2) return Math.hypot(x - 5.8, y - 8.2) < 1.4 ? "#7c8494" : (r > 4 ? "#24262e" : "#3a3e48");
      if (x >= 8.5 && x <= 11.5 && y >= 4 && y <= 5.5) return "#555b66";      // cap
      return null;
    });
  }

  function lantern() {
    return shape((x, y) => {
      if (Math.abs(Math.hypot(x - 8, y - 2) - 1.4) < 0.5) return "#555b66";    // ring
      if (y >= 3.5 && y <= 5 && x >= 4.5 && x <= 11.5) return "#6c7380";      // cap
      if (y > 5 && y <= 11.5 && x >= 4.5 && x <= 11.5) {
        if (x < 5.5 || x > 10.5) return "#555b66";                              // frame
        return Math.hypot(x - 8, y - 8.3) < 1.6 ? "#fffbe0" : "#ffd25a";        // glow
      }
      if (y > 11.5 && y <= 13.5 && x >= 3.5 && x <= 12.5) return "#6c7380";    // base
      return null;
    });
  }

  function torch() {
    return shape((x, y) => {
      if (x >= 7 && x <= 9 && y >= 7 && y <= 15) return x < 8 ? "#8a5a2b" : "#5e3a1a";
      const e = ((x - 8) ** 2) / 5.5 + ((y - 4.6) ** 2) / 12;
      if (e <= 1) return e < 0.2 ? "#ffffff" : (e < 0.55 ? "#ffe25a" : "#ff8a1e");
      return null;
    }, "#2a1608");
  }

  function mushroom() {
    return shape((x, y) => {
      if (y <= 9.5 && ((x - 8) ** 2) / 36 + ((y - 9.5) ** 2) / 22 <= 1) {
        if ([[5, 6.5], [10, 5.5], [8.5, 8.5]].some(([dx, dy]) => Math.hypot(x - dx, y - dy) < 1.1)) return "#fff2e0";
        return y < 6 ? "#ef5b4f" : "#c9362c";
      }
      if (y > 9.5 && y <= 15 && x >= 6 && x <= 10) return x < 7.5 ? "#fff2dc" : "#e3cfae";
      return null;
    });
  }

  function workbench() {
    return shape((x, y) => {
      if (y >= 5.5 && y <= 8 && x >= 0.5 && x <= 15.5) return y < 6.5 ? "#e2b27c" : "#b07a44";
      if (y > 8 && y <= 15.5 && ((x >= 1.5 && x <= 3.5) || (x >= 12.5 && x <= 14.5))) return "#7c5230";
      if (y >= 11.5 && y <= 12.5 && x > 3.5 && x < 12.5) return "#6b4423";
      if (y >= 3 && y < 5.5 && x >= 9 && x <= 13) return y < 4 ? "#c4c9d2" : "#8a909b"; // tool on top
      return null;
    });
  }

  function furnace() {
    return shape((x, y) => {
      if (x >= 10 && x <= 12.5 && y >= 0.5 && y < 4) return "#5f5f66";       // chimney
      if (x >= 1.5 && x <= 14.5 && y >= 3.5 && y <= 15.5) {
        const arch = x >= 5 && x <= 11 && y >= 9 && (y >= 11 || Math.hypot(x - 8, y - 11) < 3.1);
        if (arch) return y > 13 ? "#fff07a" : (y > 11.5 ? "#ffb02e" : "#e2531f");
        const brick = ((Math.floor(y) % 4 === 0) || ((Math.floor(x) + (Math.floor(y / 4) % 2) * 3) % 6 === 0));
        return brick ? "#5f5f66" : "#8d8d96";
      }
      return null;
    });
  }

  function anvil() {
    return shape((x, y) => {
      if (y >= 4 && y <= 6.5 && x >= 2.5 && x <= 14) return y < 5 ? "#8a909b" : "#555b66";
      if (y >= 4 && y <= 5.5 && x >= 0.5 && x < 2.5) return "#555b66";        // horn
      if (y > 6.5 && y <= 10.5 && x >= 6 && x <= 10) return "#454a54";
      if (y > 10.5 && y <= 13.5 && x >= 3.5 && x <= 12.5) return y < 11.5 ? "#666d79" : "#3a3e48";
      return null;
    });
  }

  function cloudCharm() {
    return shape((x, y) => {
      if (seg(x, y, 8, 1, 8, 4).d < 0.5) return "#c8a46a";                    // string
      const c = Math.hypot(x - 5, y - 10) < 3.2 || Math.hypot(x - 9, y - 8.5) < 3.8 || Math.hypot(x - 12, y - 11) < 2.6 ||
                (y > 10 && y < 13.5 && x > 3 && x < 13);
      if (c) return y > 11.5 ? "#b9d4f2" : (Math.hypot(x - 8, y - 7) < 1.5 ? "#ffffff" : "#eaf4ff");
      return null;
    }, "#4a6a94");
  }

  function swiftBoots() {
    return shape((x, y) => {
      if (y >= 2 && y <= 10.5 && x >= 6 && x <= 10) return x < 7.5 ? "#e05a3a" : "#b03a24";
      if (y > 10.5 && y <= 13.5 && x >= 6 && x <= 14) return "#b03a24";
      if (y > 13.5 && y <= 14.5 && x >= 5.5 && x <= 14.5) return "#3a2a20";
      if ([5, 7.5, 10].some((ly) => Math.abs(y - ly) < 0.5) && x >= 1 && x <= 4.5) return "#ffffff"; // speed lines
      if (y >= 2 && y <= 3.5 && x >= 6 && x <= 10) return "#f0c84a";
      return null;
    });
  }

  // ---- chests, beams, materials, new accessories ----
  function chest(open) {
    return shape((x, y) => {
      if (x < 1 || x > 15 || y < (open ? 7 : 5) || y > 15) {
        if (open && y >= 2 && y < 6 && x >= 1 && x <= 15) return y < 3 ? "#8a5a2b" : "#6b4423"; // raised lid
        return null;
      }
      if (open && y >= 7 && y <= 8.5 && x > 2.5 && x < 13.5) return "#f2c230";                // gold inside
      if (Math.abs(x - 8) < 1.5 && y >= 8 && y <= 11) return "#f0c84a";                         // latch
      if (y < 7.5 && !open) return y < 6 ? "#c99058" : "#8a5a2b";                               // lid
      if (x < 2.5 || x > 13.5) return "#6c7380";                                                // iron bands
      return (Math.floor(y) % 4 === 0) ? "#7c5230" : "#b07a44";
    });
  }
  function beam() {
    const { c, g } = canvas();
    g.fillStyle = "#8a5a2b"; g.fillRect(5, 0, 6, 16);
    g.fillStyle = "#b07a44"; g.fillRect(6, 0, 2, 16);
    g.fillStyle = "#563517"; g.fillRect(10, 0, 1, 16); g.fillRect(5, 0, 1, 16);
    g.fillStyle = "#6e4624"; [[7, 3], [8, 9], [7, 13]].forEach(([x, y]) => g.fillRect(x, y, 2, 1));
    return c;
  }
  function meat() {
    return shape((x, y) => {
      if (seg(x, y, 3, 13, 6, 10).d < 1.1) return "#f2ead8";                                   // bone end
      if (Math.hypot(x - 2.5, y - 13.5) < 1.6) return "#f2ead8";
      const e = ((x - 9.5) ** 2) / 22 + ((y - 7) ** 2) / 14;
      if (e <= 1) return e < 0.3 ? "#ff8a80" : (x + y < 15 ? "#e0584e" : "#b23a32");
      return null;
    });
  }
  function feather() {
    return shape((x, y) => {
      const s2 = seg(x, y, 3, 14, 13, 2);
      if (s2.d < 0.5) return "#d8d2c0";
      if (s2.d < 2.6 - s2.t * 1.2 && s2.t > 0.15) return s2.side > 0 ? "#e9f1ff" : "#bcd0f0";
      return null;
    }, "#4a5a7a");
  }
  function wool() {
    return shape((x, y) => {
      const c = [[5, 9, 3.4], [10, 8, 3.8], [8, 12, 3.2], [12, 12, 2.6], [4, 13, 2.2]];
      for (const [cx, cy, r] of c) if (Math.hypot(x - cx, y - cy) < r) return Math.hypot(x - cx + 1, y - cy + 1) < r * 0.5 ? "#ffffff" : "#e6e1d6";
      return null;
    }, "#7a7468");
  }
  function gel() {
    return shape((x, y) => {
      if (y < 6) return null;
      const e = ((x - 8) ** 2) / 36 + ((y - 12) ** 2) / 30;
      if (e <= 1 && y <= 15) return Math.hypot(x - 6, y - 9.5) < 1.3 ? "#e8f8ff" : (e > 0.6 ? "#2a7fd0" : "#4aa8ff");
      return null;
    }, "#173e66");
  }
  function lens() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 8);
      if (r < 6) return r < 2 ? "#1a1a2a" : (Math.hypot(x - 6, y - 6) < 1.4 ? "#ffffff" : (r < 3.4 ? "#c0303a" : "#f2f2ee"));
      return null;
    });
  }
  function bone() {
    return shape((x, y) => {
      if (seg(x, y, 4, 12, 12, 4).d < 1.1) return "#efe8d6";
      for (const [cx, cy] of [[3, 11], [5, 13.5], [11, 2.5], [13.5, 5]]) if (Math.hypot(x - cx, y - cy) < 1.7) return "#efe8d6";
      return null;
    }, "#6e6656");
  }
  function springBoots() {
    return shape((x, y) => {
      if (y >= 2 && y <= 9.5 && x >= 6 && x <= 10) return x < 7.5 ? "#5ccf5c" : "#2f9e3a";
      if (y > 9.5 && y <= 12 && x >= 6 && x <= 14) return "#2f9e3a";
      if (y > 12 && y <= 15 && x >= 7 && x <= 13) return (Math.floor(y) % 2) ? "#c4c9d2" : "#6c7380";      // spring
      return null;
    });
  }
  function regenBand() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 10);
      if (r > 3 && r < 5.4) return y < 9 ? "#f0c84a" : "#c2932a";
      const hx = (x - 8) / 2.6, hy = -(y - 4.2) / 2.6;                                              // heart gem
      if (Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * hy * hy * hy < 0) return "#ff4a5a";
      return null;
    });
  }
  function minerCharm() {
    return shape((x, y) => {
      if (y >= 7 && y <= 13 && ((x - 8) ** 2) / 34 + ((y - 13) ** 2) / 40 <= 1) return x < 6 ? "#f6d84a" : "#e0b020"; // helmet
      if (y > 12.5 && y <= 14 && x >= 1 && x <= 15) return "#b08010";                               // brim
      if (Math.hypot(x - 8, y - 6) < 2.4) return Math.hypot(x - 8, y - 6) < 1.2 ? "#ffffff" : "#fff2a0"; // lamp
      return null;
    });
  }
  function shieldCharm() {
    return shape((x, y) => {
      const inside = y >= 2 && y <= 14 && Math.abs(x - 8) <= 6 - Math.max(0, y - 8) * 0.75;
      if (!inside) return null;
      if (Math.abs(x - 8) < 1 || Math.abs(y - 7) < 0.8) return "#f0c84a";                           // cross
      return x < 8 ? "#4a7ad8" : "#2f55a8";
    });
  }

  // ---- mobs (facing right) ----
  function bunny() {
    return shape((x, y) => {
      if (x >= 9 && x <= 10.5 && y >= 1 && y <= 6) return "#e9e3d8";                                  // ears
      if (x >= 11 && x <= 12.5 && y >= 2 && y <= 6) return "#d8cfc0";
      const body = ((x - 7) ** 2) / 22 + ((y - 11) ** 2) / 12 <= 1;
      const head = Math.hypot(x - 11, y - 8) < 2.8;
      if (head && Math.hypot(x - 12, y - 7.5) < 0.6) return "#1a1a2a";                               // eye
      if (body || head) return y > 12 ? "#cfc6b6" : "#f2ede4";
      if (Math.hypot(x - 2, y - 10) < 1.6) return "#ffffff";                                           // tail
      return null;
    }, "#5a5248");
  }
  function bird() {
    return shape((x, y) => {
      if (x >= 12.5 && x <= 14.5 && y >= 6.5 && y <= 8) return "#f0a020";                             // beak
      const body = ((x - 7.5) ** 2) / 20 + ((y - 9.5) ** 2) / 9 <= 1;
      const head = Math.hypot(x - 11, y - 7) < 2.3;
      if (head && Math.hypot(x - 11.6, y - 6.5) < 0.6) return "#111";
      if (seg(x, y, 1, 7, 4, 9.5).d < 1) return "#2c4f9a";                                             // tail
      if (body && y < 9 && x < 9) return "#2c4f9a";                                                    // wing
      if (body || head) return y > 10.5 ? "#e8d8b0" : "#4a7ad8";
      if ((Math.abs(x - 7) < 0.5 || Math.abs(x - 9) < 0.5) && y > 12 && y < 14.5) return "#f0a020";  // legs
      return null;
    }, "#1e2a44");
  }
  function sheep() {
    return shape((x, y) => {
      if ((Math.abs(x - 6) < 1 || Math.abs(x - 10) < 1 || Math.abs(x - 15) < 1 || Math.abs(x - 18) < 1) && y > 11.5 && y < 15.5) return "#3a3430"; // legs
      const head = ((x - 20.5) ** 2) / 7 + ((y - 7) ** 2) / 9 <= 1;
      if (head) return Math.hypot(x - 21.5, y - 6) < 0.7 ? "#111" : "#3a3430";
      const fluff = [[6, 7, 3.6], [10, 5.6, 3.8], [14, 6, 3.8], [17, 7.5, 3.2], [8, 10, 3.4], [13, 10.4, 3.6], [17, 10, 2.8]];
      for (const [cx, cy, r] of fluff) if (Math.hypot(x - cx, y - cy) < r) return y > 10.5 ? "#dcd6ca" : "#f6f2ea";
      return null;
    }, "#6a6258", 24, 16);
  }
  function slime() {
    return shape((x, y) => {
      if (y < 4) return null;
      const e = ((x - 8) ** 2) / 49 + ((y - 13) ** 2) / 81;
      if (e <= 1 && y <= 15.5) {
        if (Math.hypot(x - 5.5, y - 7.5) < 1.3) return "#e8fff0";
        if ((Math.hypot(x - 6, y - 11) < 0.8) || (Math.hypot(x - 10.5, y - 11) < 0.8)) return "#0d2a12";
        return e > 0.65 ? "#2f9e3a" : "#5ccf5c";
      }
      return null;
    }, "#123d18");
  }
  function eye() {
    return shape((x, y) => {
      // veins trailing left, eyeball looking right
      if (seg(x, y, 1, 6, 6, 8).d < 0.6 || seg(x, y, 1, 11, 6, 9).d < 0.6 || seg(x, y, 0.5, 8.5, 5, 8.5).d < 0.6) return "#a8202a";
      const r = Math.hypot(x - 9.5, y - 8.5);
      if (r < 5.5) {
        if (Math.hypot(x - 12, y - 8.5) < 1.4) return "#111";
        if (Math.hypot(x - 12, y - 8.5) < 2.8) return "#3a6ad8";
        if ((x + y) % 5 < 0.6 && r > 3.5) return "#d0404a";
        return Math.hypot(x - 8, y - 6.5) < 1.2 ? "#ffffff" : "#f2ece4";
      }
      return null;
    }, "#4a1418");
  }

  // ---- Tiles drawn edge to edge (no outline) ----
  function plank() {
    const { c, g } = canvas();
    g.fillStyle = "#b07a44"; g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#c99058";
    for (let r = 0; r < 4; r++) g.fillRect(0, r * 4, 16, 1);
    g.fillStyle = "#6e4624";
    for (let r = 0; r < 4; r++) {
      g.fillRect(0, r * 4 + 3, 16, 1);
      g.fillRect((r % 2) ? 10 : 4, r * 4, 1, 3);
    }
    g.fillStyle = "#9a6638";
    [[2, 1], [7, 2], [13, 1], [5, 5], [12, 6], [1, 9], [8, 10], [14, 9], [3, 13], [11, 14]].forEach(([x, y]) => g.fillRect(x, y, 2, 1));
    return c;
  }

  function stoneBrick() {
    const { c, g } = canvas();
    g.fillStyle = "#8d8d96"; g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#a9a9b3";
    [[0, 0, 7, 1], [8, 0, 8, 1], [0, 8, 3, 1], [4, 8, 7, 1], [12, 8, 4, 1]].forEach((r) => g.fillRect(...r));
    g.fillStyle = "#55555e";
    g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1);
    g.fillRect(7, 0, 1, 7); g.fillRect(15, 0, 1, 7);
    g.fillRect(3, 8, 1, 7); g.fillRect(11, 8, 1, 7);
    g.fillStyle = "#7a7a83";
    [[2, 3], [10, 4], [13, 2], [6, 11], [1, 12], [14, 12]].forEach(([x, y]) => g.fillRect(x, y, 1, 1));
    return c;
  }

  function platform() {
    const { c, g } = canvas();
    g.fillStyle = "#c99058"; g.fillRect(0, 0, 16, 1);
    g.fillStyle = "#b07a44"; g.fillRect(0, 1, 16, 3);
    g.fillStyle = "#6e4624"; g.fillRect(0, 4, 16, 1); g.fillRect(7, 0, 1, 4);
    g.fillStyle = "#7c5230"; g.fillRect(2, 5, 2, 2); g.fillRect(12, 5, 2, 2);
    return c;
  }

  function rope() {
    const { c, g } = canvas();
    for (let y = 0; y < 16; y++) {
      const a = Math.sin(y * 0.9) > 0;
      g.fillStyle = a ? "#d8b47a" : "#a8834c"; g.fillRect(6, y, 2, 1);
      g.fillStyle = a ? "#a8834c" : "#d8b47a"; g.fillRect(8, y, 2, 1);
    }
    g.fillStyle = "#6e5430";
    for (let y = 1; y < 16; y += 3) g.fillRect(7, y, 2, 1);
    return c;
  }

  function ore(stoneImg, col, light, dark) {
    const { c, g } = canvas();
    g.drawImage(stoneImg, 0, 0, 16, 16);
    [[2, 2], [10, 1], [6, 6], [12, 8], [2, 11], [8, 12], [13, 13]].forEach(([x, y]) => {
      g.fillStyle = col; g.fillRect(x, y, 2, 2);
      g.fillStyle = light; g.fillRect(x, y, 1, 1);
      g.fillStyle = dark; g.fillRect(x + 1, y + 1, 1, 1);
    });
    return c;
  }

  // Background walls: same art as the block, drawn darker.
  function darken(src, amount) {
    const { c, g } = canvas(16, 16);
    g.drawImage(src, 0, 0, 16, 16);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(0,0,0," + amount + ")";
    g.fillRect(0, 0, 16, 16);
    return c;
  }

  // ================= World & Hell update sprites =================
  const hp = (x, y, s) => { let h = Math.imul(x * 374761393 + y * 668265263 + (s || 0) * 2246822519, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
  const tex = (fn) => shape((x, y, ix, iy) => fn(ix, iy), false);

  // ---- weapons ----
  function greatsword() {
    const p = PAL.molten;
    return shape((x, y) => {
      const b = seg(x, y, 4.0, 12.0, 14.6, 1.4);
      if (b.d <= 1.7 - b.t * 0.6) return b.side > 0.4 ? p.d : (b.side < -0.4 ? "#ffe07a" : (b.t > 0.5 && hp(x | 0, y | 0) > 0.6 ? "#ffd04a" : p.m));
      if (seg(x, y, 1.6, 9.0, 7.0, 14.4).d <= 0.9) return "#2a1a1a";
      if (seg(x, y, 0.8, 15.2, 3.4, 12.6).d <= 0.8) return HANDLE.d;
      return null;
    }, "#3a0a06");
  }
  function spear(p) {
    return shape((x, y) => {
      const head = seg(x, y, 10.5, 5.5, 15, 1);
      if (head.d <= 1.6 * (1 - head.t) + 0.2) return head.side > 0 ? p.d : p.l;
      if (seg(x, y, 9.3, 4.6, 11.4, 6.7).d <= 0.7) return p.d;                   // collar
      if (seg(x, y, 1, 15, 10, 6).d <= 0.6) return HANDLE.m;
      return null;
    });
  }
  function bow(string, wood) {
    return shape((x, y) => {
      const r = Math.hypot(x - 1, y - 15);
      if (Math.abs(r - 12.4) < 1.0 && x > 1 && y < 15) return r > 12.4 ? wood.l : wood.m;
      if (Math.abs(r - 12.4) < 1.6 && Math.abs(x - y) < 2.2 && x > 6 && x < 10) return wood.d;        // grip
      if (seg(x, y, 1.8, 2.6, 13.4, 14.2).d < 0.42) return string;
      return null;
    });
  }
  function arrow(fire) {
    return shape((x, y) => {
      if (fire && Math.hypot(x - 12.5, y - 3.5) < 2.6) return Math.hypot(x - 12.5, y - 3.5) < 1.2 ? "#fff6a0" : "#ff8a1e";
      const tip = seg(x, y, 11, 5, 14, 2);
      if (tip.d < 1.1 * (1 - tip.t) + 0.2) return "#9aa0aa";
      if (seg(x, y, 3, 13, 11, 5).d < 0.5) return "#b07a44";
      if (seg(x, y, 2, 12, 4, 14).d < 1.3 && seg(x, y, 2, 12, 4, 14).side > -3) return fire ? "#ff5a2a" : "#e8e8f0"; // fletching
      return null;
    });
  }
  function staff(gem, rod) {
    return shape((x, y) => {
      if (Math.hypot(x - 12, y - 4) < 2.6) return Math.hypot(x - 11.3, y - 3.3) < 0.9 ? "#ffffff" : gem;
      if (Math.abs(Math.hypot(x - 12, y - 4) - 3.2) < 0.55 && y > 4) return rod.l || "#c4c9d2";
      if (seg(x, y, 1.5, 14.5, 10, 6).d < 0.75) return rod.m;
      return null;
    });
  }
  function boomerang(p, fire) {
    return shape((x, y) => {
      const a = seg(x, y, 3, 3, 8.5, 12.5), b = seg(x, y, 8.5, 12.5, 14, 3);
      const d = Math.min(a.d, b.d);
      if (d < 1.6) return fire && d < 0.6 ? "#ffd04a" : (y < 8 ? p.l : p.m);
      return null;
    });
  }
  function chakram(p) {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 8);
      if (r > 3.2 && r < 6.2) {
        const a = Math.atan2(y - 8, x - 8);
        return Math.sin(a * 4) > 0.3 ? p.l : p.m;
      }
      if (r <= 1.2) return p.d;
      return null;
    });
  }

  // ---- blocks ----
  function ash() {
    return tex((x, y) => { const n = hp(x, y, 3); return n < 0.15 ? "#3e3638" : (n > 0.85 ? "#7a7072" : (n > 0.55 ? "#655b5d" : "#5a5052")); });
  }
  function obsidian() {
    return tex((x, y) => {
      if ((x + y * 2) % 11 === 0 || (x * 3 - y) % 13 === 0) return "#6a4a9a";
      const n = hp(x, y, 7); return n < 0.25 ? "#1a1226" : (n > 0.8 ? "#4a3466" : "#2c1f40");
    });
  }
  function hellbrick() {
    return tex((x, y) => {
      if (y % 5 === 4 || (x + (Math.floor(y / 5) % 2) * 4) % 8 === 7) return "#2a0c0c";
      const n = hp(x, y, 9); return y % 5 === 0 ? "#9a3a30" : (n > 0.8 ? "#8a2e26" : (n < 0.2 ? "#4a1616" : "#6a2222"));
    });
  }
  function moss(stoneImg) {
    const { c, g } = canvas();
    g.drawImage(stoneImg, 0, 0, 16, 16);
    for (let x = 0; x < 16; x++) {
      const h = 2 + Math.floor(hp(x, 0, 11) * 4);
      for (let y = 0; y < h; y++) { g.fillStyle = y === h - 1 ? "#2f6a26" : (hp(x, y, 12) > 0.5 ? "#5ca844" : "#4a9a3a"); g.fillRect(x, y, 1, 1); }
      if (hp(x, 5, 13) > 0.78) { g.fillStyle = "#3f8a30"; g.fillRect(x, 6 + Math.floor(hp(x, 6, 2) * 8), 1, 2); }
    }
    return c;
  }
  function crystal() {
    return shape((x, y) => {
      const spikes = [[8, 1, 2.6], [4, 6, 1.8], [12, 5, 2]];
      for (const [sx, sy, w] of spikes) {
        if (y >= sy && y <= 15 && Math.abs(x - sx) <= w * (y - sy + 2) / (16 - sy + 2) + 0.4) return x < sx ? "#e2b8ff" : (x - sx < 0.8 ? "#ffffff" : "#a050e0");
      }
      return null;
    }, "#3a1060");
  }
  function chainTile() {
    const { c, g } = canvas();
    for (let i = 0; i < 4; i++) {
      const y = i * 4;
      g.fillStyle = "#3a3e48";
      if (i % 2 === 0) { g.fillRect(6, y, 4, 1); g.fillRect(6, y + 4, 4, 1); g.fillRect(5, y + 1, 1, 3); g.fillRect(10, y + 1, 1, 3); g.fillStyle = "#b4bac4"; g.fillRect(6, y + 1, 1, 2); g.fillRect(9, y + 1, 1, 1); }
      else { g.fillRect(7, y, 2, 5); g.fillStyle = "#c4c9d2"; g.fillRect(7, y + 1, 1, 3); }
    }
    return c;
  }
  function campfire() {
    return shape((x, y) => {
      if (y > 12 && (seg(x, y, 2, 15, 13, 12.5).d < 1 || seg(x, y, 3, 12.5, 14, 15).d < 1)) return "#7c5230";
      const e = ((x - 8) ** 2) / 14 + ((y - 9) ** 2) / 22;
      if (e <= 1 && y < 13.5) return e < 0.2 ? "#fff6c0" : (e < 0.55 ? "#ffd04a" : "#ff6a1e");
      if (Math.hypot(x - 8, y - 13.5) < 4.8 && y > 13) return "#5a5a62";
      return null;
    }, "#2a1608");
  }
  function brazier() {
    return shape((x, y) => {
      const e = ((x - 8) ** 2) / 12 + ((y - 4.5) ** 2) / 14;
      if (e <= 1) return e < 0.25 ? "#fff6c0" : (e < 0.6 ? "#ffb02e" : "#ff4a1e");
      if (y >= 7 && y <= 9.5 && x >= 2.5 && x <= 13.5) return y < 8 ? "#8a909b" : "#4a4e58";
      if (y > 9.5 && y <= 15 && Math.abs(x - 8) < 1.2) return "#3a3e48";
      if (y > 14 && x >= 4.5 && x <= 11.5) return "#3a3e48";
      return null;
    });
  }
  function hellforge() {
    return shape((x, y) => {
      if (x >= 1.5 && x <= 14.5 && y >= 4.5 && y <= 15.5) {
        const arch = x >= 4.5 && x <= 11.5 && y >= 8.5 && (y >= 11 || Math.hypot(x - 8, y - 11) < 3.6);
        if (arch) return y > 13.5 ? "#fff07a" : (y > 11.5 ? "#ff8a1e" : "#e0281f");
        return ((Math.floor(y) % 4 === 0) || (Math.floor(x) + (Math.floor(y / 4) % 2) * 3) % 6 === 0) ? "#2a0c0c" : "#6a2222";
      }
      if (y >= 1 && y < 4.5 && ((x > 2 && x < 5) || (x > 11 && x < 14))) return "#2c1f40";
      return null;
    });
  }
  function shadowChest(open) {
    return shape((x, y) => {
      if (x < 1 || x > 15 || y < (open ? 7 : 5) || y > 15) {
        if (open && y >= 2 && y < 6 && x >= 1 && x <= 15) return y < 3 ? "#4a3466" : "#2c1f40";
        return null;
      }
      if (open && y >= 7 && y <= 8.5 && x > 2.5 && x < 13.5) return "#ff6a3a";
      if (Math.abs(x - 8) < 1.5 && y >= 8 && y <= 11) return "#c87aff";
      if (y < 7.5 && !open) return y < 6 ? "#5a4280" : "#2c1f40";
      if (x < 2.5 || x > 13.5) return "#8a1a1a";
      return (Math.floor(y) % 4 === 0) ? "#1a1226" : "#3a2a52";
    });
  }
  function lava() {
    return tex((x, y) => {
      const n = hp(x, y, 21), w = Math.sin(x * 0.8 + y * 0.4);
      if (y < 2) return w > 0 ? "#ffd04a" : "#ff9a2e";
      return n > 0.85 ? "#ffe07a" : (w > 0.4 ? "#ff7a1e" : (n < 0.2 ? "#c22a10" : "#ef5a1a"));
    });
  }

  // ---- materials / accessories / potions ----
  function crystalShard() {
    return shape((x, y) => {
      const s = seg(x, y, 5, 13, 11, 3);
      if (s.d < 2.6 * Math.sin(s.t * Math.PI) + 0.3) return s.side > 0 ? "#a050e0" : (s.d < 0.8 ? "#ffffff" : "#e2b8ff");
      return null;
    }, "#3a1060");
  }
  function demonHorn() {
    return shape((x, y) => {
      const s = seg(x, y, 4, 14, 12, 2);
      const curve = Math.sin(s.t * Math.PI) * 2.2;
      const d = Math.abs(Math.hypot(x - 2, y - 2) - 11);
      if (d < 2.4 * (1 - s.t) + 0.5 && x > 2 && y > 1 && x < 15 && y < 15) return s.t > 0.75 ? "#f2ead8" : (curve > 1 ? "#8a1a1a" : "#5a1010");
      return null;
    });
  }
  function batWing() {
    return shape((x, y) => {
      if (y < 3 || y > 13) return null;
      const edge = 13 - Math.abs(Math.sin((x - 1) * 0.55)) * 4;
      if (x > 1 && x < 15 && y <= edge && y >= 3 + (15 - x) * 0.25) return (Math.floor(x) % 4 === 0) ? "#2a0c0c" : (y < 6 ? "#a02a1a" : "#6a1a10");
      return null;
    }, "#1a0606");
  }
  function magmaGel() {
    return shape((x, y) => {
      if (y < 6) return null;
      const e = ((x - 8) ** 2) / 36 + ((y - 12) ** 2) / 30;
      if (e <= 1 && y <= 15) return Math.hypot(x - 6, y - 9.5) < 1.3 ? "#fff6c0" : (e > 0.6 ? "#c22a10" : "#ff7a1e");
      return null;
    }, "#4a0c06");
  }
  function serpentScale() {
    return shape((x, y) => {
      const e = ((x - 8) ** 2) / 36 + ((y - 8) ** 2) / 42;
      if (e > 1) return null;
      if (Math.abs(x - 8) < 0.6) return "#a8a090";
      return ((Math.floor(y) + Math.floor(x / 3)) % 3 === 0) ? "#c8c0aa" : (x < 8 ? "#f2ead8" : "#dcd2bc");
    }, "#4a4030");
  }
  function obsidianSkull() {
    return shape((x, y) => {
      if (Math.hypot(x - 8, y - 7) < 6 || (y > 10 && y < 15 && x > 4 && x < 12)) {
        if (Math.hypot(x - 5.5, y - 7.5) < 1.7 || Math.hypot(x - 10.5, y - 7.5) < 1.7) return "#ff6a1e";
        if (y > 13 && Math.floor(x) % 2 === 0) return "#0c0814";
        return x + y < 12 ? "#5a4280" : "#2c1f40";
      }
      return null;
    }, "#0c0814");
  }
  function lavaCharm() {
    return shape((x, y) => {
      if (seg(x, y, 8, 1, 8, 4).d < 0.5) return "#c8a46a";
      const r = Math.hypot(x - 8, y - 10);
      if (r < 5) return r < 2.6 ? (Math.hypot(x - 7, y - 9) < 1 ? "#fff6c0" : "#ff7a1e") : (y < 9 ? "#4a3466" : "#2c1f40");
      return null;
    });
  }
  function manaPotion() {
    return shape((x, y) => {
      if (y >= 1 && y <= 2.5 && x >= 6 && x <= 10) return "#8a5a2b";
      if (y > 2.5 && y <= 6 && x >= 6.5 && x <= 9.5) return "#cfe8f0";
      const r = Math.hypot(x - 8, y - 10.5);
      if (r <= 4.7) {
        if (Math.hypot(x - 6.3, y - 8.8) < 1.2) return "#ffffff";
        return y < 8.5 ? "#cfe8f0" : (r > 3.6 ? "#1a40a8" : "#3a7aff");
      }
      return null;
    });
  }

  // ---- Hell mobs (facing right) ----
  function fireImp() {
    return shape((x, y) => {
      if (seg(x, y, 5, 4, 3.5, 0.8).d < 0.8 || seg(x, y, 10, 4, 11.5, 0.8).d < 0.8) return "#2a0c0c";     // horns
      if (seg(x, y, 2, 9, 0.5, 13).d < 1.2 || seg(x, y, 13, 9, 15, 12).d < 1.2) return "#6a1a10";        // wings
      const head = Math.hypot(x - 7.5, y - 6) < 3.6, body = ((x - 7.5) ** 2) / 9 + ((y - 11.5) ** 2) / 12 <= 1;
      if (head && (Math.hypot(x - 9, y - 5.5) < 0.8 || Math.hypot(x - 6.2, y - 5.5) < 0.8)) return "#ffe07a";
      if (head || body) return y > 12 ? "#8a1a10" : "#c8321e";
      if (y > 13 && seg(x, y, 7.5, 14, 4, 15.5).d < 0.6) return "#2a0c0c";                              // tail
      return null;
    }, "#2a0606");
  }
  function hellbat() {
    return shape((x, y) => {
      const body = ((x - 8) ** 2) / 6 + ((y - 6.5) ** 2) / 9 <= 1;
      if (body && (Math.hypot(x - 9.3, y - 5.5) < 0.7 || Math.hypot(x - 6.8, y - 5.5) < 0.7)) return "#ffe07a";
      if (body) return "#5a1010";
      if (y > 3 && y < 9.5 && Math.abs(x - 8) > 2 && Math.abs(x - 8) < 7.8 && y < 9.5 - Math.abs(Math.sin((x - 8) * 0.9)) * 2.5) return (Math.floor(x) % 3 === 0) ? "#2a0c0c" : "#a02a1a";
      if (y >= 2 && y <= 4 && (Math.abs(x - 6.5) < 0.6 || Math.abs(x - 9.5) < 0.6)) return "#5a1010";      // ears
      return null;
    }, "#1a0404", 16, 12);
  }
  function lavaSlime() {
    return shape((x, y) => {
      if (y < 4) return null;
      const e = ((x - 8) ** 2) / 49 + ((y - 13) ** 2) / 81;
      if (e <= 1 && y <= 15.5) {
        if (Math.hypot(x - 5.5, y - 7.5) < 1.3) return "#fff6c0";
        if ((Math.hypot(x - 6, y - 11) < 0.8) || (Math.hypot(x - 10.5, y - 11) < 0.8)) return "#2a0606";
        return e > 0.65 ? "#c22a10" : (hp(x | 0, y | 0, 5) > 0.75 ? "#ffd04a" : "#ff6a1e");
      }
      return null;
    }, "#4a0c06");
  }
  function serpentHead() {
    return shape((x, y) => {
      if (Math.hypot(x - 7, y - 8) < 6 || (x > 9 && x < 15.5 && Math.abs(y - 8) < 3.6 - (x - 9) * 0.25)) {
        if (Math.hypot(x - 9, y - 5.8) < 1.1) return "#ff4a1e";
        if (x > 11 && Math.abs(y - 8) < 0.6) return "#1a1a22";
        return y < 8 ? "#f2ead8" : "#c8c0aa";
      }
      return null;
    }, "#4a4030");
  }
  function serpentBody() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 8);
      if (r < 5.6) return Math.abs(x - 8) < 0.8 ? "#a8a090" : (r < 2.4 ? "#f2ead8" : (y < 8 ? "#e2d8c2" : "#b8ae96"));
      if (Math.abs(x - 8) < 1 && (y < 2.6 || y > 13.4)) return "#a8a090";       // spikes
      return null;
    }, "#4a4030");
  }
  function fireball() {
    return shape((x, y) => {
      const r = Math.hypot(x - 5, y - 4);
      if (r < 3.4) return r < 1.4 ? "#fff6c0" : (r < 2.4 ? "#ffd04a" : "#ff6a1e");
      if (x < 4 && Math.abs(y - 4) < (4 - x) * 0.5 + 0.6) return "#ff3a1e";
      return null;
    }, false, 8, 8);
  }

  // key -> list of override filenames tried in ./assets/ (first that exists wins)
  const OVERRIDES = {
    goldPick:   ["GoldPicaxe.png"],
    copperPick: ["CopperPicaxe.png"],
    silverPick: ["SilverPicaxe.png"],
    mythrilPick:["MythrilPicaxe.png"],
    moltenPick: ["MoltenPicaxe.png"],
    woodSword:  ["wood sword.png", "sword.png", "WoodSword.png"],
    copperSword:["CopperSword.png"],
    ironSword:  ["IronSword.png"],
    silverSword:["SilverSword.png"],
    goldSword:  ["GoldSword.png"],
    mythrilSword:["MythrilBroadsword.png"],
    fierySword: ["FieryGreatsword.png"],
    ironSpear:  ["IronSpear.png"],
    mythrilSpear:["MythrilHalberd.png"],
    woodBow:    ["WoodBow.png"],
    silverBow:  ["SilverBow.png"],
    hellBow:    ["HellBow.png"],
    woodArrow:  ["WoodenArrow.png"],
    flamingArrow:["FlamingArrow.png"],
    sparkWand:  ["SparkWand.png"],
    mythrilStaff:["MythrilStaff.png"],
    infernoStaff:["InfernoStaff.png"],
    woodBoomerang:["WoodBoomerang.png"],
    mythrilChakram:["MythrilChakram.png"],
    flamarang:  ["Flamarang.png"],
    woodHammer: ["WoodHammer.png"],
    ironHammer: ["IronHammer.png"],
    goldHammer: ["GoldHammer.png"],
    copperOre:  ["CopperOre.png"],
    ironOre:    ["IronOre.png"],
    silverOre:  ["SilverOre.png"],
    goldOre:    ["GoldOre.png"],
    mythrilOre: ["MythrilOre.png"],
    ash:        ["Ash.png"],
    obsidian:   ["Obsidian.png"],
    hellstone:  ["Hellstone.png"],
    hellbrick:  ["HellBrick.png"],
    moss:       ["MossyStone.png"],
    crystal:    ["Crystal.png"],
    lava:       ["Lava.png"],
    plank:      ["WoodPlank.png"],
    stoneBrick: ["StoneBrick.png"],
    platform:   ["Platform.png"],
    rope:       ["Rope.png"],
    chain:      ["Chain.png"],
    torch:      ["Torch.png"],
    campfire:   ["Campfire.png"],
    brazier:    ["Brazier.png"],
    mushroom:   ["Mushroom.png"],
    workbench:  ["Workbench.png"],
    furnace:    ["Furnace.png"],
    anvil:      ["Anvil.png"],
    hellforge:  ["Hellforge.png"],
    dirtWall:   ["DirtWall.png"],
    stoneWall:  ["StoneWall.png"],
    woodWall:   ["WoodWall.png"],
    plankWall:  ["PlankWall.png"],
    brickWall:  ["StoneBrickWall.png"],
    obsidianWall: ["ObsidianWall.png"],
    hellbrickWall:["HellBrickWall.png"],
    copperBar:  ["CopperBar.png"],
    ironBar:    ["IronBar.png"],
    silverBar:  ["SilverBar.png"],
    goldBar:    ["GoldBar.png"],
    mythrilBar: ["MythrilBar.png"],
    hellstoneBar:["HellstoneBar.png"],
    healPotion: ["HealingPotion.png"],
    manaPotion: ["ManaPotion.png"],
    bomb:       ["Bomb.png"],
    knife:      ["ThrowingKnife.png"],
    glowstick:  ["Glowstick.png"],
    lantern:    ["Lantern.png"],
    cloudCharm: ["CloudCharm.png"],
    swiftBoots: ["SwiftBoots.png"],
    springBoots:["SpringBoots.png"],
    regenBand:  ["RegenBand.png"],
    minerCharm: ["MinersCharm.png"],
    shieldCharm:["GuardianShield.png"],
    obsidianSkull:["ObsidianSkull.png"],
    lavaCharm:  ["LavaCharm.png"],
    chest:      ["Chest.png"],
    chestOpen:  ["ChestOpen.png"],
    shadowChest:["ShadowChest.png"],
    shadowChestOpen:["ShadowChestOpen.png"],
    beam:       ["TimberBeam.png"],
    meat:       ["RawMeat.png"],
    feather:    ["Feather.png"],
    wool:       ["Wool.png"],
    gel:        ["Gel.png"],
    lens:       ["Lens.png"],
    bone:       ["Bone.png"],
    crystalShard:["CrystalShard.png"],
    demonHorn:  ["DemonHorn.png"],
    batWing:    ["HellbatWing.png"],
    magmaGel:   ["MagmaGel.png"],
    serpentScale:["SerpentScale.png"],
    bunny:      ["Bunny.png"],
    bird:       ["Bird.png"],
    sheep:      ["Sheep.png"],
    slime:      ["Slime.png"],
    eye:        ["WanderingEye.png"],
    skeleton:   ["Skeleton.png"],
    fireImp:    ["FireImp.png"],
    hellbat:    ["Hellbat.png"],
    lavaSlime:  ["LavaSlime.png"],
    serpentHead:["BoneSerpentHead.png"],
    serpentBody:["BoneSerpentBody.png"],
    fireball:   ["Fireball.png"]
  };
  for (const [mat, label] of [["copper", "Copper"], ["iron", "Iron"], ["silver", "Silver"], ["gold", "Gold"], ["mythril", "Mythril"], ["molten", "Molten"]]) {
    OVERRIDES[mat + "Helmet"] = [label + "Helmet.png"];
    OVERRIDES[mat + "Chest"] = [label + "Chestplate.png"];
    OVERRIDES[mat + "Legs"] = [label + "Leggings.png"];
  }
  const WALL_KEYS = ["dirtWall", "stoneWall", "woodWall", "plankWall", "brickWall", "obsidianWall", "hellbrickWall"];

  // Builds every generated sprite. `img` holds the loaded base textures and
  // `over` holds any override PNGs that were found.
  function buildAll(img, over) {
    const out = {};
    const W = PAL.wood;
    const gen = {
      goldPick: () => pickaxe(PAL.gold), copperPick: () => pickaxe(PAL.copper), silverPick: () => pickaxe(PAL.silver),
      mythrilPick: () => pickaxe(PAL.mythril), moltenPick: () => pickaxe(PAL.molten),
      woodSword: () => sword(PAL.wood), copperSword: () => sword(PAL.copper), ironSword: () => sword(PAL.iron),
      silverSword: () => sword(PAL.silver), goldSword: () => sword(PAL.gold), mythrilSword: () => sword(PAL.mythril),
      fierySword: greatsword, ironSpear: () => spear(PAL.iron), mythrilSpear: () => spear(PAL.mythril),
      woodBow: () => bow("#e8e0d0", W), silverBow: () => bow("#ffffff", PAL.silver), hellBow: () => bow("#ffb04a", PAL.molten),
      woodArrow: () => arrow(false), flamingArrow: () => arrow(true),
      sparkWand: () => staff("#c0303a", HANDLE), mythrilStaff: () => staff("#c87aff", { m: PAL.mythril.d, l: PAL.mythril.l }),
      infernoStaff: () => staff("#ff7a1e", { m: "#2c1f40", l: "#e0482a" }),
      woodBoomerang: () => boomerang(W), mythrilChakram: () => chakram(PAL.mythril), flamarang: () => boomerang(PAL.molten, true),
      woodHammer: () => hammer(PAL.wood), ironHammer: () => hammer(PAL.iron), goldHammer: () => hammer(PAL.gold),
      copperOre: () => ore(img.stone, "#d9733a", "#f6b07a", "#8a3e1a"),
      ironOre: () => ore(img.stone, "#d9a679", "#f6d2ae", "#8a5a3a"),
      silverOre: () => ore(img.stone, "#dfe4ec", "#ffffff", "#7a8292"),
      goldOre: () => ore(img.stone, "#f2c230", "#fff3a0", "#a57510"),
      mythrilOre: () => ore(img.stone, "#3fd0b0", "#b6fff0", "#187a66"),
      ash, obsidian, hellbrick, crystal, lava, chain: chainTile, campfire, brazier, hellforge,
      moss: () => moss(img.stone),
      plank, stoneBrick, platform, rope, torch, mushroom, workbench, furnace, anvil,
      copperBar: () => bar(PAL.copper), ironBar: () => bar(PAL.iron), silverBar: () => bar(PAL.silver),
      goldBar: () => bar(PAL.gold), mythrilBar: () => bar(PAL.mythril), hellstoneBar: () => bar(PAL.molten),
      healPotion: potion, manaPotion, bomb, knife, glowstick, lantern, cloudCharm, swiftBoots,
      springBoots, regenBand, minerCharm, shieldCharm, obsidianSkull, lavaCharm,
      chest: () => chest(false), chestOpen: () => chest(true), shadowChest: () => shadowChest(false), shadowChestOpen: () => shadowChest(true), beam,
      meat, feather, wool, gel, lens, bone, crystalShard, demonHorn, batWing, magmaGel, serpentScale,
      bunny, bird, sheep, slime, eye, fireImp, hellbat, lavaSlime, serpentHead, serpentBody, fireball
    };
    for (const mat of ["copper", "iron", "silver", "gold", "mythril", "molten"]) {
      gen[mat + "Helmet"] = () => helmet(PAL[mat]);
      gen[mat + "Chest"] = () => chestplate(PAL[mat]);
      gen[mat + "Legs"] = () => leggings(PAL[mat]);
    }
    for (const [key, fn] of Object.entries(gen)) out[key] = over[key] || fn();
    // hellstone ore sits in ash, not stone
    out.hellstone = over.hellstone || ore(out.ash, "#ff5a2a", "#ffd04a", "#8a1a10");
    if (over.skeleton) out.skeleton = over.skeleton; // otherwise skeletons are drawn in code
    // walls come from the matching block art (or an override), darkened
    const wallBase = { dirtWall: img.dirt, stoneWall: img.stone, woodWall: img.wood, plankWall: out.plank, brickWall: out.stoneBrick,
                       obsidianWall: out.obsidian, hellbrickWall: out.hellbrick };
    for (const k of WALL_KEYS) out[k] = darken(over[k] || wallBase[k], 0.58);
    return out;
  }

  window.Sprites = { OVERRIDES, buildAll, darken };
})();
