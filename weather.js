// Weather (v1.26, optimised in v1.27): clear skies, rain and thunderstorms.
// The host (or you, in Solo) decides the weather and sends it in its STATE (`wx`); everyone draws it locally:
// rain (snowflakes in the snow biome) that stops at roofs, tree canopies and sky islands and splashes where it lands,
// a darker sky, dimmer daylight, and in storms lightning bolts with a flash (thunder sound slot: ./audio/sfx/thunder.mp3).
// Nothing here changes the world; main.js asks it for drawing, the light level and the music.
//
// Made for slow PCs: drops and splashes live in fixed typed arrays (no garbage), the row where rain stops is cached
// per column (main.js calls touch(x) when a tile changes), and the number of drops follows the frame rate.
//
// api: { TS, W(), H(), getTile(x, y), blocks(id) -> true if rain stops on this tile, isSnow(tx), sfx(name) }
(function () {
  const CLEAR = 0, RAIN = 1, STORM = 2;
  const NAMES = ["clear", "rain", "storm"];
  const LEVEL = [0, 0.7, 1];                       // how heavy each kind is
  const MAX = 900, MAX_SPLASH = 96;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function create(api) {
    const TS = api.TS;
    let kind = CLEAR, amt = 0, timer = rnd(150, 300), onChange = null;
    let flash = 0, bolt = null, nextBolt = rnd(3, 8), thunderIn = -1;
    // drops: position, speed, sway phase, snow flag
    const X = new Float32Array(MAX), Y = new Float32Array(MAX), VX = new Float32Array(MAX), VY = new Float32Array(MAX);
    const PH = new Float32Array(MAX), SNOW = new Uint8Array(MAX);
    let n = 0;
    const SX = new Float32Array(MAX_SPLASH), SY = new Float32Array(MAX_SPLASH), ST = new Float32Array(MAX_SPLASH);
    let sHead = 0;
    // first row in each column that stops rain (-1 = not known yet); tree canopies on screen are added per frame
    let roof = null;
    let canopies = new Float32Array(0), canopyN = 0;
    // auto quality: fewer drops when the game runs slowly
    let quality = 1, lastNow = 0, avgMs = 16;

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

    function tileRoof(tx) {
      const W = api.W();
      if (!roof || roof.length !== W) { roof = new Int16Array(W); roof.fill(-1); }
      if (tx < 0 || tx >= W) return 0;
      let y = roof[tx];
      if (y < 0) {                                  // scan from the very top once, so sky islands keep you dry too
        const H = api.H();
        for (y = 0; y < H; y++) if (api.blocks(api.getTile(tx, y))) break;
        roof[tx] = y;
      }
      return y * TS;
    }
    // where rain stops in this pixel column: the first block, or a tree canopy above it
    function stopAt(px) {
      let s = tileRoof(Math.floor(px / TS));
      for (let i = 0; i < canopyN; i += 4) {
        const x0 = canopies[i], x1 = canopies[i + 1];
        if (px < x0 || px > x1) continue;
        const f = (px - (x0 + x1) / 2) / ((x1 - x0) / 2);        // rounded crown: lower toward the edges
        const top = canopies[i + 2] + f * f * canopies[i + 3];
        if (top < s) s = top;
      }
      return s;
    }

    function spawn(i, view, top) {
      const x = view.x - 60 + Math.random() * (view.w + 60);
      const snow = api.isSnow(Math.floor(x / TS)) ? 1 : 0;
      let y = top ? view.y - Math.random() * 60 : view.y + Math.random() * view.h;
      if (!top && y >= stopAt(x)) y = view.y - Math.random() * 60;          // not inside a roof or the ground
      X[i] = x; Y[i] = y; SNOW[i] = snow; PH[i] = Math.random() * 6;
      VX[i] = snow ? rnd(-15, 25) : (kind === STORM ? 210 : 110) + rnd(-15, 15);
      VY[i] = snow ? rnd(55, 95) : rnd(560, 720) * (kind === STORM ? 1.15 : 1);
    }

    // view: { x, y, w, h } in world pixels
    function update(dt, view) {
      const now = performance.now();
      if (lastNow) {
        avgMs += (Math.min(100, now - lastNow) - avgMs) * 0.05;
        if (avgMs > 26) quality = Math.max(0.25, quality - dt * 0.5);       // under ~38 fps: thin the rain out
        else if (avgMs < 19) quality = Math.min(1, quality + dt * 0.2);
      }
      lastNow = now;
      amt += Math.max(-dt / 8, Math.min(dt / 8, LEVEL[kind] - amt));        // ease in and out over ~8 s
      const want = Math.min(MAX, Math.round(amt * quality * (view.w * view.h) / (TS * TS) * (kind === STORM ? 0.38 : 0.28)));
      while (n < want) { spawn(n, view, n > want * 0.2); n++; }
      if (n > want) n = want;
      const bottom = view.y + view.h;
      for (let i = 0; i < n; i++) {
        // left far behind (you teleported or the camera jumped): bring it back somewhere on screen
        if (X[i] < view.x - 140 || X[i] > view.x + view.w + 140 || Y[i] < view.y - 240) spawn(i, view, false);
        X[i] += (VX[i] + (SNOW[i] ? Math.sin(PH[i] += dt * 2) * 20 : 0)) * dt;
        Y[i] += VY[i] * dt;
        const stop = stopAt(X[i]);
        if (Y[i] >= stop || Y[i] > bottom + 20) {
          if (Y[i] >= stop && stop <= bottom && !SNOW[i]) { SX[sHead] = X[i]; SY[sHead] = stop; ST[sHead] = 0.22; sHead = (sHead + 1) % MAX_SPLASH; }
          spawn(i, view, true);
        }
      }
      for (let i = 0; i < MAX_SPLASH; i++) if (ST[i] > 0) ST[i] -= dt;

      // lightning
      flash = Math.max(0, flash - dt * 3.2);
      if (bolt) { bolt.t -= dt; if (bolt.t <= 0) bolt = null; }
      if (thunderIn > 0) { thunderIn -= dt; if (thunderIn <= 0) api.sfx("thunder"); }
      if (kind === STORM && amt > 0.6) {
        nextBolt -= dt;
        if (nextBolt <= 0) {
          nextBolt = rnd(5, 16);
          const x = view.x + rnd(0.1, 0.9) * view.w;
          const ground = stopAt(x), top = Math.min(view.y - 20, ground - 400);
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
    // the rain itself (world space, before the lighting so it darkens at night): one path for all the streaks
    function draw(ctx) {
      if (!n) return;
      let snowN = 0;
      ctx.strokeStyle = "rgba(175,195,235,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (SNOW[i]) { snowN++; continue; }
        const k = 7 / VY[i];
        ctx.moveTo(X[i], Y[i]); ctx.lineTo(X[i] - VX[i] * k, Y[i] - 7);
      }
      ctx.stroke();
      if (snowN) { ctx.fillStyle = "rgba(255,255,255,0.85)"; for (let i = 0; i < n; i++) if (SNOW[i]) ctx.fillRect(X[i] | 0, Y[i] | 0, 2, 2); }
      ctx.fillStyle = "rgba(190,210,245,0.7)";
      for (let i = 0; i < MAX_SPLASH; i++) {
        if (ST[i] <= 0) continue;
        const r = (0.22 - ST[i]) * 18;
        ctx.fillRect(SX[i] - r - 1, SY[i] - 1, 1, 1); ctx.fillRect(SX[i] + r, SY[i] - 1, 1, 1); ctx.fillRect(SX[i], SY[i] - 1 - r * 0.6, 1, 1);
      }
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
      get drops() { return n; }, get quality() { return quality; },
      dim: () => 1 - 0.3 * amt + flash * 0.4,          // daylight multiplier (a flash lights things up)
      musicOn: () => amt > 0.45,
      onChange: (fn) => { onChange = fn; },
      // a tile changed in this column: find its roof again
      touch: (tx) => { if (roof && tx >= 0 && tx < roof.length) roof[tx] = -1; },
      // tree canopies on screen this frame: flat list of [x0, x1, top, droop] in pixels
      setCanopies: (list, count) => { canopies = list; canopyN = count; },
      active: () => amt > 0.01,
      reset: () => { kind = CLEAR; amt = 0; timer = rnd(150, 300); n = 0; ST.fill(0); bolt = null; flash = 0; roof = null; }
    };
  }

  window.Weather = { create, CLEAR, RAIN, STORM, NAMES };
})();
