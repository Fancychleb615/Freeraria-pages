// Chat moderation: word filter, length limit, rate limit and spam checks.
//
// The words themselves live in ./chat-blocklist.json (not in the code), as two lists:
//   "mask":  words replaced with asterisks (e.g. general profanity)
//   "block": words that block the whole message (e.g. slurs and hate speech)
//   "anywhere": word stems masked even inside longer words ("kurw" catches kurwa, skurwysyn...)
// Fill that file with the words you want filtered (one entry per word, lower case). Until it has entries,
// only the length, rate-limit and spam checks run.
//
// Matching is done on a normalized copy of the message, so common tricks are caught too:
//   - leetspeak / look-alike characters (0->o, 1->i, 3->e, 4->a, 5->s, 7->t, @->a, $->s ...)
//   - accents (é -> e) and repeated letters ("heeeello" -> "helo" for matching)
//   - spacing or symbols between letters ("w o r d", "w.o.r.d", "w_o_r_d")
// "mask" words must match a whole word (after normalizing), so harmless words that merely contain them are left
// alone; "block" words also match inside a longer word.
//
// The room's host runs check() on every message before relaying it, and every player runs it again on
// whatever they receive (so a modified client can't get around it).
(function () {
  const MAX_LEN = 140;
  const RATE = { burst: 4, window: 6, minGap: 0.7, repeatGap: 8 };   // 4 msgs per 6 s, 0.7 s apart, no repeats within 8 s
  const LEET = { "0": "o", "1": "i", "2": "z", "3": "e", "4": "a", "5": "s", "6": "g", "7": "t", "8": "b", "9": "g",
                 "@": "a", "$": "s", "!": "i", "|": "i", "+": "t", "€": "e", "£": "l", "¥": "y" };
  let maskWords = [], blockWords = [], anyWords = [];

  // normalize one chunk of text for matching: lower case, accents off, leetspeak, letters only, repeats collapsed
  function norm(s) {
    let out = "";
    for (const ch of String(s).toLowerCase().normalize("NFD")) {
      if (/[̀-ͯ]/.test(ch)) continue;
      const c = LEET[ch] || ch;
      if (c >= "a" && c <= "z" && c !== out[out.length - 1]) out += c;
    }
    return out;
  }
  const prep = (list) => [...new Set((list || []).map(norm).filter((w) => w.length >= 2))];
  function setWords(lists) {
    maskWords = prep(lists && lists.mask);
    blockWords = prep(lists && lists.block);
    anyWords = prep(lists && lists.anywhere);
  }
  // load the word lists (missing file = no word filtering, everything else still works)
  fetch("./chat-blocklist.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (j) setWords(j); })
    .catch(() => {});

  // split into words; runs of single characters are joined ("f o o" -> "foo") to catch spacing tricks
  function tokens(text) {
    const parts = [], re = /\S+/g;
    let m;
    while ((m = re.exec(text))) parts.push({ s: m.index, e: m.index + m[0].length, raw: m[0] });
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      if (norm(parts[i].raw).length === 1 && parts[i].raw.length <= 2) {
        let j = i;
        while (j + 1 < parts.length && norm(parts[j + 1].raw).length === 1 && parts[j + 1].raw.length <= 2) j++;
        if (j > i) { out.push({ s: parts[i].s, e: parts[j].e, raw: text.slice(parts[i].s, parts[j].e) }); i = j; continue; }
      }
      out.push(parts[i]);
    }
    return out;
  }

  // -> { ok: false, reason } when the message must not be sent, else { ok: true, text } (masked if needed)
  function check(input) {
    let text = String(input || "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
    if (!text) return { ok: false, reason: "empty" };
    if (text.length > MAX_LEN) text = text.slice(0, MAX_LEN);
    const whole = norm(text);
    for (const w of blockWords) if (whole.includes(w)) return { ok: false, reason: "blocked" };
    if (!maskWords.length && !anyWords.length) return { ok: true, text };
    let out = text;
    for (const t of tokens(text).reverse()) {                    // from the end so indexes stay valid
      const n = norm(t.raw);
      if (anyWords.some((w) => n.includes(w)) ||
          maskWords.some((w) => n === w || n === w + "s" || n.startsWith(w) && n.length - w.length <= 3)) {
        out = out.slice(0, t.s) + "*".repeat(Math.max(3, t.e - t.s)) + out.slice(t.e);
      }
    }
    return { ok: true, text: out };
  }
  // a display name: filtered words become asterisks, a blocked name becomes "Player"
  function cleanName(name) {
    const r = check(String(name || "").slice(0, 14));
    return r.ok ? r.text : "Player";
  }

  // per-sender rate limiting (the host keeps one per player, each player one for itself)
  function limiter() {
    const st = new Map();                                        // key -> { times: [], last: "", lastT }
    return function allow(key, text, now) {
      const s = st.get(key) || { times: [], last: "", lastT: -99 };
      st.set(key, s);
      s.times = s.times.filter((t) => now - t < RATE.window);
      if (s.times.length && now - s.times[s.times.length - 1] < RATE.minGap) return "slow";
      if (s.times.length >= RATE.burst) return "slow";
      if (text === s.last && now - s.lastT < RATE.repeatGap) return "repeat";
      s.times.push(now); s.last = text; s.lastT = now;
      return "";
    };
  }

  window.ChatFilter = { check, cleanName, limiter, setWords, MAX_LEN, norm };
})();
