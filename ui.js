// DOM user interface: hotbar, inventory, equipment, crafting, settings, room code, HP.
// The game passes in a `G` object with its inventory state and callbacks.
(function () {
  const $ = (id) => document.getElementById(id);
  const EQUIP_SLOTS = [["head", "Helmet"], ["chest", "Chest"], ["legs", "Legs"], ["acc1", "Acc 1"], ["acc2", "Acc 2"], ["acc3", "Acc 3"], ["acc4", "Acc 4"], ["acc5", "Acc 5"]];
  const ACC = ["acc1", "acc2", "acc3", "acc4", "acc5"];
  let G = null;
  let held = null;          // item stack picked up with the mouse { id, n }
  let heldFrom = null;      // where it came from, to put it back
  let invOpen = false, setOpen = false;
  const iconCache = {};

  function icon(key) {
    if (iconCache[key]) return iconCache[key];
    const img = G.images[key];
    let url = "";
    try {
      const c = document.createElement("canvas");
      c.width = 32; c.height = 32;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      if (img.height > img.width) { const s = 32 / img.height; g.drawImage(img, (32 - img.width * s) / 2, 0, img.width * s, 32); }
      else g.drawImage(img, 0, 0, 32, 32);
      url = c.toDataURL();
    } catch (e) { url = img.src || ""; }
    return (iconCache[key] = url);
  }

  function slotHTML(stack, extra, label) {
    const it = stack && Items.ITEMS[stack.id];
    return '<div class="slot' + (extra || "") + '">' +
      (label ? '<span class="num">' + label + "</span>" : "") +
      (it ? '<img draggable="false" src="' + icon(it.icon) + '">' : "") +
      (it && it.max > 1 && stack.n > 1 ? '<span class="count">' + stack.n + "</span>" : "") +
      "</div>";
  }

  // ---------- rendering ----------
  function renderHotbar() {
    let h = "";
    for (let i = 0; i < 10; i++) h += slotHTML(G.inv[i], i === G.sel ? " sel" : "", String((i + 1) % 10));
    $("hotbar").innerHTML = h;
    const cur = G.inv[G.sel];
    $("heldName").textContent = cur ? Items.ITEMS[cur.id].name : "";
    [...$("hotbar").children].forEach((el, i) => {
      el.onmousedown = (e) => { e.preventDefault(); if (invOpen) clickInv(i); else { G.select(i); } };
      hover(el, () => G.inv[i]);
    });
  }

  function renderInventory() {
    let h = "";
    for (let i = 10; i < G.inv.length; i++) h += slotHTML(G.inv[i]);
    $("invGrid").innerHTML = h;
    [...$("invGrid").children].forEach((el, k) => {
      const i = k + 10;
      el.onmousedown = (e) => { e.preventDefault(); clickInv(i); };
      hover(el, () => G.inv[i]);
    });

    let e = "";
    for (const [slot, label] of EQUIP_SLOTS) e += '<div class="eq"><span>' + label + "</span>" + slotHTML(G.equip[slot], " eqslot") + "</div>";
    e += '<div class="def">Defense: ' + G.defense() + "</div>";
    $("equip").innerHTML = e;
    [...$("equip").querySelectorAll(".slot")].forEach((el, k) => {
      const slot = EQUIP_SLOTS[k][0];
      el.onmousedown = (ev) => { ev.preventDefault(); clickEquip(slot); };
      hover(el, () => G.equip[slot]);
    });
    renderCrafting();
  }

  function renderCrafting() {
    const near = G.nearStations();
    $("stations").innerHTML = ["workbench", "furnace", "anvil", "hellforge"].map((s) =>
      '<span class="st' + (near[s] ? " on" : "") + '">' + (near[s] ? "✓ " : "✗ ") + s + "</span>").join(" ");
    const only = $("onlyCraftable").checked;
    let h = "";
    G.recipeList().forEach((r, idx) => {
      if (only && !r.can) return;
      const it = Items.ITEMS[r.recipe.out];
      const ing = r.recipe.ing.map(([id, n]) => {
        const have = G.ingCount ? G.ingCount(id) : G.count(id);
        const name = Crafting.GROUPS[id] ? "any " + Items.ITEMS[id].name : Items.ITEMS[id].name;
        return '<span class="' + (have >= n ? "ok" : "no") + '">' + n + " " + name + "</span>";
      }).join(", ");
      const st = r.recipe.station ? ' <span class="' + (near[r.recipe.station] ? "ok" : "no") + '">@' + r.recipe.station + "</span>" : "";
      h += '<div class="recipe' + (r.can ? " can" : "") + '" data-i="' + idx + '">' +
        '<img src="' + icon(it.icon) + '"><div><b>' + it.name + (r.recipe.n > 1 ? " ×" + r.recipe.n : "") + "</b><br>" + ing + st + "</div></div>";
    });
    $("recipes").innerHTML = h || '<div class="muted">Nothing craftable here yet.</div>';
    [...$("recipes").children].forEach((el) => {
      if (!el.dataset.i) return;
      const r = G.recipeList()[+el.dataset.i];
      el.onmousedown = (e) => {
        e.preventDefault();
        const times = e.shiftKey ? 5 : 1;
        for (let k = 0; k < times; k++) if (!G.craft(r.recipe)) break;
      };
      hover(el, () => ({ id: r.recipe.out, n: 1 }));
    });
  }

  function renderHeld() {
    const el = $("cursorItem");
    if (held) { el.src = icon(Items.ITEMS[held.id].icon); el.style.display = "block"; }
    else el.style.display = "none";
  }

  function refresh() {
    renderHotbar();
    if (invOpen) renderInventory();
    renderHeld();
  }

  // ---------- tooltip ----------
  function hover(el, get) {
    el.onmouseenter = () => {
      const s = get();
      if (!s) return;
      const lines = Items.describe(Items.ITEMS[s.id]);
      $("tooltip").innerHTML = "<b>" + lines[0] + "</b><br>" + lines.slice(1).join("<br>");
      $("tooltip").style.display = "block";
    };
    el.onmouseleave = () => { $("tooltip").style.display = "none"; };
  }

  // ---------- inventory clicks ----------
  function clickInv(i) {
    const slot = G.inv[i];
    if (!held) {
      if (slot) { held = slot; heldFrom = { inv: i }; G.inv[i] = null; }
    } else if (!slot) {
      G.inv[i] = held; held = null;
    } else if (slot.id === held.id && Items.ITEMS[slot.id].max > 1) {
      const max = Items.ITEMS[slot.id].max;
      const move = Math.min(held.n, max - slot.n);
      slot.n += move; held.n -= move;
      if (held.n <= 0) held = null;
    } else {
      G.inv[i] = held; held = slot; heldFrom = { inv: i };
    }
    G.changed();
  }

  function fitsEquip(slot, stack) {
    const it = Items.ITEMS[stack.id];
    if (ACC.includes(slot)) {
      return it.kind === "accessory" && !ACC.some((k) => k !== slot && G.equip[k] && G.equip[k].id === stack.id);
    }
    return it.kind === "armor" && it.slot === slot;
  }

  function clickEquip(slot) {
    const cur = G.equip[slot];
    if (held) {
      if (!fitsEquip(slot, held)) { G.toast("That doesn't go there."); return; }
      G.equip[slot] = held; held = cur || null;
    } else if (cur) {
      held = cur; heldFrom = { equip: slot }; G.equip[slot] = null;
    }
    G.changed();
  }

  function returnHeld() {
    if (!held) return;
    const left = G.addItem(held.id, held.n, true);
    if (left > 0) G.toast("Inventory full, " + left + " " + Items.ITEMS[held.id].name + " lost");
    held = null;
    G.changed();
  }

  // ---------- panels ----------
  function toggleInventory(force) {
    invOpen = force !== undefined ? force : !invOpen;
    $("invPanel").classList.toggle("hidden", !invOpen);
    if (!invOpen) { returnHeld(); $("tooltip").style.display = "none"; }
    if (invOpen) setSettings(false);
    refresh();
  }

  function setSettings(open) {
    setOpen = open;
    $("settingsPanel").classList.toggle("hidden", !open);
    if (open) {
      if (invOpen) toggleInventory(false);
      $("pvpToggle").textContent = G.settings.pvp ? "PvP: ON" : "PvP: OFF";
      $("pvpToggle").classList.toggle("on", G.settings.pvp);
      $("zoomRange").value = G.settings.zoom;
      $("showHelp").checked = G.settings.help;
      $("mapReveal").checked = !!G.settings.mapReveal;
    }
  }

  function setRoom(name, players, max) {
    const chip = $("roomChip");
    if (!name) { chip.style.display = "none"; return; }
    chip.style.display = "block";
    $("roomName").textContent = name;
    $("roomPlayers").textContent = players + "/" + max;
  }

  function setClock(text, night) {
    const el = $("clock");
    el.textContent = text;
    el.classList.toggle("night", night);
  }

  function setMana(m, max) {
    $("manaFill").style.width = Math.max(0, m / max * 100) + "%";
    $("manaText").textContent = "Mana " + Math.floor(m) + "/" + max;
  }
  let lastStatus = null;
  function setStatus(text) {
    if (text === lastStatus) return;
    lastStatus = text;
    $("statusLine").textContent = text;
    $("statusLine").style.display = text ? "block" : "none";
  }

  function setHP(hp, max, def) {
    $("hpFill").style.width = Math.max(0, hp / max * 100) + "%";
    $("hpText").textContent = "HP " + Math.max(0, Math.ceil(hp)) + "/" + max + (def ? "   DEF " + def : "");
  }

  function init(game) {
    G = game;
    $("hud").classList.remove("hidden");
    $("onlyCraftable").onchange = renderCrafting;
    $("btnSettings").onclick = () => setSettings(!setOpen);
    $("btnInventory").onclick = () => toggleInventory();
    $("closeSettings").onclick = () => setSettings(false);
    $("pvpToggle").onclick = () => { G.setSetting("pvp", !G.settings.pvp); setSettings(true); };
    $("zoomRange").oninput = (e) => G.setSetting("zoom", +e.target.value);
    $("showHelp").onchange = (e) => G.setSetting("help", e.target.checked);
    $("btnTestCabin").onclick = () => { G.testCabin(); setSettings(false); };
    $("btnTestKit").onclick = () => { G.testKit(); };
    $("btnNight").onclick = () => { G.skipTime(true); };
    $("btnDay").onclick = () => { G.skipTime(false); };
    $("btnHell").onclick = () => { G.toHell(); setSettings(false); };
    $("mapReveal").onchange = (e) => G.setSetting("mapReveal", e.target.checked);
    $("btnMap").onclick = () => G.toggleMap();
    $("btnCustomize2").onclick = () => { setSettings(false); G.customize(); };
    $("minimap").onclick = () => G.toggleMap();
    $("roomChip").onclick = () => {
      const el = $("roomName");
      const range = document.createRange(); range.selectNodeContents(el);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      const text = el.textContent;
      const done = () => G.toast("Room code \"" + text + "\" copied");
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => { document.execCommand("copy"); done(); });
      else { document.execCommand("copy"); done(); }
    };
    window.addEventListener("mousemove", (e) => {
      const c = $("cursorItem"); c.style.left = (e.clientX + 6) + "px"; c.style.top = (e.clientY + 6) + "px";
      const t = $("tooltip"); t.style.left = (e.clientX + 16) + "px"; t.style.top = (e.clientY + 18) + "px";
    });
    refresh();
  }

  window.UI = {
    init, refresh, toggleInventory, setSettings, setRoom, setHP, setMana, setStatus, setClock,
    isInvOpen: () => invOpen, isSettingsOpen: () => setOpen,
    renderCrafting: () => { if (invOpen) renderCrafting(); }
  };
})();
