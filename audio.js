// Background music with seamless loops (Web Audio API).
// Each track is fetched and decoded once into an AudioBuffer, then played by an AudioBufferSourceNode with
// loop = true, so there is no gap or click at the loop point (unlike <audio loop>, especially with MP3s).
// Near-silent audio at the start and end of each file (MP3 encoder padding) is found once at load time and
// skipped via loopStart / loopEnd.
//   track gain (crossfade) -> master gain (volume / mute) -> speakers
// Browsers only allow sound after the player interacts with the page: the AudioContext starts suspended and
// is resumed on the first click / key press. Volume and mute are saved in the browser.
(function () {
  // ---- config: your tracks (relative paths, so it works on GitHub Pages) ----
  const TRACKS = {
    day: "./audio/day.mp3",
    night: "./audio/night.mp3",
    boss: "./audio/boss.mp3",       // Bone Colossus fight
    eyeBoss: "./audio/eyeboss.mp3", // Eye King fight: until this file exists the Bone Colossus theme plays instead
    puppetBoss: "./audio/puppeteer.mp3", // The Puppeteer: same fallback until the file exists
    // places (v1.25): they replace day / night music while you're there
    ocean: "./audio/ocean.mp3",          // on the beaches and seas at both ends of the world
    hell: "./audio/hell.mp3",            // exploring the Underworld
    hellFight: "./audio/hellfight.mp3",  // fighting in the Underworld, and the Abyssal Wall
    rain: "./audio/rain.mp3"             // rain and storms, near the surface (v1.26)
  };
  const FADE = { day: 4, night: 4, boss: 1.5, eyeBoss: 1.5, puppetBoss: 1.5, ocean: 3, hell: 3, hellFight: 1.5, rain: 4 };
  const BOSSES = ["boss", "eyeBoss", "puppetBoss", "hellFight"], PLACES = ["ocean", "hell", "rain"];   // seconds to fade a track fully in or out
  // Sound effect slots: drop files at these paths and they play; missing ones are simply silent.
  // Each is only requested the first time it's needed.
  const SFX = {
    eyeSummon: "./audio/sfx/eye_summon.mp3",   // the Eye King is summoned
    eyeDash: "./audio/sfx/eye_dash.mp3",       // dash wind-up (telegraph)
    eyeBeam: "./audio/sfx/eye_beam.mp3",       // eye-beam charge-up (telegraph)
    eyeRoar: "./audio/sfx/eye_roar.mp3",       // transforms into its second phase
    eyeDeath: "./audio/sfx/eye_death.mp3",     // bursts on death
    bossDeath: "./audio/sfx/boss_death.mp3",   // the Bone Colossus shatters
    clink: "./audio/sfx/clink.mp3",            // a pickaxe bouncing off Lava Rock
    ritual: "./audio/sfx/ritual.mp3",          // the altar is complete: the abyss tears open
    wallRoar: "./audio/sfx/wall_roar.mp3",     // the Abyssal Wall inhales (suction telegraph)
    thunder: "./audio/sfx/thunder.mp3"         // a lightning strike in a storm
  };
  const SILENT_FADE = 2;                           // seconds to fade to silence (e.g. walking into a Sword Shrine)
  const SILENCE = 0.003;                           // samples quieter than this at either end are trimmed
  const STORE = "freeraria-music";

  // first and last audible sample of a buffer (all channels), as loop points in seconds
  function loopPoints(buf) {
    const n = buf.length, chans = [];
    for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
    const loud = (i) => chans.some((d) => Math.abs(d[i]) > SILENCE);
    let a = 0, b = n - 1;
    while (a < n && !loud(a)) a++;
    while (b > a && !loud(b)) b--;
    if (b - a < buf.sampleRate) return { start: 0, end: buf.duration };   // (nearly) silent file: loop it all
    return { start: a / buf.sampleRate, end: (b + 1) / buf.sampleRate };
  }

  function create() {
    const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE) || "{}"); } catch (e) { return {}; } })();
    let volume = typeof saved.volume === "number" ? saved.volume : 0.5;
    let muted = !!saved.muted;
    let want = "day";
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ volume, muted })); } catch (e) { /* blocked */ } };

    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = AC ? new AC() : null;                // starts suspended until the first user input
    const master = ctx ? ctx.createGain() : null;
    if (master) { master.gain.value = muted ? 0 : volume; master.connect(ctx.destination); }

    // per track: { buffer, loop: {start, end}, gain, source, mix (0..1) }
    const tracks = {};
    for (const [name, src] of Object.entries(TRACKS)) {
      const t = tracks[name] = { buffer: null, loop: null, gain: null, source: null, mix: 0 };
      if (!ctx) continue;
      t.gain = ctx.createGain(); t.gain.gain.value = 0; t.gain.connect(master);
      fetch(src)
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((data) => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)))
        .then((buf) => { t.buffer = buf; t.loop = loopPoints(buf); })
        .catch(() => { /* missing or unreadable file: that track just stays silent */ });
    }
    // (re)start a track's looping source from the top of its loop
    function startSource(t) {
      if (!t.buffer) return;
      stopSource(t);
      const s = ctx.createBufferSource();
      s.buffer = t.buffer; s.loop = true;
      s.loopStart = t.loop.start; s.loopEnd = t.loop.end;
      s.connect(t.gain);
      s.start(0, t.loop.start);
      t.source = s;
    }
    function stopSource(t) {
      if (!t.source) return;
      try { t.source.stop(); } catch (e) { /* already stopped */ }
      t.source.disconnect(); t.source = null;
    }

    const sfxCache = {};                             // name -> AudioBuffer | "loading" | "missing"
    function unlock() { if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); }
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    return {
      // call every frame: day = daytime in the game; mode = a boss track ("boss", "eyeBoss", "hellBoss",
      // "puppetBoss", "hellFight"), a place ("ocean", "hell"), "silent" (no music, e.g. inside a Sword Shrine
      // before the fight) or "" (normal day / night music)
      update(dt, day, mode) {
        if (mode === "hellBoss") mode = "hellFight";                       // the Abyssal Wall uses the Underworld fight theme
        if (BOSSES.includes(mode) && mode !== "boss") mode = tracks[mode] && tracks[mode].buffer ? mode : "boss";   // fallback until the file exists
        if (PLACES.includes(mode) && !(tracks[mode] && tracks[mode].buffer)) mode = "";                             // place music not loaded: day / night
        want = BOSSES.includes(mode) || PLACES.includes(mode) ? mode : (mode === "silent" ? "" : (day ? "day" : "night"));
        if (!ctx) return;
        master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
        for (const [name, t] of Object.entries(tracks)) {
          const target = name === want ? 1 : 0;
          // the boss theme starts from the beginning every fight; day/night resume where they were if still fading
          if (target && !t.source && t.buffer) startSource(t);
          const fade = want ? FADE[name] : SILENT_FADE;
          t.mix += Math.max(-dt / fade, Math.min(dt / fade, target - t.mix));
          if (t.gain) t.gain.gain.setTargetAtTime(t.mix * t.mix, ctx.currentTime, 0.03);   // squared: smoother fades
          if (t.mix <= 0 && t.source && !target) stopSource(t);                              // fully faded out: free it
        }
      },
      // play a sound effect slot (silently does nothing if its file isn't there)
      sfx(name, vol) {
        if (!ctx || muted || !SFX[name]) return;
        const s = sfxCache[name];
        if (s === "missing" || s === "loading") return;
        const play = (buf) => {
          const src = ctx.createBufferSource(), g = ctx.createGain();
          g.gain.value = vol === undefined ? 1 : vol;
          src.buffer = buf; src.connect(g); g.connect(master); src.start();
        };
        if (s) { play(s); return; }
        sfxCache[name] = "loading";
        fetch(SFX[name])
          .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then((data) => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)))
          .then((buf) => { sfxCache[name] = buf; play(buf); })
          .catch(() => { sfxCache[name] = "missing"; });
      },
      setVolume(v) { volume = Math.max(0, Math.min(1, +v || 0)); if (volume > 0) muted = false; save(); },
      setMuted(m) { muted = !!m; save(); },
      toggleMute() { muted = !muted; save(); return muted; },
      get volume() { return volume; },
      get muted() { return muted; },
      get playing() { return !!ctx && ctx.state === "running"; },
      track: () => want || "silence",
      // for testing: what's loaded, where each loop starts / ends, and the current mix
      info: () => Object.fromEntries(Object.entries(tracks).map(([k, t]) => [k, t.buffer ? { dur: +t.buffer.duration.toFixed(3), loop: [+t.loop.start.toFixed(3), +t.loop.end.toFixed(3)], mix: +t.mix.toFixed(2), on: !!t.source } : null]))
    };
  }

  window.Music = { create, TRACKS, SFX };
})();
