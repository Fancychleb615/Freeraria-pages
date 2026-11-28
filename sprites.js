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
    gold: { m: "#f0bf2e", l: "#fff1a6", d: "#a57510" }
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

  // key -> list of override filenames tried in ./assets/ (first that exists wins)
  const OVERRIDES = {
    goldPick:   ["GoldPicaxe.png"],
    woodSword:  ["wood sword.png", "sword.png", "WoodSword.png"],
    ironSword:  ["IronSword.png"],
    goldSword:  ["GoldSword.png"],
    woodHammer: ["WoodHammer.png"],
    ironHammer: ["IronHammer.png"],
    ironOre:    ["IronOre.png"],
    goldOre:    ["GoldOre.png"],
    plank:      ["WoodPlank.png"],
    stoneBrick: ["StoneBrick.png"],
    platform:   ["Platform.png"],
    rope:       ["Rope.png"],
    torch:      ["Torch.png"],
    mushroom:   ["Mushroom.png"],
    workbench:  ["Workbench.png"],
    furnace:    ["Furnace.png"],
    anvil:      ["Anvil.png"],
    dirtWall:   ["DirtWall.png"],
    stoneWall:  ["StoneWall.png"],
    woodWall:   ["WoodWall.png"],
    plankWall:  ["PlankWall.png"],
    brickWall:  ["StoneBrickWall.png"],
    ironBar:    ["IronBar.png"],
    goldBar:    ["GoldBar.png"],
    ironHelmet: ["IronHelmet.png"],
    ironChest:  ["IronChestplate.png"],
    ironLegs:   ["IronLeggings.png"],
    goldHelmet: ["GoldHelmet.png"],
    goldChest:  ["GoldChestplate.png"],
    goldLegs:   ["GoldLeggings.png"],
    healPotion: ["HealingPotion.png"],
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
    chest:      ["Chest.png"],
    chestOpen:  ["ChestOpen.png"],
    beam:       ["TimberBeam.png"],
    meat:       ["RawMeat.png"],
    feather:    ["Feather.png"],
    wool:       ["Wool.png"],
    gel:        ["Gel.png"],
    lens:       ["Lens.png"],
    bone:       ["Bone.png"],
    bunny:      ["Bunny.png"],
    bird:       ["Bird.png"],
    sheep:      ["Sheep.png"],
    slime:      ["Slime.png"],
    eye:        ["WanderingEye.png"],
    skeleton:   ["Skeleton.png"]
  };
  const WALL_KEYS = ["dirtWall", "stoneWall", "woodWall", "plankWall", "brickWall"];

  // Builds every generated sprite. `img` holds the loaded base textures and
  // `over` holds any override PNGs that were found.
  function buildAll(img, over) {
    const out = {};
    const gen = {
      goldPick: () => pickaxe(PAL.gold),
      woodSword: () => sword(PAL.wood), ironSword: () => sword(PAL.iron), goldSword: () => sword(PAL.gold),
      woodHammer: () => hammer(PAL.wood), ironHammer: () => hammer(PAL.iron),
      ironOre: () => ore(img.stone, "#d9a679", "#f6d2ae", "#8a5a3a"),
      goldOre: () => ore(img.stone, "#f2c230", "#fff3a0", "#a57510"),
      plank, stoneBrick, platform, rope, torch, mushroom, workbench, furnace, anvil,
      ironBar: () => bar(PAL.iron), goldBar: () => bar(PAL.gold),
      ironHelmet: () => helmet(PAL.iron), ironChest: () => chestplate(PAL.iron), ironLegs: () => leggings(PAL.iron),
      goldHelmet: () => helmet(PAL.gold), goldChest: () => chestplate(PAL.gold), goldLegs: () => leggings(PAL.gold),
      healPotion: potion, bomb, knife, glowstick, lantern, cloudCharm, swiftBoots,
      springBoots, regenBand, minerCharm, shieldCharm, chest: () => chest(false), chestOpen: () => chest(true), beam,
      meat, feather, wool, gel, lens, bone, bunny, bird, sheep, slime, eye
    };
    for (const [key, fn] of Object.entries(gen)) out[key] = over[key] || fn();
    if (over.skeleton) out.skeleton = over.skeleton; // otherwise skeletons are drawn in code
    // walls come from the matching block art (or an override), darkened
    const wallBase = { dirtWall: img.dirt, stoneWall: img.stone, woodWall: img.wood, plankWall: out.plank, brickWall: out.stoneBrick };
    for (const k of WALL_KEYS) out[k] = darken(over[k] || wallBase[k], 0.58);
    return out;
  }

  window.Sprites = { OVERRIDES, buildAll, darken };
})();
