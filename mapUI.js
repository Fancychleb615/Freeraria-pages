// World map: a 1-pixel-per-tile offscreen picture of the whole world, updated tile by tile
// when blocks or lava change (so opening it never lags), plus fog of war.
//  · corner minimap (top right, next to the room code) follows you with player dots
//  · M opens a big see-through map: drag or arrow keys to pan, wheel or +/- to zoom, M/Esc closes
// Fog of war: 4x4-tile cells are revealed around every player (yours and your teammates'),
// saved in the browser per world and shared with people who join (the host sends it).
(function () {
  const CELL = 4;
  const TS = 16;
  const PLAYER_COLORS = ["#3b6fd1", "#d14b3b", "#3bb36b", "#d1a23b", "#8a3bd1"];
  const ICONS = {                          // structure markers on the map
    "Starter house": ["⌂", "#ffd27a"], "Pyramid": ["▲", "#f0c860"], "Desert ruins": ["∩", "#e8c486"],
    "Watchtower": ["♖", "#d8d8e0"], "Camp": ["♨", "#ff9a4a"], "Wooden shrine": ["⛩", "#d8a060"],
    "Loot cache": ["▣", "#e8c84a"], "Mineshaft": ["⚒", "#c8a070"], "Buried cabin": ["⌂", "#b08050"],
    "Crystal cavern": ["♦", "#d090ff"], "Stone vault": ["■", "#a0a0b0"], "Shrine": ["✦", "#f0e090"],
    "Hell bridge": ["═", "#ff8a4a"], "Hell fortress": ["♜", "#ff5a3a"], "Hell tower": ["♖", "#ff7a4a"]
  };

  function hexToABGR(hex) {
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  }
  function darkenHex(hex, k) {
    const c = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  }

  // opts: { minimap: <canvas>, players() -> [{x, y, name, color, me}], settings }
  function create(world, opts) {
    const { W, H } = world;
    const { TILES, WALLS } = Items;
    const cwid = Math.ceil(W / CELL), chei = Math.ceil(H / CELL);

    // ---- colors (as 32-bit ABGR for fast ImageData writes)
    const tileCol = new Uint32Array(256), wallCol = new Uint32Array(256), tileOn = new Uint8Array(256);
    for (const [id, t] of Object.entries(TILES)) {
      if (t.solid || t.tree || t.platform || t.chest || t.station || t.climb || t.light || t.door) { tileOn[id] = 1; tileCol[id] = hexToABGR(t.color); }
    }
    for (const [id, w] of Object.entries(WALLS)) wallCol[id] = hexToABGR(darkenHex(w.color, 0.85));
    const WATER = hexToABGR("#2f6fd8");
    const LAVA = hexToABGR("#ff7a24"), CAVE = hexToABGR("#1a1410"), HELL = hexToABGR("#4a1408");
    const skyCols = []; for (let y = 0; y < H; y++) { const t = Math.min(1, y / 110); skyCols.push(hexToABGR("#" + [0x5a + t * 0x50, 0x8a + t * 0x48, 0xe8 + t * 0x17].map((v) => Math.round(Math.min(255, v)).toString(16).padStart(2, "0")).join(""))); }

    // ---- the map picture
    const map = document.createElement("canvas"); map.width = W; map.height = H;
    const mg = map.getContext("2d");
    const img = mg.createImageData(W, H);
    const px = new Uint32Array(img.data.buffer);
    function colorAt(x, y) {
      const i = y * W + x, t = world.tiles[i];
      if (tileOn[t]) return tileCol[t];
      if (world.liquid[i]) return world.liquid[i] & 16 ? WATER : LAVA;
      const w = world.walls[i];
      if (w) return wallCol[w];
      if (y <= world.surface[x]) return skyCols[y];
      return y >= world.hellCeil[x] ? HELL : CAVE;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px[y * W + x] = colorAt(x, y);
    mg.putImageData(img, 0, 0);
    let dirty = null;                                   // [x0, y0, x1, y1] waiting for putImageData
    const grow = (x, y) => {
      if (!dirty) dirty = [x, y, x, y];
      else { if (x < dirty[0]) dirty[0] = x; if (y < dirty[1]) dirty[1] = y; if (x > dirty[2]) dirty[2] = x; if (y > dirty[3]) dirty[3] = y; }
    };

    // ---- fog of war
    const explored = new Uint8Array(cwid * chei);
    const fog = document.createElement("canvas"); fog.width = cwid; fog.height = chei;
    const fg = fog.getContext("2d");
    const fogImg = fg.createImageData(cwid, chei);
    const fpx = new Uint32Array(fogImg.data.buffer);
    const FOG = hexToABGR("#0b0d18");
    fpx.fill(FOG);
    let fogDirty = true, exploredChanged = false;
    function setCell(i) { if (!explored[i]) { explored[i] = 1; fpx[i] = 0; fogDirty = true; exploredChanged = true; } }
    function reveal(tx, ty, r) {
      const c0x = Math.max(0, Math.floor((tx - r) / CELL)), c1x = Math.min(cwid - 1, Math.floor((tx + r) / CELL));
      const c0y = Math.max(0, Math.floor((ty - r) / CELL)), c1y = Math.min(chei - 1, Math.floor((ty + r) / CELL));
      for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
        const dx = (cx + 0.5) * CELL - tx, dy = (cy + 0.5) * CELL - ty;
        if (dx * dx + dy * dy <= r * r) setCell(cy * cwid + cx);
      }
    }
    function exportExplored() {
      const bytes = new Uint8Array(Math.ceil(explored.length / 8));
      for (let i = 0; i < explored.length; i++) if (explored[i]) bytes[i >> 3] |= 1 << (i & 7);
      let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return btoa(s);
    }
    function importExplored(b64) {
      if (!b64 || typeof b64 !== "string") return;
      try {
        const s = atob(b64);
        const n = Math.min(explored.length, s.length * 8);
        for (let i = 0; i < n; i++) if (s.charCodeAt(i >> 3) & (1 << (i & 7))) setCell(i);
      } catch (e) { console.warn("[Freeraria] couldn't read saved map", e); }
    }
    const storeKey = "freeraria-map2-" + world.seed + "-" + W + "x" + H;   // map2: line-of-sight exploring (v1.10)
    try { importExplored(localStorage.getItem(storeKey)); } catch (e) { /* storage blocked */ }
    function save() {
      if (!exploredChanged) return;
      exploredChanged = false;
      try { localStorage.setItem(storeKey, exportExplored()); } catch (e) { /* full or blocked */ }
    }

    function flush() {
      if (dirty) {
        mg.putImageData(img, 0, 0, dirty[0], dirty[1], dirty[2] - dirty[0] + 1, dirty[3] - dirty[1] + 1);
        dirty = null;
      }
      if (fogDirty) { fg.putImageData(fogImg, 0, 0); fogDirty = false; }
    }

    // ---- drawing helpers
    const revealAll = () => !!(opts.settings && opts.settings.mapReveal);
    function drawMapRegion(g, sx, sy, sw, sh, dx, dy, dw, dh) {
      g.imageSmoothingEnabled = false;
      g.drawImage(map, sx, sy, sw, sh, dx, dy, dw, dh);
      if (!revealAll()) {
        // crisp, fully opaque fog cells: nothing unexplored shows through, not even at the edges
        g.imageSmoothingEnabled = false;
        g.drawImage(fog, sx / CELL, sy / CELL, sw / CELL, sh / CELL, dx, dy, dw, dh);
      }
    }
    const isExplored = (tx, ty) => revealAll() || explored[Math.floor(ty / CELL) * cwid + Math.floor(tx / CELL)] === 1;
    function dot(g, x, y, r, color) {
      g.fillStyle = "#000"; g.fillRect(Math.round(x - r - 1), Math.round(y - r - 1), r * 2 + 2, r * 2 + 2);
      g.fillStyle = color; g.fillRect(Math.round(x - r), Math.round(y - r), r * 2, r * 2);
    }

    // ---- map markers: pins placed by an Ancient Compass (or shared by teammates). Only the pin is shown;
    // the area around it stays hidden until someone explores it.
    const markers = [];                              // { x, y, k: "arena" | "sanctum" }
    const MARK_STYLE = { arena: ["⚔", "#ffd04a", "Sword Shrine"], sanctum: ["☠", "#ff5a2a", "Hell Sanctum"] };
    const markKey = storeKey + "-marks";
    try { for (const m of JSON.parse(localStorage.getItem(markKey) || "[]")) addMarker(m.x, m.y, m.k); } catch (e) { /* none */ }
    function addMarker(x, y, k) {
      x = Math.round(+x); y = Math.round(+y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= W || y >= H) return false;
      if (markers.some((m) => Math.abs(m.x - x) < 4 && Math.abs(m.y - y) < 4)) return false;
      markers.push({ x, y, k: MARK_STYLE[k] ? k : "arena" });
      try { localStorage.setItem(markKey, JSON.stringify(markers)); } catch (e) { /* blocked */ }
      return true;
    }
    function drawPin(g, x, y, m, size, label) {
      const [ic, col, name] = MARK_STYLE[m.k] || MARK_STYLE.arena;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260);
      g.strokeStyle = "rgba(255,208,74," + (0.35 + 0.45 * pulse).toFixed(2) + ")"; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, size * 0.7 + pulse * 3, 0, Math.PI * 2); g.stroke();
      g.font = "bold " + size + "px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "#000"; g.fillText(ic, x + 1, y + 1);
      g.fillStyle = col; g.fillText(ic, x, y);
      if (label) {
        g.font = "bold 11px 'Courier New', monospace";
        g.fillStyle = "rgba(0,0,0,0.75)"; g.fillText(name, x + 1, y + size + 1);
        g.fillStyle = "#ffe8a0"; g.fillText(name, x, y + size);
      }
    }

    // ---- corner minimap
    const mm = opts.minimap, mmg = mm ? mm.getContext("2d") : null;
    const MM_SCALE = 2;
    function drawMinimap(me) {
      if (!mmg) return;
      const w = mm.width, h = mm.height, tw = w / MM_SCALE, th = h / MM_SCALE;
      const cx = me.x / TS, cy = me.y / TS;
      let sx = Math.round(cx - tw / 2), sy = Math.round(cy - th / 2);
      sx = Math.max(0, Math.min(W - tw, sx)); sy = Math.max(0, Math.min(H - th, sy));
      mmg.fillStyle = "#0b0d18"; mmg.fillRect(0, 0, w, h);
      drawMapRegion(mmg, sx, sy, tw, th, 0, 0, w, h);
      // structures you've found
      mmg.font = "bold 10px monospace"; mmg.textAlign = "center"; mmg.textBaseline = "middle";
      for (const st of world.structures) {
        if (st.x < sx || st.x > sx + tw || st.y < sy || st.y > sy + th || !isExplored(st.x, st.y)) continue;
        const ic = ICONS[st.name] || ["•", "#fff"];
        const x = (st.x - sx) * MM_SCALE, y = (st.y - sy) * MM_SCALE;
        mmg.fillStyle = "#000"; mmg.fillText(ic[0], x + 1, y + 1);
        mmg.fillStyle = ic[1]; mmg.fillText(ic[0], x, y);
      }
      // map markers (pinned to the minimap's edge when they're off it, so you know which way to go)
      for (const m of markers) {
        let x = (m.x - sx) * MM_SCALE, y = (m.y - sy) * MM_SCALE;
        const off = x < 6 || y < 6 || x > w - 6 || y > h - 6;
        x = Math.max(6, Math.min(w - 6, x)); y = Math.max(6, Math.min(h - 18, y));
        drawPin(mmg, x, y, m, off ? 9 : 12, false);
      }
      mmg.font = "bold 10px monospace"; mmg.textAlign = "center"; mmg.textBaseline = "middle";
      // spawn
      const spx = (world.spawnX - sx) * MM_SCALE, spy = (world.surface[world.spawnX] - 2 - sy) * MM_SCALE;
      if (spx >= 0 && spx <= w && spy >= 0 && spy <= h) { mmg.fillStyle = "#000"; mmg.fillText("★", spx + 1, spy + 1); mmg.fillStyle = "#fff36a"; mmg.fillText("★", spx, spy); }
      for (const p of opts.players()) {
        const x = (p.x / TS - sx) * MM_SCALE, y = (p.y / TS - sy) * MM_SCALE;
        if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
        dot(mmg, x, y, p.me ? 3 : 2, p.color);
        if (p.me) { mmg.strokeStyle = "#fff"; mmg.lineWidth = 1; mmg.strokeRect(Math.round(x - 4.5), Math.round(y - 4.5), 9, 9); }
      }
      // biome + depth label
      const b = Biomes.at(world, cx);
      const depth = cy < world.surface[Math.max(0, Math.min(W - 1, Math.floor(cx)))] + 3 ? b.name
        : cy >= world.hellTop ? "Underworld" : cy > world.ashTop[Math.floor(cx)] - 6 ? "Ash band" : "Underground";
      mmg.textAlign = "left"; mmg.textBaseline = "alphabetic"; mmg.font = "bold 10px 'Courier New', monospace";
      const label = depth + "  " + Math.floor(cx) + "," + Math.floor(cy);
      mmg.fillStyle = "rgba(0,0,0,0.6)"; mmg.fillRect(0, h - 13, mmg.measureText(label).width + 8, 13);
      mmg.fillStyle = "#e8eeff"; mmg.fillText(label, 4, h - 3);
    }

    // ---- full map overlay (M)
    const view = { open: false, cx: W / 2, cy: H / 2, scale: 1, drag: null, hover: null };
    function fitScale(cw, chh) { return Math.min(cw / W, chh / H); }
    function panel(cv) {
      const pw = Math.min(cv.width - 40, Math.max(320, cv.width * 0.9)), ph = Math.min(cv.height - 40, Math.max(240, cv.height * 0.82));
      return { x: Math.round((cv.width - pw) / 2), y: Math.round((cv.height - ph) / 2), w: Math.round(pw), h: Math.round(ph), top: 34, bottom: 30 };
    }
    function clampView(P) {
      const mw = P.w, mh = P.h - P.top - P.bottom;
      const halfW = mw / 2 / view.scale, halfH = mh / 2 / view.scale;
      view.cx = halfW * 2 >= W ? W / 2 : Math.max(halfW, Math.min(W - halfW, view.cx));
      view.cy = halfH * 2 >= H ? H / 2 : Math.max(halfH, Math.min(H - halfH, view.cy));
    }
    function openFull(me, cv) {
      view.open = true;
      const P = panel(cv);
      view.scale = Math.max(fitScale(P.w, P.h - P.top - P.bottom), 1);
      view.cx = me.x / TS; view.cy = me.y / TS;
      clampView(P);
    }
    function zoomAt(cv, factor, sx, sy) {
      const P = panel(cv), min = fitScale(P.w, P.h - P.top - P.bottom), mx = P.x + P.w / 2, my = P.y + P.top + (P.h - P.top - P.bottom) / 2;
      const ns = Math.max(min, Math.min(10, view.scale * factor));
      if (sx !== undefined) {           // keep the point under the cursor still
        const wx = view.cx + (sx - mx) / view.scale, wy = view.cy + (sy - my) / view.scale;
        view.cx = wx - (sx - mx) / ns; view.cy = wy - (sy - my) / ns;
      }
      view.scale = ns;
      clampView(P);
    }
    function pan(cv, dxPx, dyPx) { view.cx += dxPx / view.scale; view.cy += dyPx / view.scale; clampView(panel(cv)); }

    function drawFull(ctx) {
      if (!view.open) return;
      const cv = ctx.canvas, P = panel(cv);
      clampView(P);
      const mx = P.x, my = P.y + P.top, mw = P.w, mh = P.h - P.top - P.bottom;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "rgba(6,8,20,0.55)"; ctx.fillRect(P.x - 6, P.y - 6, P.w + 12, P.h + 12);
      ctx.strokeStyle = "#8fa6e8"; ctx.lineWidth = 2; ctx.strokeRect(P.x - 6, P.y - 6, P.w + 12, P.h + 12);
      // map: drawn fully opaque on a solid backing, so the world behind never shows through the fog
      const sw = mw / view.scale, sh = mh / view.scale;
      const sx = view.cx - sw / 2, sy = view.cy - sh / 2;
      ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
      ctx.fillStyle = "#0b0d18"; ctx.fillRect(mx, my, mw, mh);
      // drawImage with a source rect partly outside the image is fine in all browsers when clamped
      const csx = Math.max(0, sx), csy = Math.max(0, sy), cex = Math.min(W, sx + sw), cey = Math.min(H, sy + sh);
      if (cex > csx && cey > csy) {
        drawMapRegion(ctx, csx, csy, cex - csx, cey - csy,
          mx + (csx - sx) * view.scale, my + (csy - sy) * view.scale, (cex - csx) * view.scale, (cey - csy) * view.scale);
      }
      ctx.globalAlpha = 1;
      const toScreen = (tx, ty) => [mx + (tx - sx) * view.scale, my + (ty - sy) * view.scale];
      // structures
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const iconSize = Math.round(Math.max(11, Math.min(18, view.scale * 5)));
      for (const st of world.structures) {
        if (!isExplored(st.x, st.y)) continue;
        const [x, y] = toScreen(st.x, st.y);
        if (x < mx - 20 || y < my - 20 || x > mx + mw + 20 || y > my + mh + 20) continue;
        const ic = ICONS[st.name] || ["•", "#fff"];
        ctx.font = "bold " + iconSize + "px monospace";
        ctx.fillStyle = "#000"; ctx.fillText(ic[0], x + 1, y + 1);
        ctx.fillStyle = ic[1]; ctx.fillText(ic[0], x, y);
        if (view.scale >= 3) {
          ctx.font = "bold 11px 'Courier New', monospace";
          ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillText(st.name, x + 1, y + iconSize * 0.9 + 1);
          ctx.fillStyle = "#f2f0e0"; ctx.fillText(st.name, x, y + iconSize * 0.9);
        }
      }
      // map markers
      for (const m of markers) { const [x, y] = toScreen(m.x + 0.5, m.y); drawPin(ctx, x, y, m, 16, true); }
      // spawn point
      {
        const [x, y] = toScreen(world.spawnX + 0.5, world.surface[world.spawnX] - 2);
        ctx.font = "bold 18px monospace"; ctx.fillStyle = "#000"; ctx.fillText("★", x + 1, y + 1);
        ctx.fillStyle = "#fff36a"; ctx.fillText("★", x, y);
      }
      // players with names
      for (const p of opts.players()) {
        const [x, y] = toScreen(p.x / TS, p.y / TS);
        const r = p.me ? 5 : 4;
        dot(ctx, x, y, r, p.color);
        if (p.me) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x - r - 2.5), Math.round(y - r - 2.5), r * 2 + 5, r * 2 + 5); }
        ctx.font = "bold 12px 'Courier New', monospace";
        ctx.fillStyle = "rgba(0,0,0,0.75)"; ctx.fillText(p.name, x + 1, y - r - 9);
        ctx.fillStyle = p.me ? "#ffffff" : "#e8f0ff"; ctx.fillText(p.name, x, y - r - 10);
      }
      ctx.restore();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // header
      ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.font = "bold 15px 'Courier New', monospace"; ctx.fillStyle = "#ffe08a";
      ctx.fillText("World Map", P.x + 4, P.y + 14);
      ctx.font = "12px 'Courier New', monospace"; ctx.fillStyle = "#c8d2f0";
      const pct = Math.round(explored.reduce((a, b) => a + b, 0) / explored.length * 100);
      ctx.fillText("seed " + world.seed + " · " + W + "x" + H + " · explored " + (revealAll() ? "(all shown)" : pct + "%"), P.x + 120, P.y + 14);
      ctx.textAlign = "right";
      ctx.fillText("drag / arrows: pan   wheel / + -: zoom   M / Esc: close", P.x + P.w - 4, P.y + 14);
      // legend
      ctx.textAlign = "left";
      let lx = P.x + 4;
      const ly = P.y + P.h - 14;
      const sw2 = (col, label) => {
        ctx.fillStyle = "#000"; ctx.fillRect(lx, ly - 6, 12, 12);
        ctx.fillStyle = col; ctx.fillRect(lx + 1, ly - 5, 10, 10);
        ctx.fillStyle = "#dfe6ff"; ctx.fillText(label, lx + 16, ly);
        lx += 22 + ctx.measureText(label).width + 10;
      };
      for (const b of Biomes.LIST) sw2(b.map, b.name);
      sw2("#7d7d86", "Stone"); sw2("#ff7a24", "Lava"); sw2("#2f6fd8", "Water"); sw2("#4a1408", "Underworld"); sw2("#0b0d18", "Unexplored");
      ctx.fillStyle = "#ffd04a"; ctx.fillText("⚔ ☠ pins", lx, ly); lx += 80;
      ctx.fillStyle = "#fff36a"; ctx.fillText("★ spawn", lx, ly); lx += 80;
      ctx.fillStyle = "#ffd27a"; ctx.fillText("⌂ ▲ ♜ structures", lx, ly); lx += 170;
      if (view.hover) {
        const [hx, hy] = view.hover;
        if (hx >= 0 && hy >= 0 && hx < W && hy < H) {
          ctx.textAlign = "right"; ctx.fillStyle = "#c8d2f0";
          const known = isExplored(hx, hy);
          const where = !known ? "unexplored" : (hy <= world.surface[hx] + 2 ? Biomes.at(world, hx).name : hy >= world.hellTop ? "Underworld" : "Underground");
          ctx.fillText("X " + hx + "  Y " + hy + "  " + where, P.x + P.w - 4, ly);
        }
      }
      ctx.restore();
    }

    // ---- input while the big map is open (main.js forwards events)
    function onMouseDown(e, cv) { if (!view.open) return false; view.drag = { x: e.clientX, y: e.clientY }; return true; }
    function onMouseMove(e, cv) {
      if (!view.open) return false;
      const P = panel(cv), mx = P.x, my = P.y + P.top, mw = P.w, mh = P.h - P.top - P.bottom;
      const sx = view.cx - mw / 2 / view.scale, sy = view.cy - mh / 2 / view.scale;
      view.hover = [Math.floor(sx + (e.clientX - mx) / view.scale), Math.floor(sy + (e.clientY - my) / view.scale)];
      if (view.drag) { pan(cv, view.drag.x - e.clientX, view.drag.y - e.clientY); view.drag = { x: e.clientX, y: e.clientY }; }
      return true;
    }
    function onMouseUp() { view.drag = null; }
    function onWheel(e, cv) { if (!view.open) return false; zoomAt(cv, e.deltaY > 0 ? 1 / 1.25 : 1.25, e.clientX, e.clientY); return true; }
    function update(dt, keys, cv) {
      if (!view.open) return;
      const sp = 600 * dt;
      if (keys.ArrowLeft) pan(cv, -sp, 0);
      if (keys.ArrowRight) pan(cv, sp, 0);
      if (keys.ArrowUp) pan(cv, 0, -sp);
      if (keys.ArrowDown) pan(cv, 0, sp);
    }

    return {
      canvas: map, fog, explored,
      markTile(x, y) { if (x >= 0 && y >= 0 && x < W && y < H) { px[y * W + x] = colorAt(x, y); grow(x, y); } },
      markIndex(i) { this.markTile(i % W, (i / W) | 0); },
      reveal, flush, save, exportExplored, importExplored, drawMinimap, drawFull, isExplored,
      addMarker, markers: () => markers.slice(),
      exportMarkers: () => markers.map((m) => [m.x, m.y, m.k]),
      loadMarkers(list) { for (const e of list || []) if (Array.isArray(e)) addMarker(e[0], e[1], MARK_STYLE[e[2]] ? e[2] : "arena"); },
      // reveal the fog cell holding tile (tx, ty)
      see(tx, ty) { if (tx >= 0 && ty >= 0 && tx < W && ty < H) setCell(Math.floor(ty / CELL) * cwid + Math.floor(tx / CELL)); },
      isOpen: () => view.open,
      open: (me, cv) => openFull(me, cv), close: () => { view.open = false; view.drag = null; },
      toggle(me, cv) { if (view.open) this.close(); else openFull(me, cv); return view.open; },
      zoom: (cv, f) => zoomAt(cv, f), onMouseDown, onMouseMove, onMouseUp, onWheel, update,
      exploredPercent: () => Math.round(explored.reduce((a, b) => a + b, 0) / explored.length * 100)
    };
  }

  window.MapUI = { create, CELL, ICONS };
})();
