// Mobs: passive daytime animals, night slimes and wandering eyes, underground skeletons.
// The room's Master Client (or you, in Solo) runs all mob AI and spawning and sends
// snapshots ~10x per second. Everyone else just draws the mobs smoothly.
(function () {
  const TS = 16;
  // drops: [item, min, max, chance]
  const TYPES = {
    bunny:    { name: "Bunny",         w: 10, h: 9,  hp: 12, passive: 1, sprite: "bunny", drops: [["meat", 1, 1, 1]] },
    bird:     { name: "Bird",          w: 9,  h: 8,  hp: 6,  passive: 1, sprite: "bird",  drops: [["feather", 1, 2, 1]] },
    sheep:    { name: "Sheep",         w: 20, h: 14, hp: 30, passive: 1, sprite: "sheep", drops: [["wool", 2, 3, 1], ["meat", 1, 2, 1]], kb: 0.6, stepUp: 1 },
    slime:    { name: "Slime",         w: 14, h: 11, hp: 22, dmg: 9,  hostile: 1, sprite: "slime", drops: [["gel", 1, 3, 1]], kb: 0.8 },
    eye:      { name: "Wandering Eye", w: 14, h: 12, hp: 28, dmg: 13, hostile: 1, fly: 1, sprite: "eye", drops: [["lens", 1, 1, 0.6]], light: 0.3 },
    skeleton: { name: "Skeleton",      w: 12, h: 28, hp: 45, dmg: 16, hostile: 1, sprite: "skeleton", kb: 0.7, stepUp: 1,
                drops: [["bone", 1, 3, 1], ["torch", 2, 4, 0.4], ["ironBar", 1, 2, 0.25], ["shieldCharm", 1, 1, 0.03], ["regenBand", 1, 1, 0.02]] }
  };
  const TYPE_LIST = Object.keys(TYPES);
  const MAX_MOBS = 30;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // api: world(), isSolid(tx,ty), getTile, getWall, players() -> [{x,y,w,h}],
  //      isAuthority(), isDay(), myActor()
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

    function moveBody(m, dt) {
      const t = TYPES[m.type];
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
        else { if (st > 0) m.onGround = true; m.vy = t.fly ? -m.vy * 0.6 : 0; break; }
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
      if (mobs.size >= MAX_MOBS) return null;
      const t = TYPES[type];
      const m = Object.assign({
        id: api.myActor() * 100000 + (++counter), type, x, y, w: t.w, h: t.h, vx: 0, vy: 0,
        hp: t.hp, maxHp: t.hp, facing: rng() < 0.5 ? -1 : 1, dir: rng() < 0.5 ? -1 : 1,
        timer: rng(), onGround: false, hurt: 0, flee: 0, kbT: 0, lungeCd: 0, walk: 0, flying: 0, tx: x, ty: y
      }, extra || {});
      mobs.set(m.id, m);
      return m;
    }

    // ---------------- AI (authority only) ----------------
    function think(m, dt) {
      const t = TYPES[m.type];
      m.timer -= dt; m.flee -= dt; m.kbT -= dt; m.lungeCd -= dt;
      const day = api.isDay();
      if (t.passive) {
        const n = nearest(m, 12);
        const scared = m.flee > 0 || (n && n.d < (m.type === "bird" ? 5 : 3.5) * TS);
        if (scared && n) m.dir = n.dx > 0 ? -1 : 1;
        if (m.type === "bird" && scared && m.flying <= 0) m.flying = 2.5;
        if (m.flying > 0) {
          m.flying -= dt;
          m.vy = Math.max(m.vy - 700 * dt, -120);
          m.vx = m.dir * 120;
        } else {
          m.vy = Math.min(m.vy + 1200 * dt, 600);
          if (m.onGround && m.kbT <= 0) {
            if (m.type === "sheep") {
              if (m.timer <= 0) { m.walkSpeed = scared ? 70 : (rng() < 0.6 ? 25 : 0); if (!scared && rng() < 0.4) m.dir = -m.dir; m.timer = 1 + rng() * 2; }
              m.vx = m.dir * (scared ? 70 : (m.walkSpeed || 0));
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
      } else if (m.type === "slime") {
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        if (m.onGround && m.kbT <= 0) {
          m.vx *= 0.85;
          if (m.timer <= 0) {
            const n = nearest(m, 35);
            const dir = n ? Math.sign(n.dx) || 1 : (rng() < 0.5 ? -1 : 1);
            m.vy = -(240 + rng() * 140); m.vx = dir * (70 + rng() * 50);
            m.timer = 0.9 + rng() * 0.9;
          }
        }
      } else if (m.type === "eye") {
        const n = day ? null : nearest(m, 45);
        let desX, desY;
        if (day) { desX = m.dir * 80; desY = -120; }
        else if (n) {
          const k = 140 / Math.max(1, n.d);
          desX = n.dx * k; desY = n.dy * k + Math.sin(time * 3 + m.id) * 30;
        } else { desX = m.dir * 60; desY = Math.sin(time * 2 + m.id) * 25; }
        if (m.kbT <= 0) {
          const a = Math.min(1, dt * 1.4); // lazy steering: overshoots and swoops back
          m.vx += (desX - m.vx) * a; m.vy += (desY - m.vy) * a;
        }
      } else if (m.type === "skeleton") {
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        const n = nearest(m, 16);
        const chasing = n && Math.abs(n.dy) < 8 * TS;
        if (m.kbT <= 0 && m.onGround) {
          if (chasing) {
            m.dir = Math.sign(n.dx) || m.dir;
            if (Math.abs(n.dx) < 2.5 * TS && m.lungeCd <= 0) { m.vy = -180; m.vx = m.dir * 220; m.lungeCd = 1.6; }
            else m.vx = m.dir * 80;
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
      if (Math.abs(m.vx) > 5) m.facing = m.vx > 0 ? 1 : -1;
    }

    // ---------------- spawning (authority only) ----------------
    function groundSpot(x, needGrass) {
      const w = api.world();
      if (x < 1 || x >= w.W - 1) return null;
      for (let y = Math.max(2, w.surface[x] - 14); y < w.surface[x] + 6; y++) {
        if (api.isSolid(x, y) && !api.isSolid(x, y - 1) && !api.isSolid(x, y - 2) && !api.getWall(x, y - 1)) {
          if (needGrass && api.getTile(x, y) !== Items.T.GRASS) return null;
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
        if (!api.isSolid(x, y) && !api.isSolid(x, y - 1) && api.isSolid(x, y + 1) && api.getWall(x, y) && y > w.surface[x] + 20) {
          spawn("skeleton", x * TS + 2, (y + 1) * TS - 28.01);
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
      const day = api.isDay();
      if (day && nearSurface && count((t) => t.passive) < 6 && rng() < 0.3) {
        trySpawnSurface(p, ["bunny", "bunny", "bird", "sheep"][Math.floor(rng() * 4)]);
      }
      if (!day && nearSurface && count((t, m) => m.type === "slime" || m.type === "eye") < 7 && rng() < 0.4) {
        if (rng() < 0.6) trySpawnSurface(p, "slime"); else trySpawnAir(p, "eye");
      }
      const skeletons = count((t, m) => m.type === "skeleton");
      if (py > w.surface[px] + 25 && skeletons < 5 && rng() < 0.15) trySpawnCave(p);
      // mineshaft spawn points (from world generation)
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
      for (const [id, m] of mobs) {
        let dmin = Infinity;
        for (const p of api.players()) dmin = Math.min(dmin, Math.hypot(p.x - m.x, p.y - m.y) / TS);
        const t = TYPES[m.type];
        if (dmin > 100 || m.y > api.world().H * TS || m.y < -200) { mobs.delete(id); continue; }
        if (t.passive && !day && dmin > 30) mobs.delete(id);
        if ((m.type === "slime" || m.type === "eye") && day && dmin > 30) mobs.delete(id);
      }
    }

    // ---------------- public ----------------
    function update(dt) {
      time += dt;
      const auth = api.isAuthority();
      for (const m of mobs.values()) {
        if (m.hurt > 0) m.hurt -= dt;
        if (auth) think(m, dt);
        else {
          m.snapT = (m.snapT || 0) + dt;
          if (m.snapT < 0.2) { m.tx += m.vx * dt; if (!m.onGround) m.ty += m.vy * dt * 0.5; } // short extrapolation only
          const k = Math.min(1, dt * 12);
          m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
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
          m = { id, type, x, y, w: t.w, h: t.h, hp, maxHp: t.hp, hurt: 0, walk: 0, timer: 0, flee: 0, kbT: 0, lungeCd: 0, flying: 0, dir: facing };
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
      m.hp -= dmg; m.hurt = 0.2;
      m.vx = kx * (t.kb || 1); m.vy = ky * (t.kb || 1); m.kbT = 0.25;
      if (t.passive) { m.flee = 5; m.dir = kx > 0 ? 1 : -1; if (m.type === "bird") m.flying = 2.5; }
      if (m.hp > 0) return null;
      mobs.delete(id);
      const drops = [];
      for (const [item, a, b, chance] of t.drops) if (rng() < chance) drops.push([item, a + Math.floor(rng() * (b - a + 1))]);
      return { id, type: m.type, x: Math.round(m.x + m.w / 2), y: Math.round(m.y + m.h / 2), drops };
    }

    // ---------------- drawing ----------------
    function drawSkeleton(ctx, m) {
      const x = Math.round(m.x), y = Math.round(m.y), f = m.facing;
      const leg = Math.round(Math.sin(m.walk) * 2);
      const bone = "#ece6d4", dark = "#a8a090";
      ctx.fillStyle = bone;
      ctx.fillRect(x + 3, y + 19, 2, 9 - Math.max(0, leg));            // legs
      ctx.fillRect(x + 7, y + 19, 2, 9 - Math.max(0, -leg));
      ctx.fillRect(x + 3, y + 17, 6, 2);                                  // pelvis
      ctx.fillRect(x + 5, y + 9, 2, 9);                                   // spine
      ctx.fillStyle = dark;
      for (let r = 0; r < 3; r++) ctx.fillRect(x + 2, y + 10 + r * 2, 8, 1); // ribs
      ctx.fillStyle = bone;
      ctx.fillRect(x + 2, y + 1, 8, 8);                                   // skull
      ctx.fillRect(x + 3, y + 8, 6, 1);
      ctx.fillStyle = "#1a1a22";
      ctx.fillRect(f > 0 ? x + 6 : x + 3, y + 3, 2, 2);                   // eye sockets
      ctx.fillRect(f > 0 ? x + 9 : x + 1, y + 3, 1, 2);
      ctx.fillStyle = "#ff5040";
      ctx.fillRect(f > 0 ? x + 6 : x + 4, y + 4, 1, 1);
      ctx.fillStyle = bone;                                               // reaching arm
      const reach = m.lungeCd > 1 ? 7 : 4;
      ctx.fillRect(f > 0 ? x + 8 : x + 4 - reach, y + 11, reach, 2);
    }

    function draw(ctx, images) {
      for (const m of mobs.values()) {
        const t = TYPES[m.type];
        ctx.save();
        if (m.hurt > 0) ctx.globalAlpha = 0.5;
        if (m.type === "skeleton" && !images.skeleton) drawSkeleton(ctx, m);
        else {
          const img = images[t.sprite];
          const iw = img.width, ih = img.height;
          if (m.type === "eye") {
            ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h / 2));
            const a = Math.atan2(m.vy || 0, m.vx || m.facing);
            ctx.rotate(a);
            if (Math.cos(a) < 0) ctx.scale(1, -1);
            ctx.drawImage(img, -iw / 2, -ih / 2);
          } else {
            ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h));
            if (m.facing < 0) ctx.scale(-1, 1);
            if (m.type === "slime") ctx.scale(m.onGround ? 1.12 : 0.9, m.onGround ? 0.88 : 1.12);
            const scale = m.type === "skeleton" ? 1 : 1;
            ctx.drawImage(img, -iw / 2 * scale, -ih * scale, iw * scale, ih * scale);
          }
        }
        ctx.restore();
        if (m.hp < m.maxHp) {
          const bx = Math.round(m.x + m.w / 2 - 8), by = Math.round(m.y - 5);
          ctx.fillStyle = "#300"; ctx.fillRect(bx, by, 16, 2);
          ctx.fillStyle = TYPES[m.type].passive ? "#6c6" : "#e33"; ctx.fillRect(bx, by, 16 * Math.max(0, m.hp) / m.maxHp, 2);
        }
      }
    }

    return {
      mobs, update, snapshot, applySnapshot, hit, draw, spawn,
      remove: (id) => mobs.delete(id),
      all: () => mobs.values()
    };
  }

  window.Mobs = { TYPES, TYPE_LIST, create };
})();
