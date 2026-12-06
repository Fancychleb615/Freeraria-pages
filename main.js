// Freeraria main: game loop, player, items, combat, building, rendering, network glue.
// Data lives in items.js / accessories.js / crafting.js, the world in worldGen.js +
// structures.js + biomes.js, lava in liquids.js, mobs in mobs.js and Photon in network.js.
// Drawing: backdrop.js (sky + parallax), chunks.js (cached tiles), lighting.js, mapUI.js (maps),
// character.js (your saved look, animation states, layered character drawing).
// Items on the ground live in drops.js, storage chest contents in storage.js.
(function () {
  "use strict";

  const TS = 16;
  const { T, TILES, W: WL, WALLS, ITEMS } = Items;
  const RECIPES = Crafting.RECIPES;
  const HOTBAR = 10, INV_SIZE = 50;
  const REACH = 5.5;
  const PLAYER_COLORS = ["#3b6fd1", "#d14b3b", "#3bb36b", "#d1a23b", "#8a3bd1"];
  const ARMOR_PAL = Accessories.ARMOR_PAL;
  const LAVA_CHARM_TIME = 7;

  // ---------------------------------------------------------------- state
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const ui = {
    overlay: document.getElementById("overlay"), status: document.getElementById("status"),
    name: document.getElementById("nameInput"), seed: document.getElementById("seedInput"),
    room: document.getElementById("roomInput"), create: document.getElementById("btnCreate"),
    join: document.getElementById("btnJoin"), solo: document.getElementById("btnSolo")
  };
  const launchParams = new URLSearchParams(location.search);
  const inviteRoom = launchParams.get("room");
  const inviteName = launchParams.get("name");
  const autoJoinInvite = launchParams.get("join") === "1" && !!inviteRoom;

  let images = null, world = null, net = null, running = false, multiplayer = false;
  const mods = new Map(), wmods = new Map();           // every block / wall edit since generation
  const cam = { x: 0, y: 0 };
  const settings = Object.assign({ pvp: false, zoom: 3, help: true, mapReveal: false }, JSON.parse(localStorage.getItem("freeraria-settings") || "{}"));
  settings.pvp = false; // always start with PvP off

  let inv = new Array(INV_SIZE).fill(null);
  const ACC = ["acc1", "acc2", "acc3", "acc4", "acc5"];
  const equip = { head: null, chest: null, legs: null, acc1: null, acc2: null, acc3: null, acc4: null, acc5: null };
  const DAY_SECONDS = 600;               // one full day/night cycle = 10 minutes
  let tod = 8 / 24;                      // time of day, 0..1 (0 = midnight)
  let mobs = null, mobNetTimer = 0, liquids = null, liquidNetTimer = 0;
  let sel = 0, lastPlaceSlot = -1;
  let invDirty = true, craftTimer = 0, hudTimer = 0;
  let useCd = 0, mining = { x: -1, y: -1, layer: 0, dmg: 0, t: 0 };
  let netTimer = 0, time = 0, lightRes = null;
  let chunks = null, mapui = null, days = 0, revealTimer = 0, minimapTimer = 0, mapSaveTimer = 0;
  let drops = null, chests = null, openBox = -1, trash = null;   // ground items, chest contents, open chest, trash slot
  let profile = Character.load();                        // your saved look (+ name)
  if (!profile.name) profile.name = (localStorage.getItem("freeraria-name") || "").slice(0, 14);
  const remotes = new Map();
  let spectatorActor = 0;
  let pendingWorldImport = null, pendingPlayerImport = null, hostImportedWorld = false;
  const projectiles = [], particles = [], flashes = [], toasts = [], lights = [];
  let fps = 0, fpsAcc = 0, fpsFrames = 0;
  const toastSeen = {};

  const keys = {}, pressed = {};
  const mouse = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false };
  const mobileInput = { up: false, down: false, left: false, right: false, jump: false };
  const mobileControls = document.getElementById("mobileControls");
  const mobilePointers = new Map();
  const MOBILE_TAP_MS = 280, MOBILE_HOLD_MS = 180;
  let touchPress = null, pendingTouchTap = null;
  // weather (weather.js): created once, reset when a game starts
  const weather = Weather.create({
    TS: 16, getTile: (x, y) => getTile(x, y), W: () => (world ? world.W : 1), H: () => (world ? world.H : 1),
    blocks: (id) => { const d = Items.TILES[id]; return !!(d && (d.solid || d.platform || d.opaque || d.tree)); },
    isSnow: (tx) => !!world && Biomes.at(world, tx) === Biomes.LIST[Biomes.SNOW],
    sfx: (n) => { if (music) music.sfx(n); }
  });
  weather.onChange((k, was) => {
    if (!running || !world) return;
    const tx = Math.max(0, Math.min(world.W - 1, Math.floor((player.x + 6) / 16)));
    if ((player.y + 14) / 16 > world.surface[tx] + 30) return;          // deep underground you don't notice
    const snow = Biomes.at(world, tx) === Biomes.LIST[Biomes.SNOW];
    toast(k === Weather.STORM ? "A storm is rolling in..." : k === Weather.RAIN ? (was === Weather.STORM ? "The storm eases into rain." : snow ? "It's starting to snow." : "It's starting to rain.") : "The sky clears up.");
  });
  const isTouchMobile = (() => {
    const ua = navigator.userAgent || "";
    const iosTablet = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    const mobileOS = /Android|iPhone|iPad|iPod/i.test(ua) || iosTablet;
    return mobileOS && navigator.maxTouchPoints > 0;
  })();
  const mobileControlsEnabled = isTouchMobile || new URLSearchParams(location.search).get("mobile") === "1";
  if (mobileControlsEnabled) document.body.classList.add("mobile-device");

  const player = {
    x: 0, y: 0, w: 12, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, swing: null,
    name: "Player", color: PLAYER_COLORS[0], walk: 0, hurt: 0,
    hp: 100, maxHp: 100, dead: false, respawn: 0, lastHurt: -99, potionCd: 0,
    climbing: false, canDouble: true, iframes: 0, foodCd: 0, hook: null, anim: null,
    mana: 100, maxMana: 100, manaCd: 0, manaPotCd: 0, burn: 0, burnTick: 0, inLava: false, lavaImmune: LAVA_CHARM_TIME
  };
  function setMultiplayerSession(enabled) {
    multiplayer = enabled;
    document.body.classList.toggle("multiplayer-session", enabled);
  }

  // ---------------------------------------------------------------- helpers
  const chatLog = document.getElementById("chatLog");
  const chatForm = document.getElementById("chatForm");
  const chatInput = document.getElementById("chatInput");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const deg = (d) => d * Math.PI / 180;

  function addChatLine(text, kind) {
    const line = document.createElement("div");
    line.className = "chatLine chat-" + kind;
    line.textContent = text;
    chatLog.appendChild(line);
    while (chatLog.childElementCount > 40) chatLog.firstElementChild.remove();
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  const bossMessages = {
    boneColossus: [
      "You feel the earth tremble beneath you...",
      "The shrine's silence shatters. Something ancient is waking..."
    ],
    giantEye: [
      "You feel a dreadful shiver go down your spine...",
      "The night watches back. The Eye King is hunting."
    ],
    abyssWall: [
      "The abyss stirs... something is climbing out.",
      "The walls of the world shudder as the abyss awakens."
    ],
    puppeteer: [
      "The curtain rises. Strings drift down from the dark...",
      "Something above you pulls on its strings. Your shadow twitches."
    ]
  };
  function announceBoss(type) {
    const messages = bossMessages[type];
    if (!messages) return;
    const text = messages[Math.floor(Math.random() * messages.length)];
    addChatLine(text, "boss");
    if (net && net.connected()) net.sendMsg(text, "boss");
  }

  // chat: checked here (rate limit + word filter), then sent to the room's host, which checks it again and relays it
  const chatLimit = ChatFilter.limiter(), hostChatLimit = ChatFilter.limiter();
  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = chatInput.value.trim();
    if (!raw || !running) return;
    const why = chatLimit("me", raw, time);
    if (why) { addChatLine(why === "repeat" ? "Please don't repeat the same message." : "You're sending messages too fast.", "system"); return; }
    const r = ChatFilter.check(raw);
    if (!r.ok) { if (r.reason === "blocked") addChatLine("Message not sent: it contains language that isn't allowed here.", "system"); return; }
    addChatLine(player.name + ": " + r.text, "player");
    chatInput.value = "";
    if (net && net.connected()) { if (net.isMaster()) relayChat(net.actorNr, r.text); else net.sendChatReq(r.text); }
  });
  function relayChat(actor, text) {           // host only: rate-limit, filter, then send to everyone
    if (typeof text !== "string" || hostChatLimit(actor, text, time)) return;
    const r = ChatFilter.check(text);
    if (r.ok) net.sendChat({ a: actor, text: r.text });
  }
  chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") chatInput.blur();
  });

  function toast(text, onceKey) {
    if (onceKey) { if (toastSeen[onceKey] && time - toastSeen[onceKey] < 3) return; toastSeen[onceKey] = time; }
    toasts.push({ text, t: 4 });
    if (toasts.length > 5) toasts.shift();
  }

  const inb = (x, y) => x >= 0 && y >= 0 && x < world.W && y < world.H;
  function getTile(x, y) { if (y < 0) return T.AIR; if (!inb(x, y)) return T.STONE; return world.tiles[y * world.W + x]; }
  function getWall(x, y) { return inb(x, y) ? world.walls[y * world.W + x] : 0; }
  function setTile(x, y, id) {
    if (!inb(x, y)) return;
    const i = y * world.W + x;
    if (world.tiles[i] === T.STORAGE_CHEST && id !== T.STORAGE_CHEST && chests) { if (openBox === i) closeBox(); chests.remove(i); }
    world.tiles[i] = id; mods.set(i, id);
    weather.touch(x);
    if (liquids) liquids.touched(x, y);
    if (chunks) chunks.mark(x, y);
    if (mapui) mapui.markTile(x, y);
  }
  const liquidAt = (x, y) => (inb(x, y) ? world.liquid[y * world.W + x] : 0);   // raw: 0, 1-8 lava, 17-24 water
  const lavaAt = (x, y) => { const v = liquidAt(x, y); return v && !(v & 16) ? v & 15 : 0; };   // lava or slime lava
  const waterAt = (x, y) => { const v = liquidAt(x, y); return v & 16 ? v & 15 : 0; };
  function setWall(x, y, id) {
    if (!inb(x, y)) return;
    const i = y * world.W + x; world.walls[i] = id; wmods.set(i, id);
    if (chunks) chunks.mark(x, y);
    if (mapui) mapui.markTile(x, y);
  }
  const def = (id) => TILES[id] || {};
  const isSolid = (x, y) => !!def(getTile(x, y)).solid;
  const groundOK = (x, y) => isSolid(x, y + 1) || !!def(getTile(x, y + 1)).platform;
  const torchSupported = (x, y) => getWall(x, y) || isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y + 1);
  const climbable = (id) => !!def(id).climb;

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
  // the clock is sent as days + time of day (the day count picks the moon phase)
  function setClock(t) { t = +t || 0; days = Math.max(0, Math.floor(t)); tod = t - days; }
  function skipTime(night) {
    if (night) tod = 20.5 / 24;
    else { if (hours() >= 7) days++; tod = 7 / 24; }
    if (net && net.connected()) net.sendTime(days + tod);
    toast(night ? "Skipped to night: slimes and eyes come out" : "Skipped to day");
  }

  // ---------------------------------------------------------------- mobs glue
  const myActor = () => (net && net.connected() ? net.actorNr : 0);
  const mobAuthority = () => !net || !net.connected() || net.isMaster();
  const mobApi = {
    world: () => world, isSolid: (x, y) => isSolid(x, y), getTile: (x, y) => getTile(x, y), getWall: (x, y) => getWall(x, y),
    lavaAt: (x, y) => lavaAt(x, y),
    players: () => {
      const out = [];
      if (!player.dead) out.push(player);
      for (const r of remotes.values()) if (!r.dead) out.push({ x: r.x, y: r.y, w: 12, h: 28 });
      return out;
    },
    isAuthority: mobAuthority, isDay: () => isDay(), myActor,
    liquidAt: (x, y) => liquidAt(x, y), killed: (res) => mobDied(res, 0),
    // the Abyssal Wall dissolves player-built blocks in its path (authority; synced as a tile edit)
    clearBuilt: (x, y) => {
      const i = y * world.W + x;
      if (!inb(x, y) || !mods.has(i) || !isSolid(x, y) || def(getTile(x, y)).unbreakable) return;
      burst(x, y, def(getTile(x, y)).color, 4); setTile(x, y, T.AIR);
      if (net && net.connected()) net.sendTiles([[x, y, T.AIR, 0]]);
    },
    wallEnded: (why) => resetSanctum(why),
    caveZone: (tx, ty) => Caves.zoneAt(world, tx, ty),
    drawNpc: (c, m) => drawNpc(c, m),
    drawShadow: (c, m) => drawShadow(c, m),
    // everyone in the fight with the weapon style they're holding right now (the Puppeteer copies it)
    fighters: () => {
      const out = [];
      if (!player.dead) out.push({ actor: myActor(), x: player.x, y: player.y, cls: weaponClass((heldItem() || {}).kind) });
      for (const [actor, r] of remotes) if (!r.dead) out.push({ actor, x: r.x, y: r.y, cls: weaponClass(iconKind(r.held)) });
      return out;
    },
    wallRisen: () => resealPit(),
    noSpawn: (x, y) => {                       // no ordinary mob spawns inside the Sanctum room or its arena
      const s = world && world.sanctum;
      return !!s && ((x > s.x0 * TS - TS && x < (s.x1 + 2) * TS && y > (s.room.top - 1) * TS && y < (s.floor + 1) * TS));
    }
  };
  // weapon style from an item kind (for the Puppeteer's shadow copies)
  function weaponClass(kind) {
    if (kind === "bow" || kind === "boomerang" || kind === "throw") return "ranged";
    if (kind === "staff") return "magic";
    if (kind === "minionStaff") return "summon";
    return "melee";
  }
  let ICON_KINDS = null;
  function iconKind(icon) {
    if (!ICON_KINDS) { ICON_KINDS = {}; for (const it of Object.values(ITEMS)) if (!(it.icon in ICON_KINDS)) ICON_KINDS[it.icon] = it.kind; }
    return ICON_KINDS[icon] || "";
  }
  const puppeteerMob = () => { if (!mobs) return null; for (const m of mobs.all()) if (m.type === "puppeteer") return m; return null; };
  function hitMob(m, dmg, kx, ky) {
    if (Mobs.TYPES[m.type].npc) return;                         // shopkeepers can't be hurt
    if (m.type === "puppeteer") {                               // strung up it shrugs off most damage; stunned it takes double
      const strings = [...mobs.all()].filter((x) => x.type === "puppetString").length;
      if (m.st === 5) dmg *= 2; else if (strings) dmg = Math.max(1, Math.round(dmg * 0.4));
    }
    if (m.type === "shadowCopy" && (m.st & 4)) dmg *= 2;          // limp puppets break easily
    if (Mobs.TYPES[m.type].hostile && !Mobs.TYPES[m.type].projectile) hellFight();
    if (m.type === "abyssWall" || (m.type === "boneColossus" && [...mobs.all()].some((h) => h.type === "colossusHand"))) {   // shielded: hit the weak points
      if (!m.immuneT || time - m.immuneT > 0.4) { floatText(m.x + m.w / 2, m.y - 2, "immune", "#a8a8b8"); m.immuneT = time; }
      return;
    }
    m.hurt = 0.2;
    const crit = Math.random() < CRIT_CHANCE;
    if (crit) dmg = Math.round(dmg * 1.5);
    const heavy = !crit && dmg >= 30;
    spawnDmg(m.x + m.w / 2, m.y - 2, dmg, crit ? "crit" : heavy ? "heavy" : "hit");
    if (crit || heavy) addShake(crit ? 2 : 1.5, 0.08);
    m._localHitT = time;
    if (mobAuthority()) { const res = mobs.hit(m.id, dmg, kx, ky); if (res) mobDied(res, myActor()); }
    else net.sendMobHit({ id: m.id, dmg, kx: Math.round(kx), ky: Math.round(ky) });
  }
  function mobDied(res, killer) {           // authority only
    res.drops = res.drops || [];
    if (res.type === "boneColossus") {        // boss material + the 2nd boss's summoning item, for every fighter
      lootForFighters("ancientBone", res.x, res.y, [14, 18]);
      lootForFighters("eyeArtifact", res.x, res.y);
      lootForFighters("relicOfBones", res.x, res.y);                // ritual artifact #1
    }
    if (res.type === "abyssWall") lootForFighters("abyssalRepeater", res.x, res.y);   // the final boss's prize
    if (res.type === "puppeteer") {           // summoner gear: the Marionette Staff, the Spool and thread for Threadbound armor
      lootForFighters("marionetteStaff", res.x, res.y);
      lootForFighters("puppeteerSpool", res.x, res.y);
      lootForFighters("soulThread", res.x, res.y, [20, 26]);
    }
    if (res.type === "boneColossus" || res.type === "giantEye" || res.type === "abyssWall" || res.type === "puppeteer") {
      lootForFighters("coin", res.x, res.y, { boneColossus: [80, 120], giantEye: [150, 200], abyssWall: [300, 400], puppeteer: [400, 500] }[res.type]);
      if (!bossDefeated.has(res.type)) { bossDefeated.add(res.type); if (net && net.connected()) net.sendBossFlag({ b: res.type }); }
    } else {                                  // ordinary enemies drop a few coins for whoever killed them
      const mt = Mobs.TYPES[res.type];
      if (mt && mt.hostile && !mt.projectile && !mt.wallPart && !(mt.puppetPart && res.type !== "shadowCopy") && killer) res.drops.push(["coin", Math.max(1, Math.round(mt.hp / 15 * (0.8 + Math.random() * 0.4)))]);
    }
    if (res.type === "giantEye") {            // always enough for the Eyeforged Pickaxe (15) plus some toward gear
      lootForFighters("cursedFragment", res.x, res.y, [20, 24]);
      lootForFighters("eyeStaff", res.x, res.y);
      lootForFighters("cursedVoidIris", res.x, res.y);              // ritual artifact #2
    }
    const msg = { id: res.id, t: res.type, x: res.x, y: res.y, k: killer, d: res.drops };
    if (res.lava && liquids) {                // lava slimes leave a puddle that evaporates after 10 seconds
      const tx = Math.floor(res.x / TS), ty = Math.floor(res.y / TS);
      if (!isSolid(tx, ty) && !liquidAt(tx, ty)) liquids.set(tx, ty, Liquids.TEMP | 4);
    }
    if (net && net.connected()) net.sendMobDie(msg);
    onMobDie(msg);
  }
  function onMobDie(msg) {
    mobs.remove(msg.id);
    const col = { slime: "#5ccf5c", eye: "#c0303a", skeleton: "#ece6d4", bunny: "#f2ede4", bird: "#4a7ad8", sheep: "#f6f2ea",
                  fireImp: "#c8321e", hellbat: "#a02a1a", lavaSlime: "#ff6a1e", boneSerpent: "#f2ead8", fireball: "#ffb02e",
                  scorpion: "#b8783a", vulture: "#5a3e2a", antlion: "#d8b46a", sandball: "#e0c078", mummy: "#d8c8a0",
                  arcticFox: "#f6f8fb", penguin: "#1e2230", iceSlime: "#a8e0f8", wolf: "#8a8e98", frog: "#4aa83a",
                  parrot: "#e0302a", jungleSlime: "#5ab040", hornet: "#e8b020", stingerShot: "#c8a020",
                  boneColossus: "#ece6d4", colossusHand: "#ece6d4", boneShard: "#ece6d4", shockwave: "#c8b48a", fallingBone: "#ece6d4", boneMark: "#a02a1a" }[msg.t] || "#ccc";
    if (msg.t === "boneColossus") { toast("The Bone Colossus crumbles to dust!"); for (let i = 0; i < 40; i++) particles.push({ x: msg.x, y: msg.y, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 260, life: 1.2, color: i % 3 ? "#ece6d4" : "#a8a08a" }); }
    if (msg.t === "puppetString") { const left = [...mobs.all()].filter((x) => x.type === "puppetString").length; toast(left ? "A string snaps! (" + left + " left)" : "The last string snaps!", "stringcut"); }
    if (msg.t === "shadowCopy") toast("A shadow copy falls apart", "shadowdown");
    if (msg.t === "puppeteer") { toast("The Puppeteer's strings fall slack. The show is over."); for (let i = 0; i < 40; i++) particles.push({ x: msg.x, y: msg.y, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 260, life: 1.2, color: i % 3 ? "#3a1a4a" : "#e8e0f0" }); }
    if (msg.t === "colossusHand") toast([...mobs.all()].some((h) => h.type === "colossusHand") ? "A Colossus hand shatters!" : "Both hands are gone: the skull is exposed!", "handdown");
    for (let i = 0; i < 14; i++) particles.push({ x: msg.x, y: msg.y, vx: (Math.random() - 0.5) * 180, vy: -Math.random() * 180, life: 0.7, color: col });
    if (msg.k === myActor() && msg.d && msg.d.length) {
      msg.d.forEach(([id, n]) => give(id, n));
      toast("+" + msg.d.map(([id, n]) => n + " " + ITEMS[id].name).join(", "));
    }
  }
  // melee: swords / tools hit everything in a half-circle in front of you
  function hitMobsInArc(sw) {
    const it = sw.item, s = shoulder(player);
    const melee = sw.kind === "sword";
    const dmg = melee ? Math.round(it.dmg * dmgMult()) : Math.max(2, Math.round(it.power * 3));
    const range = melee ? 38 * (it.size || 1) : 28;
    const kb = melee ? it.kb || 1 : 1;
    const behind = melee && it.giant ? -range * 0.45 : -8;   // giant swords sweep a wide arc, even a bit behind you
    for (const m of [...mobs.all()]) {
      const hit = Mobs.boxes(m).some(([x, y, w, h]) => {
        const dx = x + w / 2 - s.x, dy = y + h / 2 - s.y;
        return Math.hypot(dx, dy) < range + Math.max(w, h) / 2 && dx * sw.facing > behind;
      });
      if (hit) hitMob(m, dmg, sw.facing * 140 * kb, -130 * Math.min(1.7, kb));
    }
  }
  // spears: hit along the thrust line
  function spearPoints(sw) {
    const s = shoulder(player), pts = [];
    for (let k = 0.2; k <= 1.001; k += 0.1) pts.push([s.x + Math.cos(sw.aim) * sw.item.reach * k, s.y + Math.sin(sw.aim) * sw.item.reach * k]);
    return pts;
  }
  function hitMobsOnLine(sw) {
    const pts = spearPoints(sw), dmg = Math.round(sw.item.dmg * dmgMult());
    for (const m of [...mobs.all()]) {
      if (Mobs.boxes(m).some(([x, y, w, h]) => pts.some(([px, py]) => px > x - 3 && px < x + w + 3 && py > y - 3 && py < y + h + 3))) {
        hitMob(m, dmg, Math.cos(sw.aim) * 170, -110);
      }
    }
    return pts;
  }
  function openChest(x, y) {
    const id = getTile(x, y), d = def(id);
    if (!d.chest) return;
    const opened = d.chest === 2 ? T.SHADOW_CHEST_OPEN : T.CHEST_OPEN;
    setTile(x, y, opened);
    if (net) net.sendTiles([[x, y, opened, 0]]);
    const loot = Crafting.chestLoot(WorldGen.chestRng(world.seed, x, y), WorldGen.chestKind(world, x, y, id), Biomes.at(world, x).key);
    loot.forEach(([lid, n]) => give(lid, n));
    toast((d.chest === 2 ? "Shadow Chest: " : "Chest: ") + loot.map(([lid, n]) => n + " " + ITEMS[lid].name).join(", "));
    burst(x, y, d.chest === 2 ? "#c87aff" : "#f2c230", 12);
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
  function give(id, n) {
    const left = addItem(id, n);
    if (left > 0) { dropItem(id, left, 0); toast("Inventory full: dropped " + left + " " + ITEMS[id].name, "full"); }
  }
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
    const set = setBonus();
    if (set) d += set.def;
    if (hasEffect("shield")) d += 4;
    return d;
  }
  function armorMats() { return ["head", "chest", "legs"].map((k) => equip[k] ? ITEMS[equip[k].id].mat : ""); }
  const setBonus = () => Accessories.setOf(armorMats());
  const dmgMult = () => { const s = setBonus(); return s && s.dmg ? s.dmg : 1; };
  const speedMult = () => { const s = setBonus(); return (s && s.speed ? s.speed : 1) * (hasEffect("speed") ? 1.35 : 1); };
  const fireproof = () => hasEffect("fireproof") || !!(setBonus() || {}).fireproof;
  const hasEffect = (e) => ACC.some((k) => equip[k] && ITEMS[equip[k].id].effect === e);
  const myAccs = () => ACC.map((k) => equip[k] && equip[k].id).filter(Boolean);
  function heldItem() { const s = inv[sel]; return s ? ITEMS[s.id] : null; }
  // firelight: a held fire tool/weapon (or the Molten Pickaxe) and each Molten armor piece glow warm
  function fireLight() {
    const it = heldItem();
    const held = it && (it.fire || it.mat === "molten") && it.kind !== "ammo" ? 0.95 : 0;
    const pieces = armorMats().filter((m) => m === "molten").length;
    const armor = pieces ? 0.45 + 0.15 * pieces : 0;
    return held && armor ? Math.min(1.3, Math.max(held, armor) + 0.15) : Math.max(held, armor);
  }
  function heldLight() { const it = heldItem(); return Math.max(it && it.light ? it.light : 0, it && it.ancient ? 0.8 : 0, hasEffect("miner") ? 0.75 : 0, fireLight()); }

  function nearStations() {
    const out = {};
    const cx = Math.floor((player.x + 6) / TS), cy = Math.floor((player.y + 14) / TS);
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) {
      const st = def(getTile(x, y)).station;
      if (st) out[st] = true;
    }
    return out;
  }
  // a recipe ingredient may be a group ("wood" takes Wood, Boreal Wood or Rich Mahogany)
  function ingCount(id) { let c = 0; for (const g of Crafting.ingredientIds(id)) c += count(g); return c; }
  function removeIng(id, n) {
    if (ingCount(id) < n) return false;
    for (const g of Crafting.ingredientIds(id)) { const m = Math.min(n, count(g)); if (m > 0) { removeItem(g, m); n -= m; } if (n <= 0) break; }
    return true;
  }
  function canCraft(r, near) {
    if (r.station && !(near || nearStations())[r.station]) return false;
    return r.ing.every(([id, n]) => ingCount(id) >= n);
  }
  function recipeList() { const near = nearStations(); return RECIPES.map((r) => ({ recipe: r, can: canCraft(r, near) })); }
  function craft(r) {
    if (!canCraft(r)) return false;
    if (!roomFor(r.out, r.n)) { toast("No room in your inventory"); return false; }
    r.ing.forEach(([id, n]) => removeIng(id, n));
    addItem(r.out, r.n);
    toast("Crafted " + ITEMS[r.out].name + (r.n > 1 ? " ×" + r.n : ""));
    return true;
  }

  // ---------------------------------------------------------------- dropped items
  // dir: -1 / 1 throws it that way, 0 just drops it at your feet. Others see it through a DROP event.
  function dropItem(id, n, dir, vx, vy) {
    if (!drops || !ITEMS[id] || n <= 0) return;
    const me = myActor();
    const d = drops.add({ id: drops.newId(me), item: id, n, x: player.x + player.w / 2 - Drops.SIZE / 2, y: player.y + 8,
                          vx: vx !== undefined ? vx : dir * 150, vy: vy !== undefined ? vy : (dir ? -130 : -60), owner: me, cd: 1.5 });
    if (d && net && net.connected()) net.sendDrop([d.id, d.item, d.n, Math.round(d.x), Math.round(d.y), Math.round(d.vx), Math.round(d.vy), me]);
  }
  // Q: throw the selected hotbar stack
  function dropSelected() {
    const s = inv[sel];
    if (!s || player.dead) return;
    inv[sel] = null; changed();
    dropItem(s.id, s.n, player.facing);
    toast("Dropped " + s.n + " " + ITEMS[s.id].name, "drop");
  }
  // close enough to pick it up: the host decides who gets it
  function pickupDrop(d) {
    if (!net || !net.connected() || net.isMaster()) takeDrop(d.id, myActor());
    else net.sendDropReq(d.id);
  }
  function takeDrop(id, actor) {                 // authority only
    const d = drops.remove(id);
    if (!d) return;
    if (net && net.connected()) net.sendDropTake({ id, a: actor, i: d.item, n: d.n });
    if (actor === myActor()) gotDrop(d.item, d.n);
  }
  function gotDrop(item, n) { give(item, n); particles.push({ x: player.x + 6, y: player.y - 2, vx: 0, vy: -40, life: 0.8, color: "#fff", text: "+" + n + " " + ITEMS[item].name, noGrav: true }); }

  // ---------------------------------------------------------------- storage chests
  const boxIndex = (x, y) => y * world.W + x;
  function openStorage(x, y) {
    const i = boxIndex(x, y);
    const by = chests.lockedBy(i);
    if (by && by !== myActor() && remotes.has(by)) { toast(remotes.get(by).name + " is using this chest", "chestbusy"); return; }
    if (openBox >= 0) closeBox();
    openBox = i;
    chests.lock(i, myActor());
    if (net && net.connected()) net.sendChestLock({ i, o: 1 });
    UI.openContainer(chests.get(i, true), {
      title: "Wooden Chest",
      onSlot: (k) => {                          // a slot changed in the window: tell the room
        const st = chests.get(i, true)[k];
        if (net && net.connected()) net.sendChest({ i, s: k, v: st ? [st.id, st.n] : 0 });
      },
      onClose: () => closeBox(true)
    });
  }
  function closeBox(fromUI) {
    if (openBox < 0) return;
    const i = openBox;
    openBox = -1;
    chests.unlock(i, myActor());
    if (net && net.connected()) net.sendChestLock({ i, o: 0 });
    if (!fromUI) UI.closeContainer();
  }
  const storageHasItems = (x, y) => getTile(x, y) === T.STORAGE_CHEST && !chests.isEmpty(boxIndex(x, y));

  // ---------------------------------------------------------------- world
  // W, H: world size (the host's, sent with the world); explored: the host's map fog data
  const bossDefeated = new Set();           // bosses beaten in this world (unlocks shopkeepers / stock)
  function buildWorld(seed, modList, wallList, liquidList, explored, W, H, boxList, dropList, clock, markerList, bossList, gen) {
    bossDefeated.clear(); for (const b of bossList || []) bossDefeated.add(b);
    vacantHouses.clear(); npcArrivedAt = time;                 // nobody moves in during the first minute
    const t0 = performance.now();
    if (mapui) mapui.save();
    chunks = null; mapui = null;
    world = WorldGen.generate(seed, W, H, gen);
    world.horizon = Math.round(world.surface.reduce((a, b) => a + b, 0) / world.W);
    mods.clear(); wmods.clear();
    liquids = Liquids.create(world, {
      isSolid: (x, y) => isSolid(x, y), isAuthority: mobAuthority,
      players: () => mobApi.players(),
      fizzle: (x, y) => {                       // slime lava evaporated: a puff of steam
        for (let i = 0; i < 5; i++) particles.push({ x: x * TS + Math.random() * TS, y: y * TS + 10, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0.9, color: "rgba(220,220,230,0.6)", noGrav: true });
      },
      solidify: (x, y) => {                     // water met lava (authority only): obsidian for everyone
        if (isSolid(x, y)) return;
        setTile(x, y, T.OBSIDIAN); burst(x, y, "#5a4a7a", 6);
        for (let i = 0; i < 6; i++) particles.push({ x: x * TS + 8, y: y * TS + 4, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 40, life: 0.8, color: "rgba(230,230,240,0.7)", noGrav: true });
        if (net && net.connected()) net.sendTiles([[x, y, T.OBSIDIAN, 0]]);
      }
    });
    (modList || []).forEach(([x, y, id]) => setTile(x, y, id));
    (wallList || []).forEach(([x, y, id]) => setWall(x, y, id));
    liquids.loadMods(liquidList);
    chunks = Chunks.create(world, { TS, images });
    chests = ChestStorage.create(); chests.load(boxList);
    openBox = -1;
    drops = Drops.create({
      isSolid: (x, y) => isSolid(x, y),
      me: () => (player.dead ? null : player),
      canHold: (item) => roomFor(item, 1),
      pickup: (d) => pickupDrop(d)
    });
    drops.load(dropList);
    mapui = MapUI.create(world, { minimap: document.getElementById("minimap"), players: mapPlayers, settings });
    mapui.importExplored(explored);
    mapui.loadMarkers(markerList);
    if (Number.isFinite(clock)) setClock(clock);
    console.info("[Freeraria] World " + world.W + "x" + world.H + " generated in " + Math.round(performance.now() - t0) + " ms, " + world.structures.length + " structures");
  }
  function buildSavedWorld(save) {
    buildWorld(save.seed, save.mods, save.wmods, save.lmods, save.ex, save.W, save.H, save.ct, save.dr, save.clock, save.mk, save.bd, save.gen || 1);
  }
  function worldForSync() {
    const m = [], w = [];
    mods.forEach((id, i) => m.push([i % world.W, (i / world.W) | 0, id]));
    wmods.forEach((id, i) => w.push([i % world.W, (i / world.W) | 0, id]));
    return { seed: world.seed, W: world.W, H: world.H, mods: m, wmods: w, lmods: liquids ? liquids.forSync() : [],
             ex: mapui ? mapui.exportExplored() : "", ct: chests ? chests.forSync() : [], dr: drops ? drops.forSync() : [], clock: days + tod,
             mk: mapui ? mapui.exportMarkers() : [], bd: [...bossDefeated], gen: world.gen };
  }
  // everyone shown on the maps
  function mapPlayers() {
    const out = [];
    if (!player.dead) out.push({ x: player.x + 6, y: player.y + 14, name: player.name, color: player.color, me: true });
    for (const r of remotes.values()) if (!r.dead) out.push({ x: r.x + 6, y: r.y + 14, name: r.name, color: r.color, me: false });
    return out;
  }
  const playerCenter = () => ({ x: player.x + 6, y: player.y + 14 });
  const tileHash = (x, y, k) => WorldGen.hash2(x, y, (world.seed | 0) + (k || 0));
  function spawnPlayer() {
    const tx = world.spawnX;
    let ty = 0;
    while (ty < world.H && !isSolid(tx, ty) && !isSolid(tx + 1, ty)) ty++;
    player.x = tx * TS + 2; player.y = ty * TS - player.h - 1;
    player.vx = player.vy = 0; player.hook = null; player.fallY = undefined; player.cart = null;
    cam.x = player.x - canvas.width / settings.zoom / 2;
    cam.y = player.y - canvas.height / settings.zoom / 2;
  }

  // Removes a block and anything that depends on it (door halves, trees, things standing on it, torches).
  function breakTile(x, y, doGive) {
    const changes = [];
    if (storageHasItems(x, y) || (def(getTile(x, y)).solid && storageHasItems(x, y - 1))) { toast("Empty the chest first", "chestfull"); return changes; }
    if (def(getTile(x, y)).unbreakable || def(getTile(x, y - 1)).altar || def(getTile(x, y - 1)).altarFull) { toast("Ancient magic protects this.", "unbreakable"); return changes; }
    if (def(getTile(x, y)).pedestal === 1 || getTile(x, y - 1) === T.SWORD_PEDESTAL) { toast("Right-click the sword to pull it out of the stone", "pedestal"); return changes; }
    const remove = (tx, ty) => {
      const id = getTile(tx, ty);
      if (id === T.AIR) return;
      setTile(tx, ty, T.AIR);
      changes.push([tx, ty, T.AIR, 0]);
      burst(tx, ty, def(id).color, def(id).deco ? 3 : 6);
      if (doGive && def(id).drop) give(def(id).drop, 1);
      if (doGive && def(id).nest) nestLoot(tx, ty);
      if (id === T.LOG && getTile(tx + 1, ty) === T.LOG_R) remove(tx + 1, ty);       // fallen logs are 2 wide
      if (id === T.LOG_R && getTile(tx - 1, ty) === T.LOG) remove(tx - 1, ty);
      if (def(getTile(tx, ty + 1)).hang) remove(tx, ty + 1);                         // vines hanging below
      if (def(id).door && def(getTile(tx, ty - 1)).door === "part") remove(tx, ty - 1); // the rest of a door
    };
    const fellAbove = (tx, ty) => { let yy = ty - 1; while (def(getTile(tx, yy)).tree) { remove(tx, yy); yy--; } };

    const id = getTile(x, y);
    if (def(id).door) { const by = doorBase(x, y); remove(x, by >= 0 ? by : y); }   // any part removes the whole door
    else { remove(x, y); if (def(id).tree) fellAbove(x, y); }

    if ((def(id).solid && !def(id).door) || id === T.PLATFORM) {
      const above = getTile(x, y - 1);
      if (def(above).tree) fellAbove(x, y);
      else if (def(above).ground) remove(x, y - 1);           // also takes a door standing here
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
  function mobsOverlap(px, py, pw, ph) {
    if (!mobs) return false;
    for (const m of mobs.all()) if (!Mobs.TYPES[m.type].projectile && Mobs.boxes(m).some(([x, y, w, h]) => overlap(px, py, pw, ph, x, y, w, h))) return true;
    return false;
  }

  // ---------------------------------------------------------------- doors (1x2, automatic)
  // The bottom tile holds the state: DOOR (closed, solid), DOOR_OL / DOOR_OR (open, swung left/right).
  // The tile above is DOOR_PART (closed, solid) or DOOR_PART_O (open).
  // Doors open by themselves when a player walks up to them and close again once nobody is near and
  // the doorway is empty. The change goes out as normal tile edits, so everyone sees the same state.
  const DOOR_H = 2;
  const DOOR_NEAR = 22;                 // px between a player's middle and the door's middle that opens it
  const DOOR_CLOSE_DELAY = 0.5;         // seconds with nobody near before it closes
  const doorIdle = new Map();           // base tile index -> seconds nobody has been near
  function doorBase(x, y) {
    for (let k = 0; k < DOOR_H; k++) { const d = def(getTile(x, y + k)); if (d.door === "base") return y + k; if (d.door !== "part") return -1; }
    return -1;
  }
  // open: false = close, 1 / -1 = swing open to the right / left
  function setDoor(x, by, open) {
    const changes = [];
    const set = (yy, id) => { if (getTile(x, yy) !== id) { setTile(x, yy, id); changes.push([x, yy, id, 0]); } };
    set(by, !open ? T.DOOR : open > 0 ? T.DOOR_OR : T.DOOR_OL);
    for (let k = 1; k < DOOR_H; k++) if (def(getTile(x, by - k)).door === "part") set(by - k, open ? T.DOOR_PART_O : T.DOOR_PART);
    if (net && changes.length) net.sendTiles(changes);
  }
  function doorPeople() {
    const out = [];
    if (!player.dead) out.push({ x: player.x, y: player.y, w: player.w, h: player.h, me: true });
    for (const r of remotes.values()) if (!r.dead) out.push({ x: r.x, y: r.y, w: 12, h: 28, me: false });
    return out;
  }
  function updateDoors(dt) {
    if (!world || player.dead) return;
    const people = doorPeople();
    const pcx = Math.floor((player.x + 6) / TS), pcy = Math.floor((player.y + 14) / TS);
    for (let y = Math.max(1, pcy - 12); y <= Math.min(world.H - 1, pcy + 12); y++) {
      for (let x = Math.max(0, pcx - 16); x <= Math.min(world.W - 1, pcx + 16); x++) {
        const d = def(getTile(x, y));
        if (d.door !== "base") continue;
        const cx = x * TS + TS / 2, top = (y - DOOR_H + 1) * TS, bottom = (y + 1) * TS;
        const near = (p) => Math.abs(p.x + p.w / 2 - cx) < DOOR_NEAR && p.y < bottom && p.y + p.h > top;
        const key = y * world.W + x;
        let meNear = false, anyNear = false;
        for (const p of people) if (near(p)) { anyNear = true; if (p.me) meNear = true; }
        if (!d.open) {
          // swing away from me as I walk up
          if (meNear) setDoor(x, y, player.x + player.w / 2 < cx ? 1 : -1);
          doorIdle.delete(key);
        } else if (anyNear) doorIdle.delete(key);
        else {
          const t = (doorIdle.get(key) || 0) + dt;
          doorIdle.set(key, t);
          if (t < DOOR_CLOSE_DELAY) continue;
          // only the player nearest to the door closes it (so it isn't closed twice by everyone)
          const dist = (p) => Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - (top + bottom) / 2);
          const mine = dist(people[0]);
          if (people.some((p) => !p.me && dist(p) < mine)) continue;
          // never close on someone or something (it would trap them inside a solid tile)
          if (playersOverlap(x * TS, top, TS, bottom - top) || mobsOverlap(x * TS, top, TS, bottom - top)) continue;
          setDoor(x, y, false);
          doorIdle.delete(key);
        }
      }
    }
  }

  // empty, or only a ground prop (grass, flower, pebble...) that building replaces
  const freeAt = (x, y) => { const id = getTile(x, y); return id === T.AIR || !!def(id).deco; };
  const clearProp = (x, y) => (getTile(x, y) !== T.AIR && def(getTile(x, y)).deco ? breakTile(x, y, false) : []);
  function tryPlaceTile(slot, tx, ty) {
    const s = inv[slot]; if (!s) return false;
    const it = ITEMS[s.id];
    if (!inReach(tx, ty) || tx < 0 || tx >= world.W || ty < 1 || ty >= world.H - 1) return false;
    if (!freeAt(tx, ty)) return false;
    let changes;
    if (it.tile === T.DOOR) {
      // the clicked tile is the bottom; needs 3 free tiles, ground below and nobody standing there
      if (ty - (DOOR_H - 1) < 1 || !groundOK(tx, ty)) return false;
      for (let k = 1; k < DOOR_H; k++) if (!freeAt(tx, ty - k)) return false;
      const rx = tx * TS, ry = (ty - DOOR_H + 1) * TS;
      if (playersOverlap(rx, ry, TS, TS * DOOR_H) || mobsOverlap(rx, ry, TS, TS * DOOR_H)) return false;
      let pre = [];
      for (let k = 0; k < DOOR_H; k++) pre = pre.concat(clearProp(tx, ty - k));
      changes = pre;
      for (let k = 0; k < DOOR_H; k++) { const id = k === 0 ? T.DOOR : T.DOOR_PART; setTile(tx, ty - k, id); changes.push([tx, ty - k, id, 0]); }
    } else {
      const d = def(it.tile);
      if (d.ground && !groundOK(tx, ty)) return false;
      if (it.tile === T.TORCH && !torchSupported(tx, ty)) return false;
      const up = getTile(tx, ty - 1);
      if (it.tile === T.ROPE && !(isSolid(tx, ty - 1) || climbable(up) || up === T.PLATFORM || climbable(getTile(tx, ty + 1)))) return false;
      // chains hang from blocks, platforms or other chains, or can be fixed to a background wall
      if (it.tile === T.CHAIN && !(isSolid(tx, ty - 1) || climbable(up) || up === T.PLATFORM || getWall(tx, ty) || climbable(getTile(tx, ty + 1)))) return false;
      if (d.hangs && !(isSolid(tx, ty - 1) || up === T.PLATFORM || up === T.HELL_PLATFORM)) { toast("Lanterns hang under a block or platform", "lanternhang"); return false; }
      if (!d.solid && liquidAt(tx, ty)) { toast("Can't place that in " + (waterAt(tx, ty) ? "water" : "lava"), "inlava"); return false; }
      const touching = getWall(tx, ty) || getTile(tx - 1, ty) || getTile(tx + 1, ty) || getTile(tx, ty - 1) || getTile(tx, ty + 1);
      if (!touching) return false;
      if (d.solid && playersOverlap(tx * TS, ty * TS, TS, TS)) return false;
      const pre = clearProp(tx, ty);
      setTile(tx, ty, it.tile);
      changes = pre.concat([[tx, ty, it.tile, 0]]);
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
      top: (x) => Biomes.at(world, x).top, fill: (x) => Biomes.at(world, x).soil,
      set: (x, y, v) => { if (inb(x, y) && getTile(x, y) !== v) { setTile(x, y, v); changes.push([x, y, v, 0]); } },
      setWall: (x, y, v) => { if (inb(x, y) && getWall(x, y) !== v) { setWall(x, y, v); changes.push([x, y, v, 1]); } }
    };
    WorldGen.buildCabin(api, x0, gy);
    if (net) net.sendTiles(changes);
    toast("Test cabin built (" + changes.length + " edits)");
  }
  function testKit() {
    [["copperBar", 40], ["ironBar", 60], ["silverBar", 50], ["goldBar", 60], ["mythrilBar", 60], ["hellstoneBar", 60],
     ["obsidian", 40], ["hellstone", 20], ["wood", 120], ["stone", 120], ["mushroom", 12], ["crystalShard", 15],
     ["gel", 20], ["lens", 4], ["bone", 12], ["feather", 10], ["wool", 8], ["meat", 6],
     ["demonHorn", 3], ["batWing", 5], ["magmaGel", 8], ["serpentScale", 4], ["woodArrow", 100],
     ["cactus", 60], ["borealWood", 30], ["mahoganyWood", 30], ["sand", 30], ["sandstone", 30], ["snow", 20], ["ice", 20], ["mud", 20],
     ["stinger", 8], ["antlionMandible", 5], ["ancientCloth", 4], ["fur", 6], ["frostCore", 3], ["vine", 8]].forEach(([id, n]) => give(id, n));
    toast("Test materials added. Craft near a workbench / furnace / anvil / hellforge.");
  }
  // Settings > Testing: drop into the Underworld (on a safe spot, not in lava)
  function toHell() {
    if (!world || player.dead) return;
    for (let tries = 0; tries < 400; tries++) {
      const tx = 20 + Math.floor(Math.random() * (world.W - 40));
      for (let y = world.hellCeil[tx]; y < world.H - 2; y++) {
        if (isSolid(tx, y + 1) && !isSolid(tx, y) && !isSolid(tx, y - 1) && !isSolid(tx + 1, y) && !isSolid(tx + 1, y - 1) && !liquidAt(tx, y) && !liquidAt(tx + 1, y) && !liquidAt(tx, y + 1)) {
          player.x = tx * TS + 2; player.y = (y + 1) * TS - player.h - 0.01; player.vx = player.vy = 0; player.fallY = undefined;
          cam.x = player.x - canvas.width / settings.zoom / 2; cam.y = player.y - canvas.height / settings.zoom / 2;
          toast("Welcome to the Underworld. Mind the lava!");
          return;
        }
      }
    }
    toast("Couldn't find a safe spot");
  }

  // ---------------------------------------------------------------- effects
  function burst(tx, ty, color, n) {
    for (let i = 0; i < n; i++) particles.push({
      x: (tx + 0.2 + Math.random() * 0.6) * TS, y: (ty + 0.2 + Math.random() * 0.6) * TS,
      vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 140 - 20, life: 0.5 + Math.random() * 0.4, color: color || "#ccc"
    });
  }
  function floatText(x, y, text, color) { particles.push({ x, y, vx: 0, vy: -40, life: 1, color, text, noGrav: true }); }

  // ---------------------------------------------------------------- combat feedback: damage numbers, crits, shake
  // kind: "hit" (yours) · "crit" · "heavy" (30+ damage) · "other" (a teammate's hit) · "player" (someone got hurt)
  const dmgNums = [];
  const DMG_STYLE = { hit: ["#ffd060", 1], crit: ["#ff8a2a", 1.55], heavy: ["#fff0a0", 1.3], other: ["#d8d0bc", 0.85], player: ["#ff5050", 1.1] };
  const CRIT_CHANCE = 0.08;
  function spawnDmg(x, y, amount, kind) {
    if (!(amount > 0)) return;
    const [color, scale] = DMG_STYLE[kind] || DMG_STYLE.hit;
    dmgNums.push({ x: x + (Math.random() - 0.5) * 8, y, vy: -70 - Math.random() * 20, vx: (Math.random() - 0.5) * 20, t: 0, life: 0.9,
                   text: (kind === "crit" ? Math.round(amount) + "!" : String(Math.round(amount))), color, scale });
    if (dmgNums.length > 60) dmgNums.shift();
  }
  function updateDmgNums(dt) {
    for (let i = dmgNums.length - 1; i >= 0; i--) {
      const d = dmgNums[i];
      d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy *= Math.pow(0.08, dt);   // drift up and ease off
      if (d.t >= d.life) dmgNums.splice(i, 1);
    }
    if (mobs) for (const [m, amount] of mobs.takeDamageEvents()) {   // hits you didn't land yourself (teammates, lava...)
      if (time - (m._localHitT || -9) > 0.6) spawnDmg(m.x + m.w / 2, m.y - 2, amount, "other");
    }
  }
  function drawDmgNums() {
    ctx.textAlign = "center";
    for (const d of dmgNums) {
      const k = d.t / d.life, pop = d.t < 0.12 ? 1 + (0.12 - d.t) * 4 : 1;          // a little pop when it appears
      ctx.globalAlpha = k > 0.6 ? Math.max(0, 1 - (k - 0.6) / 0.4) : 1;
      ctx.font = "bold " + Math.round(8 * d.scale * pop) + "px monospace";
      ctx.fillStyle = "#000"; ctx.fillText(d.text, d.x + 0.7, d.y + 0.7);
      ctx.fillStyle = d.color; ctx.fillText(d.text, d.x, d.y);
    }
    ctx.globalAlpha = 1;
  }
  // small screen shake (the strongest request wins)
  function addShake(amp, t) {
    if (shakeT <= 0) shakeAmp = amp; else shakeAmp = Math.max(shakeAmp, amp);
    shakeT = Math.max(shakeT, t);
  }

  // ---------------------------------------------------------------- swings
  function swingAngle(sw, p) {
    if (sw.kind === "sword") return sw.aim + sw.facing * deg(lerp(-120, 80, 1 - Math.pow(1 - p, 4)));
    if (sw.kind === "spear" || sw.kind === "bow" || sw.kind === "staff") return sw.aim;
    const wind = sw.kind === "hammer" ? 0.32 : 0.25;
    const e = p < wind ? -0.18 * Math.sin(p / wind * Math.PI) : 1 - Math.pow(1 - (p - wind) / (1 - wind), 3);
    return sw.aim + sw.facing * deg(sw.kind === "hammer" ? lerp(-120, 45, e) : lerp(-105, 35, e));
  }
  // how far a spear is pushed out (0..1) during its thrust
  const spearOut = (p) => (p < 0.45 ? Math.sin(p / 0.45 * Math.PI / 2) : Math.cos((p - 0.45) / 0.55 * Math.PI / 2));
  const aimAngle = () => { const s = shoulder(player), m = mouseWorld(); return Math.atan2(m.y - s.y, m.x - s.x); };

  function startSwing(it) {
    const aim = aimAngle();
    player.facing = Math.cos(aim) >= 0 ? 1 : -1;
    const dur = it.speed * (hasEffect("miner") ? 0.8 : 1);
    player.swing = { kind: it.kind, aim, facing: player.facing, t: 0, dur, hit: false, item: it, icon: it.icon, size: it.size || 1, reach: it.reach || 0, fire: !!it.fire };
    if (net) net.sendSwing({ k: it.kind, i: it.icon, a: +aim.toFixed(3), f: player.facing, d: +dur.toFixed(3), s: it.size || 1, r: it.reach || 0, fi: it.fire ? 1 : 0 });
    if (it.beam) fireProjectile("ancientBeam", aim, 520, Math.round(it.dmg * it.beam * dmgMult()), "");   // spectral blade beam
  }
  // a short pose for ranged weapons (bow drawn, staff raised, throw)
  function pose(kind, it, aim, dur) {
    player.facing = Math.cos(aim) >= 0 ? 1 : -1;
    player.swing = { kind, aim, facing: player.facing, t: 0, dur, hit: true, item: it, icon: it.icon };
    if (net) net.sendSwing({ k: kind, i: it.icon, a: +aim.toFixed(3), f: player.facing, d: +dur.toFixed(3) });
  }

  function hitBlock(tx, ty, layer, power, hard, color) {
    if (mining.x !== tx || mining.y !== ty || mining.layer !== layer) mining = { x: tx, y: ty, layer, dmg: 0, t: 0 };
    mining.dmg += power; mining.t = 0;
    flashes.push({ x: tx, y: ty, t: 0.12 });
    burst(tx, ty, color, 2);
    if (mining.dmg >= hard) { mining = { x: -1, y: -1, layer: 0, dmg: 0, t: 0 }; return true; }
    return false;
  }

  // the tile a pickaxe or hammer works on: under the cursor, or with laptop controls' smart cursor the first block
  // (or wall) between you and the cursor, so a touchpad doesn't need pixel-perfect aim
  function aimTile(kind) {
    const m = mouseWorld(), cx = Math.floor(m.x / TS), cy = Math.floor(m.y / TS);
    if (!LaptopMode.enabled() || (kind !== "pickaxe" && kind !== "hammer")) return [cx, cy];
    const reach = (REACH + (hasEffect("miner") ? 1.5 : 0)) * TS;
    const ok = kind === "pickaxe"
      ? (x, y) => {
          if (!inb(x, y) || !inReach(x, y)) return false;
          const id = getTile(x, y), d = def(id);
          if (id === T.AIR) return false;
          return (x === cx && y === cy) || !(d.deco || d.chest || d.storage || d.unbreakable || d.door);   // only on purpose
        }
      : (x, y) => inb(x, y) && inReach(x, y) && !!getWall(x, y) && !def(getTile(x, y)).opaque;
    return LaptopMode.smartTile(player.x + player.w / 2, player.y + player.h / 2, m.x, m.y, reach, TS, ok) || [cx, cy];
  }

  function swingImpact(sw) {
    const [tx, ty] = aimTile(sw.kind);
    const it = sw.item;
    if (sw.kind === "spear") {
      const pts = hitMobsOnLine(sw);
      if (net) for (const [actor, r] of remotes) {
        if (pvpAllowed(r) && pts.some(([px, py]) => overlap(px - 2, py - 2, 4, 4, r.x, r.y, 12, 28))) {
          net.sendDamage({ t: actor, dmg: Math.round(it.dmg * dmgMult()), kx: Math.cos(sw.aim) * 240, ky: -180, by: player.name });
          r.hurt = 0.25;
        }
      }
      return;
    }
    hitMobsInArc(sw);
    if (sw.kind === "pickaxe") {
      const id = getTile(tx, ty);
      if (id === T.AIR || !inReach(tx, ty) || !inb(tx, ty)) return;
      const d = def(id);
      if (d.chest) { openChest(tx, ty); return; }
      if (d.unbreakable) { flashes.push({ x: tx, y: ty, t: 0.12 }); toast("Ancient magic protects the " + d.name + ".", "unbreakable"); return; }
      if (d.minTier && it.tier < d.minTier) {
        flashes.push({ x: tx, y: ty, t: 0.12 });
        if (d.barrier) {                       // the Underworld's lid: clink, sparks, and a hint
          for (let i = 0; i < 6; i++) particles.push({ x: tx * TS + 8, y: ty * TS + 8, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 140, life: 0.35, color: i % 2 ? "#ffb04a" : "#ffe08a" });
          if (music) music.sfx("clink");
          toast("*clink* The Lava Rock won't budge. You need an Eyeforged Pickaxe (tier 6) from the Eye King's fragments", "barrier");
        } else toast("You need a tier " + d.minTier + " pickaxe for " + d.name + " (yours is tier " + it.tier + ")", "tier");
        return;
      }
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
      const s = shoulder(player), range = 36 * (it.size || 1), kb = it.kb || 1;
      for (const [actor, r] of remotes) {
        const dx = r.x + 6 - s.x, dy = r.y + 14 - s.y;
        if (pvpAllowed(r) && Math.hypot(dx, dy) < range && dx * sw.facing > (it.giant ? -range * 0.45 : -6)) {
          net.sendDamage({ t: actor, dmg: Math.round(it.dmg * dmgMult()), kx: sw.facing * 240 * kb, ky: -200 * Math.min(1.5, kb), by: player.name, b: it.fire ? 1 : 0 });
          r.hurt = 0.25;
        }
      }
    }
  }

  const pvpAllowed = (r) => settings.pvp && r.pvp && !r.dead;

  // ---------------------------------------------------------------- combat & health
  function applyDamage(dmg, kx, ky, by, burn) {
    if (player.dead || player.iframes > 0) return;
    player.iframes = 0.5;
    const real = Math.max(1, Math.round(dmg - defense() * 0.5));
    player.hp -= real;
    player.hurt = 0.3; player.lastHurt = time;
    hellFight();
    const kb = hasEffect("shield") ? 0.3 : 1;
    player.vx = kx * kb; player.vy = ky * kb; player.onGround = false;
    spawnDmg(player.x + 6, player.y - 4, real, "player");
    if (real >= 20) addShake(2, 0.12);
    if (burn && !fireproof()) player.burn = Math.max(player.burn, 4);
    if (player.hp <= 0) die(by);
  }
  function die(by) {
    player.dead = true; player.hp = 0; player.respawn = 5;
    player.swing = null; player.hook = null; player.anim = null; player.climbing = false; player.cart = null;
    player.vx = player.vy = 0; player.hurt = 0; player.iframes = 0;
    player.burn = player.burnTick = 0; player.inLava = player.inWater = player.headUnder = false;
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].sourcePlayer === player) particles.splice(i, 1);
    syncSpectatorPanel(true);
    for (let i = 0; i < 20; i++) particles.push({ x: player.x + 6, y: player.y + 14, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 220, life: 1, color: "#c2232f" });
    const deathLines = [
      "bit the dust",
      "thought they were unstoppable",
      "scored under 40% on their test",
      "became a cautionary tale",
      "forgot the ground was not optional",
      "challenged the darkness and lost",
      "tried to mine straight down. The floor won",
      "gave a creeper a hug. It hugged back",
      "thought lava was just spicy water",
      "went exploring without a torch or a plan",
      "challenged a slime with a wooden sword and confidence",
      "went boss hunting in beginner gear",
      "rolled into danger and ran out of invincibility frames",
      "went looking for a bonfire and found the respawn screen",
      "trusted a suspiciously celebratory cake",
      "spent their last extra life on the warm-up",
      "collected every ring except the one that mattered",
      "called an emergency meeting with the respawn screen",
      "tried to parry a boulder",
      "asked the dungeon chest if it was friendly",
      "stood still during the boss's extremely obvious wind-up",
      "made a heroic charge with absolutely no healing potions",
      "confused a healing potion with a confidence potion",
      "went looking for loot and became loot",
      "believed the suspicious tutorial sign",
      "pushed the big red button. It did exactly what it said",
      "tried to outrun a blue hedgehog",
      "used their last life before the final level",
      "found out that fall damage is, in fact, a feature",
      "forgot to set a spawn point and learned a valuable lesson"
    ];
    const msg = player.name + " " + deathLines[Math.floor(Math.random() * deathLines.length)];
    addChatLine(msg, "death");
    if (net && net.connected()) net.sendMsg(msg, "death");
  }
  function drinkPotion(slot) {
    const it = ITEMS[inv[slot].id];
    if (it.mana) {
      if (player.manaPotCd > 0) { toast("Mana potion cooldown: " + Math.ceil(player.manaPotCd) + "s", "manacd"); return; }
      if (player.mana >= player.maxMana) { toast("Mana is already full", "fullmana"); return; }
      player.mana = Math.min(player.maxMana, player.mana + it.mana);
      player.manaPotCd = it.cooldown;
      useOne(slot);
      floatText(player.x + 6, player.y - 4, "+" + it.mana, "#7ab0ff");
      return;
    }
    if (player.potionCd > 0) { toast("Potion cooldown: " + Math.ceil(player.potionCd) + "s", "potcd"); return; }
    if (player.hp >= player.maxHp) { toast("Already at full health", "fullhp"); return; }
    player.hp = Math.min(player.maxHp, player.hp + it.heal);
    player.potionCd = it.cooldown;
    useOne(slot);
    floatText(player.x + 6, player.y - 4, "+" + it.heal, "#6aff7a");
  }
  function quickHeal() {
    const slot = inv.findIndex((s) => s && ITEMS[s.id].kind === "potion" && ITEMS[s.id].heal);
    if (slot < 0) toast("No healing potions", "nopot"); else drinkPotion(slot);
  }
  function quickMana() {
    const slot = inv.findIndex((s) => s && ITEMS[s.id].kind === "potion" && ITEMS[s.id].mana);
    if (slot < 0) toast("No mana potions", "nomanapot"); else drinkPotion(slot);
  }

  // ---------------------------------------------------------------- projectiles
  // grav: gravity · stick: sticks in blocks · pierce: extra mobs it can pass through
  // blast: fiery explosion radius (tiles, no block damage) · returns: boomerang
  const PROJ = {
    knife:       { grav: 260, stick: 1, life: 4, size: 10, img: "knife", rot: "vel" },
    arrow:       { grav: 300, stick: 1, life: 5, size: 12, img: "woodArrow", rot: "vel" },
    fireArrow:   { grav: 300, stick: 1, life: 5, size: 12, img: "flamingArrow", rot: "vel", light: 0.75, fire: 1, trail: "#ff8a1e" },
    spark:       { grav: 0, life: 0.55, size: 4, color: "#ffd04a", core: "#fff6c0", light: 0.6, trail: "#ff8a1e" },
    mythrilBolt: { grav: 0, life: 1.0, size: 5, color: "#3fd0b0", core: "#e0fff8", light: 0.8, pierce: 3, trail: "#b6fff0" },
    miniEye:     { grav: 0, life: 1.6, size: 6, color: "#ff5a6a", core: "#fff0f0", light: 0.5, home: 1, trail: "#ff9aa8" },
    ancientBeam: { grav: 0, life: 0.3276923076923077, size: 6, color: "#5affd8", core: "#eafff8", light: 0.8, pierce: 2, trail: "#a8fff0" },
    infernoBolt: { grav: 0, life: 0.9, size: 6, color: "#ff7a1e", core: "#fff6c0", light: 1.0, blast: 2.6, fire: 1, trail: "#ff4a1e" },
    boomerang:   { grav: 0, life: 6, size: 14, rot: "spin", returns: 1, pierce: 99 },
    // v1.22 gem staffs and the spore bomb (bursts into a cloud that hurts everything in it, breaks no blocks)
    amethystBolt:{ grav: 0, life: 0.7, size: 5, color: "#b46aff", core: "#ead2ff", light: 0.6, trail: "#d8a8ff" },
    sapphireBolt:{ grav: 0, life: 0.75, size: 5, color: "#3a7aff", core: "#d8e8ff", light: 0.6, trail: "#8ab8ff" },
    emeraldBolt: { grav: 0, life: 0.8, size: 5, color: "#2ad870", core: "#d8ffe8", light: 0.6, trail: "#8af0b0", pierce: 1 },
    rubyBolt:    { grav: 0, life: 0.85, size: 6, color: "#ff3a4a", core: "#ffe0e2", light: 0.7, trail: "#ff8a94", pierce: 1 },
    diamondBolt: { grav: 0, life: 0.9, size: 6, color: "#c8f4ff", core: "#ffffff", light: 0.8, trail: "#e8fcff", pierce: 2 },
    sporeBomb:   { grav: 600, life: 4, size: 10, img: "sporeBomb", rot: "spin", blast: 2.4, cloud: 1 },
    // v1.23 sky update: mage spells (stars fall through blocks) and minion shots
    fallingStar: { grav: 0, life: 1.4, size: 8, color: "#ffe46a", core: "#ffffff", light: 1.0, pierce: 2, trail: "#fff1a6", ghost: 1 },
    stormBolt:   { grav: 0, life: 0.6, size: 5, color: "#8ad0ff", core: "#ffffff", light: 0.8, pierce: 4, trail: "#d8f0ff" },
    boneBolt:    { grav: 0, life: 0.9, size: 5, color: "#f4eedc", core: "#ffffff", light: 0.3, pierce: 1, trail: "#d8d0b8" },
    impFire:     { grav: 0, life: 0.9, size: 6, color: "#ff7a1e", core: "#fff6c0", light: 0.7, fire: 1, trail: "#ff4a1e" }
  };
  const SPELL_SPEED = { spark: 420, mythrilBolt: 520, infernoBolt: 380, miniEye: 300,
                        amethystBolt: 430, sapphireBolt: 450, emeraldBolt: 470, rubyBolt: 490, diamondBolt: 520,
                        fallingStar: 640, stormBolt: 660 };
  // class stats from the armor set and accessories (v1.23)
  const magicMult = () => dmgMult() * ((setBonus() || {}).magic || 1);
  const manaCost = (it) => Math.max(1, Math.round(it.mana * ((setBonus() || {}).manaCost || 1)));
  const minionSlots = () => 1 + ((setBonus() || {}).minions || 0) + (hasEffect("minion") ? 1 : 0) + (hasEffect("spool") ? 2 : 0);
  const summonMult = () => ((setBonus() || {}).summon || 1) * (hasEffect("minion") ? 1.1 : 1) * (hasEffect("spool") ? 1.15 : 1);
  const maxManaNow = () => 100 + ((setBonus() || {}).mana || 0) + (hasEffect("mana") ? 40 : 0);
  // a projectile of mine fired from any point (minions)
  function fireFrom(kind, x, y, aim, speed, dmg) {
    const p = { k: kind, x, y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, dmg, icon: "" };
    spawnProj(p, true);
    if (net) net.sendProj({ k: p.k, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), i: "", r: 0 });
  }

  function fireProjectile(kind, aim, speed, dmg, icon, extra) {
    const s = shoulder(player);
    const p = Object.assign({ k: kind, x: s.x + Math.cos(aim) * 6, y: s.y + Math.sin(aim) * 6, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, dmg, icon }, extra || {});
    spawnProj(p, true);
    if (net) net.sendProj({ k: p.k, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), i: icon || "", r: p.range || 0 });
  }
  function shootBow(it) {
    const slot = inv.findIndex((s) => s && ITEMS[s.id].kind === "ammo");
    if (slot < 0) { toast("No arrows! Craft some at a workbench.", "noarrow"); useCd = 0.4; return; }
    const ammo = ITEMS[inv[slot].id];
    const kind = it.fire ? "fireArrow" : ammo.proj;
    const aim = aimAngle();
    fireProjectile(kind, aim, it.vel, Math.round((it.dmg + ammo.dmg) * dmgMult()), kind === "fireArrow" ? "flamingArrow" : ammo.icon);
    useOne(slot);
    pose("bow", it, aim, it.speed * 0.8);
    useCd = it.speed;
  }
  function castStaff(it) {
    const cost = manaCost(it);
    if (player.mana < cost) { toast("Not enough mana (N drinks a mana potion)", "nomana"); useCd = 0.3; return; }
    player.mana -= cost; player.manaCd = 1.2;
    const aim = aimAngle();
    if (it.star) {
      // Starfall: a star drops from high above, aimed at the cursor (it falls through blocks)
      const mw = mouseWorld(), sx = mw.x + (Math.random() - 0.5) * 140 - player.facing * 60, sy = mw.y - 300;
      const a = Math.atan2(mw.y - sy, mw.x - sx), sp = SPELL_SPEED.fallingStar;
      fireFrom("fallingStar", sx, sy, a, sp, Math.round(it.dmg * magicMult()));
      pose("staff", it, aim, Math.min(0.3, it.speed));
      useCd = it.speed;
      return;
    }
    fireProjectile(it.proj, aim, SPELL_SPEED[it.proj], Math.round(it.dmg * magicMult()), "");
    pose("staff", it, aim, Math.min(0.3, it.speed));
    useCd = it.speed;
  }
  function throwBoomerang(it) {
    if (projectiles.some((p) => p.mine && p.k === "boomerang")) return;
    const aim = aimAngle();
    fireProjectile("boomerang", aim, it.vel, Math.round(it.dmg * dmgMult()), it.icon, { range: it.range, fire: !!it.fire });
    pose("throw", it, aim, 0.2);
    useCd = 0.25;
  }
  function throwItem(slot) {
    const it = ITEMS[inv[slot].id];
    const s = shoulder(player), a = aimAngle();
    const speed = { knife: 480, bomb: 320, glowstick: 360, sporeBomb: 330 }[it.proj];
    const p = { k: it.proj, x: s.x, y: s.y, vx: Math.cos(a) * speed + player.vx * 0.3, vy: Math.sin(a) * speed, dmg: Math.round((it.dmg || 11) * dmgMult()), icon: it.icon };
    spawnProj(p, true);
    player.facing = Math.cos(a) >= 0 ? 1 : -1;
    player.swing = { kind: "throw", aim: a, facing: player.facing, t: 0, dur: 0.18, hit: true, icon: it.icon };
    useOne(slot);
    useCd = it.cooldown;
    if (net) net.sendProj({ k: p.k, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), i: it.icon });
  }
  function spawnProj(p, mine) {
    const d = PROJ[p.k] || {};
    projectiles.push(Object.assign({
      t: 0, mine, fuse: 2.0, life: p.k === "glowstick" ? 60 : (d.life || 4), stuck: false,
      hits: new Map(), pierce: d.pierce || 0, back: false, speed: Math.hypot(p.vx, p.vy), range: 0.45, owner: 0, dmg: 0
    }, p));
  }
  const solidAt = (x, y) => isSolid(Math.floor(x / TS), Math.floor(y / TS));

  // a projectile of mine touches mobs / PvP players
  function projHits(p, d) {
    const r = Math.max(3, (d.size || 8) / 3);
    for (const m of [...mobs.all()]) {
      if (p.hits.has(m.id) && time - p.hits.get(m.id) < 0.35) continue;
      if (!Mobs.boxes(m).some(([x, y, w, h]) => overlap(p.x - r, p.y - r, r * 2, r * 2, x, y, w, h))) continue;
      if (d.blast) { blast(p); p.life = 0; return; }
      hitMob(m, p.dmg, Math.sign(p.vx || 1) * 110, -80);
      p.hits.set(m.id, time);
      if (d.returns) p.back = true;
      if (--p.pierce < 0) { p.life = 0; return; }
    }
    if (!net) return;
    for (const [actor, rp] of remotes) {
      const key = "p" + actor;
      if (!pvpAllowed(rp) || (p.hits.has(key) && time - p.hits.get(key) < 0.5)) continue;
      if (!overlap(p.x - r, p.y - r, r * 2, r * 2, rp.x, rp.y, 12, 28)) continue;
      if (d.blast) { blast(p); p.life = 0; return; }
      net.sendDamage({ t: actor, dmg: p.dmg, kx: Math.sign(p.vx || 1) * 160, ky: -120, by: player.name, b: d.fire ? 1 : 0 });
      rp.hurt = 0.25; p.hits.set(key, time);
      if (d.returns) p.back = true;
      if (--p.pierce < 0) { p.life = 0; return; }
    }
  }

  function updateBoomerang(p, dt) {
    const owner = p.mine ? player : remotes.get(p.owner);
    if (!p.back && (p.t > p.range || solidAt(p.x + p.vx * dt, p.y + p.vy * dt))) p.back = true;
    if (p.back) {
      if (!owner || owner.dead) { p.life = 0; return; }
      const dx = owner.x + 6 - p.x, dy = owner.y + 14 - p.y, d = Math.hypot(dx, dy);
      if (d < 14) { p.life = 0; return; }
      const sp = p.speed * 1.15;
      p.vx = dx / d * sp; p.vy = dy / d * sp;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.mine) projHits(p, PROJ.boomerang);
    if (p.t > 6) p.life = 0;
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.t += dt;
      if (p.k === "bomb" || p.k === "glowstick") {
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
      } else if (p.k === "boomerang") {
        updateBoomerang(p, dt);
        if (p.fire && Math.random() < 0.6) particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 30, vy: -30, life: 0.3, color: "#ff8a1e", noGrav: true });
      } else {
        const d = PROJ[p.k] || PROJ.knife;
        if (d.home && mobs) {                                   // homing: turn toward the nearest enemy
          let best = null, bd = 14 * TS;
          for (const m of mobs.all()) {
            const t = Mobs.TYPES[m.type];
            if (t.projectile || t.passive) continue;
            const dd = Math.hypot(m.x + m.w / 2 - p.x, m.y + m.h / 2 - p.y);
            if (dd < bd) { bd = dd; best = m; }
          }
          if (best) {
            const cur = Math.atan2(p.vy, p.vx), wantA = Math.atan2(best.y + best.h / 2 - p.y, best.x + best.w / 2 - p.x);
            const diff = ((wantA - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI, sp = Math.hypot(p.vx, p.vy);
            const na = cur + clamp(diff, -5 * dt, 5 * dt);
            p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
          }
        }
        if (!p.stuck) {
          p.vy += (d.grav || 0) * dt;
          const steps = Math.ceil(Math.hypot(p.vx, p.vy) * dt / 4) || 1;
          for (let s = 0; s < steps; s++) {
            p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
            if (!d.ghost && solidAt(p.x, p.y)) {
              if (d.blast) { blast(p); p.life = 0; }
              else if (d.stick) { p.stuck = true; p.life = Math.min(p.life, 1.5); }
              else { p.life = 0; for (let k = 0; k < 5; k++) particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, life: 0.3, color: d.color || "#ccc", noGrav: true }); }
              break;
            }
          }
          if (d.trail && Math.random() < 0.7) particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.25, color: d.trail, noGrav: true });
          if (p.mine && p.life > 0) projHits(p, d);
        }
        p.life -= dt;
      }
      if (p.life <= 0 || p.y > world.H * TS) projectiles.splice(i, 1);
    }
  }

  // Inferno bolt: a burst of fire that hurts what's around it (doesn't break blocks)
  function blast(p) {
    const R = PROJ[p.k].blast, cloud = PROJ[p.k].cloud;
    if (Math.hypot(p.x - player.x, p.y - player.y) < 30 * TS) addShake(cloud ? 1 : 2.5, 0.2);
    for (let i = 0; i < (cloud ? 44 : 30); i++) {
      const a = Math.random() * Math.PI * 2, sp = cloud ? 20 + Math.random() * 70 : 40 + Math.random() * 160;
      particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: cloud ? 0.9 : 0.5,
                       color: cloud ? (i % 2 ? "#8ad85a" : "#d8ffb0") : (i % 2 ? "#ff7a1e" : "#ffd04a"), noGrav: true });
    }
    if (!cloud) lights.push({ x: p.x / TS, y: p.y / TS, s: 1.2, t: 0.3 });
    if (!p.mine) return;
    for (const m of [...mobs.all()]) {
      if (Math.hypot(m.x + m.w / 2 - p.x, m.y + m.h / 2 - p.y) < (R + 0.8) * TS) hitMob(m, p.dmg, Math.sign(m.x + m.w / 2 - p.x) * 160, -160);
    }
    if (net) for (const [actor, r] of remotes) {
      if (pvpAllowed(r) && Math.hypot(r.x + 6 - p.x, r.y + 14 - p.y) < (R + 0.8) * TS) net.sendDamage({ t: actor, dmg: p.dmg, kx: Math.sign(r.x + 6 - p.x) * 220, ky: -220, by: player.name, b: 1 });
    }
  }

  function explode(p) {
    const R = 3.2;
    if (Math.hypot(p.x - player.x, p.y - player.y) < 30 * TS) addShake(4.5, 0.3);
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
      const d = def(getTile(x, y));
      if (d.chest || d.storage || d.pedestal || d.unbreakable || (d.minTier || 0) >= 3) continue;  // bombs can't crack obsidian/hellstone/mythril or chests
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

  // ---------------------------------------------------------------- grappling hook (F)
  // States: fly (travels toward the aim, checking every tile it passes) -> latched (stuck to a
  // solid block; movePlayer reels you in and gravity is off) or back (missed: returns to you).
  // Space or F lets go. Its position is sent in STATE (hk) so others see the chain.
  const hookItem = () => {                    // your best hook (gem hooks reach further) wherever it is in your inventory
    let best = null;
    for (const s of inv) { const it = s && ITEMS[s.id]; if (it && it.kind === "hook" && (!best || it.range > best.range)) best = it; }
    return best;
  };
  function fireHook() {
    if (player.dead || !world || player.cart) return;
    if (player.hook) { player.hook = null; return; }
    const it = hookItem();
    if (!it) { toast("No Grappling Hook. Look for one in chests!", "nohook"); return; }
    const s = shoulder(player), a = aimAngle();
    player.hook = { x: s.x, y: s.y, vx: Math.cos(a) * it.vel, vy: Math.sin(a) * it.vel, state: "fly", range: it.range, pull: it.pull, tx: 0, ty: 0, gem: it.gem || "" };
  }
  function updateHook(dt) {
    const h = player.hook;
    if (!h) return;
    if (player.dead || !hookItem()) { player.hook = null; return; }
    const s = shoulder(player);
    if (h.state === "fly") {
      const steps = Math.max(1, Math.ceil(Math.hypot(h.vx, h.vy) * dt / 4));      // 4 px steps: never skips a tile
      for (let i = 0; i < steps; i++) {
        const sx = h.vx * dt / steps, sy = h.vy * dt / steps;
        h.x += sx; h.y += sy;
        const tx = Math.floor(h.x / TS), ty = Math.floor(h.y / TS);
        if (isSolid(tx, ty)) { h.x -= sx; h.y -= sy; h.state = "latched"; h.tx = tx; h.ty = ty; burst(tx, ty, "#c8ccd4", 3); break; }
        if (Math.hypot(h.x - s.x, h.y - s.y) > h.range || !inb(tx, ty)) { h.state = "back"; break; }
      }
    } else if (h.state === "back") {
      const dx = s.x - h.x, dy = s.y - h.y, d = Math.hypot(dx, dy);
      if (d < 16) { player.hook = null; return; }
      const sp = Math.min(d, 1400 * dt);
      h.x += dx / d * sp; h.y += dy / d * sp;
    } else if (!isSolid(h.tx, h.ty)) player.hook = null;                         // the block was mined away
  }
  // chain links from (x0, y0) to the hook head at (x1, y1)
  function drawHook(x0, y0, x1, y1, gem) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    if (d < 1) return;
    for (let k = 0; k < d; k += 4) {
      ctx.fillStyle = (k / 4) % 2 ? "#5a606b" : "#a8aeb8";
      ctx.fillRect(Math.round(x0 + dx * k / d - 1), Math.round(y0 + dy * k / d - 1), 2, 2);
    }
    ctx.save(); ctx.translate(Math.round(x1), Math.round(y1)); ctx.rotate(Math.atan2(dy, dx));
    ctx.drawImage(images.hookHead, -6, -4);
    if (gem) { ctx.fillStyle = gem; ctx.fillRect(-2, -1, 3, 3); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- physics
  // rope or chain behind the player's middle? returns its column or -1
  function climbAtPlayer() {
    const tx = Math.floor((player.x + player.w / 2) / TS);
    const y0 = Math.floor(player.y / TS), y1 = Math.floor((player.y + player.h - 1) / TS);
    for (let y = y0; y <= y1; y++) {
      const t = getTile(tx, y);
      if (climbable(t)) return tx;
      if (t === T.PLATFORM && (climbable(getTile(tx, y - 1)) || climbable(getTile(tx, y + 1)))) return tx;   // tied through a platform
    }
    return -1;
  }
  // is any part of this rect inside lava? (a tile with level L is filled from the bottom)
  function liquidInRect(x, y, w, h, at) {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.001) / TS);
    const y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.001) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const l = at(tx, ty);
      if (l && y + h > (ty + 1) * TS - l * 2 + 1) return true;
    }
    return false;
  }
  const lavaAtRect = (x, y, w, h) => liquidInRect(x, y, w, h, lavaAt);
  const waterAtRect = (x, y, w, h) => liquidInRect(x, y, w, h, waterAt);
  function platformBetween(oldBottom, newBottom) {
    const row = Math.floor((newBottom - 0.001) / TS);
    if (row * TS < oldBottom - 0.01 || row * TS >= newBottom) return false;
    const x0 = Math.floor(player.x / TS), x1 = Math.floor((player.x + player.w - 0.001) / TS);
    for (let x = x0; x <= x1; x++) if (def(getTile(x, row)).platform) return true;
    return false;
  }
  function standingOnPlatform() {
    const b = player.y + player.h;
    if (Math.abs(b - Math.round(b / TS) * TS) > 0.6) return false;
    const row = Math.round(b / TS);
    const x0 = Math.floor(player.x / TS), x1 = Math.floor((player.x + player.w - 0.001) / TS);
    for (let x = x0; x <= x1; x++) if (def(getTile(x, row)).platform) return true;
    return false;
  }

  function iceUnderPlayer() {
    const row = Math.floor((player.y + player.h + 1) / TS);
    const x0 = Math.floor(player.x / TS), x1 = Math.floor((player.x + player.w - 0.001) / TS);
    for (let x = x0; x <= x1; x++) if (def(getTile(x, row)).slippery) return true;
    return false;
  }
  const CARPET_TIME = 6, CARPET_RISE = 170;
  function movePlayer(dt) {
    const typing = UI.isSettingsOpen() && document.activeElement && document.activeElement.tagName === "INPUT";
    const k = typing ? {} : keys;
    const arrows = !(mapui && mapui.isOpen());          // arrow keys pan the big map while it's open
    const left = k.KeyA || mobileInput.left || (arrows && k.ArrowLeft);
    const right = k.KeyD || mobileInput.right || (arrows && k.ArrowRight);
    const keyboardUp = k.KeyW || (arrows && k.ArrowUp);
    const up = keyboardUp || mobileInput.up, down = k.KeyS || mobileInput.down || (arrows && k.ArrowDown);
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    const climbCol = climbAtPlayer(), onRope = climbCol >= 0;
    if (onRope && (up || down)) player.climbing = true;
    if (!onRope) player.climbing = false;
    player.inLava = lavaAtRect(player.x, player.y, player.w, player.h);
    const lava = player.inLava;
    player.inWater = !lava && waterAtRect(player.x + 2, player.y + 12, player.w - 4, 2);          // water up to your waist
    player.headUnder = player.inWater && waterAtRect(player.x + 2, player.y + 2, player.w - 4, 4);
    const swim = player.inWater;
    const jumpEdge = pressed.Space || (!player.climbing && (pressed.KeyW || (arrows && pressed.ArrowUp)));
    const jumpHeld = k.Space || mobileInput.jump || (!player.climbing && keyboardUp);
    if (player.cart && rideCart(dt, { dir, jump: pressed.Space || (mobileInput.jump && !player.cartJumpHeld), down: !!(k.KeyS || mobileInput.down) })) {
      player.cartJumpHeld = !!mobileInput.jump; player.inWater = player.inLava = player.headUnder = false;
      return;
    }

    const speed = 125 * speedMult() * (lava ? 0.5 : (swim ? 0.7 : 1));
    const onIce = player.onGround && iceUnderPlayer();
    const accel = (player.onGround || player.climbing ? 1300 : 750) * (onIce ? 0.3 : 1);
    if (dir !== 0) {
      player.vx += clamp(dir * speed - player.vx, -accel * dt, accel * dt);
      if (!player.swing) player.facing = dir;
    } else {
      const fr = (player.onGround || player.climbing ? 1600 : 300) * (onIce ? 0.1 : 1);
      player.vx -= clamp(player.vx, -fr * dt, fr * dt);
    }

    const hooked = player.hook && player.hook.state === "latched";
    if (hooked) {
      // reel in toward the hook (no gravity); hang still once there. Space jumps off.
      const h = player.hook, cx = player.x + player.w / 2, cy = player.y + 8;
      const dx = h.x - cx, dy = h.y - cy, d = Math.hypot(dx, dy);
      if (d > 10) { const sp = Math.min(h.pull, d * 14); player.vx = dx / d * sp; player.vy = dy / d * sp; }
      else { player.vx *= 0.5; player.vy = 0; }
      player.climbing = false;
      if (pressed.Space) { player.hook = null; player.vy = -340; player.canDouble = true; }
    } else if (player.climbing) {
      player.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * 110;
      player.vx *= 0.8;
      // slide onto the rope/chain so climbing looks smooth
      if (!dir) player.x += ((climbCol * TS + (TS - player.w) / 2) - player.x) * Math.min(1, dt * 12);
      if (pressed.Space) { player.climbing = false; player.vy = -330; if (dir) player.vx = dir * speed; }
    } else if (swim) {
      // water: float down slowly, hold jump to swim up; jump out when your head is above the surface
      if (jumpEdge && !player.headUnder) player.vy = -340;
      else if (jumpHeld) player.vy = Math.max(player.vy - 1500 * dt, -175);
      player.vy = Math.min(player.vy + 480 * dt, 115);
      player.canDouble = true;
    } else if (lava) {
      // thick lava: slow sinking, hold jump to swim up
      if (jumpHeld) player.vy = Math.max(player.vy - 1600 * dt, -190);
      player.vy = Math.min(player.vy + 450 * dt, 110);
    } else {
      // Flying Carpet: hold jump in mid-air (once your jump is spent) to rise on the carpet; 6 s, refills on the ground
      const carpet = hasEffect("carpet");
      if (!carpet || player.onGround) { player.carpetFuel = CARPET_TIME; player.carpetOn = false; }
      if (carpet && !player.onGround && jumpHeld && player.carpetFuel > 0 && (player.carpetOn || player.vy > -60) && !(jumpEdge && player.canDouble && hasEffect("doubleJump"))) {
        player.carpetOn = true;
        player.carpetFuel -= dt;
        player.vy += (-CARPET_RISE - player.vy) * Math.min(1, dt * 6);
        player.fallY = player.y;
        if (Math.random() < dt * 30) particles.push({ x: player.x + 6 + (Math.random() - 0.5) * 22, y: player.y + 31, vx: (Math.random() - 0.5) * 30, vy: 30, life: 0.4, color: Math.random() < 0.5 ? "#ffd04a" : "#c8303a", noGrav: true });
      } else player.carpetOn = false;
      // out of flight time: keep holding jump to glide down gently (no fall damage while gliding)
      player.carpetGlide = carpet && !player.carpetOn && !player.onGround && jumpHeld && player.carpetFuel <= 0 && player.vy > 0;
      if (player.carpetGlide) { player.vy = Math.min(player.vy, 85); player.fallY = player.y; }
      if (player.carpetOn) {
        if (dir) player.vx += clamp(dir * speed * 1.25 - player.vx, -900 * dt, 900 * dt);
      } else if (jumpHeld && player.onGround) { player.vy = hasEffect("jump") ? -450 : -370; player.onGround = false; }
      else if (jumpEdge && !player.onGround && player.canDouble && hasEffect("doubleJump")) {
        player.vy = -340; player.canDouble = false; player.fallY = player.y;   // a double jump restarts the fall
        for (let i = 0; i < 10; i++) particles.push({ x: player.x + 6, y: player.y + 28, vx: (Math.random() - 0.5) * 120, vy: Math.random() * 40, life: 0.5, color: "#eaf4ff", sourcePlayer: player });
      }
      if (!jumpHeld && player.vy < -160) player.vy = -160;
      if (!player.carpetOn) player.vy = Math.min(player.vy + 1400 * dt, player.carpetGlide ? 85 : 700);
    }

    // cobwebs: everything moves at a crawl
    const webbed = inWeb();
    if (webbed) { player.vy = Math.min(player.vy, 80); player.canDouble = false; }
    const webK = webbed ? 0.3 : 1;
    // horizontal, 1px steps, auto step-up onto 1-tile ledges
    let dx = player.vx * dt * webK;
    // the Abyssal Maw's suction: you drift toward the wall unless you're hanging on with a grappling hook
    if (suction && !hooked) dx -= suction * 80 * dt;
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
    let dy = player.vy * dt * webK;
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
    if (player.onGround || player.climbing || hooked) player.canDouble = true;
    // fall damage: measured from the highest point of the fall. Ropes, the hook, water, lava and cobwebs reset it.
    if (player.fallY === undefined || player.climbing || hooked || player.inWater || lava || webbed) player.fallY = player.y;
    else if (!player.onGround) player.fallY = Math.min(player.fallY, player.y);
    else {
      const under = getTile(Math.floor((player.x + player.w / 2) / TS), Math.floor((player.y + player.h + 2) / TS));
      const tiles = def(under).soft ? 0 : (player.y - player.fallY) / TS;
      const safe = FALL_SAFE + (hasEffect("jump") ? 8 : 0) + (hasEffect("doubleJump") ? 3 : 0);
      const s = world.sanctum, intoArena = s && player.x > s.x0 * TS && player.x < (s.x1 + 1) * TS && player.y > s.top * TS && player.y < (s.floor + 1) * TS;
      if (tiles > safe && !player.dead && !intoArena) { player.iframes = 0; applyDamage(Math.round((tiles - safe) * FALL_DMG + 5), 0, -60, "a long fall"); }
      player.fallY = player.y;
    }
  }

  // ---------------------------------------------------------------- fog of war
  // You only explore what you can see: lit tiles that open space connects to you (out to ~30 tiles).
  // A torch-lit room behind solid rock stays hidden until you dig or walk to it.
  const SIGHT = 30;
  function revealSight() {
    if (!mapui || player.dead || !world) return;
    const sx = Math.floor((player.x + 6) / TS), sy = Math.floor((player.y + 14) / TS);
    const seen = new Set([sy * world.W + sx]), queue = [sx, sy];
    for (let q = 0; q < queue.length; q += 2) {
      const x = queue[q], y = queue[q + 1];
      if (Lighting.lightAt(lightRes, x, y) > 0.08) { mapui.see(x, y); mapui.see(x - 1, y); mapui.see(x + 1, y); mapui.see(x, y - 1); mapui.see(x, y + 1); }
      if (def(getTile(x, y)).opaque && !(x === sx && y === sy)) continue;     // sight stops at solid blocks
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!inb(nx, ny) || (nx - sx) ** 2 + (ny - sy) ** 2 > SIGHT * SIGHT) continue;
        const k = ny * world.W + nx;
        if (seen.has(k)) continue;
        seen.add(k); queue.push(nx, ny);
      }
    }
  }
  // underground places you haven't explored are pitch black in the world too (not just on the map)
  const fogC = document.createElement("canvas"), fogG = fogC.getContext("2d");
  function drawWorldFog(vx0, vy0, vx1, vy1) {
    if (!mapui || settings.mapReveal) return;
    const x0 = Math.max(0, vx0 - 2), y0 = Math.max(0, vy0 - 2), x1 = Math.min(world.W - 1, vx1 + 2), y1 = Math.min(world.H - 1, vy1 + 2);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w <= 0 || h <= 0) return;
    if (fogC.width !== w || fogC.height !== h) { fogC.width = w; fogC.height = h; }
    const img = fogG.createImageData(w, h), d = img.data;
    let any = false;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (y <= world.surface[x] + 3 || mapui.isExplored(x, y)) continue;
      const i = ((y - y0) * w + (x - x0)) * 4;
      d[i] = 4; d[i + 1] = 5; d[i + 2] = 10; d[i + 3] = 255; any = true;
    }
    if (!any) return;
    fogG.putImageData(img, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fogC, x0 * TS, y0 * TS, w * TS, h * TS);
    ctx.restore();
  }

  let suction = 0;                          // direction the Abyssal Maw is pulling you (set every frame)
  // ---------------------------------------------------------------- traps: spikes, cobwebs, crumbling floors
  const crumbleT = new Map();             // tile index -> seconds you've been standing on a cracked brick
  function anyTileIn(x, y, w, h, test) {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.001) / TS), y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.001) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (test(def(getTile(tx, ty)))) return true;
    return false;
  }
  const inWeb = () => anyTileIn(player.x, player.y, player.w, player.h, (d) => d.web);
  function updateTraps(dt) {
    if (player.dead) return;
    if (anyTileIn(player.x + 1, player.y + player.h - 9, player.w - 2, 9, (d) => d.spikes)) applyDamage(14, -player.facing * 60, -300, "spikes");
    if (player.onGround) {
      // cracked bricks give way a moment after you stand on them (everyone sees it: a normal tile edit)
      const row = Math.floor((player.y + player.h + 1) / TS);
      for (let tx = Math.floor((player.x + 1) / TS); tx <= Math.floor((player.x + player.w - 1) / TS); tx++) {
        if (!def(getTile(tx, row)).crumble) continue;
        const i = row * world.W + tx, t = (crumbleT.get(i) || 0) + dt;
        crumbleT.set(i, t);
        if (Math.random() < dt * 25) particles.push({ x: tx * TS + Math.random() * TS, y: row * TS, vx: (Math.random() - 0.5) * 30, vy: 20, life: 0.5, color: "#8a8a92" });
        if (t > 0.45) {
          crumbleT.delete(i);
          setTile(tx, row, T.AIR); burst(tx, row, def(T.CRUMBLE).color, 6);
          if (net) net.sendTiles([[tx, row, T.AIR, 0]]);
        }
      }
    } else if (crumbleT.size) crumbleT.clear();
  }

  // ---------------------------------------------------------------- Sword Shrines (the sword in the stone)
  // Every Sword Shrine holds the Ancient Blade (it can't be found anywhere else).
  function pedestalSword() { return "ancientBlade"; }
  // right-click: the host decides (so only one player can ever pull a given sword)
  function pullSword(x, y) {
    if (!net || !net.connected() || net.isMaster()) shrinePull(x, y, myActor());
    else net.sendShrinePull({ x, y });
  }
  function shrinePull(x, y, actor) {              // authority only
    if (getTile(x, y) !== T.SWORD_PEDESTAL) return;
    setTile(x, y, T.PEDESTAL);
    const g = { a: actor, i: pedestalSword(), x, y };
    if (net && net.connected()) { net.sendTiles([[x, y, T.PEDESTAL, 0]]); net.sendShrineGive(g); }
    onShrineGive(g);
    if (mobs && mobs.summonColossus((x + 0.5) * TS, (y - 9) * TS)) announceBoss("boneColossus");
  }
  function onShrineGive(g) {
    if (!ITEMS[g.i]) return;
    const me = g.a === myActor();
    if (me) give(g.i, 1);
    toast((me ? "You pull" : ((remotes.get(g.a) || {}).name || "Someone") + " pulls") + " the " + ITEMS[g.i].name + " from the stone... the ground trembles. The Bone Colossus rises!");
    lights.push({ x: g.x + 0.5, y: g.y, s: 2.2, t: 1.2 });
    for (let i = 0; i < 24; i++) particles.push({ x: (g.x + 0.5) * TS, y: g.y * TS + 4, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 200, life: 0.9, color: i % 2 ? "#eef4ff" : "#ffd04a" });
  }
  // Off-screen teammates: an arrow at the screen edge in their colour, with their name and distance (tiles)
  function drawTeammateWaypoints(z) {
    if (!world) return;
    const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, pad = 30;
    const me = player.dead ? null : playerCenter();
    // keep markers off the HUD: the hotbar (top left), the minimap/stats panel (top right) and the help line (bottom)
    const cr = canvas.getBoundingClientRect(), sxk = W / (cr.width || W), syk = H / (cr.height || H);
    const block = [];
    for (const id of ["topRight", "hotbar"]) {
      const el = document.getElementById(id);
      if (!el) continue;                                                 // (fixed elements have no offsetParent)
      const b = el.getBoundingClientRect();
      if (b.width && b.height) block.push([(b.left - cr.left) * sxk - 8, (b.top - cr.top) * syk - 8, (b.right - cr.left) * sxk + 8, (b.bottom - cr.top) * syk + 8]);
    }
    const bottom = settings.help ? 52 : pad;
    for (const r of remotes.values()) {
      if (r.dead) continue;
      const sx = (r.x + 6 - cam.x) * z, sy = (r.y + 14 - cam.y) * z;
      if (sx > 0 && sx < W && sy > 0 && sy < H) continue;              // on screen: no marker needed
      const dx = sx - cx, dy = sy - cy;
      const k = Math.min((W / 2 - pad) / Math.max(1e-6, Math.abs(dx)), (dy > 0 ? H / 2 - bottom : H / 2 - pad) / Math.max(1e-6, Math.abs(dy)));
      let ex = cx + dx * k, ey = cy + dy * k;
      for (const [x0, y0, x1, y1] of block) {                          // slide out from under a HUD panel
        if (ex > x0 && ex < x1 && ey > y0 && ey < y1) { if (y1 + 20 < H - bottom) ey = y1 + 20; else ex = ex > cx ? x0 - 20 : x1 + 20; }
      }
      const a = Math.atan2(sy - ey, sx - ex);
      const dist = me ? Math.round(Math.hypot(r.x + 6 - me.x, r.y + 14 - me.y) / TS) : null;
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = "#000"; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = r.color || "#fff"; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-3, 0); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      const label = (r.name || "Player") + (dist !== null ? " · " + dist + " tiles" : "");
      ctx.font = "bold 11px monospace";
      const tw = ctx.measureText(label).width;
      const lx = Math.max(4, Math.min(W - tw - 4, ex - tw / 2 - Math.cos(a) * 24)), ly = Math.max(14, Math.min(H - 6, ey - Math.sin(a) * 20 + 4));
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(lx - 3, ly - 10, tw + 6, 14);
      ctx.fillStyle = r.color || "#fff"; ctx.fillRect(lx - 3, ly - 10, 2, 14);
      ctx.fillStyle = "#f2f4ff"; ctx.fillText(label, lx, ly);
    }
  }

  // Boss bar: framed bar with a nameplate, a trailing "recent damage" fill that catches up after a
  // moment, tick marks every 10%, gold phase markers, a numeric readout and the current phase.
  // Works for both bosses (Bone Colossus: hands + skull; Eye King: one body).
  const bossTrail = { v: -1, hold: 0, last: 0, id: 0, t: 0 };
  function bossInfo() {
    let body = null, eye = null, handHp = 0, handMax = 0, hands = 0, wall = null, wallHp = 0, pup = null, strings = 0;
    for (const m of mobs.all()) {
      if (m.type === "abyssWall" && Math.hypot(m.x - player.x, m.y + 160 - player.y) < 120 * TS) wall = m;
      else if (Mobs.TYPES[m.type].wallPart) wallHp += Math.max(0, m.hp);
    }
    if (wall) {
      const max = wall.maxHp > 1 ? wall.maxHp : 1, rising = Math.min(1, (wall.life || 0) / 3), enr = wall.maxHp > 1 && wallHp < 0.3 * max;
      const label = wall.hp <= 0 ? "Defeated!" : rising < 1 || wall.maxHp <= 1 ? "it rises from the abyss..." :
                    enr ? "ENRAGED · beware the suction!" : "strike its eyes and its maw (open = extra damage)";
      return { id: wall.id, title: "THE ABYSSAL WALL", icon: images.infernalEye, hp: wall.maxHp > 1 ? wallHp * rising : 0, max, marks: [0.3 * max], label, hot: enr };
    }
    for (const m of mobs.all()) {
      const near = Math.hypot(m.x - player.x, m.y - player.y) < 70 * TS;
      if (m.type === "boneColossus" && near) body = m;
      else if (m.type === "giantEye" && near) eye = m;
      else if (m.type === "puppeteer" && near) pup = m;
      else if (m.type === "puppetString") strings++;
      else if (m.type === "colossusHand") { hands++; handHp += Math.max(0, m.hp); handMax += m.maxHp; }
    }
    if (pup) {
      const half = pup.maxHp / 2, enr = pup.hp <= half;
      const label = pup.hp <= 0 ? "Defeated!" : pup.st === 5 ? "STUNNED! Strike now: double damage" :
                    (enr ? "Phase 2 · ENRAGED · " : "") + (strings ? "cut its strings (" + strings + " left): strung up it takes 40% damage" : "the strings are cut!");
      return { id: pup.id, title: "THE PUPPETEER", icon: images.puppeteer, hp: Math.max(0, pup.hp) * Math.min(1, (pup.life || 0) / 1.5), max: pup.maxHp, marks: [half], label, hot: enr || pup.st === 5 };
    }
    if (eye) {
      const half = eye.maxHp / 2, enr = eye.hp <= half;
      const label = eye.hp <= 0 ? "Defeated!" : eye.st === 6 ? "It flees into the sky..." : eye.st === 5 ? "It's transforming!" :
                    enr ? "Phase 2 · ENRAGED: dashes and eye-beams!" : "Phase 1 · watch for its charge!";
      return { id: eye.id, title: "EYE KING", icon: images.giantEye, hp: Math.max(0, eye.hp) * Math.min(1, (eye.life || 0) / 1), max: eye.maxHp, marks: [half], label, hot: enr };
    }
    if (!body) return null;
    const handsMax = hands ? Math.max(handMax, 2 * (handMax / hands)) : 2 * body.maxHp / 3;   // hands are 1/3 of the skull each
    const max = handsMax + body.maxHp, rising = Math.min(1, (body.life || 0) / 3);
    const phase = body.hp <= 0 ? 4 : hands ? 1 : (body.hp > body.maxHp / 2 ? 2 : 3);
    const label = rising < 1 ? "it rises..." : ["", "Phase 1 · smash its hands!", "Phase 2 · the skull is exposed!", "Phase 3 · ENRAGED!", "Defeated!"][phase];
    return { id: body.id, title: "BONE COLOSSUS", icon: images.colossusSkull, hp: (handHp + Math.max(0, body.hp)) * rising, max, marks: [body.maxHp, body.maxHp / 2], label, hot: phase === 3 };
  }
  function drawBossBar() {
    if (!mobs || player.dead) return;
    const b = bossInfo();
    if (!b) { bossTrail.v = -1; return; }
    const hp = b.hp, max = b.max;
    if (bossTrail.id !== b.id || bossTrail.v < 0) { bossTrail.id = b.id; bossTrail.v = hp; bossTrail.last = hp; }
    const bdt = Math.min(0.1, Math.max(0, time - bossTrail.t)); bossTrail.t = time;
    if (hp < bossTrail.last - 0.5) bossTrail.hold = 0.45;              // just took damage: hold the trail for a moment
    bossTrail.last = hp;
    if (bossTrail.hold > 0) bossTrail.hold -= bdt; else bossTrail.v += (hp - bossTrail.v) * Math.min(1, bdt * 4);
    if (bossTrail.v < hp) bossTrail.v = hp;
    const W = Math.min(560, canvas.width - 80), H = 14, x = Math.round((canvas.width - W) / 2), y = canvas.height - 104;
    const fx = (v) => Math.round(W * Math.max(0, Math.min(1, v / max)));
    // nameplate
    const pw = 220, px = Math.round(canvas.width / 2 - pw / 2), py = y - 30;
    ctx.fillStyle = "#0b0810"; ctx.fillRect(px - 2, py - 2, pw + 4, 22);
    ctx.fillStyle = "#8a6a2a"; ctx.fillRect(px, py, pw, 18);
    ctx.fillStyle = "#1c1218"; ctx.fillRect(px + 2, py + 2, pw - 4, 14);
    if (b.icon) { ctx.imageSmoothingEnabled = false; ctx.drawImage(b.icon, px + 6, py + 1, 19, 16); ctx.drawImage(b.icon, px + pw - 25, py + 1, 19, 16); }
    ctx.font = "bold 12px monospace"; ctx.textAlign = "center";
    ctx.fillStyle = "#000"; ctx.fillText(b.title, canvas.width / 2 + 1, py + 14);
    ctx.fillStyle = "#f0d080"; ctx.fillText(b.title, canvas.width / 2, py + 13);
    // frame
    ctx.fillStyle = "#0b0810"; ctx.fillRect(x - 6, y - 6, W + 12, H + 12);
    ctx.fillStyle = "#8a6a2a"; ctx.fillRect(x - 4, y - 4, W + 8, H + 8);
    ctx.fillStyle = "#c8a050"; ctx.fillRect(x - 4, y - 4, W + 8, 1);
    ctx.fillStyle = "#2a0a0e"; ctx.fillRect(x, y, W, H);
    // trailing damage, then current health
    ctx.fillStyle = "#ffe9a0"; ctx.fillRect(x, y, fx(bossTrail.v), H);
    const g = ctx.createLinearGradient(0, y, 0, y + H);
    g.addColorStop(0, b.hot ? "#ff8a4a" : "#ff5a4a"); g.addColorStop(0.5, b.hot ? "#e8401a" : "#c8202a"); g.addColorStop(1, "#6a0a12");
    ctx.fillStyle = g; ctx.fillRect(x, y, fx(hp), H);
    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(x, y + 1, fx(hp), 2);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    for (let k = 1; k < 10; k++) ctx.fillRect(x + Math.round(W * k / 10), y, 1, H);
    for (const v of b.marks) {
      const mx = x + fx(v);
      ctx.fillStyle = "#0b0810"; ctx.fillRect(mx - 2, y - 6, 4, H + 12);
      ctx.fillStyle = "#f0d080"; ctx.fillRect(mx - 1, y - 5, 2, H + 10);
    }
    ctx.font = "bold 11px monospace";
    const txt = Math.ceil(hp) + " / " + Math.round(max);
    ctx.fillStyle = "#000"; ctx.fillText(txt, canvas.width / 2 + 1, y + 11);
    ctx.fillStyle = "#fff"; ctx.fillText(txt, canvas.width / 2, y + 10);
    ctx.font = "12px monospace";
    ctx.fillStyle = "#000"; ctx.fillText(b.label, canvas.width / 2 + 1, y + H + 19);
    ctx.fillStyle = b.hot ? "#ff9a6a" : "#f2f0e0"; ctx.fillText(b.label, canvas.width / 2, y + H + 18);
    ctx.textAlign = "left";
  }

  // ---------------------------------------------------------------- test buttons: gear up, boss room
  function testGear() {
    for (const [slot, id] of [["head", "moltenHelmet"], ["chest", "moltenChest"], ["legs", "moltenLegs"]]) equip[slot] = { id, n: 1 };
    for (const [id, n] of [["doombringer", 1], ["ancientBlade", 1], ["eyeArtifact", 1], ["ancientSkull", 1], ["eyeforgedPick", 1], ["ancientCompass", 2], ["relicOfBones", 1], ["cursedVoidIris", 1], ["moltenAbyssCore", 1], ["abyssalCompass", 1], ["coin", 500], ["moltenPick", 1], ["hellBow", 1], ["flamingArrow", 200], ["healPotion", 10], ["manaPotion", 5], ["grapplingHook", 1]]) {
      if (ITEMS[id] && !inv.some((s) => s && s.id === id && ITEMS[id].max === 1)) give(id, n);
    }
    player.hp = player.maxHp = Math.max(player.maxHp, 100);
    changed();
    toast("Geared up: Molten armor, Doombringer, Ancient Blade, Cursed Eye Artifact, Hell Bow, potions and a grappling hook");
  }
  function testSanctum() {
    const s = world && world.sanctum;
    if (!s) { toast("This world has no Hell Sanctum"); return; }
    player.x = (s.room.x0 + 3) * TS; player.y = (s.room.floor + 1) * TS - player.h - 0.01; player.vx = player.vy = 0; player.hook = null; player.fallY = player.y;
    toast("Hell Sanctum: right-click the three pedestals with the ritual artifacts");
  }
  // teleport next to the nearest Sword Shrine and put a fresh sword back in its stone
  function testBossRoom() {
    if (!world) return;
    const px = (player.x + 6) / TS;
    const shrines = world.structures.filter((s) => s.name === "Sword shrine").sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px));
    if (!shrines.length) { toast("This world has no Sword Shrine"); return; }
    const s = shrines[0];
    for (let y = s.y - 10; y <= s.y + 10; y++) for (let x = s.x - 4; x <= s.x + 4; x++) {
      const t = getTile(x, y);
      if (t !== T.SWORD_PEDESTAL && t !== T.PEDESTAL) continue;
      if (t === T.PEDESTAL) { setTile(x, y, T.SWORD_PEDESTAL); if (net && net.connected()) net.sendTiles([[x, y, T.SWORD_PEDESTAL, 0]]); }
      player.x = (x - 4) * TS + 2; player.y = (y + 3) * TS - player.h - 0.01; player.vx = player.vy = 0; player.hook = null; player.fallY = undefined;
      toast("Boss room: right-click the sword in the stone to wake the Bone Colossus");
      return;
    }
    toast("Couldn't find the pedestal in that shrine");
  }  // ---------------------------------------------------------------- hazards: lava, burning, mana
  const FALL_SAFE = 16, FALL_DMG = 6;      // fall damage: free up to 16 tiles, then 6 per extra tile (+5)
  const BREATH = 12;                        // seconds of air under water
  function updateHazards(dt) {
    if (player.dead) return;
    // mana refills after a short pause
    player.maxMana = maxManaNow();
    if (player.mana > player.maxMana) player.mana = player.maxMana;
    if (player.manaCd > 0) player.manaCd -= dt;
    else if (player.mana < player.maxMana) player.mana = Math.min(player.maxMana, player.mana + (hasEffect("mana") ? 14 : 9) * dt);
    // lava: the Lava Charm gives 7s of immunity that refills outside lava
    const charm = hasEffect("lavaWalk");
    if (player.inLava) {
      if (charm && player.lavaImmune > 0) player.lavaImmune -= dt;
      else applyDamage(hasEffect("fireproof") ? 20 : 40, 0, -300, "lava", true);
      if (player.dead) return;
      if (Math.random() < dt * 20) particles.push({ x: player.x + Math.random() * 12, y: player.y + 20 + Math.random() * 8, vx: (Math.random() - 0.5) * 40, vy: -60, life: 0.4, color: "#ffb02e", noGrav: true, sourcePlayer: player });
    } else if (player.lavaImmune < LAVA_CHARM_TIME) player.lavaImmune = Math.min(LAVA_CHARM_TIME, player.lavaImmune + dt * 2);
    // water: puts out fire; with your head under you slowly run out of breath, then drown
    if (player.inWater) player.burn = 0;
    if (player.headUnder) {
      player.breath = Math.max(0, (player.breath === undefined ? BREATH : player.breath) - dt);
      if (player.breath <= 0) { player.drownT = (player.drownT || 0) + dt; if (player.drownT > 0.6) { player.drownT = 0; player.iframes = 0; applyDamage(12, 0, 0, "drowning"); } }
    } else player.breath = Math.min(BREATH, (player.breath === undefined ? BREATH : player.breath) + dt * 4);
    // burning: 5 HP per second, ignores defense
    if (fireproof()) player.burn = 0;
    if (player.burn > 0) {
      player.burn -= dt;
      player.burnTick += dt;
      if (player.burnTick >= 0.5) { player.burnTick = 0; player.hp -= 2.5; player.lastHurt = time; if (player.hp <= 0) die("flames"); }
      if (player.dead) return;
      if (Math.random() < dt * 25) particles.push({ x: player.x + Math.random() * 12, y: player.y + Math.random() * 26, vx: (Math.random() - 0.5) * 20, vy: -50, life: 0.35, color: Math.random() < 0.5 ? "#ff6a1e" : "#ffd04a", noGrav: true, sourcePlayer: player });
    }
  }
  function statusText() {
    const out = [];
    if (player.dead) return "";
    if (player.burn > 0) out.push("On fire!");
    if (hasEffect("lavaWalk") && player.lavaImmune < LAVA_CHARM_TIME) out.push("Lava charm " + player.lavaImmune.toFixed(1) + "s");
    if (player.climbing) out.push("Climbing (Space to jump off)");
    const set = setBonus();
    if (set) out.push("Set bonus: " + set.text);
    if (world && player.y / TS > world.hellTop) out.push("The Underworld");
    return out.join("  |  ");
  }
  // fiery weapons leave sparks along the blade
  function fireTrail(p, sw) {
    if (Math.random() > 0.8) return;
    const a = swingAngle(sw, Math.min(1, sw.t / sw.dur)), r = 10 + Math.random() * 16 * (sw.size || 1);
    particles.push({ x: p.x + 6 + Math.cos(a) * r, y: p.y + 11 + Math.sin(a) * r, vx: (Math.random() - 0.5) * 30, vy: -40, life: 0.35, color: Math.random() < 0.5 ? "#ff6a1e" : "#ffd04a", noGrav: true, sourcePlayer: p === player ? player : null });
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    time += dt;
    if (player.dead) {
      player.respawn -= dt;
      if (player.respawn <= 0) {
        player.dead = false; player.hp = player.maxHp; spectatorActor = 0;
        syncSpectatorPanel(false);
        spawnPlayer(); toast("You respawned");
      }
    } else {
      updateHook(dt);
      movePlayer(dt);
      updateDoors(dt);
      handleUse(dt);
      if (time - player.lastHurt > 6 && player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 2 * dt);
      if (hasEffect("regen") && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + 1.5 * dt);
        if (Math.random() < dt * 3) particles.push({ x: player.x + Math.random() * 12, y: player.y + 20, vx: 0, vy: -30, life: 0.6, color: "#6aff7a", noGrav: true, sourcePlayer: player });
      }
    }
    tod += dt / DAY_SECONDS;
    if (tod >= 1) { tod -= 1; days++; }
    if (!net || !net.connected() || net.isMaster()) weather.hostTick(dt);   // the host decides the weather
    weather.update(dt, { x: cam.x, y: cam.y, w: canvas.width / settings.zoom, h: canvas.height / settings.zoom });
    if (player.iframes > 0) player.iframes -= dt;
    if (player.foodCd > 0) player.foodCd -= dt;
    if (player.potionCd > 0) player.potionCd -= dt;
    if (player.manaPotCd > 0) player.manaPotCd -= dt;
    if (player.hurt > 0) player.hurt -= dt;
    updateHazards(dt);
    updateTraps(dt);
    updateEmerge(dt);
    if (mobAuthority()) { updateRitual(dt); updateArena(); updateNpcs(dt); if (caveDirector) caveDirector.update(dt); }
    updateCaveFx(dt);
    updateShop();
    if (music) music.update(dt, isDay(), musicMode());
    if (!player.dead) {
      Character.animate(player, dt, player.hook && player.hook.state === "latched"
        ? { state: "jump", vx: player.vx, vy: player.vy }
        : { onGround: player.onGround, vx: player.vx, vy: player.vy, climbing: player.climbing });
    }

    if (!player.dead && player.swing) {
      const sw = player.swing;
      sw.t += dt;
      if (!sw.hit && sw.t / sw.dur >= (sw.kind === "spear" ? 0.4 : 0.55)) { sw.hit = true; swingImpact(sw); }
      if (sw.fire) fireTrail(player, sw);
      if (sw.t >= sw.dur) player.swing = null;
    }
    mining.t += dt;
    if (mining.t > 2) mining = { x: -1, y: -1, layer: 0, dmg: 0, t: 0 };

    for (const r of remotes.values()) {
      r.snapT = (r.snapT || 0) + dt;
      if (r.snapT < 0.25) { r.tx += r.vx * dt; r.ty += r.vy * dt * 0.5; }
      const kk = Math.min(1, dt * 14);
      r.x += (r.tx - r.x) * kk; r.y += (r.ty - r.y) * kk;
      Character.animate(r, dt, { state: Character.STATES[r.as] || "idle", vx: r.vx, vy: r.vy });
      if (r.swing) { r.swing.t += dt; if (r.swing.fire) fireTrail(r, r.swing); if (r.swing.t >= r.swing.dur) r.swing = null; }
      if (r.hurt > 0) r.hurt -= dt;
      if (r.bn && !r.dead && Math.random() < dt * 20) particles.push({ x: r.x + Math.random() * 12, y: r.y + Math.random() * 26, vx: 0, vy: -50, life: 0.35, color: "#ff6a1e", noGrav: true });
    }
    updateProjectiles(dt);
    if (minions) minions.update(dt, time, minionSlots(), summonMult());
    if (drops) {
      drops.update(dt);
      if (!net || !net.connected() || net.isMaster()) for (const d of drops.expired()) takeDrop(d.id, 0);
    }
    if (openBox >= 0) {
      const bx = openBox % world.W, byy = (openBox / world.W) | 0;
      if (player.dead || getTile(bx, byy) !== T.STORAGE_CHEST || Math.hypot((bx + 0.5) * TS - (player.x + 6), (byy + 0.5) * TS - (player.y + 14)) > 7 * TS) closeBox();
    }
    if (mobs) {
      mobs.update(dt);
      if (!player.dead && player.iframes <= 0) {
        for (const m of mobs.all()) {
          const t = Mobs.TYPES[m.type];
          if (!t.dmg || (t.boss && ((m.life || 0) < (t.eyeBoss ? 1 : 3) || m.hp <= 0 || m.st >= 5))) continue;
          if (m.type === "shadowCopy" && (m.st & 4)) continue;      // limp shadow copies (their puppeteer is stunned)   // harmless while it rises, transforms, leaves or dies
          const touching = Mobs.boxes(m).some(([x, y, w, h]) => overlap(player.x, player.y, player.w, player.h, x + 1, y + 1, w - 2, h - 2));
          if (touching) {
            if (t.wallBoss) applyDamage(t.dmg, (m.facing || 1) * 560, -340, t.name, true);   // launched away from the wall
            else applyDamage(t.dmg, (player.x + 6 < m.x + m.w / 2 ? -1 : 1) * 230, -220, t.name, t.burn);
            if (t.projectile) hitMob(m, 99, 0, 0);   // a fireball / stinger / sand ball bursts on you
            else { const set = setBonus(); if (set && set.thorns) hitMob(m, set.thorns, (m.x + m.w / 2 < player.x + 6 ? -1 : 1) * 120, -90); }
            break;
          }
        }
      }
      if (net && net.connected() && net.isMaster()) {
        mobNetTimer -= dt;
        if (mobNetTimer <= 0) { mobNetTimer = 0.1; net.sendMobs(mobs.snapshot()); }
      }
    }
    if (liquids) {
      liquids.update(dt);
      liquidNetTimer -= dt;
      if (liquidNetTimer <= 0) {
        liquidNetTimer = 0.2;
        const ch = liquids.takeChanges();
        if (ch && mapui) for (const [i] of ch) mapui.markIndex(i);
        if (ch && net && net.connected() && net.isMaster()) net.sendLiquid(ch);
      }
    }
    // maps: reveal around every player, keep the minimap fresh, save explored areas now and then
    if (mapui) {
      revealTimer -= dt;
      if (revealTimer <= 0) {
        revealTimer = 0.2;
        for (const p of mapPlayers()) mapui.reveal(p.x / TS, p.y / TS, 6);   // just your immediate surroundings...
        revealSight();                                                        // ...plus what you can actually see
      }
      mapui.update(dt, keys, canvas);
      minimapTimer -= dt;
      if (minimapTimer <= 0) { minimapTimer = 0.1; mapui.flush(); mapui.drawMinimap(playerCenter()); }
      mapSaveTimer -= dt;
      if (mapSaveTimer <= 0) { mapSaveTimer = 15; mapui.save(); }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!p.noGrav) p.vy += 600 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    if (!player.dead && fireLight() > 0 && Math.random() < dt * 6) {
      particles.push({ x: player.x + 6 + (Math.random() - 0.5) * 12, y: player.y + 6 + Math.random() * 18, vx: (Math.random() - 0.5) * 12,
                       vy: -18 - Math.random() * 18, life: 0.6, color: Math.random() < 0.5 ? "#ffb04a" : "#ff6a1e", noGrav: true, sourcePlayer: player });
    }
    updateDmgNums(dt);
    for (const list of [flashes, toasts, lights]) for (let i = list.length - 1; i >= 0; i--) { list[i].t -= dt; if (list[i].t <= 0) list.splice(i, 1); }

    if (net && net.connected()) {
      netTimer -= dt;
      if (netTimer <= 0) {
        netTimer = 1 / 15;
        const h = heldItem();
        net.sendState({
          x: Math.round(player.x * 10) / 10, y: Math.round(player.y * 10) / 10,
          vx: Math.round(player.vx), vy: Math.round(player.vy), f: player.facing,
          h: h ? h.icon : "", lt: heldLight(), fl: fireLight() > 0 ? 1 : 0, n: player.name, pvp: settings.pvp ? 1 : 0,
          ar: armorMats(), hp: Math.ceil(player.hp), dead: player.dead ? 1 : 0, ac: myAccs(), bn: player.burn > 0 ? 1 : 0,
          as: Math.max(0, Character.STATES.indexOf(player.anim ? player.anim.state : "idle")),
          hk: player.hook ? [Math.round(player.hook.x), Math.round(player.hook.y), player.hook.state === "latched" ? 1 : 0] : 0,
          mc: player.cart ? 1 : 0, cp: player.carpetOn || player.carpetGlide ? 1 : 0, mn: minions && minions.count() ? minions.snapshot() : 0,
          tod: net.isMaster() ? +(days + tod).toFixed(4) : undefined,
          wx: net.isMaster() ? weather.kind : undefined
        });
      }
    }

    // camera
    const z = settings.zoom, vw = canvas.width / z, vh = canvas.height / z;
    const followed = player.dead ? remotes.get(spectatorActor) : null;
    const target = followed && !followed.dead ? followed : player;
    if (player.dead && (!followed || followed.dead)) {
      const available = livingSpectators();
      if (available.length) {
        spectatorActor = available[0][0];
        syncSpectatorPanel(true);
      }
    }
    const tcx = target.x + target.w / 2 - vw / 2, tcy = target.y + target.h / 2 - vh / 2;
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
      UI.setMana(player.mana, player.maxMana);
      UI.setStatus(statusText());
      UI.setClock(clockText(), !isDay());
      UI.setRoom(net && net.connected() ? net.roomName : null, net ? net.playerCount() : 1, net ? net.maxPlayers : 1);
    }
    for (const k in pressed) delete pressed[k];
    mouse.leftPressed = false; mouse.rightPressed = false;
  }

  // Cursed Eye Artifact: only works at night; the host spawns the Eye King above you
  // Ancient Compass: pins the nearest Sword Shrine that isn't on the map yet (from the world seed), for the whole room.
  // Only the pin appears; the caves around it stay hidden until explored.
  function useCompass(slot) {
    useCd = 0.5;
    if (!mapui) return;
    const px = (player.x + 6) / TS, py = (player.y + 14) / TS, marked = mapui.markers();
    if (ITEMS[inv[slot].id].target === "sanctum") {             // Abyssal Compass: the Hell Sanctum
      const s = world.sanctum;
      if (!s) { toast("The compass finds nothing in this world.", "compassdone"); return; }
      const sx = Math.round((s.room.x0 + s.room.x1) / 2), sy = s.room.floor - 3;
      if (marked.some((m) => m.k === "sanctum")) { toast("The Hell Sanctum is already on your map.", "compassdone"); return; }
      inv[slot].n--; if (inv[slot].n <= 0) inv[slot] = null;
      changed();
      mapui.addMarker(sx, sy, "sanctum");
      if (net && net.connected()) net.sendMapMark({ x: sx, y: sy, k: "sanctum" });
      const dx = Math.round(sx - px), dy = Math.round(sy - py);
      toast("The compass burns red: the Hell Sanctum lies " + Math.abs(dx) + " tiles " + (dx < 0 ? "west" : "east") + " and " + Math.abs(dy) + " tiles " + (dy < 0 ? "up" : "down") + ". Pinned on the map (M).");
      return;
    }
    const left = world.structures.filter((s) => s.name === "Sword shrine" && !marked.some((m) => Math.abs(m.x - s.x) < 4 && Math.abs(m.y - s.y) < 4));
    if (!left.length) { toast("The compass needle spins lazily... every Sword Shrine is already on your map.", "compassdone"); return; }
    left.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
    const s = left[0];
    inv[slot].n--; if (inv[slot].n <= 0) inv[slot] = null;
    changed();
    mapui.addMarker(s.x, s.y, "arena");
    if (net && net.connected()) net.sendMapMark({ x: s.x, y: s.y, k: "arena" });
    const dx = Math.round(s.x - px), dy = Math.round(s.y - py);
    toast("The compass glows: a Sword Shrine lies " + Math.abs(dx) + " tiles " + (dx < 0 ? "west" : "east") + " and " + Math.abs(dy) + " tiles " + (dy < 0 ? "up" : "down") + ". Pinned on the map (M).");
    for (let i = 0; i < 14; i++) particles.push({ x: player.x + 6, y: player.y + 10, vx: Math.cos(Math.atan2(dy, dx)) * (60 + i * 10), vy: Math.sin(Math.atan2(dy, dx)) * (60 + i * 10), life: 0.6, color: "#ffd04a", noGrav: true });
  }

  // ---------------------------------------------------------------- shopkeepers: moving in, drawing, trading
  // The host checks for valid houses near players every few seconds and moves the next shopkeeper in
  // (Armorer: after the Bone Colossus). Homes are re-checked too: break a house and its shopkeeper leaves it.
  let npcTimer = 2, shopNpc = 0, npcArrivedAt = 0;
  let caveDirector = null, gasTick = 0;
  const vacantHouses = new Map();            // valid empty houses seen near players: key -> a furniture tile in it
  const houseApi = () => ({ W: world.W, H: world.H, getTile, getWall, playerWall: (x, y) => wmods.has(y * world.W + x) });
  const npcOf = (key) => { for (const m of mobs.all()) if (Mobs.TYPES[m.type].npc && NPCs.byMob[m.type].key === key) return m; return null; };
  function updateNpcs(dt) {                         // authority only
    if (!mobs || !world || (npcTimer -= dt) > 0) return;
    npcTimer = 4;
    const api = houseApi();
    const living = NPCs.ORDER.map((k) => npcOf(k)).filter(Boolean);
    for (const m of living) {                       // still a valid house?
      if (m.homeKey === undefined || m.homeKey === null) continue;
      const r = NPCs.checkHouse(api, m.homeX, m.homeY);
      if (!r.ok || r.key !== m.homeKey) {
        m.homeKey = null; m.homeX = undefined;
        const nt = NPCs.byMob[m.type], msg = nt.name + " the " + nt.title + " has no house anymore (" + (r.reason || "it changed") + ")";
        toast(msg); if (net && net.connected()) net.sendMsg(msg);
      }
    }
    // who needs a house? homeless shopkeepers first, then the next one that hasn't arrived yet
    let who = living.find((m) => m.homeKey === null || m.homeKey === undefined) || null, type = null;
    if (!who) type = NPCs.ORDER.find((k) => !npcOf(k) && (!NPCs.TYPES[k].needs || bossDefeated.has(NPCs.TYPES[k].needs)));
    const claimed = new Set(living.map((m) => m.homeKey).filter((k) => k !== null && k !== undefined));
    // 1) remember valid empty houses near players (nobody moves in while you're watching)
    const tried = new Set();
    for (const p of mobApi.players()) {
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 14) / TS);
      for (let y = Math.max(2, py - 30); y < Math.min(world.H - 2, py + 30); y++) for (let x = Math.max(2, px - 45); x < Math.min(world.W - 2, px + 45); x++) {
        if (!NPCs.FURNITURE.has(getTile(x, y))) continue;
        const r = NPCs.checkHouse(api, x, y);
        if (r.key !== undefined) { if (tried.has(r.key)) continue; tried.add(r.key); }
        if (r.ok && !claimed.has(r.key) && !vacantHouses.has(r.key)) vacantHouses.set(r.key, { x, y });
      }
    }
    if (!who && !type) return;
    // 2) move in only once the world has been going a minute, a minute after the last arrival,
    //    and when no player is anywhere near that house (so they arrive off-screen)
    if (time - npcArrivedAt < 60) return;
    for (const [key, h] of vacantHouses) {
      const r = NPCs.checkHouse(api, h.x, h.y);
      if (!r.ok || r.key !== key || claimed.has(key)) { vacantHouses.delete(key); continue; }
      const [sx, sy] = r.spot;
      if (mobApi.players().some((p) => Math.abs(p.x / TS - sx) < 40 && Math.abs(p.y / TS - sy) < 26)) continue;   // someone could see it
      const nt = type ? NPCs.TYPES[type] : NPCs.byMob[who.type];
      if (who) { who.homeKey = r.key; who.homeX = sx; who.homeY = sy; who.x = sx * TS + 2; who.y = (sy + 1) * TS - who.h - 0.01; who.vx = who.vy = 0; }
      else mobs.spawn(nt.mob, sx * TS + 2, (sy + 1) * TS - 28.01, { force: 1, homeKey: r.key, homeX: sx, homeY: sy, facing: 1 });
      vacantHouses.delete(key);
      npcArrivedAt = time;
      const msg = nt.name + " the " + nt.title + " has moved in!";
      toast(msg); if (net && net.connected()) net.sendMsg(msg);
      return;
    }
  }
  // right-click a piece of furniture: is this a valid house?
  function queryHouse(x, y) {
    const r = NPCs.checkHouse(houseApi(), x, y);
    toast(r.ok ? "This is a valid house for a shopkeeper (" + r.area + " tiles)." : "Not a valid house: " + r.reason + ".", "housecheck");
  }
  // a shadow copy: the copied player's look, armor and held weapon, drawn dark with glowing eyes
  const shadowCv = document.createElement("canvas"); shadowCv.width = 48; shadowCv.height = 56;
  const shadowG = shadowCv.getContext("2d"); shadowG.imageSmoothingEnabled = false;
  function drawShadow(c, m) {
    const of = Math.floor((m.st || 0) / 8), limp = !!(m.st & 4);
    const me = of === myActor(), r = me ? null : remotes.get(of);
    const look = me ? profile : (r && r.look) || Character.DEFAULTS;
    const armor = me ? armorMats() : (r && r.ar) || ["", "", ""];
    const held = me ? (heldItem() || {}).icon : r && r.held;
    const now = time, dt = Math.min(0.05, now - (m._lt || now)); m._lt = now;
    Character.animate(m, dt, { vx: m.vx, vy: limp ? 0 : m.vy, onGround: false });
    const f = m.facing || 1;
    shadowG.clearRect(0, 0, 48, 56);
    Character.draw(shadowG, { x: 18, y: 14, facing: f, look, anim: m.anim, hurt: false, armor, accs: [] });
    const hi = held && images[held];
    if (hi && !limp) shadowG.drawImage(hi, f > 0 ? 24 : 6, 22, 12, 12);
    shadowG.globalCompositeOperation = "source-atop";
    shadowG.fillStyle = "rgba(26,8,44,0.8)"; shadowG.fillRect(0, 0, 48, 56);
    shadowG.globalCompositeOperation = "source-over";
    shadowG.fillStyle = limp ? "#5a3a6a" : "#ff4aff";                    // eyes
    shadowG.fillRect(18 + (f > 0 ? 7 : 3), 14 + 6, 1, 1); shadowG.fillRect(18 + (f > 0 ? 9 : 5), 14 + 6, 1, 1);
    c.save();
    c.translate(Math.round(m.x + 6), Math.round(m.y + 14));
    if (limp) { c.rotate(Math.sin(time * 2 + m.id) * 0.35); c.globalAlpha *= 0.75; }
    c.drawImage(shadowCv, -24, -28);
    c.restore();
  }
  function drawNpc(c, m) {
    const nt = NPCs.byMob[m.type];
    const now = time, dt = Math.min(0.05, now - (m._lt || now)); m._lt = now;
    Character.animate(m, dt, { vx: m.vx, vy: m.vy, onGround: m.onGround });
    Character.draw(c, { x: Math.round(m.x), y: Math.round(m.y), facing: m.facing || 1, look: Object.assign({}, Character.DEFAULTS, nt.look),
                        anim: m.anim, hurt: false, armor: ["", "", ""], accs: [] });
    const d = Math.hypot(m.x - player.x, m.y - player.y);
    if (d < 8 * TS) {                                  // name tag (and how to trade when you're close)
      c.font = "bold 6px monospace"; c.textAlign = "center";
      const label = nt.name + " · " + nt.title, lx = Math.round(m.x + m.w / 2), ly = Math.round(m.y) - 4;
      c.fillStyle = "rgba(0,0,0,0.6)"; c.fillText(label, lx + 0.5, ly + 0.5);
      c.fillStyle = "#ffe8a0"; c.fillText(label, lx, ly);
      if (d < 3.5 * TS) { c.fillStyle = "#cfe0ff"; c.fillText("[E] trade", lx, ly - 7); }
    }
  }
  function npcNear(r) {
    let best = null, bd = r * TS;
    for (const m of mobs ? mobs.all() : []) {
      if (!Mobs.TYPES[m.type].npc) continue;
      const d = Math.hypot(m.x + m.w / 2 - (player.x + 6), m.y + m.h / 2 - (player.y + 14));
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  function openShop(m) {
    const nt = NPCs.byMob[m.type];
    const goods = nt.shop.filter((g) => !g[3] || bossDefeated.has(g[3])).map(([id, n, price]) => ({ id, n, price }));
    shopNpc = m.id;
    UI.openShop({
      title: nt.name + " the " + nt.title, goods,
      coins: () => count("coin"),
      value: (id) => NPCs.value(id),
      onBuy: (k) => {
        const g = goods[k];
        if (count("coin") < g.price) { toast("Not enough coins (" + g.price + " needed).", "nocoins"); return; }
        if (!roomFor(g.id, g.n)) { toast("No room in your inventory.", "noroom"); return; }
        removeItem("coin", g.price); give(g.id, g.n);
        toast("Bought " + g.n + " " + ITEMS[g.id].name + " for " + g.price + " coins.", "bought");
      },
      onSell: (stack) => {                             // returns true if they bought it
        const v = NPCs.value(stack.id);
        if (!v) { toast(nt.name + " won't buy that.", "nosell"); return false; }
        give("coin", v * stack.n);
        toast("Sold " + stack.n + " " + ITEMS[stack.id].name + " for " + v * stack.n + " coins.", "sold");
        return true;
      },
      onClose: () => { shopNpc = 0; }
    });
  }
  function updateShop() {                            // walk away and the shop closes
    if (!shopNpc) return;
    const m = mobs && mobs.mobs.get(shopNpc);
    if (!m || player.dead || Math.hypot(m.x - player.x, m.y - player.y) > 7 * TS) { shopNpc = 0; UI.closeShop(); }
  }

  // ---------------------------------------------------------------- Hell Sanctum: altar, ritual, reset
  const ARTIFACT_FOR = { bones: "relicOfBones", iris: "cursedVoidIris", core: "moltenAbyssCore" };
  const ALTAR_FULL = { bones: T.ALTAR_B, iris: T.ALTAR_I, core: T.ALTAR_C };
  const ALTAR_EMPTY = { bones: T.ALTAR_EMPTY_B, iris: T.ALTAR_EMPTY_I, core: T.ALTAR_EMPTY_C };
  let ritualT = 0;
  function placeArtifact(x, y) {
    const k = def(getTile(x, y)).altar, item = ARTIFACT_FOR[k];
    if (!count(item)) { toast("This pedestal awaits the " + ITEMS[item].name + ".", "altarneed"); return; }
    if (!net || !net.connected() || net.isMaster()) altarPlace(x, y, myActor());
    else net.sendAltarPlace({ x, y });
  }
  function altarPlace(x, y, actor) {                // authority only
    const k = def(getTile(x, y)).altar;
    if (!k || ritualT > 0 || (mobs && mobs.wallAlive())) return;
    setTile(x, y, ALTAR_FULL[k]);
    const g = { a: actor, x, y, i: ARTIFACT_FOR[k] };
    if (net && net.connected()) { net.sendTiles([[x, y, ALTAR_FULL[k], 0]]); net.sendAltarOk(g); }
    onAltarOk(g);
    const s = world.sanctum;
    if (s && s.altars.every(([ax, ay]) => def(getTile(ax, ay)).altarFull)) {   // all three: begin the ritual
      ritualT = 2.6;
      const r = { x: (s.shaft[0] + s.shaft[1] + 1) / 2, y: s.shaftY };
      if (net && net.connected()) net.sendRitual(r);
      onRitual(r);
    }
  }
  function onAltarOk(g) {
    if (!ITEMS[g.i]) return;
    if (g.a === myActor()) removeItem(g.i, 1);
    const who = g.a === myActor() ? "You place" : ((remotes.get(g.a) || {}).name || "Someone") + " places";
    toast(who + " the " + ITEMS[g.i].name + " on the altar.");
    for (let i = 0; i < 16; i++) particles.push({ x: (g.x + 0.5) * TS, y: g.y * TS + 4, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 90, life: 0.8, color: def(getTile(g.x, g.y)).color || "#ffd04a", noGrav: true });
    lights.push({ x: g.x + 0.5, y: g.y, s: 1.4, t: 0.8 });
  }
  function onRitual(r) {                            // everyone: the abyss tears open
    toast("The pedestals blaze... the seal shatters. Jump into the abyss!");
    if (music) music.sfx("ritual");
    if (Math.hypot(r.x * TS - player.x, r.y * TS - player.y) < 60 * TS) { addShake(4, 2.4); flashT = 0.35; }
    for (let i = 0; i < 60; i++) particles.push({ x: r.x * TS + (Math.random() - 0.5) * 120, y: r.y * TS, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 260, life: 1.4, color: i % 3 ? "#ff5a2a" : "#2a0608" });
  }
  function updateRitual(dt) {                       // authority: open the seal and let the wall out
    if (ritualT <= 0) return;
    ritualT -= dt;
    if (ritualT > 0) return;
    const s = world.sanctum, ch = [];
    if (!s || !mobs) return;
    for (let x = s.shaft[0]; x <= s.shaft[1]; x++) { setTile(x, s.shaftY, T.AIR); ch.push([x, s.shaftY, T.AIR, 0]); }
    if (net && net.connected()) net.sendTiles(ch);
    arenaArmed = true;                              // the boss comes once someone drops into the arena
  }
  // authority: the shaft is open; when the first player lands in the arena, the Abyssal Wall rises
  let arenaArmed = false;
  const inArena = (x, y, s) => x > s.x0 * TS && x < (s.x1 + 1) * TS && y > s.top * TS && y < (s.floor + 1) * TS;
  function updateArena() {
    const s = world && world.sanctum;
    if (!arenaArmed || !s || !mobs || mobs.wallAlive()) return;
    const inside = mobApi.players().filter((p) => inArena(p.x + p.w / 2, p.y + p.h / 2, s));
    if (!inside.length) return;
    arenaArmed = false;
    for (const m of [...mobs.all()]) {                // clear ordinary Underworld mobs out of the arena
      const t = Mobs.TYPES[m.type];
      if (t.hostile && !t.boss && !t.projectile && !t.wallMinion && inArena(m.x + m.w / 2, m.y + m.h / 2, s)) mobs.remove(m.id);
    }
    const fighters = mobApi.players().filter((p) => p.x > s.x0 * TS - 6 * TS && p.x < (s.x1 + 6) * TS).length;
    if (mobs.summonAbyssWall(s, 1 + 0.35 * Math.max(0, fighters - 1))) announceBoss("abyssWall");
  }
  function resealPit() {                            // authority: the shaft seals above you once the wall has risen
    const s = world && world.sanctum, ch = [];
    if (!s) return;
    for (let x = s.shaft[0]; x <= s.shaft[1]; x++) { setTile(x, s.shaftY, T.ABYSS_SEAL); ch.push([x, s.shaftY, T.ABYSS_SEAL, 0]); }
    if (net && net.connected()) net.sendTiles(ch);
  }
  // after the fight (or a wipe), reseal the pit and empty the pedestals so it can be fought again
  function resetSanctum(why) {                      // authority only
    const s = world && world.sanctum;
    if (!s) return;
    const ch = [];
    arenaArmed = false;
    for (let x = s.shaft[0]; x <= s.shaft[1]; x++) { setTile(x, s.shaftY, T.ABYSS_SEAL); ch.push([x, s.shaftY, T.ABYSS_SEAL, 0]); }
    for (const [ax, ay, k] of s.altars) { setTile(ax, ay, ALTAR_EMPTY[k]); ch.push([ax, ay, ALTAR_EMPTY[k], 0]); }
    if (net && net.connected()) net.sendTiles(ch);
    const msg = why === "dead" ? "The abyss falls silent. The seal reforms and the altar goes dark." : "The Abyssal Wall sinks back into the abyss... the seal reforms.";
    toast(msg); if (net && net.connected()) net.sendMsg(msg);
  }

  const colossusAlive = () => !!mobs && [...mobs.all()].some((m) => m.type === "boneColossus");
  function useSummon(slot) {
    const it = ITEMS[inv[slot].id], b = it.boss || "giantEye";
    if (b === "giantEye" && isDay()) { toast("The artifact's eye stays shut... it only opens at night.", "summonday"); useCd = 0.5; return; }
    if (b === "giantEye" && mobs && mobs.eyeAlive()) { toast("The Eye King is already hunting you!", "summonbusy"); useCd = 0.5; return; }
    if (b === "boneColossus" && colossusAlive()) { toast("A Bone Colossus is already awake!", "summonbusy"); useCd = 0.5; return; }
    if (b === "puppeteer" && !bossDefeated.has("abyssWall")) { toast("The marionette hangs limp... it only answers once the Abyssal Wall has fallen.", "summonlocked"); useCd = 0.5; return; }
    if (b === "puppeteer" && puppeteerMob()) { toast("The Puppeteer is already on stage!", "summonbusy"); useCd = 0.5; return; }
    let ped = null;
    if (b === "boneColossus") {
      ped = shrinePedestalHere();
      if (!ped) { toast("The skull is silent here... take it to a Sword Shrine.", "skullwhere"); useCd = 0.5; return; }
      if (getTile(ped[0], ped[1]) === T.SWORD_PEDESTAL) { toast("The sword is still in the stone: pull it out to wake the Colossus.", "skullsword"); useCd = 0.5; return; }
    }
    inv[slot].n--; if (inv[slot].n <= 0) inv[slot] = null;
    changed();
    // the Eye King appears high above you; the Colossus rises from the shrine's pedestal (x, y = its tile)
    const x = b === "boneColossus" ? ped[0] : Math.round(player.x + 6);
    const y = b === "boneColossus" ? ped[1] : Math.round(player.y - (b === "puppeteer" ? 11 : 12) * TS);
    if (!net || !net.connected() || net.isMaster()) summonBoss(b, x, y);
    else net.sendEyeSummon({ x, y, b });
    useCd = 0.8;
  }
  function summonBoss(b, x, y) {                 // authority only
    if (!mobs) return;
    let msg = "";
    if (b === "boneColossus") {               // x, y: an empty shrine pedestal (checked again here, by the host)
      if (!colossusAlive() && getTile(x, y) === T.PEDESTAL && mobs.summonColossus((x + 0.5) * TS, (y - 9) * TS)) {
        announceBoss("boneColossus");
        msg = "The Bone Colossus has awoken!";
      }
    }
    else if (b === "puppeteer") {
      if (bossDefeated.has("abyssWall") && mobs.summonPuppeteer(x, y)) { announceBoss("puppeteer"); msg = "The Puppeteer takes the stage! Cut its strings!"; }
    }
    else if (!isDay() && mobs.summonEye(x, y)) {
      announceBoss("giantEye");
      msg = "The Eye King has awoken!";
    }
    if (msg) toast(msg);
  }
  const summonEye = (x, y) => summonBoss("giantEye", x, y);
  // boss loot: one drop for every player in the fight, scattered on the ground (picked up through the host)
  // count: how many of the item each player gets (a number, or [min, max])
  function lootForFighters(item, x, y, count) {
    if (!drops || !ITEMS[item]) return;
    const n = Math.max(1, mobApi.players().filter((p) => Math.hypot(p.x - x, p.y - y) < 70 * TS).length);
    for (let i = 0; i < n; i++) {
      const c = Array.isArray(count) ? count[0] + Math.floor(Math.random() * (count[1] - count[0] + 1)) : (count || 1);
      const d = drops.add({ id: drops.newId(myActor()), item, n: c, x: x - Drops.SIZE / 2 + (i - (n - 1) / 2) * 14, y: y - 10,
                            vx: (Math.random() - 0.5) * 120, vy: -200, owner: 0, cd: 0.8 });
      if (d && net && net.connected()) net.sendDrop([d.id, d.item, d.n, Math.round(d.x), Math.round(d.y), Math.round(d.vx), Math.round(d.vy), 0]);
    }
  }

  // buckets: scoop a full tile of water or lava, or pour one out
  function liquidEdit(x, y, v) {
    if (!net || !net.connected() || net.isMaster()) liquids.set(x, y, v);
    else { world.liquid[y * world.W + x] = v; net.sendLiquidEdit({ x, y, v }); }   // the host simulates and broadcasts it
  }
  function useBucket(slot, tx, ty) {
    const it = ITEMS[inv[slot].id];
    if (!inReach(tx, ty) || !liquids) return;
    const v = liquidAt(tx, ty);
    if (!it.liquid) {
      if ((v & 15) < 6) { toast("Find a deeper spot of water or lava to fill the bucket", "bucket"); return; }
      liquidEdit(tx, ty, 0);
      inv[slot] = { id: v & 16 ? "waterBucket" : "lavaBucket", n: 1 };
    } else {
      if (isSolid(tx, ty) || v) return;
      liquidEdit(tx, ty, it.liquid === "water" ? Liquids.WATER | 8 : 8);
      inv[slot] = { id: "bucket", n: 1 };
    }
    useCd = 0.25;
    changed();
  }

  // ---------------------------------------------------------------- caves (v1.22)
  // toxic gas from vents, cave-in warnings, the minecart
  function updateCaveFx(dt) {
    if (!world || !mobs) return;
    if (!player.dead && (gasTick -= dt) <= 0 && Caves.inGas(getTile, player.x, player.y, player.w, player.h, time)) {
      gasTick = 0.6;
      applyDamage(7, player.vx * 0.3, -40, "toxic gas");
      for (let i = 0; i < 4; i++) particles.push({ x: player.x + Math.random() * 12, y: player.y + Math.random() * 28, vx: 0, vy: -20, life: 0.5, color: "#a8d05a", noGrav: true, sourcePlayer: player });
      toast("Toxic gas! Get out of the cloud.", "gas");
    }
    for (const m of mobs.all()) {
      if (m.type !== "caveDust" || m._fx) continue;
      m._fx = 1;
      const near = Math.hypot(m.x - player.x, m.y - player.y) < 22 * TS;
      if (near) { addShake(2.2, 0.5); toast("Cave-in! Watch the ceiling!", "cavein"); }
    }
    for (const m of mobs.all()) {                       // dust trickles from the ceiling above each warning
      if (m.type !== "caveDust" || Math.random() > dt * 18) continue;
      const tx = Math.floor((m.x + m.w / 2) / TS);
      let cy = Math.floor(m.y / TS) - 1, k = 0;
      while (k++ < 14 && !isSolid(tx, cy - 1)) cy--;
      particles.push({ x: m.x + Math.random() * m.w, y: cy * TS + 2, vx: 0, vy: 30 + Math.random() * 30, life: 0.8, color: Math.random() < 0.5 ? "#a89a80" : "#7a6e5a" });
    }
  }
  function crackGeode(slot) {
    useOne(slot); useCd = 0.35;
    const R = Math.random, gems = ["amethyst", "sapphire", "emerald", "ruby", "diamond"], w = [0.32, 0.26, 0.2, 0.14, 0.08];
    const got = [];
    for (let n = 2 + Math.floor(R() * 2); n > 0; n--) {
      let r = R(), i = 0; while (i < w.length - 1 && r > w[i]) { r -= w[i]; i++; }
      got.push([gems[i], 1]);
    }
    if (R() < 0.5) got.push(["crystalShard", 1 + Math.floor(R() * 3)]);
    if (R() < 0.3) got.push(["coin", 3 + Math.floor(R() * 8)]);
    const sh = shoulder(player);
    for (let i = 0; i < 18; i++) particles.push({ x: sh.x, y: sh.y, vx: (R() - 0.5) * 160, vy: -60 - R() * 120, life: 0.6, color: i % 2 ? "#c08aff" : "#e8e0f0" });
    got.forEach(([id, n], k) => { if (!roomFor(id, n)) dropItem(id, n, player.facing); else give(id, n); floatText(player.x + 6, player.y - 4 - k * 8, "+" + n + " " + ITEMS[id].name, "#e2b8ff"); });
  }
  function nestLoot(x, y) {
    const R = Math.random, gems = ["amethyst", "sapphire", "emerald", "ruby"];
    give("coin", 15 + Math.floor(R() * 16)); give("geode", 1 + Math.floor(R() * 2));
    give(gems[Math.floor(R() * gems.length)], 1 + Math.floor(R() * 2));
    if (R() < 0.6) give("healPotion", 1);
    for (let i = 0; i < 24; i++) particles.push({ x: x * TS + 8, y: y * TS + 8, vx: (R() - 0.5) * 200, vy: -80 - R() * 140, life: 0.7, color: i % 2 ? "#a8406a" : "#ffd04a" });
    const msg = player.name + " destroyed a Monster Nest!";
    toast(msg); if (net && net.connected()) net.sendMsg(msg);
  }
  // ---------------------------------------------------------------- summoner minions (v1.23)
  let minions = null;
  function summonMinion(it) {
    if (!minions) return;
    const cost = manaCost(it);
    if (player.mana < cost) { toast("Not enough mana (N drinks a mana potion)", "nomana"); useCd = 0.3; return; }
    player.mana -= cost; player.manaCd = 1.2;
    const slots = minionSlots();
    minions.summon(it.minion, it.dmg, slots);
    pose("staff", it, aimAngle(), 0.3);
    useCd = 0.5;
    toast(Minions.TYPES[it.minion].name + " summoned (" + minions.count() + "/" + slots + " minions)", "minion");
  }
  function mountCart(tx, ty) {
    if (player.dead || player.cart) return;
    Caves.mount(player, tx, ty);
    toast("Minecart: A / D to speed up, Space to jump, S to get out", "cart");
  }
  function rideCart(dt, inp) {
    const c = player.cart;
    if (!Caves.ride(player, dt, inp, { getTile, isSolid, rectHitsSolid, W: world.W, H: world.H })) return false;
    player.fallY = player.y; player.canDouble = true; player.climbing = false;
    // ramming: a fast cart knocks monsters flying
    if (Math.abs(c.v) > 180 && mobs) {
      for (const m of [...mobs.all()]) {
        const t = Mobs.TYPES[m.type];
        if (!t.hostile || t.projectile || t.boss || (c.hits.get(m.id) || -9) > time - 0.6) continue;
        if (!overlap(player.x - 4, player.y, player.w + 8, player.h + Caves.CART_LIFT, m.x, m.y, m.w, m.h)) continue;
        c.hits.set(m.id, time);
        hitMob(m, Math.round((16 + Math.abs(c.v) / 22) * dmgMult()), Math.sign(c.v) * 300, -260);
        player.iframes = Math.max(player.iframes, 0.35);
        addShake(1.5, 0.1);
      }
    }
    return true;
  }

  function handleUse(dt) {
    useCd -= dt;
    if (UI.isInvOpen() || (mapui && mapui.isOpen())) return;
    const s = inv[sel], it = s ? ITEMS[s.id] : null;
    const m = mouseWorld();
    const tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS);
    if (mouse.left && it) {
      if ((it.kind === "pickaxe" || it.kind === "hammer" || it.kind === "sword" || it.kind === "spear") && !player.swing) startSwing(it);
      else if (it.kind === "bow" && useCd <= 0) shootBow(it);
      else if (it.kind === "staff" && useCd <= 0) castStaff(it);
      else if (it.kind === "boomerang" && useCd <= 0) throwBoomerang(it);
      else if (it.kind === "tile" && useCd <= 0) { if (tryPlaceTile(sel, tx, ty)) { useCd = 0.12; lastPlaceSlot = sel; } }
      else if (it.kind === "wall" && useCd <= 0) { if (tryPlaceWall(sel, tx, ty)) { useCd = 0.05; lastPlaceSlot = sel; } }
      else if (it.kind === "throw" && useCd <= 0) throwItem(sel);
      else if (it.kind === "bucket" && mouse.leftPressed) useBucket(sel, tx, ty);
      else if (it.kind === "summon" && mouse.leftPressed && useCd <= 0) useSummon(sel);
      else if (it.kind === "minionStaff" && mouse.leftPressed && useCd <= 0) summonMinion(it);
      else if (it.kind === "locator" && mouse.leftPressed && useCd <= 0) useCompass(sel);
      else if (it.kind === "potion" && mouse.leftPressed) drinkPotion(sel);
      else if (it.kind === "food" && mouse.leftPressed) eat(sel);
      else if (it.kind === "geode" && mouse.leftPressed && useCd <= 0) crackGeode(sel);
      else if ((it.kind === "armor" || it.kind === "accessory") && mouse.leftPressed) quickEquip(sel);
    }
    if (mouse.rightPressed && mobs) {                         // right-click a shopkeeper to trade
      const mw = mouseWorld();
      for (const m of mobs.all()) {
        if (!Mobs.TYPES[m.type].npc || mw.x < m.x - 2 || mw.x > m.x + m.w + 2 || mw.y < m.y - 2 || mw.y > m.y + m.h + 2) continue;
        if (Math.hypot(m.x - player.x, m.y - player.y) < 6 * TS) { openShop(m); useCd = 0.3; return; }
      }
    }
    if (mouse.rightPressed && player.cart) { Caves.dismount(player, true); useCd = 0.3; return; }
    if (mouse.rightPressed && def(getTile(tx, ty)).rail && inReach(tx, ty)) { mountCart(tx, ty); useCd = 0.3; return; }
    if (mouse.rightPressed && NPCs.FURNITURE.has(getTile(tx, ty)) && getTile(tx, ty) !== T.STORAGE_CHEST && inReach(tx, ty)) { queryHouse(tx, ty); useCd = 0.3; return; }
    if (mouse.rightPressed && def(getTile(tx, ty)).chest && inReach(tx, ty)) { openChest(tx, ty); useCd = 0.2; }
    else if (mouse.rightPressed && def(getTile(tx, ty)).storage && inReach(tx, ty)) { openStorage(tx, ty); useCd = 0.25; return; }
    else if (mouse.rightPressed && def(getTile(tx, ty)).pedestal === 1 && inReach(tx, ty)) { pullSword(tx, ty); useCd = 0.5; return; }
    else if (mouse.rightPressed && def(getTile(tx, ty)).altar && inReach(tx, ty)) { placeArtifact(tx, ty); useCd = 0.4; return; }
    if (mouse.right && useCd <= 0) {
      let slot = it && (it.kind === "tile" || it.kind === "wall") ? sel : lastPlaceSlot;
      const ps = slot >= 0 ? inv[slot] : null;
      if (ps && ITEMS[ps.id].kind === "tile" && tryPlaceTile(slot, tx, ty)) useCd = 0.12;
      else if (ps && ITEMS[ps.id].kind === "wall" && tryPlaceWall(slot, tx, ty)) useCd = 0.05;
    }
  }

  function touchTarget(x, y) {
    mouse.x = x; mouse.y = y;
    const m = mouseWorld(), tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS);
    const tile = def(getTile(tx, ty));
    const interactive = !!(tile.chest || tile.storage || tile.pedestal || tile.rail);
    const stack = inv[sel], item = stack && ITEMS[stack.id];
    const attackItem = item && ["pickaxe", "hammer", "sword", "spear", "bow", "staff", "boomerang"].includes(item.kind);
    return { tx, ty, interactive, attackItem };
  }

  function useTouchTarget(x, y, forceInteract, held) {
    const target = touchTarget(x, y);
    if (forceInteract || (target.interactive && !target.attackItem)) {
      mouse.left = false;
      mouse.rightPressed = true;
      return;
    }
    mouse.left = true;
    mouse.leftPressed = true;
    if (!held) setTimeout(() => { mouse.left = false; }, 60);
  }

  function finishPendingTouchTap() {
    const pending = pendingTouchTap;
    if (!pending) return;
    clearTimeout(pending.timer);
    pendingTouchTap = null;
    useTouchTarget(pending.x, pending.y, false, false);
  }

  function updateMobileKeys() {
    const actions = [...mobilePointers.values()];
    mobileInput.up = actions.includes("up");
    mobileInput.left = actions.includes("left");
    mobileInput.right = actions.includes("right");
    mobileInput.down = actions.includes("down");
    const jump = actions.includes("jump");
    if (jump && !mobileInput.jump) pressed.Space = true;
    mobileInput.jump = jump;
  }

  function clearMobileInput() {
    mobilePointers.clear();
    updateMobileKeys();
    if (touchPress && touchPress.holdTimer) clearTimeout(touchPress.holdTimer);
    touchPress = null;
    if (pendingTouchTap) {
      clearTimeout(pendingTouchTap.timer);
      pendingTouchTap = null;
    }
    mouse.left = false;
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
  // weapon swing layer: arc trail + the item itself (the front arm is drawn on top by Character.draw)
  function drawSwingItem(sw, x, y, w, armAngle, p01) {
    const img = images[sw.icon] || images.woodPick;
    const sx = x + w / 2, sy = y + 11;
    const longImg = images[sw.icon + "Long"];
    if (sw.kind === "sword" && longImg) {                // giant sword: long slender blade
      const reach = 38 * (sw.size || 1), a0 = swingAngle(sw, 0), glow = (ITEMS[sw.icon] || {}).glow || "#f4f0d8";
      // sweeping slash: a thin crescent that follows the blade tip
      ctx.save();
      const da = armAngle - a0, steps = 10;
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps, t1 = (k + 1) / steps;
        ctx.globalAlpha = 0.42 * (1 - p01 * 0.7) * (0.25 + 0.75 * t1);          // fades toward the start of the swing
        ctx.beginPath();
        ctx.fillStyle = glow;
        const r0 = reach * (0.72 + 0.16 * t1);
        ctx.arc(sx, sy, reach + 1, a0 + da * t0, a0 + da * t1, da < 0);
        ctx.arc(sx, sy, r0, a0 + da * t1, a0 + da * t0, da > 0);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 0.8 * (1 - p01 * 0.6);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sx, sy, reach, a0 + da * 0.55, armAngle, da < 0); ctx.stroke();
      ctx.restore();
      const sc = (reach - 6) / (56 - 0.5) * 0.75;          // keep only giant swords at 75% of their previous visual size
      ctx.save();
      ctx.translate(sx + Math.cos(armAngle) * 6, sy + Math.sin(armAngle) * 6);
      if (sw.facing > 0) ctx.rotate(armAngle + Math.PI / 2);
      else { ctx.scale(-1, 1); ctx.rotate(Math.PI - armAngle + Math.PI / 2); }
      ctx.drawImage(longImg, -8.5 * sc, -56 * sc, longImg.width * sc, longImg.height * sc);
      ctx.restore();
      return;
    }
    if (sw.kind === "sword") {
      const a0 = swingAngle(sw, 0), giant = (sw.size || 1) >= 1.8;
      ctx.save();
      ctx.globalAlpha = (giant ? 0.36 : 0.28) * (1 - p01 * 0.6);
      ctx.beginPath();
      ctx.fillStyle = sw.fire ? "#ffb04a" : "#f4f0d8";
      ctx.arc(sx, sy, 24 * (sw.size || 1), a0, armAngle, sw.facing < 0);
      ctx.arc(sx, sy, 9, armAngle, a0, sw.facing > 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (sw.kind === "spear" || sw.kind === "bow" || sw.kind === "staff") {
      // pointed straight at the aim: spears thrust out, bows and staffs are held forward
      const out = sw.kind === "spear" ? 2 + spearOut(p01) * (sw.reach || 54) * 0.55 : 6;
      const sz = sw.kind === "spear" ? 1.5 : 1;
      ctx.save();
      ctx.translate(sx + Math.cos(armAngle) * out, sy + Math.sin(armAngle) * out);
      ctx.rotate(armAngle + Math.PI / 4);
      if (sw.kind === "bow") ctx.drawImage(img, -8, -8, 16, 16);
      else ctx.drawImage(img, -3 * sz, -13 * sz, 16 * sz, 16 * sz);
      ctx.restore();
    } else if (sw.kind !== "throw") {
      const sz = sw.size || 1;
      ctx.save();
      ctx.translate(sx + Math.cos(armAngle) * 6, sy + Math.sin(armAngle) * 6);
      if (sw.facing > 0) ctx.rotate(armAngle + Math.PI / 4);
      else { ctx.scale(-1, 1); ctx.rotate(Math.PI - armAngle + Math.PI / 4); }
      ctx.drawImage(img, -3 * sz, -13 * sz, 16 * sz, 16 * sz);
      ctx.restore();
    }
  }

  function drawPlayer(p) {
    if (p.dead) return;
    const me = p === player, sw = p.swing;
    let lunge = 0, armAngle = null, p01 = 0;
    if (sw) {
      p01 = Math.min(1, sw.t / sw.dur);
      armAngle = sw.kind === "throw" ? sw.aim + sw.facing * deg(lerp(-60, 30, p01)) : swingAngle(sw, p01);
      if (sw.kind === "sword") lunge = sw.facing * ((sw.size || 1) >= 1.8 ? 3.5 : 2.5) * Math.sin(p01 * Math.PI);
    }
    const x = Math.round(p.x + lunge), y = Math.round(p.y);
    const held = me ? (heldItem() || {}).icon : p.held;
    Character.draw(ctx, {
      x, y, facing: sw ? sw.facing : p.facing, look: me ? profile : (p.look || Character.DEFAULTS),
      anim: p.anim, hurt: p.hurt > 0, armor: me ? armorMats() : p.ar, accs: me ? myAccs() : (p.ac || []),
      frontArm: armAngle,
      holdLight: !sw && (held === "torch" || held === "lantern") ? images[held] : null,
      drawHeld: sw ? () => drawSwingItem(sw, x, y, p.w, armAngle, p01) : null
    });
    if (me ? p.cart : p.mc) Caves.drawCart(ctx, p.x + p.w / 2, p.y + p.h + Caves.CART_LIFT, me ? p.cart.ang : 0);
    if (me ? p.carpetOn || p.carpetGlide : p.cp) drawCarpet(p.x + p.w / 2, p.y + p.h);
  }
  // the flying carpet: a red rug with gold trim, rippling under your feet
  function drawCarpet(cx, fy) {
    for (let i = 0; i < 24; i++) {
      const x = Math.round(cx - 12 + i), y = Math.round(fy + 1 + Math.sin(time * 9 - i * 0.45) * 1.5);
      ctx.fillStyle = "#1b1822"; ctx.fillRect(x, y - 1, 1, 5);
      ctx.fillStyle = i === 0 || i === 23 ? "#ffd04a" : "#c8303a"; ctx.fillRect(x, y, 1, 3);
      ctx.fillStyle = "#ffd04a"; if (i % 4 === 2) ctx.fillRect(x, y + 1, 1, 1);
      if (i === 0 || i === 23) { ctx.fillStyle = "#ffd04a"; ctx.fillRect(x + (i ? 1 : -1), y + 1, 1, 2); }
    }
  }

  function drawProjectile(p) {
    const d = PROJ[p.k] || {};
    if (d.color) {                       // magic bolts are drawn as glowing squares
      const r = d.size / 2;
      ctx.fillStyle = d.color; ctx.fillRect(p.x - r, p.y - r, d.size, d.size);
      ctx.fillStyle = d.core; ctx.fillRect(p.x - r / 2, p.y - r / 2, r, r);
      return;
    }
    const img = images[p.icon] || images[d.img] || images[p.k] || images.knife;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (d.rot === "vel") ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 4);
    else if (d.rot === "spin") ctx.rotate(p.t * 18);
    else ctx.rotate(p.t * (p.vy || p.vx ? 6 : 0));
    const sz = d.size || (p.k === "bomb" ? 12 : 10);
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  // the ground shakes and spits rubble while the Bone Colossus claws its way out
  let shakeT = 0, shakeAmp = 3, flashT = 0, hitStop = 0;
  const music = window.Music ? Music.create() : null;              // day/night themes (audio.js)
  function updateEmerge(dt) {
    shakeT = Math.max(0, shakeT - dt);
    flashT = Math.max(0, flashT - dt);
    suction = 0;
    if (!mobs) return;
    let suctionNow = 0;
    for (const m of mobs.all()) {
      if (m.type === "boneColossus" && m.hp <= 0) bossDeathFx(m, dt);
      if (m.type === "giantEye") eyeFx(m, dt);
      if (m.type === "puppeteer" && m.st !== m._seenSt) {
        if (m._seenSt !== undefined && Math.hypot(m.x - player.x, m.y - player.y) < 80 * TS) {
          if (m.st === 5) { toast("All strings cut: the Puppeteer is stunned! Double damage!", "pupstun"); addShake(2, 0.2); }
          else if (m._seenSt === 5 && m.st === 0) toast("New strings unspool from the dark...", "pupregrow");
          else if (m.st === 2) toast("The Puppeteer winds up a dive!", "pupdive");
        }
        m._seenSt = m.st;
      }
      if (m.type === "abyssWall") wallFx(m, dt);
      if (m.type === "abyssMaw" && m.st === 6 && world.sanctum && player.x > world.sanctum.x0 * TS - 4 * TS && player.x < (world.sanctum.x1 + 4) * TS) suctionNow = 1;
      if (m.type === "abyssMaw" && m.st !== m._seenSt) { m._seenSt = m.st; if (m.st === 5) { toast("The Abyssal Maw inhales... grab onto something!", "inhale"); if (music) music.sfx("wallRoar"); } }
      if (m.type === "colossusHand") {                              // a fist just slammed into the floor
        if ((m._pvy || 0) > 380 && Math.abs(m.vy) < 60 && Math.hypot(m.x - player.x, m.y - player.y) < 30 * TS) addShake(3.5, 0.25);
        m._pvy = m.vy;
      }
    }
    suction = suctionNow;
    for (const m of mobs.all()) {
      if (m.type !== "boneColossus" || (m.life || 0) >= 3) continue;
      if (Math.hypot(m.x - player.x, m.y - player.y) > 40 * TS) continue;
      shakeT = Math.max(shakeT, 0.15);
      const cx = m.x + m.w / 2, tx = Math.floor(cx / TS);
      let fy = Math.floor((m.y - 4 * TS) / TS);
      for (let k = 0; k < 20 && !(isSolid(tx, fy) && !isSolid(tx, fy - 1)); k++) fy++;
      if (Math.random() < dt * 40) particles.push({ x: cx + (Math.random() - 0.5) * 70, y: fy * TS - 2, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 200, life: 0.9, color: Math.random() < 0.5 ? "#6a6a74" : "#8d8d96" });
    }
  }

  // Which music: the boss theme while you're near a Bone Colossus (from the pull, through its rise, the fight
  // and its death animation), silence inside a Sword Shrine whose sword is still in the stone, else day / night.
  // Everyone decides for themselves from what they see, so no extra network messages are needed.
  const shrinePedestal = new WeakMap();      // shrine structure -> [x, y] of its pedestal
  function musicMode() {
    if (!world || !mobs || player.dead) return "";
    for (const m of mobs.all()) {
      if (Math.hypot(m.x - player.x, m.y - player.y) > (m.type === "abyssWall" ? 120 : 70) * TS) continue;
      if (m.type === "giantEye" && m.st !== 6) return "eyeBoss";
      if (m.type === "abyssWall") return "hellBoss";
      if (m.type === "puppeteer") return "puppetBoss";
      if (m.type === "boneColossus") return "boss";
    }
    const p = shrinePedestalHere();
    if (p && getTile(p[0], p[1]) === T.SWORD_PEDESTAL) return "silent";
    // places: the Underworld (calm, or its fight theme for a while after a fight) and the oceans
    const tx = clamp(Math.floor((player.x + 6) / TS), 0, world.W - 1), ty = Math.floor((player.y + 14) / TS);
    if (world.hellCeil && ty > world.hellCeil[tx] - 4) return time < hellFightUntil ? "hellFight" : "hell";
    if (weather.musicOn() && ty < world.surface[tx] + 20) return "rain";     // rain beats the beach
    if ((world.oceans || []).some((o) => tx >= o.x0 && tx <= o.x1 && ty < o.sea + 50)) return "ocean";
    return "";
  }
  let hellFightUntil = -99;
  // a fight in the Underworld: switch to its fight music for a while
  function hellFight() {
    if (!world || !world.hellCeil) return;
    const tx = clamp(Math.floor((player.x + 6) / TS), 0, world.W - 1);
    if ((player.y + 14) / TS > world.hellCeil[tx] - 4) hellFightUntil = time + 12;
  }
  // the pedestal [x, y] of the Sword Shrine you're standing in, or null
  function shrinePedestalHere() {
    const px = (player.x + 6) / TS, py = (player.y + 14) / TS;
    for (const st of world.structures) {
      if (st.name !== "Sword shrine" || Math.abs(px - st.x) > 15 || Math.abs(py - st.y) > 8) continue;
      let p = shrinePedestal.get(st);
      if (p === undefined) {
        p = null;
        for (let y = st.y - 9; y <= st.y + 9 && !p; y++) for (let x = st.x - 3; x <= st.x + 3; x++) {
          const t = getTile(x, y);
          if (t === T.SWORD_PEDESTAL || t === T.PEDESTAL) { p = [x, y]; break; }
        }
        shrinePedestal.set(st, p);
      }
      if (p) return p;
    }
    return null;
  }

  // Eye King: react to its state changes (sound slots, messages) and run its death effects
  function eyeFx(m, dt) {
    const near = Math.hypot(m.x - player.x, m.y - player.y) < 60 * TS;
    if (m._seenSt === undefined) { m._seenSt = m.st; if (near && music) music.sfx("eyeSummon"); }
    if (m.st !== m._seenSt) {
      m._seenSt = m.st;
      if (near && music) music.sfx({ 1: "eyeDash", 3: "eyeBeam", 5: "eyeRoar", 7: "eyeDeath" }[m.st] || "");
      if (m.st === 2 && near) addShake(1.8, 0.15);
      if (m.st === 5 && near) { toast("The Eye King tears open and unleashes its brood!"); flashT = 0.2; shakeT = 0.6; shakeAmp = 4; }
      if (m.st === 6) toast("The Eye King flees into the sky...");
    }
    if (m.hp > 0) return;
    const d = m.deathT || 0, cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    if (!m.fxStart) { m.fxStart = 1; if (near) { hitStop = 0.15; flashT = 0.3; shakeT = 0.7; shakeAmp = 5; } toast("The Eye King is bursting!"); }
    if (d < 2.4 && Math.random() < dt * 40) particles.push({ x: cx + (Math.random() - 0.5) * 30, y: cy + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 100, vy: -40 - Math.random() * 120, life: 0.8, color: Math.random() < 0.6 ? "#c8202a" : "#f0d8d0" });
    if (d >= 2.4 && !m.fxShatter) {
      m.fxShatter = 1;
      if (near) { flashT = 0.3; shakeT = 0.5; shakeAmp = 7; }
      for (let i = 0; i < 80; i++) {
        const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 280;
        particles.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 1.3, color: i % 3 ? "#c8202a" : (i % 2 ? "#f0d8d0" : "#6a0e22") });
      }
    }
  }

  // the Abyssal Wall: rumble while it rises; on death, gore bursts down its whole height, then it collapses
  function wallFx(m, dt) {
    const near = Math.hypot(m.x - player.x, m.y + 160 - player.y) < 70 * TS;
    if ((m.life || 0) < 3 && near) { addShake(3, 0.15); if (Math.random() < dt * 30) particles.push({ x: m.x + Math.random() * 64, y: world.sanctum ? world.sanctum.floor * TS : m.y, vx: (Math.random() - 0.5) * 140, vy: -120 - Math.random() * 200, life: 1, color: Math.random() < 0.5 ? "#6a2a2a" : "#ff5a2a" }); }
    if (m.hp > 0) return;
    if (!m.fxStart) { m.fxStart = 1; if (near) { hitStop = 0.2; flashT = 0.4; addShake(6, 1.2); } toast("The Abyssal Wall convulses and tears apart!"); }
    if (Math.random() < dt * 50) {
      const y = m.y + Math.random() * m.h;
      particles.push({ x: m.x + Math.random() * m.w, y, vx: (Math.random() - 0.5) * 200, vy: -80 - Math.random() * 160, life: 1, color: Math.random() < 0.6 ? "#8a1a24" : "#f0e6d0" });
    }
    if ((m.deathT || 0) > 3.2 && !m.fxBurst) {
      m.fxBurst = 1; if (near) { flashT = 0.35; addShake(7, 0.6); }
      for (let i = 0; i < 120; i++) particles.push({ x: m.x + 32, y: m.y + Math.random() * m.h, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.7) * 300, life: 1.5, color: i % 3 ? "#8a1a24" : (i % 2 ? "#ff7a1e" : "#f0e6d0") });
    }
  }

  // Bone Colossus death: hit-stop + white flash, then bones rain off it as it sinks, then the skull shatters
  function bossDeathFx(m, dt) {
    const d = m.deathT || 0, cx = m.x + m.w / 2, near = Math.hypot(m.x - player.x, m.y - player.y) < 50 * TS;
    if (!m.fxStart) {
      m.fxStart = 1;
      if (near) { hitStop = 0.18; flashT = 0.35; shakeT = 0.9; shakeAmp = 6; }
      toast("The Bone Colossus is breaking apart!");
      if (near && music) music.sfx("bossDeath");
    }
    if (d < 2.8 && Math.random() < dt * 45) {
      const bone = Math.random() < 0.5 ? "#ece4cf" : "#b3a88e";
      particles.push({ x: cx + (Math.random() - 0.5) * 60, y: m.y + m.h + Math.random() * 60, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 140, life: 1.1, color: bone });
    }
    if (d < 2.8 && near) { shakeT = Math.max(shakeT, 0.1); shakeAmp = Math.max(2, shakeAmp * 0.98); }
    if (d >= 2.8 && !m.fxShatter) {
      m.fxShatter = 1;
      if (near) { flashT = 0.25; shakeT = 0.5; shakeAmp = 7; }
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 260;
        particles.push({ x: cx, y: m.y + m.h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 1.4, color: i % 4 ? "#ece4cf" : (i % 8 ? "#8f846c" : "#ff4a26") });
      }
    }
  }

  function render() {
    const z = settings.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    Backdrop.draw(ctx, { world, cam, zoom: z, hours: hours(), day: daylight(), time, days });
    weather.drawSky(ctx);

    let ox = Math.round(cam.x * z), oy = Math.round(cam.y * z);
    if (shakeT > 0) { ox += Math.round((Math.random() - 0.5) * 2 * shakeAmp * z); oy += Math.round((Math.random() - 0.5) * 2 * shakeAmp * z); }
    if (shakeT <= 0) shakeAmp = 3;
    ctx.setTransform(z, 0, 0, z, -ox, -oy);
    ctx.imageSmoothingEnabled = false;

    const vx0 = Math.max(0, Math.floor(cam.x / TS) - 1), vy0 = Math.max(0, Math.floor(cam.y / TS) - 2);
    const vx1 = Math.min(world.W - 1, Math.ceil((cam.x + canvas.width / z) / TS) + 1);
    const vy1 = Math.min(world.H - 1, Math.ceil((cam.y + canvas.height / z) / TS) + 1);
    const Wd = world.W, tiles = world.tiles, walls = world.walls;

    // walls, cave backdrop and blocks come from cached 16x16-tile chunks
    chunks.draw(ctx, vx0, vy0, vx1, vy1);

    // tree roots, branches and cactus arms (behind the props and canopies)
    drawTreeExtras(vx0, vy0, vx1, vy1);

    // per-frame tiles: doors, swaying ground props, vines, fallen logs, minecart track (and gas vents to puff)
    const gasVents = [];
    for (let y = vy0; y <= Math.min(world.H - 1, vy1 + DOOR_H - 1); y++) for (let x = Math.max(0, vx0 - 1); x <= Math.min(Wd - 1, vx1 + 1); x++) {
      const id = tiles[y * Wd + x];
      const d = TILES[id];
      if (!d) continue;
      if (d.door === "base") drawDoor(id, d, x, y);
      else if (d.deco && y <= vy1 && x >= vx0 && x <= vx1) drawProp(id, d, x, y);
      else if (d.rail && y <= vy1) Caves.drawRail(ctx, x, y, getTile);
      else if (d.gasVent) gasVents.push([x, y]);
    }

    // lava (drawn from the bottom of each tile; full when lava is above it)
    const liq = world.liquid, lavaImg = images.lava;
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      const l = liq[y * Wd + x];
      if (!l || (l & 16) || def(tiles[y * Wd + x]).solid) continue;
      const above = y > 0 ? liq[(y - 1) * Wd + x] : 0, full = above > 0 && !(above & 16);
      const h = full ? TS : Math.max(2, (l & 15) * 2);
      const top = y * TS + TS - h;
      ctx.drawImage(lavaImg, 0, TS - h, TS, h, x * TS, top, TS, h);
      if (!full) { ctx.fillStyle = "rgba(255,236,140," + (0.35 + 0.3 * Math.sin(time * 3 + x * 0.7)).toFixed(2) + ")"; ctx.fillRect(x * TS, top, TS, 1); }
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

    // laptop controls: outline the block the smart cursor will mine
    if (LaptopMode.enabled() && running && !player.dead && !UI.isInvOpen()) {
      const hi = heldItem();
      if (hi && (hi.kind === "pickaxe" || hi.kind === "hammer")) {
        const [ax, ay] = aimTile(hi.kind);
        if (inReach(ax, ay) && (hi.kind === "hammer" ? getWall(ax, ay) : getTile(ax, ay) !== T.AIR)) {
          ctx.strokeStyle = "rgba(255,226,120," + (0.55 + 0.25 * Math.sin(time * 6)).toFixed(2) + ")";
          ctx.lineWidth = 1; ctx.strokeRect(ax * TS + 0.5, ay * TS + 0.5, TS - 1, TS - 1);
        }
      }
    }

    // big tree canopies (each biome's own shape), drawn over trunks and branches
    drawCanopies(vx0, vy0, vx1, vy1);

    for (const r of remotes.values()) drawPlayer(r);
    for (const r of remotes.values()) if (!r.dead && minions) minions.drawRemote(ctx, images, r, time);
    if (minions) minions.draw(ctx, images, time);
    if (mobs) mobs.draw(ctx, images, { x0: cam.x, y0: cam.y, x1: cam.x + canvas.width / z, y1: cam.y + canvas.height / z });
    if (drops) drops.draw(ctx, images, { x0: cam.x, y0: cam.y, x1: cam.x + canvas.width / z, y1: cam.y + canvas.height / z });
    drawPlayer(player);
    if (player.hook && !player.dead) { const sh = shoulder(player); drawHook(sh.x, sh.y, player.hook.x, player.hook.y, player.hook.gem); }
    for (const r of remotes.values()) if (r.hk && !r.dead) drawHook(r.x + 6, r.y + 11, r.hk[0], r.hk[1]);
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
    drawDmgNums();

    drawWater(vx0, vy0, vx1, vy1);
    Caves.drawGas(ctx, gasVents, time, particles);
    if (!player.dead && player.breath !== undefined && player.breath < BREATH) drawBreath();

    // lighting
    const sources = [];
    // every player has a faint glow so they never vanish in the dark; held torches/lanterns add more
    if (!player.dead) sources.push({ x: (player.x + 6) / TS, y: (player.y + 14) / TS, s: Math.max(0.42, heldLight()) });
    for (const r of remotes.values()) if (!r.dead) sources.push({ x: (r.x + 6) / TS, y: (r.y + 14) / TS, s: Math.max(0.42, r.lt || 0) });
    for (const p of projectiles) {
      if (p.k === "glowstick") sources.push({ x: p.x / TS, y: p.y / TS, s: 0.85 });
      if (p.k === "bomb") sources.push({ x: p.x / TS, y: p.y / TS, s: 0.35 });
      const pl = (PROJ[p.k] || {}).light || (p.fire ? 0.6 : 0);
      if (pl) sources.push({ x: p.x / TS, y: p.y / TS, s: pl });
    }
    if (!player.dead && player.burn > 0) sources.push({ x: (player.x + 6) / TS, y: (player.y + 14) / TS, s: 0.7 });
    for (const r of remotes.values()) if (!r.dead && r.bn) sources.push({ x: (r.x + 6) / TS, y: (r.y + 14) / TS, s: 0.7 });
    for (const l of lights) sources.push(l);
    if (mobs) for (const m of mobs.all()) { const L = Mobs.TYPES[m.type].light; if (L) sources.push({ x: (m.x + m.w / 2) / TS, y: (m.y + m.h / 2) / TS, s: L }); }
    weather.draw(ctx);
    lightRes = Lighting.compute(world, vx0, vy0, vx1, vy1, sources, Math.min(1, (0.45 + 0.55 * daylight()) * weather.dim()));
    Lighting.draw(ctx, lightRes, TS, world);
    drawWorldFog(vx0, vy0, vx1, vy1);
    drawFireGlows();
    if (hasEffect("spelunker") && !player.dead) drawSpelunker(vx0, vy0, vx1, vy1);
    weather.drawFlash(ctx, { x: vx0 * TS, y: vy0 * TS, w: (vx1 - vx0 + 1) * TS, h: (vy1 - vy0 + 1) * TS });
    // warm volcanic colour grade over the Underworld
    if (vy1 >= world.hellTop - 6) {
      const hy = Math.max(vy0, world.hellTop - 6);
      ctx.fillStyle = "rgba(255,96,32,0.07)";
      ctx.fillRect(vx0 * TS, hy * TS, (vx1 - vx0 + 1) * TS, (vy1 - hy + 1) * TS);
    }

    for (const f of flashes) {
      ctx.fillStyle = "rgba(255,255,255," + (f.t / 0.12 * 0.65) + ")";
      ctx.fillRect(f.x * TS, f.y * TS, TS, TS);
    }

    // cursor cell
    if (!player.dead && !UI.isInvOpen() && !(mapui && mapui.isOpen())) {
      const m = mouseWorld();
      const cx = Math.floor(m.x / TS), cy = Math.floor(m.y / TS);
      const it = heldItem();
      const h = it && it.tile === T.DOOR ? DOOR_H : 1;
      ctx.lineWidth = 2 / z;
      ctx.strokeStyle = inReach(cx, cy) ? (it && (it.kind === "hammer" || it.kind === "wall") ? "rgba(160,200,255,0.9)" : "rgba(255,255,255,0.8)") : "rgba(255,80,80,0.6)";
      ctx.strokeRect(cx * TS, (cy - h + 1) * TS, TS, TS * h);
    }
    drawOverlayText();
    if (mapui && mapui.isOpen()) { mapui.flush(); mapui.drawFull(ctx); }
  }

  // water: a translucent blue layer (drawn over players so they look submerged), shimmering surface line
  function drawWater(vx0, vy0, vx1, vy1) {
    const liq = world.liquid, tiles = world.tiles, Wd = world.W;
    for (let y = Math.max(0, vy0); y <= Math.min(world.H - 1, vy1); y++) for (let x = Math.max(0, vx0); x <= Math.min(Wd - 1, vx1); x++) {
      const v = liq[y * Wd + x];
      if (!(v & 16) || def(tiles[y * Wd + x]).solid) continue;
      const l = v & 15, full = y > 0 && (liq[(y - 1) * Wd + x] & 16) > 0;
      const h = full ? TS : Math.max(2, l * 2), top = y * TS + TS - h;
      ctx.fillStyle = "rgba(38,104,214,0.55)"; ctx.fillRect(x * TS, top, TS, h);
      if (!full) { ctx.fillStyle = "rgba(170,220,255," + (0.45 + 0.25 * Math.sin(time * 2.5 + x * 0.9)).toFixed(2) + ")"; ctx.fillRect(x * TS, top, TS, 1); }
    }
  }
  // breath bubbles above your head while under water
  function drawBreath() {
    const n = Math.ceil(player.breath / BREATH * 8);
    for (let i = 0; i < 8; i++) {
      const bx = Math.round(player.x + 6 - 16 + i * 4), by = Math.round(player.y - 10);
      ctx.fillStyle = i < n ? "#bfe6ff" : "rgba(80,90,110,0.6)";
      ctx.fillRect(bx, by, 3, 3);
      if (i < n) { ctx.fillStyle = "#ffffff"; ctx.fillRect(bx, by, 1, 1); }
    }
  }

  // warm orange halo around players carrying firelight, strongest at night and underground
  // (one radial gradient per glowing player, so it costs almost nothing)
  function drawFireGlows() {
    const list = [];
    if (!player.dead && fireLight() > 0) list.push([player.x + 6, player.y + 14, heldLight()]);
    for (const r of remotes.values()) if (!r.dead && r.fl) list.push([r.x + 6, r.y + 14, r.lt || 0.6]);
    if (!list.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y, s] of list) {
      if (!isFinite(x) || !isFinite(y)) continue;
      const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
      const under = ty > world.surface[Math.max(0, Math.min(world.W - 1, tx))] + 4;
      const dark = under ? 1 : 1 - daylight();
      if (dark < 0.05) continue;
      const rad = TS * (3 + 3.5 * s) * (1 + 0.04 * Math.sin(time * 11 + x));     // a gentle flicker
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, "rgba(255,150,50," + (0.30 * dark).toFixed(3) + ")");
      g.addColorStop(0.45, "rgba(255,110,30," + (0.12 * dark).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,90,20,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }

  // Spelunker Charm: ores, crystals and chests within ~30 tiles shimmer through the dark
  const SPELUNK = new Set([T.COPPER_ORE, T.IRON_ORE, T.SILVER_ORE, T.GOLD_ORE, T.MYTHRIL_ORE, T.HELLSTONE, T.CRYSTAL, T.CHEST, T.SHADOW_CHEST]);
  function drawSpelunker(vx0, vy0, vx1, vy1) {
    const pcx = (player.x + 6) / TS, pcy = (player.y + 14) / TS, Wd = world.W;
    const pulse = 0.22 + 0.12 * Math.sin(time * 4);
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      const id = world.tiles[y * Wd + x];
      if (!SPELUNK.has(id) || (x - pcx) ** 2 + (y - pcy) ** 2 > 900) continue;
      const c = def(id).chest ? "255,220,120" : "255,240,170";
      ctx.fillStyle = "rgba(" + c + "," + pulse.toFixed(3) + ")"; ctx.fillRect(x * TS, y * TS, TS, TS);
      ctx.fillStyle = "rgba(" + c + ",0.75)";
      ctx.fillRect(x * TS, y * TS, TS, 1); ctx.fillRect(x * TS, y * TS + TS - 1, TS, 1);
      ctx.fillRect(x * TS, y * TS, 1, TS); ctx.fillRect(x * TS + TS - 1, y * TS, 1, TS);
      const k = Math.floor(time * 3 + tileHash(x, y, 21) * 10);
      if (k % 4 === 0) { ctx.fillStyle = "#fffbe0"; ctx.fillRect(x * TS + 2 + (k * 5) % 12, y * TS + 2 + (k * 7) % 12, 1, 1); }
    }
  }

  // ---- trees, props: drawn every frame (they sway or reach outside their tile)
  const TREE_KIND = {};
  TREE_KIND[T.WOOD] = TREE_KIND[T.LEAVES] = "oak";
  TREE_KIND[T.BOREAL] = TREE_KIND[T.PINE_TOP] = "boreal";
  TREE_KIND[T.MAHOGANY] = TREE_KIND[T.JUNGLE_TOP] = "mahogany";
  TREE_KIND[T.CACTUS] = "cactus";
  const FLOWERS = ["flowerRed", "flowerYellow", "flowerBlue", "flowerPink", "flowerWhite"];
  const sameTree = (a, b) => TREE_KIND[a] && TREE_KIND[a] === TREE_KIND[b];
  function drawFlipped(img, x, y, flip) {
    if (!flip) { ctx.drawImage(img, Math.round(x), Math.round(y)); return; }
    ctx.save(); ctx.translate(Math.round(x) + img.width, Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); ctx.restore();
  }
  function drawTreeExtras(vx0, vy0, vx1, vy1) {
    const Wd = world.W, tiles = world.tiles;
    for (let y = Math.max(1, vy0 - 1); y <= Math.min(world.H - 2, vy1 + 1); y++) {
      for (let x = Math.max(1, vx0 - 2); x <= Math.min(Wd - 2, vx1 + 2); x++) {
        const id = tiles[y * Wd + x], kind = TREE_KIND[id];
        if (!kind || def(id).crown) continue;
        const below = tiles[(y + 1) * Wd + x], above = tiles[(y - 1) * Wd + x];
        const px = x * TS, py = y * TS;
        if (kind !== "cactus" && def(below).solid) {
          // root flare: middle always, sides only where the ground is level
          const img = images[kind + "Roots"];
          ctx.drawImage(img, 8, 0, 16, 8, px, py + 8, 16, 8);
          if (isSolid(x - 1, y + 1) && !isSolid(x - 1, y)) ctx.drawImage(img, 0, 0, 8, 8, px - 8, py + 8, 8, 8);
          if (isSolid(x + 1, y + 1) && !isSolid(x + 1, y)) ctx.drawImage(img, 24, 0, 8, 8, px + 16, py + 8, 8, 8);
          continue;
        }
        if (!sameTree(below, id) || !sameTree(above, id)) continue;
        const h = tileHash(x, y, 7);
        if (kind === "cactus") {
          if (h < 0.34 && tileHash(x, y + 1, 7) >= 0.34) {          // an arm here (never two stacked)
            const side = tileHash(x, y, 8) < 0.5 ? -1 : 1;
            if (!isSolid(x + side, y) && !isSolid(x + side, y - 1)) drawFlipped(images.cactusArm, side > 0 ? px + 11 : px + 5 - 16, py - 8, side < 0);
          }
          continue;
        }
        if (h > 0.2 || !sameTree(tiles[(y + 2) * Wd + x], id)) continue;
        const side = tileHash(x, y, 9) < 0.5 ? -1 : 1;
        if (isSolid(x + side, y)) continue;
        const img = kind === "oak" ? images.oakBranch : kind === "mahogany" ? images.jungleBranch : images.borealTwig;
        const dy = kind === "mahogany" ? -2 : kind === "oak" ? 2 : 5;
        drawFlipped(img, side > 0 ? px + 13 : px + 3 - img.width, py + dy, side < 0);
      }
    }
  }
  let canopyBuf = new Float32Array(4 * 96);
  function drawCanopies(vx0, vy0, vx1, vy1) {
    const Wd = world.W, tiles = world.tiles;
    const wet = weather.active();
    let cn = 0;
    // while it rains, remember each crown's shape so the rain lands on the leaves (x0, x1, top, droop at the edges)
    const keep = (img, dx, dy, pine) => {
      if (!wet || cn >= canopyBuf.length) return;
      canopyBuf[cn++] = dx + img.width * 0.12; canopyBuf[cn++] = dx + img.width * 0.88;
      canopyBuf[cn++] = dy + img.height * (pine ? 0.04 : 0.1); canopyBuf[cn++] = img.height * (pine ? 0.75 : 0.35);
    };
    for (let y = Math.max(0, vy0 - 7); y <= Math.min(world.H - 1, vy1 + 4); y++) {
      for (let x = Math.max(0, vx0 - 3); x <= Math.min(Wd - 1, vx1 + 3); x++) {
        const c = def(tiles[y * Wd + x]).crown;
        if (!c) continue;
        const v = tileHash(x, y, 11), flip = tileHash(x, y, 12) < 0.5;
        const cx = x * TS + 8;
        if (c === "oak") { const img = v < 0.5 ? images.oakCanopy : images.oakCanopy2; drawFlipped(img, cx - img.width / 2, y * TS + 18 - img.height, flip); keep(img, cx - img.width / 2, y * TS + 18 - img.height); }
        else if (c === "pine") { const img = v < 0.5 ? images.pineCanopy : images.pineCanopy2; drawFlipped(img, cx - img.width / 2, y * TS - 10, flip); keep(img, cx - img.width / 2, y * TS - 10, true); }
        else if (c === "jungle") { const img = v < 0.5 ? images.jungleCanopy : images.jungleCanopy2; drawFlipped(img, cx - img.width / 2, y * TS - 24, flip); keep(img, cx - img.width / 2, y * TS - 24); }
      }
    }
    weather.setCanopies(canopyBuf, cn);
  }
  // closed: a full panel in its frame · open: frame on the hinge side + the panel swung out (decorative only)
  function drawDoor(id, d, x, y) {
    const top = (y - DOOR_H + 1) * TS;
    if (!d.open) { ctx.drawImage(images.doorClosed, x * TS, top); return; }
    const img = images.doorOpen;
    drawFlipped(img, d.open > 0 ? x * TS : x * TS + TS - img.width, top, d.open < 0);
  }
  // ground props sway in the wind and bend away from players walking through them
  function drawProp(id, d, x, y) {
    const px = x * TS, py = y * TS;
    if (id === T.LOG_R) return;
    if (id === T.LOG) { ctx.drawImage(images.log, px, py); return; }
    const img = id === T.FLOWER ? images[FLOWERS[Math.floor(tileHash(x, y, 13) * FLOWERS.length)]] : images[d.tex];
    if (!img) return;
    if (!d.sway) { ctx.drawImage(img, px, py, TS, TS); return; }
    let off = Math.sin(time * 1.7 + x * 0.9) * 1.1;
    const push = (bx, by, bw, bh) => {
      if (by + bh <= py || by >= py + TS) return;
      const dx = (px + 8) - (bx + bw / 2);
      if (Math.abs(dx) < 11) off += Math.sign(dx || 1) * 3 * (1 - Math.abs(dx) / 11);
    };
    if (!player.dead) push(player.x, player.y, player.w, player.h);
    for (const r of remotes.values()) if (!r.dead) push(r.x, r.y, 12, 28);
    const hang = !!d.hang;
    for (let k = 0; k < 4; k++) {
      const f = hang ? (k + 1) / 4 : (4 - k) / 4;            // the free end moves the most
      ctx.drawImage(img, 0, k * 4, 16, 4, px + Math.round(off * f), py + k * 4, TS, 4);
    }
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
    drawTeammateWaypoints(z);
    drawBossBar();
    if (flashT > 0) { ctx.fillStyle = "rgba(255,255,255," + Math.min(0.85, flashT * 2.6).toFixed(3) + ")"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    if (settings.help && !mobileControlsEnabled) ctx.fillText(LaptopMode.enabled()
      ? "LAPTOP  A/D move  Space jump  hold Shift use  hold C place/open  swipe or 1-0 pick  pinch zoom  F hook  E inventory  M map  Esc settings"
      : "A/D move  W/Space jump  S drop  W/S climb  1-0/wheel pick  LMB use  RMB place/open chest  Q throw item  F hook  E inventory  M map  H heal  N mana  Esc settings", 12, canvas.height - 32);
  }

  // ---------------------------------------------------------------- loop
  let lastTime = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.5) { fps = Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
    // hit-stop: the world nearly freezes for a split second on big impacts (local only)
    let sdt = dt;
    if (hitStop > 0) { hitStop -= dt; sdt = dt * 0.08; }
    if (running) { update(sdt); render(); }
    requestAnimationFrame(frame);
  }
  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; ctx.imageSmoothingEnabled = false; }

  function startGame() {
    ui.overlay.classList.add("hidden");
    if (pendingPlayerImport) {
      inv = pendingPlayerImport.inv.map((s) => s && { id: s.id, n: s.n });
      for (const k in equip) equip[k] = pendingPlayerImport.equip[k] && { id: pendingPlayerImport.equip[k].id, n: pendingPlayerImport.equip[k].n };
      sel = pendingPlayerImport.sel;
      profile = pendingPlayerImport.profile;
      if (pendingPlayerImport.name) profile.name = pendingPlayerImport.name;
      player.name = profile.name || player.name;
      Character.save(profile);
      ui.name.value = player.name;
    } else {
      inv = new Array(INV_SIZE).fill(null);
      for (const k in equip) equip[k] = null;
      Items.START_INVENTORY.forEach(([id, n]) => addItem(id, n));
      sel = 0;
    }
    G.inv = inv;
    player.hp = player.maxHp; player.dead = false; player.iframes = 0; player.breath = BREATH;
    mobs = Mobs.create(mobApi, world.seed);
    caveDirector = Caves.director({
      world: () => world, players: () => mobApi.players(), mobs, getTile, getWall, isSolid, isDay: () => isDay(),
      rng: Math.random, announce: (text) => { toast(text); addChatLine(text, "system"); if (net && net.connected()) net.sendMsg(text); }
    });
    player.cart = null;
    minions = Minions.create({ player, mobs: () => mobs.all(), hitMob, rectHitsSolid, fire: fireFrom, particles, TS });
    weather.reset();
    spawnPlayer();
    running = true;
    if (mobileControls) mobileControls.classList.remove("hidden");
    UI.init(G);
    changed();
    LaptopMode.start((on) => toast(on ? "Laptop controls ON: hold Shift to use, hold C to place / open. Change it in Settings (Esc)."
                                      : "OK, normal mouse controls. You can turn laptop controls on in Settings (Esc)."), mobileControlsEnabled);
  }

  // object the UI works with
  const G = {
    get images() { return images; }, inv, equip, ingCount,
    get sel() { return sel; }, select: (i) => { sel = i; changed(); },
    defense, nearStations, recipeList, count, craft, changed, toast,
    addItem: (id, n) => addItem(id, n), settings,
    get multiplayer() { return multiplayer; },
    get inviteUrl() {
      if (!multiplayer || !net || !net.connected()) return "";
      const url = new URL("./redirect", location.href);
      url.search = encodeURIComponent(net.roomName);
      return url.href;
    },
    dropItem: (id, n) => dropItem(id, n, player.facing),
    get trash() { return trash; }, set trash(v) { trash = v; },
    setSetting(k, v) {
      if (k === "mapReveal" && multiplayer && v) {
        settings.mapReveal = false;
        document.getElementById("mapReveal").checked = false;
        toast("Map reveal is disabled in multiplayer.");
        return;
      }
      settings[k] = v;
      localStorage.setItem("freeraria-settings", JSON.stringify({ zoom: settings.zoom, help: settings.help, mapReveal: settings.mapReveal }));
      if (k === "pvp") { toast(v ? "PvP is ON. You can hurt (and be hurt by) other PvP players." : "PvP is OFF"); if (net) net.sendMsg(player.name + (v ? " turned PvP on" : " turned PvP off")); }
    },
    downloadWorld: () => downloadSave("frworld", () => {
      if (mapui) mapui.save();
      return SaveFiles.encodeWorld(worldForSync());
    }),
    downloadPlayer: () => downloadSave("frplayer", () => SaveFiles.encodePlayer({
      inv, equip, sel, profile, name: player.name
    })),
    testCabin: singlePlayerTest(testCabin), testKit: singlePlayerTest(testKit), skipTime: singlePlayerTest(skipTime),
    toHell: singlePlayerTest(toHell), testGear: singlePlayerTest(testGear),
    setWeather: singlePlayerTest((k) => weather.set(k)),
    testBossRoom: singlePlayerTest(testBossRoom), testSanctum: singlePlayerTest(testSanctum),
    customize: () => Character.openEditor(),
    get laptop() { return LaptopMode.enabled(); },
    setLaptop: (on) => { LaptopMode.set(on); toast(on ? "Laptop controls ON: hold Shift to use, hold C to place / open, smart cursor mining" : "Laptop controls OFF"); },
    get music() { return music; },
    toggleMap: () => { if (mapui && running) mapui.toggle(playerCenter(), canvas); }
  };

  function singlePlayerTest(action) {
    return (...args) => {
      if (multiplayer) { toast("Testing cheats are only available in Solo Offline Test."); return; }
      return action(...args);
    };
  }

  async function downloadSave(extension, createBlob) {
    try {
      const blob = await createBlob();
      const url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = "freeraria-save." + extension;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Downloaded " + extension + " save");
    } catch (e) {
      toast("Could not export save: " + e.message);
    }
  }

  // ---------------------------------------------------------------- network glue
  function sendLook() { if (net && net.connected()) net.sendLook(Character.toNet(profile)); }
  function remoteFor(actor) {
    let r = remotes.get(actor);
    if (!r) {
      r = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, w: 12, h: 28, facing: 1, name: "Player " + actor, held: "", look: null, as: 0, hk: 0, anim: null,
            color: PLAYER_COLORS[(actor - 1) % PLAYER_COLORS.length], swing: null, walk: 0, hurt: 0, fresh: true,
            hp: 100, dead: false, pvp: false, ar: ["", "", ""], lt: 0, bn: 0 };
      remotes.set(actor, r);
    }
    return r;
  }

  function connect(mode) {
    const name = (ui.name.value || "").trim().slice(0, 14) || "Player";
    localStorage.setItem("freeraria-name", name);
    profile.name = name; Character.save(profile);
    player.name = name;
    let room = (ui.room.value || "").trim();
    if (mode === "create" && !room) { room = "FR" + Math.floor(1000 + Math.random() * 9000); ui.room.value = room; }
    if (mode === "join" && !room) { setStatus("Type the room name you want to join."); return; }
    setMultiplayerSession(true);
    if (settings.mapReveal) G.setSetting("mapReveal", false);
    setButtons(false);
    const seed = seedFromText(ui.seed.value);
    if (net) net.leave();
    remotes.clear();

    net = Net.create({
      onStatus: setStatus,
      onFail: () => { hostImportedWorld = false; if (!running) setButtons(true); },
      onReady: (info) => {
        player.color = PLAYER_COLORS[(net.actorNr - 1) % PLAYER_COLORS.length];
        if (info.host) {
          if (hostImportedWorld && pendingWorldImport) { buildSavedWorld(pendingWorldImport); pendingWorldImport = null; }
          else buildWorld(seed, [], [], [], null);
          hostImportedWorld = false;
        }
        startGame();
        sendLook();
        toast(info.host ? "Room \"" + info.room + "\" created. Click the room code (top right) to copy it." : "Joined room \"" + info.room + "\"");
      },
      onWorld: (c) => buildWorld(c.seed, c.mods || [], c.wmods || [], c.lmods || [], c.ex || "", c.W, c.H, c.ct || [], c.dr || [], c.clock, c.mk || [], c.bd || [], [1, 2, 3, 4].includes(c.gen) ? c.gen : 2),
      getWorldForSync: worldForSync,
      onState: (actor, d) => {
        if (!running) return;
        const r = remoteFor(actor);
        r.tx = d.x; r.ty = d.y; r.snapT = 0; r.vx = d.vx || 0; r.vy = d.vy || 0; r.facing = d.f || 1;
        r.held = d.h || ""; r.lt = d.lt || 0; r.fl = d.fl ? 1 : 0; r.pvp = !!d.pvp; r.ar = Array.isArray(d.ar) ? d.ar : ["", "", ""];
        const newHp = d.hp === undefined ? 100 : d.hp;
        if (newHp < r.hp && !d.dead && !r.dead && !r.fresh) spawnDmg(r.x + 6, r.y - 4, r.hp - newHp, "player");   // a teammate got hurt
        r.hp = newHp; r.dead = !!d.dead; r.ac = d.ac || []; r.bn = d.bn || 0;
        r.as = d.as | 0; r.hk = Array.isArray(d.hk) && d.hk.length === 3 ? d.hk : 0; r.mc = d.mc ? 1 : 0; r.cp = d.cp ? 1 : 0;
        r.mn = Array.isArray(d.mn) ? d.mn.slice(0, 6) : 0;
        if (d.tod !== undefined && actor === net.masterActor()) setClock(d.tod);
        if (d.wx !== undefined && actor === net.masterActor()) weather.set(d.wx);
        if (d.n) r.name = ChatFilter.cleanName(String(d.n).slice(0, 14));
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
        r.swing = { kind: d.k, aim: d.a, facing: d.f, t: 0, dur: d.d || 0.25, icon: images[d.i] ? d.i : "woodPick", size: d.s || 1, reach: d.r || 0, fire: !!d.fi };
      },
      onDamage: (d) => {
        if (d.t !== net.actorNr || !settings.pvp) return;
        applyDamage(d.dmg, d.kx, d.ky, d.by, d.b);
      },
      onProj: (actor, p) => spawnProj({ k: p.k, x: p.x, y: p.y, vx: p.vx, vy: p.vy, icon: p.i || "", range: p.r || 0.45, owner: actor,
                                        fire: p.i === "flamarang" }, false),
      onLiquid: (list) => { if (liquids && !net.isMaster()) { liquids.apply(list); if (mapui) for (const [i] of list) mapui.markIndex(i); } },
      onMsg: (text, actor, kind) => {
        if (actor === net.actorNr) return;
        const fr = ChatFilter.check(String(text).slice(0, 180));    // these can contain player names
        if (!fr.ok) return;
        text = fr.text;
        if (kind === "boss" || kind === "death") addChatLine(String(text).slice(0, 180), kind);
        else toast(text);
      },
      onChatReq: (text, actor) => { if (net.isMaster()) relayChat(actor, text); },
      onChat: (c, actor) => {
        if (!c || typeof c.text !== "string" || actor !== net.masterActor()) return;   // only the host relays chat
        const a = c.a | 0;
        if (a === net.actorNr) return;
        const r = ChatFilter.check(c.text);
        if (!r.ok) return;
        const name = ChatFilter.cleanName((remotes.get(a) || {}).name || "Player " + a);
        addChatLine(name + ": " + r.text, "player");
      },
      onMobs: (list) => { if (mobs && !net.isMaster()) mobs.applySnapshot(list); },
      onMobHit: (h, actor) => { if (!mobs || !net.isMaster()) return; const res = mobs.hit(h.id, h.dmg, h.kx, h.ky); if (res) mobDied(res, actor); },
      onMobDie: (msg) => { if (mobs) onMobDie(msg); },
      onTime: (t) => { setClock(t); toast(isDay() ? "Time skipped to day" : "Time skipped to night"); },
      onPeerJoin: () => { toast("A player is joining..."); sendLook(); },
      onLook: (actor, lk) => { remoteFor(actor).look = Character.fromNet(lk); },
      onChest: (c) => {
        if (!chests || !world) return;
        chests.setSlot(c.i, c.s, c.v);
        if (openBox === c.i) UI.refresh();
      },
      onChestLock: (c, actor) => {
        if (!chests) return;
        if (c.o) {
          // both opened it at the same moment: the lower actor number keeps it
          if (openBox === c.i && actor < myActor()) { closeBox(); toast((remotes.get(actor) || {}).name + " opened that chest first", "chestbusy"); }
          if (openBox !== c.i) chests.lock(c.i, actor);
        } else chests.unlock(c.i, actor);
      },
      onDrop: (d, actor) => {
        if (!drops || !Array.isArray(d)) return;
        drops.add({ id: d[0], item: d[1], n: d[2], x: d[3], y: d[4], vx: d[5], vy: d[6], owner: d[7], cd: d[7] === myActor() ? 1.5 : 0.6 });
      },
      onDropReq: (id, actor) => { if (drops && net.isMaster()) takeDrop(id, actor); },
      onShrinePull: (p, actor) => { if (world && net.isMaster()) shrinePull(p.x | 0, p.y | 0, actor); },
      onShrineGive: (g) => { if (world) onShrineGive(g); },
      onMapMark: (m, actor) => {
        if (mapui && mapui.addMarker(m.x, m.y, m.k)) toast(((remotes.get(actor) || {}).name || "A teammate") + " pinned " + (m.k === "sanctum" ? "the Hell Sanctum" : "a Sword Shrine") + " on the map (M)");
      },
      onBossFlag: (f) => { if (f && typeof f.b === "string") bossDefeated.add(f.b); },
      onAltarPlace: (p, actor) => { if (world && net.isMaster()) altarPlace(p.x | 0, p.y | 0, actor); },
      onAltarOk: (g) => { if (world) onAltarOk(g); },
      onRitual: (r) => { if (world) onRitual(r); },
      onEyeSummon: (p) => { if (world && net.isMaster()) summonBoss(p.b === "boneColossus" || p.b === "puppeteer" ? p.b : "giantEye", p.x | 0, p.y | 0); },
      onLiquidEdit: (e) => {
        if (!liquids || !net.isMaster() || !inb(e.x | 0, e.y | 0)) return;
        const v = e.v | 0;
        if (v === 0 || (v >= 1 && v <= 8) || (v >= 17 && v <= 24)) liquids.set(e.x | 0, e.y | 0, v);
      },
      onDropTake: (t) => {
        if (!drops) return;
        drops.remove(t.id);
        if (t.a === myActor() && ITEMS[t.i] && t.n > 0) gotDrop(t.i, t.n);
      },
      onPeerLeave: (actor) => { const r = remotes.get(actor); toast((r ? r.name : "A player") + " left the room"); remotes.delete(actor); if (chests) chests.unlockActor(actor); },
      onDisconnect: () => { if (running) toast("Disconnected from Photon. You can keep playing offline."); else setButtons(true); }
    });
    net.start(mode, room);
  }

  function setStatus(t) { ui.status.textContent = t; }
  function livingSpectators() { return [...remotes.entries()].filter(([, r]) => !r.dead).sort(([a], [b]) => a - b); }
  function syncSpectatorPanel(show) {
    const panel = document.getElementById("spectatorPanel");
    if (!panel) return;
    panel.classList.toggle("hidden", !show);
    if (!show) return;
    const players = livingSpectators();
    const current = players.find(([, r]) => r === remotes.get(spectatorActor));
    if (!current && players.length) spectatorActor = players[0][0];
    const target = remotes.get(spectatorActor);
    document.getElementById("spectatorName").textContent = target && !target.dead
      ? "Spectating " + target.name
      : "No living players to spectate";
    document.getElementById("spectatorPrevious").disabled = players.length < 2;
    document.getElementById("spectatorNext").disabled = players.length < 2;
  }
  function cycleSpectator(direction) {
    const players = livingSpectators();
    if (!players.length) { spectatorActor = 0; syncSpectatorPanel(player.dead); return; }
    const index = players.findIndex(([actor]) => actor === spectatorActor);
    spectatorActor = players[(index + direction + players.length) % players.length][0];
    syncSpectatorPanel(player.dead);
  }
  function setButtons(on) {
    const online = on && Net.available() && Net.isConfigured();
    ui.create.disabled = !online; ui.join.disabled = !online; ui.solo.disabled = !on;
  }

  // ---------------------------------------------------------------- input
  window.addEventListener("keydown", (e) => {
    if (Character.isEditorOpen()) { if (e.code === "Escape") Character.closeEditor(); return; }
    if (!running) return;
    if (document.activeElement && document.activeElement.tagName === "INPUT" && document.activeElement.type !== "checkbox" && document.activeElement.type !== "range") return;
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true;
    if (LaptopMode.enabled() && !e.repeat) {                  // laptop controls: keys instead of holding touchpad buttons
      if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !UI.isInvOpen()) { laptopUse = true; mouse.left = true; mouse.leftPressed = true; }
      if (e.code === "KeyC") { laptopAlt = true; mouse.right = true; mouse.rightPressed = true; }
    }
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (/^Digit[0-9]$/.test(e.code)) { const n = +e.code.slice(5); sel = n === 0 ? 9 : n - 1; changed(); }
    if (e.code === "KeyE" && !e.repeat) {                     // next to a shopkeeper: trade; otherwise the inventory
      const npc = !UI.isInvOpen() && running ? npcNear(3.5) : null;
      if (npc) openShop(npc); else UI.toggleInventory();
    }
    const mapOpen = mapui && mapui.isOpen();
    if (e.code === "Escape") {
      if (mapOpen) mapui.close();
      else if (UI.isInvOpen()) UI.toggleInventory(false);
      else UI.setSettings(!UI.isSettingsOpen());
    }
    if (e.code === "KeyM" && !e.repeat) G.toggleMap();
    if (e.code === "KeyF" && !e.repeat) fireHook();
    if (e.code === "KeyQ" && !e.repeat) { if (UI.isInvOpen() && UI.heldStack()) { const h = UI.takeHeld(); dropItem(h.id, h.n, player.facing); } else dropSelected(); }
    if (e.code === "KeyH" && !e.repeat && !player.dead) quickHeal();
    if (e.code === "KeyN" && !e.repeat && !player.dead) quickMana();
    if (e.key === "=" || e.key === "+") { if (mapOpen) mapui.zoom(canvas, 1.25); else G.setSetting("zoom", Math.min(6, settings.zoom + 1)); }
    if (e.key === "-" || e.key === "_") { if (mapOpen) mapui.zoom(canvas, 1 / 1.25); else G.setSetting("zoom", Math.max(1, settings.zoom - 1)); }
    if (e.code === "KeyR" && !e.repeat && !player.dead && !multiplayer) spawnPlayer();   // test shortcut: solo only
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && laptopUse) { laptopUse = false; mouse.left = false; }
    if (e.code === "KeyC" && laptopAlt) { laptopAlt = false; mouse.right = false; }
  });
  let laptopUse = false, laptopAlt = false;
  window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; laptopUse = laptopAlt = false; clearMobileInput(); });

  canvas.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; if (mapui) mapui.onMouseMove(e, canvas); });
  canvas.addEventListener("mousedown", (e) => {
    if (mobileControlsEnabled || document.body.classList.contains("mobile-device")) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (mapui && e.button === 0 && mapui.onMouseDown(e, canvas)) return;   // dragging the big map
    if (UI.isInvOpen() && UI.heldStack()) {                                // throw the carried stack toward the click
      const h = UI.takeHeld(), m = mouseWorld();
      dropItem(h.id, h.n, m.x < player.x + 6 ? -1 : 1);
      return;
    }
    if (UI.isSettingsOpen()) UI.setSettings(false);
    if (e.button === 0) { mouse.left = true; mouse.leftPressed = true; }
    if (e.button === 2) { mouse.right = true; mouse.rightPressed = true; }
  });
  window.addEventListener("mouseup", (e) => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; if (mapui) mapui.onMouseUp(); });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (mapui && mapui.onWheel(e, canvas)) return;                          // zoom the big map
    const w = LaptopMode.wheel(e);                                          // mouse notches and touchpad swipes
    if (!running) return;
    if (w.zoom) G.setSetting("zoom", clamp(settings.zoom + w.zoom, 1, 6));   // touchpad pinch zooms the game
    if (w.hotbar) { sel = (sel + w.hotbar + HOTBAR) % HOTBAR; changed(); }
  }, { passive: false });

  if (mobileControls) {
    mobileControls.querySelectorAll("[data-control]").forEach((button) => {
      button.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        mobilePointers.set(e.pointerId, button.dataset.control);
        updateMobileKeys();
        button.setPointerCapture(e.pointerId);
      });
      const release = (e) => {
        if (!mobilePointers.delete(e.pointerId)) return;
        updateMobileKeys();
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    });

    const jumpButton = document.getElementById("mobileJump");
    jumpButton.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      mobilePointers.set(e.pointerId, "jump");
      updateMobileKeys();
      jumpButton.setPointerCapture(e.pointerId);
    });
    const releaseJump = (e) => {
      if (!mobilePointers.delete(e.pointerId)) return;
      updateMobileKeys();
    };
    jumpButton.addEventListener("pointerup", releaseJump);
    jumpButton.addEventListener("pointercancel", releaseJump);
    jumpButton.addEventListener("lostpointercapture", releaseJump);

    document.getElementById("mobileInventory").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (running) UI.toggleInventory();
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" && !(e.pointerType === "mouse" && document.body.classList.contains("mobile-device"))) return;
      e.preventDefault();
      if (touchPress) return;
      canvas.setPointerCapture(e.pointerId);
      if (mapui && mapui.isOpen()) {
        mapui.onMouseDown(e, canvas);
        touchPress = { id: e.pointerId, mode: "map" };
        return;
      }
      if (!running || UI.isInvOpen() || UI.isSettingsOpen()) return;

      const target = touchTarget(e.clientX, e.clientY);
      if (pendingTouchTap) {
        const sameInteractive = Date.now() - pendingTouchTap.time <= MOBILE_TAP_MS &&
          target.interactive && pendingTouchTap.interactive &&
          target.tx === pendingTouchTap.tx && target.ty === pendingTouchTap.ty;
        if (sameInteractive) {
          clearTimeout(pendingTouchTap.timer);
          pendingTouchTap = null;
          useTouchTarget(e.clientX, e.clientY, true, false);
          touchPress = { id: e.pointerId, mode: "double" };
          return;
        }
        finishPendingTouchTap();
      }

      touchPress = { id: e.pointerId, mode: "world", x: e.clientX, y: e.clientY, activated: false };
      touchPress.holdTimer = setTimeout(() => {
        if (!touchPress || touchPress.id !== e.pointerId) return;
        touchPress.activated = true;
        useTouchTarget(touchPress.x, touchPress.y, false, true);
      }, MOBILE_HOLD_MS);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!touchPress || touchPress.id !== e.pointerId) return;
      if (touchPress.mode === "map") { if (mapui) mapui.onMouseMove(e, canvas); return; }
      if (touchPress.mode !== "world") return;
      touchPress.x = e.clientX; touchPress.y = e.clientY;
      mouse.x = e.clientX; mouse.y = e.clientY;
    });
    const endTouch = (e) => {
      if (!touchPress || touchPress.id !== e.pointerId) return;
      e.preventDefault();
      const press = touchPress;
      touchPress = null;
      if (press.holdTimer) clearTimeout(press.holdTimer);
      if (press.mode === "map") { if (mapui) mapui.onMouseUp(); return; }
      if (press.mode === "double") return;
      if (press.activated) { mouse.left = false; return; }

      const target = touchTarget(e.clientX, e.clientY);
      const pending = {
        x: e.clientX, y: e.clientY, tx: target.tx, ty: target.ty,
        interactive: target.interactive, time: Date.now(), timer: null
      };
      pending.timer = setTimeout(() => {
        if (pendingTouchTap === pending) finishPendingTouchTap();
      }, MOBILE_TAP_MS);
      pendingTouchTap = pending;
    };
    canvas.addEventListener("pointerup", endTouch);
    canvas.addEventListener("pointercancel", (e) => {
      if (!touchPress || touchPress.id !== e.pointerId) return;
      if (touchPress.holdTimer) clearTimeout(touchPress.holdTimer);
      if (touchPress.mode === "map" && mapui) mapui.onMouseUp();
      touchPress = null;
      mouse.left = false;
    });
  }

  ui.create.addEventListener("click", () => connect("create"));
  ui.join.addEventListener("click", () => connect("join"));
  ui.solo.addEventListener("click", () => {
    if (net) { net.leave(); net = null; }
    setMultiplayerSession(false);
    player.name = (ui.name.value || "").trim().slice(0, 14) || "Player";
    profile.name = player.name; Character.save(profile);
    player.color = PLAYER_COLORS[0];
    buildWorld(seedFromText(ui.seed.value), [], [], [], null);
    startGame();
    toast("Solo offline test. Seed " + world.seed);
  });
  const worldFileInput = document.getElementById("worldFileInput");
  const playerFileInput = document.getElementById("playerFileInput");
  const worldImportStatus = document.getElementById("worldImportStatus");
  const playerImportStatus = document.getElementById("playerImportStatus");
  document.getElementById("btnImportWorld").addEventListener("click", () => worldFileInput.click());
  document.getElementById("btnImportPlayer").addEventListener("click", () => playerFileInput.click());
  worldFileInput.addEventListener("change", async () => {
    const file = worldFileInput.files && worldFileInput.files[0];
    worldFileInput.value = "";
    if (!file) return;
    worldImportStatus.textContent = "Reading world file...";
    try {
      pendingWorldImport = await SaveFiles.decodeWorld(file);
      worldImportStatus.textContent = "Loaded " + pendingWorldImport.W + " × " + pendingWorldImport.H + " world. Choose solo play or host it.";
      document.getElementById("importedWorldActions").classList.remove("hidden");
    } catch (e) {
      pendingWorldImport = null;
      document.getElementById("importedWorldActions").classList.add("hidden");
      worldImportStatus.textContent = "Import failed: " + e.message;
    }
  });
  playerFileInput.addEventListener("change", async () => {
    const file = playerFileInput.files && playerFileInput.files[0];
    playerFileInput.value = "";
    if (!file) return;
    playerImportStatus.textContent = "Reading player file...";
    try {
      pendingPlayerImport = await SaveFiles.decodePlayer(file);
      profile = pendingPlayerImport.profile;
      if (pendingPlayerImport.name) profile.name = pendingPlayerImport.name;
      ui.name.value = profile.name;
      Character.save(profile);
      playerImportStatus.textContent = "Loaded inventory, hotbar, equipment and accessories for your next world.";
    } catch (e) {
      pendingPlayerImport = null;
      playerImportStatus.textContent = "Import failed: " + e.message;
    }
  });
  document.getElementById("btnPlayImported").addEventListener("click", () => {
    if (!images) { worldImportStatus.textContent = "The game is still loading. Try again in a moment."; return; }
    if (!pendingWorldImport) return;
    if (net) { net.leave(); net = null; }
    setMultiplayerSession(false);
    remotes.clear();
    player.name = (ui.name.value || "").trim().slice(0, 14) || "Player";
    buildSavedWorld(pendingWorldImport);
    pendingWorldImport = null;
    startGame();
    toast("Imported world loaded. Seed " + world.seed);
  });
  document.getElementById("btnHostImported").addEventListener("click", () => {
    if (!images) { worldImportStatus.textContent = "The game is still loading. Try again in a moment."; return; }
    if (!pendingWorldImport) return;
    hostImportedWorld = true;
    connect("create");
  });
  document.getElementById("spectatorPrevious").addEventListener("click", () => cycleSpectator(-1));
  document.getElementById("spectatorNext").addEventListener("click", () => cycleSpectator(1));

  // ---------------------------------------------------------------- boot
  window.addEventListener("resize", resize);
  resize();
  ui.name.value = profile.name;
  if (autoJoinInvite) {
    ui.room.value = inviteRoom.slice(0, 20);
    ui.name.value = (inviteName || profile.name || "").slice(0, 14);
  }
  // character customization (title screen button and Settings button)
  let lookTimer = null;
  Character.initEditor({
    get: () => profile,
    set: (p) => {
      profile = p; Character.save(p);
      ui.name.value = p.name;
      if (running && p.name) player.name = p.name;
      clearTimeout(lookTimer); lookTimer = setTimeout(sendLook, 250);       // don't flood the room while dragging a colour
    }
  });
  document.getElementById("btnCustomize").addEventListener("click", () => Character.openEditor());
  ui.name.addEventListener("input", () => { profile.name = (ui.name.value || "").trim().slice(0, 14); Character.save(profile); });
  setButtons(false);
  setStatus("Loading textures...");
  window.addEventListener("beforeunload", () => { if (mapui) mapui.save(); });
  Assets.loadAll().then(({ images: imgs, missing }) => {
    images = imgs;
    Backdrop.init(images);
    setButtons(true);
    if (!Net.available()) setStatus("Photon SDK couldn't load (offline?). Solo Offline Test still works.");
    else if (!Net.isConfigured()) setStatus("Add your Photon App ID to config.js for online play. Solo works now.");
    else setStatus(missing.length ? "Missing textures: " + missing.join(", ") + " (placeholders used)" : "Ready.");
    requestAnimationFrame(frame);
    if (autoJoinInvite) connect("join");
  });

  // debug / test hook (also lets tests advance the game while the tab is hidden)
  // the debug / test API (used for testing in the browser console): Solo Offline Test only.
  // In an online room every property reads as undefined.
  const debugApi = {
    get world() { return world; }, player, remotes, mods, wmods, cam, settings, equip,
    get inv() { return inv; }, get sel() { return sel; }, set sel(v) { sel = v; changed(); },
    get net() { return net; }, get images() { return images; }, projectiles,
    give, count, craft: (id) => craft(RECIPES.find((r) => r.out === id)), nearStations, defense,
    get mobs() { return mobs; }, get tod() { return tod; }, set tod(v) { tod = v; }, isDay: () => isDay(), openChest: (x, y) => openChest(x, y),
    get liquids() { return liquids; }, toHell, PROJ, setBonus, dmgMult, pullSword, get music() { return music; }, summonEye: (x, y) => summonEye(x, y),
    get map() { return mapui; }, get chunks() { return chunks; }, get days() { return days; }, set days(v) { days = v; },
    biomeAt: (tx) => Biomes.at(world, tx), ingCount, breakTile, tryPlaceTile, setTile, getTile, setDoor, doorBase, updateDoors,
    fireHook, get profile() { return profile; }, get drops() { return drops; }, get chests() { return chests; },
    dropItem, dropSelected, openStorage, get openBox() { return openBox; }, get trash() { return trash; },
    spawnMob(type, dx, dy) { return mobs.spawn(type, player.x + (dx || 0) * TS, player.y + (dy || 0) * TS); },
    get caveDirector() { return caveDirector; }, mountCart, crackGeode, hookItem, get minions() { return minions; }, minionSlots,
    get bossDefeated() { return bossDefeated; }, get weather() { return weather; }, useSummon, hitMob, get bossInfo() { return bossInfo(); },
    step(frames) { for (let i = 0; i < (frames || 1); i++) update(1 / 60); render(); }
  }
  window.Freeraria = new Proxy(debugApi, {
    get(o, k) {
      if (multiplayer) { if (!o.__warned) { o.__warned = 1; console.warn("The Freeraria debug API is only available in Solo Offline Test."); } return undefined; }
      return o[k];
    },
    set(o, k, v) { if (!multiplayer) o[k] = v; return true; }
  });;
})();
