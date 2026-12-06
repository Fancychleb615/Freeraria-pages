// Weather (v1.26): clear skies, rain and thunderstorms.
// The host (or you, in Solo) decides the weather and sends it in its STATE (`wx`); everyone draws it locally:
// rain (snowflakes in the snow biome) that stops at roofs and sky islands and splashes where it lands, a darker
// sky, dimmer daylight, and in storms lightning bolts with a flash (thunder sound slot: ./audio/sfx/thunder.mp3).
// Nothing here changes the world; main.js asks it for drawing, the light level and the music.
//
// api: { TS, getTile(x, y), blocks(id) -> true if rain stops on this tile, isSnow(tx), sfx(name), world() }
(function () {
  const CLEAR = 0, RAIN = 1, STORM = 2;
  const NAMES = ["clear", "rain", "storm"];
  const LEVEL = [0, 0.7, 1];                       // how heavy each kind is
  const rnd = (a, b) => a + Math.random() * (b - a);

  function create(api) {
    const TS = api.TS;
    let kind = CLEAR, amt = 0, timer = rnd(150, 300), onChange = null;
    let drops = [], splashes = [], flash = 0, bolt = null, nextBolt = rnd(3, 8), thunderIn = -1, frame = 0;
    const roof = new Map();                          // column -> [frame, first row that stops rain]

    function set(k, quiet) {
      k = k | 0; if (k < 0 || k > 2 || k === kind) return;
      const was = kind; kind = k;
      if (!quiet && onChange) onChange(k, was);
    }
    // host only: roll the weather now and then
    function hostTick(dt) {
      timer -= dt;
      if (timer > 0) return;
      if (kind === CLEAR) {
        if (Math.random() < 0.55) { set(Math.random() < 0.3 ? STORM : RAIN); timer = kind === STORM ? rnd(90, 200) : rnd(120, 260); }
        else timer = rnd(120, 240);
      } else if (kind === STORM && Math.random() < 0.4) { set(RAIN); timer = rnd(60, 120); }   // storms often ease into rain
      else { set(CLEAR); timer = rnd(240, 480); }
    }

    // the first row in a column where rain stops (scanned from the very top, so sky islands keep you dry)
    function roofY(tx, maxY) {
      const c = roof.get(tx);
      if (c && c[0] === frame) return c[1];
      let y = 0;
      for (; y < maxY; y++) if (api.blocks(api.getTile(tx, y))) break;
      roof.set(tx, [frame, y]);
      return y;
    }

    // view: { x, y, w, h } in world pixels
    function update(dt, view) {
      frame++;
      if (roof.size > 600) roof.clear();
      const target = LEVEL[kind];
      amt += Math.max(-dt / 8, Math.min(dt / 8, target - amt));        // ease in and out over ~8 s
      const maxRow = Math.ceil((view.y + view.h) / TS) + 1;
      const want = Math.round(amt * (view.w * view.h) / (TS * TS) * (kind === STORM ? 0.38 : 0.28));
      const spawn = (top) => {
        const x = view.x - 60 + Math.random() * (view.w + 60), tx = Math.floor(x / TS);
        const snow = api.isSnow(tx);
        let y = top ? view.y - Math.random() * 60 : view.y + Math.random() * view.h;
        if (!top && y >= roofY(tx, maxRow) * TS) y = view.y - Math.random() * 60;      // not inside a roof or the ground
        return {
          x, y, snow,
          vx: snow ? rnd(-15, 25) : (kind === STORM ? 210 : 110) + rnd(-15, 15),
          vy: snow ? rnd(55, 95) : rnd(560, 720) * (kind === STORM ? 1.15 : 1), ph: Math.random() * 6
        };
      };
      while (drops.length < want) drops.push(spawn(drops.length > want * 0.2 && drops.length > 0));
      if (drops.length > want) drops.length = want;
      for (let i = 0; i < drops.length; i++) {
        let d = drops[i];
        // left far behind (you teleported or the camera jumped): bring it back somewhere on screen
        if (d.x < view.x - 140 || d.x > view.x + view.w + 140 || d.y < view.y - 240) { d = drops[i] = spawn(false); }
        d.x += (d.vx + (d.snow ? Math.sin(d.ph += dt * 2) * 20 : 0)) * dt; d.y += d.vy * dt;
        const tx = Math.floor(d.x / TS), stop = roofY(tx, maxRow) * TS;
        if (d.y >= stop || d.y > view.y + view.h + 20) {
          if (d.y >= stop && stop <= view.y + view.h && !d.snow && splashes.length < 120) splashes.push({ x: d.x, y: stop, t: 0.22 });
          drops[i] = spawn(true);
        }
      }
      for (const s of splashes) s.t -= dt;
      splashes = splashes.filter((s) => s.t > 0);

      // lightning
      flash = Math.max(0, flash - dt * 3.2);
      if (bolt) { bolt.t -= dt; if (bolt.t <= 0) bolt = null; }
      if (thunderIn > 0) { thunderIn -= dt; if (thunderIn <= 0) api.sfx("thunder"); }
      if (kind === STORM && amt > 0.6) {
        nextBolt -= dt;
        if (nextBolt <= 0) {
          nextBolt = rnd(5, 16);
          const x = view.x + rnd(0.1, 0.9) * view.w, tx = Math.floor(x / TS);
          const ground = roofY(tx, maxRow + 40) * TS, top = Math.min(view.y - 20, ground - 400);
          const pts = [[x, top]];
          let px = x;
          for (let y = top + 24; y < ground; y += 18 + Math.random() * 16) { px += rnd(-14, 14); pts.push([px, y]); }
          pts.push([x + rnd(-6, 6), ground]);
          bolt = { pts, t: 0.28 };
          flash = 1;
          thunderIn = rnd(0.2, 1.1);
        }
      } else nextBolt = Math.max(nextBolt, 3);
    }

    // a grey wash over the sky (screen space, right after the backdrop)
    function drawSky(ctx) {
      if (amt <= 0.01) return;
      ctx.fillStyle = "rgba(48,54,68," + (amt * (kind === STORM ? 0.55 : 0.42)).toFixed(3) + ")";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    // the rain itself (world space, before the lighting so it darkens at night)
    function draw(ctx) {
      if (!drops.length && !splashes.length) return;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (const d of drops) if (d.snow) ctx.fillRect(Math.round(d.x), Math.round(d.y), 2, 2);
      ctx.strokeStyle = "rgba(175,195,235,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of drops) {
        if (d.snow) continue;
        const k = 7 / d.vy;
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.vx * k, d.y - 7);
      }
      ctx.stroke();
      ctx.fillStyle = "rgba(190,210,245,0.7)";
      for (const s of splashes) { const r = (0.22 - s.t) * 18; ctx.fillRect(s.x - r - 1, s.y - 1, 1, 1); ctx.fillRect(s.x + r, s.y - 1, 1, 1); ctx.fillRect(s.x, s.y - 1 - r * 0.6, 1, 1); }
    }
    // lightning bolt + flash (world space, after the lighting so it shines)
    function drawFlash(ctx, view) {
      if (bolt) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, bolt.t / 0.12);
        for (const [w, col] of [[5, "rgba(150,170,255,0.35)"], [2, "#e8f0ff"], [1, "#ffffff"]]) {
          ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
          bolt.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
        ctx.restore();
      }
      if (flash > 0.01) {
        ctx.fillStyle = "rgba(225,232,255," + (flash * 0.45).toFixed(3) + ")";
        ctx.fillRect(view.x, view.y, view.w, view.h);
      }
    }

    return {
      set, hostTick, update, drawSky, draw, drawFlash,
      get kind() { return kind; }, get name() { return NAMES[kind]; }, get amount() { return amt; },
      dim: () => 1 - 0.3 * amt + flash * 0.4,          // daylight multiplier (a flash lights things up)
      musicOn: () => amt > 0.45,
      onChange: (fn) => { onChange = fn; },
      reset: () => { kind = CLEAR; amt = 0; timer = rnd(150, 300); drops = []; splashes = []; bolt = null; flash = 0; }
    };
  }

  window.Weather = { create, CLEAR, RAIN, STORM, NAMES };
})();
