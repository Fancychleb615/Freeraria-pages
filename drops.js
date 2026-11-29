// Dropped items lying in the world: gravity, tile collision, a short pickup cooldown and a magnet
// that pulls them toward your player when you have room for them.
// Every client simulates the drops it knows about; adding a drop is announced to the room, and
// picking one up is decided by the room's host (so two players can never take the same stack).
(function () {
  const TS = 16;
  const SIZE = 10;            // drawn and collided as a 10x10 box
  const GRAV = 900;
  const MAGNET = 3.5 * TS;    // starts flying to you inside this distance
  const PICK = 14;            // picked up inside this distance
  const LIFE = 600;           // seconds before the host removes an old drop (10 min)

  // api: { isSolid(tx, ty), me() -> {x,y,w,h} | null, canHold(item, n) -> bool, pickup(drop) }
  function create(api) {
    const list = new Map();
    let counter = 0;

    const solidRect = (x, y, w, h) => {
      const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.001) / TS);
      const y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.001) / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (api.isSolid(tx, ty)) return true;
      return false;
    };

    // d: { id, item, n, x, y, vx, vy, owner, cd }
    function add(d) {
      if (!Items.ITEMS[d.item] || !(d.n > 0)) return null;
      const e = Object.assign({ vx: 0, vy: 0, owner: 0, cd: 0.5, age: 0, pending: 0, ground: false, bob: Math.random() * 6 }, d);
      list.set(e.id, e);
      return e;
    }
    const newId = (actor) => (actor || 0) * 1000000 + (++counter);

    function move(e, dt) {
      if (solidRect(e.x, e.y, SIZE, SIZE)) { e.y -= TS; e.vy = 0; return; }      // a block was placed on it: pop up
      const nx = e.x + e.vx * dt;
      if (solidRect(nx, e.y, SIZE, SIZE)) e.vx = -e.vx * 0.25; else e.x = nx;
      const ny = e.y + e.vy * dt;
      if (solidRect(e.x, ny, SIZE, SIZE)) {
        if (e.vy > 0) { e.ground = true; e.y = Math.floor((ny + SIZE) / TS) * TS - SIZE - 0.01; }
        e.vy = 0;
      } else { e.y = ny; e.ground = false; }
    }

    function update(dt) {
      const me = api.me();
      for (const e of list.values()) {
        e.age += dt;
        if (e.cd > 0) e.cd -= dt;
        if (e.pending > 0) e.pending -= dt;
        let pulled = false;
        if (me && e.cd <= 0 && api.canHold(e.item, e.n)) {
          const dx = me.x + me.w / 2 - (e.x + SIZE / 2), dy = me.y + me.h / 2 - (e.y + SIZE / 2), d = Math.hypot(dx, dy);
          if (d < PICK) { if (e.pending <= 0) { e.pending = 1; api.pickup(e); } pulled = true; e.vx = e.vy = 0; }
          else if (d < MAGNET) {
            pulled = true;
            const sp = 260 + (MAGNET - d) * 6, k = Math.min(1, dt * 10);
            e.vx += (dx / d * sp - e.vx) * k; e.vy += (dy / d * sp - e.vy) * k;
            e.x += e.vx * dt; e.y += e.vy * dt;                                       // flies straight to you
          }
        }
        if (!pulled) {
          e.vy = Math.min(e.vy + GRAV * dt, 500);
          if (e.ground) e.vx *= Math.pow(0.01, dt);
          move(e, dt);
        }
      }
    }

    function draw(ctx, images, view) {
      for (const e of list.values()) {
        if (e.x < view.x0 - 20 || e.x > view.x1 + 20 || e.y < view.y0 - 20 || e.y > view.y1 + 20) continue;
        const img = images[Items.ITEMS[e.item].icon];
        if (!img) continue;
        const bob = e.ground ? Math.round(Math.sin(e.age * 3 + e.bob)) : 0;
        const x = Math.round(e.x), y = Math.round(e.y) - bob;
        ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(x + 1, Math.round(e.y) + SIZE, SIZE - 2, 1);
        if (e.n > 1) ctx.drawImage(img, x + 2, y - 2, SIZE, SIZE);                   // a second icon behind = a stack
        if (img.height > img.width) { const w = SIZE * img.width / img.height; ctx.drawImage(img, x + (SIZE - w) / 2, y, w, SIZE); }
        else ctx.drawImage(img, x, y, SIZE, SIZE);
      }
    }

    return {
      list, add, newId, update, draw,
      get: (id) => list.get(id),
      remove: (id) => { const e = list.get(id); list.delete(id); return e || null; },
      // drops older than LIFE (the host removes them for everyone)
      expired: () => [...list.values()].filter((e) => e.age > LIFE),
      forSync: () => [...list.values()].map((e) => [e.id, e.item, e.n, Math.round(e.x), Math.round(e.y), 0, 0, e.owner]),
      load(arr) { for (const a of arr || []) if (Array.isArray(a)) add({ id: a[0], item: a[1], n: a[2], x: a[3], y: a[4], vx: a[5], vy: a[6], owner: a[7], cd: 0 }); },
      count: () => list.size
    };
  }

  window.Drops = { create, SIZE };
})();
