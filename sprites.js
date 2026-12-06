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
    molten: { m: "#e0482a", l: "#ffb04a", d: "#7a1a10" },
    bonewarden: { m: "#e6dec8", l: "#fffaf0", d: "#8f846c" },
    eyeforged: { m: "#a8203a", l: "#ff8a9a", d: "#4a0a18" },
    starstone: { m: "#6a7aff", l: "#d8e0ff", d: "#2a3080" },
    starweave: { m: "#3a4ab0", l: "#ffe46a", d: "#1a2060" },
    plumeweave: { m: "#e8e4f4", l: "#8ad0ff", d: "#6a6488" },
    threadbound: { m: "#4a2a62", l: "#c8a0ff", d: "#1e1028" }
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
  // a platform with a rope (or chain) tied through it. mode: 1 = strand above, 2 = strand below, 3 = both.
  // The strand runs behind the plank, then rope gets a crossed lashing and a knot, a chain a bolted iron bracket.
  function joinedPlatform(plat, strand, mode, chain) {
    const { c, g } = canvas();
    if (mode & 2) g.drawImage(strand, 0, 3, 16, 13, 0, 3, 16, 13);         // hangs down from inside the plank
    if (mode & 1) g.drawImage(strand, 0, 0, 16, 3, 0, 0, 16, 3);
    g.drawImage(plat, 0, 0);
    const px = (col, pts) => { g.fillStyle = col; for (const [x, y] of pts) g.fillRect(x, y, 1, 1); };
    if (!chain) {
      // two coils wrapped around the plank (light top, darker underside, dark ends), then a knot underneath
      for (const by of [0, 2]) {
        g.fillStyle = "#4e3a20"; g.fillRect(4, by, 1, 2); g.fillRect(11, by, 1, 2);
        g.fillStyle = "#ecd09a"; g.fillRect(5, by, 6, 1);
        g.fillStyle = "#a8834c"; g.fillRect(5, by + 1, 6, 1);
        px("#c8a46a", [[6 + by, by], [8 + by / 2, by + 1]]);                 // twist marks
      }
      g.fillStyle = "#c8a46a"; g.fillRect(6, 4, 4, 1);
      if (mode & 2) {
        g.fillStyle = "#4e3a20"; g.fillRect(5, 5, 6, 1); g.fillRect(4, 6, 1, 1); g.fillRect(11, 6, 1, 1); g.fillRect(5, 7, 6, 1);
        g.fillStyle = "#d8b47a"; g.fillRect(5, 6, 6, 1);
        px("#ecd09a", [[6, 6], [7, 6]]);
        px("#a8834c", [[9, 6], [10, 6]]);
      }
    } else {
      // an iron bracket bolted over the plank, holding the chain's end link(s)
      g.fillStyle = "#3a3e48"; g.fillRect(4, 0, 8, 5);
      g.fillStyle = "#8a909b"; g.fillRect(5, 1, 6, 3);
      g.fillStyle = "#c4c9d2"; g.fillRect(5, 1, 6, 1);
      px("#2a2d34", [[6, 2], [9, 2]]);
      if (mode & 2) { g.fillStyle = "#3a3e48"; g.fillRect(6, 5, 4, 1); g.fillRect(5, 6, 1, 2); g.fillRect(10, 6, 1, 2); g.fillStyle = "#b4bac4"; g.fillRect(6, 6, 1, 1); }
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
  // ================================================================ v1.4: biomes, trees, props, mobs
  PAL.cactus = { m: "#4a9a3a", l: "#8ad06a", d: "#2a5a22" };
  PAL.ice = { m: "#8fd0f0", l: "#e0f6ff", d: "#3a7ab0" };

  // Reads the pixels of an image (null if the browser won't allow it, e.g. file://).
  function pixels(img) {
    try {
      const w = img.width, h = img.height, t = canvas(w, h);
      t.g.drawImage(img, 0, 0);
      return { w, h, d: t.g.getImageData(0, 0, w, h).data };
    } catch (e) { return null; }
  }
  // Average color of the opaque pixels of an image, as [r, g, b].
  function avgColor(img, fallback) {
    const p = pixels(img);
    if (!p) return fallback;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < p.d.length; i += 4) if (p.d[i + 3] > 128) { r += p.d[i]; g += p.d[i + 1]; b += p.d[i + 2]; n++; }
    return n ? [r / n, g / n, b / n] : fallback;
  }
  const rgb = (c) => "rgb(" + c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(",") + ")";
  const mul = (c, k) => c.map((v) => v * k);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // five-step palette from one base color (outline, darkest .. highlight)
  function paletteFrom(base) {
    return { o: rgb(mul(base, 0.28)), d2: rgb(mul(base, 0.5)), d: rgb(mul(base, 0.72)), m: rgb(base),
             l: rgb(mix(base, [255, 250, 160], 0.22)), hl: rgb(mix(base, [255, 255, 200], 0.45)) };
  }

  // ---- blocks ----
  function sand() {
    return tex((x, y) => { const n = hp(x, y, 31); return n < 0.12 ? "#c8a050" : n > 0.9 ? "#f6e2a8" : n > 0.6 ? "#e8cc86" : "#e0c078"; });
  }
  function sandstone() {
    return tex((x, y) => {
      const off = Math.floor(hp(x >> 2, 0, 32) * 2), row = y + off;
      if (row % 5 === 0) return "#a87a3e";
      const n = hp(x, y, 33);
      if (n > 0.9) return "#e8c486";
      if (n < 0.07) return "#9a6e36";
      return ["#c89a58", "#d8ae6a", "#bf9150"][Math.floor(row / 5) % 3];
    });
  }
  function snowTex() {
    return tex((x, y) => {
      const n = hp(x, y, 34);
      if (n > 0.94) return "#ffffff";
      if (n < 0.08) return "#c6d6ea";
      if ((x * 3 + y * 5) % 13 === 0) return "#dae6f4";
      return n > 0.55 ? "#f4f8fd" : "#e8f0f9";
    });
  }
  function iceTex() {
    return tex((x, y) => {
      const d = (x + y) % 11, n = hp(x, y, 35);
      if (d === 0 && x > 1 && x < 12) return "#effbff";
      if (d === 1 && x > 2 && x < 11) return "#c8eeff";
      if (x === 15 || y === 15) return "#6aaad8";
      if (x === 0 || y === 0) return "#c0e8fa";
      if (n > 0.95) return "#ffffff";
      return y + x * 0.3 < 9 ? "#a8daf4" : "#92ccee";
    });
  }
  function mudTex() {
    return tex((x, y) => {
      const n = hp(x, y, 36), b = hp(x >> 2, y >> 2, 37);
      if (n > 0.92) return "#7a5440";
      if (b < 0.22) return "#4a2e20";
      return n < 0.14 ? "#3e261a" : "#5a3a2a";
    });
  }
  function jungleGrass(mudImg) {
    const { c, g } = canvas();
    g.drawImage(mudImg, 0, 0);
    for (let x = 0; x < 16; x++) {
      const h = 3 + Math.floor(hp(x, 0, 38) * 3);
      for (let y = 0; y < h; y++) { g.fillStyle = y === h - 1 ? "#1f6a24" : (hp(x, y, 39) > 0.5 ? "#4fb43e" : "#3a9a3a"); g.fillRect(x, y, 1, 1); }
      if (hp(x, 7, 40) > 0.78) { g.fillStyle = "#2a7a2a"; g.fillRect(x, h, 1, 1 + Math.floor(hp(x, 8, 41) * 4)); }
    }
    return c;
  }
  function bark(m, l, d, seed) {
    return tex((x, y) => {
      if (x === 0 || x === 15) return d;
      const groove = hp(x, 0, seed) > 0.7 || x === 5 || x === 10;
      if (groove) return hp(x, y >> 1, seed + 1) > 0.3 ? d : m;
      if (x <= 2) return l;
      if (x >= 13) return hp(x, y, seed + 3) > 0.5 ? d : m;
      return hp(x, y, seed + 2) > 0.86 ? l : m;
    });
  }
  function plankOf(m, l, d, s) {
    const { c, g } = canvas();
    g.fillStyle = m; g.fillRect(0, 0, 16, 16);
    g.fillStyle = l;
    for (let r = 0; r < 4; r++) g.fillRect(0, r * 4, 16, 1);
    g.fillStyle = d;
    for (let r = 0; r < 4; r++) { g.fillRect(0, r * 4 + 3, 16, 1); g.fillRect((r % 2) ? 10 : 4, r * 4, 1, 3); }
    g.fillStyle = s;
    [[2, 1], [7, 2], [13, 1], [5, 5], [12, 6], [1, 9], [8, 10], [14, 9], [3, 13], [11, 14]].forEach(([x, y]) => g.fillRect(x, y, 2, 1));
    return c;
  }
  function brickOf(m, l, d, s) {
    const { c, g } = canvas();
    g.fillStyle = m; g.fillRect(0, 0, 16, 16);
    g.fillStyle = l;
    [[0, 0, 7, 1], [8, 0, 8, 1], [0, 8, 3, 1], [4, 8, 7, 1], [12, 8, 4, 1]].forEach((r) => g.fillRect(...r));
    g.fillStyle = d;
    g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1);
    g.fillRect(7, 0, 1, 7); g.fillRect(15, 0, 1, 7);
    g.fillRect(3, 8, 1, 7); g.fillRect(11, 8, 1, 7);
    g.fillStyle = s;
    [[2, 3], [10, 4], [13, 2], [6, 11], [1, 12], [14, 12]].forEach(([x, y]) => g.fillRect(x, y, 1, 1));
    return c;
  }
  function cactusBlock() {
    return tex((x, y) => {
      if (x % 5 === 2) return "#2e6e28";
      if (x % 5 === 3) return "#7ac05a";
      if (hp(x, y, 71) > 0.92) return "#f0e6b0";
      return y === 15 ? "#3a7e30" : "#4a9a3a";
    });
  }
  // one segment of a cactus (top = rounded tip)
  function cactusSeg(top) {
    return shape((x, y, ix, iy) => {
      const dx = Math.abs(x - 8), half = 4.6;
      if (dx > half) return null;
      if (top && y < 5 && (dx * dx) / (half * half) + ((y - 5) * (y - 5)) / 22 > 1) return null;
      if (hp(ix, iy, 70) > 0.88 && dx > half - 1.2) return "#f4ecbc";            // spines
      if (Math.abs(x - 6.5) < 0.6 || Math.abs(x - 10.5) < 0.6) return "#2e6e28";  // ribs
      if (x < 5.5) return "#7ac05a";
      return x > 11 ? "#3a7e30" : "#4a9a3a";
    }, "#1f4a1a");
  }
  // a cactus arm growing out to the right and up (flipped for the left side). 16x24
  function cactusArm() {
    return shape((x, y, ix, iy) => {
      const horiz = y >= 15 && y <= 21 && x <= 12;
      const vert = x >= 7 && x <= 13 && y <= 21 && (y >= 6 || ((x - 10) ** 2) / 9 + ((y - 6) ** 2) / 9 <= 1);
      if (!horiz && !vert) return null;
      if (hp(ix, iy, 72) > 0.9) return "#f4ecbc";
      if (vert && x < 8.5) return "#7ac05a";
      if (horiz && y < 16.5 && !vert) return "#7ac05a";
      if (vert && Math.abs(x - 10.5) < 0.6 && y < 15) return "#2e6e28";
      return "#4a9a3a";
    }, "#1f4a1a", 16, 24);
  }

  // ---- tree canopies (big, multi-tile, drawn over the crown tile) ----
  // blobs: circles [cx, cy, r]; light comes from the upper left; undersides are darker.
  function leafCanopy(w, h, blobs, pal, seed, extra) {
    const inside = (x, y) => blobs.some(([cx, cy, r]) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r);
    return shape((x, y, ix, iy) => {
      if (!inside(x, y)) return extra ? extra(x, y, ix, iy) : null;
      let best = blobs[0], bd = 1e9;
      for (const b of blobs) { const d = Math.hypot(x - b[0], y - b[1]) / b[2]; if (d < bd) { bd = d; best = b; } }
      const lx = (x - best[0]) / best[2], ly = (y - best[1]) / best[2];
      let v = -lx * 0.45 - ly * 0.75 + (hp(ix >> 1, iy >> 1, seed) - 0.5) * 0.7 + (hp(ix, iy, seed + 1) - 0.5) * 0.25;
      if (!inside(x, y + 2)) v -= 0.55;                       // bottom rim
      if (bd > 0.82 && ly > 0) v -= 0.3;
      if (v > 0.62) return pal.hl;
      if (v > 0.22) return pal.l;
      if (v > -0.28) return pal.m;
      if (v > -0.7) return pal.d;
      return pal.d2;
    }, pal.o, w, h);
  }
  function oakCanopy(pal, variant) {
    const blobs = variant
      ? [[30, 25, 15], [16, 30, 11], [46, 27, 13], [36, 13, 10], [22, 16, 9], [26, 40, 10], [42, 39, 10]]
      : [[32, 24, 16], [17, 31, 12], [47, 31, 12], [24, 15, 10], [41, 14, 10], [32, 40, 11]];
    return leafCanopy(64, 54, blobs, pal, variant ? 81 : 80);
  }
  function jungleCanopy(variant) {
    const pal = { o: "#0b240e", d2: "#123a16", d: "#1c5420", m: "#287228", l: "#3c9434", hl: "#68bc48" };
    const blobs = variant
      ? [[40, 22, 17], [20, 27, 13], [60, 25, 14], [8, 31, 8], [72, 29, 8], [32, 12, 11], [50, 13, 10]]
      : [[40, 20, 18], [21, 26, 14], [59, 26, 14], [9, 31, 9], [71, 31, 9], [30, 11, 12], [51, 11, 12]];
    const inside = (x, y) => blobs.some(([cx, cy, r]) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r);
    const bottom = [];
    for (let x = 0; x < 80; x++) { let b = -1; for (let y = 0; y < 64; y++) if (inside(x + 0.5, y + 0.5)) b = y; bottom[x] = b; }
    const vine = (x, y, ix, iy) => {
      const b = bottom[ix];
      if (b < 0 || hp(ix, 0, variant ? 92 : 91) < 0.78) return null;
      const len = 5 + Math.floor(hp(ix, 1, 93) * 12);
      if (iy <= b || iy > b + len) return null;
      return hp(ix, iy, 94) > 0.75 ? "#5ab040" : "#2f7a2a";
    };
    return leafCanopy(80, 64, blobs, pal, variant ? 83 : 82, vine);
  }
  // tall snowy pine: stacked tiers, snow on the upper edges. Drawn from the crown tile downwards.
  function pineCanopy(variant) {
    const W = variant ? 40 : 48, H = variant ? 76 : 92, tiers = variant ? 4 : 5;
    const cx = W / 2, tierH = H / (tiers + 0.6);
    const halfAt = (y) => {
      let best = -1;
      for (let i = 0; i < tiers; i++) {
        const top = i * tierH * 0.86, bot = top + tierH * 1.3;
        if (y < top || y > bot) continue;
        const maxHalf = 5 + (i + 1) * ((W / 2 - 4) / tiers);
        best = Math.max(best, 1.5 + (y - top) / (bot - top) * maxHalf);
      }
      return best;
    };
    const inside = (x, y) => { const h = halfAt(y); return h > 0 && Math.abs(x - cx) <= h; };
    return shape((x, y, ix, iy) => {
      if (!inside(x, y)) return null;
      if (!inside(x, y - 1.6) && hp(ix, iy, 95) > 0.18) return hp(ix, iy, 96) > 0.5 ? "#ffffff" : "#e2ecf8";
      if (!inside(x, y - 3) && hp(ix, iy, 97) > 0.55) return "#c8d8ea";
      const side = (x - cx) / Math.max(1, halfAt(y));
      const v = -side * 0.6 + (hp(ix >> 1, iy, 98) - 0.5) * 0.6;
      if (!inside(x, y + 2)) return "#163a2c";
      return v > 0.35 ? "#4a8a5e" : v > -0.15 ? "#2e6a4a" : v > -0.5 ? "#245a40" : "#1a4634";
    }, "#0e2a20", W, H);
  }
  // side branch with a small leaf cluster (pointing right; flip for the left)
  function branch(wood, pal, seed, big) {
    const w = big ? 26 : 20, h = big ? 18 : 14;
    const blobs = big ? [[19, 7, 7], [14, 9, 5], [22, 11, 4]] : [[14, 6, 6], [10, 8, 4]];
    const inside = (x, y) => blobs.some(([cx, cy, r]) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r);
    return shape((x, y, ix, iy) => {
      if (inside(x, y)) {
        const v = -(y - 6) * 0.15 + (hp(ix, iy, seed) - 0.5) * 0.8 - (inside(x, y + 1.5) ? 0 : 0.7);
        return v > 0.45 ? pal.l : v > -0.2 ? pal.m : v > -0.6 ? pal.d : pal.d2;
      }
      const s = seg(x, y, 0, h - 4, big ? 15 : 11, big ? 9 : 7);
      if (s.d <= 1.2 - s.t * 0.5) return s.side > 0 ? wood.d : wood.m;
      return null;
    }, pal.o, w, h);
  }
  function snowyTwig() {
    return shape((x, y) => {
      if (y < 3.2 && x > 3 && x < 11 && seg(x, y + 1.6, 0, 6, 11, 2.5).d < 1.6) return "#f4f8ff";
      const s = seg(x, y, 0, 6, 11, 2.5);
      if (s.d < 1.0) return s.side > 0 ? "#4e4238" : "#7a6a5a";
      return null;
    }, "#2a2420", 12, 8);
  }
  // root flare at the foot of a trunk, 32x8 (the trunk tile is the middle 16 px)
  function roots(m, d, l, seed) {
    return shape((x, y, ix, iy) => {
      const t = y / 8;                          // 0 top .. 1 ground
      const half = 7.5 + t * t * 9;
      const dx = Math.abs(x - 16);
      if (dx > half) return null;
      if (y < 2 && dx > 8) return null;
      if (dx > 8 && hp(ix, 0, seed) > 0.8 && y < 6) return null;
      if (dx > 6 && Math.abs(x - 16 - Math.sign(x - 16) * (8 + t * 5)) < 0.8) return d;
      return x < 10 ? l : (hp(ix, iy, seed + 1) > 0.8 ? d : m);
    }, "#1b1410", 32, 8);
  }

  // ---- ground props (16x16, standing on the bottom edge) ----
  function tallGrass(cols, seed) {
    return shape((x, y, ix, iy) => {
      for (let b = 0; b < 6; b++) {
        const bx = 1.5 + b * 2.6 + hp(b, 0, seed) * 1.5, h = 6 + hp(b, 1, seed) * 8, lean = (hp(b, 2, seed) - 0.5) * 5;
        if (y < 16 - h) continue;
        const k = (16 - y) / h;
        if (Math.abs(x - (bx + lean * k * k)) < 0.7 + (1 - k) * 0.25) return cols[(b + (k > 0.6 ? 1 : 0)) % cols.length];
      }
      return null;
    }, false);
  }
  function flower(petal, center) {
    return shape((x, y) => {
      const fx = 8, fy = 7;
      if (Math.abs(x - fx) < 0.6 && y > fy && y < 16) return "#2f8a2a";
      if (seg(x, y, 8, 13, 11.5, 10.5).d < 0.7) return "#3fa034";
      if (seg(x, y, 8, 12, 5, 10).d < 0.7) return "#3fa034";
      const d = Math.hypot(x - fx, y - fy);
      if (d < 1.2) return center;
      if (d < 3.3 && ((Math.atan2(y - fy, x - fx) + 7) % (Math.PI / 2.5)) < 0.95) return petal;
      return null;
    }, "#1d3a14");
  }
  function pebble() {
    return shape((x, y) => {
      for (const [cx, cy, rx, ry] of [[5, 14, 3, 1.9], [10.5, 14.4, 2.4, 1.5], [8, 12.6, 1.6, 1.2]]) {
        if (((x - cx) ** 2) / (rx * rx) + ((y - cy) ** 2) / (ry * ry) <= 1) return y < cy - 0.6 ? "#b4b4bc" : (x > cx + 0.8 ? "#6e6e78" : "#8d8d96");
      }
      return null;
    }, "#3a3a44");
  }
  function fallenLog(woodImg) {
    const base = avgColor(woodImg, [156, 106, 58]);
    const m = rgb(base), d = rgb(mul(base, 0.6)), l = rgb(mix(base, [255, 230, 180], 0.25));
    return shape((x, y, ix, iy) => {
      if (y < 7 || y > 15.5) return null;
      if (x > 29) {                                          // cut end with rings
        const r = Math.hypot(x - 29.5, y - 11.5);
        if (r > 4.4) return null;
        return Math.floor(r * 1.4) % 2 ? "#d8b07a" : "#a8804e";
      }
      if (x < 1) return null;
      if (y < 8.5 && hp(ix, 0, 74) > 0.45) return hp(ix, 1, 75) > 0.5 ? "#4f9a3a" : "#3a7a2a";   // moss
      if ((ix + iy * 3) % 9 === 0 || hp(ix, iy, 76) > 0.9) return d;
      return y < 10 ? l : (y > 13.5 ? d : m);
    }, "#24160c", 32, 16);
  }
  function dryShrub() {
    return shape((x, y) => {
      const lines = [[8, 16, 8, 8], [8, 13, 4, 8], [8, 12, 12, 7], [4, 8, 2, 5], [12, 7, 14, 4], [8, 10, 7, 5], [5, 11, 3, 10], [11, 11, 13, 10]];
      for (const [ax, ay, bx, by] of lines) if (seg(x, y, ax, ay, bx, by).d < 0.65) return y > 12 ? "#7a5a2e" : "#a88a4a";
      return null;
    }, "#3a2a14");
  }
  function snowShrub() {
    return shape((x, y, ix, iy) => {
      const e = ((x - 8) ** 2) / 36 + ((y - 12) ** 2) / 16;
      if (e > 1 || y > 15.5) return null;
      if (y < 11 && e > 0.45 && hp(ix, iy, 77) > 0.25) return hp(ix, iy, 78) > 0.5 ? "#ffffff" : "#e2ecf8";
      return hp(ix, iy, 79) > 0.6 ? "#3e7a64" : "#2e5e50";
    }, "#16302a");
  }
  function junglePlant() {
    return shape((x, y) => {
      const fronds = [[8, 16, 1, 6], [8, 16, 15, 7], [8, 16, 4, 2], [8, 16, 12, 2], [8, 16, 8, 1]];
      for (const [ax, ay, bx, by] of fronds) {
        const s = seg(x, y, ax, ay, bx, by);
        if (s.d < 0.6 + Math.sin(s.t * Math.PI) * 1.6) return s.d < 0.5 ? "#1f5a20" : (s.side > 0 ? "#2f8a2a" : "#4aaa3a");
      }
      return null;
    }, "#0e2a10");
  }
  function vineTile() {
    return shape((x, y, ix, iy) => {
      const cx = 8 + Math.sin(y * 0.55) * 1.6;
      if (Math.abs(x - cx) < 0.8) return "#2a6a24";
      const side = (iy % 6 < 3) ? 1 : -1;
      if (iy % 3 === 1 && Math.abs(x - (cx + side * 2.2)) < 1.4 && Math.abs(y - iy - 0.5) < 1) return "#4aaa3a";
      return null;
    }, "#123a10");
  }
  function vineItem() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 8);
      if (Math.abs(r - 4.5) < 0.9 || Math.abs(r - 2) < 0.7) return "#2f8a2a";
      if (Math.hypot(x - 12, y - 4) < 1.6 || Math.hypot(x - 3.5, y - 11) < 1.6) return "#5ab040";
      return null;
    }, "#123a10");
  }
  function logsIcon(m, l, d) {
    return shape((x, y) => {
      for (const [cx, cy] of [[5, 11], [11, 11], [8, 6]]) {
        const r = Math.hypot(x - cx, y - cy);
        if (r < 3.2) return r < 1.2 ? d : (r < 2.2 ? l : m);
      }
      return null;
    }, "#24160c");
  }
  function cactusItem() {
    return shape((x, y) => {
      if (Math.abs(x - 8) <= 3 && y >= 3 && y <= 14) return x < 7 ? "#7ac05a" : (Math.abs(x - 9) < 0.6 ? "#2e6e28" : "#4a9a3a");
      if (x >= 2 && x <= 5 && y >= 6 && y <= 10) return "#4a9a3a";
      if (x >= 11 && x <= 14 && y >= 4 && y <= 9) return "#4a9a3a";
      return null;
    }, "#1f4a1a");
  }

  // ---- materials ----
  function stinger() {
    return shape((x, y) => {
      const s = seg(x, y, 3, 13, 13, 3);
      if (s.d < 2.6 * (1 - s.t) + 0.3) return s.t > 0.75 ? "#1a1a1a" : (Math.floor(s.t * 6) % 2 ? "#2a2018" : "#e8c030");
      return null;
    });
  }
  function antlionMandible() {
    return shape((x, y) => {
      const r = Math.hypot(x - 4, y - 12);
      const a = Math.atan2(y - 12, x - 4);
      if (r > 6.5 && r < 10 && a > -1.6 && a < 0.1) return r > 8.6 ? "#7a4a1a" : "#c8843a";
      if (Math.hypot(x - 4, y - 12) < 3) return "#8a5a2a";
      return null;
    });
  }
  function ancientCloth() {
    return shape((x, y) => {
      if (x < 2 || x > 14 || y < 4 || y > 13) return null;
      if ((y - 4) % 3 === 0) return "#a8946a";
      return x + y < 12 ? "#efe2bc" : "#d8c898";
    });
  }
  function fur() {
    return shape((x, y, ix, iy) => {
      const e = ((x - 8) ** 2) / 36 + ((y - 9) ** 2) / 20;
      if (e > 1 + (hp(ix, iy, 84) - 0.5) * 0.4) return null;
      return hp(ix, iy, 85) > 0.6 ? "#f2ead8" : (y > 10 ? "#b8a07a" : "#d8c8a6");
    }, "#5a4a32");
  }
  function frostCore() {
    return shape((x, y) => {
      const d = Math.abs(x - 8) + Math.abs(y - 8);
      if (d > 6.5) return null;
      if (d < 2) return "#ffffff";
      return x < 8 ? (y < 8 ? "#e0f6ff" : "#8fd0f0") : (y < 8 ? "#b8e6fa" : "#4a90c8");
    }, "#1a3a5a");
  }

  // ---- biome mobs ----
  function scorpion() {
    return shape((x, y) => {
      if (seg(x, y, 4, 7, 2, 3).d < 1.1 || seg(x, y, 2, 3, 5, 1).d < 1) return "#9a5a26";            // tail
      if (Math.hypot(x - 5.5, y - 1.2) < 1.2) return "#2a1a10";                                      // stinger
      if (((x - 8) ** 2) / 20 + ((y - 7.5) ** 2) / 4 <= 1) return y < 7 ? "#d8964a" : "#b8783a";       // body
      if (seg(x, y, 12, 7, 15, 5).d < 1.1) return "#b8783a";                                         // claw
      if (y > 8.5 && y < 10 && [5, 7.5, 10].some((lx) => Math.abs(x - lx) < 0.6)) return "#6a3a1a";  // legs
      if (Math.hypot(x - 11.6, y - 6.4) < 0.6) return "#1a0a04";
      return null;
    }, "#3a1e0a", 16, 10);
  }
  function vulture() {
    return shape((x, y) => {
      if (Math.hypot(x - 14.5, y - 4.5) < 1.6) return "#e0a090";                                     // bald head
      if (x > 15.5 && x < 17.5 && Math.abs(y - 5) < 0.7) return "#e8c060";                            // beak
      if (((x - 10) ** 2) / 14 + ((y - 6.5) ** 2) / 5 <= 1) return y > 7 ? "#4a3424" : "#6a4a32";     // body
      if (y > 3 && y < 7.5 && x > 0.5 && x < 18 && Math.abs(x - 9) > 2.5 && y > 3 + Math.abs(x - 9) * 0.25) return (Math.floor(x) % 3 === 0) ? "#2a1c12" : "#5a3e2a";
      if (Math.abs(x - 14.5) < 1.2 && y > 5.5 && y < 7) return "#f2e8d8";                              // white ruff
      return null;
    }, "#1a120a", 18, 12);
  }
  function antlion() {
    return shape((x, y) => {
      if (y > 7 && ((x - 8) ** 2) / 49 + ((y - 10) ** 2) / 9 <= 1) return hp(x | 0, y | 0, 86) > 0.7 ? "#f0d896" : "#d8b46a";   // sand mound
      if (Math.hypot(x - 8, y - 6) < 3.2) return y < 5.5 ? "#a86a32" : "#8a5228";                      // head
      if (seg(x, y, 10, 4.5, 14, 1.5).d < 0.8 || seg(x, y, 6, 4.5, 2, 1.5).d < 0.8) return "#5a3014"; // mandibles
      if (Math.hypot(x - 9.4, y - 5.2) < 0.6 || Math.hypot(x - 6.6, y - 5.2) < 0.6) return "#ffe07a";
      return null;
    }, "#3a2410", 16, 12);
  }
  function sandball() {
    return shape((x, y) => (Math.hypot(x - 4, y - 4) < 3.2 ? (x + y < 7 ? "#f0d896" : "#c8a050") : null), "#6a4a1a", 8, 8);
  }
  function mummy() {
    return shape((x, y, ix, iy) => {
      const head = ((x - 7) ** 2) / 12 + ((y - 4.5) ** 2) / 14 <= 1;
      const body = x >= 3 && x <= 11 && y >= 8 && y <= 20;
      const legs = y > 20 && y <= 27.5 && ((x >= 3.5 && x <= 6) || (x >= 8 && x <= 10.5));
      const arm = y >= 10 && y <= 12.5 && x > 11 && x < 14;
      if (!head && !body && !legs && !arm) return null;
      if (head && y > 3.5 && y < 5.2 && (Math.abs(x - 8.5) < 0.8 || Math.abs(x - 5.8) < 0.8)) return "#7aff6a";
      if (head && y > 3 && y < 5.8 && x > 4 && x < 10) return "#3a3024";
      if ((iy + (ix >> 2)) % 3 === 0) return "#b8a682";
      return x < 6 ? "#efe2c0" : "#d8c8a0";
    }, "#4a3e2a", 14, 28);
  }
  function arcticFox() {
    return shape((x, y) => {
      if (seg(x, y, 1, 4, 4, 6.5).d < 1.8) return x < 2 ? "#ffffff" : "#e8eef4";                    // bushy tail
      if (((x - 8) ** 2) / 16 + ((y - 6.5) ** 2) / 4 <= 1) return y > 7 ? "#d8e2ea" : "#f6f8fb";      // body
      if (Math.hypot(x - 12.5, y - 4.5) < 2.2) return "#f6f8fb";                                     // head
      if (x > 13 && x < 15.5 && y > 4 && y < 5.6) return "#f0f4f8";                                  // snout
      if (Math.abs(x - 15.4) < 0.6 && Math.abs(y - 4.6) < 0.6) return "#222";
      if ((Math.abs(x - 11.5) < 0.6 || Math.abs(x - 13.2) < 0.6) && y > 1 && y < 3) return "#e8eef4"; // ears
      if (Math.hypot(x - 13.2, y - 3.8) < 0.5) return "#222";
      if (y > 8 && y < 10 && [5.5, 7.5, 9.5, 11].some((lx) => Math.abs(x - lx) < 0.55)) return "#c8d2dc";
      return null;
    }, "#5a6a78", 16, 10);
  }
  function penguin() {
    return shape((x, y) => {
      const body = ((x - 5) ** 2) / 12 + ((y - 7.5) ** 2) / 25 <= 1;
      if (body && y > 11.5 && y < 12.5 && (x < 3 || x > 7)) return null;
      if (y >= 12 && y <= 13 && ((x > 2.5 && x < 4.5) || (x > 5.5 && x < 7.5))) return "#f0a020";   // feet
      if (!body) return (x > 7.5 && x < 10 && y > 4 && y < 5.4) ? "#f0a020" : null;                  // beak
      if (Math.hypot(x - 6.6, y - 3.8) < 0.6) return "#ffffff";
      if (x > 4.5 && y > 4.5 && ((x - 6) ** 2) / 4 + ((y - 8.5) ** 2) / 14 <= 1) return "#f6f6f6";  // belly
      return "#1e2230";
    }, "#0a0c14", 10, 13);
  }
  function slimeOf(light, dark, out, extra) {
    return shape((x, y, ix, iy) => {
      if (extra) { const e = extra(x, y); if (e) return e; }
      if (y < 4) return null;
      const e = ((x - 8) ** 2) / 49 + ((y - 13) ** 2) / 81;
      if (e <= 1 && y <= 15.5) {
        if (Math.hypot(x - 5.5, y - 7.5) < 1.3) return "#ffffff";
        if ((Math.hypot(x - 6, y - 11) < 0.8) || (Math.hypot(x - 10.5, y - 11) < 0.8)) return out;
        return e > 0.65 ? dark : light;
      }
      return null;
    }, out);
  }
  function wolf() {
    return shape((x, y) => {
      if (seg(x, y, 1, 4, 4, 6).d < 1.3) return "#6a6e78";                                           // tail
      if (((x - 9) ** 2) / 25 + ((y - 6.5) ** 2) / 6.5 <= 1) return y > 7.5 ? "#6a6e78" : "#8a8e98";  // body
      if (Math.hypot(x - 15, y - 4.5) < 2.5) return "#8a8e98";                                       // head
      if (x > 16 && x < 19.5 && y > 4.2 && y < 6.6) return "#7a7e88";                                // snout
      if (Math.abs(x - 19.2) < 0.6 && Math.abs(y - 4.8) < 0.6) return "#111";
      if (Math.abs(x - 14.6) < 0.7 && y > 0.5 && y < 2.6) return "#6a6e78";                          // ear
      if (Math.hypot(x - 15.8, y - 3.8) < 0.6) return "#ff4030";                                     // red eye
      if (y > 8.5 && y < 12.5 && [5, 7, 11.5, 13.5].some((lx) => Math.abs(x - lx) < 0.65)) return "#5a5e68";
      return null;
    }, "#24262c", 20, 13);
  }
  function frog() {
    return shape((x, y) => {
      if (((x - 5) ** 2) / 16 + ((y - 5) ** 2) / 6 <= 1) {
        if (Math.hypot(x - 6.5, y - 3.2) < 0.7) return "#111";
        return y > 5.5 ? "#a8e070" : "#4aa83a";
      }
      if (Math.hypot(x - 6.5, y - 3) < 1.4) return "#4aa83a";
      if (y > 6 && y < 8 && (x < 2.5 || (x > 6.5 && x < 9))) return "#3a8a2a";                        // legs
      return null;
    }, "#163a10", 10, 8);
  }
  function parrot() {
    return shape((x, y) => {
      if (x >= 9.5 && x <= 11.5 && y >= 3 && y <= 5) return "#f0d020";                               // beak
      const body = ((x - 6) ** 2) / 12 + ((y - 5.5) ** 2) / 6 <= 1;
      const head = Math.hypot(x - 8.5, y - 3.5) < 2;
      if (head && Math.hypot(x - 9, y - 3) < 0.55) return "#111";
      if (seg(x, y, 1, 4, 3.5, 6.5).d < 0.9) return "#2a5ad8";                                       // tail
      if (body && y < 5.5 && x < 7) return "#2a5ad8";                                                 // wing
      if (body || head) return y > 6.5 ? "#f0c020" : "#e0302a";
      if ((Math.abs(x - 5.5) < 0.5 || Math.abs(x - 7.5) < 0.5) && y > 7.5 && y < 9.5) return "#555";
      return null;
    }, "#3a1010", 12, 10);
  }
  function hornet() {
    return shape((x, y) => {
      if (((x - 4.5) ** 2) / 4 + ((y - 3) ** 2) / 6 <= 1) return "rgba(220,240,255,0.85)";             // wing
      const abd = ((x - 5) ** 2) / 12 + ((y - 7.5) ** 2) / 6 <= 1;
      if (abd) return Math.floor(x) % 3 === 0 ? "#2a2010" : "#e8b020";
      if (x < 1.6 && Math.abs(y - 8.5) < 0.7) return "#1a1a1a";                                      // stinger
      if (Math.hypot(x - 10, y - 6.5) < 2.3) return Math.hypot(x - 11, y - 6) < 0.8 ? "#c02020" : "#e8b020";
      if (seg(x, y, 11, 4.5, 13, 2).d < 0.5) return "#2a2010";
      return null;
    }, "#2a1a06", 14, 12);
  }
  function stingerShot() {
    return shape((x, y) => { const s = seg(x, y, 1, 4, 7.5, 4); return s.d < 1.5 * (1 - s.t) + 0.2 ? (s.t > 0.6 ? "#1a1a1a" : "#c8a020") : null; }, "#2a1a06", 8, 8);
  }
  // ================================================================ v1.5: doors, giant swords, hook, spelunker
  // simple wooden door, closed (16x32): outline, planks with one seam, a cross bar and a knob
  function doorClosed(doorImg) {
    const base = avgColor(doorImg, [168, 116, 63]);
    const m = rgb(base), d = rgb(mul(base, 0.68)), l = rgb(mix(base, [255, 235, 190], 0.2));
    return shape((x, y, ix, iy) => {
      // flush against the left of its tile (the outline fills column 0)
      if (ix < 1 || ix > 10) return null;
      if (ix === 5) return d;                                       // seam between the two planks
      if (iy === 9 || iy === 22) return d;                          // cross bars
      if (ix === 9 && iy === 16) return "#f0c84a";                  // knob
      return ix === 1 || ix === 6 ? l : m;
    }, "#3a2412", 16, 32);
  }
  // open (16x32): the door seen edge-on, pushed against the right side (mirrored for the left)
  function doorOpen(doorImg) {
    const base = avgColor(doorImg, [168, 116, 63]);
    const m = rgb(base), d = rgb(mul(base, 0.68)), l = rgb(mix(base, [255, 235, 190], 0.2));
    return shape((x, y, ix, iy) => {
      if (ix < 11 || ix > 13) return null;
      if (iy === 9 || iy === 22) return d;
      return ix === 11 ? l : (ix === 13 ? d : m);
    }, "#3a2412", 16, 32);
  }
  // giant swords: long and slender. A thin glowing blade with a dark fuller, an organic vine
  // cross-guard with leaves around a round gem, a long grip and a gem pommel.
  // Each has a 16x16 inventory icon and a tall 17x64 sprite (tip up) used while swinging.
  const hexRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const hexMix = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return "#" + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const sparkle = (x, y, k) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
  // g: { d, m, l, tip, fuller, guard, leaf, leafL, gem, grip, fire }
  function giantBlade(g) {
    return shape((x, y, ix, iy) => {
      const b = seg(x, y, 14.6, 1.4, 5.8, 10.2);                   // blade: tip top-right
      if (b.d <= 0.95) {
        const c = hexMix(g.m, g.tip, Math.max(0, 0.7 - b.t) * 1.2);
        if (g.fire && b.t < 0.6 && sparkle(ix, iy, 3) > 0.7) return "#ffd04a";
        return b.side > 0.3 ? g.l : (b.side < -0.3 ? g.d : c);
      }
      if (Math.hypot(x - 5, y - 11) < 1.05) return g.gem;
      if (seg(x, y, 2.4, 8.4, 7.6, 13.6).d <= 0.7) return g.guard;  // vine guard
      if (Math.hypot(x - 2, y - 7.6) < 1.0 || Math.hypot(x - 8.4, y - 14) < 1.0) return g.leaf;
      if (seg(x, y, 4.4, 11.6, 2.4, 13.6).d <= 0.7) return g.grip;  // grip
      if (Math.hypot(x - 1.6, y - 14.4) < 1.0) return g.gem;        // pommel
      return null;
    }, "#141020");
  }
  const LONG_W = 17, LONG_H = 64, LONG_GRIP = 56;                 // grip point of the tall sprite
  function giantBladeLong(g) {
    const cx = 8.5, top = 0.5, base = 46;
    return shape((x, y, ix, iy) => {
      const dx = x - cx, ax = Math.abs(dx);
      // blade: 3 px wide near the tip, widening slowly to 5 px at the guard, with a sharp point
      if (y >= top && y <= base) {
        const t = (y - top) / (base - top);                         // 0 = tip, 1 = guard
        const hw = t < 0.1 ? 0.3 + 1.7 * (t / 0.1) : 2.0 + 0.6 * ((t - 0.1) / 0.9);
        if (ax <= hw) {
          const glowT = Math.max(0, 1 - t * 1.7);                   // brighter toward the tip
          if (g.fire && t < 0.7 && sparkle(ix, iy, 9) > 0.86) return "#ffe07a";
          if (!g.fire && t < 0.5 && sparkle(ix, iy, 5) > 0.93) return g.tip;
          if (g.runes && ax < 0.6 && t > 0.12 && t < 0.9 && iy % 5 < 2) return iy % 5 ? "#aaffee" : "#5affd8";   // glowing runes
          if (ax < 0.6 && t > 0.1 && t < 0.93) return hexMix(g.fuller, g.m, glowT * 0.4);   // dark fuller groove
          if (dx < -1.4) return hexMix(g.l, g.tip, glowT);
          if (dx > 1.4) return hexMix(g.d, g.m, glowT * 0.6);
          return hexMix(dx < 0 ? g.l : g.m, g.tip, glowT * 0.85);
        }
      }
      // guard: round gem in a dark ring
      const r = Math.hypot(dx, y - 49);
      if (r < 1.3) return ix === 8 && iy === 48 ? "#ffffff" : g.gem;
      if (r < 2.5) return g.guard;
      // vines curling out and up on both sides, with leaves
      const vine = [[2, 48.2, 5, 46.6], [5, 46.6, 6.8, 44], [6.8, 44, 6, 42.4], [2, 50, 5, 51.4], [5, 51.4, 7.4, 50.2], [4.2, 46.9, 3.6, 44.6]];
      for (const v of vine) if (seg(ax, y, v[0], v[1], v[2], v[3]).d < 0.72) return g.guard;
      const leaves = [[7.6, 41.4], [8, 49.4], [3.2, 43.6], [6.2, 52.6], [5.4, 44.6]];
      for (const [lx, ly] of leaves) { const d = Math.hypot(ax - lx, y - ly); if (d < 1.15) return d < 0.6 || dx * (lx - 4) < 0 ? g.leafL : g.leaf; }
      // grip with wraps, then the pommel gem
      if (y > 51 && y < 60 && ax < 1.2) return iy % 3 === 0 ? hexMix(g.grip, "#ffffff", 0.2) : (ax < 0.6 ? g.grip : hexMix(g.grip, "#000000", 0.35));
      const pr = Math.hypot(dx, y - 61.6);
      if (pr < 1.9) return y < 61.6 ? g.gem : hexMix(g.gem, "#000000", 0.45);
      return null;
    }, "#141020", LONG_W, LONG_H);
  }
  // ================================================================ v1.9: underground structures + Bone Colossus
  function spikes() {
    return shape((x, y) => {
      if (y >= 13) return y < 14 ? "#8a909b" : "#5a606b";
      for (const sx of [2.5, 6.5, 10.5, 14]) {
        const h = (13 - y) / 9;
        if (y >= 4 && Math.abs(x - sx) <= (1 - h) * 1.8 + 0.2) return y < 6 ? "#f4f6fa" : (x < sx ? "#d8dce4" : "#8a909b");
      }
      return null;
    }, "#2a2e36");
  }
  function cobweb() {
    return shape((x, y) => {
      const dx = x - 8, dy = y - 8, r = Math.hypot(dx, dy);
      if (r > 10 || r < 0.8) return null;
      const fr = ((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 4)) % 1;
      const spoke = Math.min(fr, 1 - fr) * (Math.PI / 4) * r < 0.55;
      const ring = Math.abs((r % 3.6) - 1.8) > 1.4;
      return spoke || ring ? "rgba(232,236,244,0.8)" : null;
    }, false);
  }
  function crumbleBrick() {
    const cracks = [[3, 1], [4, 2], [4, 3], [5, 4], [5, 5], [11, 9], [12, 10], [12, 11], [13, 12], [10, 11], [9, 12]];
    return tex((x, y) => {
      if (y % 8 === 7 || (x + (Math.floor(y / 8) % 2) * 4) % 8 === 7) return "#3e3e46";
      if (cracks.some(([cx, cy]) => cx === x && cy === y)) return "#24242a";
      const n = hp(x, y, 41); return n > 0.8 ? "#8a8a92" : (n < 0.25 ? "#5e5e66" : "#76767f");
    });
  }
  function glowMushroom() {
    return shape((x, y) => {
      for (const [cx, cy, rx, ry] of [[5, 8, 3.4, 2.6], [11.5, 10.5, 2.6, 2]]) {
        if (y <= cy && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return y < cy - ry * 0.45 ? "#aaf4ff" : "#3ab0f0";
        if (y > cy && y <= 15 && Math.abs(x - cx) < 0.9) return "#d8f4ff";
      }
      return null;
    }, "#0e2a4a");
  }
  function mushroomGrass() {
    return tex((x, y) => {
      const h = 2 + Math.floor(hp(x, 0, 51) * 3);
      if (y < h) return y === h - 1 ? "#2a3a7a" : (hp(x, y, 52) > 0.5 ? "#5a7ae0" : "#4a64c8");
      if (hp(x, y, 53) > 0.93) return "#6ad8ff";
      const n = hp(x, y, 54); return n > 0.7 ? "#6a4a3a" : (n < 0.2 ? "#3e2a20" : "#5a3a2a");
    });
  }
  function mushroomCap() {
    return tex((x, y) => {
      if (y >= 13) return x % 2 ? "#9ab0d8" : "#7a90c0";
      if ([[3, 4], [10, 3], [7, 8], [13, 9]].some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 1.6)) return "#c8f4ff";
      return y < 3 ? "#5a9af0" : "#3a7ad8";
    });
  }
  function mushroomStem() { return tex((x) => (x >= 5 && x <= 10 ? (x < 7 ? "#eef2fa" : (x > 9 ? "#a8b0c8" : "#c8d0e0")) : null)); }
  function bookshelf() {
    const cols = ["#c83a3a", "#3a6ac8", "#3aa85a", "#d8b03a", "#8a3ac8", "#c86a2a", "#2a8a8a"];
    return tex((x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 15 || y === 5 || y === 10) return y === 0 ? "#8a5a2b" : "#5e3a1a";
      const row = Math.floor(y / 5), bk = Math.floor((x - 1) / 2), c = cols[(bk * 3 + row * 5) % cols.length];
      if (y % 5 === 1 && hp(bk, row, 61) > 0.6) return "#2a1a10";               // a shorter book
      return (x - 1) % 2 === 0 ? c : hexMix(c, "#000000", 0.3);
    });
  }
  function pedestalBase(x, y) {
    if (x < 1 || x > 14) return null;
    if (y >= 11) return y < 12 ? "#b8b8c4" : ((Math.floor(x) + Math.floor(y)) % 5 === 0 ? "#6a6a74" : "#8d8d96");
    if (y >= 9 && x >= 3 && x <= 13) return y < 10 ? "#a9a9b3" : "#7a7a83";
    return null;
  }
  function pedestal() { return shape((x, y) => pedestalBase(x, y), "#2a2a32"); }
  function swordPedestal() {
    return shape((x, y, ix, iy) => {
      if (ix >= 7 && ix <= 8 && iy >= 4 && iy <= 9) return ix === 7 ? "#eef4ff" : "#9aa8c8";   // blade, stuck in the stone
      if (iy === 3 && ix >= 5 && ix <= 10) return ix === 5 || ix === 10 ? "#8a6a18" : "#d8b040";
      if (ix >= 7 && ix <= 8 && iy <= 2) return iy === 0 ? "#3a8ae8" : "#5a3a2a";
      return pedestalBase(x, y);
    }, "#1a1a2a");
  }
  function icicle() {
    return shape((x, y) => {
      for (const [sx, len, w] of [[4, 11, 2], [9, 15, 2.6], [13, 7, 1.6]]) {
        if (y <= len && Math.abs(x - sx) <= w * (1 - y / (len + 1)) + 0.3) return x < sx ? "#f0fcff" : "#8ad4f0";
      }
      return null;
    }, "#2a5a7a");
  }
  // Bone Colossus art. Light comes from the top left; bone runs highlight -> base -> mid -> shadow -> deep.
  const BONE = ["#fffaf0", "#ece4cf", "#d6cdb4", "#b3a88e", "#8f846c"];
  const boneShade = (v) => BONE[Math.max(0, Math.min(4, Math.round(v)))];
  // skull: domed cranium, heavy brow, deep angry eye sockets with ember pupils, cheekbones, nose, upper teeth
  function colossusSkull() {
    const cx = 24;
    return shape((x, y, ix, iy) => {
      const nx = (x - cx) / 21, ny = (y - 16) / 15;
      const cran = nx * nx + ny * ny <= 1 && y < 29;
      const maxilla = y >= 24 && y <= 37 && Math.abs(x - cx) <= 14 - (y - 24) * 0.35;
      if (!cran && !maxilla) return null;
      if (y >= 33 && Math.abs(x - cx) <= 10.5) return (ix - 14) % 3 === 2 ? "#2a1c18" : (y > 36 ? "#d8cfb6" : "#f6f0dc");   // teeth
      for (const side of [-1, 1]) {
        const ex = cx + side * 9, ey = 20, tilt = (y - ey) + (x - ex) * side * -0.3;   // inner corners lower: angry
        const e = ((x - ex) / 6) ** 2 + (tilt / 4.6) ** 2;
        if (e <= 1) {
          const p = Math.hypot(x - (ex - side * 0.5), y - (ey + 0.8));
          if (p < 1.1) return "#ffe0b0";
          if (p < 2.2) return "#ff4a26";
          if (p < 3.0) return "#7a1410";
          return "#140c10";
        }
        if (e <= 1.6 && y < ey) return BONE[3];                               // heavy brow over the socket
        if (e <= 1.45) return BONE[4];                                        // socket rim
      }
      if (y >= 25 && y <= 31 && Math.abs(x - cx) <= (y - 24) * 0.55 && !(Math.abs(x - cx) < 0.6 && y < 29)) return "#140c10";   // nose
      if (Math.abs(x - cx - 7) < 0.7 && y > 2 && y < 9) return BONE[4];      // a crack in the dome
      if (Math.abs(x - cx - 8 - (y - 8) * 0.5) < 0.6 && y >= 8 && y < 12) return BONE[4];
      if (y >= 25 && y <= 29 && Math.abs(Math.abs(x - cx) - 15) < 2.2) return BONE[3];   // cheekbones
      const n = hp(ix, iy, 91) > 0.92 ? 0.7 : 0;
      return boneShade(1.4 + nx * 1.3 + ny * 1.6 + n);
    }, "#1e1814", 48, 40);
  }
  // lower jaw (opens and closes), with its own row of teeth
  function colossusJaw() {
    const cx = 17;
    return shape((x, y, ix, iy) => {
      const half = 14 - Math.max(0, y - 4) * 1.1;
      if (Math.abs(x - cx) > half || y > 12) return null;
      if (y < 3 && Math.abs(x - cx) <= 9.5) return (ix - 8) % 3 === 2 ? null : "#f0e8d2";
      if (y < 3) return null;
      if (Math.abs(x - cx) < half - 3 && y < 6) return "#2a1c18";             // inside of the mouth
      return boneShade(1.6 + (y - 6) / 4 + (x - cx) / 14);
    }, "#1e1814", 34, 13);
  }
  // ribcage: spine, collarbones, sternum and six curved ribs; open = spread wide for the enraged phase
  function colossusRibs(open) {
    const W = open ? 60 : 48, cx = W / 2;
    return shape((x, y, ix, iy) => {
      if (Math.abs(x - cx) < 2.6) return (iy % 6 === 5) ? BONE[4] : boneShade(2 + (x - cx) / 3);     // spine
      if (y < 5 && Math.abs(y - 3 - Math.abs(x - cx) * 0.06) < 1.3 && Math.abs(x - cx) < cx - 3) return boneShade(1 + (y - 2));  // collarbones
      if (!open && Math.abs(x - cx) < 3.2 && y > 5 && y < 25) return boneShade(1 + (x - cx) / 4);    // sternum
      for (let i = 0; i < 6; i++) {
        const cy = 12 + i * 5.5, rx = (open ? 27 : 21) - i * 1.4, ry = open ? 4 : 6.5;
        const ax = Math.abs(x - cx);
        if (open && ax < 6) continue;
        const d = (ax / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (y <= cy + 1.5 && Math.abs(d - 1) < 0.26 / (1 + i * 0.05)) return boneShade(1.2 + (y - cy + ry) / ry * 1.4 + (x - cx) / W);
      }
      return null;
    }, "#1e1814", W, 42);
  }
  function colossusVert() {
    return shape((x, y) => {
      if (Math.abs(x - 7) <= 4.5 && y >= 1 && y <= 7) return boneShade(1 + (y - 1) / 3 + (x - 7) / 6);
      if (Math.abs(x - 7) <= 6.5 && y >= 3 && y <= 5) return BONE[3];
      return null;
    }, "#1e1814", 14, 9);
  }
  // a long limb bone, lying horizontally (drawn rotated and stretched between joints)
  function colossusBone() {
    return shape((x, y) => {
      for (const [kx, ky] of [[4, 3], [4, 7], [36, 3], [36, 7]]) if (Math.hypot(x - kx, y - ky) < 3.2) return boneShade(1 + (y - 2) / 3);
      if (x >= 4 && x <= 36 && y >= 3 && y <= 7) return boneShade(0.8 + (y - 3) * 0.6);
      return null;
    }, "#1e1814", 40, 10);
  }
  // open hand (palm toward you, fingers up, thumb on the left) and a clenched fist
  function colossusHand() {
    return shape((x, y, ix, iy) => {
      const fingers = [[7, 3, 4], [12, 1, 4], [17, 1, 4], [22, 4, 4]];
      for (const [fx, top, w] of fingers) {
        if (x >= fx && x < fx + w && y >= top && y < 15) {
          if (y < top + 2) return x < fx + 1.5 || x >= fx + w - 1.5 ? null : BONE[3];   // pointed claw tip
          if (iy === top + 5 || iy === top + 9) return BONE[4];                          // knuckle joints
          return boneShade(0.8 + (x - fx) / w * 1.6);
        }
      }
      if (seg(x, y, 7, 19, 2.5, 10).d < 2.2) return boneShade(1 + (x - 2) / 6 + (seg(x, y, 7, 19, 2.5, 10).t > 0.5 ? 0.6 : 0));   // thumb
      if (x >= 6 && x < 27 && y >= 13 && y < 27 && !(y > 24 && (x < 9 || x > 24))) {
        if (y >= 23) return boneShade(2.6 + (iy % 2));                                    // wrist bones
        return boneShade(1.2 + (x - 6) / 21 * 1.6 + (y - 13) / 14);
      }
      return null;
    }, "#1e1814", 32, 30);
  }
  function colossusFist() {
    return shape((x, y, ix, iy) => {
      const inBox = x >= 3 && x < 28 && y >= 5 && y < 24 && !((x < 5 || x > 26) && (y < 7 || y > 22));
      for (let k = 0; k < 4; k++) if (Math.hypot(x - (7 + k * 6), y - 6) < 3) return BONE[1 + (k % 2)];   // knuckles
      if (seg(x, y, 4, 17, 15, 14).d < 2.2) return boneShade(1.2 + (y - 13) / 4);         // thumb across the front
      if (!inBox) return null;
      if (iy === 11 && ix > 4) return BONE[4];
      if ((ix - 4) % 6 === 0 && iy < 11) return BONE[4];
      return boneShade(1.3 + (x - 3) / 25 + (y - 5) / 10);
    }, "#1e1814", 30, 26);
  }
  function boneShard() { return shape((x, y) => (seg(x, y, 1.5, 4, 6.5, 4).d < 1.05 ? (x < 3 ? "#fff8e8" : "#ece6d4") : null), "#2a2420", 8, 8); }
  // a rolling ground shockwave (moving right; flipped when it rolls left)
  function shockwave() {
    return shape((x, y) => {
      const e = ((x - 9) / 9) ** 2 + ((y - 13) / (12 - Math.max(0, x - 12) * 0.9)) ** 2;
      if (y > 13 || e > 1) return null;
      return e > 0.7 ? "#f4ead0" : (e > 0.4 ? "#c8b48a" : "#8a7458");
    }, "#2a2014", 20, 14);
  }
  function fallingBone() {
    return shape((x, y) => {
      for (const [kx, ky] of [[3, 3], [7, 3], [3, 19], [7, 19]]) if (Math.hypot(x - kx, y - ky) < 2.6) return BONE[1];
      if (x >= 3 && x <= 7 && y >= 3 && y <= 19) return x < 5 ? BONE[0] : BONE[2];
      return null;
    }, "#1e1814", 10, 22);
  }
  function boneMark() {
    return shape((x, y, ix) => (y >= 3 && (Math.abs(x - 8) < 7 - (5 - y) * 1.5) && (ix + y) % 3 !== 0 ? (y > 4 ? "#a02a1a" : "#ff6a3a") : null), false, 16, 6);
  }
  // buckets: iron pail with a handle, optionally full of water or lava
  function bucketIcon(fill, shine) {
    return shape((x, y) => {
      if (y >= 6 && y <= 14 && Math.abs(x - 8) <= 5 - (y - 6) * 0.22) {
        if (fill && y < 8.5) return y < 7 ? shine : fill;
        if (y === 6.5 || y === 13.5) return "#5a606b";
        return x < 7 ? "#d8dce4" : (x > 10 ? "#7a808b" : "#a8aeb8");
      }
      const r = Math.hypot(x - 8, (y - 6.5) * 1.15);
      if (y < 6.5 && r > 4.6 && r < 5.6) return "#5a606b";
      return null;
    }, "#2a2e36");
  }
  // ================================================================ v1.15: Eye King boss
  // the Eye King, looking right (rotated toward its target): veined eyeball, red iris, trailing nerves.
  // maw = the enraged second phase: the iris tears open into a fanged mouth.
  function giantEye(maw) {
    const cx = 26, cy = 24, R = 18;
    return shape((x, y, ix, iy) => {
      const d = Math.hypot(x - cx, y - cy);
      if (d > R) {
        for (const [ty, ph] of [[17, 0], [24, 1.7], [31, 3.1]]) {          // optic nerves trailing behind
          const yy = ty + Math.sin(x * 0.55 + ph) * 1.6;
          if (x < cx - 11 && x > 1 && Math.abs(y - yy) < 1.4 - (cx - 11 - x) * 0.04) return ix % 3 ? "#a8203a" : "#6a0e22";
        }
        return null;
      }
      const fx = cx + 9, df = Math.hypot(x - fx, y - cy);
      if (!maw) {
        if (df < 2.8) return "#0c0306";
        if (df < 3.6) return "#3a0a10";
        if (df < 7.6) { const a = Math.atan2(y - cy, x - fx); return Math.abs(Math.sin(a * 6)) < 0.25 ? "#ff6a4a" : (df < 5.4 ? "#d8302a" : "#8a1a1a"); }
        if (df < 8.4) return "#4a0a10";
      } else {
        const mx = (x - (cx + 8)) / 8.5, my = (y - cy) / 10, e = mx * mx + my * my;
        if (e < 1) {
          const edge = 10 * Math.sqrt(Math.max(0, 1 - mx * mx));
          if (Math.abs(y - cy) > edge - 3.2 && (ix % 3) !== 0) return iy < cy ? "#fff6e8" : "#e8dcc8";   // fangs
          return e < 0.45 ? "#160306" : "#4a0a14";
        }
        if (e < 1.25) return "#8a1028";
      }
      if (d > 8 && Math.abs(Math.sin(Math.atan2(y - cy, x - cx) * 5 + d * 0.45)) < 0.09) return "#c8304a";   // veins
      const s = (x - cx) * -0.035 + (y - cy) * 0.045 + (d / R) * 0.6;
      return s < 0.1 ? "#fff4f0" : (s < 0.45 ? "#f0d8d0" : (s < 0.8 ? "#d0a8a8" : "#9a6a70"));
    }, "#2a0810", 48, 48);
  }
  function eyeBolt() {
    return shape((x, y) => { const d = Math.hypot(x - 4, y - 4); return d < 1.5 ? "#fff0f0" : (d < 3.4 ? "#ff3a4a" : null); }, "#4a0810", 8, 8);
  }
  function eyeArtifact() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 8);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; if (Math.hypot(x - 8 - Math.cos(a) * 7, y - 8 - Math.sin(a) * 7) < 1.1) return "#c8a030"; }
      if (d < 1.6) return "#ff3a2a";
      if (d < 3) return "#3a0a20";
      if (d < 4.6) return x + y < 14 ? "#d8c8e8" : "#a890b8";
      if (d < 6) return x + y < 14 ? "#f0d060" : "#a87818";
      return null;
    }, "#2a1808");
  }
  function eyeStaff() {
    return shape((x, y) => {
      const d = Math.hypot(x - 11.5, y - 4.5);
      if (d < 1.4) return "#100408";
      if (d < 2.4) return "#d8302a";
      if (d < 3.6) return x + y < 15 ? "#fff4f0" : "#d0a8a8";
      if (seg(x, y, 2, 14, 9.5, 6.5).d < 0.9) return x < 5 ? "#5a3a1a" : "#8a5a2b";
      if (seg(x, y, 8.5, 5, 7, 2.5).d < 0.6 || seg(x, y, 10, 8, 13, 9.5).d < 0.6) return "#a8203a";
      return null;
    }, "#1a0a08");
  }

  // ================================================================ v1.16: progression
  // Lava Rock: dark basalt with glowing magma cracks (the Underworld's lid)
  function lavaRock() {
    return tex((x, y) => {
      const crack = Math.abs(Math.sin(x * 0.9 + y * 0.35) + Math.sin(y * 1.3 - x * 0.2)) < 0.22;
      if (crack) return hp(x, y, 77) > 0.4 ? "#ff7a1e" : "#c83a12";
      const n = hp(x, y, 78);
      return n > 0.8 ? "#5a3a30" : (n < 0.25 ? "#24140e" : "#3a221a");
    });
  }
  function ancientBone() {
    return shape((x, y) => {
      const s = seg(x, y, 3.5, 12.5, 12.5, 3.5);
      for (const [kx, ky] of [[2.5, 11.5], [4.5, 13.5], [11.5, 2.5], [13.5, 4.5]]) if (Math.hypot(x - kx, y - ky) < 1.7) return "#e6dec8";
      if (s.d < 1.3) return Math.abs(s.t - 0.5) < 0.12 ? "#5affd8" : (s.side > 0 ? "#b3a88e" : "#f4eedc");   // a glowing rune band
      return null;
    }, "#1e1814");
  }
  function cursedFragment() {
    return shape((x, y) => {
      const inShard = Math.abs(x - 8) * 1.4 + Math.abs(y - 8) * 0.9 < 7 && !(y > 11 && x > 9);
      if (!inShard) return null;
      const d = Math.hypot(x - 8, y - 8);
      if (d < 1.2) return "#100408";
      if (d < 2.4) return "#ff3a3a";
      return x + y < 15 ? "#c84a6a" : "#5a0a28";
    }, "#1a0408");
  }
  function ancientCompass() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 8.5);
      if (d > 6.6) return null;
      if (d > 5.4) return x + y < 16 ? "#e8c060" : "#8a6a18";                       // brass rim
      if (seg(x, y, 8, 8.5, 11, 4.5).d < 0.8) return "#e03a2a";                     // needle (points at the shrine)
      if (seg(x, y, 8, 8.5, 5, 12.5).d < 0.8) return "#dfe6ff";
      if (d < 1) return "#2a1a08";
      return Math.abs(x - 8) < 0.5 || Math.abs(y - 8.5) < 0.5 ? "#b8a878" : "#f0e6c8";
    }, "#2a1a08");
  }
  function ancientSkull() {
    return shape((x, y) => {
      const cr = ((x - 8) / 6.2) ** 2 + ((y - 7) / 5.6) ** 2 <= 1;
      const jaw = y >= 11 && y <= 14 && Math.abs(x - 8) <= 4;
      if (!cr && !jaw) return null;
      for (const ex of [5.5, 10.5]) if (Math.hypot(x - ex, y - 8) < 1.6) return Math.hypot(x - ex, y - 8) < 0.7 ? "#5affd8" : "#140c10";
      if (jaw && y === 12 && Math.floor(x) % 2 === 0) return "#140c10";
      if (Math.abs(x - 8) < 0.6 && y > 2 && y < 6) return "#5affd8";                 // rune
      return x + y < 14 ? "#fffaf0" : "#d6cdb4";
    }, "#1e1814");
  }

  // ================================================================ v1.19: Hell Sanctum + the Abyssal Wall
  function coin() {
    return shape((x, y) => {
      const d = Math.hypot((x - 8) / 1.0, (y - 8) / 1.1);
      if (d > 6) return null;
      if (d > 4.9) return x + y < 16 ? "#ffe08a" : "#a87818";
      if (Math.abs(x - 8) < 0.6 && y > 5 && y < 11) return "#c8941a";              // a stamped mark
      return x + y < 15 ? "#fff1a6" : "#f0c040";
    }, "#5a3a08");
  }
  function abyssSeal() {
    return tex((x, y) => {
      const rune = (x === 3 && y > 2 && y < 13) || (x === 12 && y > 2 && y < 13) || (y === 3 && x > 3 && x < 12) || (y === 12 && x > 3 && x < 12) ||
                   (Math.abs(x - y) < 1 && x > 4 && x < 11) || (Math.abs(x + y - 15) < 1 && x > 4 && x < 11);
      if (rune) return hp(x, y, 81) > 0.3 ? "#ff3a2a" : "#ff8a4a";
      const n = hp(x, y, 82); return n > 0.8 ? "#3a1a22" : (n < 0.2 ? "#120608" : "#22100e");
    });
  }
  function hellPlatform() {
    const { c, g } = canvas();
    g.fillStyle = "#9a3a30"; g.fillRect(0, 0, 16, 1);
    g.fillStyle = "#6a2222"; g.fillRect(0, 1, 16, 3);
    g.fillStyle = "#2a0c0c"; g.fillRect(0, 4, 16, 1); g.fillRect(7, 1, 1, 3); g.fillRect(15, 1, 1, 3);
    g.fillStyle = "#ff7a1e"; g.fillRect(3, 2, 1, 1); g.fillRect(11, 3, 1, 1);
    return c;
  }
  function relicOfBones() {
    return shape((x, y) => {
      if (seg(x, y, 2.5, 13.5, 13.5, 2.5).d < 1 || seg(x, y, 2.5, 2.5, 13.5, 13.5).d < 1) return "#d6cdb4";   // crossed bones
      const d = Math.hypot(x - 8, y - 7.5);
      if (d < 4.3) {
        if (Math.hypot(x - 6.4, y - 7.5) < 1.1 || Math.hypot(x - 9.6, y - 7.5) < 1.1) return "#5affd8";
        return x + y < 15 ? "#fffaf0" : "#e6dec8";
      }
      if (y > 10.5 && y < 13 && Math.abs(x - 8) < 2.6) return Math.floor(x) % 2 ? "#e6dec8" : "#140c10";
      return null;
    }, "#1e1814");
  }
  function cursedVoidIris() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 8);
      if (d > 6.5) return null;
      if (d < 1.6) return "#000000";
      if (d < 3.6) { const a = Math.atan2(y - 8, x - 8); return Math.abs(Math.sin(a * 5)) < 0.3 ? "#e08aff" : "#7a2ab8"; }
      if (d < 4.4) return "#2a0a3a";
      return x + y < 15 ? "#4a2a5a" : "#1a0a24";
    }, "#0a0410");
  }
  function moltenAbyssCore() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 8);
      if ((Math.abs(x - 8) < 0.7 || Math.abs(y - 8) < 0.7 || Math.abs(x - y) < 0.7 || Math.abs(x + y - 16) < 0.7) && d > 3.5 && d < 7) return "#3a2a52";   // obsidian cage
      if (d < 1.4) return "#fffbe0";
      if (d < 3) return "#ffd04a";
      if (d < 4.6) return "#ff6a1e";
      if (d < 5.2) return "#8a1a0a";
      return null;
    }, "#1a0a08");
  }
  function abyssalCompass() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 8.5);
      if (d > 6.6) return null;
      if (d > 5.4) return x + y < 16 ? "#6a2a2a" : "#2a0c0c";
      if (seg(x, y, 8, 8.5, 11, 4.5).d < 0.8) return "#ff5a2a";
      if (seg(x, y, 8, 8.5, 5, 12.5).d < 0.8) return "#6a6a74";
      return d < 1 ? "#ffd04a" : "#1a0a0e";
    }, "#0a0204");
  }
  function abyssalRepeater() { return bow("#ffb04a", { m: "#6a1418", l: "#c84a3a", d: "#2a0608" }); }
  function infernalEye() {
    const cx = 18, cy = 18;
    return shape((x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      if (d > 16) return null;
      const df = Math.hypot(x - (cx + 7), y - cy);
      if (df < 2.4) return "#140404";
      if (df < 6.4) { const a = Math.atan2(y - cy, x - cx - 7); return Math.abs(Math.sin(a * 6)) < 0.25 ? "#ffe08a" : (df < 4.4 ? "#ff7a1e" : "#c8301a"); }
      if (d > 7 && Math.abs(Math.sin(Math.atan2(y - cy, x - cx) * 5 + d * 0.5)) < 0.1) return "#c8203a";
      const s = (x - cx) * -0.04 + (y - cy) * 0.05 + d / 16 * 0.6;
      return s < 0.15 ? "#ffe0d0" : (s < 0.5 ? "#e8b0a0" : (s < 0.85 ? "#b87060" : "#7a3a30"));
    }, "#2a0808", 36, 36);
  }
  function abyssLeech() {
    return shape((x, y) => {
      for (let k = 0; k < 4; k++) if (Math.hypot(x - (3 + k * 3), y - 5 - Math.sin(k) * 0.8) < 2.4 - k * 0.2) return k === 3 ? "#ff5a3a" : (k % 2 ? "#8a1a28" : "#a8283a");
      return null;
    }, "#2a0408", 14, 10);
  }
  function hellBolt() { return shape((x, y) => { const d = Math.hypot(x - 4, y - 4); return d < 1.4 ? "#fffbe0" : (d < 3.4 ? "#ff6a1e" : null); }, "#4a0a04", 8, 8); }
  // the Abyssal Wall in pixel art. Both flesh tiles repeat seamlessly down the wall (period 32).
  const FLESH = ["#1e0408", "#34080e", "#4e0c16", "#6a1420", "#88202a", "#a83038", "#c8484c", "#e8706a"];
  const fl = (i) => FLESH[Math.max(0, Math.min(FLESH.length - 1, i))];
  const P32 = Math.PI * 2 / 32;
  const texWH = (fn, w, h) => shape((x, y, ix, iy) => fn(ix, iy), false, w, h);
  // ---- the Abyssal Wall as ONE creature: a full-height body (96x320) with a lumpy organic front edge, the eye
  // sockets and the mouth built into the flesh. The eyeballs and the mouth's opening are drawn into them live.
  // WallArt is shared with mobs.js so the weak points sit exactly in their sockets.
  const WALL_W = 96, WALL_H = 320, EDGE = 80;
  const WALL_FEATURES = { eyes: [70, 238], maw: 154 };
  function wallEdge(y) {
    let e = EDGE - 4 + Math.sin(y * 0.045) * 4 + Math.sin(y * 0.11 + 1) * 2.5 + Math.sin(y * 0.31 + 2) * 1;
    for (const fy of WALL_FEATURES.eyes) e += 9 * Math.exp(-(((y - fy) / 24) ** 2));    // the eyes sit on swellings
    e += 11 * Math.exp(-(((y - WALL_FEATURES.maw) / 30) ** 2));                        // so does the mouth
    return e;
  }
  const eyeSocket = (fy) => ({ cx: Math.round(wallEdge(fy) - 17), cy: fy, r: 13 });
  const mawSpot = () => ({ cx: Math.round(wallEdge(WALL_FEATURES.maw) - 19), cy: WALL_FEATURES.maw, rx: 15, ry: 21 });
  window.WallArt = { W: WALL_W, H: WALL_H, EDGE, eyes: WALL_FEATURES.eyes.map(eyeSocket), maw: mawSpot() };
  function wallBody(enraged) {
    const eyes = WallArt.eyes, mw = WallArt.maw;
    return shape((x, y, ix, iy) => {
      const edge = wallEdge(y), d = edge - x;
      if (d < 0) return null;
      for (const s of eyes) {                                    // eye sockets: a fleshy fold around a dark hollow
        const r = Math.hypot(x - s.cx, y - s.cy);
        if (r < s.r) return "#120306";
        if (r < s.r + 4) return r < s.r + 1.5 ? "#2a060c" : (y < s.cy ? fl(5) : fl(3));
      }
      const me = ((x - mw.cx) / mw.rx) ** 2 + ((y - mw.cy) / mw.ry) ** 2;
      if (me < 1) return "#120306";                                // the mouth cavity (lips + teeth drawn live)
      if (me < 1.5) return me < 1.12 ? "#2a060c" : (y < mw.cy ? fl(6) : fl(4));  // thick lips
      // flesh: lit at the rim, darker the deeper in; creases and veins
      if (d < 1.5) return fl(7);
      if (d < 4) return fl(6);
      const crease = Math.abs(Math.sin(y * 0.09 + x * 0.05) + Math.sin(y * 0.031 - x * 0.08) * 0.8);
      const vein = Math.abs(Math.sin(y * 0.13 + Math.sin(x * 0.2) * 1.6) * Math.cos(x * 0.07 + y * 0.01));
      let v = 1 + Math.min(4.2, (x / edge) * 4.2) + Math.sin(y * 0.2 + x * 0.15) * 0.35;
      if (vein < 0.07 && x > 14) return enraged ? (ix % 2 ? "#ff8a5a" : "#ffb070") : fl(Math.round(v) + 2);
      if (crease < 0.1 && x > 10) return fl(Math.round(v) - 2);
      if (hp(ix, iy, 94) > 0.95) return fl(Math.round(v) + 1);
      return fl(Math.round(v));
    }, "#14040a", WALL_W, WALL_H);
  }
  function fleshMass() {                         // 32x32 tile: the dark mass of flesh behind the wall
    return texWH((x, y) => {
      const lump = Math.sin(x * P32 * 2) * Math.sin(y * P32 * 2) + Math.sin((x + y) * P32) * 0.5;
      if (lump > 0.85) return fl(2);
      if (lump > 0.4) return fl(1);
      return hp(x, y, 92) > 0.96 ? fl(2) : fl(0);
    }, 32, 32);
  }
  // the mouth's opening, drawn into the cavity: lips meet when closed; open shows the throat and fangs
  function wallMouth(open) {
    const W2 = 32, H2 = 44, cx = 16, cy = 22, half = [1.5, 9, 18][open];
    return shape((x, y, ix, iy) => {
      const e = ((x - cx) / 15.5) ** 2 + ((y - cy) / 21.5) ** 2;
      if (e > 1) return null;
      const lim = half * Math.sqrt(Math.max(0, 1 - ((x - cx) / 15.5) ** 2));
      const dy = Math.abs(y - cy);
      if (dy > lim) return y < cy ? fl(5) : fl(4);                 // lip flesh covering the rest
      if (open && dy > lim - 4 && (ix % 4) < 2 && Math.abs(x - cx) < 12) return y < cy ? "#fff2dc" : "#e6d6b8";   // fangs
      return dy < lim * 0.5 ? "#0a0204" : "#2a0408";                 // throat
    }, false, W2, H2);
  }

  // altar pedestal (empty: a faint glyph of the artifact it wants; full: the artifact, glowing)
  function altarTile(art, full) {
    const { c, g } = canvas();
    g.fillStyle = "#1a0a0a"; g.fillRect(2, 9, 12, 7);
    g.fillStyle = "#4a2a2a"; g.fillRect(3, 10, 10, 6);
    g.fillStyle = "#6a3a32"; g.fillRect(3, 10, 10, 1); g.fillRect(1, 15, 14, 1);
    g.fillStyle = full ? "#ffd04a" : "#8a4a3a"; g.fillRect(5, 12, 6, 1);
    g.globalAlpha = full ? 1 : 0.25;
    g.drawImage(art, 2, -2, 12, 12);
    g.globalAlpha = 1;
    return c;
  }

  const GIANTS = {
    greatblade:    { d: "#5a6270", m: "#b4bac4", l: "#eef1f6", tip: "#ffffff", fuller: "#3e4654", guard: "#3a2a1e", leaf: "#4a9a34", leafL: "#9ad860", gem: "#3a8ae8", grip: "#4a3424" },
    titanClaymore: { d: "#4a5878", m: "#9aa8c8", l: "#e8f0ff", tip: "#ffffff", fuller: "#34405e", guard: "#8a6a18", leaf: "#d8a830", leafL: "#fff1a6", gem: "#e03a3a", grip: "#3a2a4a" },
    ancientBlade:  { d: "#2a6a6a", m: "#6ad8c8", l: "#d8fff6", tip: "#ffffff", fuller: "#16323c", guard: "#8a6a18", leaf: "#3ad8a8", leafL: "#c8fff0", gem: "#5affd8", grip: "#2a2040", runes: true },
    doombringer:   { d: "#5a1a14", m: "#c84a2a", l: "#ff9a4a", tip: "#fff2a0", fuller: "#2a0e10", guard: "#1e1416", leaf: "#e8501e", leafL: "#ffc04a", gem: "#ff8a1e", grip: "#2a1a1a", fire: true }
  };
  function grapplingHook() {
    return shape((x, y) => {
      const r = Math.hypot(x - 11, y - 5);
      if (r > 2.6 && r < 4.2 && !(x < 11 && y > 5)) return "#c8ccd4";
      if (seg(x, y, 11, 5, 11, 1).d < 0.7) return "#8a909b";
      for (let i = 0; i < 4; i++) if (Math.hypot(x - (3 + i * 1.8), y - (14 - i * 2.2)) < 1.1) return i % 2 ? "#5a606b" : "#9aa0ab";
      return null;
    });
  }
  // the flying hook head, pointing right (rotated to its direction)
  function hookHead() {
    return shape((x, y) => {
      if (seg(x, y, 0.5, 4, 5, 4).d < 0.8) return "#8a909b";
      if (seg(x, y, 5, 4, 7.5, 1.5).d < 0.75 || seg(x, y, 5, 4, 7.5, 6.5).d < 0.75) return "#e0e4ec";
      return null;
    }, "#2a2e36", 8, 8);
  }
  // craftable storage chest: darker wood, iron bands and corners, silver lock (different from loot chests)
  function storageChest() {
    return shape((x, y) => {
      if (x < 1 || x > 15 || y < 4 || y > 15) return null;
      if (y >= 4 && y < 5.5) return "#4e3418";                                        // lid top edge
      if (y >= 7.5 && y < 9) return "#5a606b";                                        // iron band
      if (Math.abs(x - 8) < 1.5 && y >= 8 && y <= 11) return "#e8ecf2";              // lock
      if ((x < 2.5 || x > 13.5) && (y < 7 || y > 13)) return "#8a909b";               // iron corners
      if (y < 7.5) return "#7a5228";                                                  // lid
      return (Math.floor(y) % 3 === 0) ? "#5e3e1e" : "#8a5e30";
    });
  }
  function spelunkerCharm() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 9);
      if (r < 4.5) return r < 2 ? "#fff6c0" : (x + y < 16 ? "#f0c84a" : "#c8942a");
      if (seg(x, y, 8, 4.5, 8, 1.5).d < 0.8) return "#8a909b";
      if (r < 6.5 && ((Math.atan2(y - 9, x - 8) + 7) % 1.05) < 0.3) return "#fff3a0";
      return null;
    }, "#3a2a0a");
  }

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
    fireball:   ["Fireball.png"],
    // ---- v1.4 biomes ----
    sand: ["Sand.png"], sandstone: ["Sandstone.png"], snow: ["Snow.png"], ice: ["Ice.png"], mud: ["Mud.png"],
    jungleGrass: ["JungleGrass.png"], boreal: ["BorealTrunk.png"], mahogany: ["MahoganyTrunk.png"],
    cactus: ["Cactus.png"], cactusTop: ["CactusTop.png"], cactusArm: ["CactusArm.png"],
    borealPlank: ["BorealPlank.png"], mahoganyPlank: ["MahoganyPlank.png"], cactusBlock: ["CactusBlock.png"], sandstoneBrick: ["SandstoneBrick.png"],
    sandstoneWall: ["SandstoneWall.png"], snowWall: ["SnowWall.png"], iceWall: ["IceWall.png"], mudWall: ["MudWall.png"],
    borealWall: ["BorealWall.png"], mahoganyWall: ["MahoganyWall.png"], sandstoneBrickWall: ["SandstoneBrickWall.png"],
    oakCanopy: ["OakCanopy.png"], oakCanopy2: ["OakCanopy2.png"], pineCanopy: ["PineCanopy.png"], pineCanopy2: ["PineCanopy2.png"],
    jungleCanopy: ["JungleCanopy.png"], jungleCanopy2: ["JungleCanopy2.png"],
    oakBranch: ["OakBranch.png"], jungleBranch: ["JungleBranch.png"], borealTwig: ["BorealTwig.png"],
    oakRoots: ["OakRoots.png"], borealRoots: ["BorealRoots.png"], mahoganyRoots: ["MahoganyRoots.png"],
    tallGrass: ["TallGrass.png"], flowerRed: ["FlowerRed.png"], flowerYellow: ["FlowerYellow.png"], flowerBlue: ["FlowerBlue.png"],
    flowerPink: ["FlowerPink.png"], flowerWhite: ["FlowerWhite.png"], pebble: ["Pebbles.png"], log: ["FallenLog.png"],
    dryShrub: ["DryShrub.png"], snowShrub: ["FrostyShrub.png"], junglePlant: ["JungleFern.png"], vine: ["Vine.png"],
    vineItem: ["VineItem.png"], borealWood: ["BorealWood.png"], mahoganyWood: ["RichMahogany.png"], cactusItem: ["CactusItem.png"],
    stinger: ["Stinger.png"], antlionMandible: ["AntlionMandible.png"], ancientCloth: ["AncientCloth.png"], fur: ["Fur.png"], frostCore: ["FrostCore.png"],
    cactusPick: ["CactusPickaxe.png"], cactusSword: ["CactusSword.png"], mandibleBlade: ["MandibleBlade.png"], iceBlade: ["IceBlade.png"], jungleSpear: ["JungleSpear.png"],
    scorpion: ["Scorpion.png"], vulture: ["Vulture.png"], antlion: ["Antlion.png"], sandball: ["SandBall.png"], mummy: ["Mummy.png"],
    arcticFox: ["ArcticFox.png"], penguin: ["Penguin.png"], iceSlime: ["IceSlime.png"], wolf: ["Wolf.png"], frog: ["Frog.png"],
    parrot: ["Parrot.png"], jungleSlime: ["JungleSlime.png"], hornet: ["Hornet.png"], stingerShot: ["StingerShot.png"],
    // ---- v1.5 ----
    doorClosed: ["DoorClosed.png"], doorOpen: ["DoorOpen.png"],
    greatblade: ["Greatblade.png"], titanClaymore: ["TitanClaymore.png"], doombringer: ["Doombringer.png"],
    ancientBlade: ["AncientBlade.png"], ancientBladeLong: ["AncientBladeLong.png"],
    greatbladeLong: ["GreatbladeLong.png"], titanClaymoreLong: ["TitanClaymoreLong.png"], doombringerLong: ["DoombringerLong.png"],
    grapplingHook: ["GrapplingHook.png"], hookHead: ["HookHead.png"], spelunkerCharm: ["SpelunkerCharm.png"],
    storageChest: ["StorageChest.png"],
    // ---- v1.9 ----
    spikes: ["Spikes.png"], cobweb: ["Cobweb.png"], crumbleBrick: ["CrackedBrick.png"], glowMushroom: ["GlowingMushroom.png"],
    mushroomGrass: ["MushroomGrass.png"], mushroomCap: ["MushroomCap.png"], mushroomStem: ["MushroomStem.png"],
    bookshelf: ["Bookshelf.png"], swordPedestal: ["SwordPedestal.png"], pedestal: ["Pedestal.png"], icicle: ["Icicle.png"],
    lavaRock: ["LavaRock.png"], ancientBone: ["AncientBone.png"], cursedFragment: ["CursedEyeFragment.png"], ancientSkull: ["AncientSkull.png"], ancientCompass: ["AncientCompass.png"],
    coin: ["GoldCoin.png"], abyssSeal: ["AbyssSeal.png"], hellPlatform: ["HellbrickBridge.png"], relicOfBones: ["RelicOfBones.png"], cursedVoidIris: ["CursedVoidIris.png"],
    moltenAbyssCore: ["MoltenAbyssCore.png"], abyssalCompass: ["AbyssalCompass.png"], abyssalRepeater: ["AbyssalRepeater.png"],
    infernalEye: ["InfernalEye.png"], wallBody: ["WallBody.png"], wallBodyEnraged: ["WallBodyEnraged.png"], fleshMass: ["FleshMass.png"],
    wallMouth0: ["WallMouthClosed.png"], wallMouth1: ["WallMouthHalf.png"], wallMouth2: ["WallMouthOpen.png"], abyssLeech: ["AbyssLeech.png"], hellBolt: ["HellBolt.png"],
    eyeforgedPick: ["EyeforgedPickaxe.png"], eyeforgedSword: ["EyeforgedBlade.png"], boneBow: ["BonewardenBow.png"],
    giantEye: ["GiantEye.png"], giantEyeMaw: ["GiantEyeMaw.png"], eyeBolt: ["EyeBolt.png"], eyeArtifact: ["EyeArtifact.png"], eyeStaff: ["EyeStaff.png"],
    bucket: ["Bucket.png"], waterBucket: ["WaterBucket.png"], lavaBucket: ["LavaBucket.png"],
    colossusSkull: ["ColossusSkull.png"], colossusHand: ["ColossusHand.png"], colossusFist: ["ColossusFist.png"], boneShard: ["BoneShard.png"],
    colossusJaw: ["ColossusJaw.png"], colossusRibs: ["ColossusRibs.png"], colossusRibsOpen: ["ColossusRibsOpen.png"],
    colossusVert: ["ColossusVertebra.png"], colossusBone: ["ColossusBone.png"], shockwave: ["Shockwave.png"],
    fallingBone: ["FallingBone.png"], boneMark: ["BoneMark.png"],
    // ---- v1.22 caves ----
    amethystOre: ["AmethystOre.png"], sapphireOre: ["SapphireOre.png"], emeraldOre: ["EmeraldOre.png"], rubyOre: ["RubyOre.png"], diamondOre: ["DiamondOre.png"],
    amethyst: ["Amethyst.png"], sapphire: ["Sapphire.png"], emerald: ["Emerald.png"], ruby: ["Ruby.png"], diamond: ["Diamond.png"],
    amethystStaff: ["AmethystStaff.png"], sapphireStaff: ["SapphireStaff.png"], emeraldStaff: ["EmeraldStaff.png"], rubyStaff: ["RubyStaff.png"], diamondStaff: ["DiamondStaff.png"],
    amethystHook: ["AmethystHook.png"], sapphireHook: ["SapphireHook.png"], emeraldHook: ["EmeraldHook.png"], rubyHook: ["RubyHook.png"], diamondHook: ["DiamondHook.png"],
    geodeTile: ["GeodeTile.png"], geode: ["Geode.png"], crystalBlock: ["CrystalBlock.png"], crystalBlue: ["BlueCrystal.png"], gasVent: ["GasVent.png"],
    monsterNest: ["MonsterNest.png"], minecartTrack: ["MinecartTrack.png"], sporeSac: ["SporeSac.png"], sporeBomb: ["SporeBomb.png"], mushroomStew: ["MushroomStew.png"],
    sporeling: ["Sporeling.png"], fungalFloater: ["FungalFloater.png"], crystalSlime: ["CrystalSlime.png"], shardling: ["Shardling.png"], crystalShot: ["CrystalShot.png"],
    fallingRock: ["FallingRock.png"], dustMark: ["DustMark.png"], mushroomWall: ["MushroomWall.png"], crystalWall: ["CrystalWall.png"]
  };
  for (const [mat, label] of [["cactus", "Cactus"], ["copper", "Copper"], ["iron", "Iron"], ["silver", "Silver"], ["gold", "Gold"], ["mythril", "Mythril"], ["bonewarden", "Bonewarden"], ["eyeforged", "Eyeforged"], ["molten", "Molten"]]) {
    OVERRIDES[mat + "Helmet"] = [label + "Helmet.png"];
    OVERRIDES[mat + "Chest"] = [label + "Chestplate.png"];
    OVERRIDES[mat + "Legs"] = [label + "Leggings.png"];
  }
  const WALL_KEYS = ["dirtWall", "stoneWall", "woodWall", "plankWall", "brickWall", "obsidianWall", "hellbrickWall",
                     "sandstoneWall", "snowWall", "iceWall", "mudWall", "borealWall", "mahoganyWall", "sandstoneBrickWall",
                     "mushroomWall", "crystalWall", "sunplateWall", "redBrickWall", "polishedStoneWall"];


  // ---------------------------------------------------------------- caves update (v1.22)
  const GEMS = {
    amethyst: { m: "#b46aff", l: "#ead2ff", d: "#5a2a9a" }, sapphire: { m: "#3a7aff", l: "#b8d4ff", d: "#1a2a8a" },
    emerald:  { m: "#2ad870", l: "#b8ffd2", d: "#0e6a32" }, ruby:     { m: "#ff3a4a", l: "#ffc0c4", d: "#8a0e1a" },
    diamond:  { m: "#c8f4ff", l: "#ffffff", d: "#5a9ab8" }
  };
  // gem ore: stone with a few faceted crystals poking out
  function gemOre(stoneImg, G) {
    const { c, g } = canvas();
    g.drawImage(stoneImg, 0, 0, 16, 16);
    for (const [x, y] of [[3, 3], [10, 2], [7, 8], [2, 11], [12, 11]]) {
      g.fillStyle = G.d; g.fillRect(x - 1, y, 4, 2); g.fillRect(x, y - 1, 2, 4);
      g.fillStyle = G.m; g.fillRect(x, y, 2, 2);
      g.fillStyle = G.l; g.fillRect(x, y, 1, 1);
    }
    return c;
  }
  // a cut gem icon
  function gemIcon(G) {
    return shape((x, y) => {
      const dx = Math.abs(x - 8), top = 4, mid = 7.5, bot = 14;
      if (y < top || y > bot) return null;
      const half = y < mid ? 3 + (y - top) * 1.4 : 6.2 * (bot - y) / (bot - mid);
      if (dx > half) return null;
      if (y < mid) return dx < 1.2 ? G.l : (x < 8 ? G.m : G.d);
      return x < 8 - dx * 0.2 ? G.m : G.d;
    }, G.d);
  }
  function geodeTile(stoneImg) {
    const { c, g } = canvas();
    g.drawImage(stoneImg, 0, 0, 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d < 6.5) { g.fillStyle = d > 5.2 ? "#5a5266" : (hp(x, y, 91) > 0.55 ? "#8a7aa0" : "#74688a"); g.fillRect(x, y, 1, 1); }
    }
    g.fillStyle = "#c8a0ff"; g.fillRect(6, 7, 1, 1); g.fillRect(9, 5, 1, 1);
    g.fillStyle = "#2a2230"; g.fillRect(4, 9, 3, 1); g.fillRect(6, 10, 1, 1);
    return c;
  }
  function geode() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 9);
      if (d > 6.2) return null;
      if (x > 8 && y < 9.5) {                     // a cracked-open wedge showing crystals
        if (d < 4.6) return hp(Math.floor(x), Math.floor(y), 92) > 0.5 ? "#e2b8ff" : "#a050e0";
        return "#d8d0e0";
      }
      return d > 5 ? "#4a4256" : (hp(Math.floor(x), Math.floor(y), 93) > 0.6 ? "#9a8ab0" : "#7a6c90");
    });
  }
  function crystalBlock() {
    return tex((x, y) => {
      const facet = ((x + y * 2) % 11 === 0) || ((x * 2 - y + 32) % 13 === 0);
      if (facet) return "#e8d4ff";
      const n = hp(x, y, 94);
      return n > 0.8 ? "#c08aff" : (n < 0.25 ? "#5a2a9a" : (x + y < 14 ? "#9a6ae0" : "#7a4ac0"));
    });
  }
  function crystalBlue() {
    return shape((x, y) => {
      for (const [sx, sy, w] of [[7, 2, 2.4], [11.5, 6, 1.8], [3.5, 8, 1.6]]) {
        if (y >= sy && y <= 15 && Math.abs(x - sx) <= w * (y - sy + 2) / (16 - sy + 2) + 0.4) return x < sx ? "#c8f0ff" : (x - sx < 0.8 ? "#ffffff" : "#3a9ae0");
      }
      return null;
    }, "#0a2a4a");
  }
  function gasVent(stoneImg) {
    const { c, g } = canvas();
    g.drawImage(stoneImg, 0, 0, 16, 16);
    g.fillStyle = "#2a3a1a"; g.fillRect(5, 0, 6, 5); g.fillRect(6, 5, 4, 3);
    g.fillStyle = "#6a8a3a"; g.fillRect(4, 0, 1, 4); g.fillRect(11, 0, 1, 4);
    g.fillStyle = "#a8d05a"; g.fillRect(7, 1, 2, 1); g.fillRect(6, 3, 1, 1); g.fillRect(9, 2, 1, 1);
    return c;
  }
  function monsterNest() {
    return shape((x, y) => {
      const e = ((x - 8) ** 2) / 49 + ((y - 9.5) ** 2) / 42;
      if (e > 1 || y < 3) return null;
      if (Math.hypot(x - 8, y - 9) < 2.2) return y < 9 ? "#ffd04a" : "#ff8a1e";          // the glowing heart
      if ((Math.floor(x) + Math.floor(y)) % 4 === 0 && e > 0.3) return "#4a1430";        // veins
      return e > 0.75 ? "#5a1a3a" : (y < 8 ? "#a8406a" : "#7a2a4a");
    }, "#200814");
  }
  function minecartTrack() {
    return shape((x, y) => {
      if (y >= 10 && y < 11.2) return "#c8ccd4";                                         // the rail
      if (y >= 11.2 && y < 12) return "#6a6e78";
      if (y >= 12 && y < 14.5 && (Math.floor(x) % 5 === 1 || Math.floor(x) % 5 === 2)) return "#8a5a2b";   // sleepers
      return null;
    });
  }
  function gemHook(G) {
    return shape((x, y) => {
      const r = Math.hypot(x - 11, y - 5);
      if (r > 2.6 && r < 4.2 && !(x < 11 && y > 5)) return G.m;
      if (Math.hypot(x - 11, y - 2) < 1.4) return G.l;
      if (seg(x, y, 11, 5, 11, 1).d < 0.7) return G.d;
      for (let i = 0; i < 4; i++) if (Math.hypot(x - (3 + i * 1.8), y - (14 - i * 2.2)) < 1.1) return i % 2 ? "#5a606b" : "#9aa0ab";
      return null;
    });
  }
  function sporeSac() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 9);
      if (d < 5.5) return Math.hypot(x - 6.5, y - 7) < 1.4 ? "#e8fff0" : (d > 4.2 ? "#4a8a5a" : "#8ad89a");
      if (seg(x, y, 8, 3.5, 10, 1).d < 0.8) return "#4a8a5a";
      return null;
    }, "#163a20");
  }
  function sporeBomb() {
    return shape((x, y) => {
      const d = Math.hypot(x - 8, y - 9.5);
      if (d < 5.2) { if (hp(Math.floor(x), Math.floor(y), 95) > 0.8) return "#d8ffb0"; return x + y < 17 ? "#7ac85a" : "#4a8a3a"; }
      if (y > 2.5 && y < 5 && Math.abs(x - 8) < 1.5) return "#5a3a2a";
      if (Math.hypot(x - 10, y - 2.5) < 1.1) return "#d8ffb0";
      return null;
    }, "#183014");
  }
  function mushroomStew() {
    return shape((x, y) => {
      if (y > 8 && y < 14.5 && Math.abs(x - 8) < 6.5 - (y - 8) * 0.35) return y < 10 ? "#d8b07a" : "#a8743f";   // bowl
      if (y > 6 && y <= 8.5 && Math.abs(x - 8) < 6) return (Math.floor(x) % 3 === 0) ? "#3ab0f0" : "#c8783a";    // stew + glowing bits
      if (y > 2 && y <= 6 && (Math.floor(x) === 5 || Math.floor(x) === 10) && hp(Math.floor(x), Math.floor(y), 96) > 0.3) return "rgba(230,230,240,0.8)";   // steam
      return null;
    }, "#3a2410");
  }
  // ---- cave monsters ----
  function sporeling() {
    return shape((x, y) => {
      const cap = ((x - 8) ** 2) / 49 + ((y - 6) ** 2) / 20;
      if (cap <= 1 && y <= 7.5) { if ([[5, 4], [10, 3.5], [8, 6]].some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 1.1)) return "#c8f4ff"; return y < 4 ? "#5a9af0" : "#3a7ad8"; }
      if (y > 7.5 && y < 13.5 && Math.abs(x - 8) < 3.2) {
        if ((Math.hypot(x - 6.8, y - 10) < 0.8) || (Math.hypot(x - 9.4, y - 10) < 0.8)) return "#1a1a2a";
        return "#e8ecf4";
      }
      if (y >= 13.5 && y < 16 && (Math.abs(x - 6) < 1 || Math.abs(x - 10) < 1)) return "#c8d0e0";
      return null;
    }, "#0e1a3a");
  }
  function fungalFloater() {
    return shape((x, y) => {
      const bell = ((x - 8) ** 2) / 42 + ((y - 6) ** 2) / 22;
      if (bell <= 1 && y <= 8) return Math.hypot(x - 6, y - 4) < 1.5 ? "#e0f8ff" : (bell > 0.6 ? "#2a7ab8" : "#5ac0f0");
      for (const tx of [4, 7, 10, 13]) if (y > 8 && y < 15 && Math.abs(x - tx + Math.sin(y * 0.9 + tx) * 0.8) < 0.6) return "#8ad8ff";
      return null;
    }, "#0a2a4a");
  }
  function shardling() {
    return shape((x, y) => {
      if (y > 10 && y < 15 && Math.abs(x - 8) < 6 - (y - 10) * 0.4) return (Math.floor(x) % 3 === 0) ? "#3a3448" : "#5a5268";   // rocky shell
      for (const [sx, sy, w, col] of [[8, 1, 2, "#c08aff"], [4, 4, 1.4, "#9a6ae0"], [12, 4, 1.4, "#e2b8ff"]]) {
        if (y >= sy && y <= 11 && Math.abs(x - sx) <= w * (y - sy + 1.5) / (11 - sy + 1.5) + 0.4) return x < sx ? col : "#7a4ac0";
      }
      if (Math.hypot(x - 8, y - 12.5) < 1) return "#ffd04a";
      return null;
    }, "#1a0e2a");
  }
  function crystalShot() {
    return shape((x, y) => {
      const s = seg(x, y, 1, 4, 7, 4);
      if (s.d < 1.8 * Math.sin(s.t * Math.PI) + 0.2) return s.d < 0.6 ? "#ffffff" : "#c08aff";
      return null;
    }, "#3a1060", 8, 8);
  }
  function fallingRock() {
    return shape((x, y) => {
      const d = Math.hypot(x - 6, y - 6);
      if (d > 5) return null;
      return hp(Math.floor(x), Math.floor(y), 97) > 0.7 ? "#9a9aa4" : (x + y < 11 ? "#7d7d86" : "#5a5a62");
    }, "#1b1822", 12, 12);
  }
  // falling dust: the warning before a cave-in rock drops
  function dustMark() {
    const { c, g } = canvas(14, 6);
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? "rgba(200,190,170,0.9)" : "rgba(150,140,120,0.9)"; g.fillRect((i * 5) % 13, (i * 3) % 6, 1, 1); }
    return c;
  }

  // ---------------------------------------------------------------- v1.23 sky update
  function cloudTile() {
    return tex((x, y) => {
      const n = hp(x, y, 131), r = Math.hypot((x % 8) - 4, (y % 8) - 3.5);
      if (y < 2 && n > 0.5) return "#ffffff";
      return r < 2.2 && n > 0.3 ? "#ffffff" : (y > 12 ? "#c8d4ec" : (n > 0.7 ? "#f4f8ff" : "#e2eaf8"));
    });
  }
  function sunplate() {
    return tex((x, y) => {
      if (y % 8 === 7 || (x + (y >> 3) * 4) % 8 === 7) return "#8a6a20";                         // brick lines
      if ((x + (y >> 3) * 4) % 8 === 0 || y % 8 === 0) return "#fff1a6";
      const n = hp(x, y, 133);
      return n > 0.85 ? "#ffd84a" : (n < 0.15 ? "#c89a30" : "#e8c25a");
    });
  }
  function starstoneBarIcon() { return bar(PAL.starstone); }
  function bookIcon(cover, page, gem) {
    return shape((x, y) => {
      if (x >= 3 && x <= 13 && y >= 2 && y <= 14) {
        if (x > 12) return page;                                                                       // page edges
        if (Math.hypot(x - 8, y - 8) < 2.2) return Math.hypot(x - 7.4, y - 7.4) < 0.8 ? "#ffffff" : gem;
        if (x < 4.2) return "#1a2a50";                                                                // spine
        return y < 4 || y > 12.5 ? "#c8a040" : cover;
      }
      return null;
    });
  }
  function flyingCarpet() {
    return shape((x, y) => {
      const wave = Math.sin(x * 0.7) * 1.2;
      const yy = y - wave;
      if (x >= 1.5 && x <= 14.5 && yy >= 6 && yy <= 11) {
        if (x < 2.6 || x > 13.4 || yy < 6.9 || yy > 10.1) return "#ffd04a";
        return (Math.floor(x) + Math.floor(yy)) % 4 === 0 ? "#ffd04a" : "#c8303a";
      }
      if ((x < 1.5 || x > 14.5) && Math.abs(yy - 8.5) < 2 && Math.floor(yy) % 2 === 0) return "#ffd04a";   // tassels
      return null;
    });
  }
  function arcaneBand() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 10);
      if (r > 3 && r < 5.4) return y < 9 ? "#8ab8ff" : "#3a5ad8";
      const d = Math.abs(x - 8) + Math.abs(y - 4.2);
      if (d < 2.8) return d < 1 ? "#ffffff" : "#4a7aff";                                            // mana gem
      return null;
    });
  }
  function summonerEmblem() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 8);
      if (r < 6.5 && r > 5) return "#c8a040";
      if (r <= 5) {
        const a = Math.atan2(y - 8, x - 8);
        if (r < 1.6) return "#ffffff";
        return Math.cos(a * 5) > 0.55 ? "#8ad0ff" : "#3a3a6a";                                        // a five-pointed spirit star
      }
      return null;
    });
  }
  function harpy() {
    return shape((x, y) => {
      if (((x - 4) ** 2) / 14 + ((y - 5) ** 2) / 10 <= 1 && y < 8) return y < 4 ? "#c8c0e0" : "#8a80b0";      // left wing
      if (((x - 14) ** 2) / 14 + ((y - 5) ** 2) / 10 <= 1 && y < 8) return y < 4 ? "#c8c0e0" : "#8a80b0";     // right wing
      if (Math.hypot(x - 9, y - 4.5) < 2.4) {
        if (Math.hypot(x - 10, y - 4.2) < 0.6) return "#c02020";
        return y < 3.5 ? "#4a2a5a" : "#e8c0a0";                                                       // hair / face
      }
      if (((x - 9) ** 2) / 5 + ((y - 9) ** 2) / 9 <= 1) return "#8a80b0";                              // body
      if (y > 11.5 && y < 14 && (Math.abs(x - 7.5) < 0.7 || Math.abs(x - 10.5) < 0.7)) return "#e0b020"; // talons
      return null;
    }, "#2a1a3a", 18, 14);
  }
  function harpyFeather() {
    return shape((x, y) => {
      const s = seg(x, y, 1, 6, 6, 1);
      if (s.d < 1.6 * Math.sin(s.t * Math.PI) + 0.2) return s.d < 0.4 ? "#ffffff" : "#a89ad0";
      return null;
    }, "#2a1a3a", 7, 7);
  }
  function minionHawk() {
    return shape((x, y) => {
      if (((x - 7) ** 2) / 20 + ((y - 4) ** 2) / 5 <= 1 && y < 5) return y < 3 ? "#ffffff" : "#c8d4ec";    // wings
      if (((x - 7) ** 2) / 10 + ((y - 6.5) ** 2) / 4 <= 1) return "#e8e4f4";                              // body
      if (Math.hypot(x - 11.5, y - 5.5) < 1.8) return Math.hypot(x - 12, y - 5) < 0.6 ? "#1a2a50" : "#ffffff";
      if (x > 12.8 && x < 14.5 && y > 5.3 && y < 7) return "#ffd04a";                                     // beak
      if (x < 2.5 && y > 5.5 && y < 8) return "#8ad0ff";                                                  // tail
      return null;
    }, "#3a3a6a", 15, 10);
  }
  function minionSkull() {
    return shape((x, y) => {
      if (Math.hypot(x - 6, y - 5.5) < 4.6 && y < 8.5) {
        if (Math.hypot(x - 4.2, y - 5.5) < 1.2 || Math.hypot(x - 7.8, y - 5.5) < 1.2) return "#5affd8";    // glowing sockets
        return x + y < 9 ? "#fffaf0" : "#e6dec8";
      }
      if (y >= 8.5 && y < 11 && x > 3 && x < 9) return Math.floor(x) % 2 ? "#e6dec8" : "#8f846c";       // jaw
      return null;
    }, "#2a2418", 12, 12);
  }
  function minionImp() {
    return shape((x, y) => {
      if (seg(x, y, 3.5, 2.5, 4.5, 4.5).d < 0.6 || seg(x, y, 8.5, 2.5, 7.5, 4.5).d < 0.6) return "#2a1010";   // horns
      if (Math.hypot(x - 6, y - 6) < 2.8) return Math.hypot(x - 7.2, y - 5.6) < 0.6 ? "#ffd04a" : "#e0482a";
      if (((x - 6) ** 2) / 5 + ((y - 10.5) ** 2) / 6 <= 1) return "#c8303a";
      if (((x - 1.8) ** 2) / 3 + ((y - 8) ** 2) / 4 <= 1 || ((x - 10.2) ** 2) / 3 + ((y - 8) ** 2) / 4 <= 1) return "#7a1a10";   // wings
      return null;
    }, "#2a0a06", 12, 14);
  }

  // ---------------------------------------------------------------- v1.25 builder's blocks
  // overlapping rows of rounded roof tiles
  function shingles() {
    return tex((x, y) => {
      const row = y >> 2, ox = (row % 2) * 2, cx = ((x + ox) % 4) - 1.5, cy = (y % 4);
      if (cy === 3 && Math.abs(cx) > 0.6) return "#3a1a22";
      if (Math.abs(cx) > 1.4 && cy > 1) return "#4a2630";
      return cy === 0 ? "#8a4a56" : (hp(x, y, 211) > 0.8 ? "#7a404c" : "#6a3a44");
    });
  }
  // smooth stone slab with a bevelled edge
  function polishedStone() {
    return tex((x, y) => {
      if (x === 0 || y === 0) return "#c8cad2";
      if (x === 15 || y === 15) return "#6a6c76";
      if (x === 1 || y === 1) return "#b4b6c0";
      const n = hp(x, y, 223);
      return n > 0.92 ? "#b0b2bc" : (n < 0.06 ? "#9496a0" : "#a4a6b0");
    });
  }
  // two posts and two rails; the rest is open
  function woodFence() {
    return shape((x, y) => {
      const post = (x > 1.5 && x < 4.5) || (x > 11.5 && x < 14.5);
      const rail = (y > 4 && y < 6.5) || (y > 10 && y < 12.5);
      if (post && y > 1) return x < 2.6 || (x > 11.5 && x < 12.6) ? "#c99058" : (y < 2.6 ? "#c99058" : "#b07a44");
      if (rail) return y < 5.2 || (y > 10 && y < 11.2) ? "#c99058" : "#9a6638";
      return null;
    }, "#563517");
  }
  // a lantern hanging on a short chain
  function hangingLantern() {
    return shape((x, y) => {
      if (Math.abs(x - 8) < 0.7 && y < 4) return Math.floor(y) % 2 ? "#5a606b" : "#8a909b";
      if (y >= 4 && y < 5.5 && Math.abs(x - 8) < 3) return "#3a3f48";
      if (y >= 5.5 && y < 12.5 && Math.abs(x - 8) < 3.5) {
        if (Math.abs(x - 8) > 2.6) return "#3a3f48";
        return Math.hypot(x - 8, y - 9) < 1.6 ? "#ffffff" : "#ffd04a";
      }
      if (y >= 12.5 && y < 14 && Math.abs(x - 8) < 2.5) return "#3a3f48";
      return null;
    }, "#1a1d22");
  }
  // ---- connected glass (v1.27) ----
  // Every glass piece comes in 16 shapes x 4 phases: key + "_" + mask + "_" + phase, where mask says which sides
  // join the same piece (1 up, 2 right, 4 down, 8 left) and phase = (x & 1) | (y & 1) << 1 picks a quarter of a
  // 32x32 pattern, so the swirls and glints run on across a whole window instead of repeating every tile.
  // A frame is only drawn on sides that don't join; walls also round off outside corners.
  // Stained glass is cut into irregular cells with dark lead lines between them (a Voronoi pattern that repeats every
  // 32 px, so it runs on seamlessly across a whole window); clear glass gets diagonal light streaks.
  const CUT = 5;                       // how far an outside corner is rounded off (pixels from the corner)
  const SEEDS = [[4, 5], [15, 2], [26, 6], [9, 14], [20, 13], [30, 18], [3, 24], [14, 26], [25, 27]];
  function cellAt(X, Y) {              // -> [nearest seed, distance, gap to the second nearest]
    let k = 0, d1 = 1e9, d2 = 1e9;
    for (let i = 0; i < SEEDS.length; i++) {
      const dx = ((SEEDS[i][0] - X + 48) % 32) - 16, dy = ((SEEDS[i][1] - Y + 48) % 32) - 16;
      const d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; k = i; } else if (d < d2) d2 = d;
    }
    return [k, Math.sqrt(d1), Math.sqrt(d2) - Math.sqrt(d1)];
  }
  const rgbs = (c, f, a) => "rgba(" + Math.round(Math.min(255, c[0] * f)) + "," + Math.round(Math.min(255, c[1] * f)) + "," +
                             Math.round(Math.min(255, c[2] * f)) + "," + (a == null ? 1 : a) + ")";
  // a pane of stained glass: cells in a few shades, lighter toward the middle, with lead between them
  function stained(pal, lead, alpha) {
    return (X, Y) => {
      const [k, d, gap] = cellAt(X, Y);
      if (gap < 1.1) return lead;
      const f = 1.18 - Math.min(1, d / 10) * 0.3 + (hp(X, Y, 77) - 0.5) * 0.08;
      return rgbs(pal[k % pal.length], f, alpha);
    };
  }
  // clear glass: a light tint with soft diagonal streaks of reflected light
  function clearPane(tint, a, streak) {
    return (X, Y) => {
      const s = (X - Y + 64) % 32;
      if (s === 3 || s === 4 || s === 8) return streak;
      return rgbs(tint, 1 + (s < 12 ? 0.05 : 0), a);
    };
  }
  // style: { pane(X, Y) -> color, frame: "edge" | "wood", edge / rim colors, corners: round off outside corners }
  function glassPiece(style, mask, phase) {
    const { c, g } = canvas();
    const ox = (phase & 1) * 16, oy = (phase >> 1) * 16;
    const up = mask & 1, rt = mask & 2, dn = mask & 4, lf = mask & 8;
    const wood = style.frame === "wood";
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      // distance to the nearest open edge (or rounded corner); negative = cut away
      let d = 99;
      if (!up) d = Math.min(d, y);
      if (!dn) d = Math.min(d, 15 - y);
      if (!lf) d = Math.min(d, x);
      if (!rt) d = Math.min(d, 15 - x);
      if (style.corners) {
        // bits 16/32/64/128 (top-left, top-right, bottom-left, bottom-right): the edge steps on diagonally there,
        // so cut the whole corner off and the steps of a diamond or octagon join into one straight slope
        if (!up && !lf) d = Math.min(d, x + y - (mask & 16 ? 15 : CUT));
        if (!up && !rt) d = Math.min(d, (15 - x) + y - (mask & 32 ? 15 : CUT));
        if (!dn && !lf) d = Math.min(d, x + (15 - y) - (mask & 64 ? 15 : CUT));
        if (!dn && !rt) d = Math.min(d, (15 - x) + (15 - y) - (mask & 128 ? 15 : CUT));
      }
      if (d < 0) continue;
      let col;
      if (wood) {
        // a wooden frame round the outside (lit from the top left), thin bars where panes meet
        const inner = (up && y === 0) || (lf && x === 0), inner2 = (dn && y === 15) || (rt && x === 15);
        if (d === 0) col = "#3e2610";
        else if (d === 1) col = (!up && y === 1) || (!lf && x === 1) ? "#c99058" : "#7a4e24";
        else if (inner) col = "#a06a34";
        else if (inner2) col = "#6a4220";
        else col = style.pane(ox + x, oy + y);
      } else if (d === 0) col = style.edge;
      else if (d === 1 && style.rim) col = style.rim;
      else col = style.pane(ox + x, oy + y);
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
    return c;
  }
  const SEA = [[54, 160, 150], [40, 128, 128], [70, 182, 166], [46, 140, 156], [88, 196, 176], [36, 112, 118]];
  const GLASS_STYLES = {
    // clear glass block: a pale rim on the open sides, no lines inside a window
    glass: { pane: clearPane([170, 215, 250], 0.26, "rgba(235,248,255,0.55)"), edge: "rgba(215,238,255,0.85)", rim: "rgba(120,165,205,0.45)" },
    woodWindow: { pane: clearPane([160, 205, 240], 0.34, "rgba(235,248,255,0.6)"), frame: "wood" },
    glassWall: { pane: clearPane([150, 200, 240], 0.32, "rgba(230,245,255,0.55)"), edge: "#22262e", rim: "#7c8a98", corners: 1 },
    seaGlassWall: { pane: stained(SEA, "#12302f"), edge: "#0c1a1a", rim: "#245a56", corners: 1 },
    framedGlassWall: { pane: clearPane([140, 190, 230], 0.36, "rgba(230,245,255,0.55)"), frame: "wood" }
  };
  // curtains: soft vertical folds; the top piece hangs from a brass rod
  function curtain(base, light, dark, top) {
    return tex((x, y) => {
      if (top && y < 2) return y === 0 ? "#e8c860" : "#8a6a20";
      if (top && y < 4 && (x === 2 || x === 13)) return "#c8a040";                    // rings
      const f = x % 5;
      return f === 0 ? light : f === 4 ? dark : (f === 2 && (y + x) % 7 === 0 ? light : base);
    });
  }


  // ---------------------------------------------------------------- v1.24 The Puppeteer
  // 48x56: control bar held up in gloved hands, top hat, cracked porcelain mask, ruff and a ragged cloak
  function puppeteer() {
    return shape((x, y) => {
      if (y >= 1.5 && y <= 4.5 && x >= 4 && x <= 44) return y < 2.5 ? "#c8945a" : "#7c5230";            // control bar
      if (x >= 22.5 && x <= 25.5 && y >= 0 && y <= 9) return x < 23.5 ? "#c8945a" : "#7c5230";            // its upright
      if (Math.hypot(x - 9, y - 6) < 2.6 || Math.hypot(x - 39, y - 6) < 2.6) return y < 5 ? "#ffffff" : "#d8d0e8";   // gloves
      const arm = Math.min(seg(x, y, 10, 8, 15, 28).d, seg(x, y, 38, 8, 33, 28).d);
      if (arm < 1.8) return arm < 0.8 ? "#4a2a62" : "#2a1838";                                         // sleeves
      if (x >= 18 && x <= 30 && y >= 5 && y < 14) return y >= 11.5 && y < 13 ? "#a8203a" : (x < 19.5 ? "#3a3448" : "#1a1622");   // top hat
      if (x >= 15 && x <= 33 && y >= 14 && y < 15.8) return "#1a1622";                                  // brim
      const mr = ((x - 24) / 6.2) ** 2 + ((y - 21) / 6) ** 2;
      if (mr <= 1) {
        if (Math.hypot(x - 21.5, y - 20) < 1.6 || Math.hypot(x - 26.5, y - 20) < 1.6) return Math.hypot(x - 21.5, y - 20) < 0.7 || Math.hypot(x - 26.5, y - 20) < 0.7 ? "#ff3a5a" : "#0a0610";
        if (y > 23.5 && y < 24.6 && x > 20.5 && x < 27.5) return "#a8203a";                               // painted grin
        if (y > 22.8 && y < 23.6 && (Math.abs(x - 20.5) < 0.6 || Math.abs(x - 27.5) < 0.6)) return "#a8203a";
        if (Math.abs(x - 27 - (y - 15) * 0.35) < 0.45 && y < 19) return "#8a8098";                         // crack
        return x + y < 42 ? "#ffffff" : "#e6e0ee";
      }
      if (y >= 26.5 && y < 29.5 && Math.abs(x - 24) < 9) return Math.floor(x) % 2 ? "#ffffff" : "#c8c0d8";   // ruff
      if (y >= 29.5 && y < 55) {                                                                          // cloak
        const half = 8 + (y - 29.5) * 0.5;
        const rag = y > 49 && (Math.floor(x) % 4 === 0 || (Math.floor(x) % 4 === 1 && y > 52));
        if (Math.abs(x - 24) < half && !rag) {
          if (Math.abs(x - 24) < 1.2 && y < 46) return "#c8a0ff";                                         // seam / buttons
          if (Math.abs(x - 24) > half - 1.5) return "#1e1028";
          return (Math.floor(x + y * 0.5) % 7 === 0) ? "#5a3a76" : "#3a2050";
        }
      }
      return null;
    }, "#0a0610", 48, 56);
  }
  function puppetKnot() {
    return shape((x, y) => {
      if (x > 2 && x < 10 && (y < 3.5 || y > 8.5) && y > 1 && y < 11) return "#c8945a";                  // spool ends
      if (x > 3.5 && x < 8.5 && y >= 3.5 && y <= 8.5) return Math.floor(y) % 2 ? "#c8a0ff" : "#f0e8ff";  // wound thread
      return null;
    }, "#1e1028", 12, 12);
  }
  function shadowWisp() {
    return shape((x, y) => {
      if (Math.hypot(x - 5, y - 4.5) < 3.4) return Math.hypot(x - 3.8, y - 4) < 0.7 || Math.hypot(x - 6.2, y - 4) < 0.7 ? "#ff4aff" : "#3a1a4a";
      if (y > 6 && y < 10 && Math.abs(x - 5 - Math.sin(y) * 1.5) < (10 - y) * 0.5) return "#2a0e3a";
      return null;
    }, "#120614", 10, 10);
  }
  function needleShot(col, glint) {
    return shape((x, y) => {
      const s = seg(x, y, 0.5, 4, 7.5, 4);
      if (s.d < 0.75) return s.t > 0.85 ? glint : col;
      if (x < 2.5 && Math.abs(y - 4 - Math.sin(x * 2) * 1.2) < 0.5) return "#c8a0ff";                     // thread tail
      return null;
    }, false, 8, 8);
  }
  function shadowArrowSpr() {
    return shape((x, y) => {
      if (seg(x, y, 1, 4, 6.5, 4).d < 0.6) return "#3a1a4a";
      if (x >= 5 && Math.abs(y - 4) < (8 - x) * 0.7) return "#ff4aff";
      if (x < 2.5 && Math.abs(y - 4) < 2 && Math.abs(y - 4) > 0.6) return "#6a3a86";
      return null;
    }, "#120614", 8, 8);
  }
  function shadowBoltSpr() {
    return shape((x, y) => {
      const r = Math.hypot(x - 5, y - 4);
      if (r < 3) return r < 1.2 ? "#ffd0ff" : (r < 2.1 ? "#c84aff" : "#5a1a8a");
      if (x < 4 && Math.abs(y - 4) < (4 - x) * 0.45 + 0.5) return "#3a0e5a";
      return null;
    }, false, 8, 8);
  }
  function threadMark() {
    return shape((x, y) => (y > 1.5 && y < 3 && Math.floor(x) % 3 !== 2 ? (Math.floor(x) % 2 ? "#c8a0ff" : "#ffffff") : null), false, 14, 6);
  }
  function threadNeedle() {
    return shape((x, y) => {
      if (seg(x, y, 3, 1, 3, 12.5).d < 0.75) return y > 11 ? "#ffffff" : "#c8c0d8";
      if (y < 4 && Math.abs(x - 3 - Math.sin(y * 2) * 1.5) < 0.5) return "#c8a0ff";
      return null;
    }, "#1e1028", 6, 14);
  }
  // a little wooden marionette: round head, purple coat, thin limbs
  function minionPuppet() {
    return shape((x, y) => {
      if (Math.hypot(x - 5, y - 3.5) < 2.6) return Math.hypot(x - 6, y - 3.2) < 0.6 ? "#1a0a22" : "#f0e0c8";
      if (x > 2.5 && x < 7.5 && y > 6 && y < 11.5) return Math.abs(x - 5) < 0.6 ? "#c8a0ff" : "#4a2a62";
      if ((seg(x, y, 2.5, 7, 0.8, 10.5).d < 0.6) || seg(x, y, 7.5, 7, 9.2, 10.5).d < 0.6) return "#c8945a";
      if ((Math.abs(x - 3.8) < 0.7 || Math.abs(x - 6.2) < 0.7) && y >= 11.5 && y < 15.5) return "#c8945a";
      return null;
    }, "#1e1028", 10, 16);
  }
  function cursedMarionette() {
    return shape((x, y) => {
      if (y >= 1 && y < 2.6 && x > 2 && x < 14) return "#c8945a";                                       // cross bar
      if (Math.abs(x - 8) < 0.6 && y < 5) return "#c8945a";
      if ((Math.abs(x - 4 - (y - 2) * 0.25) < 0.4 || Math.abs(x - 12 - (2 - y) * 0.25) < 0.4) && y > 2.6 && y < 9) return "#c8a0ff";   // strings
      if (Math.hypot(x - 8, y - 6.5) < 2) return Math.hypot(x - 7.3, y - 6.3) < 0.5 || Math.hypot(x - 8.9, y - 6.3) < 0.5 ? "#ff3a5a" : "#f0e8f4";
      if (x > 6 && x < 10 && y > 8.5 && y < 12.5) return "#4a2a62";
      if (seg(x, y, 6, 9, 4.5, 9.5).d < 0.6 || seg(x, y, 10, 9, 11.5, 9.5).d < 0.6) return "#4a2a62";
      if ((Math.abs(x - 7) < 0.6 || Math.abs(x - 9) < 0.6) && y >= 12.5 && y < 15) return "#c8945a";
      return null;
    });
  }
  function puppeteerSpool() {
    return shape((x, y) => {
      if (x > 2.5 && x < 13.5 && ((y > 2 && y < 4.5) || (y > 11.5 && y < 14))) return y < 3.2 || y > 12.8 ? "#e2b27c" : "#7c5230";
      if (x > 4 && x < 12 && y >= 4.5 && y <= 11.5) return Math.floor(y) % 2 ? "#c8a0ff" : "#8a5ab0";
      if (Math.abs(x - 13 - (y - 8) * 0.3) < 0.5 && y > 8 && y < 15.5) return "#c8a0ff";                 // loose end
      return null;
    });
  }
  function soulThread() {
    return shape((x, y) => {
      const r = Math.hypot(x - 8, y - 8);
      if (r > 2 && r < 6 && Math.abs(Math.sin(Math.atan2(y - 8, x - 8) * 1 + r * 1.6)) < 0.45) return r < 4 ? "#f0e8ff" : "#c8a0ff";
      if (r <= 1.6) return "#ffffff";
      return null;
    }, "#2a1838");
  }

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
      bunny, bird, sheep, slime, eye, fireImp, hellbat, lavaSlime, serpentHead, serpentBody, fireball,
      // v1.4
      sand, sandstone, snow: snowTex, ice: iceTex, mud: mudTex,
      boreal: () => bark("#7a6a5a", "#9a8a78", "#4e4238", 50), mahogany: () => bark("#7a3a2a", "#9a5038", "#4e2018", 60),
      cactus: () => cactusSeg(false), cactusTop: () => cactusSeg(true), cactusArm,
      borealPlank: () => plankOf("#a08a70", "#bca88c", "#5e5040", "#8e7a62"),
      mahoganyPlank: () => plankOf("#8a3a2a", "#a8523a", "#4e1a12", "#743024"),
      cactusBlock, sandstoneBrick: () => brickOf("#c8a060", "#e2c086", "#7a5a30", "#b08a50"),
      pineCanopy: () => pineCanopy(false), pineCanopy2: () => pineCanopy(true),
      jungleCanopy: () => jungleCanopy(false), jungleCanopy2: () => jungleCanopy(true),
      jungleBranch: () => branch({ m: "#7a3a2a", d: "#4e2018" }, { o: "#0b240e", d2: "#123a16", d: "#1c5420", m: "#287228", l: "#3c9434" }, 87, true),
      borealTwig: snowyTwig,
      borealRoots: () => roots("#7a6a5a", "#4e4238", "#9a8a78", 51), mahoganyRoots: () => roots("#7a3a2a", "#4e2018", "#9a5038", 61),
      tallGrass: () => tallGrass(["#3f9a36", "#5cbf4a", "#2f8a2a"], 73),
      flowerRed: () => flower("#e8443a", "#ffd84a"), flowerYellow: () => flower("#f6d030", "#c8641a"), flowerBlue: () => flower("#5a7aff", "#ffffff"),
      flowerPink: () => flower("#ff70c0", "#ffe070"), flowerWhite: () => flower("#f6f6f0", "#f0c030"),
      pebble, dryShrub, snowShrub, junglePlant, vine: vineTile, vineItem,
      borealWood: () => logsIcon("#7a6a5a", "#c8b49a", "#4e4238"), mahoganyWood: () => logsIcon("#7a3a2a", "#c87a5a", "#4e2018"), cactusItem,
      stinger, antlionMandible, ancientCloth, fur, frostCore,
      cactusPick: () => pickaxe(PAL.cactus), cactusSword: () => sword(PAL.cactus),
      mandibleBlade: () => sword({ m: "#c8a060", l: "#f0d8a0", d: "#7a5a30" }), iceBlade: () => sword(PAL.ice),
      jungleSpear: () => spear({ m: "#5a9a3a", l: "#a8e070", d: "#2a5a1a" }),
      scorpion, vulture, antlion, sandball, mummy, arcticFox, penguin, wolf, frog, parrot, hornet, stingerShot,
      iceSlime: () => slimeOf("#a8e0f8", "#5aa8d8", "#1a3a5a"),
      jungleSlime: () => slimeOf("#5ab040", "#2f7a2a", "#0e2a10", (x, y) => (seg(x, y, 8, 5, 11, 1.5).d < 1.1 ? "#7ad04a" : null)),
      // v1.5
      greatblade: () => giantBlade(GIANTS.greatblade), titanClaymore: () => giantBlade(GIANTS.titanClaymore),
      doombringer: () => giantBlade(GIANTS.doombringer),
      ancientBlade: () => giantBlade(GIANTS.ancientBlade), ancientBladeLong: () => giantBladeLong(GIANTS.ancientBlade),
      greatbladeLong: () => giantBladeLong(GIANTS.greatblade), titanClaymoreLong: () => giantBladeLong(GIANTS.titanClaymore),
      doombringerLong: () => giantBladeLong(GIANTS.doombringer),
      grapplingHook, hookHead, spelunkerCharm, storageChest,
      // v1.9
      spikes, cobweb, crumbleBrick, glowMushroom, mushroomGrass, mushroomCap, mushroomStem, bookshelf, swordPedestal, pedestal, icicle,
      lavaRock, ancientBone, cursedFragment, ancientSkull, ancientCompass,
      coin, abyssSeal, hellPlatform, relicOfBones, cursedVoidIris, moltenAbyssCore, abyssalCompass, abyssalRepeater, infernalEye, abyssLeech, hellBolt,
      wallBody: () => wallBody(false), wallBodyEnraged: () => wallBody(true), fleshMass,
      wallMouth0: () => wallMouth(0), wallMouth1: () => wallMouth(1), wallMouth2: () => wallMouth(2),
      altarEmptyB: () => altarTile(relicOfBones(), false), altarEmptyI: () => altarTile(cursedVoidIris(), false), altarEmptyC: () => altarTile(moltenAbyssCore(), false),
      altarB: () => altarTile(relicOfBones(), true), altarI: () => altarTile(cursedVoidIris(), true), altarC: () => altarTile(moltenAbyssCore(), true),
      eyeforgedPick: () => pickaxe(PAL.eyeforged), eyeforgedSword: () => sword(PAL.eyeforged), boneBow: () => bow("#f4eedc", PAL.bonewarden),
      giantEye: () => giantEye(false), giantEyeMaw: () => giantEye(true), eyeBolt, eyeArtifact, eyeStaff,
      bucket: () => bucketIcon(null), waterBucket: () => bucketIcon("#2f6fd8", "#8ac4ff"), lavaBucket: () => bucketIcon("#ff6a1e", "#ffd04a"),
      colossusSkull, colossusHand, colossusFist, boneShard, colossusJaw, colossusRibs: () => colossusRibs(false),
      colossusRibsOpen: () => colossusRibs(true), colossusVert, colossusBone, shockwave, fallingBone, boneMark,
      // v1.22 caves
      amethystOre: () => gemOre(img.stone, GEMS.amethyst), sapphireOre: () => gemOre(img.stone, GEMS.sapphire),
      emeraldOre: () => gemOre(img.stone, GEMS.emerald), rubyOre: () => gemOre(img.stone, GEMS.ruby), diamondOre: () => gemOre(img.stone, GEMS.diamond),
      amethyst: () => gemIcon(GEMS.amethyst), sapphire: () => gemIcon(GEMS.sapphire), emerald: () => gemIcon(GEMS.emerald),
      ruby: () => gemIcon(GEMS.ruby), diamond: () => gemIcon(GEMS.diamond),
      amethystStaff: () => staff(GEMS.amethyst.m, { m: "#6a4a2a", l: "#c8a070" }), sapphireStaff: () => staff(GEMS.sapphire.m, { m: "#6a4a2a", l: "#b4bac4" }),
      emeraldStaff: () => staff(GEMS.emerald.m, { m: "#5a5a64", l: "#d8dde6" }), rubyStaff: () => staff(GEMS.ruby.m, { m: "#a57510", l: "#fff1a6" }),
      diamondStaff: () => staff(GEMS.diamond.m, { m: "#187a66", l: "#b6fff0" }),
      amethystHook: () => gemHook(GEMS.amethyst), sapphireHook: () => gemHook(GEMS.sapphire), emeraldHook: () => gemHook(GEMS.emerald),
      rubyHook: () => gemHook(GEMS.ruby), diamondHook: () => gemHook(GEMS.diamond),
      geodeTile: () => geodeTile(img.stone), geode, crystalBlock, crystalBlue, gasVent: () => gasVent(img.stone), monsterNest,
      minecartTrack, sporeSac, sporeBomb, mushroomStew, sporeling, fungalFloater, shardling, crystalShot, fallingRock, dustMark,
      crystalSlime: () => slimeOf("#d8b0ff", "#9a6ae0", "#2a1050", (x, y) => (y > 5 && y < 9 && Math.abs(x - 10) < 1.2 ? "#ffffff" : null)),
      // v1.23 sky
      cloud: cloudTile, sunplate, starstoneOre: () => ore(img.stone, "#6a7aff", "#ffffff", "#2a3080"), starstoneBar: starstoneBarIcon,
      starfallStaff: () => staff("#ffe46a", { m: "#3a4ab0", l: "#ffe46a" }),
      stormTome: () => bookIcon("#2a5ad8", "#f4f0e0", "#8ad0ff"),
      slimeStaff: () => staff("#6ab0ff", HANDLE), hawkStaff: () => staff("#e8e4f4", { m: "#6a6488", l: "#8ad0ff" }),
      skullStaff: () => staff("#5affd8", { m: "#8f846c", l: "#fffaf0" }), impStaff: () => staff("#ff7a1e", { m: "#4a1010", l: "#e0482a" }),
      flyingCarpet, arcaneBand, summonerEmblem, harpy, harpyFeather, minionHawk, minionSkull, minionImp,
      minionSlime: () => slimeOf("#8ac8ff", "#3a7ad8", "#0e2050"),
      // v1.24 The Puppeteer
      puppeteer, puppetKnot, shadowWisp, puppetNeedle: () => needleShot("#d8dde6", "#ffffff"), shadowArrow: shadowArrowSpr,
      shadowBolt: shadowBoltSpr, threadMark, threadNeedle, minionPuppet, cursedMarionette, puppeteerSpool, soulThread,
      marionetteStaff: () => staff("#c8a0ff", { m: "#2a1838", l: "#c8a0ff" }),
      // v1.25 builder's blocks
      redBrick: () => brickOf("#a8442e", "#c8664a", "#5a2014", "#8a3424"), shingles, polishedStone, woodFence, hangingLantern,
      curtainRed: () => curtain("#a8283a", "#d8485a", "#6a1424", false), curtainRedTop: () => curtain("#a8283a", "#d8485a", "#6a1424", true),
      curtainGreen: () => curtain("#2a9a3a", "#4ac85a", "#14601e", false), curtainGreenTop: () => curtain("#2a9a3a", "#4ac85a", "#14601e", true)
    };
    for (const mat of ["cactus", "copper", "iron", "silver", "gold", "mythril", "bonewarden", "eyeforged", "molten", "starweave", "plumeweave", "threadbound"]) {
      gen[mat + "Helmet"] = () => helmet(PAL[mat]);
      gen[mat + "Chest"] = () => chestplate(PAL[mat]);
      gen[mat + "Legs"] = () => leggings(PAL[mat]);
    }
    for (const [key, fn] of Object.entries(gen)) out[key] = over[key] || fn();
    // art that is built from your own textures (Leaves.png colors the oak canopy, Wood for tree.png its roots/branches/logs)
    const leafPal = paletteFrom(avgColor(img.leaves, [47, 138, 42]));
    const woodBase = avgColor(img.wood, [156, 106, 58]);
    const woodPal = { m: rgb(woodBase), d: rgb(mul(woodBase, 0.6)), l: rgb(mix(woodBase, [255, 230, 180], 0.25)) };
    out.oakCanopy = over.oakCanopy || oakCanopy(leafPal, 0);
    out.oakCanopy2 = over.oakCanopy2 || oakCanopy(leafPal, 1);
    out.oakBranch = over.oakBranch || branch(woodPal, leafPal, 88, false);
    out.oakRoots = over.oakRoots || roots(woodPal.m, woodPal.d, woodPal.l, 41);
    out.log = over.log || fallenLog(img.wood);
    out.jungleGrass = over.jungleGrass || jungleGrass(out.mud);
    out.doorClosed = over.doorClosed || doorClosed(img.door);       // coloured from your Wood Door open.png
    out.doorOpen = over.doorOpen || doorOpen(img.door);
    // platforms with a rope / chain tied through them (chunks.js picks these when a strand is above or below)
    for (const m of [1, 2, 3]) {
      out["platformRope" + m] = joinedPlatform(out.platform, out.rope, m, false);
      out["platformChain" + m] = joinedPlatform(out.platform, out.chain, m, true);
    }
    // hellstone ore sits in ash, not stone
    out.hellstone = over.hellstone || ore(out.ash, "#ff5a2a", "#ffd04a", "#8a1a10");
    if (over.skeleton) out.skeleton = over.skeleton; // otherwise skeletons are drawn in code
    // walls come from the matching block art (or an override), darkened
    const wallBase = { dirtWall: img.dirt, stoneWall: img.stone, woodWall: img.wood, plankWall: out.plank, brickWall: out.stoneBrick,
                       obsidianWall: out.obsidian, hellbrickWall: out.hellbrick, sandstoneWall: out.sandstone, snowWall: out.snow,
                       iceWall: out.ice, mudWall: out.mud, borealWall: out.borealPlank, mahoganyWall: out.mahoganyPlank,
                       sandstoneBrickWall: out.sandstoneBrick, mushroomWall: out.mushroomCap, crystalWall: out.crystalBlock,
                       sunplateWall: out.sunplate, redBrickWall: out.redBrick, polishedStoneWall: out.polishedStone };
    for (const k of WALL_KEYS) out[k] = darken(over[k] || wallBase[k], 0.58);
    // connected glass: 16 shapes x 4 phases each; the plain key (a lone piece) is the item icon
    for (const [key, style] of Object.entries(GLASS_STYLES)) {
      for (let m = 0; m < 16; m++) for (let p = 0; p < 4; p++) out[key + "_" + m + "_" + p] = glassPiece(style, m, p);
      out[key] = over[key] || out[key + "_0_0"];
    }
    return out;
  }

  // a glass piece that isn't made up front (the diagonal-slope shapes): made the first time a chunk needs it
  function glassVariant(key, mask, phase) {
    const st = GLASS_STYLES[key];
    return st ? glassPiece(st, mask, phase) : null;
  }

  window.Sprites = { OVERRIDES, buildAll, darken, avgColor, glassVariant };
})();
