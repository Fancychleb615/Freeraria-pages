// DOM user interface: hotbar, inventory, equipment, trash slot, storage chest window, crafting,
// settings, room code, HP.
// Mouse: click picks up / puts down / swaps stacks. Shift-click moves a stack straight into the open
// chest (or out of it), or into the trash when no chest is open. Click outside the panels while
// carrying something (or press Q) to throw it into the world.
// The game passes in a `G` object with its inventory state and callbacks.
(function () {
  const $ = (id) => document.getElementById(id);
  const EQUIP_SLOTS = [["head", "Helmet"], ["chest", "Chest"], ["legs", "Legs"], ["acc1", "Acc 1"], ["acc2", "Acc 2"], ["acc3", "Acc 3"], ["acc4", "Acc 4"], ["acc5", "Acc 5"]];
  const ACC = ["acc1", "acc2", "acc3", "acc4", "acc5"];
  let G = null;
  let held = null;          // item stack picked up with the mouse { id, n }
  let heldFrom = null;      // where it came from, to put it back
  let invOpen = false, setOpen = false;
  let shop = null;          // open shop: { title, goods: [{id, n, price}], coins(), value(id), onBuy(k), onSell(stack) -> bool, onClose() }
  let box = null;           // open storage chest: { slots: Array, opts: { title, onSlot(k), onClose() } }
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
      el.onpointerdown = (e) => { e.preventDefault(); if (invOpen) clickInv(i, e); else { G.select(i); } };
      hover(el, () => G.inv[i]);
    });
  }

  function renderInventory() {
    let h = "";
    for (let i = 10; i < G.inv.length; i++) h += slotHTML(G.inv[i]);
    $("invGrid").innerHTML = h;
    [...$("invGrid").children].forEach((el, k) => {
      const i = k + 10;
      el.onpointerdown = (e) => { e.preventDefault(); clickInv(i, e); };
      hover(el, () => G.inv[i]);
    });

    let e = "";
    for (const [slot, label] of EQUIP_SLOTS) e += '<div class="eq"><span>' + label + "</span>" + slotHTML(G.equip[slot], " eqslot") + "</div>";
    e += '<div class="eq trash"><span>Trash</span>' + slotHTML(G.trash, " trashslot") + "</div>";
    e += '<div class="def">Defense: ' + G.defense() + "</div>";
    $("equip").innerHTML = e;
    [...$("equip").querySelectorAll(".slot")].forEach((el, k) => {
      if (k >= EQUIP_SLOTS.length) {                      // the trash slot
        el.onpointerdown = (ev) => { ev.preventDefault(); clickTrash(); };
        el.title = "Trash: drop an item here to delete it. Click with an empty hand to take back the last one.";
        hover(el, () => G.trash);
        return;
      }
      const slot = EQUIP_SLOTS[k][0];
      el.onpointerdown = (ev) => { ev.preventDefault(); clickEquip(slot); };
      hover(el, () => G.equip[slot]);
    });
    renderBox();
    renderShop();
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
      el.onpointerdown = (e) => {
        e.preventDefault();
        const times = e.shiftKey ? 5 : 1;
        for (let k = 0; k < times; k++) if (!G.craft(r.recipe)) break;
      };
      hover(el, () => ({ id: r.recipe.out, n: 1 }));
    });
  }

  function renderShop() {
    $("shopBox").classList.toggle("hidden", !shop);
    if (!shop) return;
    $("shopTitle").textContent = shop.title;
    $("shopCoins").textContent = shop.coins() + " coins";
    let h = "";
    for (const g of shop.goods) h += '<div class="good">' + slotHTML({ id: g.id, n: g.n }) + '<span class="price">' + g.price + "c</span></div>";
    $("shopGrid").innerHTML = h;
    [...$("shopGrid").children].forEach((el, k) => {
      el.onpointerdown = (e) => { e.preventDefault(); shop.onBuy(k); G.changed(); };
      hover(el, () => shop && { id: shop.goods[k].id, n: shop.goods[k].n });
    });
    const sell = $("shopSell");
    sell.onpointerdown = (e) => { e.preventDefault(); if (held && shop.onSell(held)) { held = null; G.changed(); } };
    sell.title = "Drop an item here to sell it";
  }
  function renderBox() {
    $("chestBox").classList.toggle("hidden", !box);
    if (!box) return;
    $("chestTitle").textContent = box.opts.title || "Chest";
    let h = "";
    for (let k = 0; k < box.slots.length; k++) h += slotHTML(box.slots[k]);
    $("chestGrid").innerHTML = h;
    [...$("chestGrid").children].forEach((el, k) => {
      el.onpointerdown = (e) => { e.preventDefault(); clickBox(k, e); };
      hover(el, () => box && box.slots[k]);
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

  // music controls (settings slider, mute box and the ♪ button on the HUD)
  function syncMusic() {
    const m = G.music;
    if (!m) return;
    $("musicVol").value = Math.round(m.volume * 100);
    $("musicVolText").textContent = Math.round(m.volume * 100) + "%";
    $("musicMute").checked = m.muted;
    $("btnMusic").classList.toggle("off", m.muted || m.volume === 0);
  }

  // ---------- inventory clicks ----------
  // put as much of a stack as fits into an array of slots (same items first, then empty slots)
  function stackInto(slots, st, from, to) {
    const max = Items.ITEMS[st.id].max;
    for (let k = from; k < to && st.n > 0; k++) {
      const s2 = slots[k];
      if (s2 && s2.id === st.id && s2.n < max) { const m = Math.min(st.n, max - s2.n); s2.n += m; st.n -= m; }
    }
    for (let k = from; k < to && st.n > 0; k++) if (!slots[k]) { const m = Math.min(st.n, max); slots[k] = { id: st.id, n: m }; st.n -= m; }
    return st.n;                                   // what didn't fit
  }
  // tell the room about every chest slot that changed
  function boxChanged(before) {
    box.slots.forEach((st, k) => { const b = before[k]; if ((st ? st.id + ":" + st.n : "") !== b) box.opts.onSlot(k); });
  }
  const boxSnapshot = () => box.slots.map((st) => (st ? st.id + ":" + st.n : ""));

  function clickInv(i, e) {
    const slot = G.inv[i];
    if (!held && slot && e && e.shiftKey) {
      if (box) {                                   // quick deposit into the open chest
        const before = boxSnapshot();
        const st = { id: slot.id, n: slot.n };
        const left = stackInto(box.slots, st, 0, box.slots.length);
        G.inv[i] = left > 0 ? { id: slot.id, n: left } : null;
        boxChanged(before);
      } else if (shop) {                           // shift-click while trading: sell the whole stack
        if (shop.onSell(slot)) G.inv[i] = null;
      } else {
        if (G.trash) G.toast("Deleted " + G.trash.n + " " + Items.ITEMS[G.trash.id].name + " for good", "trash2");
        G.trash = slot; G.inv[i] = null; G.toast("Trashed " + slot.n + " " + Items.ITEMS[slot.id].name + " (click the trash slot to undo)", "trash"); }
      G.changed();
      return;
    }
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

  function clickBox(k, e) {
    if (!box) return;
    const before = boxSnapshot();
    const slot = box.slots[k];
    if (!held && slot && e && e.shiftKey) {        // quick take into your inventory
      const left = G.addItem(slot.id, slot.n);
      box.slots[k] = left > 0 ? { id: slot.id, n: left } : null;
    } else if (!held) {
      if (slot) { held = slot; heldFrom = { box: k }; box.slots[k] = null; }
    } else if (!slot) {
      box.slots[k] = held; held = null;
    } else if (slot.id === held.id && Items.ITEMS[slot.id].max > 1) {
      const max = Items.ITEMS[slot.id].max, move = Math.min(held.n, max - slot.n);
      slot.n += move; held.n -= move;
      if (held.n <= 0) held = null;
    } else { box.slots[k] = held; held = slot; heldFrom = { box: k }; }
    boxChanged(before);
    G.changed();
  }
  function lootAll() {
    if (!box) return;
    const before = boxSnapshot();
    box.slots.forEach((st, k) => { if (st) { const left = G.addItem(st.id, st.n); box.slots[k] = left > 0 ? { id: st.id, n: left } : null; } });
    boxChanged(before);
    G.changed();
  }
  function depositAll() {                          // everything except the hotbar
    if (!box) return;
    const before = boxSnapshot();
    for (let i = 10; i < G.inv.length; i++) {
      const st = G.inv[i];
      if (!st) continue;
      const left = stackInto(box.slots, { id: st.id, n: st.n }, 0, box.slots.length);
      G.inv[i] = left > 0 ? { id: st.id, n: left } : null;
    }
    boxChanged(before);
    G.changed();
  }
  // trash: whatever goes in replaces (deletes) the previous item; an empty hand takes it back out
  function clickTrash() {
    if (held) {
      if (G.trash) G.toast("Deleted " + G.trash.n + " " + Items.ITEMS[G.trash.id].name + " for good", "trash2");
      G.trash = held; held = null;                 // the whole stack in one click
      G.toast("Trashed " + G.trash.n + " " + Items.ITEMS[G.trash.id].name + " (click the trash slot to undo)", "trash");
    }
    else if (G.trash) { held = G.trash; heldFrom = { trash: 1 }; G.trash = null; }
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
    if (left > 0) { G.dropItem(held.id, left); G.toast("Inventory full: dropped " + left + " " + Items.ITEMS[held.id].name); }
    held = null;
    G.changed();
  }

  // ---------- panels ----------
  function toggleInventory(force) {
    invOpen = force !== undefined ? force : !invOpen;
    $("invPanel").classList.toggle("hidden", !invOpen);
    if (!invOpen) {
      returnHeld(); $("tooltip").style.display = "none";
      if (box) { const b = box; box = null; b.opts.onClose(); }     // closing the inventory closes the chest
      if (shop) { const s = shop; shop = null; s.onClose(); }      // ...and the shop
    }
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
      $("laptopMode").checked = !!G.laptop;
      $("laptopRow").hidden = document.body.classList.contains("mobile-device");
      syncMusic();
      $("mapReveal").checked = !!G.settings.mapReveal;
      const multiplayer = !!G.multiplayer;
      $("mapRevealRow").hidden = multiplayer;
      $("testTools").hidden = multiplayer;
      $("roomInvite").hidden = !multiplayer;
      $("inviteLink").hidden = !multiplayer || !$("inviteLink").value;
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
    $("mobileSettings").onclick = () => setSettings(!setOpen);
    $("closeSettings").onclick = () => setSettings(false);
    $("pvpToggle").onclick = () => { G.setSetting("pvp", !G.settings.pvp); setSettings(true); };
    $("zoomRange").oninput = (e) => G.setSetting("zoom", +e.target.value);
    $("showHelp").onchange = (e) => G.setSetting("help", e.target.checked);
    $("musicVol").oninput = (e) => { if (G.music) { G.music.setVolume(e.target.value / 100); syncMusic(); } };
    $("musicMute").onchange = (e) => { if (G.music) { G.music.setMuted(e.target.checked); syncMusic(); } };
    $("btnMusic").onclick = () => { if (G.music) { G.music.toggleMute(); syncMusic(); } };
    syncMusic();
    $("btnTestCabin").onclick = () => { G.testCabin(); setSettings(false); };
    $("btnTestKit").onclick = () => { G.testKit(); };
    $("btnNight").onclick = () => { G.skipTime(true); };
    $("btnDay").onclick = () => { G.skipTime(false); };
    $("btnHell").onclick = () => { G.toHell(); setSettings(false); };
    $("btnGear").onclick = () => { G.testGear(); };
    $("btnClear").onclick = () => G.setWeather(0);
    $("btnRain").onclick = () => G.setWeather(1);
    $("btnStorm").onclick = () => G.setWeather(2);
    $("btnBoss").onclick = () => { G.testBossRoom(); setSettings(false); };
    $("btnSanctum").onclick = () => { G.testSanctum(); setSettings(false); };
    $("mapReveal").onchange = (e) => G.setSetting("mapReveal", e.target.checked);
    $("laptopMode").onchange = (e) => G.setLaptop(e.target.checked);
    $("btnMap").onclick = () => G.toggleMap();
    $("btnCustomize2").onclick = () => { setSettings(false); G.customize(); };
    $("btnDownloadWorld").onclick = () => G.downloadWorld();
    $("btnDownloadPlayer").onclick = () => G.downloadPlayer();
    $("btnInvite").onclick = async () => {
      const link = G.inviteUrl;
      if (!link) { G.toast("Invite links are available while connected to a room."); return; }
      const linkInput = $("inviteLink");
      linkInput.value = link;
      linkInput.hidden = false;
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(link);
        else {
          linkInput.focus();
          linkInput.select();
          const copied = document.execCommand("copy");
          if (!copied) throw new Error("Clipboard access was denied");
        }
        G.toast("Invite link copied");
      } catch (e) {
        G.toast("Couldn't copy invite link: " + e.message);
      }
    };
    $("minimap").onclick = () => G.toggleMap();
    $("chestLootAll").onclick = lootAll;
    $("chestDeposit").onclick = depositAll;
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
    // storage chest window (shown above the inventory)
    openShop(s) { if (shop && shop !== s) shop.onClose(); shop = s; if (!invOpen) toggleInventory(true); else refresh(); },
    closeShop() { if (!shop) return; const s = shop; shop = null; s.onClose(); renderShop(); },
    openContainer(slots, opts) { box = { slots, opts }; if (!invOpen) toggleInventory(true); else refresh(); },
    closeContainer() { if (!box) return; box = null; renderBox(); },
    // the stack carried on the mouse (to throw it into the world)
    heldStack: () => held,
    takeHeld() { const h = held; held = null; G.changed(); return h; },
    renderCrafting: () => { if (invOpen) renderCrafting(); }
  };
})();
