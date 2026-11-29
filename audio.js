// Background music: a looping Day theme and Night theme that crossfade with the in-game clock.
// Browsers only allow sound after the player interacts with the page, so both tracks start on the
// first click / key press (silently), and from then on only their volumes change.
// Volume and mute are saved in the browser.
(function () {
  // ---- config: put your own tracks here (relative paths, so it works on GitHub Pages) ----
  const TRACKS = { day: "./audio/day.mp3", night: "./audio/night.mp3" };
  const FADE = 4;                 // seconds for a full crossfade
  const STORE = "freeraria-music";

  function create() {
    const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE) || "{}"); } catch (e) { return {}; } })();
    let volume = typeof saved.volume === "number" ? saved.volume : 0.5;
    let muted = !!saved.muted;
    let unlocked = false, want = "day";
    const mix = { day: 0, night: 0 };
    const els = {};
    for (const [k, src] of Object.entries(TRACKS)) {
      const a = new Audio(src);
      a.loop = true; a.preload = "auto"; a.volume = 0;
      a.addEventListener("error", () => { els[k] = null; });       // missing file: just stay quiet
      els[k] = a;
    }
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ volume, muted })); } catch (e) { /* blocked */ } };
    function unlock() {
      if (unlocked) return;
      unlocked = true;
      for (const a of Object.values(els)) if (a) a.play().catch(() => { unlocked = false; });
    }
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    return {
      // call every frame: day = is it daytime in the game
      update(dt, day) {
        want = day ? "day" : "night";
        for (const k of Object.keys(mix)) {
          const target = k === want ? 1 : 0;
          mix[k] += Math.max(-dt / FADE, Math.min(dt / FADE, target - mix[k]));
          const a = els[k];
          if (a) a.volume = Math.max(0, Math.min(1, muted ? 0 : mix[k] * volume));
        }
      },
      setVolume(v) { volume = Math.max(0, Math.min(1, +v || 0)); if (volume > 0) muted = false; save(); },
      setMuted(m) { muted = !!m; save(); },
      toggleMute() { muted = !muted; save(); return muted; },
      get volume() { return volume; },
      get muted() { return muted; },
      get playing() { return unlocked; },
      track: () => want
    };
  }

  window.Music = { create, TRACKS };
})();
