// Gzip-compressed, versioned export files for worlds and player loadouts.
(function () {
  const MAX_FILE_BYTES = 20 * 1024 * 1024;
  const MAX_DATA_BYTES = 120 * 1024 * 1024;
  const EQUIPMENT = ["head", "chest", "legs", "acc1", "acc2", "acc3", "acc4", "acc5"];

  function requireCompression(kind) {
    const Ctor = kind === "compress" ? window.CompressionStream : window.DecompressionStream;
    if (!Ctor) throw new Error("Gzip file support is unavailable in this browser.");
    return Ctor;
  }

  async function transform(bytes, kind) {
    const Ctor = requireCompression(kind);
    const stream = new Blob([bytes]).stream().pipeThrough(new Ctor("gzip"));
    const reader = stream.getReader(), chunks = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > (kind === "compress" ? MAX_FILE_BYTES : MAX_DATA_BYTES)) {
        await reader.cancel();
        throw new Error("Save file is too large.");
      }
      chunks.push(value);
    }
    const out = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength; }
    return out;
  }

  function stack(s) {
    if (s == null) return null;
    if (!s || typeof s !== "object" || typeof s.id !== "string" || !Items.ITEMS[s.id]) throw new Error("Player file contains an unknown item.");
    const n = Math.floor(+s.n), max = Items.ITEMS[s.id].max;
    if (n < 1 || n > max) throw new Error("Player file contains an invalid item stack.");
    return { id: s.id, n };
  }

  function validateWorld(world) {
    if (!world || typeof world !== "object" || !Number.isInteger(world.seed)) throw new Error("World file is missing valid world data.");
    const W = Math.round(+world.W), H = Math.round(+world.H);
    if (W < 1000 || W > 4000 || H < 260 || H > 400) throw new Error("World file has unsupported dimensions.");
    const cells = W * H;
    const list = (name, max) => {
      if (world[name] === undefined) return [];
      if (!Array.isArray(world[name]) || world[name].length > max) throw new Error("World file has invalid " + name + " data.");
      return world[name];
    };
    const mapEdits = (name, idSet) => list(name, cells).map((e) => {
      if (!Array.isArray(e) || e.length !== 3) throw new Error("World file has invalid " + name + " entry.");
      const [x, y, id] = e;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= W || y >= H || !Number.isInteger(id) || !idSet.has(id)) {
        throw new Error("World file has an out-of-range " + name + " entry.");
      }
      return [x, y, id];
    });
    const tileIds = new Set([0, ...Object.keys(Items.TILES).map(Number)]);
    const wallIds = new Set([0, ...Object.keys(Items.WALLS).map(Number)]);
    const modList = mapEdits("mods", tileIds), wallList = mapEdits("wmods", wallIds);
    const liquids = list("lmods", cells).map((e) => {
      if (!Array.isArray(e) || e.length !== 2 || !Number.isInteger(e[0]) || e[0] < 0 || e[0] >= cells ||
          !Number.isInteger(e[1]) || !((e[1] >= 0 && e[1] <= 8) || (e[1] >= 17 && e[1] <= 24))) {
        throw new Error("World file contains invalid liquid data.");
      }
      return [e[0], e[1]];
    });
    const chests = list("ct", cells).map((e) => {
      if (!Array.isArray(e) || e.length !== 2 || !Number.isInteger(e[0]) || e[0] < 0 || e[0] >= cells || !Array.isArray(e[1]) || e[1].length > ChestStorage.SIZE) {
        throw new Error("World file contains invalid chest data.");
      }
      const slots = e[1].map((s) => {
        if (!Array.isArray(s) || s.length !== 3 || !Number.isInteger(s[0]) || s[0] < 0 || s[0] >= ChestStorage.SIZE ||
            typeof s[1] !== "string" || !Items.ITEMS[s[1]] || !Number.isInteger(s[2]) || s[2] < 1 || s[2] > Items.ITEMS[s[1]].max) {
          throw new Error("World file contains an invalid chest item.");
        }
        return s;
      });
      return [e[0], slots];
    });
    const drops = list("dr", 10000).map((e) => {
      if (!Array.isArray(e) || e.length !== 8 || !Number.isFinite(e[0]) || typeof e[1] !== "string" || !Items.ITEMS[e[1]] ||
          !Number.isInteger(e[2]) || e[2] < 1 || e[2] > Items.ITEMS[e[1]].max ||
          !e.slice(3).every(Number.isFinite) || e[3] < 0 || e[3] > W * 16 || e[4] < 0 || e[4] > H * 16 ||
          Math.abs(e[5]) > 2000 || Math.abs(e[6]) > 2000 || !Number.isInteger(e[7])) {
        throw new Error("World file contains invalid dropped-item data.");
      }
      return e;
    });
    const maxExploredLength = Math.ceil(cells / 8) * 4 / 3 + 4;
    if (world.ex !== undefined && (typeof world.ex !== "string" || world.ex.length > maxExploredLength)) {
      throw new Error("World file contains invalid map data.");
    }
    const mk = (Array.isArray(world.mk) ? world.mk : []).slice(0, 64).filter((e) => Array.isArray(e) &&
      Number.isInteger(e[0]) && Number.isInteger(e[1]) && e[0] >= 0 && e[1] >= 0 && e[0] < W && e[1] < H).map((e) => [e[0], e[1], e[2] === "sanctum" ? "sanctum" : "arena"]);
    const bd = (Array.isArray(world.bd) ? world.bd : []).filter((b) => b === "boneColossus" || b === "giantEye" || b === "abyssWall");
    const clock = world.clock === undefined ? 8 / 24 : +world.clock;
    if (!Number.isFinite(clock) || clock < 0 || clock > 1000000) throw new Error("World file contains invalid time data.");
    const gen = world.gen === 2 || world.gen === 3 || world.gen === 4 ? world.gen : 1;   // files from before v1.22 have no gen: they keep the old terrain
    return { seed: world.seed | 0, W, H, mods: modList, wmods: wallList, lmods: liquids, ct: chests, dr: drops, ex: world.ex || "", clock, mk, bd, gen };
  }

  function validatePlayer(data) {
    if (!data || !Array.isArray(data.inv) || data.inv.length !== 50 || !data.equip || typeof data.equip !== "object") {
      throw new Error("Player file is missing inventory or equipment data.");
    }
    const inv = data.inv.map(stack);
    const equip = {};
    for (const key of EQUIPMENT) equip[key] = stack(data.equip[key]);
    for (const [slot, stackData] of Object.entries(equip)) {
      if (!stackData) continue;
      const item = Items.ITEMS[stackData.id];
      const expected = slot.startsWith("acc") ? "accessory" : "armor";
      if (item.kind !== expected || (expected === "armor" && item.slot !== slot)) {
        throw new Error("Player file has an item in the wrong equipment slot.");
      }
    }
    const selected = Math.floor(+data.sel);
    if (selected < 0 || selected > 9) throw new Error("Player file contains an invalid hotbar selection.");
    return {
      inv, equip, sel: selected,
      profile: Character.sanitize(data.profile),
      name: typeof data.name === "string" ? data.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 14) : ""
    };
  }

  async function encode(type, data) {
    const payload = JSON.stringify({ format: "freeraria-" + type, version: 1, data });
    const bytes = await transform(new TextEncoder().encode(payload), "compress");
    return new Blob([bytes], { type: "application/gzip" });
  }

  async function decode(file, type) {
    if (!file || file.size < 10 || file.size > MAX_FILE_BYTES) throw new Error("Select a valid " + type + " file (up to 20 MB).");
    const bytes = await transform(new Uint8Array(await file.arrayBuffer()), "decompress");
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.format !== "freeraria-" + type || parsed.version !== 1) {
      throw new Error("This is not a supported Freeraria " + type + " file.");
    }
    return type === "world" ? validateWorld(parsed.data) : validatePlayer(parsed.data);
  }

  window.SaveFiles = {
    encodeWorld: (data) => encode("world", validateWorld(data)),
    decodeWorld: (file) => decode(file, "world"),
    encodePlayer: (data) => encode("player", validatePlayer(data)),
    decodePlayer: (file) => decode(file, "player")
  };
})();
