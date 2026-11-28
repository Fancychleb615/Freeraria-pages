// Freeraria: game loop, player, items, combat, building, rendering.
(function () {
  "use strict";

  const TS = 16;
  const { T, TILES, W: WL, WALLS, ITEMS, RECIPES } = Items;
  const HOTBAR = 10, INV_SIZE = 50;
  const REACH = 5.5;
  const PLAYER_COLORS = ["#3b6fd1", "#d14b3b", "#3bb36b", "#d1a23b", "#8a3bd1"];
  const ARMOR_PAL = { 1: ["#b4bac4", "#eef1f6", "#666d79"], 2: ["#f0bf2e", "#fff1a6", "#a57510"] };

  // ---------------------------------------------------------------- state
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const ui = {
    overlay: document.getElementById("overlay"), status: document.getElementById("status"),
    name: document.getElementById("nameInput"), seed: document.getElementById("seedInput"),
    room: document.getElementById("roomInput"), create: document.getElementById("btnCreate"),
    join: document.getElementById("btnJoin"), solo: document.getElementById("btnSolo")
  };

  let images = null, world = null, net = null, running = false;
  const mods = new Map(), wmods = new Map();           // every block / wall edit since generation
  const cam = { x: 0, y: 0 };
  const settings = Object.assign({ pvp: false, zoom: 3, help: true }, JSON.parse(localStorage.getItem("freeraria-settings") || "{}"));
  settings.pvp = false; // always start with PvP off

  let inv = new Array(INV_SIZE).fill(null);
  const ACC = ["acc1", "acc2", "acc3", "acc4", "acc5"];
  const equip = { head: null, chest: null, legs: null, acc1: null, acc2: null, acc3: null, acc4: null, acc5: null };
  const DAY_SECONDS = 600;               // one full day/night cycle = 10 minutes
  let tod = 8 / 24;                      // time of day, 0..1 (0 = midnight)
  let mobs = null, mobNetTimer = 0;
  let sel = 0, lastPlaceSlot = -1;
  let invDirty = true, craftTimer = 0, hudTimer = 0;
  let useCd = 0, mining = { x: -1, y: -1, layer: 0, dmg: 0, t: 0 };
  let netTimer = 0, time = 0, lightRes = null;
  const remotes = new Map();
  const projectiles = [], particles = [], flashes = [], toasts = [], lights = [];
  let fps = 0, fpsAcc = 0, fpsFrames = 0;
  const toastSeen = {};

  const keys = {}, pressed = {};
  const mouse = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false };

  const player = {
    x: 0, y: 0, w: 12, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, swing: null,
    name: "Player", color: PLAYER_COLORS[0], walk: 0, hurt: 0,
    hp: 100, maxHp: 100, dead: false, respawn: 0, lastHurt: -99, potionCd: 0,
    climbing: false, canDouble: true, iframes: 0, foodCd: 0
  };

  // ---------------------------------------------------------------- helpers
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const deg = (d) => d * Math.PI / 180;

  function toast(text, onceKey) {
    if (onceKey) { if (toastSeen[onceKey] && time - toastSeen[onceKey] < 3) return; toastSeen[onceKey] = time; }
    toasts.push({ text, t: 4 });
    if (toasts.length > 5) toasts.shift();
  }

  const inb = (x, y) => x >= 0 && y >= 0 && x < world.W && y < world.H;
  function getTile(x, y) { if (y < 0) return T.AIR; if (!inb(x, y)) return T.STONE; return world.tiles[y * world.W + x]; }
  function getWall(x, y) { return inb(x, y) ? world.walls[y * world.W + x] : 0; }
  function setTile(x, y, id) { if (!inb(x, y)) return; const i = y * world.W + x; world.tiles[i] = id; mods.set(i, id); }
  function setWall(x, y, id) { if (!inb(x, y)) return; const i = y * world.W + x; world.walls[i] = id; wmods.set(i, id); }
  const def = (id) => TILES[id] || {};
  const isSolid = (x, y) => !!def(getTile(x, y)).solid;
  const groundOK = (x, y) => isSolid(x, y + 1) || getTile(x, y + 1) === T.PLATFORM;
  const torchSupported = (x, y) => getWall(x, y) || isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y + 1);

  function rectHitsSolid(x, y, w, h) {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.001) / TS);
    const y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.001) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isSolid(tx, ty)) return true;
    return false;
  }
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  const shoulder = (p) => ({ x: p.x + p.w / 2, y: p.y + 11 });
  const mouseWorld = () => ({ x: mouse.x / settings.zoom + cam.x, y: mouse.y / settings.zoom + cam.y });
  function inReach(tx, ty) {
    const cx = player.x + player.w / 2, cy = player.y + player.h / 2;
    return Math.hypot((tx + 0.5) * TS - cx, (ty + 0.5) * TS - cy) <= (REACH + (hasEffect("miner") ? 1.5 : 0)) * TS;
  }
  function seedFromText(text) {
    text = (text || "").trim();
    if (!text) return (Math.random() * 0x7fffffff) | 0;
    if (/^-?\d+$/.test(text)) return parseInt(text, 10) | 0;
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h | 0;
  }

  // ---------------------------------------------------------------- time of day
  const hours = () => (tod * 24) % 24;
  function daylight() {
    const h = hours();
    if (h >= 7 && h < 18) return 1;
    if (h >= 20 || h < 5) return 0;
    return h < 7 ? (h - 5) / 2 : 1 - (h - 18) / 2;
  }
  const isDay = () => { const h = hours(); return h >= 5.5 && h < 19.5; };
  function clockText() {
    const h = hours(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return (isDay() ? "\u2600 Day " : "\u263E Night ") + String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
  }
  function skipTime(night) {
    tod = night ? 20.5 / 24 : 7 / 24;
    if (net && net.connected()) net.sendTime(tod);
    toast(night ? "Skipped to night: slimes and eyes come out" : "Skipped to day");
  }

  // ---------------------------------------------------------------- mobs glue
  const myActor = () => (net && net.connected() ? net.actorNr : 0);
  const mobAuthority = () => !net || !net.connected() || net.isMaster();
  const mobApi = {
    world: () => world, isSolid: (x, y) => isSolid(x, y), getTile: (x, y) => getTile(x, y), getWall: (x, y) => getWall(x, y),
    players: () => {
      const out = [];
      if (!player.dead) out.push(player);
      for (const r of remotes.values()) if (!r.dead) out.push({ x: r.x, y: r.y, w: 12, h: 28 });
      return out;
    },
    isAuthority: mobAuthority, isDay: () => isDay(), myActor
  };
  function hitMob(m, dmg, kx, ky) {
    m.hurt = 0.2;
    floatText(m.x + m.w / 2, m.y - 2, "-" + dmg, "#ffd060");
    if (mobAuthority()) { const res = mobs.hit(m.id, dmg, kx, ky); if (res) mobDied(res, myActor()); }
    else net.sendMobHit({ id: m.id, dmg, kx: Math.round(kx), ky: Math.round(ky) });
  }
  function mobDied(res, killer) {           // authority only
    const msg = { id: res.id, t: res.type, x: res.x, y: res.y, k: killer, d: res.drops };
    if (net && net.connected()) net.sendMobDie(msg);
    onMobDie(msg);
  }
  function onMobDie(msg) {
    mobs.remove(msg.id);
    const col = { slime: "#5ccf5c", eye: "#c0303a", skeleton: "#ece6d4", bunny: "#f2ede4", bird: "#4a7ad8", sheep: "#f6f2ea" }[msg.t] || "#ccc";
    for (let i = 0; i < 14; i++) particles.push({ x: msg.x, y: msg.y, vx: (Math.random() - 0.5) * 180, vy: -Math.random() * 180, life: 0.7, color: col });
    if (msg.k === myActor() && msg.d && msg.d.length) {
      msg.d.forEach(([id, n]) => give(id, n));
      toast("+" + msg.d.map(([id, n]) => n + " " + ITEMS[id].name).join(", "));
    }
  }
  function hitMobsInArc(sw) {
    const it = sw.item, s = shoulder(player);
    const dmg = sw.kind === "sword" ? it.dmg : Math.max(2, Math.round(it.power * 3));
    const range = sw.kind === "sword" ? 38 : 28;
    for (const m of [...mobs.all()]) {
      const dx = m.x + m.w / 2 - s.x, dy = m.y + m.h / 2 - s.y;
      if (Math.hypot(dx, dy) < range + Math.max(m.w, m.h) / 2 && dx * sw.facing > -8) hitMob(m, dmg, sw.facing * 140, -130);
    }
  }
  function openChest(x, y) {
    if (getTile(x, y) !== T.CHEST) return;
    setTile(x, y, T.CHEST_OPEN);
    if (net) net.sendTiles([[x, y, T.CHEST_OPEN, 0]]);
    const loot = Items.chestLoot(WorldGen.chestRng(world.seed, x, y));
    loot.forEach(([id, n]) => give(id, n));
    toast("Chest: " + loot.map(([id, n]) => n + " " + ITEMS[id].name).join(", "));
    burst(x, y, "#f2c230", 12);
  }
  function eat(slot) {
    const it = ITEMS[inv[slot].id];
    if (player.foodCd > 0) { toast("Still full: " + Math.ceil(player.foodCd) + "s", "foodcd"); return; }
    if (player.hp >= player.maxHp) { toast("Already at full health", "fullhp"); return; }
    player.hp = Math.min(player.maxHp, player.hp + it.heal);
    player.foodCd = it.cooldown;
    useOne(slot);
    floatText(player.x + 6, player.y - 4, "+" + it.heal, "#6aff7a");
  }

  // ---------------------------------------------------------------- inventory
  function changed() { invDirty = true; }
  function addItem(id, n) {
    const it = ITEMS[id];
    for (let i = 0; i < INV_SIZE && n > 0; i++) {
      const s = inv[i];
      if (s && s.id === id && s.n < it.max) { const m = Math.min(n, it.max - s.n); s.n += m; n -= m; }
    }
    for (let i = 0; i < INV_SIZE && n > 0; i++) {
      if (!inv[i]) { const m = Math.min(n, it.max); inv[i] = { id, n: m }; n -= m; }
    }
    changed();
    return n;
  }
  function give(id, n) { if (addItem(id, n) > 0) toast("Inventory full!", "full"); }
  function count(id) { let c = 0; for (const s of inv) if (s && s.id === id) c += s.n; return c; }
  function removeItem(id, n) {
    if (count(id) < n) return false;
    for (let i = INV_SIZE - 1; i >= 0 && n > 0; i--) {
      const s = inv[i];
      if (s && s.id === id) { const m = Math.min(n, s.n); s.n -= m; n -= m; if (s.n <= 0) inv[i] = null; }
    }
    changed();
    return true;
  }
  function useOne(slot) { const s = inv[slot]; if (!s) return; s.n--; if (s.n <= 0) inv[slot] = null; changed(); }
  function roomFor(id, n) {
    const it = ITEMS[id]; let room = 0;
    for (const s of inv) room += !s ? it.max : (s.id === id ? it.max - s.n : 0);
    return room >= n;
  }
  function defense() {
    let d = 0;
    for (const k of ["head", "chest", "legs"]) if (equip[k]) d += ITEMS[equip[k].id].def;
    const t = armorTiers();
    if (t[0] && t[0] === t[1] && t[1] === t[2]) d += 2; // full set bonus
    if (hasEffect("shield")) d += 4;
    return d;
  }
  function armorTiers() { return ["head", "chest", "legs"].map((k) => equip[k] ? ITEMS[equip[k].id].tier : 0); }
  const hasEffect = (e) => ACC.some((k) => equip[k] && ITEMS[equip[k].id].effect === e);
  const myAccs = () => ACC.map((k) => equip[k] && equip[k].id).filter(Boolean);
  function heldItem() { const s = inv[sel]; return s ? ITEMS[s.id] : null; }
  function heldLight() { const it = heldItem(); return Math.max(it && it.light ? it.light : 0, hasEffect("miner") ? 0.75 : 0); }

  function nearStations() {
    const out = {};
    const cx = Math.floor((player.x + 6) / TS), cy = Math.floor((player.y + 14) / TS);
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) {
      const st = def(getTile(x, y)).station;
      if (st) out[st] = true;
    }
    return out;
  }
  function canCraft(r, near) {
    if (r.station && !(near || nearStations())[r.station]) return false;
    return r.ing.every(([id, n]) => count(id) >= n);
  }
  function recipeList() { const near = nearStations(); return RECIPES.map((r) => ({ recipe: r, can: canCraft(r, near) })); }
  function craft(r) {
    if (!canCraft(r)) return false;
    if (!roomFor(r.out, r.n)) { toast("No room in your inventory"); return false; }
    r.ing.forEach(([id, n]) => removeItem(id, n));
    addItem(r.out, r.n);
    toast("Crafted " + ITEMS[r.out].name + (r.n > 1 ? " ×" + r.n : ""));
    return true;
  }

  // ---------------------------------------------------------------- world
  function buildWorld(seed, modList, wallList) {
    world = WorldGen.generate(seed);
    world.horizon = Math.round(world.surface.reduce((a, b) => a + b, 0) / world.W);
    mods.clear(); wmods.clear();
    (modList || []).forEach(([x, y, id]) => setTile(x, y, id));
    (wallList || []).forEach(([x, y, id]) => setWall(x, y, id));
  }
  function worldForSync() {
    const m = [], w = [];
    mods.forEach((id, i) => m.push([i % world.W, (i / world.W) | 0, id]));
    wmods.forEach((id, i) => w.push([i % world.W, (i / world.W) | 0, id]));
    return { seed: world.seed, mods: m, wmods: w };
  }
  function spawnPlayer() {
    const tx = world.spawnX;
    let ty = 0;
    while (ty < world.H && !isSolid(tx, ty) && !isSolid(tx + 1, ty)) ty++;
    player.x = tx * TS + 2; player.y = ty * TS - player.h - 1;
    player.vx = player.vy = 0;
    cam.x = player.x - canvas.width / settings.zoom / 2;
    cam.y = player.y - canvas.height / settings.zoom / 2;
  }

  // Removes a block and anything that depends on it (door halves, trees, things standing on it, torches).
  function breakTile(x, y, doGive) {
    const changes = [];
    const remove = (tx, ty) => {
      const id = getTile(tx, ty);
      if (id === T.AIR) return;
      setTile(tx, ty, T.AIR);
      changes.push([tx, ty, T.AIR, 0]);
      burst(tx, ty, def(id).color, 6);
      if (doGive && def(id).drop) give(def(id).drop, 1);
    };
    const clearDoorTop = (tx, ty) => { if (getTile(tx, ty) === T.DOOR_TOP) { setTile(tx, ty, T.AIR); changes.push([tx, ty, T.AIR, 0]); } };
    const fellAbove = (tx, ty) => { let yy = ty - 1; while (def(getTile(tx, yy)).tree) { remove(tx, yy); yy--; } };

    const id = getTile(x, y);
    if (id === T.DOOR_TOP) { clearDoorTop(x, y); if (getTile(x, y + 1) === T.DOOR_BOTTOM) remove(x, y + 1); }
    else if (id === T.DOOR_BOTTOM) { remove(x, y); clearDoorTop(x, y - 1); }
    else { remove(x, y); if (def(id).tree) fellAbove(x, y); }

    if (def(id).solid || id === T.PLATFORM) {
      const above = getTile(x, y - 1);
      if (def(above).tree) fellAbove(x, y);
      else if (above === T.DOOR_BOTTOM) { remove(x, y - 1); clearDoorTop(x, y - 2); }
      else if (def(above).ground) remove(x, y - 1);
    }
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1]]) {
      if (getTile(nx, ny) === T.TORCH && !torchSupported(nx, ny)) remove(nx, ny);
    }
    return changes;
  }

  function playersOverlap(px, py, pw, ph) {
    if (!player.dead && overlap(px, py, pw, ph, player.x, player.y, player.w, player.h)) return true;
    for (const r of remotes.values()) if (!r.dead && overlap(px, py, pw, ph, r.x, r.y, 12, 28)) return true;
    return false;
  }

  function tryPlaceTile(slot, tx, ty) {
    const s = inv[slot]; if (!s) return false;
    const it = ITEMS[s.id];
    if (!inReach(tx, ty) || tx < 0 || tx >= world.W || ty < 1 || ty >= world.H - 1) return false;
    if (getTile(tx, ty) !== T.AIR) return false;
    let changes;
    if (it.tile === T.DOOR_BOTTOM) {
      if (getTile(tx, ty - 1) !== T.AIR || !groundOK(tx, ty)) return false;
      setTile(tx, ty, T.DOOR_BOTTOM); setTile(tx, ty - 1, T.DOOR_TOP);
      changes = [[tx, ty, T.DOOR_BOTTOM, 0], [tx, ty - 1, T.DOOR_TOP, 0]];
    } else {
      const d = def(it.tile);
      if (d.ground && !groundOK(tx, ty)) return false;
      if (it.tile === T.TORCH && !torchSupported(tx, ty)) return false;
      if (it.tile === T.ROPE && !(isSolid(tx, ty - 1) || [T.ROPE, T.PLATFORM].includes(getTile(tx, ty - 1)) || getTile(tx, ty + 1) === T.ROPE)) return false;
      const touching = getWall(tx, ty) || getTile(tx - 1, ty) || getTile(tx + 1, ty) || getTile(tx, ty - 1) || getTile(tx, ty + 1);
      if (!touching) return false;
      if (d.solid && playersOverlap(tx * TS, ty * TS, TS, TS)) return false;
      setTile(tx, ty, it.tile);
      changes = [[tx, ty, it.tile, 0]];
    }
    useOne(slot);
    if (net) net.sendTiles(changes);
    return true;
  }

  function tryPlaceWall(slot, tx, ty) {
    const s = inv[slot]; if (!s) return false;
    const it = ITEMS[s.id];
    if (!inReach(tx, ty) || !inb(tx, ty) || getWall(tx, ty)) return false;
    const touching = getTile(tx, ty) || getWall(tx - 1, ty) || getWall(tx + 1, ty) || getWall(tx, ty - 1) || getWall(tx, ty + 1) ||
      getTile(tx - 1, ty) || getTile(tx + 1, ty) || getTile(tx, ty - 1) || getTile(tx, ty + 1);
    if (!touching) return false;
    setWall(tx, ty, it.wall);
    useOne(slot);
    if (net) net.sendTiles([[tx, ty, it.wall, 1]]);
    return true;
  }

  // Runtime structure builder (used by Settings > Build a test cabin)
  function testCabin() {
    if (!world || player.dead) return;
    const ptx = Math.floor((player.x + 6) / TS);
    let gy = Math.floor((player.y + player.h) / TS);
    while (gy < world.H - 1 && !isSolid(ptx, gy)) gy++;
    const x0 = player.facing > 0 ? ptx + 3 : ptx - 13;
    if (x0 < 2 || x0 + 12 > world.W) { toast("Too close to the world edge"); return; }
    const changes = [];
    const api = {
      get: getTile, getWall,
      set: (x, y, v) => { if (inb(x, y) && getTile(x, y) !== v) { setTile(x, y, v); changes.push([x, y, v, 0]); } },
      setWall: (x, y, v) => { if (inb(x, y) && getWall(x, y) !== v) { setWall(x, y, v); changes.push([x, y, v, 1]); } }
    };
    WorldGen.buildCabin(api, x0, gy);
    if (net) net.sendTiles(changes);
    toast("Test cabin built (" + changes.length + " edits)");
  }
  function testKit() {
    [["ironOre", 30], ["goldOre", 40], ["ironBar", 40], ["goldBar", 60], ["wood", 120], ["stone", 120], ["mushroom", 12],
     ["gel", 20], ["lens", 4], ["bone", 12], ["feather", 10], ["wool", 8], ["meat", 6]].forEach(([id, n]) => give(id, n));
    toast("Test materials added. Craft near a workbench / furnace / anvil.");
  }

  // ---------------------------------------------------------------- effects
  function burst(tx, ty, color, n) {
    for (let i = 0; i < n; i++) particles.push({
      x: (tx + 0.2 + Math.random() * 0.6) * TS, y: (ty + 0.2 + Math.random() * 0.6) * TS,
      vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 140 - 20, life: 0.5 + Math.random() * 0.4, color: color || "#ccc"
    });
  }
  function floatText(x, y, text, color) { particles.push({ x, y, vx: 0, vy: -40, life: 1, color, text, noGrav: true }); }

  // ---------------------------------------------------------------- swings
  function swingAngle(sw, p) {
    if (sw.kind === "sword") return sw.aim + sw.facing * deg(lerp(-120, 80, 1 - Math.pow(1 - p, 4)));
    const wind = sw.kind === "hammer" ? 0.32 : 0.25;
    const e = p < wind ? -0.18 * Math.sin(p / wind * Math.PI) : 1 - Math.pow(1 - (p - wind) / (1 - wind), 3);
    return sw.aim + sw.facing * deg(sw.kind === "hammer" ? lerp(-120, 45, e) : lerp(-105, 35, e));
  }

  function startSwing(it) {
    const s = shoulder(player), m = mouseWorld();
    const aim = Math.atan2(m.y - s.y, m.x - s.x);
    player.facing = Math.cos(aim) >= 0 ? 1 : -1;
    const dur = it.speed * (hasEffect("miner") ? 0.8 : 1);
    player.swing = { kind: it.kind, aim, facing: player.facing, t: 0, dur, hit: false, item: it, icon: it.icon };
    if (net) net.sendSwing({ k: it.kind, i: it.icon, a: +aim.toFixed(3), f: player.facing, d: +dur.toFixed(3) });
  }

  function hitBlock(tx, ty, layer, power, hard, color) {
    if (mining.x !== tx || mining.y !== ty || mining.layer !== layer) mining = { x: tx, y: ty, layer, dmg: 0, t: 0 };
    mining.dmg += power; mining.t = 0;
    flashes.push({ x: tx, y: ty, t: 0.12 });
    burst(tx, ty, color, 2);
    if (mining.dmg >= hard) { mining = { x: -1, y: -1, layer: 0, dmg: 0, t: 0 }; return true; }
    return false;
  }

  function swingImpact(sw) {
    const m = mouseWorld();
    const tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS);
    const it = sw.item;
    hitMobsInArc(sw);
    if (sw.kind === "pickaxe") {
      const id = getTile(tx, ty);
      if (id === T.AIR || !inReach(tx, ty) || !inb(tx, ty)) return;
      if (id === T.CHEST) { openChest(tx, ty); return; }
      const d = def(id);
      if (d.minTier && it.tier < d.minTier) { flashes.push({ x: tx, y: ty, t: 0.12 }); toast("You need a better pickaxe for " + d.name, "tier"); return; }
      if (hitBlock(tx, ty, 0, it.power, d.hard || 2, d.color)) {
        const changes = breakTile(tx, ty, true);
        if (net) net.sendTiles(changes);
      }
    } else if (sw.kind === "hammer") {
      const w = getWall(tx, ty);
      if (!w || !inReach(tx, ty)) return;
      if (def(getTile(tx, ty)).opaque) { toast("A block is in front of that wall", "wallblocked"); return; }
      const wd = WALLS[w];
      if (hitBlock(tx, ty, 1, it.power, wd.hard, wd.color)) {
        setWall(tx, ty, 0);
        burst(tx, ty, wd.color, 6);
        give(wd.drop, 1);
        if (net) net.sendTiles([[tx, ty, 0, 1]]);
      }
    } else if (sw.kind === "sword" && net) {
      const s = shoulder(player);
      for (const [actor, r] of remotes) {
        const dx = r.x + 6 - s.x, dy = r.y + 14 - s.y;
        if (pvpAllowed(r) && Math.hypot(dx, dy) < 36 && dx * sw.facing > -6) {
          net.sendDamage({ t: actor, dmg: it.dmg, kx: sw.facing * 240, ky: -200, by: player.name });
          r.hurt = 0.25;
        }
      }
    }
  }

  const pvpAllowed = (r) => settings.pvp && r.pvp && !r.dead;

  // ---------------------------------------------------------------- combat & health
  function applyDamage(dmg, kx, ky, by) {
    if (player.dead || player.iframes > 0) return;
    player.iframes = 0.5;
    const real = Math.max(1, Math.round(dmg - defense() * 0.5));
    player.hp -= real;
    player.hurt = 0.3; player.lastHurt = time;
    const kb = hasEffect("shield") ? 0.3 : 1;
    player.vx = kx * kb; player.vy = ky * kb; player.onGround = false;
    floatText(player.x + 6, player.y - 4, "-" + real, "#ff6060");
    if (player.hp <= 0) die(by);
  }
  function die(by) {
    player.dead = true; player.hp = 0; player.respawn = 5; player.swing = null;
    for (let i = 0; i < 20; i++) particles.push({ x: player.x + 6, y: player.y + 14, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 220, life: 1, color: "#c2232f" });
    const msg = by ? player.name + " was slain by " + by : player.name + " was blown up";
    toast(msg);
    if (net) net.sendMsg(msg);
  }
  function drinkPotion(slot) {
    const it = ITEMS[inv[slot].id];
    if (player.potionCd > 0) { toast("Potion cooldown: " + Math.ceil(player.potionCd) + "s", "potcd"); return; }
    if (player.hp >= player.maxHp) { toast("Already at full health", "fullhp"); return; }
    player.hp = Math.min(player.maxHp, player.hp + it.heal);
    player.potionCd = it.cooldown;
    useOne(slot);
    floatText(player.x + 6, player.y - 4, "+" + it.heal, "#6aff7a");
  }
  function quickHeal() {
    const slot = inv.findIndex((s) => s && ITEMS[s.id].kind === "potion");
    if (slot < 0) toast("No healing potions", "nopot"); else drinkPotion(slot);
  }

  // ---------------------------------------------------------------- projectiles
  function throwItem(slot) {
    const it = ITEMS[inv[slot].id];
    const s = shoulder(player), m = mouseWorld();
    const a = Math.atan2(m.y - s.y, m.x - s.x);
    const speed = { knife: 480, bomb: 320, glowstick: 360 }[it.proj];
    const p = { k: it.proj, x: s.x, y: s.y, vx: Math.cos(a) * speed + player.vx * 0.3, vy: Math.sin(a) * speed };
    spawnProj(p, true);
    player.facing = Math.cos(a) >= 0 ? 1 : -1;
    player.swing = { kind: "throw", aim: a, facing: player.facing, t: 0, dur: 0.18, hit: true, icon: it.icon };
    useOne(slot);
    useCd = it.cooldown;
    if (net) net.sendProj({ k: p.k, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy) });
  }
  function spawnProj(p, mine) {
    projectiles.push(Object.assign({ t: 0, mine, fuse: 2.0, life: p.k === "glowstick" ? 60 : 4, stuck: false }, p));
  }
  const solidAt = (x, y) => isSolid(Math.floor(x / TS), Math.floor(y / TS));

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.t += dt;
      if (p.k === "knife") {
        if (!p.stuck) {
          p.vy += 260 * dt;
          const steps = Math.ceil(Math.hypot(p.vx, p.vy) * dt / 4);
          for (let s = 0; s < steps; s++) {
            p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
            if (solidAt(p.x, p.y)) { p.stuck = true; p.life = 1.5; break; }
          }
          if (p.mine && p.life > 0) {
            for (const m of [...mobs.all()]) {
              if (overlap(p.x - 2, p.y - 2, 4, 4, m.x, m.y, m.w, m.h)) { hitMob(m, 11, Math.sign(p.vx) * 110, -80); p.life = 0; break; }
            }
          }
          if (p.mine && net && p.life > 0) {
            for (const [actor, r] of remotes) {
              if (pvpAllowed(r) && overlap(p.x - 2, p.y - 2, 4, 4, r.x, r.y, 12, 28)) {
                net.sendDamage({ t: actor, dmg: 11, kx: Math.sign(p.vx) * 160, ky: -120, by: player.name });
                r.hurt = 0.25; p.life = 0;
              }
            }
          }
        }
        p.life -= dt;
      } else {
        p.vy = Math.min(p.vy + 700 * dt, 700);
        const nx = p.x + p.vx * dt;
        if (solidAt(nx, p.y)) p.vx *= -0.45; else p.x = nx;
        const ny = p.y + p.vy * dt;
        if (solidAt(p.x, ny)) { if (p.vy > 0) p.vx *= 0.75; p.vy *= -0.4; if (Math.abs(p.vy) < 40) p.vy = 0; } else p.y = ny;
        if (p.k === "bomb") {
          p.fuse -= dt;
          if (Math.random() < 0.5) particles.push({ x: p.x + 3, y: p.y - 5, vx: (Math.random() - 0.5) * 30, vy: -40, life: 0.3, color: "#ffb02e" });
          if (p.fuse <= 0) { explode(p); p.life = 0; }
        } else p.life -= dt;
      }
      if (p.life <= 0 || p.y > world.H * TS) projectiles.splice(i, 1);
    }
  }

  function explode(p) {
    const R = 3.2;
    const cx = p.x / TS, cy = p.y / TS;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 260;
      particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, color: i % 3 ? "#ffb02e" : "#555" });
    }
    lights.push({ x: cx, y: cy, s: 1.4, t: 0.35 });
    if (!p.mine) return; // only the thrower changes the world and deals damage
    const changes = [];
    for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > R || !inb(x, y) || getTile(x, y) === T.AIR) continue;
      changes.push(...breakTile(x, y, true));
    }
    if (net) net.sendTiles(changes);
    const hurt = (ox, oy) => { const d = Math.hypot(ox - p.x, oy - p.y) / TS; return d < R + 1 ? Math.round(45 * (1 - d / (R + 1.5))) : 0; };
    const self = hurt(player.x + 6, player.y + 14);
    if (self > 0) applyDamage(self, Math.sign(player.x + 6 - p.x) * 300, -320, null);
    for (const m of [...mobs.all()]) {
      const d = hurt(m.x + m.w / 2, m.y + m.h / 2);
      if (d > 0) hitMob(m, d, Math.sign(m.x + m.w / 2 - p.x) * 300, -300);
    }
    if (net) for (const [actor, r] of remotes) {
      const d = hurt(r.x + 6, r.y + 14);
      if (d > 0 && pvpAllowed(r)) net.sendDamage({ t: actor, dmg: d, kx: Math.sign(r.x + 6 - p.x) * 300, ky: -320, by: player.name + "'s bomb" });
    }
  }

  // ---------------------------------------------------------------- physics
  function ropeAtPlayer() {
    const tx = Math.floor((player.x + player.w / 2) / TS);
    const y0 = Math.floor(player.y / TS), y1 = Math.floor((player.y + player.h - 1) / TS);
    for (let y = y0; y <= y1; y++) if (getTile(tx, y) === T.ROPE) return true;
    return false;
  }
  function platformBetween(oldBottom, newBottom) {
    const row = Math.floor((newBottom - 0.001) / TS);
    if (row * TS < oldBottom - 0.01 || row * TS >= newBottom) return false;
    const x0 = Math.floor(player.x / TS), x1 = Math.floor((player.x + player.w - 0.001) / TS);
    for (let x = x0; x <= x1; x++) if (getTile(x, row) === T.PLATFORM) return true;
    return false;
  }
  function standingOnPlatform() {
    const b = player.y + player.h;
    if (Math.abs(b - Math.round(b / TS) * TS) > 0.6) return false;
    const row = Math.round(b / TS);
    const x0 = Math.floor(player.x / TS), x1 = Math.floor((player.x + player.w - 0.001) / TS);
    for (let x = x0; x <= x1; x++) if (getTile(x, row) === T.PLATFORM) return true;
    return false;
  }

  function movePlayer(dt) {
    const typing = UI.isSettingsOpen() && document.activeElement && document.activeElement.tagName === "INPUT";
    const k = typing ? {} : keys;
    const left = k.KeyA || k.ArrowLeft, right = k.KeyD || k.ArrowRight;
    const up = k.KeyW || k.ArrowUp, down = k.KeyS || k.ArrowDown;
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    const onRope = ropeAtPlayer();
    if (onRope && (up || down)) player.climbing = true;
    if (!onRope) player.climbing = false;
    const jumpEdge = pressed.Space || (!player.climbing && (pressed.KeyW || pressed.ArrowUp));
    const jumpHeld = k.Space || (!player.climbing && up);

    const speed = 125 * (hasEffect("speed") ? 1.35 : 1);
    const accel = player.onGround || player.climbing ? 1300 : 750;
    if (dir !== 0) {
      player.vx += clamp(dir * speed - player.vx, -accel * dt, accel * dt);
      if (!player.swing) player.facing = dir;
    } else {
      const fr = player.onGround || player.climbing ? 1600 : 300;
      player.vx -= clamp(player.vx, -fr * dt, fr * dt);
    }

    if (player.climbing) {
      player.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * 110;
      player.vx *= 0.8;
      if (pressed.Space) { player.climbing = false; player.vy = -330; }
    } else {
      if (jumpHeld && player.onGround) { player.vy = hasEffect("jump") ? -450 : -370; player.onGround = false; }
      else if (jumpEdge && !player.onGround && player.canDouble && hasEffect("doubleJump")) {
        player.vy = -340; player.canDouble = false;
        for (let i = 0; i < 10; i++) particles.push({ x: player.x + 6, y: player.y + 28, vx: (Math.random() - 0.5) * 120, vy: Math.random() * 40, life: 0.5, color: "#eaf4ff" });
      }
      if (!jumpHeld && player.vy < -160) player.vy = -160;
      player.vy = Math.min(player.vy + 1400 * dt, 700);
    }

    // horizontal, 1px steps, auto step-up onto 1-tile ledges
    let dx = player.vx * dt;
    while (Math.abs(dx) > 0) {
      const step = clamp(dx, -1, 1);
      if (!rectHitsSolid(player.x + step, player.y, player.w, player.h)) player.x += step;
      else if (player.onGround && !rectHitsSolid(player.x + step, player.y - TS, player.w, player.h)) {
        let lift = 1;
        while (lift <= TS && rectHitsSolid(player.x + step, player.y - lift, player.w, player.h)) lift++;
        player.y -= lift; player.x += step;
      } else { player.vx = 0; break; }
      dx -= step;
    }

    // vertical, with one-way platforms (hold S to drop through)
    let dy = player.vy * dt;
    player.onGround = false;
    while (Math.abs(dy) > 0) {
      const step = clamp(dy, -1, 1);
      if (rectHitsSolid(player.x, player.y + step, player.w, player.h)) {
        if (step > 0) player.onGround = true;
        player.vy = 0; break;
      }
      if (step > 0 && !down && !player.climbing && platformBetween(player.y + player.h, player.y + player.h + step)) {
        player.y = Math.round((player.y + player.h + step) / TS) * TS - player.h;
        player.onGround = true; player.vy = 0; break;
      }
      player.y += step;
      dy -= step;
    }
    if (!player.onGround && player.vy >= 0 && (rectHitsSolid(player.x, player.y + 1, player.w, player.h) || (!down && standingOnPlatform()))) player.onGround = true;
    if (player.onGround || player.climbing) player.canDouble = true;
    player.walk = player.onGround && Math.abs(player.vx) > 10 ? player.walk + dt * Math.abs(player.vx) / 12 : 0;
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    time += dt;
    if (player.dead) {
      player.respawn -= dt;
      if (player.respawn <= 0) { player.dead = false; player.hp = player.maxHp; spawnPlayer(); toast("You respawned"); }
    } else {
      movePlayer(dt);
      handleUse(dt);
      if (time - player.lastHurt > 6 && player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 2 * dt);
      if (hasEffect("regen") && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + 1.5 * dt);
        if (Math.random() < dt * 3) particles.push({ x: player.x + Math.random() * 12, y: player.y + 20, vx: 0, vy: -30, life: 0.6, color: "#6aff7a", noGrav: true });
      }
    }
    tod = (tod + dt / DAY_SECONDS) % 1;
    if (player.iframes > 0) player.iframes -= dt;
    if (player.foodCd > 0) player.foodCd -= dt;
    if (player.potionCd > 0) player.potionCd -= dt;
    if (player.hurt > 0) player.hurt -= dt;

    if (player.swing) {
      const sw = player.swing;
      sw.t += dt;
      if (!sw.hit && sw.t / sw.dur >= 0.55) { sw.hit = true; swingImpact(sw); }
      if (sw.t >= sw.dur) player.swing = null;
    }
    mining.t += dt;
    if (mining.t > 2) mining = { x: -1, y: -1, layer: 0, dmg: 0, t: 0 };

    for (const r of remotes.values()) {
      r.snapT = (r.snapT || 0) + dt;
      if (r.snapT < 0.25) { r.tx += r.vx * dt; r.ty += r.vy * dt * 0.5; }
      const kk = Math.min(1, dt * 14);
      r.x += (r.tx - r.x) * kk; r.y += (r.ty - r.y) * kk;
      r.walk = Math.abs(r.vx) > 10 ? r.walk + dt * Math.abs(r.vx) / 12 : 0;
      if (r.swing) { r.swing.t += dt; if (r.swing.t >= r.swing.dur) r.swing = null; }
      if (r.hurt > 0) r.hurt -= dt;
    }
    updateProjectiles(dt);
    if (mobs) {
      mobs.update(dt);
      if (!player.dead && player.iframes <= 0) {
        for (const m of mobs.all()) {
          const t = Mobs.TYPES[m.type];
          if (t.dmg && overlap(player.x, player.y, player.w, player.h, m.x + 1, m.y + 1, m.w - 2, m.h - 2)) {
            applyDamage(t.dmg, (player.x + 6 < m.x + m.w / 2 ? -1 : 1) * 230, -220, t.name);
            break;
          }
        }
      }
      if (net && net.connected() && net.isMaster()) {
        mobNetTimer -= dt;
        if (mobNetTimer <= 0) { mobNetTimer = 0.1; net.sendMobs(mobs.snapshot()); }
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!p.noGrav) p.vy += 600 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (const list of [flashes, toasts, lights]) for (let i = list.length - 1; i >= 0; i--) { list[i].t -= dt; if (list[i].t <= 0) list.splice(i, 1); }

    if (net && net.connected()) {
      netTimer -= dt;
      if (netTimer <= 0) {
        netTimer = 1 / 15;
        const h = heldItem();
        net.sendState({
          x: Math.round(player.x * 10) / 10, y: Math.round(player.y * 10) / 10,
          vx: Math.round(player.vx), vy: Math.round(player.vy), f: player.facing,
          h: h ? h.icon : "", lt: heldLight(), n: player.name, pvp: settings.pvp ? 1 : 0,
          ar: armorTiers(), hp: Math.ceil(player.hp), dead: player.dead ? 1 : 0, ac: myAccs(),
          tod: net.isMaster() ? +tod.toFixed(4) : undefined
        });
      }
    }

    // camera
    const z = settings.zoom, vw = canvas.width / z, vh = canvas.height / z;
    const tcx = player.x + player.w / 2 - vw / 2, tcy = player.y + player.h / 2 - vh / 2;
    cam.x += (tcx - cam.x) * Math.min(1, dt * 10);
    cam.y += (tcy - cam.y) * Math.min(1, dt * 10);
    const maxX = world.W * TS - vw, maxY = world.H * TS - vh;
    cam.x = maxX < 0 ? maxX / 2 : clamp(cam.x, 0, maxX);
    cam.y = clamp(cam.y, -vh * 0.5, Math.max(maxY, 0));

    // UI upkeep
    if (invDirty) { invDirty = false; UI.refresh(); }
    craftTimer -= dt;
    if (craftTimer <= 0) { craftTimer = 0.5; UI.renderCrafting(); }
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      UI.setHP(player.hp, player.maxHp, defense());
      UI.setClock(clockText(), !isDay());
      UI.setRoom(net && net.connected() ? net.roomName : null, net ? net.playerCount() : 1, net ? net.maxPlayers : 1);
    }
    for (const k in pressed) delete pressed[k];
    mouse.leftPressed = false; mouse.rightPressed = false;
  }

  function handleUse(dt) {
    useCd -= dt;
    if (UI.isInvOpen()) return;
    const s = inv[sel], it = s ? ITEMS[s.id] : null;
    const m = mouseWorld();
    const tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS);
    if (mouse.left && it) {
      if ((it.kind === "pickaxe" || it.kind === "hammer" || it.kind === "sword") && !player.swing) startSwing(it);
      else if (it.kind === "tile" && useCd <= 0) { if (tryPlaceTile(sel, tx, ty)) { useCd = 0.12; lastPlaceSlot = sel; } }
      else if (it.kind === "wall" && useCd <= 0) { if (tryPlaceWall(sel, tx, ty)) { useCd = 0.05; lastPlaceSlot = sel; } }
      else if (it.kind === "throw" && useCd <= 0) throwItem(sel);
      else if (it.kind === "potion" && mouse.leftPressed) drinkPotion(sel);
      else if (it.kind === "food" && mouse.leftPressed) eat(sel);
      else if ((it.kind === "armor" || it.kind === "accessory") && mouse.leftPressed) quickEquip(sel);
    }
    if (mouse.rightPressed && getTile(tx, ty) === T.CHEST && inReach(tx, ty)) { openChest(tx, ty); useCd = 0.2; }
    if (mouse.right && useCd <= 0) {
      let slot = it && (it.kind === "tile" || it.kind === "wall") ? sel : lastPlaceSlot;
      const ps = slot >= 0 ? inv[slot] : null;
      if (ps && ITEMS[ps.id].kind === "tile" && tryPlaceTile(slot, tx, ty)) useCd = 0.12;
      else if (ps && ITEMS[ps.id].kind === "wall" && tryPlaceWall(slot, tx, ty)) useCd = 0.05;
    }
  }

  function quickEquip(slot) {
    const s = inv[slot], it = ITEMS[s.id];
    let target = it.slot;
    if (it.kind === "accessory") {
      if (ACC.some((k) => equip[k] && equip[k].id === s.id)) { toast("Already wearing that"); return; }
      target = ACC.find((k) => !equip[k]) || "acc1";
    }
    inv[slot] = equip[target]; equip[target] = s;
    toast("Equipped " + it.name);
    changed();
  }

  // ---------------------------------------------------------------- render
  function drawBackground() {
    const bg = images.background;
    const scale = Math.max(1, Math.ceil(canvas.height / bg.height));
    const w = bg.width * scale, h = bg.height * scale;
    const off = -((cam.x * settings.zoom * 0.2) % w + w) % w;
    const horizon = (world.horizon + 2) * TS;
    const viewMid = cam.y + canvas.height / settings.zoom / 2;
    const bottom = Math.round(canvas.height / 2 + (horizon - viewMid) * settings.zoom * 0.5 + h * 0.08);
    ctx.fillStyle = "#1b1f4a"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#2f9e3a"; ctx.fillRect(0, bottom - 2, canvas.width, canvas.height);
    for (let x = off; x < canvas.width; x += w) ctx.drawImage(bg, Math.floor(x), bottom - h, w, h);
    // day/night sky: tint, stars, sun and moon
    const day = daylight();
    if (day < 1) {
      ctx.fillStyle = "rgba(6,8,32," + ((1 - day) * 0.6).toFixed(3) + ")";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(255,255,255," + (1 - day).toFixed(3) + ")";
      for (let i = 0; i < 90; i++) {
        const sx = ((i * 7919 % 1000) / 1000 * canvas.width - cam.x * 0.05 % canvas.width + canvas.width) % canvas.width;
        const sy = (i * 104729 % 1000) / 1000 * canvas.height * 0.55;
        ctx.fillRect(Math.round(sx), Math.round(sy), i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
      }
    }
    const h24 = hours();
    const arc = (start, len) => { const t = ((h24 - start + 24) % 24) / len; return t >= 0 && t <= 1 ? t : null; };
    const tSun = arc(5, 15), tMoon = arc(19, 11);
    const disc = (t, col, r) => {
      const dx = canvas.width * (0.1 + 0.8 * t), dy = canvas.height * (0.42 - Math.sin(t * Math.PI) * 0.33);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(Math.round(dx), Math.round(dy), r, 0, Math.PI * 2); ctx.fill();
    };
    if (tSun !== null) disc(tSun, "#fff3a0", 22);
    if (tMoon !== null) { disc(tMoon, "#f2f2ff", 16); }
  }

  function drawArmor(x, y, tiers, f, legSwing) {
    const [hd, ch, lg] = tiers || [0, 0, 0];
    if (lg) {
      const p = ARMOR_PAL[lg];
      ctx.fillStyle = p[0];
      ctx.fillRect(x + 2, y + 20, 3, 7 - Math.max(0, legSwing));
      ctx.fillRect(x + 7, y + 20, 3, 7 - Math.max(0, -legSwing));
      ctx.fillStyle = p[2]; ctx.fillRect(x + 2, y + 20, 8, 1);
    }
    if (ch) {
      const p = ARMOR_PAL[ch];
      ctx.fillStyle = p[0]; ctx.fillRect(x + 2, y + 10, 8, 10);
      ctx.fillStyle = p[1]; ctx.fillRect(x + 1, y + 10, 10, 2); ctx.fillRect(x + 6, y + 12, 1, 7);
      ctx.fillStyle = p[2]; ctx.fillRect(x + 2, y + 19, 8, 1);
    }
    if (hd) {
      const p = ARMOR_PAL[hd];
      ctx.fillStyle = p[0]; ctx.fillRect(x + 1, y - 1, 10, 5);
      ctx.fillRect(f > 0 ? x + 1 : x + 9, y + 3, 2, 4);
      ctx.fillStyle = p[1]; ctx.fillRect(x + 2, y - 1, 7, 1);
      ctx.fillStyle = p[2]; ctx.fillRect(x + 1, y + 3, 10, 1);
    }
  }

  function drawPlayer(p) {
    if (p.dead) return;
    const sw = p.swing;
    let lunge = 0, armAngle = null, p01 = 0;
    if (sw) {
      p01 = Math.min(1, sw.t / sw.dur);
      armAngle = sw.kind === "throw" ? sw.aim + sw.facing * deg(lerp(-60, 30, p01)) : swingAngle(sw, p01);
      if (sw.kind === "sword") lunge = sw.facing * 2.5 * Math.sin(p01 * Math.PI);
    }
    const x = Math.round(p.x + lunge), y = Math.round(p.y);
    const f = sw ? sw.facing : p.facing;
    const legSwing = Math.round(Math.sin(p.walk) * 2);
    const hurt = p.hurt > 0;

    ctx.fillStyle = hurt ? "#ff6060" : "#2d3550";
    ctx.fillRect(x + 2, y + 20, 3, 8 - Math.max(0, legSwing));
    ctx.fillRect(x + 7, y + 20, 3, 8 - Math.max(0, -legSwing));
    const acc = p === player ? myAccs() : (p.ac || []);
    ctx.fillStyle = acc.includes("swiftBoots") ? "#d0402a" : (acc.includes("springBoots") ? "#3fbf4a" : "#3a2414");
    ctx.fillRect(x + 2 + (f > 0 ? 0 : -1), y + 27 - Math.max(0, legSwing), 4, 1);
    ctx.fillRect(x + 7 + (f > 0 ? 0 : -1), y + 27 - Math.max(0, -legSwing), 4, 1);
    ctx.fillStyle = hurt ? "#ff8080" : p.color; ctx.fillRect(x + 2, y + 10, 8, 11);
    ctx.fillStyle = hurt ? "#ffb0a0" : "#f1c79b"; ctx.fillRect(x + 2, y + 1, 8, 9);
    ctx.fillStyle = "#5a3a1e"; ctx.fillRect(x + 1, y, 10, 3); ctx.fillRect(f > 0 ? x + 1 : x + 9, y + 2, 2, 4);
    ctx.fillStyle = "#1a1a2a"; ctx.fillRect(f > 0 ? x + 7 : x + 4, y + 5, 1, 2);
    drawArmor(x, y, p === player ? armorTiers() : p.ar, f, legSwing);
    if (acc.includes("shieldCharm")) {
      const bx = f > 0 ? x - 2 : x + 10;
      ctx.fillStyle = "#2f55a8"; ctx.fillRect(bx, y + 11, 4, 7);
      ctx.fillStyle = "#f0c84a"; ctx.fillRect(bx + 1, y + 13, 2, 1); ctx.fillRect(bx + 1.5, y + 12, 1, 4);
    }
    if (acc.includes("minerCharm")) { ctx.fillStyle = "#fff2a0"; ctx.fillRect(f > 0 ? x + 8 : x + 2, y - 1, 2, 2); }

    const sx = x + p.w / 2, sy = y + 11;
    if (sw) {
      const img = images[sw.icon] || images.woodPick;
      if (sw.kind === "sword") {
        const a0 = swingAngle(sw, 0);
        ctx.save();
        ctx.globalAlpha = 0.28 * (1 - p01 * 0.6);
        ctx.fillStyle = "#f4f0d8";
        ctx.beginPath();
        ctx.arc(sx, sy, 24, a0, armAngle, sw.facing < 0);
        ctx.arc(sx, sy, 9, armAngle, a0, sw.facing > 0);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if (sw.kind !== "throw") {
        ctx.save();
        ctx.translate(sx + Math.cos(armAngle) * 6, sy + Math.sin(armAngle) * 6);
        if (sw.facing > 0) ctx.rotate(armAngle + Math.PI / 4);
        else { ctx.scale(-1, 1); ctx.rotate(Math.PI - armAngle + Math.PI / 4); }
        ctx.drawImage(img, -3, -13, 16, 16);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(armAngle);
      ctx.fillStyle = "#f1c79b"; ctx.fillRect(0, -1.5, 7, 3);
      ctx.restore();
    } else {
      const held = p === player ? (heldItem() || {}).icon : p.held;
      if (held === "torch" || held === "lantern") {
        const hx = f > 0 ? x + 8 : x - 4;
        ctx.drawImage(images[held], hx, y + 9, 8, 8);
        ctx.fillStyle = "#f1c79b"; ctx.fillRect(f > 0 ? x + 7 : x + 2, y + 12, 3, 3);
      } else {
        ctx.fillStyle = "#f1c79b"; ctx.fillRect(f > 0 ? x + 5 : x + 4, y + 12, 3, 7);
      }
    }
  }

  function drawProjectile(p) {
    const img = images[p.k];
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.k === "knife") ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 4);
    else ctx.rotate(p.t * (p.vy || p.vx ? 6 : 0));
    const s = p.k === "bomb" ? 12 : 10;
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
    ctx.restore();
  }

  function render() {
    const z = settings.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawBackground();

    const ox = Math.round(cam.x * z), oy = Math.round(cam.y * z);
    ctx.setTransform(z, 0, 0, z, -ox, -oy);
    ctx.imageSmoothingEnabled = false;

    const vx0 = Math.max(0, Math.floor(cam.x / TS) - 1), vy0 = Math.max(0, Math.floor(cam.y / TS) - 2);
    const vx1 = Math.min(world.W - 1, Math.ceil((cam.x + canvas.width / z) / TS) + 1);
    const vy1 = Math.min(world.H - 1, Math.ceil((cam.y + canvas.height / z) / TS) + 1);
    const Wd = world.W, tiles = world.tiles, walls = world.walls;

    // background layer: walls (darker) or a dark backdrop underground
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      const i = y * Wd + x;
      if (def(tiles[i]).opaque) continue;
      const w = walls[i];
      if (w) ctx.drawImage(images[WALLS[w].tex], x * TS, y * TS, TS, TS);
      else if (y > world.surface[x]) { ctx.fillStyle = "#120e0b"; ctx.fillRect(x * TS, y * TS, TS, TS); }
    }

    // foreground blocks
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      const id = tiles[y * Wd + x];
      if (id === T.AIR || id === T.DOOR_TOP) continue;
      if (id === T.DOOR_BOTTOM) { ctx.drawImage(images.door, x * TS, (y - 1) * TS, TS, TS * 2); continue; }
      const d = def(id);
      if (d.tex) ctx.drawImage(images[d.tex], x * TS, y * TS, TS, TS);
      if (d.opaque) {
        // thin shadow on edges that face open space, so blocks pop against walls
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        if (!def(getTile(x, y - 1)).opaque) ctx.fillRect(x * TS, y * TS, TS, 1);
        if (!def(getTile(x, y + 1)).opaque) ctx.fillRect(x * TS, y * TS + TS - 1, TS, 1);
        if (!def(getTile(x - 1, y)).opaque) ctx.fillRect(x * TS, y * TS, 1, TS);
        if (!def(getTile(x + 1, y)).opaque) ctx.fillRect(x * TS + TS - 1, y * TS, 1, TS);
      }
    }

    // mining cracks
    if (mining.x >= 0) {
      const hard = mining.layer ? (WALLS[getWall(mining.x, mining.y)] || {}).hard : def(getTile(mining.x, mining.y)).hard;
      const r = clamp(mining.dmg / (hard || 2), 0, 1);
      const px = mining.x * TS, py = mining.y * TS;
      ctx.fillStyle = "rgba(0,0,0," + (0.15 + r * 0.35) + ")";
      const cracks = [[3, 3, 5, 1], [8, 4, 1, 6], [4, 10, 7, 1], [11, 9, 1, 4]];
      for (let i = 0; i < Math.ceil(r * 4); i++) ctx.fillRect(px + cracks[i][0], py + cracks[i][1], cracks[i][2], cracks[i][3]);
    }

    // tree canopies
    for (let y = vy0; y <= Math.min(world.H - 1, vy1 + 2); y++) for (let x = vx0; x <= vx1; x++)
      if (tiles[y * Wd + x] === T.LEAVES) ctx.drawImage(images.leaves, x * TS - 8, y * TS - 22, 32, 32);

    for (const r of remotes.values()) drawPlayer(r);
    if (mobs) mobs.draw(ctx, images);
    drawPlayer(player);
    for (const p of projectiles) drawProjectile(p);

    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      if (p.text) {
        ctx.font = "bold 7px monospace"; ctx.textAlign = "center";
        ctx.fillStyle = "#000"; ctx.fillText(p.text, p.x + 0.5, p.y + 0.5);
        ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
      } else { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 2, 2); }
    }
    ctx.globalAlpha = 1;

    // lighting
    const sources = [];
    // every player has a faint glow so they never vanish in the dark; held torches/lanterns add more
    if (!player.dead) sources.push({ x: (player.x + 6) / TS, y: (player.y + 14) / TS, s: Math.max(0.42, heldLight()) });
    for (const r of remotes.values()) if (!r.dead) sources.push({ x: (r.x + 6) / TS, y: (r.y + 14) / TS, s: Math.max(0.42, r.lt || 0) });
    for (const p of projectiles) {
      if (p.k === "glowstick") sources.push({ x: p.x / TS, y: p.y / TS, s: 0.85 });
      if (p.k === "bomb") sources.push({ x: p.x / TS, y: p.y / TS, s: 0.35 });
    }
    for (const l of lights) sources.push(l);
    if (mobs) for (const m of mobs.all()) { const L = Mobs.TYPES[m.type].light; if (L) sources.push({ x: (m.x + m.w / 2) / TS, y: (m.y + m.h / 2) / TS, s: L }); }
    lightRes = Lighting.compute(world, vx0, vy0, vx1, vy1, sources, 0.45 + 0.55 * daylight());
    Lighting.draw(ctx, lightRes, TS);

    for (const f of flashes) {
      ctx.fillStyle = "rgba(255,255,255," + (f.t / 0.12 * 0.65) + ")";
      ctx.fillRect(f.x * TS, f.y * TS, TS, TS);
    }

    // cursor cell
    if (!player.dead && !UI.isInvOpen()) {
      const m = mouseWorld();
      const cx = Math.floor(m.x / TS), cy = Math.floor(m.y / TS);
      const it = heldItem();
      const h = it && it.tile === T.DOOR_BOTTOM ? 2 : 1;
      ctx.lineWidth = 2 / z;
      ctx.strokeStyle = inReach(cx, cy) ? (it && (it.kind === "hammer" || it.kind === "wall") ? "rgba(160,200,255,0.9)" : "rgba(255,255,255,0.8)") : "rgba(255,80,80,0.6)";
      ctx.strokeRect(cx * TS, (cy - h + 1) * TS, TS, TS * h);
    }
    drawOverlayText();
  }

  function drawOverlayText() {
    const z = settings.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textBaseline = "top";
    ctx.font = "bold 12px 'Courier New', monospace";
    for (const r of remotes.values()) {
      if (r.dead) continue;
      const sx = (r.x + 6) * z - Math.round(cam.x * z), sy = r.y * z - Math.round(cam.y * z) - 18;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillText(r.name, sx + 1, sy + 1);
      ctx.fillStyle = r.pvp ? "#ff6b6b" : "#fff"; ctx.fillText(r.name, sx, sy);
      if (r.hp < 100) {
        ctx.fillStyle = "#300"; ctx.fillRect(sx - 15, sy - 6, 30, 4);
        ctx.fillStyle = "#e33"; ctx.fillRect(sx - 15, sy - 6, 30 * Math.max(0, r.hp) / 100, 4);
      }
    }
    ctx.textAlign = "center";
    toasts.forEach((t, i) => {
      ctx.globalAlpha = clamp(t.t, 0, 1);
      const w = ctx.measureText(t.text).width + 16;
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(canvas.width / 2 - w / 2, 84 + i * 22, w, 20);
      ctx.fillStyle = "#ffe08a"; ctx.fillText(t.text, canvas.width / 2, 88 + i * 22);
    });
    ctx.globalAlpha = 1;
    if (player.dead) {
      ctx.font = "bold 28px 'Courier New', monospace";
      ctx.fillStyle = "#ff5a5a"; ctx.fillText("You were slain", canvas.width / 2, canvas.height / 2 - 30);
      ctx.font = "bold 14px 'Courier New', monospace";
      ctx.fillStyle = "#fff"; ctx.fillText("Respawning in " + Math.ceil(player.respawn), canvas.width / 2, canvas.height / 2 + 6);
    }
    ctx.textAlign = "left";
    ctx.font = "11px 'Courier New', monospace";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    const pos = "X " + Math.floor((player.x + 6) / TS) + " Y " + Math.floor((player.y + 28) / TS) + "  " + fps + " fps  seed " + world.seed + (settings.pvp ? "  PvP ON" : "");
    ctx.fillText(pos, 12, canvas.height - 18);
    if (settings.help) ctx.fillText("A/D move  W/Space jump  S drop  W/S rope  1-0/wheel pick  LMB use  RMB place  E inventory+crafting  H heal  Esc settings", 12, canvas.height - 32);
  }

  // ---------------------------------------------------------------- loop
  let lastTime = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.5) { fps = Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
    if (running) { update(dt); render(); }
    requestAnimationFrame(frame);
  }
  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; ctx.imageSmoothingEnabled = false; }

  function startGame() {
    ui.overlay.classList.add("hidden");
    inv = new Array(INV_SIZE).fill(null);
    for (const k in equip) equip[k] = null;
    Items.START_INVENTORY.forEach(([id, n]) => addItem(id, n));
    G.inv = inv;
    sel = 0; player.hp = player.maxHp; player.dead = false; player.iframes = 0;
    mobs = Mobs.create(mobApi, world.seed);
    spawnPlayer();
    running = true;
    UI.init(G);
    changed();
  }

  // object the UI works with
  const G = {
    get images() { return images; }, inv, equip,
    get sel() { return sel; }, select: (i) => { sel = i; changed(); },
    defense, nearStations, recipeList, count, craft, changed, toast,
    addItem: (id, n) => addItem(id, n), settings,
    setSetting(k, v) {
      settings[k] = v;
      localStorage.setItem("freeraria-settings", JSON.stringify({ zoom: settings.zoom, help: settings.help }));
      if (k === "pvp") { toast(v ? "PvP is ON. You can hurt (and be hurt by) other PvP players." : "PvP is OFF"); if (net) net.sendMsg(player.name + (v ? " turned PvP on" : " turned PvP off")); }
    },
    testCabin, testKit, skipTime
  };

  // ---------------------------------------------------------------- network glue
  function remoteFor(actor) {
    let r = remotes.get(actor);
    if (!r) {
      r = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, w: 12, h: 28, facing: 1, name: "Player " + actor, held: "",
            color: PLAYER_COLORS[(actor - 1) % PLAYER_COLORS.length], swing: null, walk: 0, hurt: 0, fresh: true,
            hp: 100, dead: false, pvp: false, ar: [0, 0, 0], lt: 0 };
      remotes.set(actor, r);
    }
    return r;
  }

  function connect(mode) {
    const name = (ui.name.value || "").trim() || "Player";
    localStorage.setItem("freeraria-name", name);
    player.name = name;
    let room = (ui.room.value || "").trim();
    if (mode === "create" && !room) { room = "FR" + Math.floor(1000 + Math.random() * 9000); ui.room.value = room; }
    if (mode === "join" && !room) { setStatus("Type the room name you want to join."); return; }
    setButtons(false);
    const seed = seedFromText(ui.seed.value);
    if (net) net.leave();
    remotes.clear();

    net = Net.create({
      onStatus: setStatus,
      onFail: () => { if (!running) setButtons(true); },
      onReady: (info) => {
        player.color = PLAYER_COLORS[(net.actorNr - 1) % PLAYER_COLORS.length];
        if (info.host) buildWorld(seed, [], []);
        startGame();
        toast(info.host ? "Room \"" + info.room + "\" created. Click the room code (top right) to copy it." : "Joined room \"" + info.room + "\"");
      },
      onWorld: (s, m, w) => buildWorld(s, m, w),
      getWorldForSync: worldForSync,
      onState: (actor, d) => {
        if (!running) return;
        const r = remoteFor(actor);
        r.tx = d.x; r.ty = d.y; r.snapT = 0; r.vx = d.vx || 0; r.vy = d.vy || 0; r.facing = d.f || 1;
        r.held = d.h || ""; r.lt = d.lt || 0; r.pvp = !!d.pvp; r.ar = d.ar || [0, 0, 0];
        r.hp = d.hp === undefined ? 100 : d.hp; r.dead = !!d.dead; r.ac = d.ac || [];
        if (d.tod !== undefined && actor === net.masterActor()) tod = d.tod;
        if (d.n) r.name = String(d.n).slice(0, 14);
        if (r.fresh) { r.x = r.tx; r.y = r.ty; r.fresh = false; }
      },
      onTiles: (list) => {
        if (!world) return;
        for (const [x, y, id, layer] of list) {
          if (layer === 1) { if (!id && getWall(x, y)) burst(x, y, (WALLS[getWall(x, y)] || {}).color, 4); setWall(x, y, id); }
          else { const old = getTile(x, y); if (id === T.AIR && old !== T.AIR) burst(x, y, def(old).color, 5); setTile(x, y, id); }
        }
      },
      onSwing: (actor, d) => {
        const r = remoteFor(actor);
        r.facing = d.f;
        r.swing = { kind: d.k, aim: d.a, facing: d.f, t: 0, dur: d.d || 0.25, icon: images[d.i] ? d.i : "woodPick" };
      },
      onDamage: (d) => {
        if (d.t !== net.actorNr || !settings.pvp) return;
        applyDamage(d.dmg, d.kx, d.ky, d.by);
      },
      onProj: (actor, p) => spawnProj({ k: p.k, x: p.x, y: p.y, vx: p.vx, vy: p.vy }, false),
      onMsg: (text) => toast(text),
      onMobs: (list) => { if (mobs && !net.isMaster()) mobs.applySnapshot(list); },
      onMobHit: (h, actor) => { if (!mobs || !net.isMaster()) return; const res = mobs.hit(h.id, h.dmg, h.kx, h.ky); if (res) mobDied(res, actor); },
      onMobDie: (msg) => { if (mobs) onMobDie(msg); },
      onTime: (t) => { tod = t; toast(isDay() ? "Time skipped to day" : "Time skipped to night"); },
      onPeerJoin: () => toast("A player is joining..."),
      onPeerLeave: (actor) => { const r = remotes.get(actor); toast((r ? r.name : "A player") + " left the room"); remotes.delete(actor); },
      onDisconnect: () => { if (running) toast("Disconnected from Photon. You can keep playing offline."); else setButtons(true); }
    });
    net.start(mode, room);
  }

  function setStatus(t) { ui.status.textContent = t; }
  function setButtons(on) {
    const online = on && Net.available() && Net.isConfigured();
    ui.create.disabled = !online; ui.join.disabled = !online; ui.solo.disabled = !on;
  }

  // ---------------------------------------------------------------- input
  window.addEventListener("keydown", (e) => {
    if (!running) return;
    if (document.activeElement && document.activeElement.tagName === "INPUT" && document.activeElement.type !== "checkbox" && document.activeElement.type !== "range") return;
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true;
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (/^Digit[0-9]$/.test(e.code)) { const n = +e.code.slice(5); sel = n === 0 ? 9 : n - 1; changed(); }
    if (e.code === "KeyE" && !e.repeat) UI.toggleInventory();
    if (e.code === "Escape") { if (UI.isInvOpen()) UI.toggleInventory(false); else UI.setSettings(!UI.isSettingsOpen()); }
    if (e.code === "KeyH" && !e.repeat && !player.dead) quickHeal();
    if (e.key === "=" || e.key === "+") G.setSetting("zoom", Math.min(6, settings.zoom + 1));
    if (e.key === "-" || e.key === "_") G.setSetting("zoom", Math.max(1, settings.zoom - 1));
    if (e.code === "KeyR" && !e.repeat && !player.dead) spawnPlayer();
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });
  window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; });

  canvas.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener("mousedown", (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (UI.isSettingsOpen()) UI.setSettings(false);
    if (e.button === 0) { mouse.left = true; mouse.leftPressed = true; }
    if (e.button === 2) { mouse.right = true; mouse.rightPressed = true; }
  });
  window.addEventListener("mouseup", (e) => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (running) { sel = (sel + (e.deltaY > 0 ? 1 : -1) + HOTBAR) % HOTBAR; changed(); }
  }, { passive: false });

  ui.create.addEventListener("click", () => connect("create"));
  ui.join.addEventListener("click", () => connect("join"));
  ui.solo.addEventListener("click", () => {
    if (net) { net.leave(); net = null; }
    player.name = (ui.name.value || "").trim() || "Player";
    player.color = PLAYER_COLORS[0];
    buildWorld(seedFromText(ui.seed.value), [], []);
    startGame();
    toast("Solo offline test. Seed " + world.seed);
  });

  // ---------------------------------------------------------------- boot
  window.addEventListener("resize", resize);
  resize();
  ui.name.value = localStorage.getItem("freeraria-name") || "";
  setButtons(false);
  setStatus("Loading textures...");
  Assets.loadAll().then(({ images: imgs, missing }) => {
    images = imgs;
    setButtons(true);
    if (!Net.available()) setStatus("Photon SDK couldn't load (offline?). Solo Offline Test still works.");
    else if (!Net.isConfigured()) setStatus("Add your Photon App ID to config.js for online play. Solo works now.");
    else setStatus(missing.length ? "Missing textures: " + missing.join(", ") + " (placeholders used)" : "Ready.");
    requestAnimationFrame(frame);
  });

  // debug / test hook (also lets tests advance the game while the tab is hidden)
  window.Freeraria = {
    get world() { return world; }, player, remotes, mods, wmods, cam, settings, equip,
    get inv() { return inv; }, get sel() { return sel; }, set sel(v) { sel = v; changed(); },
    get net() { return net; }, get images() { return images; }, projectiles,
    give, count, craft: (id) => craft(RECIPES.find((r) => r.out === id)), nearStations, defense,
    get mobs() { return mobs; }, get tod() { return tod; }, set tod(v) { tod = v; }, isDay: () => isDay(), openChest: (x, y) => openChest(x, y),
    step(frames) { for (let i = 0; i < (frames || 1); i++) update(1 / 60); render(); }
  };
})();
