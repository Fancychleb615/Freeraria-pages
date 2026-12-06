// Oceans at both ends of the world (v1.25, world gen 4): the land slopes down into a sandy beach, then a sea that
// gets deeper toward the world's edge. Runs in worldGen.js after the deep world and structures are made (and before
// the sky islands), carving the terrain and filling it with still water. Structures near the edges are kept away by
// worldGen (gen 4 marks the ocean strips as used), and any chest the sea would swallow is dropped.
//
// c = { W, H, seed, tiles, walls, liquid, surface, ashTop, chests, structures, fbm1 }
// returns [{ side: -1 | 1, x0, x1, sea }]   (sea = the row of the water's surface)
(function () {
  const T = Items.T;
  const WATER_FULL = 16 | 8;          // liquids.js: water flag + full level

  // how wide each ocean is (tiles), for a world this wide
  const width = (W) => Math.max(70, Math.min(150, Math.round(W * 0.045)));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  function carve(c) {
    const { W, H, tiles, walls, liquid, surface, ashTop } = c;
    const idx = (x, y) => y * W + x;
    const OW = width(W);
    const out = [];
    for (const side of [-1, 1]) {
      // the land the beach joins, and the sea level (kept in a sensible band even next to mountains or valleys)
      const inland = side < 0 ? OW + 6 : W - 1 - OW - 6;
      const sea = Math.max(52, Math.min(78, surface[inland] + 3));
      for (let d = 0; d <= OW; d++) {
        const x = side < 0 ? d : W - 1 - d;
        const t = d / OW;                                       // 0 at the world's edge, 1 where the land starts
        const s = surface[x];
        let floor;
        if (t >= 0.75) floor = Math.round(lerp(sea - 1, s, smooth((t - 0.75) / 0.25)));          // dry beach up to the land
        else if (t >= 0.6) floor = Math.round(lerp(sea + 6, sea - 1, (t - 0.6) / 0.15));         // shore sloping into the water
        else floor = Math.round(sea + 6 + (0.6 - t) / 0.6 * 26 + c.fbm1(x * 0.08, c.seed + 5151, 3) * 5);   // the deep sea
        floor = Math.min(floor, ashTop[x] - 40);
        // clear the air and the water above the sea floor (trees and hills included)
        const top = Math.max(1, Math.min(s, floor, sea) - 30);
        for (let y = top; y < floor; y++) {
          const i = idx(x, y);
          tiles[i] = T.AIR; walls[i] = 0;
          liquid[i] = y >= sea ? WATER_FULL : 0;
        }
        // sand floor (thicker where the beach was raised above the old ground), then seal any cave below it
        const sandEnd = Math.max(floor + 6, s + 2);
        for (let y = floor; y <= sandEnd && y < H - 2; y++) { const i = idx(x, y); tiles[i] = T.SAND; liquid[i] = 0; if (y < floor + 2) walls[i] = 0; }
        for (let y = sandEnd + 1; y <= sandEnd + 8 && y < H - 2; y++) {
          const i = idx(x, y);
          if (tiles[i] === T.AIR) { tiles[i] = T.STONE; liquid[i] = 0; }
        }
        surface[x] = floor;
      }
      const x0 = side < 0 ? 0 : W - 1 - OW, x1 = side < 0 ? OW : W - 1;
      // anything the sea swallowed goes
      for (let i = c.chests.length - 1; i >= 0; i--) {
        const ch = c.chests[i];
        if (ch[0] >= x0 && ch[0] <= x1 && ch[1] < surface[ch[0]] + 12) c.chests.splice(i, 1);
      }
      for (let i = c.structures.length - 1; i >= 0; i--) {
        const st = c.structures[i];
        if (st.x >= x0 && st.x <= x1 && st.y < surface[Math.max(0, Math.min(W - 1, st.x))] + 12) c.structures.splice(i, 1);
      }
      out.push({ side, x0, x1, sea });
    }
    return out;
  }

  window.OceanGen = { width, carve };
})();
