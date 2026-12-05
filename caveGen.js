// Cave content for world generation (v1.22, world gen 2): crystal caverns, mushroom caves, gem ores, geodes,
// monster nests, gas vents and minecart lines. Called from worldGen.js with its generator context, so it stays
// deterministic (same seed = same caves on every machine). Worlds made before v1.22 (gen 1) skip all of this.
//
// c = { W, H, k, seed, tiles, walls, liquid, surface, ashTop, rng, fbm2, scaleN, free, mark, used, chests, spawnX, inb }
(function () {
  const T = Items.T, WL = Items.W;
  const solid = (id) => !!(Items.TILES[id] && Items.TILES[id].solid);
  // rock that cave content may replace
  const ROCK = new Set([T.STONE, T.SANDSTONE, T.ICE, T.MUD, T.SNOW, T.DIRT, T.MOSS,
                        T.COPPER_ORE, T.IRON_ORE, T.SILVER_ORE, T.GOLD_ORE, T.MYTHRIL_ORE]);
  const GEM_TILES = [T.AMETHYST_ORE, T.SAPPHIRE_ORE, T.EMERALD_ORE, T.RUBY_ORE, T.DIAMOND_ORE];
  const inUsed = (c, x, y, pad) => c.used.some((r) => x >= r[0] - pad && x <= r[1] + pad && y >= r[2] - pad && y <= r[3] + pad);

  // ---------------------------------------------------------------- big cave zones
  // Each zone is a wide open cavern (an ellipse with noisy edges), lined with its own rock and walls.
  function zones(c) {
    const { W, k, surface, ashTop, rng } = c;
    const out = [];
    for (const [kind, per] of [["crystal", 2], ["mushroom", 2.2]]) {
      let made = 0;
      for (let tries = 0; made < c.scaleN(per) && tries < 260; tries++) {
        const rx = 26 + Math.floor(rng() * 18), ry = 12 + Math.floor(rng() * 7);
        const cx = 40 + rx + Math.floor(rng() * Math.max(1, W - 80 - rx * 2));
        if (Math.abs(cx - c.spawnX) < 60) continue;
        let g = 0, lim = 9999;
        for (let x = cx - rx; x <= cx + rx; x++) { g = Math.max(g, surface[x]); lim = Math.min(lim, ashTop[x]); }
        const minD = kind === "crystal" ? 95 : 55, maxD = kind === "crystal" ? 160 : 140;
        const cy = g + Math.round(minD * k) + Math.floor(rng() * (maxD - minD) * k);
        if (cy + ry > lim - 14 || cy - ry < g + 25) continue;
        if (!c.free(cx - rx - 3, cx + rx + 3, cy - ry - 3, cy + ry + 3, 22)) continue;
        carveZone(c, kind, cx, cy, rx, ry);
        c.mark(kind === "crystal" ? "Crystal cavern" : "Mushroom cave", cx - rx - 3, cx + rx + 3, cy - ry - 3, cy + ry + 3);
        out.push({ kind, cx, cy, rx, ry });
        made++;
      }
    }
    return out;
  }

  function carveZone(c, kind, cx, cy, rx, ry) {
    const { W, tiles, walls, liquid, rng, fbm2 } = c;
    const idx = (x, y) => y * W + x;
    const s = c.seed + (kind === "crystal" ? 7001 : 7002) + cx;
    const zd = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    // 1) open space, and the zone's own rock around it (natural caves running into it stay open)
    for (let y = cy - ry - 3; y <= cy + ry + 3; y++) for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
      if (!c.inb(x, y)) continue;
      const d = zd(x, y);
      if (d > 1.25) continue;
      const i = idx(x, y), n = fbm2(x * 0.09, y * 0.13, s, 3);
      if (d < 1.1) walls[i] = kind === "crystal" ? WL.CRYSTAL : WL.MUSHROOM;
      if (d < 0.62 + (n - 0.5) * 0.7) { tiles[i] = T.AIR; liquid[i] = 0; }
      else if (ROCK.has(tiles[i])) {
        if (kind === "crystal") tiles[i] = n > 0.56 ? T.CRYSTAL_BLOCK : T.STONE;
        else tiles[i] = T.MUD;
      }
    }
    // 2) two tunnels out to the rest of the caves, so the zone is never sealed off
    for (const side of [-1, 1]) {
      let x = cx + side * Math.round(rx * 0.7), y = cy + Math.round((rng() - 0.3) * ry * 0.6);
      for (let st = 0; st < 60; st++) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
          const tx = x + dx, ty = y + dy;
          if (!c.inb(tx, ty) || ty >= c.ashTop[Math.max(0, Math.min(W - 1, tx))] - 6) continue;
          if (ROCK.has(tiles[idx(tx, ty)]) || tiles[idx(tx, ty)] === T.CRYSTAL_BLOCK) { tiles[idx(tx, ty)] = T.AIR; liquid[idx(tx, ty)] = 0; }
          if (!walls[idx(tx, ty)]) walls[idx(tx, ty)] = WL.STONE;
        }
        x += side; if (rng() < 0.35) y += rng() < 0.5 ? -1 : 1;
        if (st > 8 && zd(x, y) > 1.4 && tiles[idx(x + side * 2, y)] === T.AIR && tiles[idx(x + side * 2, y - 1)] === T.AIR) break;
        if (x < 5 || x > W - 6) break;
      }
    }
    // 3) decoration on the floors
    const floorAt = (x, y) => tiles[idx(x, y)] === T.AIR && solid(tiles[idx(x, y + 1)]) && zd(x, y) < 1.05;
    for (let x = cx - rx; x <= cx + rx; x++) for (let y = cy - ry; y <= cy + ry; y++) {
      if (!c.inb(x, y + 1) || !floorAt(x, y)) continue;
      if (kind === "mushroom") {
        if (tiles[idx(x, y + 1)] === T.MUD) tiles[idx(x, y + 1)] = T.MUSHROOM_GRASS;
        const r = rng();
        if (r < 0.06) giantMushroom(c, x, y);
        else if (r < 0.3) tiles[idx(x, y)] = T.GLOW_MUSHROOM;
        else if (r < 0.33 && tiles[idx(x, y + 1)] === T.MUSHROOM_GRASS) tiles[idx(x, y + 1)] = T.GAS_VENT;
      } else {
        const r = rng();
        if (r < 0.17) tiles[idx(x, y)] = T.CRYSTAL;
        else if (r < 0.27) tiles[idx(x, y)] = T.CRYSTAL_BLUE;
      }
    }
    // 4) crystal caverns: gem ores packed in the walls, and hollow geodes you can crack into
    if (kind === "crystal") {
      for (let i = 0; i < 70; i++) {
        const a = rng() * Math.PI * 2, d = 0.75 + rng() * 0.4;
        const x = Math.round(cx + Math.cos(a) * rx * Math.sqrt(d)), y = Math.round(cy + Math.sin(a) * ry * Math.sqrt(d));
        if (!c.inb(x, y)) continue;
        const t = tiles[idx(x, y)];
        if (t !== T.STONE && t !== T.CRYSTAL_BLOCK) continue;
        const w = rng();
        tiles[idx(x, y)] = GEM_TILES[w < 0.28 ? 0 : w < 0.52 ? 1 : w < 0.74 ? 2 : w < 0.92 ? 3 : 4];
      }
      for (let g = 0; g < 2; g++) {
        const a = rng() * Math.PI * 2;
        bigGeode(c, Math.round(cx + Math.cos(a) * rx * 0.85), Math.round(cy + Math.sin(a) * ry * 0.85), 3 + Math.floor(rng() * 2));
      }
    }
    // 5) one chest with this zone's own loot
    for (let tries = 0; tries < 80; tries++) {
      const x = cx + Math.floor((rng() - 0.5) * rx), y = cy + Math.floor((rng() - 0.2) * ry);
      if (!c.inb(x, y + 1) || !floorAt(x, y) || tiles[idx(x, y - 1)] !== T.AIR) continue;
      tiles[idx(x, y)] = T.CHEST; c.chests.push([x, y, kind]);
      break;
    }
  }

  function giantMushroom(c, x, y) {
    const { W, tiles, rng } = c;
    const idx = (xx, yy) => yy * W + xx;
    const h = 3 + Math.floor(rng() * 4), half = 2 + Math.floor(rng() * 2);
    for (let yy = y - h - 1; yy <= y; yy++) for (let xx = x - half; xx <= x + half; xx++) if (!c.inb(xx, yy) || tiles[idx(xx, yy)] !== T.AIR) return;
    for (let i = 0; i < h; i++) tiles[idx(x, y - i)] = T.MUSHROOM_STEM;
    for (let xx = x - half; xx <= x + half; xx++) tiles[idx(xx, y - h)] = T.MUSHROOM_CAP;
    for (let xx = x - half + 1; xx <= x + half - 1; xx++) tiles[idx(xx, y - h - 1)] = T.MUSHROOM_CAP;
  }

  // a hollow ball: stone rind, crystal lining, crystals growing inside, a gem or two
  function bigGeode(c, gx, gy, r) {
    const { W, tiles, walls, liquid, rng } = c;
    const idx = (x, y) => y * W + x;
    for (let y = gy - r - 1; y <= gy + r + 1; y++) for (let x = gx - r - 1; x <= gx + r + 1; x++) {
      if (!c.inb(x, y)) continue;
      const d = Math.hypot(x - gx, y - gy), i = idx(x, y);
      if (d > r + 0.4) continue;
      walls[i] = WL.CRYSTAL; liquid[i] = 0;
      tiles[i] = d < r - 1.6 ? T.AIR : (d < r - 0.6 ? T.CRYSTAL_BLOCK : T.STONE);
    }
    for (let x = gx - r; x <= gx + r; x++) for (let y = gy - r; y <= gy + r; y++) {
      if (!c.inb(x, y + 1) || tiles[idx(x, y)] !== T.AIR || !solid(tiles[idx(x, y + 1)])) continue;
      if (rng() < 0.6) tiles[idx(x, y)] = rng() < 0.5 ? T.CRYSTAL : T.CRYSTAL_BLUE;
    }
    for (let n = 0; n < 2; n++) {
      const a = rng() * Math.PI * 2, x = Math.round(gx + Math.cos(a) * (r - 1)), y = Math.round(gy + Math.sin(a) * (r - 1));
      if (c.inb(x, y) && tiles[idx(x, y)] === T.CRYSTAL_BLOCK) tiles[idx(x, y)] = GEM_TILES[Math.floor(rng() * GEM_TILES.length)];
    }
  }

  // ---------------------------------------------------------------- monster nests (before underground structures)
  function nests(c) {
    const { W, k, tiles, walls, liquid, surface, ashTop, rng, fbm2 } = c;
    const idx = (x, y) => y * W + x;
    const out = [];
    for (let tries = 0; out.length < c.scaleN(3) && tries < 200; tries++) {
      const rx = 8 + Math.floor(rng() * 3), ry = 4 + Math.floor(rng() * 2);
      const cx = 30 + Math.floor(rng() * (W - 60));
      let g = 0, lim = 9999;
      for (let x = cx - rx; x <= cx + rx; x++) { g = Math.max(g, surface[x]); lim = Math.min(lim, ashTop[x]); }
      const cy = g + Math.round((45 + rng() * 110) * k);
      if (cy + ry > lim - 12 || Math.abs(cx - c.spawnX) < 50) continue;
      if (!c.free(cx - rx - 2, cx + rx + 2, cy - ry - 2, cy + ry + 2, 24)) continue;
      const floor = cy + ry - 1;
      for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, i = idx(x, y);
        if (d > 1.2) continue;
        walls[i] = WL.STONE;
        if (y > floor) { tiles[i] = T.STONE; continue; }
        if (d < 0.85 + (fbm2(x * 0.3, y * 0.3, c.seed + 9311, 2) - 0.5) * 0.4) { tiles[i] = T.AIR; liquid[i] = 0; }
        else if (ROCK.has(tiles[i]) || tiles[i] === T.AIR) tiles[i] = T.STONE;
      }
      tiles[idx(cx, floor)] = T.MONSTER_NEST;
      for (const [x, y] of [[cx - rx + 2, cy - ry + 1], [cx + rx - 2, cy - ry + 1], [cx - 3, floor], [cx + 4, floor]]) if (tiles[idx(x, y)] === T.AIR) tiles[idx(x, y)] = T.COBWEB;
      // a way in from each side
      for (const side of [-1, 1]) for (let s = rx - 1; s < rx + 14; s++) {
        const x = cx + side * s;
        for (let y = floor - 2; y <= floor; y++) if (ROCK.has(tiles[idx(x, y)])) { tiles[idx(x, y)] = T.AIR; liquid[idx(x, y)] = 0; }
      }
      c.mark("Monster nest", cx - rx - 2, cx + rx + 2, cy - ry - 2, cy + ry + 2);
      out.push([cx, floor]);
    }
    return out;
  }

  // ---------------------------------------------------------------- gems, geodes, gas vents (after structures)
  function minerals(c) {
    const { W, k, tiles, surface, ashTop, rng } = c;
    const idx = (x, y) => y * W + x;
    // [tile, per 1000 columns, min depth, max depth]: deeper = rarer gems
    const VEINS = [[T.AMETHYST_ORE, 70, 20, 100], [T.SAPPHIRE_ORE, 55, 45, 140], [T.EMERALD_ORE, 45, 75, 170],
                   [T.RUBY_ORE, 35, 105, 180], [T.DIAMOND_ORE, 16, 125, 185]];
    for (const [tile, per, minD, maxD] of VEINS) {
      for (let i = 0; i < c.scaleN(per); i++) {
        let x = Math.floor(rng() * W), y = surface[x] + Math.round((minD + rng() * (maxD - minD)) * k);
        if (y >= ashTop[x] - 4 || inUsed(c, x, y, 0)) continue;
        const n = 1 + Math.floor(rng() * 3);
        for (let s = 0; s < n; s++) {
          if (c.inb(x, y) && ROCK.has(tiles[idx(x, y)])) tiles[idx(x, y)] = tile;
          x += Math.round(rng() * 2 - 1); y += Math.round(rng() * 2 - 1);
        }
      }
    }
    // geode nodules: single tiles in rock, always touching open space so they can be spotted
    for (let i = 0, made = 0; made < c.scaleN(110) && i < c.scaleN(900); i++) {
      const x = 2 + Math.floor(rng() * (W - 4)), y = surface[x] + Math.round((25 + rng() * 150) * k);
      if (!c.inb(x, y) || y >= ashTop[x] - 4 || !ROCK.has(tiles[idx(x, y)]) || inUsed(c, x, y, 0)) continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tiles[idx(x + dx, y + dy)] === T.AIR)) continue;
      tiles[idx(x, y)] = T.GEODE; made++;
    }
    // gas vents in deep cave floors
    for (let i = 0, made = 0; made < c.scaleN(40) && i < c.scaleN(600); i++) {
      const x = 2 + Math.floor(rng() * (W - 4));
      let y = surface[x] + Math.round((70 + rng() * 110) * k);
      while (y < ashTop[x] - 10 && !(tiles[idx(x, y)] === T.AIR && tiles[idx(x, y + 1)] === T.STONE)) y++;
      if (y >= ashTop[x] - 10 || inUsed(c, x, y, 2)) continue;
      if (tiles[idx(x, y - 1)] !== T.AIR || tiles[idx(x, y - 2)] !== T.AIR) continue;
      tiles[idx(x, y + 1)] = T.GAS_VENT; made++;
    }
  }

  // ---------------------------------------------------------------- minecart lines (after structures)
  // Long tunnels with track through the cave layer: gentle slopes, wooden trestles over chasms, torches.
  function rails(c) {
    const { W, k, tiles, walls, liquid, surface, ashTop, rng } = c;
    const idx = (x, y) => y * W + x;
    const lines = [];
    for (let tries = 0; lines.length < c.scaleN(2.5) && tries < 160; tries++) {
      const len = 140 + Math.floor(rng() * 160), dir = rng() < 0.5 ? 1 : -1;
      const x0 = 30 + Math.floor(rng() * (W - 60)), xe = x0 + dir * len;
      if (xe < 25 || xe > W - 25) continue;
      let y = surface[x0] + Math.round((35 + rng() * 90) * k);
      const path = [];
      let slopeLeft = 0, slopeDir = 0, ok = true;
      for (let st = 0; st <= len && ok; st++) {
        const x = x0 + dir * st;
        let dy = 0;
        if (y < surface[x] + 25) dy = 1;                         // keep it in the cave layer
        else if (y > ashTop[x] - 18) dy = -1;
        else if (slopeLeft > 0) { dy = slopeDir; slopeLeft--; }
        else if (rng() < 0.08) { slopeDir = rng() < 0.5 ? -1 : 1; slopeLeft = 2 + Math.floor(rng() * 6); }
        y += dy;
        if (inUsed(c, x, y, 3) || lines.some((l) => l.some(([lx, ly]) => Math.abs(lx - x) < 3 && Math.abs(ly - y) < 8))) ok = false;
        path.push([x, y]);
      }
      if (!ok) continue;
      let minY = 9999, maxY = 0;
      for (const [x, yy] of path) { minY = Math.min(minY, yy); maxY = Math.max(maxY, yy); }
      path.forEach(([x, yy], n) => {
        for (let ty = yy - 4; ty < yy; ty++) { tiles[idx(x, ty)] = T.AIR; liquid[idx(x, ty)] = 0; if (!walls[idx(x, ty)]) walls[idx(x, ty)] = WL.STONE; }
        tiles[idx(x, yy)] = T.RAIL; liquid[idx(x, yy)] = 0;
        if (!walls[idx(x, yy)]) walls[idx(x, yy)] = WL.STONE;
        if (!solid(tiles[idx(x, yy + 1)])) {                     // a wooden trestle where the track crosses open caves
          tiles[idx(x, yy + 1)] = T.PLANK; liquid[idx(x, yy + 1)] = 0;
          if (n % 5 === 0) for (let ty = yy + 2; ty < yy + 14 && c.inb(x, ty) && !solid(tiles[idx(x, ty)]); ty++) tiles[idx(x, ty)] = T.BEAM;
        }
        if (n % 14 === 7 && tiles[idx(x, yy - 2)] === T.AIR) tiles[idx(x, yy - 2)] = T.TORCH;
      });
      // a supply chest at the start of the line
      const [sx, sy] = path[0], cxp = sx - dir;
      for (let ty = sy - 4; ty <= sy; ty++) { tiles[idx(cxp, ty)] = T.AIR; liquid[idx(cxp, ty)] = 0; if (!walls[idx(cxp, ty)]) walls[idx(cxp, ty)] = WL.PLANK; }
      if (!solid(tiles[idx(cxp, sy + 1)])) tiles[idx(cxp, sy + 1)] = T.PLANK;
      tiles[idx(cxp, sy)] = T.CHEST; c.chests.push([cxp, sy, "mine"]);
      c.mark("Minecart line", Math.min(x0, xe) - 1, Math.max(x0, xe) + 1, minY - 4, maxY + 1);
      lines.push(path);
    }
    return lines.length;
  }

  window.CaveGen = { zones, nests, minerals, rails };
})();
