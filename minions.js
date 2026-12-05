// Summoner minions (v1.23). Each player owns and simulates their own minions locally, like their projectiles:
// minion hits go through the game's normal hitMob (so the host still decides what dies), and other players only
// see where they are (sent in STATE as `mn`).
//
// api: { player, mobs() -> iterable, hitMob(m, dmg, kx, ky), rectHitsSolid(x, y, w, h), fire(kind, x, y, aim, speed, dmg),
//        particles: [], TS }
(function () {
  // melee: dashes into enemies · ranged: shoots `shot` from near you · ground: hops along the floor (else flies through blocks)
  const TYPES = {
    slime: { name: "Slime",     sprite: "minionSlime", w: 12, h: 10, ground: 1, melee: 1, speed: 150, color: "#6ab0ff" },
    hawk:  { name: "Sky Hawk",  sprite: "minionHawk",  w: 14, h: 10, melee: 1, speed: 330, color: "#e8e4f4" },
    skull: { name: "Bone Skull", sprite: "minionSkull", w: 12, h: 12, shot: "boneBolt", rate: 0.85, shotSpeed: 420, color: "#f4eedc" },
    imp:   { name: "Imp",       sprite: "minionImp",   w: 12, h: 14, shot: "impFire", rate: 1.0, shotSpeed: 380, color: "#ff7a1e" },
    puppet:{ name: "Marionette", sprite: "minionPuppet", w: 10, h: 16, melee: 1, speed: 380, color: "#c8a0ff" }
  };
  const KEYS = Object.keys(TYPES);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(api) {
    const TS = api.TS;
    let list = [], seq = 1;

    // clear line between two points (no blocks in the way)
    function los(ax, ay, bx, by) {
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
      for (let i = 1; i < n; i++) if (api.rectHitsSolid(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 1, 1)) return false;
      return true;
    }
    // the enemy closest to you; ranged and ground minions only pick ones they can see from where they are
    function target(m, range, needSight) {
      const p = api.player, t0 = TYPES[m.type];
      const inRock = api.rectHitsSolid(m.x, m.y, t0.w, t0.h);          // still flying through a wall: look from you instead
      const mx = inRock ? p.x + 6 : m.x + t0.w / 2, my = inRock ? p.y + 10 : m.y + t0.h / 2;
      let best = null, bd = range * TS;
      for (const mob of api.mobs()) {
        const t = Mobs.TYPES[mob.type];
        if (!t.hostile || t.projectile || t.npc || t.mark || mob.dying) continue;
        const cx = mob.x + mob.w / 2, cy = mob.y + mob.h / 2;
        const d = Math.hypot(cx - (p.x + 6), cy - (p.y + 14));
        if (d >= bd || (needSight && !los(mx, my, cx, cy))) continue;
        bd = d; best = mob;
      }
      return best;
    }

    function summon(type, dmg, slots) {
      const p = api.player;
      const m = { id: seq++, type, dmg, base: dmg, x: p.x, y: p.y - 6, vx: 0, vy: -60, cd: 0.4, hits: new Map(), t: 0, f: p.facing || 1, onGround: false };
      list.push(m);
      while (list.length > slots) list.shift();
      for (let i = 0; i < 14; i++) api.particles.push({ x: m.x + 6, y: m.y + 6, vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140, life: 0.5, color: TYPES[type].color, noGrav: true });
      return m;
    }

    function contact(m, t, mob, time) {
      const last = m.hits.get(mob.id) || -9;
      if (time - last < 0.45) return false;
      const boxes = Mobs.boxes(mob);
      if (!boxes.some(([x, y, w, h]) => m.x < x + w && m.x + t.w > x && m.y < y + h && m.y + t.h > y)) return false;
      m.hits.set(mob.id, time);
      api.hitMob(mob, m.dmg, Math.sign(mob.x + mob.w / 2 - m.x - t.w / 2 || 1) * 120, -90);
      return true;
    }

    function update(dt, time, slots, dmgK) {
      const p = api.player;
      if (p.dead) { list = []; return; }
      while (list.length > slots) list.shift();
      list.forEach((m, i) => {
        const t = TYPES[m.type];
        m.t += dt; m.cd -= dt;
        m.dmg = Math.max(1, Math.round(m.base * dmgK));
        const home = { x: p.x + 6 - p.facing * (16 + i * 14) - t.w / 2, y: p.y - 18 - (i % 2) * 8 + Math.sin(m.t * 3 + i) * 4 };
        // in a low tunnel the spot above you is rock: hover lower (down to your shoulder, then right next to you)
        if (!t.ground && api.rectHitsSolid(home.x, home.y, t.w, t.h)) {
          let ok = false;
          for (const dy of [-10, -2, 4]) if (!api.rectHitsSolid(home.x, p.y + dy, t.w, t.h)) { home.y = p.y + dy; ok = true; break; }
          if (!ok) { home.x = p.x + 6 - t.w / 2; home.y = p.y + 2; }
        }
        const far = Math.hypot(m.x - p.x, m.y - p.y) > 40 * TS;
        if (far) { m.x = home.x; m.y = home.y; m.vx = m.vy = 0; }
        const foe = target(m, t.shot ? 24 : 20, !!(t.shot || t.ground));

        if (t.ground) {
          // the slime: hops toward an enemy (or back to you), with gravity and block collisions
          const goal = foe ? foe.x + foe.w / 2 : p.x + 6 - p.facing * (14 + i * 12);
          const dx = goal - (m.x + t.w / 2);
          m.vy = Math.min(m.vy + 1200 * dt, 600);
          if (m.onGround) {
            m.vx *= 0.8;
            if ((foe || Math.abs(dx) > 30) && m.cd <= 0) {
              // toward an enemy: short hops aimed to land on it; back to you: longer bounds
              if (foe) { m.vy = -250; m.vx = Math.sign(dx) * Math.min(t.speed, 25 + Math.abs(dx) * 2.6); m.cd = 0.3; }
              else { m.vy = -280; m.vx = Math.sign(dx) * Math.min(t.speed * 1.3, 60 + Math.abs(dx) * 2); m.cd = 0.55; }
            }
          }
          if (Math.abs(m.x - p.x) > 26 * TS || m.y - p.y > 14 * TS || p.y - m.y > 14 * TS) { m.x = p.x; m.y = p.y; m.vx = m.vy = 0; }
          moveSolid(m, t, dt);
          if (Math.abs(m.vx) > 4) m.f = m.vx > 0 ? 1 : -1;
          if (foe) contact(m, t, foe, time);
          return;
        }

        if (t.melee) {
          // the hawk: dives at enemies, bounces off after each hit, circles you when there's nothing to fight
          let ax, ay;
          if (foe) { ax = foe.x + foe.w / 2 - t.w / 2; ay = foe.y + foe.h / 2 - t.h / 2; }
          else { ax = home.x; ay = home.y; }
          const dx = ax - m.x, dy = ay - m.y, d = Math.hypot(dx, dy) || 1;
          const sp = foe ? t.speed : Math.min(t.speed, d * 4);
          const k = Math.min(1, dt * (foe ? 5 : 3));
          m.vx += (dx / d * sp - m.vx) * k; m.vy += (dy / d * sp - m.vy) * k;
          m.x += m.vx * dt; m.y += m.vy * dt;
          if (Math.abs(m.vx) > 4) m.f = m.vx > 0 ? 1 : -1;
          if (foe && contact(m, t, foe, time)) { m.vx = -m.vx * 0.8 - Math.sign(dx) * 120; m.vy = -220; }
          return;
        }

        // ranged (skull, imp): float near you and shoot at enemies in range
        const dx = home.x - m.x, dy = home.y - m.y;
        m.vx += (dx * 5 - m.vx) * Math.min(1, dt * 4); m.vy += (dy * 5 - m.vy) * Math.min(1, dt * 4);
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (foe) {
          const rock = api.rectHitsSolid(m.x, m.y, t.w, t.h);
          const cx = rock ? p.x + 6 : m.x + t.w / 2, cy = rock ? p.y + 10 : m.y + t.h / 2;
          // lead the shot: aim where the enemy will be when it gets there
          const lead = Math.min(0.6, Math.hypot(foe.x + foe.w / 2 - cx, foe.y + foe.h / 2 - cy) / t.shotSpeed);
          const fx = foe.x + foe.w / 2 + (foe.vx || 0) * lead, fy = foe.y + foe.h / 2 + Math.max(-200, Math.min(200, foe.vy || 0)) * lead * 0.5;
          m.f = fx > cx ? 1 : -1;
          if (m.cd <= 0) { m.cd = t.rate; api.fire(t.shot, cx, cy, Math.atan2(fy - cy, fx - cx), t.shotSpeed, m.dmg); }
        } else m.f = p.facing;
      });
    }

    function moveSolid(m, t, dt) {
      let dx = m.vx * dt;
      while (Math.abs(dx) > 0) {
        const s = clamp(dx, -1, 1);
        if (!api.rectHitsSolid(m.x + s, m.y, t.w, t.h)) m.x += s;
        else if (m.onGround && !api.rectHitsSolid(m.x + s, m.y - TS, t.w, t.h)) { m.y -= TS; m.x += s; }
        else { m.vx = 0; break; }
        dx -= s;
      }
      let dy = m.vy * dt;
      m.onGround = false;
      while (Math.abs(dy) > 0) {
        const s = clamp(dy, -1, 1);
        if (api.rectHitsSolid(m.x, m.y + s, t.w, t.h)) { if (s > 0) m.onGround = true; m.vy = 0; break; }
        m.y += s; dy -= s;
      }
      if (!m.onGround && api.rectHitsSolid(m.x, m.y + 1, t.w, t.h)) m.onGround = true;
    }

    // one minion: x, y = top-left, f = facing
    function drawOne(ctx, images, type, x, y, f, t) {
      const ty = TYPES[type]; if (!ty) return;
      const img = images[ty.sprite]; if (!img) return;
      const bob = ty.ground ? 0 : Math.sin(t * 8) * 1;
      ctx.save();
      ctx.translate(Math.round(x + ty.w / 2), Math.round(y + ty.h / 2 + bob));
      if (f < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }
    function draw(ctx, images, time) { for (const m of list) drawOne(ctx, images, m.type, m.x, m.y, m.f, time + m.id); }
    // for STATE: [type index, x offset, y offset, facing] relative to the player
    function snapshot() {
      const p = api.player;
      return list.map((m) => [KEYS.indexOf(m.type), Math.round(m.x - p.x), Math.round(m.y - p.y), m.f > 0 ? 1 : -1]);
    }
    // a remote player's minions from their STATE
    function drawRemote(ctx, images, r, time) {
      if (!Array.isArray(r.mn)) return;
      r.mn.forEach((e, i) => { if (Array.isArray(e) && KEYS[e[0]]) drawOne(ctx, images, KEYS[e[0]], r.x + e[1], r.y + e[2], e[3], time + i * 1.7); });
    }

    return { target, summon, update, draw, drawRemote, snapshot, clear: () => { list = []; }, count: () => list.length, all: () => list };
  }

  window.Minions = { TYPES, KEYS, create };
})();
