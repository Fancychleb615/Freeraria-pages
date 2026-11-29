// Flowing liquids: lava and water share one layer. Each tile holds 0-8 units (8 = full);
// water is stored with a flag (16 + level), so the network format and joiner sync stay the same:
// a cell value v means: 0 = empty, 1-8 = lava, 17-24 = water.
// Water flows about twice as fast as lava. Where water touches lava, the lava hardens into obsidian.
// Only "active" cells are simulated, so a still lake costs nothing.
// The room's Master Client (or you, in Solo) runs the simulation and broadcasts
// what changed; everyone else just applies those changes.
(function () {
  const TICK = 0.055;         // seconds between flow steps (lava only moves every other step)
  const MAX_CELLS = 6000;     // safety cap per step
  const WATER = 16;
  const lvOf = (v) => v & 15;
  const typeOf = (v) => v & WATER;
  const mk = (type, lv) => (lv > 0 ? type | lv : 0);

  // api: { isSolid(x,y), isAuthority(), players() -> [{x,y}] in pixels, solidify(x,y) (lava -> obsidian) }
  function create(world, api) {
    const { W, H } = world;
    const L = world.liquid;
    let active = new Set();
    const changed = new Map();   // index -> value, waiting to be broadcast
    const lmods = new Map();     // index -> value, every change since generation (for joiners)
    let timer = 0, wakeTimer = 0, tick = 0;

    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !api.isSolid(x, y);
    function setLevel(i, v) {
      if (L[i] === v) return;
      L[i] = v;
      lmods.set(i, v);
      changed.set(i, v);
    }
    function activate(x, y) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) active.add(yy * W + xx);
      }
    }
    // water touching lava: the lava cell turns to obsidian
    function harden(j) {
      const x = j % W, y = (j / W) | 0;
      setLevel(j, 0);
      if (api.solidify) api.solidify(x, y);
      activate(x, y);
    }

    function step() {
      if (!active.size) return;
      tick++;
      // bottom rows first so falling liquid settles in one pass
      const cells = [...active].sort((a, b) => b - a);
      active = new Set();
      let n = 0;
      for (const i of cells) {
        if (++n > MAX_CELLS) { active.add(i); continue; }
        const v = L[i];
        if (!v) continue;
        const type = typeOf(v);
        let lv = lvOf(v);
        const x = i % W, y = (i / W) | 0;
        if (!type && (tick & 1)) { active.add(i); continue; }          // lava is slow and heavy
        if (api.isSolid(x, y)) { setLevel(i, 0); activate(x, y); continue; }
        if (type) {
          for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < L.length && L[j] && !typeOf(L[j])) harden(j);
        }
        let moved = false;
        // 1) fall (into empty space or the same liquid)
        if (open(x, y + 1)) {
          const b = i + W, lb = L[b];
          if (!lb || typeOf(lb) === type) {
            const room = 8 - lvOf(lb);
            if (room > 0) {
              const m = Math.min(room, lv);
              setLevel(b, mk(type, lvOf(lb) + m)); setLevel(i, mk(type, lv - m)); lv -= m; moved = true;
            }
          }
        }
        // 2) spread sideways where it can't fall any further, evening out levels
        const below = open(x, y + 1) ? L[i + W] : -1;
        if (lv > 1 && (below === -1 || below === (type | 8) || (below > 0 && typeOf(below) !== type))) {
          const order = (x + y) & 1 ? [-1, 1] : [1, -1];
          for (const d of order) {
            if (!open(x + d, y)) continue;
            const j = i + d, lj = L[j];
            if (lj && typeOf(lj) !== type) continue;
            const diff = lv - lvOf(lj);
            if (diff >= 2) {
              const m = diff >> 1;
              setLevel(j, mk(type, lvOf(lj) + m)); setLevel(i, mk(type, lv - m)); lv -= m; moved = true;
            }
          }
        }
        if (moved) activate(x, y);
      }
    }

    // Re-check liquid near players now and then (catches anything missed,
    // e.g. after the host changed or a block was mined next to a lake).
    function wake() {
      for (const p of api.players()) {
        const px = Math.floor(p.x / 16), py = Math.floor(p.y / 16);
        for (let y = Math.max(1, py - 30); y < Math.min(H - 1, py + 30); y++) {
          for (let x = Math.max(1, px - 45); x < Math.min(W - 1, px + 45); x++) {
            const i = y * W + x, v = L[i];
            if (!v) continue;
            const type = typeOf(v), lv = lvOf(v);
            const can = (j) => !L[j] || typeOf(L[j]) === type;
            if ((open(x, y + 1) && can(i + W) && lvOf(L[i + W]) < 8) ||
                (lv > 1 && ((open(x - 1, y) && can(i - 1) && lvOf(L[i - 1]) < lv - 1) || (open(x + 1, y) && can(i + 1) && lvOf(L[i + 1]) < lv - 1))) ||
                (type && [i - 1, i + 1, i - W, i + W].some((j) => L[j] && !typeOf(L[j])))) active.add(i);
          }
        }
      }
    }

    return {
      WATER, lvOf, typeOf, mk,
      update(dt) {
        if (!api.isAuthority()) return;
        timer += dt; wakeTimer += dt;
        if (wakeTimer > 2) { wakeTimer = 0; wake(); }
        while (timer >= TICK) { timer -= TICK; step(); }
      },
      // a block next to (x, y) changed: liquid around it may move
      touched(x, y) { activate(x, y); },
      level: (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? L[y * W + x] : 0),
      // v: raw cell value (0, 1-8 lava, 17-24 water)
      set(x, y, v) { if (x >= 0 && y >= 0 && x < W && y < H) { setLevel(y * W + x, v); activate(x, y); } },
      // authority: changes since last call, as [[index, value], ...]
      takeChanges() {
        if (!changed.size) return null;
        const out = [];
        changed.forEach((v, i) => out.push([i, v]));
        changed.clear();
        return out;
      },
      // non-authority: apply what the host sent
      apply(list) { for (const [i, v] of list) { if (i >= 0 && i < L.length) { L[i] = v; lmods.set(i, v); } } },
      forSync() { const out = []; lmods.forEach((v, i) => out.push([i, v])); return out; },
      loadMods(list) { for (const [i, v] of list || []) { L[i] = v; lmods.set(i, v); } },
      activeCount: () => active.size
    };
  }

  window.Liquids = { create, WATER, lvOf, typeOf, mk };
})();
