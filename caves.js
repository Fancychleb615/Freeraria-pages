// Cave gameplay (v1.22): minecart riding, drawing the track, gas vents, and the host's cave events
// (cave-ins, monster nests that keep spawning, the Wandering Prospector).
//
// Track: any RAIL tile. A tile's track joins the neighbour on the same row first, otherwise one row up or down,
// so a run of rails stepping by one row draws (and rides) as a smooth 45-degree slope.
// Riding is local physics (like walking): others see you in a cart through the STATE "mc" flag.
// Cave events run only on the room's host (mobs it spawns sync like any other mob).
(function () {
  const TS = 16;
  const T = Items.T;
  const isRail = (id) => id === T.RAIL;
  const lineY = (r) => r * TS + 15;               // the top of the rail, in pixels, for a track tile on row r
  const CART_LIFT = 4;                            // the rider sits this far above the rail
  const MAX_SPEED = 560, PUSH = 520, FRICTION = 45, SLOPE_G = 760;

  // the row the track continues on in column x, coming from row r (or null: the track ends)
  function nextRow(getTile, x, r) {
    if (isRail(getTile(x, r))) return r;
    if (isRail(getTile(x, r - 1))) return r - 1;
    if (isRail(getTile(x, r + 1))) return r + 1;
    return null;
  }
  // height of the track (px) at pixel x, for a cart on column c / row r
  function trackY(getTile, px, c, r) {
    const cx = c * TS + 8, side = px >= cx ? 1 : -1;
    const nr = nextRow(getTile, c + side, r);
    if (nr === null) return lineY(r);
    return lineY(r) + (lineY(nr) - lineY(r)) * Math.min(0.5, Math.abs(px - cx) / TS);
  }

  // ---------------------------------------------------------------- drawing the track
  function drawRail(ctx, x, y, getTile) {
    const cx = x * TS + 8, cy = lineY(y);
    for (const s of [-1, 1]) {
      const nr = nextRow(getTile, x + s, y);
      const ey = nr === null ? cy : (cy + lineY(nr)) / 2;
      for (let t = 0; t < 8; t++) {
        const px = s > 0 ? cx + t : cx - 1 - t, py = Math.round(cy + (ey - cy) * (t + 0.5) / 8);
        ctx.fillStyle = "#3a2410"; ctx.fillRect(px, py + 1, 1, 2);            // sleeper shadow under the rail
        ctx.fillStyle = "#d8dce4"; ctx.fillRect(px, py - 1, 1, 1);             // rail top
        ctx.fillStyle = "#6a6e78"; ctx.fillRect(px, py, 1, 1);
      }
      if (nr === null) { ctx.fillStyle = "#8a2a2a"; ctx.fillRect(s > 0 ? x * TS + 14 : x * TS, cy - 4, 2, 5); }   // end bumper
    }
    ctx.fillStyle = "#8a5a2b";                                                 // wooden sleepers
    ctx.fillRect(cx - 3, cy + 1, 6, 2); ctx.fillRect(x * TS, cy + 1, 1, 2); ctx.fillRect(x * TS + 15, cy + 1, 1, 2);
  }

  // the cart itself, with its bottom on the rail at (x, railY); ang tilts it on slopes
  function drawCart(ctx, x, railY, ang) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(railY));
    if (ang) ctx.rotate(ang);
    ctx.fillStyle = "#1a1c22"; ctx.fillRect(-10, -13, 20, 11);
    ctx.fillStyle = "#5a606b"; ctx.fillRect(-9, -12, 18, 9);
    ctx.fillStyle = "#8a909b"; ctx.fillRect(-9, -12, 18, 2);
    ctx.fillStyle = "#3a3e48"; for (const rx of [-7, -1, 5]) ctx.fillRect(rx, -8, 2, 2);
    ctx.fillStyle = "#14151a"; ctx.fillRect(-8, -3, 5, 4); ctx.fillRect(3, -3, 5, 4);   // wheels
    ctx.fillStyle = "#9aa0ab"; ctx.fillRect(-6, -2, 1, 1); ctx.fillRect(5, -2, 1, 1);
    ctx.restore();
  }

  // ---------------------------------------------------------------- riding (local player)
  function mount(p, tx, ty) {
    p.cart = { c: tx, r: ty, x: tx * TS + 8, v: 0, air: 0, y: lineY(ty), vy: 0, ang: 0, hits: new Map(), t: 0 };
    p.hook = null; p.climbing = false;
    place(p);
  }
  function place(p) {
    const c = p.cart;
    p.x = c.x - p.w / 2; p.y = c.y - p.h - CART_LIFT;
    p.vx = c.v; p.vy = c.air ? c.vy : 0; p.onGround = !c.air;
    c.px = p.x; c.py = p.y;
  }
  function dismount(p, hop) {
    const c = p.cart;
    p.cart = null;
    if (!c) return;
    p.vx = c.v * 0.5; p.vy = hop ? -260 : (c.air ? c.vy : 0);
  }
  // the rider's head and body (the cart hides the legs, and its wheels may clip a slope's corner)
  const headHits = (p, c, env) => env.rectHitsSolid(c.x - p.w / 2 + 1, c.y - p.h - CART_LIFT, p.w - 2, p.h - 10);
  // inp: { dir, jump, down } · env: { getTile, isSolid(tx,ty), rectHitsSolid(x,y,w,h), W, H }
  // returns true while still riding
  function ride(p, dt, inp, env) {
    const c = p.cart;
    if (!c) return false;
    if (Math.abs(p.x - c.px) > 2 || Math.abs(p.y - c.py) > 2) { p.cart = null; return false; }   // teleported away
    c.t += dt;
    if (inp.down && c.t > 0.25) { dismount(p, true); return false; }
    const g = env.getTile;
    // pushing, friction and (on the track) gravity along the slope
    if (inp.dir) c.v += inp.dir * PUSH * dt;
    else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), FRICTION * dt);
    if (!c.air) {
      const slope = (trackY(g, c.x + 2, c.c, c.r) - trackY(g, c.x - 2, c.c, c.r)) / 4;
      c.v += SLOPE_G * slope / Math.sqrt(1 + slope * slope) * dt;
      c.ang = Math.atan(slope);
      if (inp.jump) { c.air = 1; c.vy = -320; }
    }
    c.v = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, c.v));
    const prev = { x: c.x, c: c.c, r: c.r, y: c.y };
    let nx = c.x + c.v * dt;
    if (!c.air) {
      // follow the track column by column
      while (Math.floor(nx / TS) !== c.c) {
        const d = nx > c.x ? 1 : -1, ncol = c.c + d, nr = nextRow(g, ncol, c.r);
        if (nr !== null) { c.c = ncol; c.r = nr; continue; }
        // end of the track: bounce off a wall, or fly off the end
        if (env.rectHitsSolid(ncol * TS, c.y - p.h - CART_LIFT, TS, p.h - 6)) { nx = d > 0 ? c.c * TS + 15.9 : c.c * TS + 0.1; c.v = -c.v * 0.25; }
        else { c.air = 1; c.vy = -Math.abs(c.v) * 0.12 - 60; }
        break;
      }
      c.x = nx;
      if (!c.air) c.y = trackY(g, c.x, c.c, c.r);
    }
    if (c.air) {
      c.x = nx;
      const oy = c.y;
      c.vy = Math.min(c.vy + 1400 * dt, 700);
      c.y += c.vy * dt;
      c.ang *= 0.9;
      const col = Math.floor(c.x / TS);
      // land on any track we fall onto, or that rises up under us (jumping at the bottom of a dip)
      for (let r = Math.floor(Math.min(oy, c.y) / TS) - 1; r <= Math.floor(c.y / TS) + 1; r++) {
        if (!isRail(g(col, r))) continue;
        const ty = trackY(g, c.x, col, r);
        if (c.y >= ty - 1 && (c.vy > 0 ? oy <= ty + 8 : c.y <= ty + 14)) { c.air = 0; c.c = col; c.r = r; c.y = ty; c.vy = 0; break; }
      }
      if (c.air) {
        if (headHits(p, c, env)) {                     // bumped the ceiling, or flew into a wall
          if (!headHits(p, Object.assign({}, c, { y: oy }), env)) { c.y = oy; c.vy = Math.max(0, c.vy); }
          else {
            // a ceiling stepping down ahead: dip under it if there's room, otherwise it's a wall
            let ducked = false;
            for (let d = 2; d <= 12 && !ducked; d += 2) if (!headHits(p, Object.assign({}, c, { y: oy + d }), env)) { c.y = oy + d; c.vy = Math.max(c.vy, 0); ducked = true; }
            if (!ducked) {                                // a wall: stop sideways but keep rising/falling
              c.x = prev.x; c.v = 0;
              if (headHits(p, c, env)) { c.y = oy; c.vy = Math.max(0, c.vy); }
            }
          }
        }
        const fx = Math.floor(c.x / TS), fy = Math.floor((c.y - 1) / TS);
        if (c.vy > 0 && env.isSolid(fx, fy)) {          // came down on plain ground (no track): you hop out
          c.y = fy * TS;
          place(p); p.y = fy * TS - p.h; dismount(p, false); p.vy = 0;
          return false;
        }
      }
      if (c.y > env.H * TS) { dismount(p, false); return false; }
    } else if (headHits(p, c, env)) {
      // the tunnel is too low here: stop
      Object.assign(c, prev); c.v = 0;
    }
    if (c.x < TS || c.x > (env.W - 1) * TS) { place(p); dismount(p, false); return false; }
    place(p);
    return true;
  }

  // ---------------------------------------------------------------- gas vents (everyone, locally)
  // A vent puffs for 3 s out of every 9 (each vent on its own timing). The cloud fills the 3x3 tiles above it.
  const ventPhase = (x, y) => WorldGen.hash2(x, y, 4242) * 9;
  const ventActive = (x, y, time) => ((time + ventPhase(x, y)) % 9) < 3;
  const cloudRect = (x, y) => [(x - 1) * TS, (y - 3) * TS, 3 * TS, 3 * TS];
  function drawGas(ctx, vents, time, particles) {
    for (const [x, y] of vents) {
      const ph = (time + ventPhase(x, y)) % 9;
      if (ph >= 3.6) continue;
      const a = ph < 0.4 ? ph / 0.4 : ph > 3 ? (3.6 - ph) / 0.6 : 1;
      for (let k = 0; k < 4; k++) {
        const bx = x * TS + 8 + Math.sin(time * 1.3 + k * 1.7 + x) * 12, by = y * TS - 10 - k * 9 + Math.sin(time * 2 + k) * 3;
        ctx.fillStyle = "rgba(150,210,80," + (0.16 * a).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(bx, by, 11 + k * 2, 0, Math.PI * 2); ctx.fill();
      }
      if (ph < 3 && Math.random() < 0.3) particles.push({ x: x * TS + 4 + Math.random() * 8, y: y * TS, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0.9, color: "#a8d05a", noGrav: true });
    }
  }
  // is this rect inside an active gas cloud? (checks vents near it)
  function inGas(getTile, rx, ry, rw, rh, time) {
    const x0 = Math.floor(rx / TS) - 2, x1 = Math.floor((rx + rw) / TS) + 2, y0 = Math.floor(ry / TS), y1 = Math.floor((ry + rh) / TS) + 4;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (getTile(x, y) !== T.GAS_VENT || !ventActive(x, y, time)) continue;
      const [cx, cy, cw, ch] = cloudRect(x, y);
      if (rx < cx + cw && rx + rw > cx && ry < cy + ch && ry + rh > cy) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- cave zones
  function zoneAt(world, tx, ty) {
    for (const z of (world && world.caveZones) || []) if (((tx - z.cx) / z.rx) ** 2 + ((ty - z.cy) / z.ry) ** 2 < 1.15) return z.kind;
    return null;
  }

  // ---------------------------------------------------------------- the host's cave events
  // api: { world(), players(), mobs (the mobs object), getTile, isSolid, getWall, isDay(), announce(text), rng() }
  function director(api) {
    let caveInT = 30, nestT = 1, prospT = 50, time = 0;
    const nestReady = new Map();
    const R = () => api.rng();
    const underground = (p) => {
      const w = api.world(), tx = Math.floor((p.x + 6) / TS), ty = Math.floor((p.y + 14) / TS);
      return tx > 0 && tx < w.W && ty > w.surface[tx] + 30 && ty < w.hellTop - 8;
    };
    // a floor spot in column x near row y0 (searching ±range rows): open tile with solid ground under it
    function floorNear(x, y0, range, tall) {
      for (let d = 0; d <= range; d++) for (const y of [y0 + d, y0 - d]) {
        if (!api.isSolid(x, y + 1)) continue;
        let ok = true;
        for (let k = 0; k < (tall || 2); k++) if (api.isSolid(x, y - k)) { ok = false; break; }
        if (ok) return y;
      }
      return null;
    }

    function caveIn() {
      const list = api.players().filter(underground);
      if (!list.length) return;
      const p = list[Math.floor(R() * list.length)];
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 27) / TS);
      // only under a real rock ceiling
      let roof = 0;
      for (let y = py - 2; y > py - 14; y--) if (api.isSolid(px, y)) { roof = 1; break; }
      if (!roof) return;
      const n = 4 + Math.floor(R() * 4);
      for (let i = 0; i < n; i++) {
        const x = px + Math.round((R() - 0.5) * 12);
        const fy = floorNear(x, py, 4, 2);
        if (fy === null) continue;
        let ceil = false;
        for (let y = fy - 2; y > fy - 14; y--) if (api.isSolid(x, y)) { ceil = true; break; }
        if (ceil) api.mobs.spawn("caveDust", x * TS + 1, (fy + 1) * TS - 6, { force: 1, life: -R() * 0.6 });
      }
    }

    // nests: what crawls out depends on where the nest is
    function nestType(x, y) {
      const w = api.world(), z = zoneAt(w, x, y);
      const r = R();
      if (z === "mushroom") return r < 0.6 ? "sporeling" : "fungalFloater";
      if (z === "crystal") return r < 0.6 ? "crystalSlime" : "shardling";
      const key = Biomes.at(w, x).key;
      if (key === "jungle") return r < 0.5 ? "hornet" : "jungleSlime";
      if (key === "snow") return r < 0.6 ? "iceSlime" : "skeleton";
      if (key === "desert") return r < 0.6 ? "scorpion" : "skeleton";
      return r < 0.65 ? "skeleton" : "slime";
    }
    function nests() {
      const w = api.world();
      for (const [nx, ny] of w.nests || []) {
        if (api.getTile(nx, ny) !== T.MONSTER_NEST) continue;
        const key = nx + "," + ny;
        if ((nestReady.get(key) || 0) > time) continue;
        if (!api.players().some((p) => Math.hypot(p.x / TS - nx, p.y / TS - ny) < 32)) continue;
        let near = 0;
        for (const m of api.mobs.all()) if (m.nest === key) near++;
        if (near >= 4) continue;
        const type = nestType(nx, ny), t = Mobs.TYPES[type];
        const side = R() < 0.5 ? -1 : 1;
        const sx = nx + side * (1 + Math.floor(R() * 3)), sy = floorNear(sx, ny, 3, Math.ceil(t.h / TS));
        if (sy === null) continue;
        api.mobs.spawn(type, sx * TS + (TS - t.w) / 2, t.fly ? (sy - 2) * TS : (sy + 1) * TS - t.h - 0.01, { force: 1, nest: key });
        nestReady.set(key, time + 6 + R() * 3);
      }
    }

    // the Wandering Prospector: turns up deep in the caves now and then, sells mining goods, leaves after a while
    const prospector = () => { for (const m of api.mobs.all()) if (m.type === "npcProspector") return m; return null; };
    function prospect() {
      const w = api.world(), m = prospector();
      if (m) {
        const age = time - (m.born || 0);
        const near = api.players().some((p) => Math.hypot(p.x - m.x, p.y - m.y) < 40 * TS);
        if (age > 480 || (age > 240 && !near)) {
          api.mobs.mobs.delete(m.id);
          if (near) api.announce("The Wandering Prospector packed up and moved on.");
        }
        return;
      }
      if (R() > 0.3) return;
      const list = api.players().filter(underground);
      if (!list.length) return;
      const p = list[Math.floor(R() * list.length)];
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 27) / TS);
      for (let tries = 0; tries < 20; tries++) {
        const x = px + (R() < 0.5 ? -1 : 1) * (20 + Math.floor(R() * 12));
        if (x < 3 || x > w.W - 4) continue;
        const y = floorNear(x, py, 10, 2);
        if (y === null || !api.getWall(x, y) || y < w.surface[x] + 20) continue;
        api.mobs.spawn("npcProspector", x * TS + 2, (y + 1) * TS - 28.01, { force: 1, born: time, facing: 1 });
        api.announce("A Wandering Prospector has set up camp somewhere in the caves nearby...");
        return;
      }
    }

    return {
      update(dt) {
        time += dt;
        if ((caveInT -= dt) <= 0) { caveInT = 35 + R() * 40; caveIn(); }
        if ((nestT -= dt) <= 0) { nestT = 1; nests(); }
        if ((prospT -= dt) <= 0) { prospT = 45; prospect(); }
      },
      caveIn, prospect
    };
  }

  window.Caves = { nextRow, trackY, lineY, drawRail, drawCart, mount, dismount, ride, CART_LIFT, drawGas, inGas, ventActive, zoneAt, director };
})();
