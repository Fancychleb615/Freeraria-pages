// Characters: the saved look (localStorage), the animation state machine and layered drawing.
//
// Look: skin tone, eye colour, hair style + colour, shirt, pants and shoe colours (+ name).
//   Saved under a versioned key; anything missing or invalid falls back to safe defaults.
//   Sent to the room as a compact array (see toNet/fromNet) so everyone sees your look.
// Animation: idle (breathing bob), walk (an 8-frame pixel cycle: stride, opposite arm swing and a
//   1-pixel bounce, faster when you run faster), jump (rising) and fall (falling) poses, climb.
//   Driven by dt and the velocity. Limbs are drawn as crisp pixel rectangles (no blurry rotation);
//   only a swung weapon arm is rotated. Weapon swings are drawn on top by main.js and mix with any pose.
// Draw layers, back to front: back hair -> back arm -> legs (+leg armor, shoes) -> torso (+chest
//   armor) -> head and face -> front hair or helmet -> held item -> front arm.
(function () {
  const KEY = "freeraria-character-v1";
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const HAIR_STYLES = ["Short", "Long", "Spiky", "Ponytail", "Bowl cut", "Bald"];
  const COLOR_KEYS = ["skin", "eyes", "hair", "shirt", "pants", "shoes"];
  const LABELS = { skin: "Skin tone", eyes: "Eyes", hair: "Hair colour", shirt: "Shirt", pants: "Pants", shoes: "Shoes" };
  const PRESETS = {
    skin:  ["#ffe0c4", "#f1c79b", "#d9a066", "#b57a4a", "#8d5524", "#5c3a21"],
    eyes:  ["#1a1a2a", "#3a6ad8", "#2f9e4a", "#7a4a1e", "#8a8a9a", "#b0302a"],
    hair:  ["#1a1a1a", "#5a3a1e", "#a0522d", "#e8c870", "#d8d8d8", "#c0392b", "#2e86de", "#8e44ad"],
    shirt: ["#3b6fd1", "#d14b3b", "#3bb36b", "#d1a23b", "#8a3bd1", "#e8e8e8", "#2a2a2a", "#e07ab0"],
    pants: ["#2d3550", "#4a3a2a", "#3a3a3a", "#1e4a2e", "#6a6a7a", "#7a2a2a"],
    shoes: ["#3a2414", "#1a1a1a", "#6a4a2a", "#e8e8e8", "#8a2a2a"]
  };
  const DEFAULTS = { v: 1, name: "", skin: "#f1c79b", eyes: "#1a1a2a", hair: "#5a3a1e", hairStyle: 0,
                     shirt: "#3b6fd1", pants: "#2d3550", shoes: "#3a2414" };

  // ---------------------------------------------------------------- profile
  function sanitize(o) {
    const p = Object.assign({}, DEFAULTS);
    if (o && typeof o === "object") {
      for (const k of COLOR_KEYS) if (typeof o[k] === "string" && HEX.test(o[k])) p[k] = o[k].toLowerCase();
      const hs = Math.floor(+o.hairStyle);
      if (hs >= 0 && hs < HAIR_STYLES.length) p.hairStyle = hs;
      if (typeof o.name === "string") p.name = o.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 14);
    }
    return p;
  }
  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { raw = null; }
    return sanitize(raw);
  }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(sanitize(p))); } catch (e) { /* storage full or blocked */ } }
  // compact network form: [skin, eyes, hair, hairStyle, shirt, pants, shoes]
  const toNet = (p) => [p.skin, p.eyes, p.hair, p.hairStyle, p.shirt, p.pants, p.shoes];
  const fromNet = (a) => (Array.isArray(a)
    ? sanitize({ skin: a[0], eyes: a[1], hair: a[2], hairStyle: a[3], shirt: a[4], pants: a[5], shoes: a[6] })
    : sanitize(null));
  function random() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const p = { hairStyle: Math.floor(Math.random() * HAIR_STYLES.length) };
    for (const k of COLOR_KEYS) p[k] = pick(PRESETS[k]);
    return sanitize(p);
  }

  // ---------------------------------------------------------------- colours
  const rgbOf = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const shade = (h, k) => toHex(rgbOf(h).map((v) => v * k));
  const tint = (h, k) => toHex(rgbOf(h).map((v) => v + (255 - v) * k));
  const toward = (h, to, k) => { const a = rgbOf(h), b = rgbOf(to); return toHex(a.map((v, i) => v + (b[i] - v) * k)); };

  // ---------------------------------------------------------------- animation
  const STATES = ["idle", "walk", "jump", "fall", "climb"];
  // s: { onGround, vx, vy, climbing } for your own player, or { state, vx, vy } for remote players
  function animate(p, dt, s) {
    const a = p.anim || (p.anim = { state: "idle", t: Math.random() * 10, walk: 0, amp: 0, since: 0 });
    let st = s.state;
    if (!st) st = s.climbing ? "climb" : !s.onGround ? (s.vy < -15 ? "jump" : "fall") : Math.abs(s.vx) > 12 ? "walk" : "idle";
    if (st !== a.state) { a.state = st; a.since = 0; }
    a.since += dt;
    a.t += dt;
    const speed = Math.abs(s.vx || 0);
    if (st === "walk") a.walk += dt * Math.max(5, speed / 10.5);
    else if (st === "climb") a.walk += Math.abs(s.vy || 0) > 5 ? dt * 10 : 0;
    const target = st === "walk" ? Math.min(1, 0.35 + speed / 160) : 0;
    a.amp += (target - a.amp) * Math.min(1, dt * 12);       // stride eases in and out
    return a;
  }
  // Walk cycle, 8 frames: [front leg x, front leg lift, back leg x, back leg lift, body bob]
  // contact -> down -> passing (body up) -> up -> contact on the other foot -> ...
  // (small steps: each leg moves at most 1 px from under the body, so the legs never spread apart)
  const WALK = [[1, 0, -1, 0, 0], [1, 0, 0, 1, 0], [0, 0, 0, 1, -1], [0, 0, 1, 1, 0],
                [-1, 0, 1, 0, 0], [0, 1, 1, 0, 0], [0, 1, 0, 0, -1], [1, 1, 0, 0, 0]];
  // Pose for the drawer, in whole pixels. Arms: { m: "down" | "up" | "out", d: hand offset, y: lift }
  function pose(a) {
    const P = { bob: 0, fx: 0, fl: 0, bx: 0, bl: 0, armF: { m: "down", d: 0, y: 0 }, armB: { m: "down", d: 0, y: 0 } };
    if (!a) return P;
    const t = a.t, st = a.state;
    if (st === "idle") P.bob = Math.sin(t * 2.3) > 0.45 ? 1 : 0;              // slow breathing
    if (st === "walk" || (st === "idle" && a.amp > 0.5)) {
      const fr = WALK[((Math.floor(a.walk / (Math.PI * 2) * 8) % 8) + 8) % 8];
      [P.fx, P.fl, P.bx, P.bl, P.bob] = fr;
      P.armF.d = Math.max(-2, Math.min(2, -fr[0]));                              // arms swing opposite to the legs
      P.armB.d = Math.max(-2, Math.min(2, -fr[2]));
    } else if (st === "jump") {
      P.fx = 1; P.fl = 2; P.bx = 0;
      P.armF = { m: "up", d: 1, y: 0 }; P.armB = { m: "up", d: -1, y: 0 };
    } else if (st === "fall") {
      P.fx = 1; P.fl = 1; P.bx = 0;
      P.armF = { m: "out", d: 0, y: Math.sin(t * 14) > 0 ? -1 : 0 }; P.armB = { m: "out", d: 0, y: Math.sin(t * 14) > 0 ? 0 : -1 };
    } else if (st === "climb") {
      const up = Math.sin(a.walk) > 0;
      P.fl = up ? 2 : 0; P.bl = up ? 0 : 2;
      P.armF = { m: "up", d: 0, y: up ? 0 : 2 }; P.armB = { m: "up", d: 0, y: up ? 2 : 0 };
    }
    return P;
  }

  // ---------------------------------------------------------------- drawing
  // o: { x, y (top-left of the 12x28 body), facing, look, anim, hurt, armor: [head, chest, legs] mats,
  //      accs: [ids], frontArm: canvas angle while swinging (or null), holdLight: image held in hand,
  //      drawHeld: fn() drawing the swung weapon }
  function draw(ctx, o) {
    const f = o.facing >= 0 ? 1 : -1, x = Math.round(o.x), y = Math.round(o.y);
    let L = o.look || DEFAULTS;
    if (o.hurt) L = Object.assign({}, L, { skin: toward(L.skin, "#ff8080", 0.55), shirt: toward(L.shirt, "#ff6060", 0.6), pants: toward(L.pants, "#ff6060", 0.5) });
    const P = pose(o.anim);
    const armor = o.armor || ["", "", ""], accs = o.accs || [];
    const pal = (m) => (m && Accessories.ARMOR_PAL[m]) || null;
    const helm = pal(armor[0]), chest = pal(armor[1]), legsA = pal(armor[2]);
    // local coords are for facing right; X() mirrors them for facing left
    const X = (lx, w) => (f > 0 ? x + lx : x + 12 - lx - w);
    const R = (lx, ly, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(X(lx, w), y + ly, w, h); };
    const b = P.bob;                                             // torso / head offset (breathing, bounce)
    const hair = L.hair, hairHi = tint(hair, 0.25), hs = L.hairStyle;
    const sleeve = chest ? chest[0] : L.shirt;

    // 1) back hair
    if (!helm) {
      if (hs === 1) R(0, 2 + b, 3, 12, shade(hair, 0.85));
      if (hs === 3) { R(-1, 3 + b, 3, 2, shade(hair, 0.85)); R(-2, 4 + b, 2, 7, shade(hair, 0.85)); }
    }
    // pixel arm: "down" hangs (hand shifted d px forward/back), "up" is raised, "out" points sideways
    // (forward for the front arm, backward for the back arm)
    const armPx = (A, ax, back, sl, sk) => {
      const yy = 11 + b + (A.y || 0);
      if (A.m === "up") { R(ax + Math.sign(A.d), yy - 4, 3, 4, sl); R(ax + A.d, yy - 7, 3, 3, sk); }
      else if (A.m === "out") {
        if (back) { R(ax - 3, yy, 4, 3, sl); R(ax - 5, yy, 2, 3, sk); }
        else { R(ax + 2, yy, 4, 3, sl); R(ax + 6, yy, 2, 3, sk); }
      } else { R(ax + (Math.abs(A.d) > 1 ? Math.sign(A.d) : 0), yy, 3, 4, sl); R(ax + A.d, yy + 4, 3, 3, sk); }
    };
    // 2) back arm (behind the body, a little darker)
    armPx(P.armB, 4, true, shade(sleeve, 0.75), shade(L.skin, 0.8));

    // 3) legs + shoes
    const boots = accs.includes("swiftBoots") ? "#d0402a" : accs.includes("springBoots") ? "#3fbf4a" : L.shoes;
    const leg = (lx, off, lift, front) => {
      const ox = Math.round(off), lf = Math.round(lift), h = 8 - lf;
      const pants = front ? L.pants : shade(L.pants, 0.82);
      R(lx + ox, 20, 3, h, legsA ? (front ? legsA[0] : shade(legsA[0], 0.82)) : pants);
      if (legsA) R(lx + ox, 20, 3, 1, legsA[2]);
      R(lx + ox, 27 - lf, 4, 1, front ? boots : shade(boots, 0.8));
    };
    leg(2, P.bx, P.bl, false);
    leg(7, P.fx, P.fl, true);

    // 4) torso
    R(2, 10 + b, 8, 11, L.shirt);
    R(2, 19 + b, 8, 1, shade(L.shirt, 0.7));
    R(5, 10 + b, 3, 1, tint(L.shirt, 0.25));
    if (chest) {
      R(2, 10 + b, 8, 10, chest[0]);
      R(1, 10 + b, 10, 2, chest[1]); R(6, 12 + b, 1, 7, chest[1]);
      R(2, 19 + b, 8, 1, chest[2]);
    }
    if (legsA) R(2, 20, 8, 1, legsA[2]);

    // 5) head and face
    R(2, 1 + b, 8, 9, L.skin);
    R(7, 5 + b, 2, 2, "#ffffff");                                // eye white
    R(8, 5 + b, 1, 2, L.eyes);                                   // pupil, looking forward
    R(8, 8 + b, 1, 1, shade(L.skin, 0.72));                      // mouth

    // 6) front hair, or a helmet instead
    if (helm) {
      R(1, -1 + b, 10, 5, helm[0]); R(1, 3 + b, 2, 4, helm[0]);
      R(2, -1 + b, 7, 1, helm[1]); R(1, 3 + b, 10, 1, helm[2]);
    } else if (hs !== 5) {
      R(1, 0 + b, 10, 2, hair);
      R(3, 0 + b, 4, 1, hairHi);
      if (hs === 0) { R(1, 2 + b, 2, 3, hair); R(9, 2 + b, 1, 1, hair); }
      if (hs === 1) { R(1, 2 + b, 2, 6, hair); R(8, 2 + b, 2, 1, hair); }
      if (hs === 2) { R(1, 2 + b, 2, 3, hair); R(2, -1 + b, 1, 1, hair); R(4, -2 + b, 1, 2, hair); R(6, -1 + b, 1, 1, hair); R(8, -2 + b, 1, 2, hair); R(10, -1 + b, 1, 1, hair); }
      if (hs === 3) { R(1, 2 + b, 2, 3, hair); R(0, 3 + b, 1, 2, shade(hair, 0.6)); }
      if (hs === 4) { R(1, 2 + b, 10, 2, hair); R(1, 4 + b, 2, 2, hair); R(9, 4 + b, 1, 1, hair); }
    } else R(3, 1 + b, 3, 1, tint(L.skin, 0.3));                // bald shine
    if (accs.includes("minerCharm")) R(8, -1 + b, 2, 2, "#fff2a0");

    // 7) held item, then the front arm on top of its handle
    if (o.drawHeld) o.drawHeld();
    if (accs.includes("shieldCharm")) { R(10, 11 + b, 4, 7, "#2f55a8"); R(11, 13 + b, 2, 1, "#f0c84a"); R(11.5, 12 + b, 1, 4, "#f0c84a"); }
    const sx = x + 6, sy = y + 11 + b;
    if (o.frontArm !== null && o.frontArm !== undefined) arm(ctx, sx, sy, o.frontArm, sleeve, L.skin);
    else if (o.holdLight) {
      const a = angleFromDown(0.95, f);
      arm(ctx, sx, sy, a, sleeve, L.skin);
      ctx.drawImage(o.holdLight, Math.round(sx + Math.cos(a) * 7 - 4), Math.round(sy + Math.sin(a) * 7 - 6), 8, 8);
    } else armPx(P.armF, 5, false, sleeve, L.skin);
  }
  // arm angle "from straight down, + forward" -> canvas angle, for the facing direction
  function angleFromDown(a, f) { return Math.atan2(Math.cos(a), Math.sin(a) * f); }
  function arm(ctx, sx, sy, ang, sleeve, skin) {
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(ang);
    ctx.fillStyle = sleeve; ctx.fillRect(-0.5, -1.5, 4, 3);
    ctx.fillStyle = skin; ctx.fillRect(3.5, -1.5, 3.5, 3);
    ctx.restore();
  }

  // ---------------------------------------------------------------- customization panel
  // opts: { get() -> profile, set(profile), onOpen?, onClose? }
  let ed = null;
  function initEditor(opts) {
    const $ = (id) => document.getElementById(id);
    const panel = $("charPanel");
    if (!panel) return;
    ed = { opts, open: false, preview: "walk", raf: 0, anim: { state: "walk", t: 0, walk: 0, amp: 1, since: 0 } };
    // build the colour rows once
    const rows = $("charRows");
    let html = '<div class="charRow"><span>Hair style</span><button data-hs="-1">‹</button><b id="charHairName"></b><button data-hs="1">›</button></div>';
    for (const k of COLOR_KEYS) {
      html += '<div class="charRow"><span>' + LABELS[k] + "</span>";
      for (const c of PRESETS[k]) html += '<button class="sw" data-k="' + k + '" data-c="' + c + '" style="background:' + c + '" title="' + c + '"></button>';
      html += '<input type="color" data-k="' + k + '" title="Any colour"></div>';
    }
    rows.innerHTML = html;
    const update = (patch) => {
      const p = sanitize(Object.assign({}, opts.get(), patch));
      opts.set(p);
      refresh();
    };
    rows.addEventListener("click", (e) => {
      const t = e.target;
      if (t.dataset.hs) { const p = opts.get(); update({ hairStyle: (p.hairStyle + (+t.dataset.hs) + HAIR_STYLES.length) % HAIR_STYLES.length }); }
      else if (t.dataset.c) update({ [t.dataset.k]: t.dataset.c });
    });
    rows.addEventListener("input", (e) => { const t = e.target; if (t.type === "color") update({ [t.dataset.k]: t.value }); });
    $("charName").addEventListener("input", (e) => update({ name: e.target.value }));
    $("charRandom").onclick = () => update(Object.assign(random(), { name: opts.get().name }));
    $("charReset").onclick = () => update(Object.assign({}, DEFAULTS, { name: opts.get().name }));
    $("charDone").onclick = () => closeEditor();
    panel.querySelectorAll("[data-pose]").forEach((b2) => { b2.onclick = () => { ed.preview = b2.dataset.pose; refresh(); }; });
  }
  function refresh() {
    if (!ed) return;
    const p = ed.opts.get(), $ = (id) => document.getElementById(id);
    $("charHairName").textContent = HAIR_STYLES[p.hairStyle];
    if (document.activeElement !== $("charName")) $("charName").value = p.name;
    document.querySelectorAll("#charRows input[type=color]").forEach((i) => { i.value = p[i.dataset.k]; });
    document.querySelectorAll("#charRows .sw").forEach((s) => s.classList.toggle("on", p[s.dataset.k] === s.dataset.c));
    document.querySelectorAll("#charPanel [data-pose]").forEach((b2) => b2.classList.toggle("on", b2.dataset.pose === ed.preview));
  }
  function previewLoop(now) {
    if (!ed || !ed.open) return;
    const cv = document.getElementById("charPreview"), g = cv.getContext("2d");
    const dt = Math.min(0.05, ((now - (ed.last || now)) / 1000) || 0); ed.last = now;
    const st = ed.preview;
    const vx = st === "walk" ? 125 : 0, vy = st === "jump" ? -200 : st === "fall" ? 200 : st === "climb" ? 60 : 0;
    animate(ed, dt, { state: st, vx, vy });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.imageSmoothingEnabled = false;
    g.setTransform(4, 0, 0, 4, 0, 0);
    g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(2, 31, 20, 1);
    draw(g, { x: 6, y: 3, facing: 1, look: ed.opts.get(), anim: ed.anim, armor: ["", "", ""], accs: [] });
    ed.raf = requestAnimationFrame(previewLoop);
  }
  function openEditor() {
    if (!ed) return;
    ed.open = true; ed.last = 0;
    document.getElementById("charPanel").classList.remove("hidden");
    refresh();
    ed.raf = requestAnimationFrame(previewLoop);
    if (ed.opts.onOpen) ed.opts.onOpen();
  }
  function closeEditor() {
    if (!ed || !ed.open) return;
    ed.open = false;
    cancelAnimationFrame(ed.raf);
    document.getElementById("charPanel").classList.add("hidden");
    if (ed.opts.onClose) ed.opts.onClose();
  }

  window.Character = {
    KEY, DEFAULTS, HAIR_STYLES, PRESETS, STATES, load, save, sanitize, toNet, fromNet, random,
    animate, pose, draw, initEditor, openEditor, closeEditor, isEditorOpen: () => !!(ed && ed.open)
  };
})();
