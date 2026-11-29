// Storage chest contents, kept per chest tile (key = tile index y * W + x).
// Every slot change is sent to the room (CHEST event) and the whole set travels with the world to
// players who join. Only one player can have a chest open at a time (CHEST_LOCK), so two people
// can't take the same item at once.
(function () {
  const SIZE = 20;            // slots per chest

  // a stack from the network, checked: [itemId, count] -> { id, n } or null
  function clean(v) {
    if (!Array.isArray(v)) return null;
    const it = Items.ITEMS[v[0]];
    const n = Math.floor(+v[1]);
    return it && n > 0 ? { id: v[0], n: Math.min(n, it.max) } : null;
  }

  function create() {
    const boxes = new Map();  // index -> Array(SIZE) of { id, n } | null
    const locks = new Map();  // index -> actor number that has it open

    function get(i, make) {
      let b = boxes.get(i);
      if (!b && make) { b = new Array(SIZE).fill(null); boxes.set(i, b); }
      return b || null;
    }
    return {
      SIZE, get,
      isEmpty: (i) => { const b = boxes.get(i); return !b || b.every((s) => !s); },
      setSlot(i, s, v) { if (s >= 0 && s < SIZE) get(i, true)[s] = clean(v); },
      remove(i) { boxes.delete(i); locks.delete(i); },
      // [[index, [[slot, itemId, count], ...]], ...]
      forSync() {
        const out = [];
        boxes.forEach((b, i) => { const s = []; b.forEach((st, k) => { if (st) s.push([k, st.id, st.n]); }); if (s.length) out.push([i, s]); });
        return out;
      },
      load(list) {
        for (const e of list || []) {
          if (!Array.isArray(e) || !Array.isArray(e[1])) continue;
          for (const [k, id, n] of e[1]) this.setSlot(e[0], k, [id, n]);
        }
      },
      lock: (i, actor) => locks.set(i, actor),
      unlock: (i, actor) => { if (locks.get(i) === actor) locks.delete(i); },
      lockedBy: (i) => locks.get(i) || 0,
      unlockActor: (actor) => { for (const [i, a] of [...locks]) if (a === actor) locks.delete(i); }
    };
  }

  window.ChestStorage = { create, SIZE, clean };
})();
