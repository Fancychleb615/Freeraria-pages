// Laptop / touchpad support (v1.25).
// Guesses whether you're playing on a laptop (a battery that isn't full and plugged in, or touchpad-style scrolling)
// and offers touchpad-friendly controls once per browser. Your choice is saved; Settings can change it any time.
//
// Laptop controls (see main.js): hold Shift = use your item (like holding the left button, no click-and-drag on the
// touchpad), hold C = right-click actions (place blocks, open chests, talk), a smart cursor that mines the first block
// between you and the cursor, calmer two-finger scrolling through the hotbar and pinch to zoom.
//
// Nothing here touches the game world: main.js asks it questions (enabled(), wheel(e), smartTile(...)).
(function () {
  const KEY = "freeraria-laptop-v1";            // "on" | "off" | missing = not decided yet
  const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const hints = { battery: false, touchpad: false };
  let offerFn = null, offered = false, live = false;

  // ---------------------------------------------------------------- detection
  // a battery that is discharging or not full means a laptop; a desktop reports "charging, 100%, 0 s to full"
  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      const look = () => {
        if (!b.charging || b.level < 0.995 || (b.chargingTime > 0 && isFinite(b.chargingTime))) { hints.battery = true; maybeOffer(); }
      };
      look();
      b.addEventListener && b.addEventListener("chargingchange", look);
    }).catch(() => {});
  }
  // touchpads send lots of small, uneven scroll steps (often sideways too); a mouse wheel sends big even notches
  let padLike = 0;
  function observeWheel(e) {
    if (hints.touchpad) return;
    const legacy = e.wheelDeltaY || 0;
    const small = e.deltaMode === 0 && Math.abs(e.deltaY) > 0 && Math.abs(e.deltaY) < 40;
    const uneven = legacy !== 0 && Math.abs(legacy) % 120 !== 0;
    if (e.ctrlKey || small || uneven || (e.deltaMode === 0 && Math.abs(e.deltaX) > 1)) padLike++;
    if (padLike >= 8) { hints.touchpad = true; maybeOffer(); }
  }
  function maybeOffer() {
    if (offered || !live || !offerFn || read()) return;
    if (!hints.battery && !hints.touchpad) return;
    offered = true;
    offerFn(hints.touchpad ? "touchpad" : "battery");
  }

  // ---------------------------------------------------------------- the offer banner
  function showOffer(reason, onChoice) {
    if (document.getElementById("laptopPrompt")) return;
    const box = document.createElement("div");
    box.id = "laptopPrompt";
    box.innerHTML =
      "<b>Playing on a laptop?</b> " +
      "<span>" + (reason === "touchpad" ? "Looks like you're using a touchpad." : "Looks like you're on battery.") +
      " Laptop controls: hold <kbd>Shift</kbd> to use your item, hold <kbd>C</kbd> to place / open, smart cursor mining, " +
      "calmer two-finger scrolling and pinch to zoom.</span>" +
      "<div class='row'><button id='laptopYes'>Turn on laptop controls</button><button id='laptopNo'>No thanks</button></div>";
    document.body.appendChild(box);
    const done = (on) => { box.remove(); set(on); if (onChoice) onChoice(on); };
    box.querySelector("#laptopYes").onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); done(true); };
    box.querySelector("#laptopNo").onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); done(false); };
  }

  // ---------------------------------------------------------------- settings
  const enabled = () => read() === "on";
  function set(on) { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* private mode */ } }
  // called when a game starts: from now on a detected laptop gets the banner (once; never on phones/tablets)
  function start(onChoice, isMobile) {
    if (isMobile) return;
    live = true;
    offerFn = (reason) => showOffer(reason, onChoice);
    maybeOffer();
  }

  // ---------------------------------------------------------------- scrolling
  // returns how far to move the hotbar and how far to zoom for one wheel event.
  // A mouse notch moves one slot; touchpad scrolling is added up so one swipe moves a slot or two, not ten.
  let acc = 0, zoomAcc = 0, lastT = 0, lastStep = 0;
  function wheel(e) {
    observeWheel(e);
    const now = performance.now();
    if (now - lastT > 250) { acc = 0; zoomAcc = 0; }
    lastT = now;
    const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (e.ctrlKey) {                                     // pinch on a touchpad (or Ctrl + wheel): zoom the game, not the page
      zoomAcc += px;
      if (Math.abs(zoomAcc) < 25) return { hotbar: 0, zoom: 0 };
      const z = zoomAcc < 0 ? 1 : -1; zoomAcc = 0;
      return { hotbar: 0, zoom: z };
    }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return { hotbar: 0, zoom: 0 };   // sideways swipes do nothing
    const mouseNotch = Math.abs(px) >= 50 && (!e.wheelDeltaY || Math.abs(e.wheelDeltaY) % 120 === 0);
    if (mouseNotch) { acc = 0; return { hotbar: px > 0 ? 1 : -1, zoom: 0 }; }
    acc += px;
    const need = enabled() ? 140 : 60;
    if (Math.abs(acc) < need || now - lastStep < (enabled() ? 160 : 110)) return { hotbar: 0, zoom: 0 };
    const step = acc > 0 ? 1 : -1;
    acc = 0; lastStep = now;
    return { hotbar: step, zoom: 0 };
  }

  // ---------------------------------------------------------------- smart cursor
  // the tile to mine: the one under the cursor if it counts and is in reach, else the first one that counts on the
  // line from the player toward the cursor (within reach). ok(tx, ty) says whether a tile counts.
  function smartTile(fromX, fromY, toX, toY, reachPx, TS, ok) {
    const ctx = Math.floor(toX / TS), cty = Math.floor(toY / TS);
    const d = Math.hypot(toX - fromX, toY - fromY);
    if (d <= reachPx && ok(ctx, cty)) return [ctx, cty];
    const len = Math.min(d, reachPx), n = Math.ceil(len / 3);
    let lx = -1, ly = -1;
    for (let i = 1; i <= n; i++) {
      const k = (len * i / n) / (d || 1);
      const tx = Math.floor((fromX + (toX - fromX) * k) / TS), ty = Math.floor((fromY + (toY - fromY) * k) / TS);
      if (tx === lx && ty === ly) continue;
      lx = tx; ly = ty;
      if (ok(tx, ty)) return [tx, ty];
    }
    return null;
  }

  window.LaptopMode = { enabled, set, start, wheel, observeWheel, smartTile, hints };
})();
