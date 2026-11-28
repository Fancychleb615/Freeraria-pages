// Texture loading: your PNGs in ./assets/ + generated sprites with optional PNG overrides.
// Every path is relative ("./assets/...") so it works on GitHub Pages.
// Filenames keep their exact spaces and capitals (Pages is case-sensitive).
(function () {
  const BASE = {
    background: { path: "./assets/Background-plains.png", color: "#5a7ae8", label: "BG", w: 256, h: 256 },
    grass:      { path: "./assets/Grassblock.png",        color: "#4caf3c", label: "G" },
    dirt:       { path: "./assets/Dirtblock.png",         color: "#8a5a32", label: "D" },
    stone:      { path: "./assets/Stone.png",             color: "#7d7d86", label: "S" },
    wood:       { path: "./assets/Wood for tree.png",     color: "#9c6a3a", label: "W" },
    leaves:     { path: "./assets/Leaves.png",            color: "#2f8a2a", label: "L", w: 32, h: 32 },
    door:       { path: "./assets/Wood Door open.png",    color: "#a8743f", label: "Dr", w: 16, h: 32 },
    woodPick:   { path: "./assets/wood picaxe.png",       color: "#b07a44", label: "P1" },
    ironPick:   { path: "./assets/Picaxe.png",            color: "#c0c0d0", label: "P2" }
  };

  // optional background pictures (otherwise generated in backdrop.js). Sky-blue pixels become transparent.
  const EXTRA = {
    bgDesert: "Background-desert.png", bgSnow: "Background-snow.png",
    bgJungle: "Background-jungle.png", bgHell: "Background-hell.png"
  };

  function makeFallback(def) {
    const w = def.w || 16, h = def.h || 16;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.fillStyle = def.color || "#ff00ff";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff";
    g.font = "bold 7px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(def.label, w / 2, h / 2);
    return c;
  }

  function loadOne(path) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = encodeURI(path);
    });
  }

  async function loadAll() {
    const images = {};
    const missing = [];

    // 1) your textures
    await Promise.all(Object.entries(BASE).map(async ([key, def]) => {
      const img = await loadOne(def.path);
      if (img) images[key] = img;
      else {
        console.warn("[Freeraria] Missing texture " + def.path + ", using a colored placeholder.");
        missing.push(key);
        images[key] = makeFallback(def);
      }
    }));

    // 2) optional PNG overrides for generated sprites (404s here are normal)
    const over = {};
    const found = [];
    await Promise.all(Object.entries(Sprites.OVERRIDES).map(async ([key, names]) => {
      for (const n of names) {
        const img = await loadOne("./assets/" + n);
        if (img) { over[key] = img; found.push(n); break; }
      }
    }));

    // 3) generated pixel art for everything not overridden
    Object.assign(images, Sprites.buildAll(images, over));

    // 4) optional biome / Underworld background pictures
    await Promise.all(Object.entries(EXTRA).map(async ([key, name]) => {
      const img = await loadOne("./assets/" + name);
      if (img) { images[key] = img; found.push(name); }
    }));

    const generated = Object.entries(Sprites.OVERRIDES)
      .filter(([k]) => !over[k])
      .map(([k, names]) => ({ sprite: k, "drop this file in ./assets/ to replace it": names[0] }))
      .concat(Object.entries(EXTRA).filter(([k]) => !images[k]).map(([k, n]) => ({ sprite: k, "drop this file in ./assets/ to replace it": n })));
    console.info("[Freeraria] Generated sprites (404 errors above for these files are expected until you add them):");
    console.table(generated);
    if (found.length) console.info("[Freeraria] Using your override PNGs: " + found.join(", "));

    return { images, missing };
  }

  window.Assets = { loadAll, EXTRA };
})();
