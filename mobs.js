// Mobs: passive daytime animals, night slimes and wandering eyes, underground skeletons,
// the Underworld (fire imps with fireballs, hellbats, lava slimes, bone serpents) and
// biome mobs: Desert (scorpions, vultures, antlions, mummies), Snow (arctic foxes, penguins,
// ice slimes, wolves) and Jungle (frogs, parrots, jungle slimes, hornets).
// Behaviour comes from flags: ai = walker | slime | flyer | turret, move = hop | walk | bird
// for passive animals, night = only at night, projectile = a shot (synced like a mob).
// The room's Master Client (or you, in Solo) runs all mob AI and spawning and sends
// snapshots ~10x per second. Everyone else just draws the mobs smoothly.
// Fireballs are "mobs" too (projectile: 1), so they sync for free.
// Mini boss: the Bone Colossus (woken by pulling the sword out of a Sword Shrine's stone). Its floating
// skull can't be hurt; its two hands slam and sweep at you, and killing both hands kills it.
(function () {
  const TS = 16;
  // drops: [item, min, max, chance]
  const TYPES = {
    bunny:    { name: "Bunny",         w: 10, h: 9,  hp: 12, passive: 1, move: "hop", sprite: "bunny", drops: [["meat", 1, 1, 1]] },
    bird:     { name: "Bird",          w: 9,  h: 8,  hp: 6,  passive: 1, move: "bird", sprite: "bird",  drops: [["feather", 1, 2, 1]] },
    sheep:    { name: "Sheep",         w: 20, h: 14, hp: 30, passive: 1, move: "walk", amble: 25, run: 70, sprite: "sheep", drops: [["wool", 2, 3, 1], ["meat", 1, 2, 1]], kb: 0.6, stepUp: 1 },
    slime:    { name: "Slime",         w: 14, h: 11, hp: 22, dmg: 9,  hostile: 1, ai: "slime", night: 1, sprite: "slime", drops: [["gel", 1, 3, 1]], kb: 0.8 },
    eye:      { name: "Wandering Eye", w: 14, h: 12, hp: 28, dmg: 13, hostile: 1, fly: 1, ai: "flyer", speed: 140, night: 1, draw: "rot", sprite: "eye", drops: [["lens", 1, 1, 0.6]], light: 0.3 },
    skeleton: { name: "Skeleton",      w: 12, h: 28, hp: 45, dmg: 16, hostile: 1, ai: "walker", speed: 80, sight: 16, lunge: 1, sprite: "skeleton", kb: 0.7, stepUp: 1,
                drops: [["bone", 1, 3, 1], ["torch", 2, 4, 0.4], ["ironBar", 1, 2, 0.25], ["shieldCharm", 1, 1, 0.03], ["regenBand", 1, 1, 0.02]] },
    // ---- Underworld ----
    fireImp:  { name: "Fire Imp",      w: 12, h: 15, hp: 70, dmg: 18, hostile: 1, fly: 1, hell: 1, fireImmune: 1, burn: 1, draw: "flap", sprite: "fireImp", light: 0.45, kb: 0.6,
                drops: [["demonHorn", 1, 1, 0.5], ["hellstone", 2, 5, 0.4], ["healPotion", 1, 1, 0.08], ["obsidianSkull", 1, 1, 0.02]] },
    hellbat:  { name: "Hellbat",       w: 14, h: 10, hp: 40, dmg: 20, hostile: 1, fly: 1, hell: 1, fireImmune: 1, burn: 1, ai: "flyer", speed: 230, swoop: 1, draw: "flap", sprite: "hellbat", light: 0.25,
                drops: [["batWing", 1, 1, 0.7], ["hellstone", 1, 2, 0.25]] },
    lavaSlime:{ name: "Lava Slime",    w: 14, h: 11, hp: 60, dmg: 18, hostile: 1, hell: 1, fireImmune: 1, burn: 1, ai: "slime", jump: 1.15, sprite: "lavaSlime", light: 0.45, kb: 0.7,
                drops: [["magmaGel", 1, 3, 1], ["gel", 1, 2, 0.5]], leavesLava: 1 },
    boneSerpent: { name: "Bone Serpent", w: 14, h: 14, hp: 380, dmg: 26, hostile: 1, fly: 1, noclip: 1, hell: 1, fireImmune: 1, sprite: "serpentHead", kb: 0.15,
                drops: [["serpentScale", 2, 4, 1], ["bone", 5, 10, 1], ["hellstoneBar", 3, 6, 0.6], ["lavaCharm", 1, 1, 0.05]], segments: 10 },
    fireball: { name: "Fireball",      w: 8,  h: 8,  hp: 1,  dmg: 16, hostile: 1, fly: 1, hell: 1, fireImmune: 1, burn: 1, draw: "rot", sprite: "fireball", light: 0.6, projectile: 1, drops: [] },
    // ---- Desert ----
    scorpion: { name: "Scorpion",      w: 14, h: 9,  hp: 34, dmg: 12, hostile: 1, ai: "walker", speed: 95, sight: 14, lunge: 1, sprite: "scorpion", kb: 0.8,
                drops: [["stinger", 1, 1, 0.6]] },
    vulture:  { name: "Vulture",       w: 16, h: 10, hp: 30, dmg: 13, hostile: 1, fly: 1, ai: "flyer", speed: 170, swoop: 1, draw: "flap", sprite: "vulture",
                drops: [["feather", 1, 3, 1]] },
    antlion:  { name: "Antlion",       w: 14, h: 10, hp: 45, dmg: 10, hostile: 1, ai: "turret", shoots: "sandball", sprite: "antlion", kb: 0,
                drops: [["antlionMandible", 1, 1, 0.7], ["sand", 2, 5, 1]] },
    sandball: { name: "Sand Ball",     w: 7,  h: 7,  hp: 1,  dmg: 9,  hostile: 1, fly: 1, projectile: 1, grav: 420, draw: "rot", sprite: "sandball", drops: [] },
    mummy:    { name: "Mummy",         w: 12, h: 28, hp: 70, dmg: 18, hostile: 1, ai: "walker", speed: 58, sight: 18, night: 1, sprite: "mummy", kb: 0.5, stepUp: 1,
                drops: [["ancientCloth", 1, 2, 0.6], ["bone", 1, 2, 0.5]] },
    // ---- Snow ----
    arcticFox:{ name: "Arctic Fox",    w: 14, h: 9,  hp: 14, passive: 1, move: "walk", amble: 40, run: 115, sprite: "arcticFox", drops: [["fur", 1, 2, 1], ["meat", 1, 1, 0.6]] },
    penguin:  { name: "Penguin",       w: 9,  h: 12, hp: 12, passive: 1, move: "walk", amble: 14, run: 45, sprite: "penguin", drops: [["feather", 1, 1, 0.8]] },
    iceSlime: { name: "Ice Slime",     w: 14, h: 11, hp: 30, dmg: 11, hostile: 1, ai: "slime", sprite: "iceSlime", kb: 0.8,
                drops: [["gel", 1, 3, 1], ["frostCore", 1, 1, 0.3]] },
    wolf:     { name: "Wolf",          w: 18, h: 12, hp: 55, dmg: 17, hostile: 1, ai: "walker", speed: 150, sight: 22, lunge: 1, night: 1, sprite: "wolf", kb: 0.6, stepUp: 1,
                drops: [["fur", 1, 2, 1], ["meat", 1, 1, 0.5], ["frostCore", 1, 1, 0.1]] },
    // ---- Jungle ----
    frog:     { name: "Frog",          w: 9,  h: 7,  hp: 6,  passive: 1, move: "hop", sprite: "frog", drops: [["meat", 1, 1, 0.3]] },
    parrot:   { name: "Parrot",        w: 11, h: 9,  hp: 8,  passive: 1, move: "bird", sprite: "parrot", drops: [["feather", 1, 2, 1]] },
    jungleSlime:{ name: "Jungle Slime", w: 14, h: 11, hp: 36, dmg: 13, hostile: 1, ai: "slime", jump: 1.1, sprite: "jungleSlime", kb: 0.8,
                drops: [["gel", 2, 4, 1], ["vine", 1, 1, 0.25]] },
    hornet:   { name: "Hornet",        w: 13, h: 11, hp: 40, dmg: 15, hostile: 1, fly: 1, ai: "flyer", speed: 190, swoop: 1, shoots: "stingerShot", draw: "flap", sprite: "hornet",
                drops: [["stinger", 1, 1, 0.7]] },
    stingerShot:{ name: "Stinger",     w: 6,  h: 6,  hp: 1,  dmg: 10, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "stingerShot", drops: [] },
    // ---- mini boss (no drops yet) ----
    boneColossus: { name: "Bone Colossus", w: 40, h: 36, hp: 1,  dmg: 0,  hostile: 1, fly: 1, noclip: 1, boss: 1, invuln: 1, sprite: "colossusSkull", light: 0.5, kb: 0, drops: [] },
    colossusHand: { name: "Colossus Hand", w: 22, h: 20, hp: 260, dmg: 22, hostile: 1, fly: 1, noclip: 1, boss: 1, sprite: "colossusHand", kb: 0.08, drops: [] },
    boneShard:  { name: "Bone Shard",    w: 6,  h: 6,  hp: 1,  dmg: 14, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "boneShard", drops: [] }
  };
  const TYPE_LIST = Object.keys(TYPES);
  const MAX_MOBS = 30;
  const SEG_GAP = 11;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Centers of a bone serpent's body segments (behind the head), from its trail.
  function segmentPoints(m) {
    const out = [], tr = m.trail || [];
    let need = SEG_GAP, px = m.x + m.w / 2, py = m.y + m.h / 2;
    for (let i = tr.length - 1; i >= 0 && out.length < TYPES[m.type].segments; i--) {
      const [x, y] = tr[i];
      let d = Math.hypot(x - px, y - py);
      while (d >= need && out.length < TYPES[m.type].segments) {
        const k = need / d;
        px += (x - px) * k; py += (y - py) * k;
        out.push([px, py]);
        d = Math.hypot(x - px, y - py); need = SEG_GAP;
      }
      need -= d; px = x; py = y;
    }
    return out;
  }
  // Hit boxes [x, y, w, h] of a mob (more than one for the serpent).
  function boxes(m) {
    const b = [[m.x, m.y, m.w, m.h]];
    if (TYPES[m.type].segments) for (const [x, y] of segmentPoints(m)) b.push([x - 6, y - 6, 12, 12]);
    return b;
  }

  // api: world(), isSolid(tx,ty), getTile, getWall, liquidAt(tx,ty), players() -> [{x,y,w,h}],
  //      isAuthority(), isDay(), myActor(), killed(result) (authority: mob died to lava)
  function create(api, seed) {
    const mobs = new Map();
    let counter = 0, spawnTimer = 0, time = 0;
    const spawnerReady = new Map();
    const rng = WorldGen.mulberry32((seed ^ 0x6d0b5) | 0);

    const solidRect = (x, y, w, h) => {
      const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.001) / TS);
      const y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.001) / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (api.isSolid(tx, ty)) return true;
      return false;
    };
    const inLava = (m) => (api.lavaAt || api.liquidAt)(Math.floor((m.x + m.w / 2) / TS), Math.floor((m.y + m.h - 2) / TS)) > 0;

    function moveBody(m, dt) {
      const t = TYPES[m.type];
      if (t.noclip) { m.x += m.vx * dt; m.y += m.vy * dt; return; }
      let dx = m.vx * dt;
      m.blocked = false;
      while (dx !== 0) {
        const st = clamp(dx, -1, 1);
        if (!solidRect(m.x + st, m.y, m.w, m.h)) m.x += st;
        else if (t.stepUp && m.onGround && !solidRect(m.x + st, m.y - TS, m.w, m.h)) {
          let lift = 1; while (lift <= TS && solidRect(m.x + st, m.y - lift, m.w, m.h)) lift++;
          m.y -= lift; m.x += st;
        } else { m.blocked = true; m.vx = t.fly ? -m.vx * 0.6 : 0; break; }
        dx -= st;
      }
      let dy = m.vy * dt;
      m.onGround = false;
      while (dy !== 0) {
        const st = clamp(dy, -1, 1);
        if (!solidRect(m.x, m.y + st, m.w, m.h)) m.y += st;
        else { if (st > 0) m.onGround = true; m.blocked = true; m.vy = t.fly ? -m.vy * 0.6 : 0; break; }
        dy -= st;
      }
      if (!t.fly && !m.onGround && m.vy >= 0 && solidRect(m.x, m.y + 1, m.w, m.h)) m.onGround = true;
    }

    function nearest(m, maxTiles) {
      let best = null;
      for (const p of api.players()) {
        const dx = (p.x + p.w / 2) - (m.x + m.w / 2), dy = (p.y + p.h / 2) - (m.y + m.h / 2);
        const d = Math.hypot(dx, dy);
        if (d < maxTiles * TS && (!best || d < best.d)) best = { p, dx, dy, d };
      }
      return best;
    }

    function spawn(type, x, y, extra) {
      const t = TYPES[type];
      if (!t.projectile && !(extra && extra.force)) { let n = 0; for (const m of mobs.values()) if (!TYPES[m.type].projectile) n++; if (n >= MAX_MOBS) return null; }
      const m = Object.assign({
        id: api.myActor() * 100000 + (++counter), type, x, y, w: t.w, h: t.h, vx: 0, vy: 0,
        hp: t.hp, maxHp: t.hp, facing: rng() < 0.5 ? -1 : 1, dir: rng() < 0.5 ? -1 : 1,
        timer: rng(), onGround: false, hurt: 0, flee: 0, kbT: 0, lungeCd: 0, walk: 0, flying: 0, tx: x, ty: y,
        life: 0, shootCd: 2 + rng() * 2, tpCd: 6 + rng() * 4, lavaT: 0, trail: []
      }, extra || {});
      mobs.set(m.id, m);
      return m;
    }

    // ---------------- AI (authority only) ----------------
    function think(m, dt) {
      const t = TYPES[m.type];
      m.timer -= dt; m.flee -= dt; m.kbT -= dt; m.lungeCd -= dt; m.life += dt;
      const day = api.isDay();
      if (t.passive) {
        const n = nearest(m, 12);
        const scared = m.flee > 0 || (n && n.d < (t.move === "bird" ? 5 : 3.5) * TS);
        if (scared && n) m.dir = n.dx > 0 ? -1 : 1;
        if (t.move === "bird" && scared && m.flying <= 0) m.flying = 2.5;
        if (m.flying > 0) {
          m.flying -= dt;
          m.vy = Math.max(m.vy - 700 * dt, -120);
          m.vx = m.dir * 120;
        } else {
          m.vy = Math.min(m.vy + 1200 * dt, 600);
          if (m.onGround && m.kbT <= 0) {
            if (t.move === "walk") {
              if (m.timer <= 0) { m.walkSpeed = scared ? t.run : (rng() < 0.6 ? t.amble : 0); if (!scared && rng() < 0.4) m.dir = -m.dir; m.timer = 1 + rng() * 2; }
              m.vx = m.dir * (scared ? t.run : (m.walkSpeed || 0));
              if (m.blocked) m.vy = -300;
            } else {
              m.vx *= 0.8;
              if (m.timer <= 0) {
                if (!scared && rng() < 0.4) m.dir = -m.dir;
                m.vy = scared ? -260 : -200; m.vx = m.dir * (scared ? 120 : 60);
                m.timer = scared ? 0.25 : 0.8 + rng() * 1.5;
              }
            }
          }
        }
      } else if (t.ai === "slime") {
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        if (m.onGround && m.kbT <= 0) {
          m.vx *= 0.85;
          if (m.timer <= 0) {
            const n = nearest(m, 35);
            const dir = n ? Math.sign(n.dx) || 1 : (rng() < 0.5 ? -1 : 1);
            const big = t.jump || 1;
            m.vy = -(240 + rng() * 140) * big; m.vx = dir * (70 + rng() * 50) * big;
            m.timer = 0.9 + rng() * 0.9;
          }
        }
      } else if (t.ai === "flyer") {
        const bat = !!t.swoop, leaving = day && t.night;      // night flyers drift away at dawn
        const n = leaving ? null : nearest(m, 45);
        let desX, desY;
        if (leaving) { desX = m.dir * 80; desY = -120; }
        else if (n) {
          const k = t.speed / Math.max(1, n.d);
          desX = n.dx * k + (bat ? Math.sin(time * 7 + m.id) * 90 : 0);
          desY = n.dy * k + Math.sin(time * (bat ? 9 : 3) + m.id) * (bat ? 70 : 30);
          if (t.shoots) {                                     // hornets keep a little distance and fire stingers
            if (n.d < 7 * TS) { desX = -n.dx * k * 0.6; desY = -n.dy * k * 0.3 - 40; }
            m.shootCd -= dt;
            if (m.shootCd <= 0 && n.d < 18 * TS) {
              m.shootCd = 1.8 + rng() * 1.4;
              const sp = 210, kk = sp / Math.max(1, n.d);
              spawn(t.shoots, m.x + m.w / 2 - 3, m.y + m.h / 2 - 3, { vx: n.dx * kk, vy: n.dy * kk, owner: m.id });
            }
          }
        } else { desX = m.dir * 60; desY = Math.sin(time * 2 + m.id) * 25; }
        if (m.kbT <= 0) {
          const a = Math.min(1, dt * (bat ? 2.6 : 1.4)); // lazy steering: overshoots and swoops back
          m.vx += (desX - m.vx) * a; m.vy += (desY - m.vy) * a;
        }
      } else if (t.ai === "turret") {
        // antlions sit in the sand and lob sand balls in an arc
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        if (m.kbT <= 0) m.vx *= 0.7;
        const n = nearest(m, 18);
        m.shootCd -= dt;
        if (n) {
          m.facing = n.dx > 0 ? 1 : -1;
          if (m.shootCd <= 0 && n.d < 16 * TS) {
            m.shootCd = 2.2 + rng() * 1.2;
            const g = TYPES[t.shoots].grav, tt = clamp(n.d / 230, 0.45, 1.1);
            spawn(t.shoots, m.x + m.w / 2 - 3, m.y - 4, { vx: n.dx / tt, vy: n.dy / tt - 0.5 * g * tt, owner: m.id });
          }
        }
      } else if (m.type === "fireImp") {
        const n = nearest(m, 40);
        m.shootCd -= dt; m.tpCd -= dt;
        if (n) {
          const side = n.dx > 0 ? -1 : 1;
          const gx = n.dx + side * 5 * TS, gy = n.dy - 3 * TS + Math.sin(time * 2 + m.id) * 10;
          if (m.kbT <= 0) { const a = Math.min(1, dt * 2); m.vx += (clamp(gx, -90, 90) - m.vx) * a; m.vy += (clamp(gy, -70, 70) - m.vy) * a; }
          m.facing = n.dx > 0 ? 1 : -1;
          if (m.shootCd <= 0 && n.d < 26 * TS) {
            m.shootCd = 2.6 + rng() * 1.6;
            const sp = 150, k = sp / Math.max(1, n.d);
            spawn("fireball", m.x + m.w / 2 - 4, m.y + 4, { vx: n.dx * k, vy: n.dy * k, owner: m.id });
          }
          if (m.tpCd <= 0 || n.d > 34 * TS) {
            m.tpCd = 7 + rng() * 5;
            for (let tries = 0; tries < 12; tries++) {
              const tx = n.p.x + (rng() < 0.5 ? -1 : 1) * (7 + rng() * 7) * TS, ty = n.p.y - (1 + rng() * 6) * TS;
              if (!solidRect(tx, ty, m.w, m.h)) { m.x = tx; m.y = ty; m.vx = m.vy = 0; m.tp = 0.4; break; }
            }
          }
        } else { m.vx *= 0.95; m.vy = Math.sin(time * 2 + m.id) * 20; }
      } else if (m.type === "boneSerpent") {
        const n = nearest(m, 70);
        let ang = Math.atan2(m.vy, m.vx || 0.01);
        const want = n ? Math.atan2(n.dy, n.dx) : ang + Math.sin(time * 0.7 + m.id) * 0.5;
        let diff = ((want - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        ang += clamp(diff, -2.4 * dt, 2.4 * dt);
        const sp = n && n.d < 6 * TS ? 210 : 165;
        if (m.kbT <= 0) { m.vx = Math.cos(ang) * sp; m.vy = Math.sin(ang) * sp; }
      } else if (m.type === "boneColossus") {
        thinkColossus(m, dt);
      } else if (m.type === "colossusHand") {
        if (!thinkHand(m, dt)) return;
      } else if (t.projectile) {
        if (m.life > 4) { mobs.delete(m.id); return; }
        if (t.grav) m.vy = Math.min(m.vy + t.grav * dt, 500);
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (solidRect(m.x, m.y, m.w, m.h)) mobs.delete(m.id);
        return;
      } else if (t.ai === "walker") {
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        const n = nearest(m, t.sight || 16);
        const chasing = n && Math.abs(n.dy) < 8 * TS;
        if (m.kbT <= 0 && m.onGround) {
          if (chasing) {
            m.dir = Math.sign(n.dx) || m.dir;
            if (t.lunge && Math.abs(n.dx) < 2.5 * TS && m.lungeCd <= 0) { m.vy = -180; m.vx = m.dir * Math.max(220, t.speed * 1.6); m.lungeCd = 1.6; }
            else m.vx = m.dir * t.speed;
            if (m.blocked) m.vy = -340;
          } else {
            const fx = m.dir > 0 ? m.x + m.w + 2 : m.x - 2;
            const ledge = !api.isSolid(Math.floor(fx / TS), Math.floor((m.y + m.h + 4) / TS));
            if (m.blocked || ledge || m.timer <= 0) { m.dir = -m.dir; m.timer = 3 + rng() * 4; }
            m.vx = m.dir * 35;
          }
        }
      }
      moveBody(m, dt);
      if (Math.abs(m.vx) > 5 && m.type !== "fireImp" && t.ai !== "turret" && !t.boss) m.facing = m.vx > 0 ? 1 : -1;
      // lava burns everything that isn't from the Underworld
      if (!t.fireImmune && inLava(m)) {
        m.lavaT += dt;
        if (m.lavaT > 0.5) {
          m.lavaT = 0;
          const res = hit(m.id, 15, 0, -200);
          if (res) api.killed(res);
        }
      }
    }

    // ---------------- Bone Colossus (authority only) ----------------
    const handsOf = (bodyId) => [...mobs.values()].filter((h) => h.type === "colossusHand" && h.body === bodyId);
    // the skull floats above the nearest player and spits bone shards; it dies once both hands are gone
    function thinkColossus(m, dt) {
      const hands = handsOf(m.id);
      if (!hands.length && m.life > 1) {
        mobs.delete(m.id);
        api.killed({ id: m.id, type: m.type, x: Math.round(m.x + m.w / 2), y: Math.round(m.y + m.h / 2), drops: [], lava: 0 });
        return;
      }
      const n = nearest(m, 80);
      if (n) {
        const gx = n.p.x + n.p.w / 2 - m.w / 2, gy = n.p.y - 5.5 * TS + Math.sin(time * 1.3) * 8;
        const a = Math.min(1, dt * 1.5);
        m.vx += (clamp((gx - m.x) * 1.5, -75, 75) - m.vx) * a; m.vy += (clamp((gy - m.y) * 1.5, -60, 60) - m.vy) * a;
        m.facing = n.dx > 0 ? 1 : -1;
        m.shootCd -= dt * (hands.length < 2 ? 1.6 : 1);     // angrier with one hand left
        if (m.shootCd <= 0 && n.d < 30 * TS) {
          m.shootCd = 3.2 + rng() * 1.5;
          const base = Math.atan2(n.dy, n.dx);
          for (const s of [-0.28, 0, 0.28]) spawn("boneShard", m.x + m.w / 2 - 3, m.y + m.h - 8, { vx: Math.cos(base + s) * 190, vy: Math.sin(base + s) * 190, owner: m.id });
        }
      } else { m.vx *= 0.9; m.vy *= 0.9; }
    }
    // hands: hover beside the skull, then either rise above you and SLAM down, or wind up beside you and SWEEP across
    function thinkHand(m, dt) {
      const body = mobs.get(m.body);
      if (!body) { mobs.delete(m.id); return false; }
      const n = nearest(m, 80), side = m.side;
      const enraged = handsOf(m.body).length < 2;
      m.facing = side;
      const steer = (tx, ty, sp, k) => {
        const a = Math.min(1, dt * k);
        m.vx += (clamp((tx - m.x) * 4, -sp, sp) - m.vx) * a; m.vy += (clamp((ty - m.y) * 4, -sp, sp) - m.vy) * a;
      };
      if (!n && m.state !== "hover") m.state = "hover";
      if (m.kbT > 0) return true;
      const px = n ? n.p.x + n.p.w / 2 - m.w / 2 : 0, feet = n ? n.p.y + n.p.h : 0;
      switch (m.state) {
        case "rise":                                          // get above the player...
          steer(px, feet - 7 * TS, enraged ? 420 : 340, 6);
          if (m.timer <= 0) { m.state = "slam"; m.vx = 0; m.vy = 60; m.slamY = feet; m.timer = 1.4; }
          break;
        case "slam":                                          // ...and come crashing down
          m.vx *= 0.85; m.vy = Math.min(m.vy + 2600 * dt, 680);
          if ((m.y + m.h >= m.slamY - 2 && solidRect(m.x + 2, m.y + m.h, m.w - 4, 2)) || m.y + m.h > m.slamY + 2 * TS || m.timer <= 0) {
            m.state = "stuck"; m.vx = m.vy = 0; m.timer = enraged ? 0.55 : 0.85;
          }
          break;
        case "stuck":                                         // stuck in the floor for a moment: hit it!
          m.vx = m.vy = 0;
          if (m.timer <= 0) { m.state = "hover"; m.timer = (enraged ? 0.7 : 1.5) + rng() * 0.8; }
          break;
        case "wind":                                          // pull back beside the player...
          steer(px + side * 7 * TS, feet - m.h - 2, 360, 6);
          if (m.timer <= 0) { m.state = "sweep"; m.vx = -side * (enraged ? 470 : 400); m.vy = 0; m.timer = 0.85; }
          break;
        case "sweep":                                         // ...then swipe straight across
          m.vy *= 0.9;
          if (m.timer <= 0) { m.state = "hover"; m.timer = (enraged ? 0.6 : 1.3) + rng() * 0.8; }
          break;
        default: {
          m.state = "hover";
          steer(body.x + body.w / 2 + side * 46 - m.w / 2, body.y + body.h - 6 + Math.sin(time * 2 + side) * 6, 180, 4);
          if (n && m.timer <= 0) {
            m.state = rng() < 0.55 ? "rise" : "wind";
            m.timer = m.state === "rise" ? (enraged ? 0.7 : 1.0) : (enraged ? 0.55 : 0.8);
          }
        }
      }
      return true;
    }
    // wake the Bone Colossus above (px, py) (pixels); only one at a time
    function summonColossus(px, py) {
      if ([...mobs.values()].some((m) => m.type === "boneColossus")) return null;
      const b = spawn("boneColossus", px - TYPES.boneColossus.w / 2, py, { force: 1, shootCd: 4, facing: 1 });
      for (const side of [-1, 1]) spawn("colossusHand", px + side * 46 - 11, py + 30, { force: 1, body: b.id, side, facing: side, state: "hover", timer: side < 0 ? 1.6 : 2.8 });
      return b;
    }

    // ---------------- spawning (authority only) ----------------
    function groundSpot(x, needTop) {
      const w = api.world();
      if (x < 1 || x >= w.W - 1) return null;
      for (let y = Math.max(2, w.surface[x] - 14); y < w.surface[x] + 6; y++) {
        if (api.isSolid(x, y) && !api.isSolid(x, y - 1) && !api.isSolid(x, y - 2) && !api.getWall(x, y - 1)) {
          if (needTop && !Biomes.NATURAL_TOP.has(api.getTile(x, y))) return null;
          return y;
        }
      }
      return null;
    }
    function trySpawnSurface(p, type) {
      const px = Math.floor((p.x + 6) / TS);
      const x = px + (rng() < 0.5 ? -1 : 1) * Math.floor(28 + rng() * 18);
      const y = groundSpot(x, TYPES[type].passive);
      if (y === null) return;
      const t = TYPES[type];
      spawn(type, x * TS + (TS - t.w) / 2, y * TS - t.h - 0.01);
    }
    function trySpawnAir(p, type) {
      const w = api.world();
      const x = Math.floor((p.x + 6) / TS) + (rng() < 0.5 ? -1 : 1) * Math.floor(30 + rng() * 12);
      const y = Math.floor(p.y / TS) - Math.floor(4 + rng() * 8);
      if (x < 1 || x >= w.W - 1 || y < 1 || api.isSolid(x, y) || api.getWall(x, y)) return;
      spawn(type, x * TS, y * TS);
    }
    function trySpawnCave(p) {
      const w = api.world();
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 14) / TS);
      const x = px + (rng() < 0.5 ? -1 : 1) * Math.floor(18 + rng() * 16);
      if (x < 1 || x >= w.W - 1) return;
      for (let y = py - 12; y <= py + 12; y++) {
        if (!api.isSolid(x, y) && !api.isSolid(x, y - 1) && api.isSolid(x, y + 1) && api.getWall(x, y) && y > w.surface[x] + 20 && y < w.hellTop) {
          spawn("skeleton", x * TS + 2, (y + 1) * TS - 28.01);
          return;
        }
      }
    }
    // Underworld: open air for flyers, ash floor (not lava) for lava slimes
    function trySpawnHell(p, type) {
      const w = api.world(), t = TYPES[type];
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 14) / TS);
      const x = px + (rng() < 0.5 ? -1 : 1) * Math.floor(22 + rng() * 18);
      if (x < 2 || x >= w.W - 2) return;
      if (t.fly) {
        const y = py - Math.floor(rng() * 10);
        if (y < w.hellTop - 4 || solidRect(x * TS, y * TS, t.w, t.h)) return;
        spawn(type, x * TS, y * TS);
        return;
      }
      for (let y = py - 14; y <= py + 14; y++) {
        if (y < w.hellTop) continue;
        if (!api.isSolid(x, y) && !api.isSolid(x, y - 1) && api.isSolid(x, y + 1) && !api.liquidAt(x, y)) {
          spawn(type, x * TS + 1, (y + 1) * TS - t.h - 0.01);
          return;
        }
      }
    }

    function spawning() {
      const players = api.players();
      if (!players.length) return;
      const w = api.world();
      const count = (fn) => { let c = 0; for (const m of mobs.values()) if (fn(TYPES[m.type], m)) c++; return c; };
      const p = players[Math.floor(rng() * players.length)];
      const px = clamp(Math.floor((p.x + 6) / TS), 0, w.W - 1), py = Math.floor((p.y + 14) / TS);
      const nearSurface = py < w.surface[px] + 8;
      const inHell = py >= w.hellTop;
      const day = api.isDay();
      if (inHell) {
        const c = (type) => count((t, m) => m.type === type);
        const r = rng();
        if (r < 0.22 && c("hellbat") < 4) trySpawnHell(p, "hellbat");
        else if (r < 0.36 && c("fireImp") < 3) trySpawnHell(p, "fireImp");
        else if (r < 0.5 && c("lavaSlime") < 3) trySpawnHell(p, "lavaSlime");
        else if (r < 0.515 && c("boneSerpent") < 1) {
          const sx = p.x + (rng() < 0.5 ? -1 : 1) * 30 * TS, sy = p.y + 10 * TS;
          const s = spawn("boneSerpent", sx, sy, { vx: 0, vy: -150 });
          if (s) s.trail = [];
        }
        return;
      }
      // surface: each biome has its own animals and monsters (see biomes.js)
      if (nearSurface) {
        const M = Biomes.at(w, px).mobs;
        const pick = (list) => list[Math.floor(rng() * list.length)];
        const place = (type) => { if (TYPES[type].fly && !TYPES[type].passive) trySpawnAir(p, type); else trySpawnSurface(p, type); };
        const hostiles = count((t, m) => t.hostile && !t.hell && !t.projectile && m.type !== "skeleton");
        if (day && M.passive.length && count((t) => t.passive) < 6 && rng() < 0.3) place(pick(M.passive));
        if (day && M.day.length && hostiles < 4 && rng() < 0.22) place(pick(M.day));
        if (!day && M.night.length && hostiles < 7 && rng() < 0.4) place(pick(M.night));
      }
      const skeletons = count((t, m) => m.type === "skeleton");
      if (py > w.surface[px] + 25 && skeletons < 5 && rng() < 0.15) trySpawnCave(p);
      for (const [sx, sy] of w.spawners || []) {
        const key = sx + "," + sy;
        if ((spawnerReady.get(key) || 0) > time) continue;
        const d = Math.hypot(sx - px, sy - py);
        if (d > 45 || d < 10) continue;
        let near = 0;
        for (const m of mobs.values()) if (m.type === "skeleton" && Math.hypot(m.x / TS - sx, m.y / TS - sy) < 12) near++;
        if (near >= 2 || skeletons >= 8) continue;
        spawn("skeleton", sx * TS + 2, (sy + 1) * TS - 28.01);
        spawnerReady.set(key, time + 60);
      }
    }

    function despawning() {
      const day = api.isDay();
      const w = api.world();
      for (const [id, m] of mobs) {
        let dmin = Infinity;
        for (const p of api.players()) dmin = Math.min(dmin, Math.hypot(p.x - m.x, p.y - m.y) / TS);
        const t = TYPES[m.type];
        if (dmin > 100 || m.y > w.H * TS + 64 || m.y < -200 || m.x < -64 || m.x > w.W * TS + 64) { mobs.delete(id); continue; }
        if (t.passive && !day && dmin > 30) mobs.delete(id);
        if (t.night && day && dmin > 30) mobs.delete(id);
        if (t.hell && !t.projectile && dmin > 70) mobs.delete(id);
      }
    }

    // ---------------- public ----------------
    function update(dt) {
      time += dt;
      const auth = api.isAuthority();
      for (const m of [...mobs.values()]) {
        if (m.hurt > 0) m.hurt -= dt;
        if (m.tp > 0) m.tp -= dt;
        if (auth) think(m, dt);
        else {
          m.snapT = (m.snapT || 0) + dt;
          const t = TYPES[m.type];
          const ext = t.projectile || t.noclip ? 0.35 : 0.2;
          if (m.snapT < ext) { m.tx += m.vx * dt; if (!m.onGround) m.ty += m.vy * dt * (t.fly ? 1 : 0.5); }
          const k = Math.min(1, dt * 12);
          if (Math.hypot(m.tx - m.x, m.ty - m.y) > 120) { m.x = m.tx; m.y = m.ty; } // teleported
          m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
        }
        if (TYPES[m.type].segments) {
          const tr = m.trail || (m.trail = []);
          const last = tr[tr.length - 1], cx = m.x + m.w / 2, cy = m.y + m.h / 2;
          if (!last || Math.hypot(cx - last[0], cy - last[1]) > 3) tr.push([cx, cy]);
          if (tr.length > 80) tr.splice(0, tr.length - 80);
        }
        m.walk = Math.abs(m.vx) > 8 ? m.walk + dt * Math.abs(m.vx) / 10 : 0;
      }
      if (auth) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) { spawnTimer = 0.5; spawning(); despawning(); }
      }
    }

    function snapshot() {
      const out = [];
      for (const m of mobs.values()) out.push([m.id, TYPE_LIST.indexOf(m.type), Math.round(m.x), Math.round(m.y), Math.round(m.vx), Math.round(m.vy), Math.ceil(m.hp), m.facing, m.onGround ? 1 : 0]);
      return out;
    }

    function applySnapshot(list) {
      const seen = new Set();
      for (const [id, ti, x, y, vx, vy, hp, facing, og] of list) {
        seen.add(id);
        let m = mobs.get(id);
        if (!m) {
          const type = TYPE_LIST[ti]; const t = TYPES[type];
          if (!t) continue;
          m = { id, type, x, y, w: t.w, h: t.h, hp, maxHp: t.hp, hurt: 0, walk: 0, timer: 0, flee: 0, kbT: 0, lungeCd: 0, flying: 0, dir: facing, trail: [], life: 0 };
          mobs.set(id, m);
        }
        if (hp < m.hp) m.hurt = 0.2;
        m.tx = x; m.ty = y; m.vx = vx; m.vy = vy; m.hp = hp; m.facing = facing; m.onGround = !!og; m.snapT = 0;
      }
      for (const id of [...mobs.keys()]) if (!seen.has(id)) mobs.delete(id);
    }

    // Authority: apply a hit. Returns death info when the mob dies.
    function hit(id, dmg, kx, ky) {
      const m = mobs.get(id);
      if (!m) return null;
      const t = TYPES[m.type];
      if (t.invuln) return null;                         // the Colossus skull: hit its hands instead
      m.hp -= dmg; m.hurt = 0.2;
      if (!t.projectile) { m.vx = kx * (t.kb || 1); m.vy = ky * (t.kb || 1); m.kbT = t.noclip ? 0.1 : 0.25; }
      if (t.passive) { m.flee = 5; m.dir = kx > 0 ? 1 : -1; if (t.move === "bird") m.flying = 2.5; }
      if (m.hp > 0) return null;
      mobs.delete(id);
      const drops = [];
      for (const [item, a, b, chance] of t.drops) if (rng() < chance) drops.push([item, a + Math.floor(rng() * (b - a + 1))]);
      return { id, type: m.type, x: Math.round(m.x + m.w / 2), y: Math.round(m.y + m.h / 2), drops, lava: t.leavesLava ? 1 : 0 };
    }

    // ---------------- drawing ----------------
    function drawSkeleton(ctx, m) {
      const x = Math.round(m.x), y = Math.round(m.y), f = m.facing;
      const leg = Math.round(Math.sin(m.walk) * 2);
      const bone = "#ece6d4", dark = "#a8a090";
      ctx.fillStyle = bone;
      ctx.fillRect(x + 3, y + 19, 2, 9 - Math.max(0, leg));
      ctx.fillRect(x + 7, y + 19, 2, 9 - Math.max(0, -leg));
      ctx.fillRect(x + 3, y + 17, 6, 2);
      ctx.fillRect(x + 5, y + 9, 2, 9);
      ctx.fillStyle = dark;
      for (let r = 0; r < 3; r++) ctx.fillRect(x + 2, y + 10 + r * 2, 8, 1);
      ctx.fillStyle = bone;
      ctx.fillRect(x + 2, y + 1, 8, 8);
      ctx.fillRect(x + 3, y + 8, 6, 1);
      ctx.fillStyle = "#1a1a22";
      ctx.fillRect(f > 0 ? x + 6 : x + 3, y + 3, 2, 2);
      ctx.fillRect(f > 0 ? x + 9 : x + 1, y + 3, 1, 2);
      ctx.fillStyle = "#ff5040";
      ctx.fillRect(f > 0 ? x + 6 : x + 4, y + 4, 1, 1);
      ctx.fillStyle = bone;
      const reach = m.lungeCd > 1 ? 7 : 4;
      ctx.fillRect(f > 0 ? x + 8 : x + 4 - reach, y + 11, reach, 2);
    }

    // the skull with bony arms reaching to each hand and a short spine dangling under it
    function drawColossus(ctx, images, m) {
      const cx = m.x + m.w / 2, by = m.y + Math.sin(time * 2.2) * 1.5;
      const hands = [...mobs.values()].filter((h) => h.type === "colossusHand");
      for (const h of hands) {
        if (Math.hypot(h.x - m.x, h.y - m.y) > 260) continue;
        const sx = cx + (h.x + h.w / 2 < cx ? -14 : 14), sy = by + m.h - 6;
        const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
        const out = hx < cx ? -1 : 1, ex = (sx + hx) / 2 + out * 14, ey = (sy + hy) / 2 + 12;   // elbows bend out and down
        for (const [w, col] of [[5, "#2a2420"], [3, "#d8d0bc"]]) {
          ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
        }
        ctx.fillStyle = "#ece6d4"; ctx.fillRect(Math.round(ex) - 2, Math.round(ey) - 2, 4, 4);
      }
      ctx.fillStyle = "#2a2420";
      for (let i = 0; i < 4; i++) { const vx = Math.round(cx - 3 + Math.sin(time * 2 + i) * i * 0.8), vy = Math.round(by + m.h - 2 + i * 6); ctx.fillRect(vx - 1, vy - 1, 8, 6); }
      ctx.fillStyle = "#e6dec8";
      for (let i = 0; i < 4; i++) { const vx = Math.round(cx - 3 + Math.sin(time * 2 + i) * i * 0.8), vy = Math.round(by + m.h - 2 + i * 6); ctx.fillRect(vx, vy, 6, 4); }
      const img = images.colossusSkull;
      ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(by + m.h - img.height));
    }
    function drawHand(ctx, images, m) {
      const img = Math.abs(m.vy) > 250 || Math.abs(m.vx) > 300 ? images.colossusFist : images.colossusHand;
      ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h / 2));
      if (m.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
    }

    function drawRotated(ctx, img, cx, cy, a) {
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));
      ctx.rotate(a);
      if (Math.cos(a) < 0) ctx.scale(1, -1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }

    function draw(ctx, images, view) {
      for (const m of mobs.values()) {
        const t = TYPES[m.type];
        if (view && (m.x < view.x0 - 200 || m.x > view.x1 + 200 || m.y < view.y0 - 200 || m.y > view.y1 + 200)) continue;
        ctx.save();
        if (m.hurt > 0) ctx.globalAlpha = 0.5;
        if (m.tp > 0) ctx.globalAlpha = 1 - m.tp / 0.4 * 0.8;
        if (t.boss) { if (m.type === "boneColossus") drawColossus(ctx, images, m); else drawHand(ctx, images, m); ctx.restore(); continue; }
        if (m.type === "skeleton" && !images.skeleton) drawSkeleton(ctx, m);
        else if (t.segments) {
          const pts = segmentPoints(m);
          let px = m.x + m.w / 2, py = m.y + m.h / 2;
          const body = images.serpentBody;
          for (let i = pts.length - 1; i >= 0; i--) {
            const [sx, sy] = pts[i];
            const [nx, ny] = i > 0 ? pts[i - 1] : [px, py];
            drawRotated(ctx, body, sx, sy, Math.atan2(ny - sy, nx - sx));
          }
          drawRotated(ctx, images[t.sprite], px, py, Math.atan2(m.vy || 0, m.vx || m.facing));
        } else {
          const img = images[t.sprite];
          const iw = img.width, ih = img.height;
          if (t.draw === "rot") {
            drawRotated(ctx, img, m.x + m.w / 2, m.y + m.h / 2, Math.atan2(m.vy || 0, m.vx || m.facing));
          } else if (t.draw === "flap") {
            ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h / 2));
            if (m.facing < 0) ctx.scale(-1, 1);
            const flap = m.type === "fireImp" ? 1 : 0.75 + Math.abs(Math.sin(time * (m.type === "vulture" ? 7 : 16) + m.id)) * 0.35;
            ctx.scale(1, flap);
            ctx.drawImage(img, -iw / 2, -ih / 2 + (m.type === "fireImp" ? Math.sin(time * 4 + m.id) : 0));
          } else {
            ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h));
            if (m.facing < 0) ctx.scale(-1, 1);
            if (t.ai === "slime") ctx.scale(m.onGround ? 1.12 : 0.9, m.onGround ? 0.88 : 1.12);
            ctx.drawImage(img, -iw / 2, -ih, iw, ih);
          }
        }
        ctx.restore();
        if (m.hp < m.maxHp && !t.projectile) {
          const bw = t.segments ? 30 : 16;
          const bx = Math.round(m.x + m.w / 2 - bw / 2), by = Math.round(m.y - 5);
          ctx.fillStyle = "#300"; ctx.fillRect(bx, by, bw, 2);
          ctx.fillStyle = t.passive ? "#6c6" : "#e33"; ctx.fillRect(bx, by, bw * Math.max(0, m.hp) / m.maxHp, 2);
        }
      }
    }

    return {
      mobs, update, snapshot, applySnapshot, hit, draw, spawn, summonColossus,
      remove: (id) => mobs.delete(id),
      all: () => mobs.values()
    };
  }

  window.Mobs = { TYPES, TYPE_LIST, create, boxes, segmentPoints };
})();
