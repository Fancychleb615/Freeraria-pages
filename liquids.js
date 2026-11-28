// Flowing lava. Each tile holds 0-8 units of liquid (8 = full).
// Only "active" cells are simulated, so a still lake costs nothing.
// The room's Master Client (or you, in Solo) runs the simulation and broadcasts
// what changed; everyone else just applies those changes.
(function () {
  const TICK = 0.11;          // seconds between flow steps (lava is slow and heavy)
  const MAX_CELLS = 6000;     // safety cap per step

  // api: { isSolid(x,y), isAuthority(), players() -> [{x,y}] in pixels }
  function create(world, api) {
    const { W, H } = world;
    const L = world.liquid;
    let active = new Set();
    const changed = new Map();   // index -> level, waiting to be broadcast
    const lmods = new Map();     // index -> level, every change since generation (for joiners)
    let timer = 0, wakeTimer = 0;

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

    function step() {
      if (!active.size) return;
      // bottom rows first so falling lava settles in one pass
      const cells = [...active].sort((a, b) => b - a);
      active = new Set();
      let n = 0;
      for (const i of cells) {
        if (++n > MAX_CELLS) { active.add(i); continue; }
        let lv = L[i];
        if (!lv) continue;
        const x = i % W, y = (i / W) | 0;
        if (api.isSolid(x, y)) { setLevel(i, 0); activate(x, y); continue; }
        let moved = false;
        // 1) fall
        if (open(x, y + 1)) {
          const b = i + W, room = 8 - L[b];
          if (room > 0) {
            const m = Math.min(room, lv);
            setLevel(b, L[b] + m); setLevel(i, lv - m); lv -= m; moved = true;
          }
        }
        // 2) spread sideways (only where it can't fall), evening out levels
        if (lv > 1 && !open(x, y + 1) || (lv > 1 && L[i + W] === 8)) {
          const order = (x + y) & 1 ? [-1, 1] : [1, -1];
          for (const d of order) {
            if (!open(x + d, y)) continue;
            const j = i + d, diff = lv - L[j];
            if (diff >= 2) {
              const m = diff >> 1;
              setLevel(j, L[j] + m); setLevel(i, lv - m); lv -= m; moved = true;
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
        for (let y = Math.max(0, py - 30); y < Math.min(H - 1, py + 30); y++) {
          for (let x = Math.max(1, px - 45); x < Math.min(W - 1, px + 45); x++) {
            const i = y * W + x;
            if (!L[i]) continue;
            if ((open(x, y + 1) && L[i + W] < 8) || (L[i] > 1 && ((open(x - 1, y) && L[i - 1] < L[i] - 1) || (open(x + 1, y) && L[i + 1] < L[i] - 1)))) active.add(i);
          }
        }
      }
    }

    return {
      update(dt) {
        if (!api.isAuthority()) return;
        timer += dt; wakeTimer += dt;
        if (wakeTimer > 2) { wakeTimer = 0; wake(); }
        while (timer >= TICK) { timer -= TICK; step(); }
      },
      // a block next to (x, y) changed: liquid around it may move
      touched(x, y) { activate(x, y); },
      level: (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? L[y * W + x] : 0),
      set(x, y, v) { if (x >= 0 && y >= 0 && x < W && y < H) { setLevel(y * W + x, v); activate(x, y); } },
      // authority: changes since last call, as [[index, level], ...]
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

  window.Liquids = { create };
})();
